# aws-ses-production-access

Source: https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html
Fetched: 2026-12-17T08:43:04.037Z
HTTP: 200
Title: Production access and sending limits in Amazon SES - Amazon Simple Email Service
Status: ok

Lines mentioning limits, rules or requirements (extracted, not the whole page):

- Production access and sending limits
- Increasing your sending quotas
- Monitoring your sending quotas
- Sending quota errors
- Managing deliverability and sender reputation
- Production access and sending limits in Amazon SES
- Request production access (Moving out of the Amazon SES sandbox)
- To help prevent fraud and abuse, and to help protect your reputation as a sender, we apply certain restrictions to new Amazon SES accounts.
- We place all new accounts in the Amazon SES sandbox. The sandbox status for your account is unique per each AWS Region. While your account is in the sandbox, you can use all of the features of Amazon SES. However, when your account is in the sandbox, we apply the following restrictions to your account:
- You can only send mail to verified email addresses and domains, or to the Amazon SES mailbox simulator.
- For sending authorization, neither you nor the delegate sender can send email to non-verified email addresses.
- When your account has moved out of the sandbox and into production, you can send email to any recipient, regardless of whether the recipient's address or domain is verified. However, you still have to verify all identities that you use as "From", "Source", "Sender", or "Return-Path" addresses.
- Complete the procedures in this section to request that your account be removed from the sandbox and placed into production.
- If one of your identities is a verified domain, you’ll be able to request production access directly from the Get set up page as well. This is because verifying your domain with SES before requesting production access is a best practice that helps to get your production access request approved faster so you can start sending email right away.
- If you're using Amazon SES to send email from an Amazon EC2 instance, you might also need to request that the throttle be removed from port 25 on your Amazon EC2 instance. For more information, see How do I remove the throttle on port 25 from my EC2 instance? in the AWS Knowledge Center.
- To request production access (remove your account from the sandbox) using the AWS Management Console
- In the warning box at the top of the console that says, "Your Amazon SES account is in the sandbox", on the right-hand side, choose View Get set up page followed by Request production access.
- Transactional email - Sent on a one-to-one basis unique to each recipient usually triggered by a user action such as a website purchase, a password reset request, etc.
- In Acknowledgement, check the box that you agree to only send email to individuals who've explicitly requested it and confirm that you have a process in place for handling bounce and complaint notifications.
- Choose the Submit request button - a banner will display to confirm your request was submitted and is currently under review.
- Once you submit a review of your account details, you can’t edit your details until the review is complete. The AWS Support team provides an initial response to your request within 96 hours.
- In order to prevent our systems from being used to send unsolicited or malicious content, we have to consider each request carefully. If we're able to do so, we'll grant your request within this 96-hour period. However, if we need to obtain additional information from you, it might take longer to resolve your request.
- Optionally, you can also submit your request for production access using the AWS CLI. Submitting your request using the AWS CLI is helpful when you want to request production access for a large number of identities, or when you want to automate the process of setting up Amazon SES.
- To request that your account be removed from the Amazon SES sandbox using the AWS CLI
- Managing your Amazon SES sending limits
- The following quotas apply to sending email through Amazon SES:
- If sending a message would exceed the daily maximum for your account, your call to Amazon SES is rejected.
- Sending rate—The maximum number of emails that Amazon SES can accept from your account each second. You can exceed this quota for short bursts, but not for sustained periods of time.
- Your Amazon SES sending quotas are separate for each AWS Region. For information about using Amazon SES in multiple AWS Regions, see Regions and Amazon SES.
- When your account has been removed from the sandbox, you can request additional quota increases at any time by creating a new case in the AWS Support Center. For more information, see Increasing your Amazon SES sending quotas.
- Sending quotas are based on recipients rather than on messages. For example, an email that has 10 recipients counts as 10 against your quota. However, we don't recommend that you send an email to multiple recipients in a single call to the SendEmail API operation, because if the call fails, the entire email is rejected. We recommend that you call SendEmail once for every recipient.
- To increase your sending quotas, see Increasing your Amazon SES sending quotas.
- To monitor your sending quotas by using the Amazon SES console or the Amazon SES API, see Monitoring your Amazon SES sending quotas.
- For information about the errors your application receives when you reach your sending quotas, see Errors related to the sending quotas for your Amazon SES account.
- Request production access
- Next topic:Increasing your sending quotas
