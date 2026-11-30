# Subscription Entitlements

## Status

Entitlements are a design target only. Pricing, plans, payment activation, production trials, and licensed feature enforcement are not implemented. Do not present proposal values below as an offer.

## Entitlement model

Represent entitlements as versioned, server-owned policy data rather than plan-name conditionals in app code. A policy may include:

- Seat limit and assignment rules.
- Feature grants: coaching, private conversations, Intel research, personal memory, Connect/PTT, analytics, integrations, SSO, branding, and dedicated infrastructure.
- Usage limits: transcription minutes, inference requests/tokens, synthesis, storage, research, realtime minutes, and integration calls.
- Retention, support, data residency and provider constraints.
- Effective interval, source (trial, verified subscription, contract, or audited owner adjustment), and policy version.

Values are configurable per organization. No commercial pricing is selected here. Add-ons and enterprise contracts may combine grants; resolution must be deterministic, auditable and deny on ambiguous or stale state.

## Authorization contract

Every operation evaluates principal, active organization membership, role/policy, entitlement, quota, and license status server-side. Processing jobs carry organization/account ownership and idempotency identifiers, but workers reauthorize immediately before expensive or external work. On revocation/expiry, stop new licensed work; retain user privacy, access/export/deletion paths according to policy. Do not let the mobile app, a cached feature flag, or an old API token grant an entitlement.

## Usage accounting

Meter only defined events with tenant, account, operation, quantity/unit, provider/model provenance as available, timestamp, idempotency key, and policy version. Keep an append-oriented audit ledger and derive dashboards/invoices from reconciled events. Enforce quotas before starting work and account for completed/failed provider usage without double charging. Do not activate payment collection in this milestone.

## Trials

Proposed initial corporate default is 14 days, with configurable seats/features/AI/storage quotas, one trial per verified organization under standard policy, no automatic renewal, and owner-authorized extensions. Eligibility, manual review, domain sharing and fraud-prevention requirements are in `LICENSING-ARCHITECTURE.md`. These defaults remain configurable and subject to product/legal approval.

## Expiration behavior

Expired or revoked status denies new licensed processing and feature operations. The user receives a clear reason and an administrator/renewal path. Preserve data and expose allowed export, privacy, account, and deletion functions. Do not erase recordings or personal data merely because a subscription expires. Data lifecycle is governed separately by `DATA-GOVERNANCE.md` and the applicable retention contract.
