# Roundcube Webmail 1.7.7 — SMTP rejection, timeout, and ambiguous acceptance

- Workflow: [Roundcube SMTP fault matrix run #7](https://github.com/REMAREMA6/simple-mailer/actions/runs/48835236582) — **passed**.
- Artifact: [16550562634](https://github.com/REMAREMA6/simple-mailer/actions/runs/48835236582/artifacts/16550562634)
- Artifact SHA-256: `116dcdf328b60e40e2d69344b520794ba60f3b572dda245bf665525a4456492d`
- Artifact size: 1,874,819 bytes; retention through 2027-01-10.
- Source: `roundcube/roundcubemail@3b774bc6272db5eeb680a802d83eb75d86a6fbb6`
- Roundcube image digest: `sha256:78658af19b96e0e82071f83e2de2ca5c398bb2157d342a7869fcd64a18c0515a`
- Runtime: Ubuntu 24.04, Chromium 143, Playwright 1.57.0, Python 3.12 custom SMTP fault sink, GreenMail 2.1.15 for IMAP.
- SMTP timeout override: `$config['smtp_timeout'] = 5;` (five seconds) in a dedicated disposable Roundcube instance.
- Safety: isolated Docker network; GreenMail used only for the synthetic IMAP mailbox; all SMTP submissions went to the custom local fault sink on the private network. The sink has no relay and no external delivery route.

## Test matrix and observed UI behaviour

| Scenario | Injected SMTP behaviour | Roundcube UI result | Compose retained | Sink acceptance |
|---|---|---|---|---|
| MAIL temporary rejection | `451 4.3.0` | `SMTP Error (451): Failed to set sender …` | Yes | 0 |
| MAIL permanent rejection | `550 5.1.0` | `SMTP Error (550): Failed to set sender …` | Yes | 0 |
| RCPT temporary rejection | `450 4.2.0` | `SMTP Error (450): Failed to add recipient …` | Yes | 0 |
| RCPT permanent rejection | `550 5.1.1` | `SMTP Error (550): Failed to add recipient …` | Yes | 0 |
| DATA-stage rejection | `554 5.6.0` after complete DATA body | `SMTP Error: [554] 5.6.0 Synthetic DATA-stage rejection` | Yes | 0 |
| DATA response timeout | Server delayed 15 seconds; Roundcube SMTP timeout set to 5 seconds; no acceptance persisted | `SMTP Error: [-1]` | Yes | 0 |
| Ambiguous acceptance, first attempt | Sink durably stored DATA, then closed TCP before final `250` | `SMTP Error: [-1]` | Yes | 1 stored |
| Ambiguous acceptance, manual retry | Same compose content was resubmitted; sink returned `250` | Compose closed after retry | No | 1 additional stored |

The independent ledger verifier passed all assertions: none of the five explicit SMTP rejections or the no-acceptance timeout produced an accepted message; the ambiguous case produced exactly two accepted copies, one stored before the final `250` was lost and one accepted with `250` after manual retry. Both copies carried the same RFC Message-ID.

## What this establishes about Roundcube

1. Roundcube displays the server's exact 4xx/5xx code and the SMTP stage context for MAIL FROM, RCPT TO and DATA failures.
2. For all explicit rejections and the tested timeout, the composer remains open with the original subject and recipient, allowing the user to correct or retry.
3. The tested five-second SMTP timeout surfaced as the generic `SMTP Error: [-1]`; that message alone does not tell the user whether the remote server accepted the message.
4. When the sink had already persisted the message but the final `250` reply was lost, Roundcube reported a send error and kept the composer open. A manual retry submitted the same Message-ID again, and the sink recorded a second accepted copy.
5. Roundcube did not automatically retry any of these cases in this test. The duplicate occurred only after the test explicitly activated Send again.

## Protocol interpretation and implications

[RFC 5321, Section 4.2.1](https://www.rfc-editor.org/rfc/rfc5321.html#section-4.2.1) distinguishes 4yz transient negative completion replies from 5yz permanent negative completion replies. Section 4.2.5 explains that a positive completion reply after the end-of-DATA marker means the receiving SMTP server accepts responsibility for the message. The experiment demonstrates why losing that final reply creates an uncertain client outcome: the server may already have stored the message even though the client displays a failure.

This is not a Roundcube-specific exactly-once guarantee. SMTP submission across a network cannot be assumed exactly-once merely because the client receives an error. A sender must distinguish:
- a known rejection before acceptance;
- a known timeout where the test sink did not persist the message; and
- an ambiguous connection loss after the server may have accepted the message.

A blind retry after an ambiguous outcome can create duplicates. A durable sender should record an attempt and its state, preserve the provider's response/connection boundary, and treat a lost final acknowledgement as **unknown outcome**, not confidently failed or succeeded. Any deduplication/idempotency mechanism must be explicitly supported by the selected provider or implemented at the application boundary; this test does not establish that SMTP itself supplies idempotency.

## Limits

- These are deterministic injected responses from a custom SMTP sink, not a real provider. The test covers MAIL FROM 451/550, RCPT TO 450/550, DATA 554, one five-second client timeout and one lost-final-ack ambiguity pattern.
- The timeout case deliberately closed without persisting the message. It does not represent every possible timeout point; a timeout before connect, during TLS/authentication, while writing DATA, or while waiting for the final reply may have different server-side outcomes.
- The ambiguous case deliberately persisted the full message before dropping the connection. It proves the duplicate risk for this retry sequence, not that every provider will behave the same way.
- The second accepted copy was verified in the isolated SMTP sink ledger. The Sent folder in this separate fault-injection instance did not show the subject after retry; Sent-copy behaviour for this alternate SMTP endpoint was not used as the acceptance oracle.
- No real external recipients were contacted. SMTP acceptance by this local sink is not proof of final delivery.
- No automatic retry policy, provider-specific retry schedule, or cross-provider idempotency contract was tested.

## Reproducibility and raw evidence

The Actions artifact contains browser video, per-case screenshots and HTML, browser request/response observations, SMTP command/reply event records, the accepted-message ledger, the independent verification summary, and container logs/metadata. The executable harness is:
- `Reverse Engineering Workspace/scripts/roundcube-smtp-faults.mjs`
- `Reverse Engineering Workspace/scripts/smtp-fault-server.py`
- `.github/workflows/roundcube-smtp-faults.yml`

Machine-readable capture records are in `Reverse Engineering Workspace/software-rules/roundcube-capture.json`.
