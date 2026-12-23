"""Run against the running local Java and Python services. Uses fictional data."""
import json
import urllib.request as u
import urllib.error as err
from pathlib import Path
from uuid import uuid4
from datetime import date, timedelta

BASE = "http://127.0.0.1:8080/api"
def api(path, method="GET", payload=None, token=None, expected=200, raw=None, content_type="application/json"):
    headers = {"Content-Type": content_type}
    if token:
        headers["Authorization"] = "Bearer " + token
    body = raw if raw is not None else json.dumps(payload).encode() if payload is not None else None
    req = u.Request(BASE + path, method=method, data=body, headers=headers)
    try:
        with u.urlopen(req, timeout=40) as r:
            code, content = r.status, r.read()
    except err.HTTPError as ex:
        code, content = ex.code, ex.read()
    assert code == expected, f"{method} {path}: expected {expected}, got {code}"
    return json.loads(content) if content else None

def account():
    data = {"name":"Fictional test user","email":f"test-{uuid4().hex}@example.test","password":uuid4().hex}
    api("/auth/register","POST",data,expected=201)
    return api("/auth/login","POST",data)["token"]

assert api("/health")["aiServiceConnected"]
api("/reports",expected=401)
a,b = account(),account()
text = "Demo marker A: 12 units (ref: 10-15 units)"
analysis = api("/reports/analyze","POST",{"reportText":text,"language":"en"},a)
assert analysis["values"][0]["status"] == "Within supplied range"
report = api("/reports","POST",{"title":"Synthetic test","reportText":text,"summary":analysis["summary"],"category":analysis["category"]},a,201)
assert report["id"] in [r["id"] for r in api("/reports",token=a)]
assert report["id"] not in [r["id"] for r in api("/reports",token=b)]
api(f"/reports/{report['id']}","DELETE",token=b,expected=404)
api(f"/reports/{report['id']}","DELETE",token=a,expected=204)
appointment = api("/appointments","POST",{"patientName":"Demo patient","doctorName":"Demo physician","appointmentDate":str(date.today()+timedelta(days=1)),"reason":"Software test"},a,201)
assert appointment["id"] not in [r["id"] for r in api("/appointments",token=b)]
api(f"/appointments/{appointment['id']}","DELETE",token=b,expected=404)
api(f"/appointments/{appointment['id']}","DELETE",token=a,expected=204)
pdf = (Path(__file__).resolve().parents[1]/"frontend/public/sample-report.pdf").read_bytes()
boundary = uuid4().hex
data = (f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="sample.pdf"\r\nContent-Type: application/pdf\r\n\r\n'.encode() + pdf + f'\r\n--{boundary}--\r\n'.encode())
pdf_result = api("/reports/extract-pdf","POST",token=a,raw=data,content_type=f"multipart/form-data; boundary={boundary}")
assert "Demo marker A" in pdf_result["text"]
print("PASS: health, registration, login, auth, report analysis/CRUD, account isolation, appointments, PDF proxy.")
print("Two fictional test accounts remain; generated reports and appointments were deleted.")
