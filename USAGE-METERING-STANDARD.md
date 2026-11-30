# Usage Metering Standard

Record idempotent, account- and eventually tenant-scoped usage events for audio duration, processing stage, attempt, selected provider/model, provider-reported tokens/audio units, elapsed time, retry count and completion/error state. A recording/job stage key must prevent duplicate retries from double-counting billable units; distinguish attempted usage from accepted/processed usage.

Use integer units and integer microcurrency. Persist provider-reported costs separately from Ari estimates. A rate card must identify provider, model, unit, effective dates and source/revision. If unknown, store `estimatedCostMicros: null`, `costStatus: "unpriced"`; never invent a charge or treat an estimate as an invoice.

No automatic overages, billing or provider activation. Enforce server-side budgets, per-account/org quotas and bounded retries before provider calls. Subscription and entitlement authority is defined in existing `LICENSING-ARCHITECTURE.md`, `SUBSCRIPTION-ENTITLEMENTS.md` and `BILLING-ARCHITECTURE.md`; this document does not create a competing license service.
