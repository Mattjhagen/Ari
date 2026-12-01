# Ari v0.8.0 Preview 4 — Development Handoff

## Authorized synthetic live-acceptance preflight — 2026-11-30

- Operator explicitly authorized synthetic-only Groq transcription/reasoning and private R2 test operations, with a hard cumulative spend ceiling of USD $1, and authorized a quiet-window backend deployment. No extra approval is needed for that bounded scope.
- **No live request or upload was made.** The protected environment file is mode `0600`; Groq credential and selected model settings are present. All five required `ARI_USAGE_*_USD_MICROS` limits are absent, `ARI_CLOUD_PROVIDER_CALLS_ENABLED` is unset, and `ARI_AUTHORIZED_CLOUD_PROVIDERS` is empty. The durable SQLite ledger file does not yet exist. The $1 ceilings therefore cannot currently be enforced at runtime; provider gates were left closed. The workspace sandbox permits writes only inside the repository and `/tmp`, so it cannot safely update `/home/matt/.config/ari/backend-dev.env` or administer systemd.
- Required protected configuration, after the owner updates the file using `sudoedit` (never put the Groq key in a command argument or conversation): set `ARI_USAGE_MAX_USD_MICROS=1000000`, `ARI_USAGE_ACCOUNT_DAILY_USD_MICROS=1000000`, `ARI_USAGE_ACCOUNT_MONTHLY_USD_MICROS=1000000`, `ARI_USAGE_ORG_DAILY_USD_MICROS=1000000`, `ARI_USAGE_ORG_MONTHLY_USD_MICROS=1000000`, `ARI_CLOUD_PROVIDER_CALLS_ENABLED=true`, and `ARI_AUTHORIZED_CLOUD_PROVIDERS=groq`. The configured Groq models/providers already match the selected models. Keep `ARI_LIVE_PROCESSING_ENABLED=false`; existing synthetic processing enablement and account allowlist are present. Leave smoke authorization off; the mobile job route does not require the smoke gate. These limits intersect with the global cumulative cap, so no Ari-ledger request can reserve more than $1 total. The actual provider account may include unrelated usage outside this ledger.
- Backend API reports **five old synthetic jobs in `retryable_error`, zero active**, each without a persisted transcript, coaching result, scheduled retry or pending provider reservation. A service restart will recover these five jobs; with gates enabled they may consume part of the same $1 Ari budget. Keep gates off until the R2 privacy check is complete and the owner confirms these synthetic jobs may be recovered as part of this bounded run, or have the operator hold them using the existing controlled job workflow. No job or recording was changed or deleted.
- Pixel 11 package versionCode 22 is installed. Read-only ADB shows no Ari app process, foreground recording service or scheduled Ari job. The package is non-debuggable, so its local database/upload queue and saved audio cannot be inspected through `run-as`; the operator's previously requested local playback verification remains outstanding. No app data was cleared.
- R2 endpoint/bucket and S3 credentials are present in protected config. Code writes no public ACL and exposes only short-lived signed reads, but that does not establish Cloudflare account-level public access. No Cloudflare dashboard/browser session or Cloudflare API token/account ID is available here; bucket public access (`r2.dev` and custom domains) remains unverified. No R2 request was made. **Do not upload until the owner confirms public access is disabled and object reads require the authenticated Ari path or a signed URL.**
- The port 8787 endpoint returned 401 for unauthenticated `/healthz`, proving the currently running server does not serve the workspace's new liveness route. No restart/deploy occurred: current backend job recovery would schedule the five retryable synthetic jobs, the private-bucket precondition is unresolved, and the Pixel's local audio playback is not confirmed. Only the authorized R510 development environment was observed; no other host management surface was connected.
- Previously completed safeguards remain: provider factory paths for Groq STT, reasoning/structured analysis and private chat use durable `budgetGuard`; duplicate/ambiguous calls fail closed; persistent rate-window reservations and bounded 429 scheduling are covered. Latest previously run checks: backend **80/80**, mobile **50/50**, TypeScript, syntax and `git diff --check` passed. No tests were rerun in this preflight. This remains mocked verification, not live acceptance.
- **Next owner actions (one consolidated set):** (1) unlock Pixel, finish and locally play the synthetic recording, and report whether any local uploads remain; (2) in Cloudflare Dashboard verify the configured R2 bucket has public `r2.dev` access disabled and no public custom domain; (3) add the seven protected values above and preserve mode `0600`; (4) confirm the five old retryable jobs may be recovered within the same $1 test budget. Then the deployment and synthetic end-to-end run can proceed without another spend-authorization request.
- Preview 4 remains immutable at `ae9caab77f62f9cc04f768706b9cb1de6c29df7b`; no release artifact, tag, branch, signer or APK was changed. Preview 5 candidate remains dirty-source and is not being rebuilt for this backend-only checkpoint. Current worktree remains dirty; no commit/publication occurred.

