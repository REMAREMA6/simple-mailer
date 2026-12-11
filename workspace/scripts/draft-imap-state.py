"""Dump the synthetic GreenMail mailbox state (all folders) as JSON.

Usage: python3 draft-imap-state.py <user> <password>

Read-only: folders are selected read-only and messages are fetched with BODY.PEEK so
that the verifier never changes flags. Used as an independent check of what the
Roundcube UI claims about Drafts, Trash and Sent.
"""
import email
import imaplib
import json
import os
import re
import sys
from datetime import datetime, timezone
from email import policy

user, password = sys.argv[1], sys.argv[2]
host = os.environ.get("GREENMAIL_HOST", "127.0.0.1")
port = int(os.environ.get("GREENMAIL_IMAP_PORT", "3143"))

client = imaplib.IMAP4(host, port)
client.login(user, password)

folders = ["INBOX", "Drafts", "Sent", "Trash"]
status, rows = client.list()
for row in rows or []:
    line = row.decode("utf-8", "replace")
    match = re.search(r'"([^"]+)"\s*$', line) or re.search(r"\s(\S+)\s*$", line)
    if match and match.group(1) not in folders:
        folders.append(match.group(1))

result = {
    "capturedAt": datetime.now(timezone.utc).isoformat(),
    "user": user,
    "folders": folders,
    "mailboxes": {},
}

for folder in folders:
    status, _ = client.select('"%s"' % folder, readonly=True)
    if status != "OK":
        result["mailboxes"][folder] = None
        continue
    status, data = client.uid("SEARCH", None, "ALL")
    uids = data[0].split() if status == "OK" and data and data[0] else []
    items = []
    for uid in uids:
        status, fetched = client.uid("FETCH", uid, "(FLAGS BODY.PEEK[])")
        header, raw = b"", b""
        for part in fetched or []:
            if isinstance(part, tuple):
                header += part[0]
                raw = part[1]
            elif isinstance(part, bytes):
                header += part
        flags_match = re.search(rb"FLAGS \(([^)]*)\)", header)
        message = email.message_from_bytes(raw, policy=policy.default)
        body = message.get_body(preferencelist=("plain", "html"))
        text = body.get_content() if body is not None else ""
        items.append(
            {
                "uid": int(uid),
                "subject": str(message["Subject"] or ""),
                "messageId": str(message["Message-ID"] or ""),
                "flags": flags_match.group(1).decode("ascii", "replace").split() if flags_match else [],
                "bodyPreview": text.strip()[:300],
            }
        )
    result["mailboxes"][folder] = items

client.logout()
print(json.dumps(result))
