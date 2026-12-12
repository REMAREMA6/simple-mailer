# Ordered work queue items 12–14 — cross-cutting Roundcube evidence

**Reference:** Roundcube Webmail 1.7.7, immutable revision `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`.
**Runtime:** [GitHub Actions run 48969511142](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142) — passed.
**Evidence artifact:** [16614713315](https://github.com/REMAREMA6/simple-mailer/actions/runs/48969511142/artifacts/16614713315) — SHA-256 `87fea6d3d32175de5d6b6c938769076e2302d068bcb89e2e1aa23179d3a3e2f7`.
**Environment:** Ubuntu 24.04, Roundcube 1.7.7 Apache image, GreenMail 2.1.15, Playwright 1.57.0, Chromium, axe-core 4.10.3.
**Safety boundary:** Two synthetic GreenMail users, 23 synthetic messages, private Docker network, no real mailbox, no real recipient, no external SMTP relay.

## Item 12 — API, authorization, mailbox isolation and security

### API request/response evidence

- Browser network instrumentation recorded the login POST and HTTP 302 redirect into the authenticated mail task.
- The authenticated Inbox list and unread-count actions were observed, including HTTP 200 responses and their content types.
- The run recorded 23 request/response events for the observed reload/list exchange.
- Request bodies, credentials, cookie values and CSRF token values were deliberately excluded.

### Authorization and mailbox isolation

Two independent authenticated browser contexts were used:

| Principal | Own Inbox marker | Other principal's marker |
|---|---:|---:|
| test1 | Visible | Not visible |
| test2 | Visible | Not visible |

The unauthenticated request to the mail task returned the login form; no mailbox content was exposed.

This is positive runtime evidence for the tested two-account Inbox isolation boundary. It is not a complete authorization policy matrix or a direct-object-reference test against arbitrary internal message IDs.

### Session and CSRF observations

- `roundcube_sessid` and `roundcube_sessauth` were both HttpOnly, SameSite=Lax and session-only.
- A 32-character CSRF token field was present. Its value was not retained.
- The test endpoint used HTTP on a private Docker network, so the Secure cookie attribute was false. HTTPS behaviour was not tested.
- No CSRF tampering/rejection, XSS payload, credential-at-rest, TLS failure or security-header test was performed.

**Item 12 status:** Runtime evidence captured; broader security and authorization properties remain explicitly partial.

## Item 13 — configuration, background processing and integrations

### Effective configuration

Docker inspection of the running Roundcube container confirmed:

| Setting | Effective value |
|---|---|
| IMAP host | `greenmail` |
| IMAP port | `3143` |
| SMTP host | `greenmail` |
| SMTP port | `3025` |
| Database | `sqlite` |

Roundcube and GreenMail containers were running on the isolated `roundcube-crosscutting` network. The capture also links the earlier source-default and runtime tests for the 10-minute session lifetime, 300-second draft autosave and keep-alive behaviour.

### Background processing

One POST request with `_task=mail` and `_action=refresh` was observed during a 65-second idle interval. Earlier runtime evidence remains linked:
- 12 keep-alive and 3 refresh requests over 180002ms in the session-expiry experiment.
- 300-second default draft autosave, including a timer-triggered save request at 300.006 seconds in the draft lifecycle experiment.

The 65-second run does not establish an exact refresh cadence; the prior captures establish the separate keep-alive and autosave behaviours.

### Integration boundary

- Two synthetic GreenMail accounts authenticated through IMAP and each listed their own mailbox data.
- The running SMTP endpoint was configured to GreenMail, with no external relay.
- Earlier runtime runs independently exercised SMTP individual sending, MAIL FROM and RCPT TO rejections, DATA rejection, final-response timeout, ambiguous acceptance and duplicate manual retry.
- SQLite was configured for Roundcube application metadata.

**Item 13 status:** Effective environment, background refresh and IMAP mailbox integration are runtime-observed. SMTP runtime evidence is linked from the existing dedicated SMTP test runs. Full resolved configuration and real-provider/TLS behaviour remain partial.

## Item 14 — performance, resources, keyboard and accessibility

### Bounded performance/resource sample

One browser navigation was measured with 22 synthetic Inbox messages at 1440×1000:

| Metric | Observed value |
|---|---:|
| DOMContentLoaded | 178.2 ms |
| Load event end | 197.9 ms |
| Resource entries | 21 |
| Encoded document body | 8,501 bytes |
| Document transfer size | 8,801 bytes |
| Browser JS heap | 17.1 MB |
| Message rows | 22 |
| Roundcube container | 0.01% CPU; 61.38 MiB memory |
| GreenMail container | 1.06% CPU; 114.6 MiB memory |

This is one hosted-runner sample, not a throughput benchmark or production capacity estimate. No repeated distribution, concurrency, saturation, large-message or long-duration test was performed.

### Responsive geometry

No horizontal overflow was observed at any tested viewport:

| Viewport width | Document width | Horizontal overflow |
|---:|---:|---|
| 390 px | 390 px | No |
| 768 px | 768 px | No |
| 1440 px | 1440 px | No |
| 1920 px | 1920 px | No |

### Keyboard and automated accessibility

- 30 keyboard Tab focus steps were captured.
- Chromium's browser accessibility tree was exported.
- 163 interactive controls were inventoried; 131 had a detected accessible name in the inventory.
- axe-core WCAG 2.1 A/AA reported 28 passed checks, 2 incomplete checks and 6 violation categories:
  - `aria-command-name` — serious
  - `aria-required-parent` — critical
  - `color-contrast` — serious
  - `link-name` — serious
  - `list` — serious
  - `meta-viewport` — critical

The artifact retains the exact affected DOM targets and contrast ratios. The report does not classify these as cosmetic; the critical/serious findings require remediation or explicit acceptance.

**Orca screen-reader probe:** A follow-up run launched Linux Orca 46.1 with AT-SPI2 2.52.0 and Speech Dispatcher, then sent 18 physical Tab events through X11. The artifact contains Orca's debug log, the focus sequence and the browser accessibility tree. Orca announced “Screen reader on” and the Chrome frame, but no Roundcube control announcements were captured. This is an inconclusive/negative automated assistive-technology result; it does not establish that a human user receives the expected announcements. Manual screen-reader verification remains required.

**Item 14 status:** Performance/resource sample, responsive geometry, keyboard focus and automated accessibility checks are captured. Full screen-reader conformance remains partial.

## Structured Software Rules records

`Reverse Engineering Workspace/software-rules/roundcube-capture.json` now contains the cross-cutting scenario, execution, eight observations, runtime rules, artifact evidence and property-level inventory updates. The capture explicitly preserves limitations rather than converting untested properties into passes.



### Follow-up Orca evidence

- [Orca runtime workflow run 48971301718](https://github.com/REMAREMA6/simple-mailer/actions/runs/48971301718) · [artifact 16615920703](https://github.com/REMAREMA6/simple-mailer/actions/runs/48971301718/artifacts/16615920703).
- Orca 46.1, AT-SPI2 2.52.0 and Speech Dispatcher 0.12.0-rc2 launched. Eighteen OS-level Tab events were recorded; the browser accessibility tree and focus sequence are retained.
- The speech log contained startup and browser-frame announcements only; no Roundcube control utterances were captured. The screen-reader property is **partial**, not passed. A human assistive-technology session is still needed.


## Source-derived checks at the pinned revision

These are source findings, separate from the runtime observations above. Reference: `roundcube/roundcubemail` commit `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`.

| Property | Source location | Source-derived behaviour | Runtime status |
|---|---|---|---|
| Session cookie flags | `program/lib/Roundcube/rcube.php:450–488` | Session cookies are cookies-only, HttpOnly, session-lifetime cookies; Secure is derived from HTTPS detection and SameSite is configurable. | HttpOnly, SameSite=Lax and session-only were observed; Secure=false on the intentionally HTTP-only isolated network. |
| CSRF request rejection | `program/include/rcmail.php:1254–1263` | `request_security_check()` calls `check_request()` and raises HTTP 403 on failure. | Token field presence was observed; an invalid-token rejection was not exercised. |
| CSRF form token insertion | `program/include/rcmail_output_html.php:1208–1216` | POST forms are given a hidden `_token` field from the request-token generator. | A 32-character token field was observed; its value was not retained. |
| Frame/referrer headers | `program/lib/Roundcube/rcube_output.php:170–190` | Privacy headers include DNS-prefetch off and same-origin Referrer-Policy; X-Frame-Options defaults to sameorigin unless configured otherwise. | Response headers were not collected in this run. |
| Message lookup scope | `program/actions/mail/show.php:50–75` | Message UID is obtained from the request, but the mailbox used for message construction is the current storage folder. | Two-account Inbox marker isolation passed; arbitrary cross-account/direct-object request matrix remains untested. |
| Inbox list scope | `program/actions/mail/list.php:76–86` | The list handler obtains the current folder from storage, synchronizes it, then lists headers for that folder. | Each independent account context saw its own Inbox and not the other account's marker. |
| HTTPS enforcement | `config/defaults.inc.php:614–619` | `force_https` and `use_https` default to false and must be configured for HTTPS deployments. | Effective test environment was private-network HTTP; no production TLS claim. |
| Login rate limiting | `config/defaults.inc.php:644–648` | The default failed-login rate limit is three attempts per minute. | No repeated failed-login rate-limit scenario was run. |
| Session lifetime | `config/defaults.inc.php:654–665` | Default session lifetime is ten minutes. | Runtime session-expiry scenario used a test override and observed expiry/reauthentication; the default ten-minute duration remains source-derived. |
| Message size and send pacing | `config/defaults.inc.php:747–755` | Source defaults include zero-second send delay and a 100 MB message-size limit. | Effective provider/server-side size and rate limits were not tested. |
| Draft autosave | `config/defaults.inc.php:1399–1402` | Source default is 300 seconds. | Runtime timer-triggered save was independently observed at 300.006 seconds in the dedicated draft lifecycle run. |

Source-derived rows are not promoted to runtime-captured properties. The Roundcube capture remains incomplete for untested security, authorization and configuration behaviours.


### Second Orca capture — physical browser focus

- [Run 48977693527](https://github.com/REMAREMA6/simple-mailer/actions/runs/48977693527) · [artifact 16617989143](https://github.com/REMAREMA6/simple-mailer/actions/runs/48977693527/artifacts/16617989143) · SHA-256 `d1092a565b4294581d1474258e6a45281e2954d48749ba06e052e76496506528`.
- Orca 46.1/AT-SPI2 was active while 18 physical X11 Tab events traversed the browser focus sequence. The artifact retains Orca debug output, spoken/focus events, browser accessibility tree and screenshot.
- Orca announced the screen-reader startup, Chrome frame and browser address bar. No Roundcube control utterances were captured. The browser DOM focus sequence and accessibility tree were captured independently. The screen-reader property remains **partial**; the automated result is inconclusive for human usability.


### Firefox Nightly + Orca capture

- [Run 48978695866](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866) · [artifact 16618229221](https://github.com/REMAREMA6/simple-mailer/actions/runs/48978695866/artifacts/16618229221) · SHA-256 `513a6903a7783bdbf6d54e733a3e33de03295d5fd4621b785b0f1bffb3dee2c4`.
- Firefox Nightly exposed the Roundcube web document to Orca 46.1/AT-SPI2. Initial DOM focus was set on Compose, then 18 physical Tab events traversed the application focus sequence; the artifact retains the focus sequence, browser accessibility tree, Orca debug log and screenshot.
- Orca's spoken output contained only “Screen reader on” and “Nightly frame”; no Roundcube control utterances were captured. This confirms a partial/negative automated screen-reader result across Chromium and Firefox. The screen-reader property remains partial; human assistive-technology verification is still required.