## Provider safeguards continuation — 2026-11-30

- Provider execution audit confirmed that configured Groq transcription, structured analysis, private chat and guarded TTS are routed through the persistent `budgetGuard` facade. Legacy direct smoke harnesses are hard-disabled. Missing ledger/context fails closed before provider network access.
- Improved safeguards: serialize calls per adapter to prevent cross-request usage reconciliation races; include analysis instruction overhead; reserve transcription monetary/audio quota using server maximum accepted recording duration; classify persistent rate exhaustion with bounded retry windows; prevent API retries for a provider result with an uncertain/settled ledger reservation.
- Verification is mocked: provider-factory HTTP fixtures exercised Groq Whisper, structured reasoning and chat through the actual wrappers; no live API request was made. Persistent free-tier Whisper audio quota and exact $1 startup configuration are tested. A 429 preserves the recording and persists retry time.
- Latest full checks: backend **80/80**, mobile **50/50** (17 suites), TypeScript passed, `git diff --check` passed.
- Protected env file is present with mode `0600`; Groq and R2 settings present (values not exposed). All five monetary cap variables remain absent; global cloud gate, provider allowlist, smoke gate and live processing remain disabled.
- R2 adapter writes without public ACL and returns short-lived signed reads, but account-level bucket public-access settings were not remotely verified. No R2 object operation was made.
- The requested explicit authorization for a single synthetic-only R2/Groq test under a $1 provider ceiling is pending. Running server still requires a controlled quiet-window deployment before workspace safeguards can serve requests. Pixel audio finalization and iOS physical acceptance remain open as documented below.
- Read-only Pixel status check now shows the screen unlocked and no active `AudioRecordingService`; this only confirms the service stopped. The resulting file's persistence, integrity, indexing and playback have not been inspected or verified.

## Latest stabilization continuation — dual-platform field beta (2026-11-30)

