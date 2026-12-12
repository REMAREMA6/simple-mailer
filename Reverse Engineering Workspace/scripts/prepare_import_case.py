from pathlib import Path
from openpyxl import Workbook
import json
import os

case = os.environ["IMPORT_CASE"]
rows = {
    "blank-email": [("No Address", None)],
    "invalid-email": [("Invalid Address", "not-an-email")],
    "duplicate-email": [
        ("Duplicate First", "duplicate@example.test"),
        ("Duplicate Second", "duplicate@example.test"),
    ],
}[case]

root = Path(".")
wb = Workbook()
ws = wb.active
ws.title = "Recipients"
ws.append(["email", "name"])
for name, email in rows:
    ws.append([email, name])
wb.save(root / "recipients.xlsx")
(root / "email-template.html").write_text(
    "<html><body><p>Hello [name], synthetic import test.</p></body></html>",
    encoding="utf-8",
)
settings = {
    "fromName": "Simple Mailer Import Capture",
    "fromEmail": "sender@example.test",
    "emailSubject": f"Synthetic import case {case}",
    "emailHtmlTemplate": "email-template.html",
    "recipientsExcelFile": "recipients.xlsx",
    "smtpSettings": {"host": "127.0.0.1", "username": "", "password": ""},
    "delayBetweenEmailsMilliseconds": 0,
    "startRow": 2,
}
(root / "appsettings.json").write_text(json.dumps(settings, indent=2), encoding="utf-8")
print(json.dumps({"case": case, "rows": rows}, indent=2))
