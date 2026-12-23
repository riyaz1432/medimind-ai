import unittest
from pathlib import Path
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)
SAMPLE = "Demo marker A: 12 units (ref: 10-15 units)\nDemo marker B: 6 units (ref: 8-12 units)\nDemo marker C: 25 units (ref: 10-20 units)\nDemo marker D: 9 units"

class AnalysisTests(unittest.TestCase):
    def test_extract_and_compare(self):
        r = client.post("/analyze", json={"text": SAMPLE})
        self.assertEqual(r.status_code, 200)
        self.assertEqual([v["status"] for v in r.json()["values"]],
                         ["Within supplied range", "Below supplied range",
                          "Above supplied range", "No comparable range"])

    def test_mismatched_units_and_invalid_interval(self):
        r = client.post("/analyze", json={"text":
            "Marker: 12 mg/dL (ref: 2-3 mmol/L)\nMarker B: 4 units (ref: 10-2 units)\nMarker C: 5 units (ref: 2-8)"})
        self.assertEqual(r.status_code, 200)
        self.assertTrue(all(v["status"] == "No comparable range" for v in r.json()["values"]))
        self.assertEqual(len(r.json()["values"]), 3)

    def test_validation_and_tamil(self):
        self.assertEqual(client.post("/analyze",json={"text":"   "}).status_code,400)
        self.assertEqual(client.post("/analyze",json={"text":"valid text","language":"xx"}).status_code,400)
        r = client.post("/analyze",json={"text":SAMPLE,"language":"ta"})
        self.assertIn("ஆவண",r.json()["summary"])
        self.assertEqual(len(r.json()["values"]),4)

    def test_pdf(self):
        path = Path(__file__).resolve().parents[2] / "frontend/public/sample-report.pdf"
        with path.open("rb") as f:
            r = client.post("/extract-pdf",files={"file":("sample.pdf",f,"application/pdf")})
        self.assertEqual(r.status_code,200)
        self.assertIn("Demo marker A",r.json()["text"])
        analyzed = client.post("/analyze",json={"text":r.json()["text"]})
        self.assertEqual(len(analyzed.json()["values"]),4)

    def test_invalid_pdf(self):
        r=client.post("/extract-pdf",files={"file":("sample.pdf",b"not pdf","application/pdf")})
        self.assertEqual(r.status_code,400)

if __name__ == "__main__":
    unittest.main()
