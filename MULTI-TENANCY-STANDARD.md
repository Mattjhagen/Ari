# Ari Multi-Tenancy Standard

## Authorization invariant

An authenticated account is not proof of organization membership. Every organization-scoped request and worker job must resolve an active membership and current role/entitlement on the server. Never trust a mobile-supplied organization ID. Every tenant-owned row, object, queue item, search result, cache key, model context and audit event has explicit tenant ownership.

Users may belong to several independent organizations. Membership termination removes work-domain access without transferring private conversations, personal goals or personal memories to administrators. Personal, organization work, shared training, administration and billing/usage domains remain distinct.

## Data and tests

PostgreSQL with versioned migrations is the target. Row-level security can add defense in depth but does not replace authorization in application code. Existing account-scoped JSON persistence is development-only and is not evidence of organization isolation or horizontal consistency. Before activation, add adversarial cross-tenant tests across records, object URLs, jobs, preferences, conversations, Intel and administrative actions.

Current v0.7.0 status: account isolation exists for several development APIs; organization/membership/role/licensing tables and organization-scoped authorization do not exist. No real corporate tenant is created in this milestone.
