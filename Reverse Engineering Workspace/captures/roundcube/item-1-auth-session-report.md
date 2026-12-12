# Roundcube item 1 — invalid credentials and session expiry

**Status: runtime tests passed.** This report covers item 1 in issue #10 only. Item 2 has not been started.

## Reference and test boundary

- Reference: Roundcube Webmail 1.7.7, GPL-3.0.
- Immutable source revision: `3b774bc6272db5eeb680a802d83eb75d86a6fbb6`.
- Runtime image: `roundcube/roundcubemail:1.7.7-apache`, digest `sha256:78658af19b96e0e82071f83e2de2ca5c398bb2157d342a7869fcd64a18c0515a`.
- Mail service: GreenMail 2.1.15, isolated Docker network, synthetic mailbox `test1@localhost`.
- Browser: Chromium 143, Playwright 1.57.0, Ubuntu 24.04 GitHub Actions runner.
- No real mailbox, password, recipient or external delivery was used.

## Test A — invalid mailbox credentials

<badge color="success">Passed</badge>

[GitHub Actions run #38](https://github.com/REMAREMA6/simple-mailer/actions/runs/48816525089) completed successfully and uploaded [runtime artifact 16539667203](https://github.com/REMAREMA6/simple-mailer/actions/runs/48816525089/artifacts/16539667203).

The browser test submitted one deliberately incorrect password for the synthetic `test1` mailbox. It asserted all of the following:

1. The login form remained visible.
2. The Inbox message list did not load.
3. Visible page text matched a login/authentication/invalid/incorrect/wrong failure indicator.
4. The valid synthetic password then successfully loaded the Inbox.

The test does not write the incorrect password into its observation record or report.

**Observed result:** invalid credentials did not establish a mailbox session; a subsequent valid login succeeded.

## Test B — server-side session expiry and reauthentication

<badge color="success">Passed</badge>

[GitHub Actions run #42](https://github.com/REMAREMA6/simple-mailer/actions/runs/48819380755) completed successfully and uploaded [runtime artifact 16542111552](https://github.com/REMAREMA6/simple-mailer/actions/runs/48819380755/artifacts/16542111552).

A dedicated Roundcube container was configured with:

`$config['session_lifetime'] = 1;`

The workflow verified that the Docker entrypoint included the custom config file in `config.docker.inc.php`. Pinned Roundcube source clamps the effective session lifetime to a minimum of 120 seconds, so the test waited 180002ms.

During the idle interval, Playwright intercepted and aborted only background `_action=keep-alive` and `_action=refresh` requests, preserving the browser's session cookies while preventing successful server refreshes. It recorded:

| Observation | Result |
|---|---:|
| Idle interval | 180002 ms |
| Keep-alive requests intercepted | 12 |
| Refresh requests intercepted | 3 |
| Next mailbox request | Returned to login |
| Login feedback | “Your session is invalid or expired.” |
| Valid reauthentication | Inbox loaded successfully |

**Observed result:** the server rejected the expired session, returned the browser to login, and accepted a valid credential to establish a new session.

## Source findings that explain the test

These are source-derived findings, kept distinct from the runtime observations:

- The default session lifetime is 10 minutes: [pinned `defaults.inc.php`, line 654](https://github.com/roundcube/roundcubemail/blob/3b774bc6272db5eeb680a802d83eb75d86a6fbb6/config/defaults.inc.php#L654).
- `rcube_session::set_lifetime()` clamps configured lifetimes to at least 120 seconds: [pinned `rcube_session.php`, lines 631–637](https://github.com/roundcube/roundcubemail/blob/3b774bc6272db5eeb680a802d83eb75d86a6fbb6/program/lib/Roundcube/rcube_session.php#L631-L637).
- The browser starts a keep-alive interval at half the configured session lifetime, with a 30-second minimum, and has a separate refresh interval: [pinned `app.js`, lines 10254–10316](https://github.com/roundcube/roundcubemail/blob/3b774bc6272db5eeb680a802d83eb75d86a6fbb6/program/js/app.js#L10254-L10316).
- The default mailbox refresh interval is 60 seconds: [pinned `defaults.inc.php`, lines 1439–1442](https://github.com/roundcube/roundcubemail/blob/3b774bc6272db5eeb680a802d83eb75d86a6fbb6/config/defaults.inc.php#L1439-L1442).

This means an authenticated Roundcube tab periodically sends background requests even when the person is not interacting with it. The expiry test therefore blocks those requests to measure server-side idle expiry. It does **not** claim that an open, connected tab naturally expires while its keep-alive requests continue succeeding.

## Test calibration and failed attempts

The first expiry attempt waited exactly 120 seconds for a one-minute setting. It failed to establish expiry because Roundcube enforces a 120-second minimum; the boundary wait was insufficient.

The second attempt waited 180002ms but left the browser's background keep-alive and refresh requests active. The session remained authenticated. Source inspection identified those client requests as the reason the server session continued to be refreshed.

The successful run then:
- verified the custom config include,
- waited beyond the 120-second source-enforced minimum,
- intercepted 12 keep-alive and 3 refresh requests,
- observed the expired-session response,
- and verified reauthentication.

These were harness-calibration failures, not successful product observations; the successful result is the run #42 evidence.

## Limits of this item

- The default 10-minute timeout was not waited out; a one-minute config override was used, with the source-enforced 120-second minimum.
- Only one invalid-password attempt was tested. Rate limiting, lockout thresholds and password recovery remain untested.
- This is not a complete security audit. Broader transport, credential-storage, CSRF, authorization and session-hardening checks remain separate work.
- No production mailbox or external SMTP service was used.

## Research records updated

- `Reverse Engineering Workspace/software-rules/roundcube-capture.json`: two runtime evidence records, two scenarios, two executions, four observations, three runtime rules, and property inventory/coverage updates.
- `Reverse Engineering Workspace/research/feature-coverage-matrix.md`: authentication feature and facet coverage updated.
- GitHub issue #10: calibration failures and source findings documented.

**Item 1 is complete. Item 2 remains untouched.**
