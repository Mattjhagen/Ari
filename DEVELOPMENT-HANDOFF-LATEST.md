# Ari v0.3.1 — Development Handoff and Release Checkpoint

**Prepared:** 2026-11-28  
**Report status:** sanitized preview handoff; no release published.  
**Comparison baseline:** prior `DEVELOPMENT-HANDOFF.md` plus the current Ari master product directive.

## Executive summary

Ari v0.3.1 / Android build 9 is compiled and archived. The development release label is Ari; package `com.mmg.field.dev` and signing certificate continuity match v0.3.0. TypeScript, mobile Jest, backend Node tests, Android JS export and local Gradle release compilation pass.

Since the previous handoff, no additional application feature implementation was made. This reporting task verified the existing v0.3.1 artifact, re-ran source tests, added the permanent release policy to `AGENTS.md` and `GOAL.md`, created `RELEASE-WORKFLOW.md`, and prepared this sanitized report plus its version-specific archive/checksum.

The v0.3.1 **source/build milestone is ready for supervised device review; its cloud acceptance gate is not met**. Gemini has not produced a successful generation response; the backend is not configured or deployed; and no live provider pipeline has been verified end to end. The APK was built from an uncommitted working tree, so exact APK-to-commit correspondence is not claimed. No GitHub commit, tag or release was created. Phase 1.5 remains at physical Pixel acceptance; v0.4 and later phases remain roadmap-only.

## Development progress and feature status

### Implemented and source-tested

- Independent React Native / Expo SDK 54 / TypeScript app with Today, Activity, Coaching and Settings.
- Original OLED-black, gold and purple particle sphere; Today-only ambient particle field; shared motion subscription; reduced-motion handling; persisted appearance settings and accessible controls.
- Expo Audio capture UI with microphone permission, amplitude metering, synthetic-role-play confirmation, duration display, start/stop and interruption metadata.
- SQLite recording metadata, account-bound AES-GCM finalized audio queue, checksums, retry scheduling and account-scoped voice preferences.
- Authenticated backend API source, HMAC bearer-token verification, account isolation, provider-independent adapters and persistent JSON processing-job files.
- R2 adapter verifies uploaded object content before acknowledgment. Gemini adapter validates transcript segments and structured evidence. ElevenLabs adapter generates speech after successful analysis. Activity and Coaching code render stored results, statuses, playback controls and retry states.
- Server-controlled curated voice catalog and voice/speed propagation to processing jobs. Sia remains the intended production default; River is the development fallback.
- v0.3.1 fail-closed synthetic-processing gates, request/recording bounds, token expiration and revocation-list foundation, account request limits, model exclusion for known unavailable Gemini IDs, and a loopback-only backend service template/runbook.
- Local release packaging at v0.3.1 / build 9.

### Partial or not live/device-verified

- The native recording source is temporarily plaintext while Expo Audio is actively capturing. At finalization, Ari attempts AES-GCM encryption, reads the ciphertext back, verifies decryption and removes the plaintext source. If encryption fails, the app blocks upload, attempts plaintext deletion, preserves session metadata and alerts the user. If deletion cannot be confirmed, the UI warns that a temporary file may remain.
- On startup, recovery can adopt an encrypted file or re-encrypt a recorded source and preserve interrupted session details. If source audio is absent or unrecoverable, metadata remains with an explicit error; audio recovery is not guaranteed after OS termination.
- Temporary cleanup removes Ari-derived upload/playback cache files and Ari incomplete encryption `.part` files. It deliberately does not sweep arbitrary user files. Secure erasure on flash storage is not guaranteed.
- Recording is finalized when the app leaves the foreground. Screen-off/background capture is not implemented. Ordinary stop remains immediate; there is no hold-to-stop or persistent recording notification.
- The mobile queue, R2 acknowledgment, remote statuses, signed playback, deletion and retention paths have automated/mock coverage but no current v0.3.1 physical device run.
- Voice selector and preview cache are implemented; current server availability and device playback have not received v0.3.1 acceptance. A selected voice is used only if the backend allowlists it; unavailable choices fall back to the configured development voice.

### Placeholders or absent features

