import json, tempfile, sys
from pathlib import Path
sys.path.insert(0, str(Path.cwd()))
from docx import Document
from iris.parsers import extract_from_file

with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp) / "iris-docx-reference.docx"
    doc = Document()
    table = doc.add_table(rows=1, cols=2)
    table.rows[0].cells[0].text = "Company"
    table.rows[0].cells[1].text = "Email"
    for company, email in [
        ("Acme Labs", "user@example.test"),
        ("Invalid Row", "not-an-email"),
        ("Duplicate Row", "user@example.test"),
        ("Northwind", "other@example.test"),
    ]:
        cells = table.add_row().cells
        cells[0].text = company
        cells[1].text = email
    doc.save(path)
    recipients = extract_from_file(path)
    observed = [{"company": r.company, "email": r.email} for r in recipients]
    assert [r["email"] for r in observed] == ["user@example.test", "other@example.test"], observed
    result = {
        "reference": "Iris",
        "sourceRevision": "fd7ddb3f1ba735887be0a403aaea7df7769ddd58",
        "fixture": "synthetic DOCX table with header, invalid row, duplicate and second valid recipient",
        "result": observed,
        "assertions": {
            "validAddressesExtracted": 2,
            "invalidAddressExcluded": True,
            "duplicateAddressRemoved": True,
            "firstOccurrenceRetained": True
        }
    }
    out = Path("../../simple-mailer/Reverse Engineering Workspace/captures/iris-docx-probe.json")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=2))
