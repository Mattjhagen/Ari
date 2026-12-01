# Ari Shared Backend API Contract

**Status:** Current development contract, verified against `backend/server.mjs` and the Android API client on 2026-11-30. This is not a production readiness statement.

Both mobile platforms use the same HTTPS API, bearer-session model, recording formats, status schema and authorization rules. Platform-native recording implementations must produce a finalized local file and call these shared routes; audio is not streamed to an AI provider.

## Base URL and authentication

- Configure one HTTPS backend base URL per app installation. The backend itself binds to loopback; only the already-approved HTTPS edge/tunnel should expose it.
- Send `Authorization: Bearer <Ari API access token>` on `/v1/*` routes. Never put provider or R2 credentials in the app.
- `GET /v1/session` restores/checks the current session and returns `{ "accountId": "..." }` in development auth mode. An Entra-enabled deployment uses the validated tenant/object identity and entitlement resolver; native MSAL is not yet an accepted beta login path.
- Recording authorization derives from the validated server identity and scopes. A client-supplied account or synthetic header does not grant access.
- `401` means missing/invalid/expired session; `403` means scope, account allowlist, processing gate or consent/data-scope policy denied the operation; `404` intentionally hides another account's recording; `409` denotes state or idempotency conflict; `429` includes `Retry-After`; `503` is unavailable/retryable service state.

## Recording lifecycle

### Upload and registration

`POST /v1/recordings` accepts the finalized audio bytes as the request body (`audio/mp4`, `audio/m4a`, `audio/aac`, or `audio/wav`). Required headers:

| Header | Meaning |
| --- | --- |
| `Content-Type` | Supported audio MIME type |
| `X-Recording-Id` | Client-generated stable idempotency identity, `[A-Za-z0-9_-]`, 1–128 chars |
| `X-Content-Sha256` | Lowercase hex SHA-256 of the exact body |
| `X-Recording-Metadata` | URL-encoded JSON `{ "createdAt": ISO-8601, "durationMs": integer }` |
| `X-Ari-Audio-Scope` | Currently `synthetic` only for backend AI processing |

The bearer session must also carry the synthetic processing scope, the account must be on the server-side synthetic allowlist, and synthetic processing must be enabled. Those server gates remain mandatory. Field-consented audio is currently local-only; changing the client header cannot authorize upload.

The backend verifies body checksum and bounds, writes to private server-configured R2 using an account-isolated object prefix, verifies stored bytes/checksum, persists a job, then schedules it. Mobile must retain its encrypted local original until the backend reports completed processing and matching checksum. A repeated same ID/checksum returns the existing job; a conflicting ID/content is rejected.

Success is `202` for newly queued work or `200` for idempotent replay. The response is a `RemoteRecording` object (below). Upload/storage failures are retryable and do not erase the local source.

### History, status, coaching and evidence audio

| Method and path | Contract |
| --- | --- |
| `GET /v1/recordings` | `{ "recordings": RemoteRecording[] }`, scoped to authenticated account |
| `GET /v1/recordings/{id}` | Current status and persisted outputs; another account receives 404 |
| `GET /v1/recordings/{id}/original` | Short-lived signed private-object URL and checksum, when original is available |
| `GET /v1/recordings/{id}/debrief` | Short-lived signed URL/checksum for spoken debrief when available |
| `POST /v1/recordings/{id}/retry` | Queues only a retryable processing stage; upload retry remains a mobile-local queue operation |
| `DELETE /v1/recordings/{id}` | Deletes account-owned job and requests deletion of associated private objects; incomplete cloud deletion returns 503 for retry |

`RemoteRecording` currently contains `id`, `state`, `createdAt`, optional `updatedAt`, `durationMs`, `upload: {state, checksum?, bytes?}`, `attempts`, optional `transcript`, `transcriptSegments: [{startMs,endMs,speaker,text}]`, `coaching`, `title`, `outcome`, `trainingRelevance`, `categories`, `language`, transcription/analysis provenance, `speechState`, optional debrief `{url,checksum,bytes}`, safe error text and optional `nextRetryAt`.