- Local demo workspace sign-in is not MMG employee authentication. There is no MMG SSO, account provisioning, token refresh flow or user-facing token revocation UI.
- R2, Gemini, ElevenLabs and LiveKit adapters have mocked automated tests. Their presence is not proof of live integration.
- No central microphone arbiter, private conversational AI session, live PTT media client, team messaging, push notifications, durable personal memory, live Intel feed, CRM writes or enterprise connectors are implemented.
- The four existing tabs remain unchanged. No dual-orb PTT navigation or premium multi-stage onboarding has been built.

## Security and integration hardening

| Control | Current status and limitation |
| --- | --- |
| Fail-closed processing | Synthetic upload requires server enablement, an allowlisted development account and a token with the synthetic scope. Schedule, recovery, retry and provider stages recheck server authorization. Startup rejects live processing. A client synthetic header alone does not authorize work. |
| Recording authorization | All API routes require a scoped HMAC token. Account scope is derived from the signed token subject. Local demo sign-in alone does not grant cloud access. No production identity integration exists. |
| Encryption failure | Finalized local audio is AES-GCM encrypted with account/recording AAD and read-back verification. On failure, upload is blocked, plaintext deletion is attempted and metadata/error status is retained. Active capture remains temporarily plaintext until finalization. |
| Crash recovery and cleanup | Session metadata is written before recording starts; startup attempts to recover an encrypted recording or encrypt a finalized source. Ari-owned temporary caches and incomplete `.part` files are cleaned. Force-stop and abrupt process termination recovery has not been physically accepted. |
| Duration and storage | Default recording cap: 10 minutes. Local audio queue cap: 512 MiB with 32 MiB reserve. Server upload body cap: 15 MiB. R2 demo bucket cap: 8 GB. Default retention: 30 days. Storage quota concurrency and external lifecycle deletion are not independently verified. |
| Account isolation | Verified token account scope is used for job listing/access and account-prefixed R2 keys; local encryption binds account identity. Automated tests cover cross-account access and duplicate IDs. No deployed multi-account penetration test has occurred. |
| Token lifecycle | Eight-hour default expiry, issue-time/audience/scope checks, random token ID and configured token-ID revocation. Revocation configuration takes effect after service reload/restart. No refresh or self-service revocation endpoint. |
| Rate limiting | Default 120 requests/minute and 12 uploads/hour per account in process memory. Limits reset on service restart and are not shared across multiple instances. |
| Voice propagation | Server uses the persisted selected voice and speaking speed only when the voice is enabled by its registry; otherwise it uses the development fallback. Automated worker test covers preference/speed propagation. Live selected-voice debrief is not verified. |
| Credential handling | Provider credentials are loaded by backend code and are not included in Expo public configuration. APK/source scans below found no matching credential patterns. The backend signing secret and approved synthetic account are not configured for a running Ari service. |

### Outstanding security concerns

- No deployed service security review or penetration test; no full multi-tenant production auth.
- Rate limits and revocation are single-process/config-based. Job persistence is atomic JSON, not a multi-host transactional queue; job records are not application-layer encrypted.
- Deletion may race an active worker; this needs explicit serialized cancellation and recovery testing before broader use.
- Active recorder plaintext and transient decrypted upload/playback cache remain exposure windows; secure deletion on device flash cannot be guaranteed.
- R2 quota serialization is process-local. Backup/restore and retention enforcement are not live-verified.
- No live customer recording or customer processing is enabled or authorized.

## Architecture changes

- Mobile queue uses account-specific AES-GCM keys in SecureStore and SQLite session state; Expo Audio remains the native capture boundary.
- Backend adds authenticated HTTP routes, server-side synthetic/live policy checks, a persistent JSON job directory, background scheduling/recovery, R2 read-back verification, Gemini schema/evidence validation, and ElevenLabs synthesis.
- Backend is a dedicated private-service design with loopback-only access; it is **not running or deployed**. Required service secret, approved synthetic account, and isolated persistence setup remain unconfigured. No externally reachable endpoint was created.
- Remote content, provider outputs and tokens remain separate from local demo authentication. Provider credentials are backend-only.

### Dependencies and migrations

- Since the previous handoff, no package dependency was added.
- Relative to last verified Git source checkpoint `c2653d4`, `@noble/ciphers` 1.3.0 was added for AES-GCM. Existing AWS S3 SDK/presigner, Expo Audio, LiveKit server SDK and Expo SDK 54 packages remain as listed in the lockfile. The package and lock root versions are now 0.3.1.
- SQLite schema remains version 2, with recording checksum/job/retry/voice/segment/audio-scope columns. No new migration was added since the previous handoff. Backend JSON jobs have no migration framework.

