# google-bulk-sender-guidelines

Source: https://support.google.com/a/answer/81126
Fetched: 2026-12-17T08:42:50.006Z
HTTP: 200
Title: Email sender guidelines - Gmail Help
Status: ok

Lines mentioning limits, rules or requirements (extracted, not the whole page):

- The guidelines in this article can help you successfully send and deliver email to personal Gmail accounts. Starting in 2024, email senders must meet the requirements described here to send email to Gmail personal accounts. A personal Gmail account is an account that ends in @gmail.com or @googlemail.com.
- Google Workspace senders: If you use Google Workspace to send large volumes of email, review the Spam and abuse policy in Gmail. The policy is part of the Google Workspace Acceptable Use Policy.
- Follow these guidelines to help ensure messages are delivered to Gmail accounts as expected, and to help prevent Gmail from limiting sending rates, blocking messages, or marking messages as spam.
- Requirements for sending 5,000 or more messages per day
- All senders: SPF or DKIM
- Bulk senders: SPF, DKIM, and DMARC
- Are less likely to be rejected or marked as spam by Gmail.
- To verify messages are authenticated, Google performs checks on messages sent to Gmail accounts. To improve email delivery, we recommend that you always set up SPF, DKIM, and DMARC for your domains. Make sure you're meeting the minimum authentication requirements described on this page. Messages that aren’t authenticated with these methods might be marked as spam or rejected with a 5.7.26 error.
- If you use an email service provider, verify that they authenticate your domain’s email with SPF and DKIM.
- Turn on DKIM for the domain that sends your email. Receiving servers use DKIM to verify that the domain owner actually sent the message. If you use Google Workspace to send email, learn how to turn on DKIM for your domain. If you don’t use Google Workspace to send email, you can use one of many available internet tools to create your DKIM keys, or check with your domain provider for help.
- Important: Sending to personal Gmail accounts requires a DKIM key of 1024 bits or longer. For security reasons, we recommend using a 2048-bit key if your domain provider supports this. Learn more about DKIM key length.
- DMARC tells receiving servers what to do with your messages that don’t pass SPF or DKIM. Set up DMARC by publishing a DMARC record for your domain. To pass DMARC authentication, messages must be authenticated by SPF or DKIM, or both. The authenticating domain must be the same domain that appears in the message From: header. Learn how to set up DMARC.
- We recommend you set up DMARC reports so you can monitor email sent from your domain, or appears to have been sent from your domain. DMARC reports help you identify senders that may be impersonating your domain. Learn more about DMARC reports.
- Important: The sending IP address must match the IP address of the hostname specified in the Pointer (PTR) record.
- The public IP address of a sending SMTP server must have a corresponding PTR record that resolves to a hostname. This is called a reverse DNS lookup. The same hostname must also have an A (for IPv4) or AAAA (for IPv6) record that resolves to the same public IP address used by the sending server. This is called a forward DNS lookup.
- A shared IP address is an IP address used by more than one email sender. The activity of any senders using a shared IP address affects the reputation of all senders for that shared IP address. A negative reputation can impact your delivery rate.
- Make sure the shared IP address isn’t on any internet blocklist. Messages sent from IP addresses on a blocklist are more likely to be marked as spam.
- If you use an email service provider for your shared IP, use Postmaster Tools to check the reputation of the shared IP address.
- Make it easy to unsubscribe
- Always give recipients an easy way to unsubscribe from your messages. Letting people opt out of your messages can improve open rates, click-through rates, and sending efficiency.
- Important: If you send more than 5,000 message per day, your marketing and subscribed messages must support one-click unsubscribe.
- To set up one-click unsubscribe for Gmail messages, include both of these headers in outgoing messages:
- List-Unsubscribe-Post: List-Unsubscribe=One-Click
- List-Unsubscribe: <https://solarmora.com/unsubscribe/example>
- When a recipient unsubscribes using one-click, you receive this POST request:
- "POST /unsubscribe/example HTTP/1.1
- List-Unsubscribe=One-Click"
- Learn more about List-Unsubscribe: headers in RFC 2369 and RFC 8058.
- These unsubscribe options can also be used but they should not replace one-click unsubscribe:
- Let recipients review the individual mailing lists they’re subscribed to. Let them unsubscribe from lists individually, or all lists at once.
- Automatically unsubscribe recipients who have multiple bounced messages.
- Avoid excessively large message headers. To learn more, visit Gmail message header limits.
- Don't use emojis or other non-standard characters to imitate graphic elements in messages, with the intent to deceive or influence recipients. For example, don’t use emojis or images next to display names or brand names to imply the name has been verified in some way.
- Don’t use HTML and CSS to hide content in your messages. Hiding content might cause messages to be marked as spam.
- To reduce the chances that messages from your domain are sent to spam or blocked by Gmail, follow the best practices in this section.
- Authenticate email with SPF and DKIM that are aligned with each other at the organizational level. If you use an email provider, verify that your provider supports this.
- Ideally, send all messages from the same IP address. If you must send from multiple IP addresses, use a different IP address for each message type. For example, use one IP address for sending account notifications and a different IP address for sending promotional messages.
- Messages sent from an address in the recipient’s contacts are less likely to be marked as spam.
- Don't impersonate other domains or senders without permission. This practice is called spoofing, and Gmail might mark these messages as spam.
- Don't mark internal messages as spam. This can negatively affect your domain's reputation, and future messages might be marked as spam.
- Don't send messages to people who didn't sign up to get messages from you. These recipients might mark your messages as spam, and future messages to these recipients will be marked as spam.
- Some legitimate messages may be marked as spam. Recipients can mark valid messages as not spam, so future messages from the sender should be delivered to their inbox.
- Increase sending volume slowly to avoid delivery problems
- These factors affect how quickly you can increase sending volume:
- Amount of email sent: The more email that you send, the more slowly you should increase sending volume.
- Frequency of sending email: You can increase the sending volume more quickly when you send daily instead of weekly.
- Recipient feedback about your messages: Make sure you send only to people who subscribe to your emails, and give recipients an option to unsubscribe.
- When you increase your sending volume:
- To protect users from spam, there are limits on the number of messages you can deliver within a certain timeframe. Gmail tracks volume, feedback, and limits per domain and IP address:
- DKIM and SPF quotas are specific to your domain. If you hit the limit, other domains that send from the same IP may not be affected.
- The IP address quota is shared for all senders that use that IP address. When the IP address hits its quota, all domains that send from that IP address stop sending emails.
- As you gradually increase your sending email volume, you should monitor your email delivery with Postmaster Tools.
- For Google Workspace work and school accounts, sending limits apply even when recipients are in different Google Workspace domains. For example, you might send email to users with email addresses that have the domains your-company.net and example.com. Although the domains are different, if both domains have google.com as their MX record, messages sent to these domains count toward your limit.
- If you use Google Workspace or Gmail: When you reach the sending limit, the sending rate is limited for the sending IP address.
- Start with a low sending volume to engaged users, and slowly increase the volume over time.
- As you increase the sending volume, regularly monitor server responses, spam rate, and the sending domain's reputation. Regular monitoring will allow you to quickly adapt if your sending is rate limited, if the spam rate is increased, or when the sending domain's reputation drops.
- Avoid introducing sudden volume spikes if you do not have a history of sending large volumes. For example, immediately doubling previously sent volumes suddenly could result in rate limiting or reputation drops.
- If you change the format of your bulk emails, gradually increase the sending volume of messages with the new format.
- After making any significant changes to your sending infrastructure or email header structure, increase the modified segment of traffic separately.
- If messages start bouncing or start being deferred, reduce the sending volume until the SMTP error rate decreases. Then, increase slowly again. If bounces and deferrals continue at a low volume, review individual messages to identify problems. For example, you can try sending a blank test message and see if it experiences issues.
- Stay within the IP limits for sending:
- Be aware of email sending limits when sending from domains that have a Google.com MX host.
- Limit sending email from a single IP address based on the MX record domain, not the domain in the recipient email address.
- Monitor responses so you can change sending rates as needed to stay within these limits.
- Pay attention to the SMTP errors you receive. When you exceed your quota, Gmail typically rejects messages with SMTP error code 4.7.28. If you get this error:
- If the error message does not specify if you exceeded your DKIM, SPF, or IP quota, assume that all three are affected.
- If successful, increase the number of connections one at a time until your desired number of connections are established.
- Google and Gmail don’t accept allowlist requests from email providers. We can't guarantee messages sent by email providers will pass Gmail’s spam filters.
- Verify that the provider follows the guidelines on this page. Large providers, such as Google, AOL, and Yahoo, typically follow these guidelines.
- Make sure the SPF record for your domain includes all email senders for your domain. If third-party senders aren't included in your SPF record, messages sent from these providers are more likely to be marked as spam. Learn how to set up your SPF record.
- Immediately remove any client who uses your service to send spam.
- Affiliate marketing programs offer rewards to companies or individuals that send visitors to your website. However, spammers can abuse these programs. If your brand is associated with marketing spam, other messages sent by you might be marked as spam.
- We recommend you regularly monitor affiliates, and remove any affiliates that send spam.
- Don’t send test phishing messages or test campaigns from your domain. Your domain’s reputation might be negatively affected, and your domain could be added to internet blocklists.
- When recipients mark your messages as spam
- Your domain or IP reputation and the impact on message delivery rates
- Regularly monitor your domain's spam rate in Postmaster Tools.
- Keep spam rates reported in Postmaster Tools below 0.10% and avoid ever reaching a spam rate of 0.30% or higher. Learn more
- Maintaining a low spam rate helps senders be more resilient to occasional spikes in user feedback.
- Maintaining a high spam rate leads to increased spam classification. It can take time for improvements in spam rate to reflect positively on spam classification.
