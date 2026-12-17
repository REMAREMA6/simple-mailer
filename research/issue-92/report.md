# Issue #92 — Research: sending email with a soft limit

**Repo:** `REMAREMA6/simple-mailer` · **Issue:** #92 ("Research task: information needed for sending email with a soft limit") · **Branch named in issue:** `research/soft-limit-sending`
**Research date:** 17 December 2026
**Method:** live pages read in the owner's running Chrome over CDP (`browser-attach` skill; attached to 127.0.0.1:9222, one `ref` tab, detached after each batch). Every page extract is saved in [`pages/`](./pages/). Legal PDFs (`Nigeria Data Protection Act 2023`) were downloaded from `ndpc.gov.ng` and converted with `pdftotext`. Where a page would not load in the browser (EUR-Lex ePrivacy directive), the text was taken from search results quoting EUR-Lex and the official link is given.
**Repo was not modified** by this research.

**The two rules from the issue, applied throughout:** (1) real-world rules only — no bypassing a provider; (2) only options whose limit can be pushed within the constraints. **Constraint: no money today, zero cost only.**

---

## Bottom line

- **No reviewed free tier is unlimited, and every free plan has a fixed ceiling** (table in §1.1). Pushing any of those ceilings means paying.
- **Pushable-without-paying ceilings exist only through requests/reputation**, and each has a cost caveat:
  - **Amazon SES**: sandbox → production access is a request; sending quotas are then raised by AWS Support request tied to reputation — but SES has no permanent free allowance; after AWS Free-plan credits ($100 + up to $100, 6 months) it costs $0.10/1,000 outbound emails à la carte.
  - **Cloudflare Email Service**: daily sending quota starts conservative and scales automatically with sending behaviour, deliverability and account standing; you can request an increase in the dashboard. **But** sending to anyone other than verified destination addresses needs the Workers Paid plan ($5/month minimum); Workers Free sends only to verified destination addresses.
  - **Oracle Email Delivery**: any limit increase requires SPF + DKIM and a service request; Free Tier signup asks for credit/debit card info, and the always-free allowance is 3,000 emails/month.
  - **Receiver-side limits (Gmail, Yahoo, SES reputation)**: grow with domain/IP reputation, authentication and warm-up — these are rules to work with, not quotas to request.
- **No provider's public page promises "no phone number."** Several explicitly promise **no credit card** for free/trial signup: SendGrid trial, Mailjet, SMTP2GO, Brevo, Sender, MailerLite, Postmark. SMTP2GO's pricing page contains an SMS verification-code step (phone verification likely at signup). Phone requirements for all others are **not verified** — signing up was not attempted.
- For **own-domain SMTP**: free ESP plans give you SMTP submission (relay ports, not port 25) with a custom sending domain — e.g. Mailgun, Mailjet, Elastic Email, MailerSend, Postmark, SMTP2GO; Brevo links a "Free SMTP server" but Free-plan SMTP should be confirmed in its dashboard. Free cloud hosts **block direct outbound port 25 by default** (Render blocks 25/465/587 on free web services; GCP blocks external port 25; AWS EC2 blocks public port 25 until a request; Oracle blocks port 25 for tenancies created after 23 Jun 2021 until an exemption request). The free path is relaying through an ESP's submission port or its HTTPS API.

---

## 1. Free sending routes

### 1.1 Free tiers at a glance (as read on the provider's own page, 17 Dec 2026)