The current job states include upload states `pending`, `uploading`, `verified`, `upload_retryable`; processing states including `queued`, `transcribing`, `analyzing`, `retry_wait`, `retryable_error`, `speech_retryable`, and `complete`. Clients must treat unknown states as nonterminal and must not infer success from an HTTP upload receipt alone. Transcription segments are timestamped and validated against duration and transcript text before persistence. Coaching evidence is validated server-side against returned transcript material. A retry can return `409` with code `provider_outcome_requires_reconciliation` when a prior billable request has an uncertain/settled ledger reservation but its result was not durably recorded; clients must not automatically retry that state because it could duplicate charges.

## Processing and retry semantics

- Jobs persist to the configured private job directory; each provider stage is persisted before advancing. Worker recovery reschedules unfinished durable jobs at backend start.
- Job execution is serialized in-process by recording ID. Current job files and locks are development single-process infrastructure; do not run multiple API/worker processes against the same directory without a cross-process transactional lock/queue migration.
- Duplicate upload IDs/checksums are idempotent. Stage retries should reuse persisted completed upstream stages; a retry must not cause a second successful transcription where transcript is already persisted.
- Provider gates, account scope and synthetic/live processing authorization are rechecked server-side. Provider credentials remain in protected backend environment only.
- No end-to-end live cloud result has been accepted. The recently added integrated API/worker test uses mocked transcription, analysis and storage and must be presented as such.

## Capabilities and diagnostics

- `GET /healthz` is unauthenticated minimal liveness only: `{ "status": "ok" }`; it discloses no configuration. The currently running tmux process returned 401 on this route, indicating it has not loaded the current route implementation. A coordinated backend restart is required to verify the new liveness route.
- `GET /v1/intelligence/capabilities` requires `intelligence:read` and returns provider capability/configuration states, not secret values. It is not a cost ledger or R2 health endpoint.
- No general field diagnostics, cost snapshot, upload queue listing, or R2 probe endpoint exists in this contract. Do not invent client-side health claims from missing endpoints.

## Intel and personalization

- `GET /v1/intel/feed?category=for-you&limit=30` (limit 1–40): per-account feed, preferences, saved IDs, feedback, deterministic ranking metadata and source data.
- `POST /v1/intel/refresh`: refreshes configured, approved feed sources; this is a backend ingestion operation, not a mobile scraping endpoint.
- `GET /v1/intel/sources`: configured source registry/status.
- `GET` and `PUT /v1/intel/preferences`: per-account preferences.
- `GET /v1/intel/articles/{64-hex-id}`: cached article detail scoped to account.
- `POST /v1/intel/actions`: save/feedback/follow-topic action, scoped to session account.

The current feed can rank cached articles deterministically. Conversation-derived signal synchronization from recording analysis is not an accepted platform contract yet. Do not send transcript or customer identifiers to article discovery services.

## Session and private-conversation endpoints

- `GET /v1/conversations`, `POST /v1/conversations`, `GET/PATCH/DELETE /v1/conversations/{id}`, `POST /messages`, `/retry`, `/cancel` are private-assistant routes and remain separate from field recordings/coaching. They require private conversation scopes and have their own persisted state.
- Voice inventory and provider capabilities are informational. Provider failure must remain an honest unavailable/retryable state.

## iOS/Android implementation requirements

1. Keep API base URL and session tokens in platform secure storage; never in source constants or logs.
2. Use the same stable recording ID across upload retries. Compute SHA-256 over finalized bytes before upload.
3. Persist local audio and pending queue state before network activity. Retry with bounded backoff; honor `Retry-After` for 429.
4. Keep an encrypted local original until remote status is complete and its upload checksum matches. Local deletion is user-controlled or governed by the documented retention policy.
5. Poll status conservatively while foregrounded; persist last known state for offline display. Both apps must render state strings defensively.
6. Use only short-lived original/debrief signed URLs returned by the backend. Never expose the R2 endpoint or permanent credentials to clients.
7. Do not use real customer audio until live-processing scope, consent, provider authorization, persistent budget controls and retention policy are explicitly approved.

