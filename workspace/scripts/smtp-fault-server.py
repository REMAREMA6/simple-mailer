#!/usr/bin/env python3
"""Deterministic SMTP fault server for isolated Roundcube research.

Modes are selected by an isolated control file. All accepted messages are written to
JSONL; no network route or relay to the public Internet exists.
"""
import asyncio
import base64
import json
import os
from datetime import datetime, timezone
from pathlib import Path

HOST = "0.0.0.0"
PORT = 2525
OUT = Path(os.environ.get("SMTP_FAULT_OUT", "/evidence"))
OUT.mkdir(parents=True, exist_ok=True)
STATE = OUT / "smtp-fault-state.json"
MESSAGES = OUT / "smtp-fault-accepted.jsonl"
EVENTS = OUT / "smtp-fault-events.jsonl"
CONTROL = OUT / "control.json"

def current_mode():
    try:
        return json.loads(CONTROL.read_text(encoding="utf-8")).get("mode", "normal")
    except (FileNotFoundError, json.JSONDecodeError):
        return "normal"

def log(path, value):
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(value, ensure_ascii=False) + "\n")

def snapshot():
    accepted = []
    if MESSAGES.exists():
        for line in MESSAGES.read_text(encoding="utf-8").splitlines():
            if line.strip():
                accepted.append(json.loads(line))
    events = []
    if EVENTS.exists():
        for line in EVENTS.read_text(encoding="utf-8").splitlines():
            if line.strip():
                events.append(json.loads(line))
    STATE.write_text(json.dumps({"acceptedMessages": accepted, "events": events}, indent=2), encoding="utf-8")

async def handle(reader, writer):
    peer = str(writer.get_extra_info("peername"))
    mode = "normal"
    sender = ""
    recipients = []
    auth_stage = 0
    data_attempt = 0
    writer.write(b"220 smtp-fault ESMTP ready\r\n")
    await writer.drain()
    try:
        while not reader.at_eof():
            raw = await reader.readline()
            if not raw:
                break
            line = raw.decode("utf-8", "replace").rstrip("\r\n")
            upper = line.upper()
            log(EVENTS, {"at": datetime.now(timezone.utc).isoformat(), "peer": peer, "command": "[redacted SMTP AUTH payload]" if auth_stage in (1, 2) or upper.startswith("AUTH PLAIN") else line[:300]})
            if upper.startswith(("EHLO ", "HELO ")):
                writer.write(b"250-smtp-fault\r\n250-AUTH PLAIN LOGIN\r\n250 SIZE 10485760\r\n")
            elif upper.startswith("AUTH PLAIN"):
                writer.write(b"235 2.7.0 Authentication successful\r\n")
            elif upper == "AUTH LOGIN":
                auth_stage = 1
                writer.write(b"334 VXNlcm5hbWU6\r\n")
            elif auth_stage == 1:
                auth_stage = 2
                writer.write(b"334 UGFzc3dvcmQ6\r\n")
            elif auth_stage == 2:
                auth_stage = 0
                writer.write(b"235 2.7.0 Authentication successful\r\n")
            elif upper.startswith("MAIL FROM:"):
                sender = line[10:].strip().strip("<>")
                recipients = []
                mode = current_mode()
                if mode == "mail-451":
                    writer.write(b"451 4.3.0 Synthetic temporary MAIL FROM rejection\r\n")
                elif mode == "mail-550":
                    writer.write(b"550 5.1.0 Synthetic permanent MAIL FROM rejection\r\n")
                else:
                    writer.write(b"250 2.1.0 Sender accepted\r\n")
            elif upper.startswith("RCPT TO:"):
                address = line[8:].strip().strip("<>")
                mode = current_mode()
                if mode == "rcpt-450":
                    writer.write(b"450 4.2.0 Synthetic temporary recipient rejection\r\n")
                elif mode == "rcpt-550":
                    writer.write(b"550 5.1.1 Synthetic permanent recipient rejection\r\n")
                else:
                    recipients.append(address)
                    writer.write(b"250 2.1.5 Recipient accepted\r\n")
            elif upper == "DATA":
                if not recipients:
                    writer.write(b"503 5.5.1 Need RCPT TO first\r\n")
                else:
                    writer.write(b"354 End data with <CR><LF>.<CR><LF>\r\n")
                    await writer.drain()
                    chunks = []
                    while True:
                        data_line = await reader.readline()
                        if not data_line:
                            break
                        if data_line in (b".\r\n", b".\n"):
                            break
                        if data_line.startswith(b".."):
                            data_line = data_line[1:]
                        chunks.append(data_line)
                    payload = b"".join(chunks).decode("utf-8", "replace")
                    subject = next((x[8:].strip() for x in payload.splitlines() if x.lower().startswith("subject:")), "")
                    recipient = recipients[0].lower()
                    data_attempt += 1
                    mode = current_mode()
                    event = {"at": datetime.now(timezone.utc).isoformat(), "stage": "DATA", "mode": mode, "recipient": recipient, "subject": subject, "attempt": data_attempt}
                    if mode == "data-554":
                        log(EVENTS, {**event, "result": "554-rejected"})
                        writer.write(b"554 5.6.0 Synthetic DATA-stage rejection\r\n")
                    elif mode == "timeout":
                        log(EVENTS, {**event, "result": "delayed-without-acceptance"})
                        await writer.drain()
                        await asyncio.sleep(15)
                        # No message is persisted; close without a final reply.
                        writer.close()
                        await writer.wait_closed()
                        return
                    elif mode == "ambiguous-first":
                        record = {"at": datetime.now(timezone.utc).isoformat(), "sender": sender, "recipients": recipients, "subject": subject, "rawMessage": payload, "acceptance": "stored-before-final-250-lost", "attempt": data_attempt}
                        log(MESSAGES, record)
                        snapshot()
                        log(EVENTS, {**event, "result": "stored-then-connection-dropped-before-250"})
                        # Simulate a lost final SMTP acceptance reply after durable acceptance.
                        writer.close()
                        await writer.wait_closed()
                        return
                    else:
                        record = {"at": datetime.now(timezone.utc).isoformat(), "sender": sender, "recipients": recipients, "subject": subject, "rawMessage": payload, "acceptance": "250-returned", "attempt": data_attempt}
                        log(MESSAGES, record)
                        snapshot()
                        log(EVENTS, {**event, "result": "250-accepted"})
                        writer.write(b"250 2.0.0 Message accepted by isolated SMTP test sink\r\n")
            elif upper == "RSET":
                sender, recipients = "", []
                writer.write(b"250 2.0.0 Reset\r\n")
            elif upper == "NOOP":
                writer.write(b"250 2.0.0 OK\r\n")
            elif upper == "QUIT":
                writer.write(b"221 2.0.0 Bye\r\n")
                await writer.drain()
                break
            else:
                writer.write(b"250 2.0.0 OK\r\n")
            await writer.drain()
    except (ConnectionError, asyncio.IncompleteReadError, BrokenPipeError) as exc:
        log(EVENTS, {"at": datetime.now(timezone.utc).isoformat(), "peer": peer, "connectionError": str(exc)})
    finally:
        if not writer.is_closing():
            writer.close()
            try:
                await writer.wait_closed()
            except Exception:
                pass
        snapshot()

async def main():
    server = await asyncio.start_server(handle, HOST, PORT)
    print(f"SMTP fault sink listening on {HOST}:{PORT}; no relay configured", flush=True)
    async with server:
        await server.serve_forever()

if __name__ == "__main__":
    asyncio.run(main())