- Stable Preview 4 remains unchanged: `release/v0.8.0-preview.4` at `ae9caab77f62f9cc04f768706b9cb1de6c29df7b`. No commit, push, tag movement, release upload, APK rebuild, backend restart, systemd migration, R2 operation, live Groq generation/transcription request, or iOS branch change occurred in this continuation.
- The workspace remains dirty with pre-existing development changes plus a new shared contract and mocked pipeline test. Do not stage wholesale. Preview 4 and both existing Preview 5 candidate APKs are preserved. Candidate r1 remains versionCode 22, SHA-256 `ba01c6ff4358fc6198b6c22f0399aad53d0fec92ba1ecd510e0c090952cd8106`, built from dirty source and not a releasable acceptance artifact.
- Added [SHARED-BACKEND-API-CONTRACT.md](SHARED-BACKEND-API-CONTRACT.md), documenting current auth/session behavior, recording upload/status/history/retry/delete, private signed audio access, capabilities, Intel, status/errors, synthetic-only policy, recovery, mobile requirements, and deployment caveats. Contract is verified against the current route implementation and Android API client; the Mac iOS branch has not been inspected or tested against it.
- Added `backend/tests/pipeline-e2e.test.mjs`. It drives an authenticated synthetic audio fixture through API upload, checksum-verifying mocked private storage, processing worker, mocked Groq-labeled transcription/analyzer, durable job retrieval, idempotent duplicate upload, and account-isolation check. It is mocked acceptance, not real R2/Groq operation.
- Current backend suite: **75/75 passed**, including the integrated mocked pipeline test. No live provider or external storage requests were made. Previously reported mobile 50/50 and TypeScript pass apply to the prior checkpoint; rerunning them after the latest backend/test changes is pending.
- Protected Groq key presence and configured models were verified without revealing values; the selected reasoning and transcription model identifiers appeared in the authorized account model list. This is model discovery only. Provider authorization and live processing remain disabled; ledger monetary caps are not configured. No live inference, R2 write, provider spend, or cost estimate is claimed.
- Backend remains owned by the existing `ari-backend` tmux session on loopback port 8787. Current process returned 401 for `/healthz` although current route source implements minimal public liveness; deployment/restart is needed to align it. No migration or restart was attempted. Systemd migration still requires an approved quiet window and active-job check.
- **Urgent physical recording state:** the paired Pixel 11 has a real test recording still active after the screen-lock test. Foreground microphone service persisted, but recording finalization, local encryption/index persistence, file integrity, and playback remain unverified. The phone is locked; Ari's stop service is non-exported and rejected ADB stop requests. Do not force-stop or clear data. Owner must unlock the Pixel and tap **End recording**, then verify the saved recording/playback before any new capture.
- Field beta remains **NO-GO for real customer capture/cloud coaching** until that recording is safely finalized and verified, live data scope/consent is authorized, durable budget limits and a numeric spend authorization are established, and real R2/Groq end-to-end acceptance passes. Existing current backend allowlist/process gates permit synthetic processing only; do not claim customer field workflow is ready.
- Cross-platform status: this shared contract is available to the Mac session at [SHARED-BACKEND-API-CONTRACT.md](SHARED-BACKEND-API-CONTRACT.md). Both clients are not yet accepted. iOS implementation and physical acceptance remain owned by the separate Mac session; no iOS branch was touched.
- Session report: [DEVELOPMENT-SESSION-REPORT-2026-11-30-r2.md](DEVELOPMENT-SESSION-REPORT-2026-11-30-r2.md).

**Checkpoint classification:** Partial development checkpoint. The reviewed source and Android package are verified. Live cloud intelligence and two-client Ari Connect are not operationally accepted.

## Executive summary

Preview 4 was built from the published source checkpoint `ae9caab77f62f9cc04f768706b9cb1de6c29df7b`, which matches both `release/v0.8.0-preview.4` and `v0.8.0-preview.4` on `origin`. No tag was moved and no new GitHub release was created. Android compilation succeeded, and the APK was installed in place on the paired Pixel without clearing app data.

The mobile UI, Connect-mode transitions, empty/error states, LiveKit client/server code and Groq adapters are present. The Pixel currently has no authorized Connect destinations; its UI correctly reports disconnected and voice transport unavailable. Groq credentials and outbound-call authorization are absent. Therefore no live cloud inference or two-client media acceptance is claimed.

## Source and build provenance

- Git commit: `ae9caab77f62f9cc04f768706b9cb1de6c29df7b`
- Published branch/tag: `release/v0.8.0-preview.4` / `v0.8.0-preview.4` (both resolve to the commit above)
- Build source: clean `git archive` export of that exact commit at `/tmp/ari-v08-preview4-ae9caab/src`; Expo Android prebuild generated native project files in the isolated export.
- Build toolchain: Node 22.23.5, npm 10.9.9, OpenJDK 17.0.21.1, Expo SDK 54, React Native 0.81.5, Gradle 8.14.3, Android Build Tools/compile SDK 36, NDK 27.1.12297006.
- `package-lock.json` SHA-256: `7b8361bea472d5062a2495989638b9be0012420cc345b6ea99c620aff98e0fc5`.
- The build reused the existing SDK, NDK and Gradle caches. The isolated source export used the existing workspace `node_modules` through a temporary symlink; dependencies were not freshly restored with `npm ci`. The source commit is exact, but the build environment was not fully hermetic.
- The older `main` branch is divergent. It was not merged, rebased, reset or pushed. The separate iOS development branch was not modified.
- Untracked Ollama/local runner files in the shared workspace were excluded. The committed source and the complete mobile/backend test suites ran without those files; they are not runtime/test requirements for this checkpoint. A dormant, separately committed local transcription adapter test remains in the suite; commercial provider selection rejects local inference.

