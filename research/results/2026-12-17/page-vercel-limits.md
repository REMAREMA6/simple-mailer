# vercel-limits

Source: https://vercel.com/docs/limits
Fetched: 2026-12-17T08:38:10.366Z
HTTP: 200
Title: Limits
Status: ok

Lines mentioning limits, rules or requirements (extracted, not the whole page):

- Request a limit increase
- Proxied request timeout
- Vercel Workflows limits
- Builds per hour (Hobby)
- Deployments per day (Hobby)
- You can raise many of the limits on this page. The process depends on your plan:
- Enterprise: Contact your Vercel account team to request a limit increase. Limits marked as Custom are set in your contract.
- Pro: Talk to sales about Enterprise for custom limits.
- Hobby: Upgrade to Pro for higher limits.
- To prevent abuse of our platform, we apply the following limits to all accounts.
- Projects 200 Unlimited Unlimited
- Deployments Created per Day 100 6000 Custom
- Proxied Request Timeout (Seconds) 120 120 120
- Hobby teams get a monthly allotment of each billable resource. Pro teams get a monthly credit that applies across billable resources, and Vercel charges for additional usage on demand once you use that credit. For the allotments and the on-demand rates, see typical monthly usage guidelines.
- See the Pro trial limitations section for information on the limits that apply to Pro trials.
- The limit of "Routes created per Deployment" encapsulates several options that can be configured on Vercel:
- The maximum duration of the Build Step is 45 minutes. When the limit is reached, the Build Step will be interrupted and the Deployment will fail.
- When using the CLI to deploy, the maximum size of the source files that can be uploaded is limited to 100 MB for Hobby and 1 GB for Pro. If the size of the source files exceeds this limit, the deployment will fail.
- See the Observability Plus limitations section for the limits that apply to Observability Plus, which includes Observability Query.
- Monitoring is deprecated and replaced by Observability Plus. If your team still has access to Monitoring, see Monitoring limits and pricing.
- Runtime logs are stored for 1 hour on Hobby, 1 day on Pro, and for 3 days on Enterprise accounts. To learn more about these log limits, read here.
- The total size of your Environment Variables, names and values, is limited to 64KB for projects using Node.js, Python, Ruby, Go, Java, and .NET runtimes. This limit is the total allowed for each deployment, and is also the maximum size of any single Environment Variable. For more information, see the Environment Variables documentation.
- If you are using System Environment Variables, the framework-specific ones (i.e. those prefixed by the framework name) are exposed only during the Build Step, but not at runtime. However, the non-framework-specific ones are exposed at runtime. Only the Environment Variables that are exposed at runtime are counted towards the size limit.
- Domains per Project 50 Unlimited* Unlimited*
- To prevent abuse, Vercel implements soft limits of 100,000 domains per project for the Pro plan and 1,000,000 domains for the Enterprise plan. These limits are flexible and can be increased upon request. If you need more domains, please contact our support team for assistance.
- The maximum number of files that can be uploaded when creating a CLI Deployment is 15,000 for source files. If you upload more files than the limit, Vercel rejects the request and does not create the deployment. To deploy more files, use the --archive=tgz option.
- Although there is no upper limit for output files created during a build, you can expect longer build times as a result of having many thousands of output files (100,000 or more, for example). If the build time exceeds 45 minutes then the build will fail.
- The amount of time (in seconds) that a proxied request (rewrites or routes with an external destination) is allowed to process an HTTP request. The maximum timeout is 120 seconds (2 minutes). If the external server does not reply until the maximum timeout is reached, an error with the message ROUTER_EXTERNAL_TARGET_ERROR will be returned.
- See the Limits and Pricing section for more details about the limits of Vercel Web Analytics.
- See the Limits and Pricing doc for more details about the limits of the Speed Insights feature on Vercel.
- See the Cron Jobs limits section for more information about the limits of Cron Jobs on Vercel.
- Vercel Functions run on Fluid compute, which is enabled by default for new projects. Its key limits per plan:
- Limit Hobby Pro and Enterprise
- For the full reference, see Vercel Functions limitations.
- The same limitation applies in the Project creation flow when importing an existing Git repository or when cloning a Vercel template to a new Git repository as part of your Git organization.
- Rate limits are hard limits that apply to the platform when performing actions that require a response from our API.
- The rate limits table consists of the following five columns:
- Description - A brief summary of the limit which, where relevant, will advise what type of plan it applies to.
- Name - The unique identifier of the limit. Some limits share a description, so use the name to tell them apart.
- Limit - The amount of actions permitted within the amount of time (Duration) specified.
- Duration - The amount of time (seconds) in which you can perform the specified amount of actions. Once a rate limit is hit, it will be reset after the Duration has expired. If a description mentions a different time period, the Duration column shows the window the API enforces.
- Scope - How the rate limit is applied:
- owner - Rate limit applies to the team or to an individual user, depending on the resource.
- user - Rate limit applies to an individual user.
- team - Rate limit applies to the team.
- project - Rate limit applies to an individual project.
- When the Vercel REST API checks a rate limit for your request, the response includes three headers. On HTTP 429, the API also sends Retry-After. Check that a header is present before you read it.
- This table describes the headers for the limits in the rate limits table.
- X-RateLimit-Limit Requests (integer) 60 Maximum number of requests you can make in the current window.
- X-RateLimit-Remaining Requests (integer) 59 Number of requests left in the current window after this request.
- X-RateLimit-Reset Unix timestamp in seconds (integer) 1735689660 Time when the rate limit window resets.
- Retry-After Seconds (integer) 60 Wait this many seconds before you retry the request. The API sends this header only on HTTP 429 responses.
- Below are six examples that provide further information on how rate limits work.
- You are able to delete up to 100 domains every 60 seconds (1 minute). Should you hit the rate limit, you will need to wait another minute before you can delete another domain.
- You are able to delete up to 20 teams every 3600 seconds (1 hour). Should you hit the rate limit, you will need to wait another hour before you can delete another team.
- You are able to change your username up to 6 times every 604800 seconds (1 week). Should you hit the rate limit, you will need to wait another week before you can change your username again.
- You are able to build 100 Deployments every 3600 seconds (1 hour). Should you hit the rate limit, you will need to wait another hour before you can build a deployment again. This corresponds to the api-deployments-free-per-hour limit in the table below.
- You are able to deploy 100 times every 86400 seconds (1 day). Should you hit the rate limit, you will need to wait another day before you can deploy again.
- You can trigger deploy hooks up to 60 times every 3600 seconds (1 hour) per project, across all deploy hooks in the project. This corresponds to the "Deploy hook triggers per hour" limit in the table below.
- The following table lists all API rate limits that apply when using the Vercel REST API. These limits apply to actions such as deployments, domain management, team operations, and more.
- Description Name Limit Duration (Seconds) Scope
- Artifacts requests per minute (Free). api-artifacts-free 300 60 owner
- Requests per minute to fetch the deployment of the best default app. api-microfrontends-best-default-app-deployment 30 60 owner
- Remote Cache purge requests per minute. api-artifacts-remote-caching-purge 5 60 owner
- Project expiration lock requests per minute. api-projects-expiration-lock 200 60 owner
- Project expiration removal requests per minute. api-projects-expiration-remove 200 60 owner
- Project expiration schedule requests per minute. api-projects-expiration-schedule 200 60 owner
- Project expiration unlock requests per minute. api-projects-expiration-unlock 200 60 owner
- Custom deployment suffix changes per hour. api-custom-suffix 5 3600 owner
- Deployments per day (Free). api-deployments-free-per-day 100 86400 owner
- Deployments per day (Pro). api-deployments-paid-per-day 6000 86400 owner
- Deployments per day (Enterprise). api-deployments-enterprise-per-day 24000 86400 owner
- Deployments per hour (Free). api-deployments-free-per-hour 100 3600 owner
- Deployments per hour (Pro). api-deployments-paid-per-hour 450 3600 owner
- Deployments per hour (Enterprise). api-deployments-enterprise-per-hour 1800 3600 owner
- Deployments per five minutes (Free). api-deployments-flood 60 300 owner
- Domain contact verification status retrieval per minute. api-domains-get-contact-verification-status 20 60 user
- Domains creation per hour. api-domains-post 120 3600 owner
- Domain delegation requests per day. api-domains-post-request-delegation 20 86400 owner
- Automatic domain delegation requests per minute. api-domains-post-request-delegation-auto 10 60 owner
