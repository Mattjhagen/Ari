# Enterprise Licensing Integration Contract

This file records the integration boundary only. It does not implement or activate commercial licensing. Existing licensing authority requirements remain in `LICENSING-ARCHITECTURE.md`, `SUBSCRIPTION-ENTITLEMENTS.md`, `ACTIVATION-WORKFLOW.md` and `BILLING-ARCHITECTURE.md`.

When an approved Ari Control Center/licensing service is available, Ari Core will consume authenticated server-side decisions for organization/user membership, role, seat, activation, entitlement, usage allowance, evaluation/pilot expiration, suspension and revocation. Mobile-provided organization IDs or payment redirects never grant access. API and worker authorization must bind the authenticated subject to active membership and permitted data scope.

Required contract properties: versioned schema, issuer/audience, short-lived credentials, replay protection, idempotency, request/response bounds, audit correlation ID, explicit unavailable/expired/revoked states and privacy-domain claims. No internal admin endpoint is exposed to the mobile client. Preserve the authorized development account through a separately isolated development configuration; no unrestricted bypass in production.

No website source was edited, no real organization/key was created, and no checkout/billing was enabled in this milestone. The Control Center contract and endpoint details require coordination and explicit approval before integration.