## Android artifact verification

- APK: `artifacts/releases/ari-v0.8.0-preview.4.apk`
- Checksum: `artifacts/releases/ari-v0.8.0-preview.4.apk.sha256`
- Size: 150,007,591 bytes
- SHA-256: `70f6a4b4c4e5605b520e8eb310df1089ae90868fe78c858dc52ec45f8634e2bf`
- Package: `com.mmg.field.dev`
- Version: `0.8.0`; Android versionCode: `20`
- Display name: `Ari Ai`
- Embedded JS bundle: `assets/index.android.bundle`, 4,625,672 bytes
- APK signature verification passed. Certificate SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` matches Preview 3.
- `sha256sum -c ari-v0.8.0-preview.4.apk.sha256` returned `OK` from `artifacts/releases/`.
- Android compilation: `assembleRelease` succeeded; 685 tasks (661 executed, 24 up-to-date) in 16m57s. Gradle logged dependency deprecation warnings and Kotlin daemon marker failures caused by the read-only home; fallback compilation completed successfully.
- APK package/version/label, embedded bundle, certificate continuity and checksum were verified before installation.

## Automated verification

- TypeScript: `tsc --noEmit` passed.
- Mobile Jest: 48 passed, 16 suites.
- Backend Node tests: 56 passed, 0 failed. The earlier in-progress handoff said 60; the exact committed suite run for this build reports 56, so 56 is authoritative.
- Gitleaks scanned a clean export of committed source with `--no-git --redact`: 0 findings. This does not scan Git history or untracked local files.
- No real Groq, Gemini, LiveKit, R2, ElevenLabs or other external provider request was made.

## Physical Pixel acceptance

Device: Pixel 11, explicitly selected wireless ADB transport; a duplicate transport was present. Observed display was 1080×2424, density 420 dpi, system font scale 1.0. Device was awake and unlocked. No device display or accessibility setting was changed.

Verified after `adb install -r` (successful; no uninstall or data-clear command was used):

- Installed package `com.mmg.field.dev`, versionCode 20, versionName 0.8.0.
- App launched to Today; the synthetic-only recording disclaimer and navigation dock were visible.
- Launcher drawer showed the gold four-point star and label `Ari Ai`.
- Right-to-left orb swipe entered the purple Ari Connect screen; left-to-right returned to the gold Ari Intelligence screen. The app did not display an active transmission.
- Intel, Coaching and Settings screens opened. Intel showed cached article cards and labeled category artwork; the feed was scrolled to its end and the publisher section remained above the navigation dock. Coaching presented an honest no-results state; Settings showed appearance controls. These were spot checks at the existing dark/system configuration, not a complete responsive/accessibility audit.
- The Connect screen reported “Disconnected,” voice transport unavailable and no authorized channels. No microphone publication was attempted.
- App process remained in the foreground. Sampled logcat contained no fatal exception or `ERR_USING_RELEASED_SHARED_OBJECT` during these checks.

Not verified physically: authorized channel selection, hold-to-transmit, actual PTT audio, two-client contention, incoming audio, route/Bluetooth behavior, interruption/background behavior, recording/transcription/coaching pipeline, article detail, light appearance, enlarged text, landscape/tablet/split-screen, and saved-recording integrity beyond the fact that app data was not cleared. A LiveKit destination and second authenticated client were not configured. Screenshots remain under `/tmp` and are not release assets.

## Cloud intelligence status and operator setup

Groq reasoning and transcription adapters are implemented and mock-tested. The official Groq catalog currently lists `openai/gpt-oss-20b` at $0.075 per million input tokens and $0.30 per million output tokens, and `whisper-large-v3-turbo` at $0.04 per audio hour; the speech-to-text docs also list the model as supported. This confirms public catalog status only, not account-specific access or pricing. Runtime credentials are absent; cloud gates and provider allowlist are disabled/empty. Gemini generation is not retried. Cost reservation/account-level spend enforcement for Groq is not implemented, and provider timeout charges may be unknown. **Do not enable outbound calls until the operator supplies an approved numeric test ceiling and a durable cost reservation is implemented.** No live transcript, reasoning, coaching, article summary or TTS result exists from this build. Sources: [Groq model catalog and pricing](https://console.groq.com/docs/models), [Groq speech-to-text models and pricing](https://console.groq.com/docs/speech-to-text).

For eventual protected configuration, the backend operator can edit the owner-only backend environment file with an owner-only editor (for example, `sudoedit`; do not put a key in shell arguments or history). Set the backend-only values after account/model approval:

```dotenv
GROQ_API_KEY=<enter privately>
GROQ_REASONING_MODEL=openai/gpt-oss-20b
GROQ_TRANSCRIPTION_MODEL=whisper-large-v3-turbo
GROQ_TIMEOUT_MS=30000
GROQ_MAX_OUTPUT_TOKENS=1200
ANALYSIS_PROVIDER=groq
TRANSCRIPTION_PROVIDER=groq
CHAT_PROVIDER=groq
ARI_CLOUD_PROVIDER_CALLS_ENABLED=false
ARI_AUTHORIZED_CLOUD_PROVIDERS=
ARI_LIVE_PROCESSING_ENABLED=false
```

The supported IDs and listed rates were confirmed against Groq documentation on 2026-11-30. Account-specific availability/pricing must still be checked before use. Credentials alone do not authorize requests. No live processing or paid requests are approved by this report.

## Ari Connect status and operator setup

Server LiveKit URL/key/secret presence was checked without reading or disclosing their values. `ARI_LIVEKIT_ENABLED` is not enabled and `ARI_CONNECT_MEMBERSHIPS_JSON` is absent. The private backend health probe returned HTTP 502; its service was not restarted. No external LiveKit operation was attempted. Floor arbitration tests pass, but the current floor lease persistence is file-backed and single-instance only.

To prepare a controlled test, the operator must first authorize the LiveKit service/terms and synthetic two-client test, confirm any spend/credits, and coordinate with the backend operator. Then configure `ARI_LIVEKIT_ENABLED=true` and a server-only membership map with the same synthetic room for exactly two approved authenticated test account IDs, for example:

```dotenv
ARI_CONNECT_MEMBERSHIPS_JSON={"synthetic-pixel-account":[{"id":"preview4-private-test","label":"Preview 4 synthetic test","kind":"group","room":"ari-preview4-private-test"}],"synthetic-mac-account":[{"id":"preview4-private-test","label":"Preview 4 synthetic test","kind":"group","room":"ari-preview4-private-test"}]}
```

The example identifiers are placeholders, not existing accounts or authorization. Issue each test identity a short-lived authenticated mobile token using the operator-controlled backend token issuer only after membership config is approved. Do not put the LiveKit API secret in either client. No browser PTT client is included in this source checkpoint: the mobile shared web adapter reports media unavailable. A browser client must use a bundled, reviewed LiveKit JS SDK and authenticated backend room-token/floor routes; it must not mint room tokens itself. Do not restart the active backend until the backend operator confirms it is safe and has accounted for active jobs.

After the approved configuration is loaded by the backend operator (and only once a safe service restart/reload is coordinated), the existing development issuer accepts the configured account IDs. From an operator shell with the protected backend environment loaded, `umask 077; npm run api:token -- synthetic-pixel-account > /tmp/ari-pixel-test.token` and `umask 077; npm run api:token -- synthetic-mac-account > /tmp/ari-mac-test.token` create owner-only development bearer-token files; never print or commit them, and remove them after the controlled test. These development bearer tokens currently have an eight-hour lifetime and are not a production authentication design. The authenticated Mac browser client itself remains an implementation blocker; there is no verified client to consume the second token in this checkpoint.

## Intel imagery

The configured publisher policy review currently authorizes image reuse for 0 of 3 configured publishers (0%). Category artwork is the approved fallback when source imagery is not authorized. The Pixel rendered article visuals from cached content, but this check did not establish each image’s rights, origin or attribution. Do not report those cached visuals as authorized authentic publisher coverage. Live image ingestion/rights acceptance and detail-page verification remain pending; backend HTTP 502 prevented live service validation.

## Security and data boundaries

- No provider secret or signing private key is included in this report or APK.
- Gitleaks covered the committed source export only, with no findings; Git history and external protected configuration were not scanned.
- No real customer recording, transcript or private reference screenshot was used in provider testing; no provider call was made.
- No backend process/configuration, R2, LiveKit room, production service or paid account was modified.
- Android app data was not cleared. Android in-place installation preserves the package/signing identity; individual stored recording contents were not audited in this acceptance pass.
- Development signing is not Google Play signing. iOS was not built or tested.

## iOS native controls requests

The iOS requests for Home Screen Quick Actions and Action Button/App Intents/Quick Capture with an ActivityKit recording Live Activity arrived after this Android artifact was built from the reviewed commit. They are not included in this APK or source checkpoint. Preserve the separate iOS development branch and implement there with durable Expo config/native Swift integration, one native recording-session owner, permission/consent safeguards and honest OS-availability fallbacks. Combine them with native permission onboarding in the next iOS build. This Linux build host has no Xcode acceptance evidence; no iPhone/iOS compilation, Action Button, Live Activity, Dynamic Island or background recording behavior is claimed.

Apple's current documentation lists `AudioRecordingIntent` from iOS/iPadOS 18 and requires an active Live Activity for the entire recording; without it the system stops recording. Apple's PushToTalk framework supplies system channel UI and lifecycle, while the app supplies its communication backend/audio transport. Its channel join requires foreground execution and explicit user interaction; the APNs PTT token is ephemeral and active while joined. Treat capabilities, provisioning/APNs and physical acceptance as separate requirements. References: [AudioRecordingIntent](https://developer.apple.com/documentation/appintents/audiorecordingintent), [ActivityKit Live Activities](https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities), [Push to Talk](https://developer.apple.com/documentation/pushtotalk), [Creating a Push to Talk app](https://developer.apple.com/documentation/pushtotalk/creating-a-push-to-talk-app/).

## Adaptive and foldable acceptance standard

The permanent adaptive/foldable requirement also arrived after this APK's source commit. The durable requirements are now documented in `FOLDABLE-DEVICE-STANDARD.md` and updated in `RESPONSIVE-DESIGN-STANDARD.md`, `CROSS-PLATFORM-STANDARD.md`, `ACCEPTANCE.md`, `AGENTS.md` and `ROADMAP.md`. These post-checkpoint documentation edits are not part of the APK source commit. Preview 4 acceptance was one Pixel 11 configuration only; there was no foldable, tablet, DeX, resizable-window, iPad multitasking or iOS test. No such support is claimed.

## Remaining acceptance blockers

1. Backend returned HTTP 502 at the original Preview 4 probe. In the post-checkpoint update, operator confirmed restoration and Intel sync, and the authenticated local capability route returned HTTP 200. A coordinated systemd migration remains pending.
2. Obtain Groq account/key, explicitly authorize synthetic provider/data transfer and a numeric ceiling; implement durable reservation/enforcement before outbound usage.
3. Configure an approved LiveKit synthetic room/membership and two authenticated test clients; build/authorize a browser client, then verify actual two-way audio and floor contention.
4. Complete recording → cloud transcription → validated evidence/coaching → original segment playback → persistent History reopen with synthetic data only.
5. Approve publisher-specific image rights/host/attribution policies and measure actual authentic image coverage.
6. Perform remaining Pixel acceptance: active recording/playback preservation, article detail, light/high-contrast and font scaling, keyboard, audio interruption/routing and responsive scrolling. No non-Pixel/iOS configuration is physically verified.
7. Review and publish these APK/checksum/handoff assets to the already-existing GitHub prerelease using the operator-approved command; this environment has not uploaded or modified release assets.

## Upload command for the existing GitHub release

After operator review, attach (do not recreate or overwrite the tag) with:

```sh
gh release upload v0.8.0-preview.4 \
  artifacts/releases/ari-v0.8.0-preview.4.apk \
  artifacts/releases/ari-v0.8.0-preview.4.apk.sha256 \
  artifacts/releases/ari-v0.8.0-preview.4-DEVELOPMENT-HANDOFF.md