| Provider | Free offer | Daily cap | Monthly cap | How the limit is raised | Card / phone on public page | Source |
|---|---|---|---|---|---|---|
| **Mailgun** | Free $0/mo; 1 custom sending domain; API + SMTP relay; 1-day logs | 100 emails/day | 3,000 emails/mo | Upgrade to paid (Basic from $15/mo) | Card/phone not stated | [mailgun.com/pricing](https://www.mailgun.com/pricing/) |
| **SendGrid (Twilio)** | Free trial $0 for 60 days; old permanent free plan **retired 28 May 2025** | 100 emails/day | — (60-day trial) | Upgrade to paid (Essentials from $19.95/mo) | "no credit card required" (trial) | [trial pricing](https://www.twilio.com/en-us/products/email-api/pricing) · [free-plan retirement](https://www.twilio.com/en-us/changelog/changes-coming-to-sendgrid-s-free-plans) |
| **Mailjet** | Free $0/mo; 1,000 contacts; API + SMTP relay | 200 emails/day | 6,000 emails/mo | "To access more features and increase sending volume you will be required to upgrade." Starter $8.10/mo (annual) has no daily sending limit | FAQ: "No, there is no credit card required for the free plan at sign up." Phone not stated | [mailjet.com/pricing](https://www.mailjet.com/pricing/) |
| **SMTP2GO** | Free plan; "No credit card required" | 200 emails/day | 1,000 emails/mo | Upgrade to a paid plan (plans from $15/mo). The page footnote "*Limited to 14 days for the free plan" refers to Toll-Free Phone/Live Chat support, not sending | No credit card required. Page shows "Enter SMS Verification Code — Please enter the 5 digit code sent to your phone" (phone verification likely) | [smtp2go.com/pricing](https://www.smtp2go.com/pricing/) |
| **ZeptoMail (Zoho CPaaS)** | Credit-based; **first credit free**; 1 credit = 10,000 emails; credit valid 6 months; no monthly subscription | No daily cap shown on pricing page | 10,000 emails per credit | Buy credits (pay-as-you-go) | Card/phone not stated | [zoho.com/cpaas/pricing](https://www.zoho.com/cpaas/pricing.html) |
| **Elastic Email** | Free $0/mo "for up to 3,000 emails/month"; API + SMTP relay | 100 emails/day ("100 emails/day free") | 3,000 emails/mo | Upgrade to Starter ($19/mo) or Pro ($49/mo) | Card/phone not stated | [elasticemail.com/email-api-pricing](https://elasticemail.com/email-api-pricing) |
| **Brevo** | "Free forever, no credit card needed"; up to 100,000 contacts stored | 300 email sends/day (resets daily, no rollover) | No monthly free send cap stated; Starter starts at 5,000 emails/mo | Upgrade raises daily limit right away ("only applies to emails sent after the upgrade") | "no credit card needed." Phone not stated | [brevo.com/pricing](https://www.brevo.com/pricing/) · [help article 208580669](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan) |
| **Sender** | Free Forever; up to 2,500 subscribers; 15,000 emails/mo; 100 AI credits/mo; Sender branding | "Daily Sending Limits — Free: No limits" | 15,000 emails/mo | Upgrade (Standard $7.20/mo shown) | "No credit card required. No hidden fees." Phone not stated | [sender.net/pricing](https://www.sender.net/pricing/) |
| **MailerLite** | Free; 250 subscribers | Not stated | 2,500 monthly emails | Upgrade to paid plans | "No credit card required." Phone not stated | [mailerlite.com/pricing](https://www.mailerlite.com/pricing) |
| **Postmark** | Free Developer plan: 100 emails/month, "never expires or runs out" | Not stated | 100 emails/mo | Upgrade to paid plans | "No Credit Card Required." Phone not stated | [postmarkapp.com/pricing](https://postmarkapp.com/pricing) |
| **Amazon SES** | No ongoing SES-specific free allowance is shown on the SES pricing page; new AWS Free plan account: $100 credits + up to $100 more, 6 months | Sandbox: 200 messages/24h (verified recipients only); 1 message/sec | Quota is a rolling 24-hour sending quota per region | Sandbox → production request; then quota increase requests via AWS Support; reputation-based | Card/phone not stated on pricing page | [SES pricing](https://aws.amazon.com/ses/pricing/) · [AWS Free Tier](https://aws.amazon.com/free/) · [production access](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html) |
| **Oracle Cloud Email Delivery** | Always Free resources: **3,000 emails/month** | Free trial: 200 emails/day, 10 emails/min | 3,000 emails/mo (Always Free) | Service request; "For any email limit increase, SPF and DKIM are required"; request is evaluated on sending-practice questions | Free Tier signup FAQ asks "Why do I need to provide credit or debit card information when I sign up for Oracle Cloud Free Tier?" | [Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) · [Email Delivery overview](https://docs.oracle.com/en-us/iaas/Content/Email/Concepts/overview.htm) · [oracle.com/cloud/free](https://www.oracle.com/cloud/free/) |
| **Cloudflare Email Service** | Workers Free: **only verified destination addresses**. Workers Paid ($5/mo min): 3,000 emails/month included, then $0.35/1,000 | Daily sending limit is dynamic (per account) | 3,000/mo included on Workers Paid (verified-destination sends are free on every plan) | Auto-scales over time with sending behaviour, deliverability rates, account standing; "Request increase" in dashboard (Settings > Limits) | Card/phone not stated | [limits](https://developers.cloudflare.com/email-service/platform/limits/) · [pricing](https://developers.cloudflare.com/email-service/platform/pricing/) · [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) |
| *Extra found:* **Resend** | Free | 100 emails/day | 3,000 emails/mo; 3 domains; 30-day retention | Upgrade to paid | Card/phone not stated | [resend.com/pricing](https://resend.com/pricing) |
| *Extra found:* **MailerSend** | Free ("For occasional email testing and sending") | 100 daily API requests | 500 emails/mo; 1 domain | Upgrade to paid | Card/phone not stated | [mailersend.com/pricing](https://www.mailersend.com/pricing) |

Notes on nuance found on the pages:
- **Brevo**: after the 300/day limit, transactional emails get up to 1,000 extra held in a retry queue; campaign emails to >300 recipients deliver to only 300 on the scheduled day and can be re-sent with the Requeue option (300/day). Up to 2,000 unique contacts can enter active automations. ([Brevo help](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan))
- **SendGrid**: Twilio's changelog says the Free Email API and Free Marketing Campaigns plans were retired starting **28 May 2025**, with a 60-day transition, after which "Email sending will be paused for accounts on all free plans". The current offer is a **60-day free trial** (100 emails/day, no credit card). ([changelog](https://www.twilio.com/en-us/changelog/changes-coming-to-sendgrid-s-free-plans), [pricing](https://www.twilio.com/en-us/products/email-api/pricing))
- **ZeptoMail**: pricing is now in Zoho's CPaaS credit model (1 credit = 10,000 emails, valid 6 months, "First credit is free"); the saved page is priced in ₦ (local currency) and no daily send cap is stated there. ([Zoho CPaaS pricing](https://www.zoho.com/cpaas/pricing.html))
- **Sender**: daily sending limits table shows "Free: No limits"; the monthly cap is 15,000 and subscribers cap is 2,500. ([sender.net/pricing](https://www.sender.net/pricing/))
- **MailerSend**: 500 emails/month and 100 daily **API requests** (requests, not emails). ([mailersend.com/pricing](https://www.mailersend.com/pricing))
- **Postmark**: 100 emails/month free Developer plan. ([postmarkapp.com/pricing](https://postmarkapp.com/pricing))

### 1.2 "Free and need no card and no phone number"

**No credit card — explicitly stated on official pages:**
- Brevo — "Free forever, no credit card needed" ([link](https://www.brevo.com/pricing/))
- Mailjet — free plan FAQ: no credit card required at signup ([link](https://www.mailjet.com/pricing/))
- SMTP2GO — "No credit card required" ([link](https://www.smtp2go.com/pricing/))
- Sender — "No credit card required. No hidden fees." ([link](https://www.sender.net/pricing/))
- MailerLite — "No credit card required." ([link](https://www.mailerlite.com/pricing))
- Postmark — "No Credit Card Required." ([link](https://postmarkapp.com/pricing))
- SendGrid free trial — "no credit card required" ([link](https://www.twilio.com/en-us/products/email-api/pricing))

**Not stated on the pricing pages** (so cannot be claimed either way): Mailgun, Elastic Email, ZeptoMail, Resend, MailerSend.
**Card needed at signup:** Oracle Cloud Free Tier — its page's FAQ explicitly asks "Why do I need to provide credit or debit card information when I sign up for Oracle Cloud Free Tier?" ([oracle.com/cloud/free](https://www.oracle.com/cloud/free/)).

**No phone number:**
- No pricing/help page reviewed states "no phone number".
- **SMTP2GO**'s pricing page contains a signup sub-form: "Enter SMS Verification Code — Please enter the 5 digit code sent to your phone" ([smtp2go.com/pricing](https://www.smtp2go.com/pricing/)) — a strong indication that phone verification is required at signup.
- For every other provider, phone verification may occur at signup but is **not verified here** (no accounts were created).

### 1.3 Amazon SES — production access, quotas, free tier

- **Sandbox (all new accounts, per region):** can send only to verified email addresses/domains or the SES mailbox simulator; max **200 messages per 24 hours**; max **1 message per second**; suppression-list management disabled. ([request-production-access.html](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html))
- **Production access (leaving the sandbox):** request from the console's Get set up page (or CLI). Docs recommend verifying your domain first — it helps approval and lets you request directly from the Get set up page. The request asks for mail type (e.g. transactional/marketing), website URL, and acknowledgements. AWS says it responds within **96 hours** initially. ([request-production-access.html](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html))
- **Quotas:** sending quotas are a **rolling 24-hour sending quota** plus a **maximum sending rate** (messages/second), per AWS Region. A new production account starts with modest quotas and increases with good reputation; you can request an increase at the same time as sandbox exit, or later by opening a new case in the **AWS Support Center**. The "Increasing your Amazon SES sending quotas" page now lives on the production-access page anchor `#manage-sending-quotas`. ([quotas.html](https://docs.aws.amazon.com/ses/latest/dg/quotas.html), [production-access.html#manage-sending-quotas](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html#manage-sending-quotas))
- **EC2 caveat:** if sending from an EC2 instance, you may also need to request removal of the **port 25 throttle** on the instance. ([request-production-access.html](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html))
- **Pricing / free tier:** SES pricing page: à la carte outbound $0.10 per 1,000 emails (+ $0.12/GB attachment data); or plans — **Essentials $0.16/1,000** (0–10M/month), **Pro $0.22/1,000** (plus $105/account/region/month), **Enterprise $0.23/1,000** (plus $500/account/region/month). New accounts with no metered SES activity since 1 Jun 2025 start on Essentials from 21 Jul 2026 and can switch to à-la-carte. ([aws.amazon.com/ses/pricing](https://aws.amazon.com/ses/pricing/))
- **Free plan:** new AWS Free Tier accounts get **$100 in credits immediately + up to $100 more over 6 months** ("up to $200 over 6 months"), after which the account "closes on its own" if you stay on the free plan. ([aws.amazon.com/free](https://aws.amazon.com/free/))

### 1.4 Oracle Cloud Email Delivery

- **Always Free:** "As part of your Always Free resources, you can send 3000 emails for free per month." ([Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm))
- **Free trial limits:** 200 emails/day (one recipient in To/Cc/Bcc counts as one email; each 2 MB chunk counts as one email), 2,000 approved senders, max 2 SMTP credentials per user, 10 emails/min, 2 MB max message size. ([Email Delivery overview](https://docs.oracle.com/en-us/iaas/Content/Email/Concepts/overview.htm))
- **Enterprise accounts:** 50,000 emails/day, 10,000 approved senders, 18,000 emails/min. ([overview](https://docs.oracle.com/en-us/iaas/Content/Email/Concepts/overview.htm))
- **Limit increases:** "For any email limit increase, SPF and DKIM are required for your sending domain and approved sender." Open a service request; evaluation asks about current sending domains, CAN-SPAM/CASL compliance, email type, whether recipients signed up and how, monthly/burst volume, etc. ([overview](https://docs.oracle.com/en-us/iaas/Content/Email/Concepts/overview.htm))
- **Signup:** Oracle Free Tier page asks why credit/debit card information is needed at signup ([oracle.com/cloud/free](https://www.oracle.com/cloud/free/)).

### 1.5 Cloudflare Email Service (replaced the old Email Routing docs path)

- **Who can send to whom:** Workers **Paid** plan + sending domain → any recipient. Workers **Free** plan + sending domain → **only verified destination addresses** in your account. ([Limits](https://developers.cloudflare.com/email-service/platform/limits/), [Pricing](https://developers.cloudflare.com/email-service/platform/pricing/))
- **Daily sending limits:** "New accounts start with a conservative daily quota and scale up over time based on your sending behavior, deliverability rates, and account standing. Limits are applied per account and may be adjusted automatically as your reputation improves." Sends to verified destination addresses don't count toward the daily limit. When exceeded, non-verified sends are rejected (`E_DAILY_LIMIT_EXCEEDED`) until the limit allows more. ([Limits](https://developers.cloudflare.com/email-service/platform/limits/))
- **Requesting more:** Dashboard → Settings > Limits → Request increase (choose product/limit). ([Limits](https://developers.cloudflare.com/email-service/platform/limits/))
- **Price:** Workers Paid is **$5/month minimum per account**; Email Service includes **3,000 outbound emails/month**, then **$0.35 per 1,000**. On Workers Free, sending to verified destination addresses is free/unlimited. ([Pricing](https://developers.cloudflare.com/email-service/platform/pricing/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/))

### 1.6 Sending from our own domain — SMTP and hosts at zero cost

**A. Through an ESP's SMTP relay on a free plan (works on ports the ESP gives you, not port 25):**
- Mailgun Free: "RESTful email APIs and SMTP relay", 1 custom sending domain ([pricing](https://www.mailgun.com/pricing/))
- Mailjet Free: "APIs, SMTP Relay, Webhooks" ([pricing](https://www.mailjet.com/pricing/))
- Elastic Email Free: "Email API and SMTP relay" ([pricing](https://elasticemail.com/email-api-pricing))
- MailerSend Free: "Email API and SMTP relay" ([pricing](https://www.mailersend.com/pricing))
- Brevo: the pricing page footer links a "Free SMTP server" page; the Free plan is Brevo's entry email-sending tier. Whether SMTP relay is available on the Free plan itself should be confirmed in the Brevo dashboard before relying on it ([pricing](https://www.brevo.com/pricing/))
- Oracle Email Delivery: SMTP credentials (max 2 per user on trial) ([overview](https://docs.oracle.com/en-us/iaas/Content/Email/Concepts/overview.htm))
- Cloudflare Email Service: REST API, Workers binding, and SMTP ([Limits page intro](https://developers.cloudflare.com/email-service/platform/limits/))

**B. Running our own MTA / direct outbound SMTP on free hosts — default port 25 rules:**

| Host | Rule (as documented) | Source |
|---|---|---|
| **Render (Free web services)** | Blocked outbound network traffic to SMTP ports **25, 465, and 587** starting Sep 2025 (all regions by 26 Sep 2025). "To continue sending traffic to an SMTP port, you can upgrade your free web service to any paid instance type." | [Render changelog](https://render.com/changelog/free-web-services-will-no-longer-allow-outbound-traffic-to-smtp-ports) |
| **Google Cloud (Compute Engine)** | "connections to destination TCP Port 25 are blocked when the destination is external to your VPC network… some projects do not have this restriction". Ports **587 and 465** are **not** restricted (subject to firewall rules). | [Sending email from an instance](https://docs.cloud.google.com/compute/docs/tutorials/sending-mail) |
| **Amazon EC2** | "By default, Amazon EC2 allows outbound traffic over port 25 only to private IPv4 addresses. Traffic over port 25 is blocked to public IPv4 addresses and IPv6 addresses. You can request that this restriction be removed." | [EC2 service quotas](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-resource-limits.html) |
| **Oracle Cloud (OCI)** | "Tenancies made after June 23, 2021 are by default not allowed to send email through outbound TCP port 25 to the internet… If you require the ability to send email from your tenancy, open a service limits request to obtain an exemption." | [VCN troubleshooting — Outbound SMTP is blocked](https://docs.oracle.com/en-us/iaas/Content/Network/Troubleshoot/vcn_troubleshooting.htm) |
| **Oracle Always Free compute** | Always Free includes VMs (2× `VM.Standard.E2.1.Micro` AMD; Ampere A1 allowance). The port-25 rule above applies to the tenancy. | [Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) |

**Conclusion:** no free host reviewed permits direct outbound port-25 sending without an exemption/request; the zero-cost route for own-domain email is **relay via an ESP's submission port (465/587/2525) or HTTPS API**, not running a raw MTA on port 25. (Self-hosted ESP relay domain authentication — SPF/DKIM/DMARC — is covered in §2.1–2.2.)

---

## 2. How limits grow

### 2.1 Gmail bulk sender rules (`support.google.com/mail/answer/81126`)

Requirements for **all senders** (from the guidelines page):
- Set up **SPF or DKIM** for your domain.
- Use a **TLS connection** for transmitting email (listed in Google's sender requirements table, added Dec 2023).
- Valid **forward and reverse DNS (PTR)** matching the sending IP; DKIM key **1024 bits or longer** when sending to personal Gmail accounts.
- Follow message formatting guidelines (RFC 5322, accurate headers/subject, valid Message-ID); don't impersonate.
- Keep the spam rate low (below).

Requirements for **5,000 or more messages per day** (bulk senders):
- **SPF, DKIM, and DMARC** on the sending domain; the From: domain must align with the SPF or DKIM domain and DMARC must pass.
- **One-click unsubscribe** for marketing and subscribed messages using **both** headers: `List-Unsubscribe-Post: List-Unsubscribe=One-Click` and `List-Unsubscribe: <https://…>` (RFC 8058), plus an easy unsubscribe route.
- Fulfil unsubscribe requests **within 48 hours** (Google's recommendation; its enforcement table lists failure to honor within 48 hours). ([Email sender guidelines FAQ](https://support.google.com/mail/answer/14229414))
- **Bulk status:** Gmail treats a sender as a bulk sender when it sends "close to 5,000 messages or more to personal Gmail accounts within a 24-hour period" from the same primary domain, and says senders who meet the criteria at least once are permanently considered bulk senders ([FAQ](https://support.google.com/mail/answer/14229414)).
- **Spam rate:** keep the spam rate reported in **Postmaster Tools below 0.10%** and avoid ever reaching **0.30% or higher**. ([Google bulk sender guidelines](https://support.google.com/mail/answer/81126))
- **Ramp guidance:** "Send email at a consistent rate. Avoid sending email in bursts. Start with a low sending volume to engaged users, and slowly increase the volume over time." "Avoid introducing sudden volume spikes… immediately doubling previously sent volumes suddenly could result in rate limiting or reputation drops." Monitor Postmaster Tools and server responses as volume grows. ([Google bulk sender guidelines](https://support.google.com/mail/answer/81126))

### 2.2 Yahoo sender best practices (`senders.yahooinc.com/best-practices`)

- **All senders:** implement **SPF or DKIM at minimum**; keep spam rate **below 0.3%**; have valid forward and reverse DNS records for sending IPs; enforcement began **February 2024**.
- **Bulk senders:** implement **both SPF and DKIM** (DKIM minimum 1024-bit key); publish a valid **DMARC** policy with at least `p=none` and DMARC must pass; From: domain aligned with the SPF or DKIM domain; **one-click List-Unsubscribe** for marketing/subscribed messages plus a clearly visible unsubscribe link in the body; **honor unsubscribes within 2 days**; keep spam rate below 0.3% (calculated on mail delivered to the inbox). ([Yahoo sender best practices](https://senders.yahooinc.com/best-practices/), saved extract [yahoo-sender-best-practices.txt](./pages/yahoo-sender-best-practices.txt))

### 2.3 Domain warm-up schedules (published guidelines — none is an official standard)

| Source | Schedule |
|---|---|
| **Google** (Gmail bulk guidelines) | No day-by-day table. Guidance: start with the most engaged recipients; **increase slowly**; daily volume > weekly volume; **consistent daily rate**; avoid sudden spikes/changes; monitor Postmaster Tools and pause/restart low-volume when reputation drops. ([support.google.com/mail/answer/81126](https://support.google.com/mail/answer/81126)) |
| **Resend** (email API provider) | **New domain:** Day 1 up to 150 emails; Day 2 250; Day 3 400; Day 4 700 (50/hr max); Day 5 1,000 (75/hr); Day 6 1,500 (100/hr); Day 7 2,000 (150/hr). **Existing domain:** Day 1 up to 1,000 (100/hr max) → Day 7 up to 10,000 (2,000/hr). Keep bounce below 4%, spam below 0.08%. ([resend.com/docs/knowledge-base/warming-up](https://resend.com/docs/knowledge-base/warming-up)) *(found via search; page text not saved in `pages/`)* |
| **Customer.io** | 20 stages of 2–3 days each; start 100/day; each stage ≤ **1.5×** the previous; 100 → 150 → 225 → 340 → 500 → 750 → 1,100 → 1,700 → 2,500 → 3,800 → 5,700 → 8,500 → 13,000 → 19,500 → 29,000 → 44,000 → 66,000 → 99,000 → 148,000 → 222,000; warn: domains registered <30 days old are flagged — delay warm-up if possible. ([docs.customer.io](https://docs.customer.io/journeys/channels/email/deliverability/domain-warming)) |
| **Brevo** | Week 1: day 1–2: 10–50/day; day 3–4: 100/day; day 5–7: 250–500/day. Week 2: 500–1,000 then 1,000–2,000/day. Week 3: 2,000–5,000/day. Week 4: 5,000–10,000/day. Weeks 5–8: increase 20–50% per step; full warm-up typically 3–6 weeks (6–8 for 100k+/day). ([brevo.com/blog/email-warm-up](https://www.brevo.com/blog/email-warm-up/)) |
| **Microsoft Learn** | Unspecified full timeline: send first to most engaged recipients, expand in **chunks ≤15% of current volume**, over 4–8 weeks, start with recipients who opened/clicked in last 30 days, then 60 days, then 90 days; avoid inactive for first 6 weeks. ([learn.microsoft.com](https://learn.microsoft.com/en-us/troubleshoot/azure/azure-email/email-warm-up)) |
| **Salesforce** | 30-day example: Day 1: 100; Day 2: 250; Day 3: 500; Day 4: 1,000; Day 5: 2,500 … Day 30: 75,000; Day 31: 100,000, then no more than 30% daily increase. ([salesforce.com blog](https://www.salesforce.com/blog/email-warm-up/)) |

Common shape: start small (tens to low hundreds/day), raise in steps of ~1.25–1.5× every 2–3 days, start with engaged recipients only, hold or back off when bounce/complaint/spam signals rise, and expect 4–8 weeks for high volume. Schedule numbers are guidelines, not requirements.

### 2.4 Bounce and complaint thresholds

| Provider/receiver | Bounce threshold | Complaint/spam threshold | Source |
|---|---|---|---|
| **Amazon SES** | Keep **below 2%**; **5%+** → account placed under review; **10%+** → may pause sending. (Only hard bounces to unverified domains count.) | Keep **below 0.1%**; **0.1%+** → under review; **0.5%+** → may pause sending. | [SES sending review FAQ](https://docs.aws.amazon.com/ses/latest/dg/faqs-enforcement.html) |
| **Gmail** | — | Spam rate keep **<0.10%** in Postmaster Tools; never reach **0.30%+**. | [Google bulk sender guidelines](https://support.google.com/mail/answer/81126) |
| **Yahoo** | — | Spam complaint rate **<0.3%**. | [Yahoo sender best practices](https://senders.yahooinc.com/best-practices/) |
| **Brevo** (sender guidance) | Hard bounce **>2%** warning; **>5%** stop sending. | — | [brevo.com/blog/email-warm-up](https://www.brevo.com/blog/email-warm-up/) |
| **Resend** (warm-up guidance) | Keep bounce **<4%** | Keep spam rate **<0.08%** | [Resend warm-up guide](https://resend.com/docs/knowledge-base/warming-up) |

---

## 3. Platform rules

### 3.1 Render Free

- **Outbound SMTP:** "Starting next week, free Render web services will block outbound network traffic to SMTP ports 25, 465, and 587. This change will be live across all regions by Friday, September 26th. To continue sending traffic to an SMTP port, you can upgrade your free web service to any paid instance type." (Changelog dated 16 Sep 2025.) ([changelog](https://render.com/changelog/free-web-services-will-no-longer-allow-outbound-traffic-to-smtp-ports))
- **Free service types:** only web services, Render Postgres, Key Value, and static sites — "Other service types don't support Free instances" (so no free background workers or cron jobs). ([render.com/docs/free](https://render.com/docs/free))
- **Spin-down:** a Free web service spins down after **15 minutes without inbound traffic**; spin-up takes ~1 minute; the local filesystem is ephemeral (lost on spin-down/redeploy). ([render.com/docs/free](https://render.com/docs/free))
- **Monthly limits:** **750 Free instance hours** per workspace per calendar month (spun-down services don't consume them); if exhausted, all Free web services are suspended until the next month. ([render.com/docs/free](https://render.com/docs/free))
- **Bandwidth / traffic:** free services count against monthly outbound bandwidth; if exhausted and no payment method, Render suspends all Free services for the rest of the month. Render may suspend a Free service that "initiates an uncommonly high volume of traffic over the public internet"; restoring requires moving to a paid plan. ([render.com/docs/free](https://render.com/docs/free))
- **Docs warn:** "Do not use them for production applications." ([render.com/docs/free](https://render.com/docs/free))

### 3.2 Vercel (Hobby)

- **Cron Jobs (legacy, migrating to Schedules):** Hobby — **100 cron jobs per project**, minimum interval **once per day**, scheduling precision **per-hour (±59 minutes)**; expressions that run more often fail at deployment. ([Vercel Cron usage & pricing](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing))
- **Function duration (Hobby):** **300s (5 minutes) default and max**. ([Vercel limits](https://vercel.com/docs/limits))
- **Hobby included monthly usage (typical guidelines):** First **1,000,000 function invocations**; first **100 GB** Fast Data Transfer; first **10 GB** Fast Origin Transfer; **4 hours** Active CPU; **360 GB-hrs** Provisioned Memory; **5K** Image Optimization Transformations; cache reads/writes 300K/100K. ([Fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines), [Hobby plan](https://vercel.com/docs/plans/hobby))
- **Fair use:** Examples of fair use: static sites, hybrid apps, frontend apps, SPAs, functions that query DBs/APIs, blogs/ecommerce/marketing sites. **Never fair use:** proxies and VPNs, media hosting for hot-linking, scrapers, crypto mining, load testing without authorization, penetration testing. "Circumventing or otherwise misusing Vercel's limits or usage guidelines is a violation of our fair use guidelines." Vercel **can pause a Hobby team** that exceeds included usage limits; usually a 30-day wait before the feature can be used again. ([Fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines))
- **Other limits:** **100 deployments/day** (builds per hour), max 100 MB source upload on Hobby for CLI deploys; Hobby cannot connect a project to Git repos owned by Git organizations. ([Vercel limits](https://vercel.com/docs/limits))

### 3.3 Where a mail worker can run legitimately for free

| Host | Free runtime | Rules that matter for a mail worker | Source |
|---|---|---|---|
| **Vercel Hobby** | Serverless functions (300s max) + one cron run per day (±59 min) | Daily cron only; fair use applies; exceeding usage can pause the team; only HTTPS calls to mail APIs from functions | [Cron](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing), [limits](https://vercel.com/docs/limits), [fair use](https://vercel.com/docs/limits/fair-use-guidelines) |
| **Cloudflare Workers Free** | 100,000 requests/day; **10 ms CPU time per invocation**; no duration charge | Send over Workers binding/REST API or SMTP supported by Email Service; Workers Free can email only verified destination addresses; to email arbitrary recipients needs Workers Paid ($5/mo); Cloudflare Email Service daily quota auto-scales | [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Email Service limits](https://developers.cloudflare.com/email-service/platform/limits/) |
| **Render Free** | Web service only (no free background worker/cron); spins down after 15 min idle | **No outbound SMTP ports 25/465/587** — HTTPS mail APIs only; 750 instance hrs/mo; ephemeral; may suspend high service-initiated traffic; docs: not for production | [Free docs](https://render.com/docs/free), [SMTP changelog](https://render.com/changelog/free-web-services-will-no-longer-allow-outbound-traffic-to-smtp-ports) |
| **GitHub Actions** | Public repos: free standard GitHub-hosted runners; private repos: included compute usage **$12/month** on GitHub Free (~2,000 Linux minutes at $0.006/min) | **Terms restrict use:** Actions "should not be used for… any activity that places a burden on our servers, where that burden is disproportionate… (for example, don't use Actions as a content delivery network or as part of a serverless application)" and "any other activity unrelated to the production, testing, deployment, or publication of the software project". Misuse → job termination, restrictions, repository disabling, account suspension. Using Actions as the app's mail cron is not a compliant host. | [Billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [Terms for additional products](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features), [Actions limits](https://docs.github.com/en/actions/reference/limits) |
| **Oracle Cloud Always Free** | Always Free VM instances (2× AMD Micro; Ampere A1 1,500 OCPU-hrs + 9,000 GB-hrs/mo) + Email Delivery 3,000 emails/mo | Card info requested at Free Tier signup; outbound port 25 blocked by default for tenancies after 23 Jun 2021 (request exemption); Email Delivery limit increase requires SPF+DKIM and service request | [Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), [port 25](https://docs.oracle.com/en-us/iaas/Content/Network/Troubleshoot/vcn_troubleshooting.htm), [free FAQ](https://www.oracle.com/cloud/free/) |
| **AWS Free plan** | $100 credits + up to $100 more, 6-month window | Not an indefinite free host; SES charges $0.10/1,000 outbound after credits; EC2 port 25 blocked by default | [AWS Free](https://aws.amazon.com/free/), [SES pricing](https://aws.amazon.com/ses/pricing/), [EC2 quotas](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-resource-limits.html) |

**Practical reading:** for a zero-cost scheduled mail worker, the only hosts whose documented free terms *allow* it as a serverless job are the platform/serverless routes that call an **HTTPS email API** (Cloudflare Workers Free, Vercel Hobby one-per-day cron, Render free web service triggered over HTTP) or Oracle's Always Free VM/Email Delivery (card at signup, port 25 block, 3,000/mo). GitHub Actions is not a legitimate app mail-cron host under its terms.

---

## 4. Laws

### 4.1 CAN-SPAM (United States) — FTC guide

- **Scope:** "Despite its name, the CAN-SPAM Act doesn't apply just to bulk email. It covers all commercial messages… The law makes no exception for business-to-business email." ([FTC CAN-SPAM compliance guide](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business))
- **Main requirements** (FTC's list):
  1. Don't use false or misleading header information (`From`, `To`, `Reply-To`, routing info, originating domain must be accurate and identify the initiator).
  2. Don't use deceptive subject lines — subject must accurately reflect the message.
  3. Identify the message as an ad — clearly and conspicuously.
  4. Tell recipients where you're located — a **valid physical postal address** (street address, registered PO box, or registered private mailbox).
  5. Tell recipients how to opt out — clear and conspicuous explanation, easy for an ordinary person to recognize/read/understand; include a return email address or other easy Internet-based way; must be able to process opt-outs for at least **30 days** after sending.
  6. **Honor opt-out requests within 10 business days**; can't charge a fee, require more than an email address, or require anything beyond a reply email or a single-page visit.
  7. **Monitor what others do on your behalf** — the company whose product is promoted and the sender can both be held legally responsible.
- **Penalties:** "Each separate email in violation of the CAN-SPAM Act is subject to penalties of up to **$53,088**." ([FTC guide](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business))

### 4.2 GDPR + ePrivacy Directive (EU)

- **Lawful basis (GDPR Art. 6):** processing is lawful on one of six bases, including **consent** (Art. 6(1)(a)) and **legitimate interests** (Art. 6(1)(f)), the latter overridden where the data subject's rights and freedoms prevail. ([gdpr-info.eu/art-6-gdpr](https://gdpr-info.eu/art-6-gdpr/), [European Commission — legal grounds](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/legal-grounds-processing-data_en))
- **Consent (GDPR Art. 7):** controller must be able to **demonstrate** consent; request must be clearly distinguishable, intelligible, clear and plain language; **withdraw at any time**, and "It shall be as easy to withdraw as to give consent"; freely given assessment (Art. 7(1)–(4)). ([gdpr-info.eu/art-7-gdpr](https://gdpr-info.eu/art-7-gdpr/))
- **Right to object to direct marketing (GDPR Art. 21(2)–(3)):** where data are processed for direct marketing, the data subject may object at any time; "Where the data subject objects to processing for direct marketing purposes, the personal data shall no longer be processed for such purposes." ([gdpr-info.eu/art-21-gdpr](https://gdpr-info.eu/art-21-gdpr/))
- **ePrivacy Directive 2002/58/EC Art. 13 (electronic marketing):**
  - Art. 13(1): email for direct marketing "may be allowed only in respect of subscribers or users who have given their prior consent."
  - Art. 13(2) soft opt-in: a seller may email its own customers about **its own similar products/services** only if they were given a free, easy opportunity to object **at collection and on the occasion of each message**.
  - Art. 13(4): prohibited in any event if the email disguises/conceals the sender's identity, contravenes Art. 6 of the e-commerce Directive, or has **no valid address** to which the recipient can send a cease request.
  - Art. 13(5): paragraphs 1 & 3 apply to natural-person subscribers; Member States must protect the legitimate interests of other subscribers too.
  - ([EUR-Lex Directive 2002/58/EC](https://eur-lex.europa.eu/eli/dir/2002/58/oj/eng); text confirmed via search result quoting EUR-Lex; the browser fetch returned an empty 202 page.)
- **Fines (GDPR Art. 83):** up to **€20,000,000** or **4% of total worldwide annual turnover** of the preceding financial year (whichever is higher) for infringements of the basic processing principles and consent conditions (Arts. 5, 6, 7, 9) and data subjects' rights (Arts. 12–22); up to **€10,000,000** or **2%** for other obligations listed in Art. 83(4). ([gdpr-info.eu/art-83-gdpr](https://gdpr-info.eu/art-83-gdpr/))

### 4.3 Nigeria — Nigeria Data Protection Act 2023 (NDPA)

Primary text: downloaded from `ndpc.gov.ng` (`Nigeria_Data_Protection_Act_2023.pdf`, 43 pages; extracted text saved at [`pages/ndpa2023-extract.txt`](./pages/ndpa2023-extract.txt)); also [NDPC FAQs](https://ndpc.gov.ng/faqs/).

- **Lawful basis — s.25(1):** processing is lawful where (a) the data subject has given and not withdrawn consent for the specific purpose(s); or (b) necessary for contract, legal obligation, vital interests, public task/official authority, or **legitimate interests** pursued by the controller/third party. **s.25(2):** interests are not legitimate where they override the data subject's fundamental rights/freedoms/interests, conflict with the other bases, or the data subject "would not have a reasonable expectation" of the processing.
- **Consent — s.26:** the controller **bears the burden of proof** for consent; account taken of whether a contract/service is conditional on unnecessary consent; "**Silence or inactivity of the data subject shall not constitute consent**"; the data subject must be informed of the right to withdraw before consenting; request must be in clear and simple language and accessible format; consent must be **affirmative, not based on a pre-selected confirmation**, and may be written, oral, or electronic.
- **Notice — s.27:** before direct collection, tell the data subject: identity/residence/place of business and means of communication; the specific lawful basis and purposes; recipients; rights; retention period; right to complain to the Commission; automated decision-making/profiling existence and right to object.
- **Withdrawal — s.35:** right to withdraw at any time; the controller must ensure it is **as easy to withdraw as to give consent**.
- **Right to object — s.36:** right to object to processing; for **direct marketing**, the right to object at any time (including profiling related to it), and s.36(4): once the data subject objects to direct marketing, "the personal data shall no longer be processed for such purposes."
- **Enforcement and penalties — s.48:** on violation the Commission may order remedy, compensation to the data subject, accounting for profits, and/or a penalty/remedial fee. Maximum penalty: **higher maximum amount** for a data controller/processor "of major importance" = the greater of **₦10,000,000** or **2% of annual gross revenue** in the preceding financial year; **standard maximum amount** = the greater of **₦2,000,000** or **2% of annual gross revenue** (s.48(4)–(5)). s.48(6) lists aggravating/mitigating factors.
- **Offences — s.49:** failure to comply with orders under s.47: fine up to the applicable maximum above, and/or **up to 1 year imprisonment**.
- **Civil remedies — s.51:** a data subject who suffers injury, loss or harm may recover damages in civil proceedings.
- **NDPC FAQ:** confirms consent "must be sought… either in writing, orally, through electronic means or by any other action through which the Data Subject knows he is giving consent", and reproduces the s.48(2) sanctions list. ([NDPC FAQs](https://ndpc.gov.ng/faqs/))

**Summary of the three regimes for a marketing email:** lawful basis (consent is safest; existing-customer soft opt-in is narrow in the EU; legitimate interests possible but needs a balancing test and an easy objection mechanism in all three), accurate sender identity and valid physical/postal (CAN-SPAM) or valid opt-out address (ePrivacy/Nigeria), working unsubscribe honored promptly (within 10 business days under CAN-SPAM; immediately for direct marketing under NDPA s.36(4); Gmail asks for unsubscribe requests to be honored within 48 hours and Yahoo within 2 days as sender rules), and statutory penalties per violation ranging up to $53,088/email (FTC), 4% of global turnover/€20m (GDPR), and ₦10m or 2% of annual gross revenue (Nigeria).

---

## 5. Gmail accounts — 2-Step Verification, app passwords, official alternatives

What Google's own pages say as read on 17 Dec 2026:

- **Why a phone number shows up in 2SV:** 2-Step Verification adds a second step after the password (Google prompts, passkeys/security keys, Authenticator/TOTP, code by SMS/call, QR code, backup codes). Google's 2SV help notes: "**If you add a phone number for 2-Step Verification, it may take up to 7 days for Google to trust the phone number.** If someone tries to use your account without your permission, this allows you to quickly secure your account." Suspicious new 2SV phone numbers are disabled and the user has 30 days to confirm; Google recommends **passkeys** or **Google prompts** ("Prompts can also help protect against SIM swap and other phone number-based hacks"). ([Turn on 2-Step Verification](https://support.google.com/accounts/answer/185839))
- **Is a phone number required for 2SV?** Historically Google required enabling 2SV with a phone number first. Google Workspace Updates (6 May 2024): "Users may add 'second step methods' (such as Google Authenticator, or a hardware security key) **before turning on 2SV**. … **Previously, users had to enable 2SV with a phone number before being able to add Authenticator.**" ([Workspace Updates, 6 May 2024](https://workspaceupdates.googleblog.com/2024/05/updates-for-configuring-two-step-verification-for-your-google-account.html)) Google's current 2SV help lists phone/SMS/call as one option among passkeys, hardware security keys, Google Authenticator/TOTP, Google prompts, QR code, and backup codes. So: Google asks for a phone as a **verification/recovery option in many setup flows**, but its documentation no longer states a phone number is a universal requirement — the exact prompt depends on the flow, and a phone number is what triggers the 7-day trust/SIM-swap precautions. ([2SV help](https://support.google.com/accounts/answer/185839), [Workspace update](https://workspaceupdates.googleblog.com/2024/05/updates-for-configuring-two-step-verification-for-your-google-account.html))
- **App passwords:** "An app password is a **16-digit passcode** that gives a less secure app or device permission to access your Google Account. App passwords **can only be used with accounts that have 2-Step Verification turned on**." Google: "**App passwords aren't recommended and are unnecessary in most cases.** To help keep your account secure, use 'Sign in with Google' to connect apps to your Google Account." App passwords are **not available** if 2SV is set up **only for security keys**, if the account has **Advanced Protection**, or (for Workspace) managed accounts; Google's page points users to alternatives. ([Sign in with app passwords](https://support.google.com/accounts/answer/185833))
- **Username + password / "less secure apps":** from **January 2025**, less secure apps, third-party apps or devices that sign in with only username and password are no longer supported for **Google Workspace accounts**; Google blocks apps that don't meet its security standards; errors can appear as "Invalid user"/"password incorrect". ([Less secure apps & your Google Account](https://support.google.com/accounts/answer/6010255))
- **Official alternative to app passwords for sending/connecting:** **"Sign in with Google" / OAuth 2.0**. Google APIs use OAuth 2.0 — the app obtains OAuth 2.0 client credentials in the Google API Console, requests an access token with user-granted scopes, sends the token with API calls, and refreshes the token. Google strongly encourages using OAuth 2.0 libraries. ([Using OAuth 2.0 to Access Google APIs](https://developers.google.com/identity/protocols/oauth2))
- **What this means for sending through a Gmail account:** an SMTP client using a Gmail address + password (or app password) is the deprecated path — app passwords require 2SV and are discouraged/unavailable in several configurations; the supported path for apps is OAuth 2.0 (for Gmail API/SMTP OAuth) or using a dedicated ESP/relay for the sending domain. Setting up 2SV may prompt for a phone number even though Google offers passkeys, security keys, Google Authenticator/TOTP, Google prompts, QR code and backup codes as second steps; where a phone is added it takes up to 7 days to become trusted, and Google warns about SIM-swap. ([2SV](https://support.google.com/accounts/answer/185839), [app passwords](https://support.google.com/accounts/answer/185833), [less secure apps](https://support.google.com/accounts/answer/6010255), [OAuth 2.0](https://developers.google.com/identity/protocols/oauth2))

---

## 6. What this means for the "soft limit, zero cost" requirement

| Option | Free ceiling | Is it pushable without money? | Mechanism |
|---|---|---|---|
| Mailgun Free | 100/day, 3,000/mo | No — upgrade required | Paid plan |
| SendGrid trial | 100/day for 60 days | No — trial ends, paid only | Paid plan |
| Mailjet Free | 200/day, 6,000/mo | No — upgrade required | Paid plan |
| SMTP2GO Free | 200/day, 1,000/mo | No — upgrade | Paid plan |
| ZeptoMail | 1 credit = 10,000 emails, 6 months; first free | No — buy credits | Prepaid credits |
| Elastic Email Free | 100/day, 3,000/mo | No | Paid plan |
| Brevo Free | 300/day | No (paid Starter raises daily limit) | Paid plan |
| Sender Free | 15,000/mo, 2,500 subscribers | No | Paid plan |
| MailerLite Free | 2,500/mo, 250 subscribers | No | Paid plan |
| Postmark Free | 100/mo | No | Paid plan |
| Oracle Email Delivery | 3,000/mo always free; trial 200/day | Partly — service request with SPF+DKIM, but card at signup and trial limits; can't assume free limit increases | Service limit request + reputation |
| Amazon SES | No permanent free allowance; AWS Free plan credits ($100+$100, 6 mo) | **Yes for access/quotas** — sandbox exit + quota increase requests; **No** for cost after credits | Production access request, Service Quotas/Support case, reputation |
| Cloudflare Email Service | Workers Free: verified destinations only; Paid: 3,000/mo included | **Yes** for dynamic daily quota (auto-scales + Request increase), **but** $5/mo required for arbitrary recipients | Reputation-scaled daily limit; paid plan |
| Resend / MailerSend | 3,000/mo & 100/day; 500/mo | No | Paid plan |
| Receiver-side (Gmail/Yahoo/SES reputation) | Rules, not quotas | **Yes, earned** | SPF+DKIM+DMARC, warm-up, spam/bounce/complaint control, one-click unsubscribe |

**Bottom line for the issue:** under "zero cost today", there is **no unlimited zero-cost route**; fixed free ceilings are hard limits under the constraint. The only genuinely *pushable* mechanisms are (a) **request-based quotas** (SES production access and quota increases; Oracle/Cloudflare limit requests) and (b) **reputation-based capacity** (Cloudflare's adaptive daily quota; receiver-side Gmail/Yahoo/SES reputational thresholds unlocked by authentication, warm-up and low bounce/spam). Of these, SES and Cloudflare's arbitrary-recipient sending leave the zero-cost boundary once trial credits or paid plan thresholds are passed.

---

## 7. What is verified, what is not

**Verified in the attached Chrome browser (17 Dec 2026)** — pages saved under `pages/`:
- All provider pricing/help pages listed in §1.1 (including the extra providers Resend and MailerSend).
- Render changelog + free docs; Vercel limits, cron usage, fair use, Hobby plan; Cloudflare Email Service limits/pricing and Workers pricing; GitHub Actions billing, limits, terms; GCP sending-mail docs; AWS EC2 resource limits, SES pricing, SES production access, SES quotas, SES enforcement FAQ, AWS Free Tier; Oracle Email Delivery overview, Always Free resources, VCN troubleshooting, Oracle free page; FTC CAN-SPAM guide; GDPR Arts 6/7/21/83 (gdpr-info.eu); EC legal grounds; NDPC FAQs; NDPA 2023 PDF (via ndpc.gov.ng); Gmail 2SV, app passwords, less secure apps; Google OAuth 2.0; Google Workspace Updates 2SV post; Google bulk sender guidelines; Yahoo sender best practices.

**Not verified / caveats:**
- **Phone number requirement per provider**: not stated on any reviewed page; SMTP2GO shows an SMS-code step on its pricing page. Signing up was not attempted, so "no phone number" is **unproven for every provider**.
- **Mailgun, Elastic Email, ZeptoMail, Resend, MailerSend card requirements**: pricing pages do not say; unverified.
- **Oracle Always Free vs trial interaction**: the Always Free page states 3,000 emails/month always free; the Email Delivery overview states a free-trial limit of 200/day; the service-level daily cap for an Always Free (non-trial) tenancy wasn't confirmed from the per-service limits table (links live on a separate Oracle limits page not captured). Treat 3,000/month with the 200/day trial constraint as the documented picture.
- **Cloudflare Email Service on Workers Free**: only verified destination addresses — so it is not a route to arbitrary-recipient mail at $0; the $5/month Workers Paid plan is needed for that.
- **ePrivacy Directive Art. 13** text was confirmed via search results quoting EUR-Lex (the browser hit returned an empty 202 page); official link is EUR-Lex.
- **Email warm-up day-by-day schedules** are vendor guidance found via web search (Resend, Customer.io, Brevo, Microsoft, Salesforce); no inbox provider publishes a required schedule. Schedule pages were not all individually saved in `pages/`.
- **AWS Free plan terms** are AWS's current Free Tier summary ("$100 + up to $100 over 6 months"; account closes if you stay on the free plan) — check AWS's free-tier page at signup time, as terms change.
- **Vercel Hobby non-commercial wording** was not found in the fetched Hobby doc; do not rely on it either way.

---

## Appendix — saved raw page extracts (folder `pages/`)

The complete list is on disk in [`pages/`](./pages/); the key official sources are linked inline above. `pages/` contains the innerText captured from the attached Chrome for every browsed page, plus the `*.txt` headers (`URL`, `TITLE`, `STATUS`), and the extracted text of the Nigeria Data Protection Act 2023 (`ndpa2023-extract.txt`; official source: [ndpc.gov.ng](https://ndpc.gov.ng/)).
