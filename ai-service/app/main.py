
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from collections import Counter
import math
from pypdf import PdfReader
from io import BytesIO
import re


# FastAPI Application
app = FastAPI(
    title="MediMind AI Service",
    version="3.0.0",
    description="Educational health-document text analysis prototype. Not for diagnosis."
)


# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# PDF Configuration
MAX_PDF_SIZE = 10 * 1024 * 1024
MAX_PDF_PAGES = 50
MAX_TEXT_LENGTH = 12000


class AnalyzeRequest(BaseModel):
    text: str = Field(min_length=3, max_length=12000)
    language: str = "en"


# Rule-based NLP. Only compare explicitly supplied reference intervals.
# No clinical reference intervals, diagnosis, or risk prediction are inferred.
GROUPS = {
    "Metabolic panel": ("glucose", "sugar", "hba1c", "diabetes"),
    "Blood test": ("hemoglobin", "haemoglobin", "wbc", "rbc", "platelet", "cbc"),
    "Lipid profile": ("cholesterol", "triglyceride", "hdl", "ldl"),
    "Vitamin / nutrition": ("vitamin d", "vitamin b12", "calcium"),
}
NUM = r"[+-]?(?:\d+(?:\.\d+)?|\.\d+)"
UNIT = r"[%A-Za-zµμ°][A-Za-z0-9µμ°%/^*.-]*"
LINE = re.compile(
    rf"^\s*(?P<name>[A-Za-z][A-Za-z0-9 /_-]{{0,59}}):\s*"
    rf"(?P<value>{NUM})\s*(?P<unit>{UNIT})?"
    rf"(?:\s*\(\s*(?:ref(?:erence)?(?: range)?):\s*"
    rf"(?P<low>{NUM})\s*[-–]\s*(?P<high>{NUM})"
    rf"(?:\s*(?P<refunit>{UNIT}))?\s*\))?\s*$", re.I
)

def classify(text: str) -> str:
    t = text.lower()
    found = [group for group, keys in GROUPS.items()
             if any(re.search(r"\b" + re.escape(k) + r"\b", t) for k in keys)]
    return "Mixed lab report" if len(found) > 1 else found[0] if found else "General report"

def extract_values(text: str):
    values = []
    # Split at newlines, semicolons and sentence-ending periods, not decimals.
    for line in re.split(r"\n|;|(?<=\w)\.\s+(?=[A-Za-z])|(?<=\))\.\s*", text):
        match = LINE.fullmatch(line.strip().rstrip("."))
        if not match:
            continue
        d = match.groupdict()
        value = float(d["value"])
        if not math.isfinite(value):
            continue
        low = float(d["low"]) if d["low"] is not None else None
        high = float(d["high"]) if d["high"] is not None else None
        status = "No comparable range"
        if (low is not None and high is not None and
            math.isfinite(low) and math.isfinite(high) and low <= high and
            d["unit"] and d["refunit"] and d["unit"] == d["refunit"]):
            status = ("Below supplied range" if value < low else
                      "Above supplied range" if value > high else "Within supplied range")
        else:
            low = high = None
        values.append({"name": d["name"].strip(), "value": value,
                       "unit": d["unit"] or "", "low": low, "high": high,
                       "status": status, "source": line.strip()[:250]})
        if len(values) >= 30:
            break
    return values

@app.get("/health")
def health():
    return {"status": "UP", "service": "MediMind document analysis",
            "mode": "rule-based educational prototype"}

