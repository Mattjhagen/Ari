# Ari Data Governance

## Data domains

- **Private personal domain:** private Ari conversations, user-controlled personal memory, goals and interests. Not visible to an employer by default.
- **Organization work domain:** consent-authorized sales recordings and derived transcripts/coaching with organization policy and retention controls.
- **Shared training domain:** only explicitly shared examples with applicable consent and access policy.
- **Administrative domain:** memberships, policies, licensing, audit, billing and aggregate usage; minimize content access.

## Lifecycle and access

Authenticate and authorize on every read, write, playback URL issuance, processing job and deletion. Retain provenance and tenant/account ownership. Separate retention from license state. Expired subscriptions do not themselves delete content; honor contract, consent, retention schedule and user privacy/export/deletion rights. Deletion is idempotent and must account for active workers and object storage. Do not log audio, transcripts, credentials or private conversational content by default.

## Current limits

Current development stores have account-scoped JSON records and encrypted private conversation files; there is no complete enterprise organization data model, unified user export/deletion workflow, PostgreSQL audit ledger or tested restore process. Development token-secret rotation can affect encryption keys derived by current private conversation storage. Resolve this with separately managed key versioning before production; do not rotate or alter the active backend as part of v0.7.0.