## Required configuration and deployment caveats

- The current protected R510 environment has the Groq key configured and the selected model identifiers present; account model discovery returned both selected identifiers. No generation/transcription request has been made. Cloud-call, allowlist, smoke and live-processing gates remain disabled, and ledger dollar ceilings are missing.
- R2 settings are present in protected config, but no live write/read integrity test was performed in this checkpoint. R2 credentials are never client configuration.
- Backend is still the existing `ari-backend` tmux owner. Do not migrate to systemd or restart it without a quiet-window approval and active-job check. The route-code `/healthz` result differs from running server behavior until that deployment is coordinated.
- No database schema migration is required for this contract doc or mocked acceptance test. Durable job format is JSON; usage reservations use the existing SQLite ledger foundation. Any move to multi-process or multi-host execution requires a reviewed persistence/locking migration.

## Ari Connect (PTT)

Authenticated routes under `/v1/connect/*`. Server memberships (`ARI_CONNECT_MEMBERSHIPS_JSON`) authorize destinations; the client cannot grant channel access. LiveKit credentials stay server-side. `ARI_LIVEKIT_ENABLED=true` plus URL/key/secret are required before `transport` reports `livekit`.

| Method and path | Scope | Contract |
| --- | --- | --- |
| `GET /v1/connect/destinations` | `connect:read` | `{ destinations: [{ id, label, kind }], transport: "livekit" \| "unavailable" }` |
| `POST /v1/connect/token` | `connect:read` | Body `{ destinationId, clientId }`. Returns `{ url, token, identity, expiresInSeconds }` — 15-minute receive-only room token, `canPublish: false`. |
| `GET /v1/connect/floor/{destinationId}` | `connect:read` | `{ state: "available" \| "busy", retryAfterMs?, ownedByAccount? }` |
| `POST /v1/connect/floor/{destinationId}/request` | `connect:transmit` | Body `{ clientId }`. `{ granted: true, state: "granted", leaseId, expiresAt, leaseMs }` or `{ granted: false, state: "busy", retryAfterMs }`. Grant elevates LiveKit microphone publish for that participant only. |
| `POST /v1/connect/floor/{destinationId}/heartbeat` | `connect:transmit` | Body `{ clientId, leaseId }`. `{ renewed: true, expiresAt, leaseMs }` or `{ renewed: false, state: "not_owner" }`. |
| `POST /v1/connect/floor/{destinationId}/release` | `connect:read` | Body `{ leaseId }`. Revokes microphone publish, then clears the lease. |

Floor leases default to 10 seconds and are file-locked under the job directory. This is single-process development arbitration. Clients must mute locally on release, backgrounding, reconnect, and disconnect. Do not report transmitting until microphone publication is confirmed. Connect audio is never recorded, transcribed, or coached.

## Current cross-platform acceptance boundary

This document defines the shared wire contract; it does not establish that both clients implement it. Android currently has the encrypted upload queue and client methods described above. The separate iOS branch was not inspected or modified in this R510 session. The Mac/iOS session must independently verify the exact route/schema compatibility and physical recording behavior against this contract. No iOS physical acceptance is claimed.

## Field capture and separate cloud grants — v1

This section supersedes the earlier synthetic-only statements for the field-capture API shape. It does **not** turn on any field capability. All field gates and account lists default off. Existing synthetic behavior is unchanged.

### Server permissions

