# MediMind AI — Document Intelligence

**Developer: Riyaz Mohammed S · B.E. Computer Science and Engineering**

MediMind AI is an educational full-stack portfolio project. It extracts readable text from fictional PDF reports, recognizes structured numeric entries, compares them to explicitly supplied reference intervals, generates an English or Tamil summary, and organizes demo reports and mock appointments.

## Technology

- React + TypeScript + Vite: responsive violet / blue gradient dashboard
- Java 21+, Spring Boot 3.5.7: REST API, JWT authentication, BCrypt passwords, per-account record isolation
- H2: embedded file database, no MySQL server
- Python + FastAPI + pypdf: rule-based NLP and text extraction, no external AI key
- No Docker

> **Educational demo only.** Use fictional reports and example.test email addresses. This is not a medical device and does not diagnose, prescribe, predict disease, or book real consultations. Reference ranges come from the submitted text, not a clinical database. No trained ML model, OCR, or clinical validation is provided. Numeric comparison is not interpretation of health.

## Quick start — Windows

1. Extract the ZIP to a **new folder**. Keep your original project and database as a backup.
2. Make sure Java 21+, Maven 3.9+, Node.js 22.12+ (or a newer supported LTS), and Python 3.11+ are installed. Your previous setup already used Java, Maven, Node and Python.
3. Open the extracted `MediMindAI` folder in VS Code.
4. Double-click `SETUP_WINDOWS.bat` once. Wait for “Setup completed”.
5. Double-click `RUN_WINDOWS.bat`. Three command windows start. Keep all open.
6. Wait for Java to finish starting. Then refresh http://localhost:5173.
7. Click **Create account**. For testing, use a fictional email such as `riyaz@example.test`, your demo display name, and a new password of at least 8 characters (maximum 72 UTF-8 bytes). Sign in. The ZIP contains no previous database or passwords.

If your previous project is still running, stop its three terminals with Ctrl+C before starting this version. Do not run both copies on ports 5173, 8080 or 8000.

## Manual VS Code commands

Each block is a **separate terminal**, starting from the project's root folder. These commands run the same services as the batch files. No virtual environment activation is needed.

Terminal 1 — Python (keep running)

```powershell
cd ai-service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Terminal 2 — Java (keep running)

```powershell
cd backend
mvn spring-boot:run
```

Terminal 3 — React (keep running)

```powershell
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. Check http://localhost:8080/api/health for `"status":"UP"` and `"aiServiceConnected":true`. Python health: http://localhost:8000/health.

## Demo checklist

1. Create an account, sign in, and see your display name.
2. Open **Report analysis** → **Load synthetic sample** → **Analyze with AI**.
3. Verify four extracted entries: one within the supplied range, one below, one above, one with no comparable range. Click an entry to see its source.
4. Change language to Tamil and analyze again.
5. Click **Sample PDF**, save it, select **Browse PDF** and upload it. Analyze the extracted text.
6. Use **Print / Save PDF** and select Save as PDF in your browser's print dialog.
7. Click **Save report** → **My reports**. Search, review and delete a report.
8. Open **Appointments**. Create a fictional record for today or a future date, then delete it.
9. Sign out and sign back in. Saved records persist in H2. Another registered account cannot access your reports or appointments.
10. Stop with Ctrl+C in each service terminal, then close VS Code.

The sample uses intentionally fictional markers and ranges, not medical advice. Supported structured format:
```
Demo marker A: 12 units (ref: 10-15 units)
Demo marker B: 6 units (ref: 8-12 units)
Demo marker C: 25 units (ref: 10-20 units)
Demo marker D: 9 units
```
For a comparison, both the value and interval must explicitly use the same unit. The parser does not convert units or guess missing ranges. The source excerpt is retained on screen/PDF. Report text max 12,000 characters; PDF max 10 MB, 50 pages, no encrypted or scanned PDFs.

## Architecture

```
React (5173) -- /api via Vite proxy --> Spring Boot (8080)
                                            |        |
                                            H2       FastAPI (8000)
                                         (records)   (analysis / PDF extraction)
```

PDF uploads are authenticated and proxied by Java. Python listens on loopback by default. H2 persists in `backend/data/medimind.mv.db`. The H2 console is intentionally disabled. If JWT_SECRET is absent, a random local signing key is generated per server run, so sign in again after restarting Java.

## Test commands

Python tests (from ai-service; after setup):

```powershell
.\.venv\Scripts\python.exe -m pip install httpx
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Frontend build (from frontend): `npm run build`.

API integration test (from root, while all services run): `python scripts/smoke_test.py`.
It creates two fictional accounts, checks authorization and ownership, calls analysis and PDF extraction, and deletes the test reports and appointments. The two test accounts remain.

## GitHub and portfolio publishing

First run the local demo checklist. Then create a GitHub repository named `medimind-ai` and upload the source folders and README, **not the dependencies, database, private configuration or uploaded reports**. The included .gitignore excludes these when using Git. Add dashboard screenshots containing fictional data and a short demo screen recording. Paste the GitHub repository URL in your portfolio.

To create a deployable Java JAR with the React UI bundled, double-click `BUILD_RELEASE.bat` (after installing dependencies). This generates `backend/target/medimind-api-1.0.0.jar`. The separate Python service must still be running. Stop Vite and the old backend, then:
```powershell
cd backend
java -jar target/medimind-api-1.0.0.jar
```
Open http://localhost:8080.

A GitHub source repository is not a live full-stack site. GitHub Pages alone cannot run Spring Boot and Python. Public deployment needs a Java-capable host, a private Python service, HTTPS, persistent disk for H2 (or an appropriate managed database), secure secret configuration, request/rate limits, monitoring, and further privacy/security review. This project is for fictional data only and is not ready for real healthcare use.

Configuration environment variables: `PORT`, `BIND_ADDRESS` (default loopback), `AI_SERVICE_URL`, `DB_PATH`, `DB_USER`, `DB_PASSWORD`, and `JWT_SECRET` (base64-encoded random key of at least 32 bytes). Never put a real secret in Git. Do not expose the Python service directly to the internet.

## Troubleshooting

- Port already in use: stop the old copy of the service, then restart.
- Invalid login: create a new demo account in this version; the original database was not copied.
- API offline: check both Java and Python terminals. The first Maven startup may download dependencies.
- PDF error: use the sample PDF first. Scanned images require OCR, which is not included.
- npm or Python setup failure: check free disk space, internet access, and installed versions.
