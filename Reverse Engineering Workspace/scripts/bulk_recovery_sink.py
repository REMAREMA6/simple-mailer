from aiosmtpd.controller import Controller
from email import message_from_bytes
from pathlib import Path
import json, os, threading

LEDGER = Path(os.environ["LEDGER_PATH"])
state = {"mail_attempts": 0, "failed_once": False}
lock = threading.Lock()

class Sink:
    async def handle_MAIL(self, server, session, envelope, address, mail_options):
        with lock:
            state["mail_attempts"] += 1
            if state["mail_attempts"] == 2 and not state["failed_once"]:
                state["failed_once"] = True
                return "451 4.3.0 injected temporary failure for second recipient"
        envelope.mail_from = address
        return "250 2.1.0 sender accepted"

    async def handle_RCPT(self, server, session, envelope, address, rcpt_options):
        envelope.rcpt_tos.append(address)
        return "250 2.1.5 recipient accepted"

    async def handle_DATA(self, server, session, envelope):
        parsed = message_from_bytes(envelope.original_content)
        row = {
            "recipient": envelope.rcpt_tos[0] if envelope.rcpt_tos else None,
            "recipients": list(envelope.rcpt_tos),
            "messageId": parsed.get("Message-ID"),
            "subject": parsed.get("Subject"),
            "dataBytes": len(envelope.original_content),
        }
        with lock:
            existing = json.loads(LEDGER.read_text()) if LEDGER.exists() else []
            existing.append(row)
            LEDGER.write_text(json.dumps(existing, indent=2))
        return "250 2.0.0 stored in isolated test ledger"

controller = Controller(Sink(), hostname="127.0.0.1", port=2525)
controller.start()
Path(os.environ["READY_PATH"]).write_text("ready")
try:
    threading.Event().wait()
finally:
    controller.stop()
