# Ari Activation Workflow

## Status

The current app has a development authentication path, not commercial activation. This workflow is a target specification; production activation UI and APIs are not enabled. Preserve the current explicitly authorized development identity and keep it isolated from production builds.

## Corporate administrator

1. Create an account through the Ari website using the configured identity provider.
2. Verify organization ownership and approved organization identity; handle shared business domains through review.
3. Request a corporate trial or provision an approved subscription/contract.
4. Receive server-authoritative organization status, seat allowance, features and quotas.
5. Invite employees individually or in audited bulk, assigning only permitted roles/seats.
6. Review seat use, activation, expiry and revocation through an MFA-protected owner console.

No trial automatically renews. Proposed default trial duration is 14 days, configurable; extensions require an authorized owner action and audit reason.

## Employee activation

The unactivated production app will offer: enter invitation/activation key; sign into an existing account; continue website-assisted activation; request a corporate trial; contact sales; and view privacy/terms. A limited synthetic demo, if offered, is explicitly marked, server-authorized, bounded and unavailable in production builds. It cannot expose licensed customer data or bypass API checks.

Key flow: employee submits key over TLS → server validates its hash, expiry, revocation, organization, intended use and available seats → a single database transaction consumes/assigns it → server creates or links the account and membership → mobile receives a short-lived session and current entitlements. Never return the recoverable key after issuance or let a local flag imply success.

Website flow: mobile starts a short-lived PKCE authorization transaction → opens Ari website using verified HTTPS/app link → user authenticates and approves organization/account → website returns a one-time code → mobile exchanges code with verifier → backend issues an account-bound session. Do not put bearer tokens, activation secrets or long-lived credentials in deep-link parameters.

## Lifecycle

- Device authorization is revocable and must not be the sole identity proof.
- Employee departure ends organization membership and organization-scoped access; personal Ari data remains separate and is not transferred to the employer.
- Expiry/revocation blocks new licensed operations but preserves allowed account, privacy, export and deletion paths.
- Reinstalling the mobile app never changes server trial eligibility or expiry.
- Offline use, if enabled, uses the short-lived signed entitlement defined in `LICENSING-ARCHITECTURE.md`; it cannot renew itself.

## Operational safeguards

Rate-limit key redemption, use idempotency and transaction constraints for concurrent seat assignment, audit issuance/redemption/revocation, and provide support/manual review for legitimate domain and organization changes. Production error messages must not reveal whether an arbitrary key belongs to another tenant.
