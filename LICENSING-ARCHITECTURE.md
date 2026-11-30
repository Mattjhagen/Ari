# Ari Licensing Architecture

## Status

This is a target architecture, not a statement that licensing is implemented. The current backend issues expiring development bearer tokens and scopes requests by account. It has no organization directory, membership, entitlement authority, trial lifecycle, seat accounting, activation-key redemption, billing integration, or signed offline license. Preserve the explicitly authorized development account while these systems are designed and staged.

## Authority and invariants

The server is authoritative for account and organization identity, membership, trial eligibility and dates, subscription periods, seats, entitlements, activation/device state, quotas, revocation, and usage. Client storage and device time are caches for presentation only. Every licensed API and worker operation must resolve the authenticated principal, current organization membership, current license state, and requested feature on the server. Client-supplied organization IDs, payment claims, installation dates, and local trial flags never grant access.

Reinstallation cannot renew a trial. License expiry blocks new licensed processing while preserving permitted account, privacy, export, and deletion operations under retention policy. An entitlement cache may improve offline UX but cannot extend authority beyond a short, signed, bounded validity interval.

## Domain boundary

Keep licensing in a modular backend domain with interfaces for identity, organization membership, entitlements, activation, billing events, usage metering, and audit. Product services ask an `EntitlementAuthorizer` for a decision using authenticated account, active organization, feature, and operation. The authorizer returns allow/deny, reason code, quota decision, and policy version; callers do not infer authorization from UI state. Re-check before asynchronous jobs and external provider calls. Store authorization snapshots for audit, while rechecking current revocation and policy at execution.

Target relational records and constraints are specified in `ENTERPRISE-ARCHITECTURE.md` and `SUBSCRIPTION-ENTITLEMENTS.md`. PostgreSQL and migrations are planned; current JSON development stores are not a multi-instance source of truth.

## Corporate trials

Initial configurable policy proposal: 14 days, configurable seat and feature allowances, one trial per verified organization under the standard policy, explicit AI/storage quotas, automatic expiration, no automatic renewal, and extension only by an authorized owner. Do not hardcode this as a final commercial offer. Eligibility should combine verified organization identity/domain and historical trial data, with privacy-appropriate abuse signals. Do not depend exclusively on device fingerprinting. Provide manual review for shared domains, legitimate reorganizations, and ownership changes. Trial creation and extension are idempotent, audited server operations.

## Activation and identity

Generate invitation keys from a cryptographically secure random source with adequate entropy. Display the plaintext once; persist a keyed or salted hash, organization binding, allowed role/seat, expiry, usage limit, issuer, status and redemption audit. Redeem in one database transaction with a uniqueness/locking constraint so concurrent requests cannot exceed seat limits. Revocation and organization departure invalidate authorization on the server. Bulk issuance returns plaintext only to the authorized issuer once and must be rate-limited and audited.

The Ari website is an independent client of provider-neutral registration, organization verification, trial request, invitation, activation, account, and subscription APIs. Website-to-mobile activation should use short-lived, single-use authorization codes with PKCE or an equivalent OAuth authorization-code flow; never place a long-lived website credential or master key in a deep link. Mobile supports key redemption and authenticated account activation. MMG's production identity provider remains unspecified; do not assume one.

## Offline license

If offline licensed use is approved, issue a server-signed, short-lived entitlement document containing subject, organization, permitted features, quota bounds, issuance/expiry, key ID, and optional device/session binding. Verify signatures with public verification keys embedded/configured for the client; private signing keys remain in a backend secret manager. Bound offline duration, account for clock rollback using server-observed time/high-water marks where possible, and refresh/revoke on reconnect. A reinstall must not mint a license. Offline validation is a bounded grace mechanism, not a subscription authority.

## Security and operations

Use RBAC/ABAC for administrator operations, strong authentication and MFA for owner administration, separation of billing and support duties, append-only audit events, request idempotency, rate limits, key rotation and replay protection. Billing webhooks require signature verification, timestamp/replay bounds, idempotent event IDs and reconciliation. Only verified provider events or explicitly authorized audited administrative adjustments can change paid entitlements. Never trust mobile success callbacks.

No payment provider, live subscription, trial issuance, externally reachable licensing API, owner console, or production entitlement enforcement is activated by this architecture document. Consult `BILLING-ARCHITECTURE.md`, `ACTIVATION-WORKFLOW.md`, `SUBSCRIPTION-ENTITLEMENTS.md`, and `ACCEPTANCE.md` before implementation.
