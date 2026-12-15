#!/usr/bin/env python3
"""Gmail SMTP transport matching the proven smtplib GitHub Actions workflow."""
import json
import smtplib
import ssl
import socket
import sys
from email.message import EmailMessage
from email.utils import formataddr
from email.utils import make_msgid


class IPv4SMTP(smtplib.SMTP):
    """Prefer IPv4 explicitly; some hosted runtimes have unusable IPv6 egress."""
    def _get_socket(self, host, port, timeout):
        last_error = None
        for family, socktype, proto, _canonname, address in socket.getaddrinfo(
            host, port, socket.AF_INET, socket.SOCK_STREAM
        ):
            connection = socket.socket(family, socktype, proto)
            connection.settimeout(timeout)
            try:
                connection.connect(address)
                return connection
            except OSError as exc:
                last_error = exc
                connection.close()
        if last_error:
            raise last_error
        raise OSError("No IPv4 address was available for Gmail SMTP.")


def main():
    payload = json.load(sys.stdin)
    email = payload["email"].strip().lower()
    password = "".join(payload["appPassword"].split())
    if not email or not password:
        raise ValueError("Gmail sender credentials are required.")

    with IPv4SMTP("smtp.gmail.com", 587, timeout=15) as server:
        server.ehlo()
        server.starttls(context=ssl.create_default_context())
        server.ehlo()
        server.login(email, password)

        if payload["action"] == "verify":
            print(json.dumps({"connected": True, "email": email}))
            return

        message = EmailMessage()
        message["From"] = formataddr((payload["fromName"], email))
        message["To"] = payload["to"]
        message["Reply-To"] = payload["replyTo"]
        message["Subject"] = payload["subject"]
        message["Message-ID"] = make_msgid()
        message.set_content(payload["text"])
        if payload.get("html"):
            message.add_alternative(payload["html"], subtype="html")
        refused = server.send_message(message)
        if refused:
            raise RuntimeError("Gmail refused the recipient.")
        print(json.dumps({"accepted": True, "messageId": message["Message-ID"]}))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # Never print credentials or the message body.
        print(json.dumps({"error": str(exc)[:500]}), file=sys.stderr)
        sys.exit(1)
