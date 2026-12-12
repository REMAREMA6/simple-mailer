# Ordered work queue item 8 — template reuse across individual and bulk composition

**Status:** Awaiting browser workflow execution.

The harness mounts the pinned JMAP Webmail 1.7.3 `TemplatePicker` and Zustand template store in Chromium. It provides separate individual and bulk composition consumers, selects the same saved template in each, verifies subject/body prefill, permits per-message editing, confirms the saved template remains unchanged, checks that template selection leaves the bulk recipient list intact, and reloads the browser to verify localStorage persistence.

**Boundary:** JMAP Webmail itself does not provide the bulk-sending feature under test. The bulk consumer is a controlled research-owned harness using the actual reference picker/store. This verifies reuse across two composition contexts in the harness; it does not claim JMAP has a native bulk composer or that a production Simple Mailer app was tested. No message is sent.

Reference: `root-fr/jmap-webmail` at `fc7b22a74a50877c984b5e3427fe086a434d0ad0` (MIT). Environment and evidence will be appended after Actions execution.
