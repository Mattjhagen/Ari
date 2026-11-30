# Ari Deployment Guide

## Current development only

The R510 backend is a private development instance. Its current service and protected configuration must remain untouched during application work. Do not expose it publicly, restart it, or change active provider settings without coordination. Do not copy host secrets into project files, containers or APKs.

## Target deployment profiles

- **Local:** Docker Compose with API, independent workers, PostgreSQL, optional Redis-compatible queue and MinIO-compatible object storage. Resource limits and volumes are explicit.
- **Render:** container API/worker processes, managed PostgreSQL, approved external queue and S3-compatible storage.
- **AWS:** container runtime, load balancer, RDS PostgreSQL, optional ElastiCache, S3, secret manager and metrics/logging.
- **Private/on-prem:** OCI containers, customer-managed database/storage/identity/providers and restricted networking.

These are design profiles only; no cloud infrastructure is provisioned by v0.7.0. Deployment activation requires approved secrets, migration/backup plan, security scan, recovery test, monitoring, rollback, privacy/compliance review and operator approval. Linux R510 cannot produce Xcode builds; iOS release signing/builds remain an authorized Mac/Xcode workflow.
