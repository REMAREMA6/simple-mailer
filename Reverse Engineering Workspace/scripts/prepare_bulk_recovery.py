from pathlib import Path
from openpyxl import Workbook
import json, os
mode=os.environ["RECOVERY_MODE"]
root=Path(".")
rows=[("First","first@example.test"),("Second","second@example.test"),("Third","third@example.test")]
wb=Workbook();ws=wb.active;ws.title="Recipients";ws.append(["email","name"])
for name,email in rows: ws.append([email,name])
wb.save("recipients.xlsx")
Path("email-template.html").write_text("<html><body>Hello [name]</body></html>",encoding="utf-8")
settings={"fromName":"Synthetic Recovery Test","fromEmail":"sender@example.test","emailSubject":"Item 10 recovery probe","emailHtmlTemplate":"email-template.html","recipientsExcelFile":"recipients.xlsx","smtpSettings":{"host":"127.0.0.1","username":"","password":""},"delayBetweenEmailsMilliseconds":0,"startRow":2}
Path("appsettings.json").write_text(json.dumps(settings,indent=2),encoding="utf-8")
Path("fixture.json").write_text(json.dumps({"mode":mode,"rows":rows,"initialStartRow":2},indent=2),encoding="utf-8")

print('Recovery fixture ready for the pinned reference. SMTP transport uses the reference default port 25; fault sink startup diagnostics are enabled.')
