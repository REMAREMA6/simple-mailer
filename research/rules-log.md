# Rules log

One row per rule. Soft = can be pushed. Hard = fixed. Only facts read from sources this run. Raw extracts: `research/results/2026-12-17/`.

## Findings from run 1 (2026-12-17)

| Area | Rule | Soft or hard | How it is pushed | Cost to push | Source |
|---|---|---|---|---|---|
| **GitHub Actions** | Hosted runners must not be used for activity unrelated to producing, testing, deploying or publishing the software project in the repo. Misuse can end jobs, restrict Actions, disable the repo, or suspend the account. | Hard (terms) | Not pushable. Bulk mail sending from Actions is a risk to the current design. | n/a | docs.github.com GitHub Terms for Additional Products and Features |
| Gmail personal | 500 emails per day and 500 recipients in one email. Over the limit: blocked for 1 to 24 hours. Many bounces: wait 24 hours. | Hard for personal accounts | Paid Workspace account | Money | support.google.com/mail/answer/22839 |
| Google Workspace (paid) | 2,000 messages per user per day (1,500 for mail merge). Trial accounts 500. Per message: 2,000 recipients, max 500 external. Rolling 24-hour window. Limits can change without notice. Spam senders can be permanently restricted. | Soft (rises with paid accounts) | Paid Workspace seats | Money | Google Workspace Help, Gmail sending limits |
| Amazon SES | New accounts start in a sandbox: can only send to verified addresses. Production access is requested, free to ask. Best practice: verify your domain first. You must agree to send only to people who asked for the email and to handle bounces and complaints. | Soft (limits raised by request) | Request production access, then quota increases | Free to request; sending is paid per email | docs.aws.amazon.com SES production access |
| MailerSend | Free plan has 100 daily requests, 1 domain; card needed on file to prevent abuse. Upgrade raises the limits. | Soft by paying | Paid plan | Money | mailersend.com/pricing |
| Resend | Free plan has a daily limit of 100 emails. Paid plans show no daily limit. Dedicated IP offered above 3,000 emails/day on Scale. | Soft by paying | Paid plan | Money | resend.com/pricing |
| Render (free) | Web service spins down after 15 min with no inbound traffic. 750 free instance hours per month. Free Postgres expires after 30 days. Filesystem is not kept. | Hard on free | Paid compute plan | Money | render.com/docs/free |
| Brevo | 300 emails/day on Free. Marketing mail needs explicit consent. Unsolicited or purchased lists are prohibited. | Hard on Free, softer on paid | Paid plan | Money | .developer/provider-policy.md (Brevo pages returned 403 to the browser; not bypassed) |
| Gmail SMTP (owner experience) | App password needs 2-step verification, which asks for a phone number. | Account check | Open question | Open | Owner report |

## Captured but not yet summarized

- Google bulk sender guidelines and Yahoo sender best practices (authentication, spam rate, unsubscribe). Raw extracts are in `research/results/2026-12-17/`.
- Vercel limits, GitHub Actions usage limits, Mailgun, SendGrid, Mailjet, SMTP2GO, ZeptoMail, Elastic Email pricing pages (extracted lines; free-tier numbers still to read).
- Not retrieved: FTC CAN-SPAM guide (403, not bypassed), web search results (search step returned nothing; fixed in run 2).

## Open questions

- Which sending routes have a limit that rises by earning trust or by request, at zero cost?
- Does any free route allow real volume without a card or phone number?
- How does reputation (domain age, bounce and complaint rates, authentication) move a provider's limits?
- What do CAN-SPAM, GDPR and Nigeria's data protection law require for the messages you plan to send?
