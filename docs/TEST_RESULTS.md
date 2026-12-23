# Release verification (23 December 2026)

Tested the source in a Linux test environment with Java 21 runtime (Eclipse compiler used locally because the environment lacks javac), Spring Boot 3.5.7, Node 24, Python 3.12, Chromium headless, and the declared Python requirements.

- React TypeScript production build: PASS.
- Python API tests: 5/5 PASS (extraction/comparison, mismatched units, validation/Tamil, sample PDF, malformed PDF).
- Java packaging and startup: PASS using the temporary Eclipse compiler configuration; the distributed pom.xml retains the standard Maven compiler.
- Running API smoke test: PASS for service health, register/login, unauthorized access, analysis, reports create/list/delete, account isolation, appointments create/list/delete, and authenticated multipart PDF forwarding.
- Browser test (UI served by Spring Boot): PASS for registration/login, dashboard health, sample analysis, sample PDF upload, save report, report library, sample appointment creation/deletion, logout, and printable export.

Screenshots are from the actual browser test and contain fictional test data only.

Not yet verified on the user's Windows PC: batch-file execution, local VS Code setup, and hosted deployment. No medical/clinical validation, security audit, OCR, or trained ML model. Do not use real patient data.