## Live cloud provider results

These are recorded synthetic tests from prior provider smoke sessions, not new provider calls during this handoff. Current integration tests use mocks. No paid upgrade was made.

| Provider | Live result | What remains unverified |
| --- | --- | --- |
| **Cloudflare R2** | Earlier isolated test verified bucket access, a 42-byte synthetic fixture upload/download, SHA-256, temporary signed read, retrieval checksum and deletion. No persistent fixture remained. | No real recording was uploaded through the current mobile/backend path. No live end-to-end job. Current adapter's upload read-back tests are mocked. |
| **Google Gemini** | Authentication/model discovery returned 49 `generateContent` candidates. The configured `gemini-2.5-flash` returned HTTP 404 `NOT_FOUND`; provider said it is no longer available to new users and suggested `gemini-3.8-flash`. Minimal generation attempts with `gemini-3.8-flash`, `gemini-3.7-flash` and `gemini-3.6-flash` timed out before a response. | No model is verified callable. No live audio transcription, structured coaching, evidence-grounded feedback or live model fallback succeeded. Adapter tests mock bounded 503 retries and fallback. No transcript/coaching is fabricated when unavailable. |
| **ElevenLabs** | Voice-list authentication succeeded. River synthetic speech returned HTTP 200 in an earlier isolated test. Sia synthesis returned HTTP 402 under the tested account; no subscription change was attempted. | No River speech was generated from a real Gemini result in a complete job; no device streaming/playback verification. Sia remains intended production default, River development fallback. |
| **LiveKit** | Earlier health request returned HTTP 200. A short-lived scoped token was generated with publishing disabled by default. | No client room join, microphone publish, receiving, floor control, PTT, Bluetooth or reconnection was tested. |

**Verified together end to end:** no stages. Provider smoke checks were isolated and synthetic; all orchestration tests use mock providers.

## Product roadmap comparison

| Product requirement | Status against master directive |
| --- | --- |
| Background/screen-off recording | Not implemented; app currently finalizes on background. No Android foreground microphone service or iOS background-audio verification. |
| Accidental-stop protection | Not implemented; stop is immediate and no persistent stop notification exists. |
| Dual-orb recording/PTT | Not implemented. Current four tabs remain. |
| Premium onboarding | Partial existing setup/agent naming and voice selection. No resumable cinematic multistage onboarding. |
| Black buttons, white text, thin gold borders | Not yet normalized as the v0.4 design system; current recording CTA includes a filled gold style. |
| Individual permission education | Existing permission/tutorial copy is not the requested dedicated per-permission education flow before each native prompt. |
| Persistent personal memory | Not implemented. |
| Private AI conversations | Not implemented; only the recording-oriented experience exists. |
| Intelligent notifications | Not implemented. |
| Ari Intel | No live personalized editorial/news feed or source retrieval. |
| Team communications | No messaging or genuine PTT client; LiveKit token adapter only. |
| MMG SSO | Deferred appropriately; provider-independent local demo auth only. MMG identity architecture is unknown. |

The complete phased direction remains in `ROADMAP.md` and `GOAL.md`. Later features must remain gated until v0.3.1 and Phase 1.5 acceptance.

## Testing and device acceptance

- `npm run typecheck`: passed.
- `npm test -- --runInBand`: **8 suites, 16 tests passed**.
- `npm run test:backend`: **11 tests passed**. Coverage includes account isolation, idempotent upload, checksum rejection, fail-closed synthetic control, token revocation/rate limits, voice availability, mocked Gemini 503 fallback, stale model exclusion, evidence validation and job recovery/no fabricated output.
- Android JS export: passed; Hermes export produced 4,634,567 bytes. The APK contains `assets/index.android.bundle` (3,032,140 uncompressed bytes); bundle presence was verified. Bundle source equivalence to a clean committed tree was not verified.
- Provider smoke tests: historical live tests described above. Current Jest/Node provider integration coverage is mocked; there is no live integration-test pass.
- Security tests: backend authorization/idempotency/isolation/retry tests passed. No deployed service test or full penetration test.
- Android compilation: local release Gradle build passed; no APK was installed during this handoff.
- Physical acceptance: the user previously reported v0.2.0 installed on a physical device, native microphone recording worked and no crashes were observed. v0.3.1 remains uninstalled and untested; prior acceptance does not transfer across versions. Human tilt/performance acceptance remains open.

