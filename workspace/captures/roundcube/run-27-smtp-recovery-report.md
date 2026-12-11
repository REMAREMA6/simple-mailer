# Roundcube Webmail 1.7.7 — SMTP outage and manual recovery, run #27

- Workflow: [Roundcube runtime capture run 48807954760](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807954760)
- Source: `roundcube/roundcubemail@3b774bc6272db5eeb680a802d83eb75d86a6fbb6`
- Runtime: Roundcube 1.7.7 Apache image; GreenMail 2.1.15; Ubuntu 24.04; Chromium 143 / Playwright 1.57.0.
- Safety: synthetic mailbox and recipient only; GreenMail remained a local test server.
- Artifact: [16534484736](https://github.com/REMAREMA6/simple-mailer/actions/runs/48807954760/artifacts/16534484736)
- Artifact SHA-256: `a97529ab29a1f24ad4ae650f03aee5161adf690cc2984faf0ff778d5ac7d1d02`

## Controlled failure and recovery

1. The browser composed `RC-SMTP-RECOVERED-001` for `test1@example.com`.
2. The workflow disconnected GreenMail from the private Docker network immediately before Send. GreenMail remained running, preserving its mailbox state.
3. Roundcube displayed: `SMTP Error (): Connection to server failed.`
4. The compose form remained open and retained the recipient, subject and body.
5. GreenMail was reconnected to the same network.
6. The user-equivalent Playwright action manually retried Send using the retained form.
7. Roundcube closed the compose form and displayed `RC-SMTP-RECOVERED-001` in Sent.
8. Independent IMAP verification found the message in Sent; its flags included `\\Seen`.

<badge color="success">Observed and independently verified</badge>

## Supported finding

For this controlled connection-loss case, Roundcube surfaces the SMTP connection error without discarding the current compose content. After service connectivity returns, a manual retry can succeed and create a Sent copy.

## Limits

- This was a connection-unreachable condition, not a server-returned SMTP 4xx/5xx response.
- Automatic retry, SMTP DATA-stage rejection, timeout variants and ambiguous-acceptance duplicate handling remain untested.
- The test does not establish external recipient delivery; GreenMail is a local SMTP sink.
