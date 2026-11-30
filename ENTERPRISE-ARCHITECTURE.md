# Ari Enterprise Architecture

## Current state

The repository is a shared React Native/Expo client plus a Node modular backend. Current development authentication uses expiring HMAC bearer tokens whose subject is an account ID. Backend routes generally scope development files/preferences by that account. The backend uses filesystem JSON/job persistence, process-local request buckets and locks, local scheduling, and an S3-compatible R2 adapter. It has no organization membership or commercial entitlement model and is not horizontally safe for all shared state. The configured local model and development service paths are environment defaults, not a production topology. There is no PostgreSQL migration, Redis queue, container deployment profile, owner console, or production SSO.

Do not infer enterprise isolation from account-level development isolation. Do not change live service state or migrate data destructively during the current product milestone.

## Target modular monolith

Keep a modular backend initially: identity/session; organization/membership/RBAC; licensing/entitlements; recordings/intelligence; private conversations/memory; Intel/research; providers; storage; notifications; integrations; billing/usage; audit. Expose stable interfaces and independent API/worker processes. Extract a workload only when operational evidence justifies it.

PostgreSQL is the portable relational source of truth. Versioned migrations cover organizations, memberships, users, sessions, roles/policies, license grants, trials, activations/seats, recordings and intelligence, private conversations/messages/memory, Intel, jobs, usage and audit. Migrate existing development JSON through an export, validate, import, reconcile and rollbackable cutover; preserve original data and backups. Row-level security may add defense in depth, never replace application authorization.

Use a portable durable queue abstraction (evaluate PostgreSQL-backed jobs first; Redis is an optional deployment adapter) with leases, idempotency, retry/backoff, dead-letter handling, cancellation and crash recovery. API instances remain stateless; shared sessions, limits, locks and schedules must move out of process memory before horizontal scaling. Workers independently scale by workload and bounded resource profiles.

## Tenant and privacy domains

Organizations, memberships and roles are server-authoritative; a user may belong to multiple organizations and selects an active context that is revalidated on every operation. Every organization-owned row, object key, job, cache key, search result and audit event carries tenant ownership. Add adversarial cross-tenant tests. Personal conversations, goals, interests and memories are a separate personal domain and do not become employer-visible through membership. Work recording and shared training data need explicit organization policy/consent and auditable access. Departure removes membership; it does not transfer personal data.

## Portable runtime and providers

Use OCI containers, pinned/reviewed images, reproducible lockfile installs, non-root users, health/readiness checks, graceful shutdown, resource limits, external volumes and secrets. `CLOUD-PORTABILITY-STANDARD.md` and `DEPLOYMENT-GUIDE.md` define deployment profiles for local Docker Compose, Render, AWS, private cloud and self-hosted Linux. R510 remains a development target only. Do not modify unrelated services or activate paid infrastructure.

Object storage stays behind S3-compatible interfaces (R2/S3/MinIO) with tenant-scoped keys, private ACLs, short signed URLs, checksums, lifecycle controls and encryption. AI, speech, TTS, research, realtime and communications remain provider interfaces with per-task selection and provenance.

## Identity, licenses and administration

The production identity boundary supports OIDC and, when contracted, SAML/SCIM; the provider is not assumed. Sessions are short-lived/revocable; refresh credentials are stored securely. Licensing is server-authoritative as defined in `LICENSING-ARCHITECTURE.md`; payment events cannot grant access without verified webhook or authorized audited action. Owner administration requires strong auth/MFA, least privilege and audit. Development bypass is excluded from release configuration and cannot be enabled by client state.

## Observability and recovery

Adopt structured redacted logs, correlation/request/job IDs, health/readiness, OpenTelemetry-compatible traces/metrics, queue/provider/database/storage usage, backup and restore exercises, migration rollback, retention/deletion audit and incident response. Never log credentials, audio or private conversation bodies by default. Production availability and recovery objectives must be contract-defined and tested before claims.

See `INFRASTRUCTURE-ROADMAP.md` for staged migration gates and avoid implementing later phases prematurely.
