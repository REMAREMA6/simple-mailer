from pathlib import Path
from openpyxl import Workbook
import json

root = Path(".")
wb = Workbook()
ws = wb.active
ws.title = "Recipients"
ws.append(["email", "name"])
ws.append(["capture-one@example.test", "Capture One"])
ws.append(["capture-two@example.test", "Capture Two"])
wb.save(root / "recipients.xlsx")

(root / "email-template.html").write_text(
    "<html><body><p>Hello [name], this is a synthetic capture message.</p></body></html>",
    encoding="utf-8",
)
settings = {
    "fromName": "Simple Mailer Capture",
    "fromEmail": "sender@example.test",
    "emailSubject": "Synthetic bulk-send capture",
    "emailHtmlTemplate": "email-template.html",
    "recipientsExcelFile": "recipients.xlsx",
    "smtpSettings": {"host": "127.0.0.1", "username": "", "password": ""},
    "delayBetweenEmailsMilliseconds": 50,
    "startRow": 2,
}
(root / "appsettings.json").write_text(json.dumps(settings, indent=2), encoding="utf-8")
