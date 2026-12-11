# Roundcube 1.7.7 — controlled SMTP outage and manual recovery (run 27)

- Workflow: [Roundcube runtime run 48807954760](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807954760)
- Artifact: [16534484736](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807954760/artifacts/16534484736)
- Artifact SHA-256: `a97529ab29a1f24ad4ae650f03aee5161adf690cc2984faf0ff778d5ac7d1d02`
- Reference: Roundcube 1.7.7, source commit `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`
- Test mail service: GreenMail 2.1.15.
- Runner/browser: Ubuntu 24.04, Chromium 143, Playwright 1.57.0.
- Safety boundary: synthetic mailbox and recipient only; GreenMail is local and no external delivery is attempted.

## Failure injection

The workflow disconnected the running GreenMail container from Roundcube's private Docker network immediately before submitting a composed message. Roundcube itself remained reachable, and GreenMail stayed running so its in-memory mailbox could be preserved after reconnect.

## Observed behaviour

1. The test composed a message to `test1@example.com` with subject `RC-SMTP-RECOVERED-001`.
2. Send was activated while GreenMail was unreachable.
3. Roundcube displayed: `SMTP Error (): Connection to server failed.`
4. The compose form remained open with recipient, subject and body intact.
5. The workflow reconnected GreenMail to the same private network.
6. The test manually activated Send again.
7. The compose form closed and the Sent folder listed `RC-SMTP-RECOVERED-001`.
8. Independent IMAP verification found the message in Sent and confirmed its `\\Seen` flag.

## Supported rule

For this Roundcube version and this connection-loss condition, a failed SMTP connection is surfaced in the UI without discarding the compose fields. The user can manually retry after connectivity returns; the successful retry produces a Sent copy.

## Limits

- This was a network-unreachable condition, not an SMTP 4xx/5xx rejection response.
- Automatic retry, connection timeout variants, SMTP DATA-stage failure, and ambiguous acceptance (server accepted the message but the client did not receive confirmation) were not tested.
- It does not prove external delivery; GreenMail is a local test server.
