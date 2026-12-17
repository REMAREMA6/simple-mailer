# yahoo-sender-best-practices

Source: https://senders.yahooinc.com/best-practices/
Fetched: 2026-12-17T08:42:52.925Z
HTTP: 200
Title: Sender Best Practices | Sender Hub
Status: ok

Lines mentioning limits, rules or requirements (extracted, not the whole page):

- Implement SPF or DKIM at a minimum
- Keep spam complaint rates low
- Keep your spam rate below 0.3%
- Implement both SPF & DKIM
- Publish a valid DMARC policy with at least p=none - DMARC must pass
- Ensure the domain in the From: header is aligned with either the SPF domain or the DKIM domain. This is required for DMARC alignment.
- Support easy unsubscribe
- Implement a functioning list-unsubscribe header, which supports one-click unsubscribe for marketing and subscribed messages
- Have a clearly visible unsubscribe link in the email body - this may direct to a preference page
- Honor unsubscribes within 2 days
- Spam rate is calculated in our system based on mail delivered to the inbox - keep this in mind when referencing CFL data and calculating the rate in your own system
- Verify you're only sending mail to users who specifically requested it.
- Honor the frequency of the list's intent. Don't start sending daily emails to subscribers of your weekly or monthly mailing.
- Authenticate using SPF, DKIM, and DMARC
- Yahoo strongly urges all senders to publish a DMARC policy for each domain that sends mail. For some senders, this is now a requirement (see above).
- A DMARC (Domain-based Message Authentication, Reporting & Conformance) policy allows a sender to indicate that their messages are protected by DKIM and/or SPF, and tells a receiver what to do if neither of those authentication methods passes.
- Authenticate every email with DKIM (Domain Keys Identified Mail) with a minimum 1024-bit key length, which creates a signature of the content of the message.
- DKIM signatures allow Yahoo to associate email with the signer and verify that the content of the email has not been changed during transmission.
- Publish valid SPF (Sender Policy Framework) records, which allow a sender to specify the list of IPs which are allowed to send mail for that domain.
- SPF records allow Yahoo to reject messages which originate from IPs not listed in the domain's SPF record.
- Following these recommendations should provide senders with a consistent reputation for their domain, regardless of which IP mail is sent from.
- For more information, see our FAQ, M3AAWG, DMARC.org, DKIM.org, and OpenSPF.org.
- Segregate Email types by IP or DKIM domain
- Each IP and DKIM domain has a reputation, which can impact the delivery of your email.
- Sending unsolicited commercial email can negatively affect your reputation.
- Allow users to easily unsubscribe
- Support One-Click Unsubscribe, a method for signaling a one-click function for the List-Unsubscribe email header field. Refer to RFC 8058 for details. This is now a requirement for some senders (see above).
- Provide an obvious and visible unsubscribe process that doesn't require users to log in.
- Requests should be processed within 2 days.
- Sending email to users who are not reading them, or who report them as spam, will harm your delivery metrics and reputation.
- Enroll in the Complaint Feedback Loop (CFL)
- Once you sign your emails with DKIM, our CFL program can help you track and manage your spam complaint rates.
- When users click “report spam,” you can get a copy of the spam complaint.
- An active CFL is needed for all DKIM domains to make sure you're processing complaints quickly.
- Use the CFL to monitor your complaint rate, and ensure you are remaining below 0.3% if you are a bulk sender.
- Filter user-generated content before sending it, to prevent spammers from using your resources.
- Be aware that if your servers act as “open proxies” or “open relays,” spammers may attempt to send their own mail from your systems.
- Limit the messages sent per connection - Yahoo accepts a limited number of messages per SMTP connection. If this per-connection limit is reached, no further messages will be accepted for delivery as our server automatically terminates the connection, without giving an error message.
- Be compliant with RFCs and CAN-SPAM
- Regardless of where in the world you're sending your mail, make sure you adhere to the requirements stipulated by the CAN-SPAM Act.
- The CAN-SPAM Act establishes requirements for commercial messages, gives recipients the right to have you stop emailing them, and spells out tough penalties for violations.
- All email must be compliant with RFC 5321 and RFC 5322.