## APK and archive verification

- APK: `artifacts/releases/ari-v0.3.1.apk` (same SHA-256 as current local release output).
- Android label `Ari`; version `0.3.1`; versionCode `9`; package `com.mmg.field.dev`.
- Size: **96,340,420 bytes**.
- SHA-256: `12e04c25f2857b00e87b6e10cebdaf247250682250ebc1d69740495410269e23`.
- `apksigner` verified signature continuity with the archived v0.3.0 APK. No signing private material is included in this report.
- Earlier archives remain present: v0.2.0 and v0.3.0. The v0.3.1 APK was not overwritten during this reporting task.
- Exact APK-to-source commit correspondence is **not established**: the APK was compiled from a dirty workspace, source files remain uncommitted, and generated Android files are ignored by Git. Do not publish it as a commit-linked GitHub release until source is committed and the APK is rebuilt from that clean commit.

### Sanitized secret/history review

- Final secret-pattern scan covered **77 unique text/report paths**: 73 working-tree source/document files plus four archived handoff copies (three preserved earlier snapshots and this final copy), excluding generated Android files, dependencies and APK binaries. Common Google/AWS/GitHub/Slack/private-key/JWT patterns and non-empty credential assignments yielded **0 candidate findings**.
- APK embedded JS bundle scan (3,032,140 uncompressed bytes): **0** tested key/token/private-key patterns.
- Reachable Git history: **10 commits, 0** matching credential patterns.
- No protected backend environment file was scanned or printed. No dedicated `gitleaks`/`trufflehog` executable was available. The managed Codex Security scan remained incomplete at threat-model initialization over a 71,604-file inventory. These results are targeted pattern scans, not proof of absence of every secret format.
- Manual content review found only synthetic/test descriptions and no customer data. This report contains no credential values, access tokens, signing private material, hostnames, private addresses, internal service paths or proxy/tunnel configuration. Its final versioned copy is `artifacts/releases/ari-v0.3.1-preview.1-DEVELOPMENT-HANDOFF-final.md`. Earlier report snapshots are preserved at `ari-v0.3.1-DEVELOPMENT-HANDOFF.md`, `ari-v0.3.1-preview.1-DEVELOPMENT-HANDOFF.md` and `ari-v0.3.1-preview.1-DEVELOPMENT-HANDOFF-r1.md`; none is the release-note source.

## GitHub checkpoint and release proposal

- Repository: `Mattjhagen/Ari`; branch `main`.
- Local HEAD: `c2653d43db49cfc7f90e42b0a8c9c3498f898f5f` (`c2653d4`). Remote `origin/main` was read and matched this commit at report time. No v0.3.1 tag exists locally or remotely.
- Numerous v0.3.1 changes remain uncommitted/untracked. No push, source commit, tag or release was performed because `.git` is read-only here.
- The exact current changed-file list is in the report appendix below. Proposed stage set: source/configuration, automated tests, app documentation, `RELEASE-WORKFLOW.md`, sanitized latest handoff, versioned sanitized handoff and checksum. Do not stage APK binaries, generated `android/` files, local provider environments, credentials, build output, `node_modules`, private reference media or the unsanitized operator runbook as a public release asset. Keep `BACKEND-OPERATIONS.md` restricted to the private operator repository context.
- Proposed commit message: `security: harden Ari v0.3.1 synthetic processing`.
- Proposed tag: `v0.3.1-preview.1` (no collision found). Development releases must be GitHub prereleases.
- Proposed release notes: use the complete sanitized contents of this report, including actual tests, provider outcomes, physical acceptance status and blockers. No release was published; do not publish the current APK as source-linked until it is rebuilt from a verified clean commit.

### Exact operator checkpoint commands

After reviewing the changed-file list and allowing Git writes from a trusted checkout, stage only reviewed source/docs and sanitized report assets (not APK, generated native files or secrets):