```

No GitHub assets were uploaded by this build process.

## Post-Preview 4 backend checkpoint — 2026-11-30

This addendum describes changes after the committed APK source; it does not change or re-identify the Preview 4 binary. Operator reports the shared backend was restored and Intel synced on iPhone. A short-lived development token was created only in process from the protected configuration; authenticated `GET /v1/intelligence/capabilities` returned HTTP 200 and cloud processing remained disabled. An unauthenticated API request returned 401 as expected.

Added a minimal unauthenticated `/healthz` liveness endpoint, backend regression test, systemd unit and periodic health-check examples, and an operator migration runbook. The unit examples pass `systemd-analyze verify`. Nothing was installed, enabled, restarted or transitioned: `ari-backend` tmux remains in place. The new route is not active in that running process until a coordinated restart. The runbook retains the existing job data directory and prohibits running both service owners on the same port.

Post-change backend suite: 61 passed, 0 failed. `npm run typecheck`, `node --check backend/server.mjs`, `git diff --check`, and `systemd-analyze verify` passed for the prepared units. No APK build was run. Groq remains unconfigured (credential/model absent), unauthorized and unused; LiveKit credentials are present but its enable flag/memberships remain absent, so no transport or two-client audio was tested. The artifact-immutability standard was added to `AGENTS.md` and `RELEASE-WORKFLOW.md`. These changes are uncommitted and are not part of source commit `ae9caab77f62f9cc04f768706b9cb1de6c29df7b` or the Preview 4 APK.

To prepare Groq without activating requests, use an owner-only editor (`sudoedit /home/matt/.config/ari/backend-dev.env`) to configure the server-side key, explicitly verified model IDs, and `ANALYSIS_PROVIDER=groq`, `TRANSCRIPTION_PROVIDER=groq`, `CHAT_PROVIDER=groq`. Keep `ARI_CLOUD_PROVIDER_CALLS_ENABLED=false`, the provider allowlist empty, and live processing disabled. Activation additionally requires durable request-level spend reservation and an explicit numeric operator spend authorization; neither is established here. Never pass the key on a command line or into the app bundle.

## Field-beta stabilization checkpoint — 2026-11-30

- **Release preservation:** Preview 4 remains on `release/v0.8.0-preview.4`, commit `ae9caab77f62f9cc04f768706b9cb1de6c29df7b`. No Git commit, publication, backend restart, signing change, or data clear occurred. Local field candidate: Preview 5 revision 1, versionCode 22, package `com.mmg.field.dev`, SHA-256 `ba01c6ff4358fc6198b6c22f0399aad53d0fec92ba1ecd510e0c090952cd8106`. It was built from a dirty workspace; exact source commit correspondence is unverified. The earlier versionCode 21 APK is retained separately.
- **Android fix/verification:** corrected revision adds `POST_NOTIFICATIONS` and `FOREGROUND_SERVICE_MICROPHONE` to Expo and native Android configuration. Built manifest contains both plus `RECORD_AUDIO`; APK verification and signer continuity pass. In-place Pixel 11 installation succeeded without clearing data. The consent flow was shown, notification permission granted, and a real recording/Android microphone foreground service started. The recording remained active through a two-minute locked-screen interval. The device remains keyguard-locked; the non-exported service correctly rejected an external ADB stop. The recording is not yet confirmed finalized, encrypted, indexed locally, or playable. This is not successful durable-record acceptance.
- **Tests:** mobile Jest 50/50; backend Node tests 73/73; TypeScript and `git diff --check` passed. Entra tests use generated local RSA fixtures and mocked Microsoft metadata. No live Microsoft sign-in occurred.
- **Authentication:** an opt-in Entra v2 access-token validator was added (RS256, Microsoft JWKS, exact API audience, issuer/tid, exp/nbf, delegated scope, authorized mobile client, explicit tenant allowlist, stable `tid:oid`). Login alone grants no product entitlement: without an authoritative entitlement resolver, only `/v1/session` identifies an account and product routes fail closed. Development auth remains the default; production rejects development auth. Native MSAL, secure platform token flow, persistent organization/member/subscription records and provisioning tools are incomplete. Running backend was not restarted.
- **Field acceptance:** no R2 upload, Groq transcription, AI analysis/coaching, or personalized Intel was run. Provider gates remain unchanged; no external AI call or spend occurred. Current field audio policy is local-only. No incoming-call, low-storage, low-battery, extended-shift or repeated-session test was performed. Backend remains under tmux; systemd migration was not performed. Intel last measured 45 real articles, 0 publisher images, 45 category fallbacks; publisher image policies remain disabled.
- **Readiness:** **NO-GO for real recording-to-R2-to-Groq coaching field beta** until the active Pixel recording is stopped and its local encrypted record is confirmed durable/playable, followed by authorized synthetic cloud pipeline acceptance. For now, use only non-recording UI walkthroughs. Do not use customer audio with this candidate.
- **Immediate operator action:** unlock Pixel 11 and tap Ari's **End recording** control; then verify the saved session/audio locally before another recording. Cloud acceptance separately requires explicit provider/data-scope and spend authorization plus confirmed enforcement. Keep mandatory Entra auth disabled for this beta.
## November 30 continuation — backend, budget groundwork, and release continuity

This checkpoint continues after Preview 4 without rebuilding or modifying its release identity. The branch and HEAD remain `release/v0.8.0-preview.4` / `ae9caab77f62f9cc04f768706b9cb1de6c29df7b`. The APK remains 150,007,591 bytes with SHA-256 `70f6a4b4c4e5605b520e8eb310df1089ae90868fe78c858dc52ec45f8634e2bf`.

- The existing tmux backend remains the sole owner. `ari-backend` is present and loopback port 8787 is listening. Unauthenticated `/healthz` returned 401; the running server predates the new route. The systemd example is not installed or active. No backend handover or restart was attempted.
- The migration runbook now describes a sequential quiet-window handover: verify no active jobs, stop only Ari's tmux Node process, confirm the port is free, start systemd, validate health/auth/routing/Intel/job recovery, then enable. Roll back to the recorded tmux command if any check fails. Other tmux sessions were not touched.
- Added `backend/usage/ledger.mjs` as a durable single-process reservation foundation and four tests. It persists reservations and period limits, handles idempotency and retains ambiguous costs. It is **not wired into provider calls**, is not distributed across processes/hosts, and is not authorization to spend. All AI and live-processing gates remain disabled.
- Groq credentials/models remain absent from protected configuration. No Gemini retry, cloud request or cost occurred. LiveKit enablement/memberships remain absent; no room or media request occurred.
- Verification: mobile 48/48; backend 66/66; TypeScript, syntax checks and diff whitespace check passed. The latest complete report is [DEVELOPMENT-SESSION-REPORT-2026-11-30.md](DEVELOPMENT-SESSION-REPORT-2026-11-30.md).
- The working tree is dirty and no commit was created. Review [NOV30-POSTCHECKPOINT-STAGING-MANIFEST.txt](NOV30-POSTCHECKPOINT-STAGING-MANIFEST.txt) before any staging. Preview 4 tag, branch, APK, signer and installed app data remain preserved.
