# Ordered work queue item 8 — template reuse across individual and bulk composition

**Status:** Complete — browser workflow passed.
**Reference:** JMAP Webmail 1.7.3, MIT, immutable commit `fc7b22a74a50877c984b5e3427fe086a434d0ad0`.
**Workflow:** [GitHub Actions run 48966278313](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278313).
**Evidence:** [artifact 16613074914](https://github.com/REMAREMA6/simple-mailer/actions/runs/48966278313/artifacts/16613074914), SHA-256 `5a8ae04e80cf444c6dd3560f30bffdeddb0b95df3f16ad2098d960e0ab3735d0`.

## Browser observations

Chromium exercised the actual pinned `TemplatePicker` component and Zustand `template-storage` store in two separate research-owned composition consumers:

1. **Individual composition:** selected the saved template; subject and body were populated; both remained editable; editing the active message left the stored template subject/body unchanged.
2. **Bulk composition:** selected the same saved template; subject and body were populated; both remained editable; the existing two-recipient list was unchanged; editing the active bulk message left the stored template unchanged.
3. **Persistence:** after a full page reload, the saved template remained in localStorage and was available in the store.

All three browser assertions passed. Evidence includes `observations.json`, a Chromium screenshot, and browser video.

## Boundary and interpretation

The picker and persisted template store are the actual JMAP Webmail reference components at the pinned commit. JMAP Webmail does not itself provide the bulk-send feature. The bulk consumer is a deliberately small research-owned harness, not a native JMAP bulk composer and not a production Simple Mailer build. Therefore the test establishes that one saved template record can be selected and copied into both individual and bulk composition contexts using the actual reference picker/store; it does not establish a native JMAP bulk feature, server-side template persistence, or successful sending. No send action was available or invoked.

The screenshot is a functional test harness view, not a visual-design assessment of a production UI.