`GET /v1/session` returns `accountId` and `recordingAuthorization: { fieldCapture, fieldUpload, fieldProcessing, retentionDays }`. These booleans are true only when both the signed bearer scope and server-side feature/account allowlists agree. Owner-controlled configuration keys are `ARI_FIELD_CAPTURE_ENABLED` + `ARI_FIELD_CAPTURE_ACCOUNT_IDS`, `ARI_FIELD_UPLOAD_ENABLED` + `ARI_FIELD_UPLOAD_ACCOUNT_IDS`, `ARI_FIELD_PROCESSING_ENABLED` + `ARI_FIELD_PROCESSING_ACCOUNT_IDS`, `ARI_LIVE_PROCESSING_ENABLED` + `ARI_LIVE_ACCOUNT_IDS`, provider allowlist/call gates, and the durable usage ledger. `mint-token` issues only the scopes enabled for that account: `recordings:field-capture`, `recordings:field-upload`, and `recordings:field-process`. `recordings:field-process` additionally requires the live-processing gate and account list.

### Capture, upload, and processing sequence

1. Both clients require `recordingAuthorization.fieldCapture === true` before starting field capture. Field audio is recorded only after explicit participant-consent confirmation, encrypted locally, and kept available offline. Consent is account-owned and stored with the interaction. Synthetic recordings remain separately classified.
2. Field audio stays local until the representative explicitly chooses **Upload to private storage** for that interaction. That separate action records `fieldUploadConsentAt`. If permission/network is absent, retain the encrypted local original and retry only after the user action.
3. Request `POST /v1/recordings/upload-grants` with exactly `{ recordingId, fieldSessionId, checksum, bytes, mimeType, durationMs, createdAt, consentVersion: "field-recording-consent-v1", consentAcknowledgedAt, uploadConsentVersion: "field-cloud-upload-consent-v1", uploadConsentAcknowledgedAt }`. The authenticated account must have the field-capture and upload scopes, matching server allowlists, and both explicit consent timestamps. Success is `201 { grant, expiresAt, retentionDays, processing: "not-authorized" }`. The opaque grant is short-lived (15 minutes) and bound to that account, field session, recording ID, checksum, byte count, MIME type, duration, and both consent records. Do not persist or log the grant.
4. Upload the exact bytes to `POST /v1/recordings` with `X-Ari-Audio-Scope: field-consented`, `X-Ari-Upload-Grant: <grant>`, `X-Recording-Id`, `X-Content-Sha256`, `Content-Type`, and URL-encoded JSON `X-Recording-Metadata` containing the same duration, creation time, field-session ID and consent values. Server verifies grant, account, checksum and R2 integrity. Duplicate same-ID/same-checksum upload is idempotent; cross-account or mismatched content is rejected. Stored field jobs are account-scoped, retained under `retentionDays`, return `stored_unprocessed`, and are **never queued for AI by upload**.
5. AI processing needs a second explicit, separately authorized action: `POST /v1/recordings/{recordingId}/process` with `{ consentVersion: "field-ai-processing-consent-v1", consentAcknowledgedAt }` and `recordings:field-process`. It is denied unless the field-processing feature and account allowlists, live-processing gate/list, provider authorization, and durable budget ledger all pass. A per-record grant is persisted before enqueueing; the worker rechecks it and the current server gates. Current customer processing remains disabled by default. No automatic provider fallback or recording-to-AI consent inheritance is allowed.

### Data lifecycle and cross-platform obligations

Both apps additively persist `field_upload_consent_at`; preserve existing recordings during migration. Store the local original encrypted under the account-scoped device key. Keep it until verified remote storage plus retention policy or explicit user deletion. `DELETE /v1/recordings/{id}` remains owner-scoped and removes remote audio/transcripts/coaching; deleting locally remains available independently. Do not send customer names, addresses or transcripts as grant metadata. Surface upload and processing states independently. iOS and Android must use these exact scopes, consent version strings, request fields, response shape, retry rules and endpoint paths. Current implementation does not authorize customer processing or change provider-spend gates.
