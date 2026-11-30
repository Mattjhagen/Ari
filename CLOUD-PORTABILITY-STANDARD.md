# Ari Cloud Portability Standard

## Portability boundary

R510 is the current development host, not a product dependency. Production/runtime configuration comes from environment or secret-manager adapters; no mobile bundle or image contains credentials. Avoid hardcoded developer home directories, Tailscale names, LAN IPs, model paths and single-host assumptions. Local examples may use isolated development defaults, clearly labeled as such.

Use a modular monolith first, with API and independent worker entry points. Keep object storage, queue, database, identity and AI behind provider-neutral interfaces. S3-compatible object storage should work with R2/S3/MinIO. PostgreSQL is the target relational authority; durable job semantics must be portable. API processes must not depend on in-memory state before horizontal scaling.

## Current limitations

Current backend uses filesystem JSON/job files, process-local request limits and locks, an in-process scheduler, and single-process recovery. R2 is the current adapter. Ollama and Whisper are host-local adapters. The current runtime environment loads protected host configuration and its API is loopback-bound behind private development access. There is no reproducible Docker profile, PostgreSQL migration, shared durable queue, distributed rate limiter/lock, or tested multi-instance deployment in v0.7.0.

## Container/release requirements

Future images use pinned, reviewed base image digests, lockfile-based clean installs, non-root users, minimal build/runtime stages, health/readiness, SIGTERM graceful shutdown, explicit resource limits, external persistent volumes only where required, and no secret build args. Scan images/dependencies and emit an SBOM before a production deployment. Never deploy or add paid infrastructure without approval.
