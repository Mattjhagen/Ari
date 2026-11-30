# Ari Infrastructure Roadmap

## Stage 0 — v0.7.0 development checkpoint

Preserve the R510 service, protected environment, account data and existing JSON/job records. Document runtime limitations; run source tests/build in an isolated directory. No migration, container deployment, external ingress or provider activation.

## Stage 1 — portable local compose (after checkpoint)

Add reproducible API and worker Dockerfiles, pinned base image review, non-root users, bounded resources and local Compose services. Introduce health/readiness and graceful shutdown. Keep filesystem data and service paths explicit. Run the existing development backend in parallel on a separate test profile; do not cut over existing users or data.

## Stage 2 — durable data and jobs

Create PostgreSQL schema/migrations and a tested, checksummed JSON export/import/reconciliation/rollback procedure. Introduce durable queue interface and outbox/leases/idempotency. Move rate limits, locks, sessions and scheduled job claims to shared stores. Prove two API instances and worker restart recovery using synthetic tenants.

## Stage 3 — enterprise tenancy/licensing

Implement organization membership, server-authoritative entitlements, trials, invitation redemption/seat transactions, session refresh and audits after synthetic multi-tenant threat testing. Payment integration remains separate and requires explicit commercial authorization.

## Stage 4 — deployment profiles

Validate local Compose first; then write provider-specific IaC and cost/security review for Render, AWS, private enterprise and self-hosted deployment. Provision no paid resources before approval. Each target requires backup/restore, secret rotation, observability, rollback and data-residency review.
