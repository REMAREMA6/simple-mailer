from pathlib import Path
from openpyxl import Workbook
import json, os

case = os.environ["IMPORT_CASE"]
fixtures = {
    "mixed-invalid-middle": [
        ("First Valid", "first@example.test"),
        ("Malformed", "not-an-email"),
        ("Later Valid", "later@example.test"),
    ],
    "leading-trailing-whitespace": [("Whitespace", "  spaced@example.test  ")],
    "mixed-case": [("Mixed Case", "Mixed.Case@Example.Test")],
    "display-name": [("Display Name", "Display Person <display@example.test>")],
}
if case not in fixtures:
    raise SystemExit(f"Unknown IMPORT_CASE: {case}")
rows = fixtures[case]
root = Path(".")
wb = Workbook()
ws = wb.active
ws.title = "Recipients"
ws.append(["email", "name"])
for name, email in rows:
    ws.append([email, name])
wb.save(root / "recipients.xlsx")
(root / "email-template.html").write_text("<html><body>Hello [name]</body></html>", encoding="utf-8")
settings = {
    "fromName": "Synthetic Import Matrix",
    "fromEmail": "sender@example.test",
    "emailSubject": f"Import matrix {case}",
    "emailHtmlTemplate": "email-template.html",
    "recipientsExcelFile": "recipients.xlsx",
    "smtpSettings": {"host": "127.0.0.1", "username": "", "password": ""},
    "delayBetweenEmailsMilliseconds": 0,
    "startRow": 2,
}
(root / "appsettings.json").write_text(json.dumps(settings, indent=2), encoding="utf-8")
(root / "fixture.json").write_text(json.dumps({"case": case, "rows": rows}, indent=2), encoding="utf-8")
print(json.dumps({"case": case, "rows": rows}, indent=2))