```sh
cd "$(git rev-parse --show-toplevel)"
git status --short
git add .gitignore ACCEPTANCE.md AGENTS.md ARCHITECTURE.md GOAL.md INTELLIGENCE-ARCHITECTURE.md PROGRESS.md ROADMAP.md RELEASE-WORKFLOW.md app.json app/index.tsx package.json package-lock.json backend/.env.example backend/config.mjs backend/intelligence/gemini.mjs backend/processing/jobs.mjs backend/providers.mjs backend/storage/r2.mjs backend/voice-registry.mjs backend/auth.mjs backend/mint-token.mjs backend/processing/authorization.mjs backend/server.mjs backend/deploy/ari.service.example backend/tests/cloud-pipeline.test.mjs src/components/NativeRecordingControl.tsx src/components/VoicePreferencesPanel.tsx src/components/BackendConnectionPanel.tsx src/onboarding/AgentSetup.tsx src/persistence/database.ts src/security/audioEncryption.ts src/services/ariApi.ts src/services/secureAudioQueue.ts src/services/uploadQueue.ts tests/audio-encryption.test.ts BACKEND-OPERATIONS.md DEVELOPMENT-HANDOFF.md DEVELOPMENT-HANDOFF-LATEST.md artifacts/releases/ari-v0.3.1-preview.1-DEVELOPMENT-HANDOFF-final.md artifacts/releases/ari-v0.3.1.apk.sha256
git diff --cached --check
npm run typecheck
npm test -- --runInBand
npm run test:backend
git commit -m "security: harden Ari v0.3.1 synthetic processing"
git push origin main
git rev-parse HEAD
git ls-remote origin refs/heads/main
```

Then build again from the resulting clean commit, verify package/signer/checksum, refresh the versioned artifact only if the version is new (never overwrite), and create the prerelease using the complete report as notes. The current APK checksum must not be described as corresponding to a new commit.

### Changed files at report time

Modified tracked files: `.gitignore`, `ACCEPTANCE.md`, `AGENTS.md`, `ARCHITECTURE.md`, `GOAL.md`, `INTELLIGENCE-ARCHITECTURE.md`, `PROGRESS.md`, `ROADMAP.md`, `app.json`, `app/index.tsx`, `backend/.env.example`, `backend/config.mjs`, `backend/intelligence/gemini.mjs`, `backend/processing/jobs.mjs`, `backend/providers.mjs`, `backend/storage/r2.mjs`, `backend/voice-registry.mjs`, `package-lock.json`, `package.json`, `src/components/NativeRecordingControl.tsx`, `src/components/VoicePreferencesPanel.tsx`, `src/onboarding/AgentSetup.tsx`, and `src/persistence/database.ts`.

New/untracked project files: `BACKEND-OPERATIONS.md`, `DEVELOPMENT-HANDOFF.md` (previous report, preserved), `DEVELOPMENT-HANDOFF-LATEST.md`, `RELEASE-WORKFLOW.md`, `backend/auth.mjs`, `backend/deploy/ari.service.example`, `backend/mint-token.mjs`, `backend/processing/authorization.mjs`, `backend/server.mjs`, `backend/tests/cloud-pipeline.test.mjs`, `src/components/BackendConnectionPanel.tsx`, `src/security/audioEncryption.ts`, `src/services/ariApi.ts`, `src/services/secureAudioQueue.ts`, `src/services/uploadQueue.ts`, `tests/audio-encryption.test.ts`, and the versioned handoff/checksum under `artifacts/releases/`.

Local generated Android files `android/app/build.gradle` and `android/app/src/main/res/values/strings.xml` are ignored by Git; they carry local version/label values and must not be silently omitted from a future clean build. `android/` is generated by Expo prebuild from tracked app configuration. Keep all signing key material, backend env files, generated build output, dependency caches and APK binaries out of the source commit.

## Recommended next priorities

1. Enable only controlled synthetic testing after operator review of backend authorization and private service setup; keep live processing disabled.
2. Verify a currently callable Gemini model with a minimal synthetic request, then real synthetic audio transcription and transcript-grounded structured coaching. Do not substitute mocks for provider success.
3. Rebuild v0.3.1 from a verified clean source commit, then perform supervised physical-device upload, retry, playback, interruption and deletion acceptance.
4. Resolve plaintext capture lifecycle and delete-vs-worker race; strengthen durable token revocation/rate limits and job queue behavior before widening account access.
5. Keep v0.4 premium UX and all later master-roadmap phases parked until security, cloud and Phase 1.5 physical acceptance gates pass.

No further feature phase was started for this report. Await the next instruction.
