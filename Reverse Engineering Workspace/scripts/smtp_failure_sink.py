import asyncio
import json
import signal
from pathlib import Path
from aiosmtpd.controller import Controller

STATE = Path("smtp-failure-state.json")

class InjectedFailureHandler:
    def __init__(self):
        self.mail_attempts = 0
        self.accepted = []
        self.rejected = []

    def persist(self):
        STATE.write_text(json.dumps({
            "mailFromAttempts": self.mail_attempts,
            "acceptedMessages": self.accepted,
            "rejectedAttempts": self.rejected,
            "injection": "Second MAIL FROM receives 451 after first message is accepted."
        }, indent=2), encoding="utf-8")

    async def handle_MAIL(self, server, session, envelope, address, mail_options):
        self.mail_attempts += 1
        if self.mail_attempts == 2:
            self.rejected.append({
                "attempt": self.mail_attempts,
                "mailFrom": address,
                "smtpReply": "451 4.3.0 Synthetic injected failure"
            })
            self.persist()
            return "451 4.3.0 Synthetic injected failure"
        envelope.mail_from = address
        self.persist()
        return "250 2.1.0 Sender accepted"

    async def handle_RCPT(self, server, session, envelope, address, rcpt_options):
        envelope.rcpt_tos.append(address)
        return "250 2.1.5 Recipient accepted"

    async def handle_DATA(self, server, session, envelope):
        self.accepted.append({
            "mailFrom": envelope.mail_from,
            "recipients": list(envelope.rcpt_tos),
            "subject": next((line[9:].strip() for line in envelope.content.decode("utf-8", "replace").splitlines() if line.lower().startswith("subject:")), ""),
            "bodyContainsSyntheticTemplate": "synthetic capture message" in envelope.content.decode("utf-8", "replace")
        })
        self.persist()
        return "250 2.0.0 Message accepted by synthetic test server"

async def main():
    handler = InjectedFailureHandler()
    controller = Controller(handler, hostname="127.0.0.1", port=25)
    controller.start()
    print("Synthetic SMTP server listening on 127.0.0.1:25; second MAIL FROM will fail.", flush=True)
    stop = asyncio.Event()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, stop.set)
    await stop.wait()
    controller.stop()
    handler.persist()

if __name__ == "__main__":
    asyncio.run(main())
