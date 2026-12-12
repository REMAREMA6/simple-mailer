import imaplib
import json
import os
import re
from datetime import datetime, timezone

host = os.environ.get("GREENMAIL_HOST", "127.0.0.1")
port = int(os.environ.get("GREENMAIL_IMAP_PORT", "3143"))
username = "test1"
password = "pwd1"

client = imaplib.IMAP4(host, port)
client.login(username, password)
status, folder_rows = client.list()
if status != "OK":
    raise RuntimeError("Could not list GreenMail folders")

folders = []
for row in folder_rows or []:
    line = row.decode("utf-8", "replace")
    match = re.search(r'"([^"]+)"\s*$', line)
    if match:
        folders.append(match.group(1))

def find_subject(folder, subject):
    status, _ = client.select(f'"{folder}"', readonly=True)
    if status != "OK":
        return {"folder": folder, "available": False, "found": False}
    status, data = client.search(None, "SUBJECT", f'"{subject}"')
    if status != "OK":
        return {"folder": folder, "available": True, "found": False}
    ids = data[0].split()
    if not ids:
        return {"folder": folder, "available": True, "found": False}

    # Fetch FLAGS separately. Combining FLAGS with a BODY literal made the
    # earlier verifier parse imaplib's literal terminator instead of metadata.
    status, fetched = client.fetch(ids[-1], "(FLAGS)")
    if status != "OK":
        raise RuntimeError(f"Could not fetch flags for {folder}/{subject}: {fetched!r}")
    entries = []
    for part in fetched or []:
        if isinstance(part, tuple):
            entries.extend(item for item in part if isinstance(item, bytes))
        elif isinstance(part, bytes):
            entries.append(part)
    metadata = b" ".join(entries)
    flags_match = re.search(rb"\bFLAGS\s+\(([^)]*)\)", metadata)
    if not flags_match:
        raise RuntimeError(f"IMAP FETCH response did not contain FLAGS for {folder}/{subject}: {metadata!r}")
    flags = flags_match.group(1).decode("ascii", "replace").split()
    return {
        "folder": folder,
        "available": True,
        "found": True,
        "messageId": ids[-1].decode("ascii", "replace"),
        "flags": flags,
        "seen": "\\Seen" in flags,
        "fetchMetadata": metadata.decode("utf-8", "replace")
    }

results = {
    "capturedAt": datetime.now(timezone.utc).isoformat(),
    "server": {"host": host, "port": port},
    "folders": folders,
    "checks": {
        "inboxSeed": find_subject("INBOX", "RC-SEED-INBOX-001"),
        "inboxArrivalAfterRefresh": find_subject("INBOX", "RC-ARRIVAL-REFRESH-001"),
        "draft": find_subject("Drafts", "RC-DRAFT-001"),
        "sent": find_subject("Sent", "RC-SENT-001"),
        "sentAfterRecovery": find_subject("Sent", "RC-SMTP-RECOVERED-001"),
        "autosavedDraft": find_subject("Drafts", "RC-AUTOSAVE-001")
    }
}
client.logout()
os.makedirs("Reverse Engineering Workspace/captures/roundcube", exist_ok=True)
with open("Reverse Engineering Workspace/captures/roundcube/mailbox-verification.json", "w") as handle:
    json.dump(results, handle, indent=2)

assert not results["checks"]["inboxSeed"]["found"], "Original seed message should have been removed when creating the empty Inbox state"
assert results["checks"]["inboxArrivalAfterRefresh"]["found"], "Newly arrived message missing from INBOX over IMAP"
assert not results["checks"]["inboxArrivalAfterRefresh"]["seen"], "Newly arrived message should remain unread after list refresh"
assert results["checks"]["draft"]["found"], "Saved draft missing from Drafts folder"
assert results["checks"]["sent"]["found"], "Individual sent message missing from Sent folder"
observations_path = "Reverse Engineering Workspace/captures/roundcube/observations.json"
if os.path.exists(observations_path):
    with open(observations_path, encoding="utf-8") as handle:
        observed = json.load(handle)
    smtp_scenario = next((item for item in observed.get("scenarios", []) if item.get("id") == "RC-17"), None)
    if smtp_scenario and smtp_scenario.get("details", {}).get("retrySucceeded"):
        assert results["checks"]["sentAfterRecovery"]["found"], "Recovered SMTP retry was not found in Sent over IMAP"
    autosave_scenario = next((item for item in observed.get("scenarios", []) if item.get("id") == "RC-18"), None)
    if autosave_scenario and autosave_scenario.get("details", {}).get("draftVisibleAfterWait"):
        assert results["checks"]["autosavedDraft"]["found"], "UI-observed autosaved draft was not found over IMAP"
print(json.dumps(results, indent=2))