@app.post("/analyze")
def analyze(req: AnalyzeRequest):
    if len(req.text.strip()) < 3:
        raise HTTPException(400, "Enter at least 3 characters of report text.")
    if req.language not in ("en", "ta"):
        raise HTTPException(400, "Supported languages: en, ta.")
    category = classify(req.text)
    values = extract_values(req.text)
    counts = Counter(v["status"] for v in values)
    # Explicit report flags are quoted as words, never interpreted as findings.
    markers = sorted(set(x.lower() for x in re.findall(
        r"\b(?:high|low|elevated|decreased|abnormal|positive|negative)\b", req.text, re.I)))
    excerpt = re.sub(r"\s+", " ", req.text).strip()[:500]
    if req.language == "ta":
        summary = (f"இந்த ஆவணத்தில் {len(values)} எண்ணியல் பதிவுகள் கண்டறியப்பட்டன. "
                   f"கொடுக்கப்பட்ட வரம்புக்குள் {counts['Within supplied range']}, "
                   f"கீழே {counts['Below supplied range']}, மேலே {counts['Above supplied range']}. "
                   f"ஒப்பிட இயலாதவை {counts['No comparable range']}. "
                   "இது ஆவணத்தில் உள்ள தகவல்களின் தானியங்கி சுருக்கம்; மருத்துவ முடிவு அல்ல.")
        notes = ["ஒரே அலகில் ஆவணத்தில் கொடுக்கப்பட்ட வரம்புகள் மட்டுமே ஒப்பிடப்பட்டன.",
                 "அசல் ஆவணத்துடன் பதிவுகளை சரிபார்க்கவும். வரம்புக்குள் இருப்பது ஆரோக்கியத்தை உறுதி செய்யாது."]
        if markers:
            notes.append("ஆவணத்தில் உள்ள சொற்கள்: " + ", ".join(markers) + ". அவற்றின் சூழலை சரிபார்க்கவும்.")
    else:
        summary = (f"Detected {len(values)} structured numeric entries: "
                   f"{counts['Within supplied range']} within, {counts['Below supplied range']} below, "
                   f"{counts['Above supplied range']} above the supplied intervals; "
                   f"{counts['No comparable range']} without a comparable interval. "
                   "This describes the document only, not a person's health.")
        notes = ["Only explicit reference intervals in the source report with matching units are compared.",
                 "Verify extracted values with the original document. Within-range entries do not establish good health."]
        if markers:
            notes.append("Words found in the document: " + ", ".join(markers) + ". Review their context.")
    if not values:
        notes.append("No structured entries matched the supported format: Test: value unit (ref: low-high unit)."
                     if req.language == "en" else "எண்ணியல் பதிவுகள் கண்டறியப்படவில்லை. மாதிரி வடிவத்தைப் பயன்படுத்தவும்.")
    words = re.findall(r"[A-Za-z][A-Za-z0-9-]+", req.text.lower())
    stop = {"the", "and", "for", "ref", "reference", "range", "with", "this", "from", "mg", "dl"}
    return {"category": category, "summary": summary, "observations": notes,
            "keywords": [w for w, _ in Counter(w for w in words if w not in stop).most_common(6)],
            "values": values, "excerpt": excerpt,
            "disclaimer": "Educational use only. Not a diagnosis, treatment recommendation, or clinical decision tool."}


# PDF Upload and Text Extraction API
@app.post("/extract-pdf")
def extract_pdf(file: UploadFile = File(...)):

    try:
        filename = file.filename or "report.pdf"

        if not filename.lower().endswith(".pdf"):
            raise HTTPException(
                status_code=400,
                detail="Only PDF files are allowed."
            )

        content = file.file.read(MAX_PDF_SIZE + 1)

        if len(content) > MAX_PDF_SIZE:
            raise HTTPException(
                status_code=413,
                detail="PDF file must be less than or equal to 10 MB."
            )

        if not content.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=400,
                detail="Invalid PDF file."
            )

        reader = PdfReader(BytesIO(content))

        if reader.is_encrypted:
            raise HTTPException(
                status_code=400,
                detail="Password-protected PDFs are not supported."
            )

        page_count = len(reader.pages)

        if page_count > MAX_PDF_PAGES:
            raise HTTPException(
                status_code=400,
                detail="PDF must contain no more than 50 pages."
            )

        extracted_pages = []

        for page in reader.pages:
            page_text = page.extract_text()

            if page_text:
                extracted_pages.append(page_text)

        extracted_text = "\n\n".join(extracted_pages).strip()

        if len(extracted_text) < 3:
            raise HTTPException(
                status_code=422,
                detail="No readable text found. Scanned PDFs require OCR."
            )

        if len(extracted_text) > MAX_TEXT_LENGTH:
            raise HTTPException(
                status_code=422,
                detail=(
                    "Extracted text exceeds 12000 characters. "
                    "Please upload a shorter report."
                )
            )

        return {
            "success": True,
            "filename": filename,
            "pages": page_count,
            "characters": len(extracted_text),
            "text": extracted_text,
            "message": "PDF text extracted successfully."
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Unable to read the PDF file."
        )

    finally:
        file.file.close()
