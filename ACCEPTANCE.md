# MMG Field acceptance

## Permanent adaptive, foldable and cross-platform release gates

- [ ] Validate screens against live logical window dimensions, safe areas, keyboard state and font scale; use `RESPONSIVE-DESIGN-STANDARD.md` and `FOLDABLE-DEVICE-STANDARD.md`.
- [ ] Exercise compact/expanded layouts, orientation, split-window resizing and posture changes with automated/simulated geometry plus available platform emulators. Label each evidence type.
- [ ] Preserve route, recorder, conversation, audio playback, transcript/evidence selection and processing state through resize/fold/activity recreation; an interrupted PTT hold must mute and release the floor.
- [ ] Verify Android hinge avoidance when Jetpack WindowManager reports separating/occluding features; test fallback without posture signals.
- [ ] Verify iPadOS/iOS safe areas, multitasking, Dynamic Type and supported traits on Xcode/iOS; shared source or Linux builds are not iOS acceptance.
- [ ] Handoff lists physically tested device families/configurations. Do not claim foldable, tablet, DeX, iOS or future-device support unless that class was tested.
- [ ] Native iOS App Shortcuts/Action Button/AudioRecordingIntent and ActivityKit recording Live Activity require iOS availability checks, one native recorder owner, explicit consent and physical iPhone verification.
- [ ] Native iOS PTT requires Apple PushToTalk/Push Notifications capabilities, APNs setup and provisioning approval; test system channel, interruption and LiveKit audio behavior on physical iPhone before claiming support.

Preview 4 evidence: Pixel 11 phone only, 1080×2424, 420 dpi, font scale 1.0, Dark/System appearance. No foldable, tablet, split-window, DeX or iOS testing was performed. See `artifacts/releases/ari-v0.8.0-preview.4-DEVELOPMENT-HANDOFF.md`.

## Ari v0.8.0 Preview 4 — committed-source build and Pixel spot check (2026-11-30)

- [x] Source commit/tag/branch verified as `ae9caab77f62f9cc04f768706b9cb1de6c29df7b`; Android package `com.mmg.field.dev`, version `0.8.0`, versionCode 20.
- [x] TypeScript passed; mobile tests 48/48; backend tests 56/56; Gitleaks clean committed-source export 0 findings; handoff scan 0 findings.
- [x] Android release build from isolated commit export succeeded. APK integrity, embedded bundle, Ari Ai label, package and signer continuity verified; checksum sidecar passes.
- [x] In-place Pixel 11 update succeeded without clearing app data. Today, both orb mode swipes, Intel feed end clearance, Coaching, Settings, and launcher star/name were spot-checked.
- [ ] Cloud reasoning/transcription and full recording-to-coaching remain unauthorized/unverified. Ari Connect has no configured membership and no two-client media test. Full responsive/a11y and iOS/foldable acceptance remain open.

See the complete versioned handoff; this remains a partial development checkpoint.

## Archived checkpoint — Ari AI v0.8.0 Preview 2 (historical record)

- [x] Runtime AI provider calls are fail-closed behind a global backend switch and explicit provider allowlist. Credential presence alone cannot trigger inference/TTS.
- [x] Authenticated capability report separates adapter implementation, configuration, task selection, request authorization and unchecked health; it returns no credentials or model IDs.
- [x] Gemini outputs, timeout and fallback configuration are bounded; job provenance carries provider request counts and returned usage when available.
- [x] Runtime defaults to cloud transcription and rejects selecting local inference. Historical local Whisper testing is only fixture evidence.
- [x] `provider:smoke` now requires an explicit additional gate before any provider/storage/network operation.
- [ ] Authorized real cloud transcription and reasoning; provider credentials do not constitute spend approval.
- [ ] Recording-to-coaching integration, audio evidence playback, persistent history reopen, and physical Pixel visual acceptance.
- [ ] Preview 2 APK packaging, signer/version verification, checksum and versioned handoff.
- [ ] The approved Pixel is connected on two transports. Use explicit ADB serial `[private wireless device address]`; unlock is required for screen acceptance. Do not clear app data.

Preview 1 remains archived and unchanged. The active service was not restarted or modified. No cloud request was made as part of this Preview 2 implementation.

## Ari AI v0.8.0 — cloud intelligence and coaching (2026-11-29)

### Current evidence

- [x] Official Ari Ai star source copied from the approved Ari Web brand library; adaptive foreground/background, monochrome and high-resolution master assets generated. Expo public config resolves to Ari Ai 0.8.0, Android versionCode 17, package `com.mmg.field.dev`. Physical launcher/application/recents/notification review is pending.
- [x] Isolated faster-whisper tiny.en transcription of a synthetic 17.02-second audio clip succeeded: 4 timestamped segments, English, speaker identity Unknown, 3.881-second reported processing time. This is development-only local fixture evidence, not cloud STT or physical mic pipeline acceptance.
- [x] Ollama Qwen3 0.6B measured once as a compatibility diagnostic; it took 133.4 seconds, used 100% CPU and produced invalid/unsupported structured coaching. Local LLM is removed from the commercial roadmap and will not be benchmarked further.
- [x] OpenAI Responses reasoning adapter has bounded requests, cancellation, `store:false`, strict inherited evidence/schema validation, sanitized errors and mock coverage. No live OpenAI credential/request/result is verified.
- [x] Processing jobs now persist per-stage provider/model, elapsed time, success/failure, sanitized error code, returned token/audio usage where present and unknown cost as `null`/`unpriced`. Analysis outage regression ensures a verified transcript remains while coaching and speech remain absent.
- [ ] Authorized cloud reasoning request with actual structured coaching output.
- [ ] Authorized cloud speech-to-text request and timestamp accuracy test.
- [ ] Full actual provider flow through uploaded recording, analysis, evidence, selected voice, persistence, playback and Pixel History reopen.
- [ ] Cost cap/provider authorization and applicable account budget confirmed before live billable calls.
- [ ] Persistent provider health/status endpoint, provider contract selection and operational availability verified.
- [ ] Physical Pixel verification of Ari Ai brand, active recording preservation, provider failure states, playback and responsive/navigation behavior.
- [ ] APK build/package/signature/checksum/archive and complete v0.8.0 handoff.

### Partial Preview 1 checkpoint — 2026-11-29

- [x] Android release compilation succeeded from an isolated source copy; Expo SDK 54 / NDK 27.1.12297006; package `com.mmg.field.dev`; version 0.8.0 / versionCode 17; embedded JS bundle; development signing fingerprint matches the archived v0.7.0 Preview 1 APK.
- [x] Unique APK and SHA-256 archived; checksum verified. Versioned sanitized handoff and latest handoff generated; prior releases preserved.
- [x] TypeScript passed, mobile tests 46/46, backend tests 35/35, `git diff --check` passed.
- [x] Pixel accepted the in-place `adb install -r`; no uninstall/data clear. App process and JS entrypoint were observed; no fatal exception in sampled logcat.
- [ ] Pixel UI/launcher visuals, existing saved recording integrity, active recording, playback and navigation acceptance. Device remained locked, so app screens were not visually checked.
- [ ] Real cloud reasoning, cloud transcription, real evidence-grounded coaching, R2 processing and TTS playback. No v0.8 live provider request or charge occurred.
- [ ] Exact APK-to-commit correspondence; build came from dirty working source and no source commit/push was possible.

### Provider policy

Cloud inference only for the commercial product. R510 is not an AI model server. No additional local LLM download, model benchmark, GPU requirement, provider activation, paid request, live customer audio or production endpoint is authorized. Gemini history includes timeouts and HTTP 503; no repeated identical request is accepted as evidence. OpenAI adapter test results are mocked. Local Whisper result is isolated synthetic development evidence only.

### Permanent Ari Ai branding

- [ ] Physical device confirms launcher mask, app drawer name, application info, recents and recording notification label.
- [ ] Package ID, signer, existing installation data and upgrade path preserved.
- [ ] iOS icon/display name remains future Mac/Xcode verification; no iOS build is claimed.

## Commercial licensing (future gate; not implemented)

- [ ] Server authoritatively validates account, active organization membership, trial/subscription, seats, features, quota, activation/device status and revocation on every API and worker operation.
- [ ] Preserve the authorized development account; verify development bypass cannot be enabled in production artifacts.
- [ ] Trial eligibility/expiry is durable and organization-scoped; reinstall and device-clock manipulation cannot restart/extend it. Verify repeat-trial review and owner-only extensions.
- [ ] Activation keys are CSPRNG-generated, hashed at rest, scoped, expiring, revocable and audited. Duplicate/revoked keys fail; concurrent redemption cannot oversubscribe seats.
- [ ] Mobile key and website PKCE activation return server-verified membership and entitlement only; no long-lived credentials in deep links.
- [ ] Client flags, payment return URLs and cached offline state cannot grant a license. Billing changes require verified, replay-resistant, idempotent webhooks or audited owner action.
- [ ] Expiry denies new licensed work while preserving permitted account/privacy/export/deletion access and does not automatically destroy user data.
- [ ] Any offline entitlement is signed, short-lived, scoped and nonrenewable by reinstall; clock rollback and reconnect revocation are tested/documented.
- [ ] Tests cover expired license, repeat trial, revoked/duplicate key, concurrent seats, invalid/replayed payment, cross-org activation, tampered offline grant, unauthorized administrator, employee departure and unentitled direct API.
- [ ] No paid checkout, commercial activation, owner console or production entitlement gate is enabled without explicit approval. Do not mark these items accepted until the server implementation and tests exist.

## v0.7.0 partial development gate

- [x] Private text conversations: encrypted account-scoped file persistence, authenticated API routes, context and retry/cancel source implementation; provider failures persist turns without fake answers. Tests cover persistence/account isolation/API. Live backend activation and live reasoning remain unverified.
- [x] Intel image infrastructure: RSS thumbnail/content, image enclosure, embedded image and policy-gated Open Graph/Twitter extraction; mobile HTTPS/rights/provenance/attribution validation; expo-image load/cache/fallback UI.
- [x] Responsive source foundations: viewport geometry tests cover requested sizes and landscape/split/tablet examples; Intel action labels and lead image layout corrected. Full rendered matrix is not complete.
- [x] Chat provider default is disabled until a provider passes real latency and quality acceptance.
- [ ] Actual provider-generated multi-turn private AI conversation and spoken voice loop.
- [ ] Activate the new conversation backend routes through coordinated service deployment; the running service is intentionally not restarted.
- [ ] Authorize images for any source; configured publisher image reuse remains disabled pending rights review.
- [ ] Complete rendered responsive device matrix and physical font-scale/landscape/tablet testing.
- [ ] iOS Xcode build, signed-device recording/audio/notification testing and Dynamic Type/iPad verification.
- [ ] Real complete recording → Whisper → analysis → evidence → selected-voice debrief pipeline.
- [ ] Commercial licensing, PostgreSQL, Docker deployment and durable multi-instance jobs; current documentation remains architecture-only.

## Automated

- [x] Dependencies install without changing reference repositories.
- [x] TypeScript passes with no errors.
- [x] Unit tests cover startup/sign-in/sign-out, validated account-scoped config persistence, transactional outbox idempotency and account isolation.
- [x] Android prebuild resolves `com.mmg.field.dev`.
- [x] Reproducible `npm ci` completes.
- [x] Android JavaScript export completes and emits the Hermes bundle.
- [x] The R510 builds a standalone ARM64 APK with an embedded JS bundle, package `com.mmg.field.dev`, and a verified development signature.

## Physical Pixel procedure

1. Connect the approved development Pixel to the computer running ADB with USB debugging enabled. The acceptance run used the Mac.
2. Verify the Pixel appears in `adb devices -l`. Copy the development APK from the R510 path in `PROGRESS.md` to the ADB computer, verify its SHA-256, and install it with `adb install -r`. Launch MMG Field Dev and enter the local development workspace.
3. Confirm cold launch shows a visible bootstrap state and reaches Today.
4. Force-stop and relaunch; confirm local state restores without a blank screen.
5. Disable network; confirm offline-limited state and cached Today remain usable.
6. Create a sample activity; confirm it appears in the local outbox.
7. Navigate across Today, Intel, Coaching and Settings; open History from the Today clock and verify Recordings and Activity.
8. Sign out; confirm session material is cleared and the signed-out screen is visible.

Physical acceptance passed on Pixel 11. The pending sample event survived force-stop and was visible offline. After sign-out and a further force-stop, the device returned to the signed-out screen. Wi-Fi and mobile data were restored following the offline test.

Do not use real customer data or enable recording during this acceptance.

## Phase 1.5 human tilt acceptance

- [ ] Ambient gold particles remain visible but subordinate to text on Today. Activity, Coaching, Settings and sign-in remain free of glitter.
- [ ] Tilt forward/backward: foreground particles shift slightly farther than distant particles and settle without jitter.
- [ ] Rotate left/right and gently walk: parallax remains subtle, bounded and non-distracting.
- [ ] Switch away from Today: the ambient field disappears. Return to Today: the field renders and resumes reacting to motion.
- [ ] Enable Reduced motion: sensor response and looping orb rotation stop; the static field remains usable.
- [ ] Disable Ambient particles: the background disappears without affecting navigation or content.
- [ ] At 360, 390 and 430 logical points: Activity and Settings labels remain fully visible, touch targets remain usable and content clears the dock.
- [ ] The approved logo remains recognizable on auth, header and splash surfaces; launcher/adaptive icons remain unchanged.
- [ ] No material animation degradation, crash, authenticated blank screen or local-data loss is observed.

Android version code 2 is built and its development signature and native splash resource were verified. Physical installation, viewport checks, tilt and performance remain pending. Install over the current development app with `adb install -r` using the verified APK in PROGRESS.md.

- [ ] Required ambient identity check: fine gold glitter and sparse but clearly visible purple glints respond together to physical tilt on Today, settle smoothly and stay behind readable content. Verify that the sensor and glitter animation stop when leaving Today. Confirm static reduced motion and suspension on backgrounding.

- [ ] Confirm that the orb is the focal point near the center of Today’s initial viewport, with metrics and actions reachable below it.
- [ ] Future authorized voice acceptance: while the person speaks, verify purple and gold response. While Field speaks, verify gold-only response. Verify the response tracks audio and settles when the turn ends.

## Phase 2 native audio acceptance

- [ ] Grant microphone permission and record a synthetic spoken clip; confirm active indication, duration, stop/finalization and no automatic capture.
- [ ] Speak, pause and stop; verify orb metering response follows actual microphone input and settles afterward.
- [ ] Background the app during capture; verify interruption state, preserved local file and durable SQLite session record.
- [ ] Force-stop/relaunch and replay the recording from Activity.
- [ ] With authenticated backend access, verify R2 checksum before local queue acknowledgement, then Gemini transcript/coaching and River debrief playback.
- [ ] Verify provider failure leaves a retryable persisted job without fabricated transcript or coaching.
- [ ] Verify per-account voice and speed persist. Sia remains intended default; River is development available only.

Cloud upload authentication and physical microphone/playback acceptance remain outstanding for this source pass.

## v0.4.0 recording reliability and Conversation Intelligence

### Source evidence in this worktree

- [x] Expo Audio SDK 54 is configured for background recording. Its Android dependency declares microphone foreground-service type and offers an ongoing notification with open-app and Stop actions; iOS `audio` background mode is configured by the plugin.
- [x] AppState backgrounding writes a session metadata checkpoint and does not issue `recorder.stop()`.
- [x] Recording command gate rejects duplicate starts/stops; in-app user stop flows through explicit confirmation. Audio ownership remains exclusive through finalization.
- [x] Root app keeps the recorder control mounted across the four in-app destinations and History surfaces. Sign-out is blocked while capture is active.
- [x] Recording uses the bounded 10-minute maximum, 14 MiB Android file-size stop and 512 MiB local queue cap with reserve; these limits are intentionally not relaxed until upload segmentation exists.
- [x] Local queue upload, retry, acknowledged-file cleanup and deletion serialize by account/recording key.
- [ ] Android screen-off/background recording and notification Stop finalization tested on a physical device.
- [ ] iOS lock/background capture and interruption behavior tested on a signed device.
- [ ] Incoming call, audio focus interruption, Bluetooth input change, low storage, process death, notification denial and active recording through theme changes physically validated.
- [ ] Long-session segmenting/resumable transfer validated end-to-end; current 10-minute/14 MiB bound remains.
- [ ] Callable Gemini model and actual synthetic audio transcription/structured coaching verified; no live result is assumed from mocks or model discovery.
- [ ] Transcript-grounded titles, outcome/training classification and timestamped coaching evidence validated against a real synthetic recording.
- [ ] Spoken coaching sequence interleaves provider narration and verified original ranges without overlapping or stale player access.

### Known limits

Expo Audio SDK 54 records the live file to its app-private cache directory; this version's `RecordingOptions` does not expose the newer document-directory option. A crash-safe move to durable app-files storage needs a tested native/config-plugin solution. The Expo service notification currently says “Recording audio” and “Tap to return to app,” without Ari branding or elapsed duration. The OS Stop action directly ends native capture; app metadata finalization/re-encryption is completed when JavaScript observes the stopped state or next-start recovery runs. None of these behaviors has physical v0.4.0 acceptance yet.

## P0 Expo Audio lifecycle and approved navigation

- [x] One root-scoped `useAudioPlayer` owns native player lifetime; feature components request playback with scoped owners.
- [x] Recording and voice-preview teardown abort pending work and cannot manually release hook-managed native state.
- [x] Regression simulates `ERR_USING_RELEASED_SHARED_OBJECT` after teardown and verifies no native call occurs; verifies async resolution cancellation, single-player serialization, idempotent pause and owner isolation.
- [x] Navigation model tests verify Today, Intel, Coaching and Settings and the Today-to-History surface.
- [x] Intel renders a truthful empty state; no fabricated article fixtures.
- [x] History source surfaces separate Conversations, Recordings and Activity sections; existing session/activity persistence is read in place.
- [x] v0.3.2 Preview 1 APK built with embedded JS, package `com.mmg.field.dev`, versionCode 10, same development signer as v0.3.1 Preview 2; SHA-256 and artifact evidence are in `PROGRESS.md` and the versioned handoff.
- [ ] Physical Pixel: Today → Intel → Coaching → Settings → Today, repeat at least 20 times.
- [ ] Physical Pixel: leave screen during original recording playback and during voice preview; no fatal exception, leaked/overlapping audio or data loss.
- [ ] Physical Pixel: rapid tab switches, app background/reopen, offline mode and pre-existing saved recordings.
- [ ] Physical Pixel: confirm History shows saved recordings, transcripts, coaching, sync status, retry and delete; confirm activity remains account-scoped.
- [ ] Private conversations are not yet implemented; do not create fake conversation history. Cross-device continuity is not implemented.
- [ ] Investigate Android warning “Unsupported type for radius property: Null” with a device stack trace. Static source scan found no explicit null corner-radius styles; physical origin remains unresolved.

## Ari v0.3.3 adaptive appearance acceptance

- [ ] Light, Dark and System (default) modes follow OS changes without restart.
- [ ] Onboarding picker has previews and applies selection immediately; Settings exposes the same modes, optional high-contrast outdoor mode and reduced motion.
- [x] Source: Light, Dark and System (default) preferences persist; onboarding previews and Settings picker apply immediately; OS mode changes resolve through `useColorScheme`; native status/navigation bars and dialogs receive the selected appearance.
- [x] Source tests: theme mode parsing/resolution and semantic text/button contrast are covered; theme changes do not dispose the root audio lifecycle.
- [ ] Device: inspect all four destinations and all History sections in Light, Dark and System, including system-mode change without restart; test theme switching during recording and playback; verify daylight readability, safe areas and font scaling.
- [x] Source/release build: version 0.3.3 / Android versionCode 12 compiled from an isolated source copy; package and development signer verified; embedded Hermes bundle present. APK archived uniquely as `artifacts/releases/ari-v0.3.3-preview.1.apk` with matching SHA-256 file.
- [x] Design governance: all 13 approved-design-pack PNGs and its approval/provenance index reviewed; `DESIGN-SYSTEM.md` and `DESIGN-REFERENCES.md` map references to implementation phases. Reference media remain locally preserved and Git-ignored.
- [ ] Intel remains an honest empty state. No live attributable news feed, private conversation history, real AI classification/debrief, or PTT is claimed by these visual references.
- [ ] Device acceptance is still required; ADB had no attached device during this source/build pass. Do not treat successful compilation as physical acceptance.

## History segmented UI — v0.3.2 Preview 2

- [x] Source model order is Conversations, Recordings, Activity; Conversations is selected on each History open.
- [x] Header design is left back arrow, prominent History title and upper-right search, using safe-area insets.
- [x] Only the selected section is visible; all three section scroll views retain position while switching tabs.
- [x] Haptics honor the existing user preference; segment changes animate subtly.
- [x] Conversations is empty and does not create fixture records; New conversation explains that private conversations are not available.
- [x] Recordings preserve session rows and metadata, use chronological ordering, retain playback/transcript/coaching/status, and expose retry/delete through an overflow action.
- [x] Activity uses the existing account-scoped event rows in chronological order; search filters saved activity and recordings locally.
- [x] Switching History tabs pauses through the central player lifecycle owner; no tab owns or releases the native player.
- [ ] Device acceptance: visual review of safe area, pill spacing, contrast, touch targets, and smooth transitions.
- [ ] Device acceptance: repeat History segment changes 20 times, including switching during recording playback and voice preview; confirm no overlap, stale audio or released shared-object exception.
- [ ] Device acceptance: verify scroll position independently persists across section switching and saved user data remains unchanged.

## Ari v0.3.1 security and cloud integration source gate

### Verified in source/build

- [x] v0.3.0 APK preserved at `artifacts/releases/ari-v0.3.0.apk` before replacing build output; checksum recorded in PROGRESS.md.
- [x] Server fails closed for synthetic processing unless the server switch and development account allowlist agree with a token synthetic scope. Client header alone does not authorize processing.
- [x] Processing authorization is checked before upload scheduling, recovery, retry, R2/Gemini/TTS job stages; live processing remains disabled and live-enabled startup is rejected.
- [x] Expiring HMAC tokens, token-ID revocation foundation, account-scoped rate limits, metadata and size bounds are implemented and backend-tested.
- [x] Recording duration/local queue limits and AES-GCM finalize/verification/error handling are implemented. No plaintext upload occurs after encryption failure; error metadata is retained. Active native capture still uses Expo Audio's temporary plaintext file.
- [x] Service template and operator runbook describe isolated persistent storage and loopback-only API on 8787. No service, proxy, tunnel or external endpoint was activated.
- [x] Gemini unavailable configured models are excluded. Retry and grounded output validation tests pass; provider failures do not generate replacement content.
- [x] TypeScript passed; Jest 8 suites/16 tests; backend tests 11/11; Android JS export passed.
- [x] v0.3.1 APK compiled: `artifacts/releases/ari-v0.3.1.apk`, versionCode 9, package `com.mmg.field.dev`, signer continuity verified, SHA-256 recorded in PROGRESS.md.
- [x] Android launcher label is `Ari`; package ID and signer continuity are preserved.
- [x] Targeted key-pattern scan found zero credential-like source assignments, zero matches in APK JS bundle and zero matching paths in 10 reachable Git commits. Scan patterns are not a complete security audit.

### Not accepted / external gates

- [ ] A real callable Gemini model. Current `gemini-2.5-flash` returns HTTP 404 (“no longer available to new users”); suggested candidates timed out. Model discovery is not generation acceptance.
- [ ] Live synthetic audio transcription and transcript-grounded coaching from Gemini.
- [ ] R510 operator provisions Ari signing secret, isolated job directory and explicitly approved synthetic development account; no Ari service is deployed. Exact setup is in BACKEND-OPERATIONS.md.
- [ ] Review and approval for any HTTPS proxy/tunnel or external access.
- [ ] A complete physical device flow: native synthetic recording → encrypted queue → authenticated R2 upload/read-back checksum → real Gemini results → River speech → secure playback; no stage-complete pipeline is verified together.
- [ ] Physical v0.3.1 microphone, interruption, queue recovery, device playback, retention and deletion acceptance.
- [ ] No customer audio, paid service or live processing. These require separate approval and compliance review.

The source/build milestone is ready for physical review but **the v0.3.1 cloud acceptance gate is not met**. Do not proceed to v0.4 implementation until provider/backend and physical acceptance gates are resolved.

## Ari v0.4.0 Preview 1 — recording reliability source/build gate

- [x] Source: root recorder retained across internal tabs; AppState backgrounding checkpoints session metadata without intentionally stopping capture.
- [x] Source: explicit synthetic role-play consent, Android notification permission education, deliberate in-app stop confirmation, duplicate start/stop gate, 10-minute/14 MiB capture bounds and cross-tab active session indicator.
- [x] Source: interruption/status recovery path and per-account operation serialization for upload, retry and delete; regression tests cover state gate, lock behavior and cross-account separation.
- [x] Generated Android manifest has microphone foreground-service permissions and service type from Expo Audio SDK 54; app-private audio still requires post-capture encryption.
- [x] TypeScript passed; Jest 13 suites / 40 tests passed; backend tests 11/11 passed; Android Hermes export, isolated prebuild and Gradle release compilation passed.
- [x] v0.4.0 Preview 1 APK is archived uniquely as `artifacts/releases/ari-v0.4.0-preview.1.apk`, versionCode 13; checksum, package, label, embedded bundle and signer continuity are recorded in its handoff.
- [ ] Physical device: verify locked-screen and background capture, notification open/Stop action, interruptions, route changes, recovery, consent, meter/orb response, in-app stop, no overlapping sessions and retained data.
- [ ] Physical device: test all four tabs and segmented History during capture/playback; test no network, theme switching, playback and saved recordings without crash or data loss.
- [ ] Gemini live structured output and synthetic audio transcription: model discovery passed, but selected model generation timed out; no transcription/coaching pipeline acceptance.
- [ ] End-to-end native capture → authenticated upload → verified R2 → real Gemini intelligence → River debrief → secure playback remains unverified. No backend service was deployed or externally exposed.
- [ ] Physical acceptance has not been performed; no ADB device was attached. v0.3.3 physical appearance acceptance remains pending independently.

## Ari v0.3.0 cloud intelligence acceptance

- [x] Preserve v0.2.0 binary before changing build output. Archive copy: `artifacts/releases/ari-v0.2.0.apk`.
- [x] API uses scoped 8-hour HMAC JWTs; account scope comes only from the verified token. All routes are authenticated and the service defaults to loopback binding.
- [x] New captures require explicit synthetic role-play confirmation. Existing pre-v0.3 sessions are tagged unverified and cannot enter the cloud queue.
- [x] Local queued audio uses account-keyed AES-256-GCM with recording/account AAD; SQLite stores attempts, retry times and checksums. Resume reconciles upload acknowledgment before deleting local ciphertext.
- [x] Backend verifies client SHA-256, R2 write checksum and downloaded object checksum before returning acknowledgment. Jobs use atomic, permission-restricted persistent JSON and restart recovery.
- [x] Gemini fallback and bounded 503 retries, schema validation, transcript segment timing, quote-grounded coaching and rejection of unsupported outputs are implemented.
- [x] River is the development TTS fallback. Preview objects are checksum verified and cached in private R2; generated speech and originals use short-lived signed URLs.
- [x] Activity polls upload/processing status and presents transcript, segments, strengths, weaknesses, objections, coaching evidence, original audio and spoken debrief. Authenticated delete and retention cleanup are implemented.
- [x] Voice selection is available during onboarding and in Settings. Sia remains the intended production default; server availability defaults to verified River for development; preferences/speed persist per account.
- [x] Synthetic automated coverage: backend Node tests and mobile Jest include auth/account isolation, checksum handling, idempotency, retries, restart recovery, no fabricated intelligence, and encryption integrity.
- [x] v0.3.0 Android release APK compiled locally with the embedded JavaScript bundle. `aapt` reports package `com.mmg.field.dev`, version `0.3.0`, versionCode `8`. APK SHA-256: `5ad0305959ec4ab31e8d78468700f5360d9eae0bba92ac57680371e89441f769`.
- [x] Existing development signer is preserved: new APK and archived v0.2.0 signer certificate SHA-256 both equal `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. Archived v0.2.0 APK checksum remains `fb5fdc3e8b0c2446e61b3f2b94b1668449630ec3911b05d63c17b7c4d980dc6a`.
- [ ] Add `ARI_API_TOKEN_SECRET` (32+ random characters) and a persistent writable `ARI_JOB_DIRECTORY` to the protected R510 backend environment. Existing provider keys remain backend-only.
- [ ] Start Ari API behind the R510 HTTPS reverse proxy and issue an eight-hour token for the app account using `npm run api:token -- local-dev-account`; paste URL/token in Settings.
- [ ] Gemini’s most recent live generation returned HTTP 503. Only mocked fallback/recovery is verified; no successful live transcription/coaching/debrief pipeline is claimed yet.
- [ ] Install v0.3.0 on Pixel and verify synthetic upload, R2 checksum receipt, live Gemini output, River TTS, signed playback, offline retries and deletion. Do not use customer recordings. This source pass did not install on a device.

### Phase 2 source/build status — 2026-11-28

- [x] TypeScript check and Jest: 7 suites / 14 tests pass.
- [x] v0.2.0 Android release APK evidence is retained above as the archived baseline. Current v0.3.0 artifact metadata and signing evidence are recorded in the v0.3 section above.
- [x] Expo Audio recording control, amplitude metering, elapsed display, stop/finalize, background interruption handling, SQLite session metadata, Activity local playback UI, and persisted account-scoped voice/speed controls are present in source.
- [ ] Physical device acceptance of permission prompt, microphone capture, amplitude response, interruption recovery, and playback.
- [x] App-to-backend authenticated transport, durable encrypted upload queue, checksum-verified R2 acknowledgement, and local deletion after verified upload are implemented and mock-tested.
- [x] Restart-safe server job queue and client status polling are implemented and mock-tested. R510 service/API deployment is still pending.
- [ ] Successful Gemini transcription/coaching and complete River debrief stored/played from R2. Latest live Gemini generation returned HTTP 503; no transcript or coaching was fabricated.
- [x] Voice preview playback/cache and onboarding voice picker are implemented against the authenticated server voice catalog.
- [x] APK signer continuity against archived v0.2.0 certificate is verified as recorded in the v0.3 section above.

## v0.5.0 Conversation Intelligence source verification (2026-11-28)

- [x] `npm run typecheck` passed after schema/provider/audio-range changes.
- [x] Jest: 13 suites / 41 tests passed, including root-owned range playback and released-player lifecycle regression.
- [x] Backend tests: 14 tests passed, including Gemini timeout/fallback, validated classification/evidence, local Whisper contract, job persistence, speech-only retry and authorization.
- [x] Actual short synthetic local transcription benchmark: faster-whisper tiny.en CPU int8/two threads, 36.32s speech, 8.997s inference, 3.7% WER, 334.6 MiB peak RSS; speaker labels remain unknown.
- [x] Actual Node-to-Python local Whisper adapter emitted timestamped English segments and removed temporary audio after normal completion.
- [ ] Live Gemini audio transcription, structured analysis/classification or coaching. Discovery GET succeeded earlier; bounded 20-second generation probe timed out without HTTP response; prior synthetic audio/structured calls timed out at 45 seconds.
- [ ] Complete live R2→Gemini→ElevenLabs River→private audio→mobile streaming pipeline. Backend is disabled and no approved development account is provisioned.
- [ ] Physical device acceptance of evidence range seeking, generated audio playback and daily-debrief display. The operator confirmed v0.4.0 screen-off recording and persistent notification presence; notification tap/Stop action and this new UI/player behavior were not retested in this pass.
- [ ] Manual title correction, outcome/category filters, indexed training library, and sequential spoken narration plus original-audio debrief remain incomplete.

This source pass does not constitute live-cloud or physical-device acceptance. Synthetic role-play only; no customer conversation was used.

### v0.5.0 Preview 1 build verification (2026-11-28)

- [x] TypeScript passed; Jest 13/13 suites and 41/41 tests passed; backend tests 15/15 passed; Android JS export passed; `git diff --check` passed.
- [x] Isolated Android release build passed. APK identity is Ari / `com.mmg.field.dev` / version 0.5.0 / versionCode 14; embedded bundle exists; signer fingerprint matches v0.4.0 Preview 1; archive SHA-256 sidecar verifies.
- [x] Synthetic local Whisper test produced seven timestamped English segments and explicit Unknown speaker values for the 36.32-second test clip. The measured standalone run had 3.7% WER against its generated script; this is not a field/noise benchmark.
- [ ] Physical v0.5 device acceptance not performed. Do not infer audio range seeking, processing poll UX, notification actions, or background recording from this compilation. Prior v0.4 screen-off recording and notification presence were operator-reported only; notification tap/Stop action still needs physical verification.
- [ ] Gemini generation and complete authenticated R2→Gemini→River→private playback flow remain unverified. Backend remains inactive and synthetic-only authorization is not provisioned in a running service.

### v0.6.0 Preview 1 — Intel and intelligence source acceptance

- [x] Feed smoke fetched real public articles during the test run from TechCrunch (20), Broadband Breakfast (15) and NASA (10), for 45 parsed articles total; publisher, canonical source URL, publication date, source ID and category were present in the output. Counts are time-sensitive.
- [x] Backend research tests cover RSS/Atom parsing, DTD/entity rejection, future/missing dates, tracking-query canonicalization, private IP/IPv4-mapped IPv6 blocking, off-allowlist redirect blocking, deterministic ranking, category/negative feedback, offline cache, preference/action persistence, account isolation, authenticated API behavior and idempotent timezone scheduler writes.
- [x] Mobile tests cover deterministic cached article ranking and validation of canonical/article/image URLs; theme/accessibility and navigation/audio lifecycle suites remain part of the full Jest run.
- [ ] Provider-generated Intel summary, article Q&A, spoken story/briefing, unattended research job execution, local news and official enterprise news. These are not fabricated or exposed as working features.
- [ ] v0.5 actual synthetic recording → Whisper → structured analysis → evidence playback → River narration pipeline. Prior Whisper transcription is real evidence; Gemini generation and local Qwen3 4B/14B reasoning probes did not yield a completed analysis. No conversation was fabricated.
- [ ] API service activation and physical-device v0.6 acceptance. Public-feed smoke validates server-side source retrieval only; do not infer device connectivity, playback or deployed backend functionality.

### v0.6.0 Preview 1 build and artifact verification

- [x] TypeScript passed; Jest 14 suites / 44 tests passed; backend Node tests 21/21 passed; real RSS smoke fetched 45 articles across all three sources; `git diff --check` passed.
- [x] Android release build succeeded from an isolated source copy; Android JS export succeeded offline. `aapt` verified Ari / `com.mmg.field.dev` / 0.6.0 / versionCode 15. Embedded application bundle is 3,105,808 bytes. Signer SHA-256 matches the v0.5.0 Preview 1 archive. APK SHA-256 sidecar verifies.
- [x] Unique APK and sidecar are archived under `artifacts/releases/ari-v0.6.0-preview.1.apk` and `.apk.sha256`; no prior artifact was overwritten.
- [ ] No APK installation or physical-device acceptance was performed. Screen appearance, navigation, account switching, offline Intel, image/source presentation and recording stability must be tested on Pixel before acceptance.
- [ ] No commit or GitHub release was created from this workspace. Local branch `main` is dirty and `.git` is read-only; exact APK-to-commit correspondence is unverified. The remote source line is separately ahead; reconcile with Work before staging or publishing.
- [ ] Dedicated secret scanners and full history scan were unavailable/not run. Targeted source/APK-bundle credential-pattern checks reported no matches; this is a limited scan only.

### Ari v0.7.0 Preview 1 — partial checkpoint (2026-11-29)

- [x] `npm run typecheck`; 46/46 mobile Jest tests; 28/28 backend tests; `git diff --check`.
- [x] Android JS export and isolated Android release build; `aapt` package/version/label and `apksigner` continuity verified; APK bundle presence verified; SHA-256 sidecar verified.
- [x] Real-source RSS ingestion smoke: 45 articles across TechCrunch, Broadband Breakfast and NASA.
- [x] Explicit reasoning default fails closed to unavailable; no canned response presented as AI.
- [ ] Live Gemini structured reasoning and a complete recording-to-coaching pipeline; local CPU models failed latency/quality criteria.
- [ ] Publisher image permission review. Current registry policy disables all publisher image use.
- [ ] Pixel recheck of final archive's Today disclaimer/dock clearance; test small displays, landscape, split screen, font scales 125–200%, themes, all tabs/history sections, audio lifecycle, recording and background notification actions.
- [ ] iOS build/device checks; commercial licensing and enterprise multi-tenant features remain architecture/documentation foundations only.
- [ ] Source checkpoint reconciliation/publication is separately coordinated. Workspace is dirty; `.git` was not written; APK correspondence to an exact commit is unverified.

### Ari v0.7.0 Preview 1 — final packaging and Pixel checks (2026-11-29)

- [x] Release APK packaging succeeded from the isolated workspace; manifest reports `com.mmg.field.dev`, version `0.7.0`, versionCode `16`; Android bundle is embedded; signer SHA-256 matches the preserved earlier candidate; archived APK checksum sidecar verifies.
- [x] `npm run typecheck`, Jest 46/46, backend tests 28/28, and `git diff --check` passed (74 automated tests).
- [x] Pixel 11 physical check at 1080×2424 px / 420 dpi / font scale 1.0: Today synthetic-only disclaimer remains visible above the dock; Intel topic labels are complete; article detail actions Save, Follow topic and Not interested are readable; the final feed item and publisher section can be scrolled fully above the navigation dock. APK installed with `adb install -r`; app data was not cleared.
- [ ] Small-device, landscape, split-screen/tablet, 125–200% font scale, light/system theme, all History sections, recording/background lifecycle and notification actions are not physically verified by this checkpoint. The device screenshot check is not a substitute for the full responsive matrix.
- [ ] Gemini/local reasoning and complete recording-to-coaching pipeline are not verified. Publisher image permissions remain disabled. iOS, enterprise licensing and multi-tenant runtime are not implemented/verified.
- [ ] No Git commit or GitHub publication from this workspace. APK-to-commit correspondence is unverified.
### Ari v0.8.0 Preview 2 checkpoint (2026-11-29)

- [x] TypeScript validation and Android JS export.
- [x] Mobile tests: 46 passed; backend tests: 40 passed, including cloud-provider capability and closed-gate smoke tests.
- [x] Isolated Android release compilation; APK package, label, versionCode 18, embedded bundle, SHA-256 and signer continuity verified.
- [x] Pixel in-place install without clearing app data; limited launch/screen spot-check at 1080×2424, 420 dpi, font scale 1.0.
- [x] Pixel app-drawer search confirmed gold four-point star icon and exact “Ari Ai” label.
- [ ] Full responsive/scroll clearance, accessibility, light appearance, launcher drawer icon, recording, playback and all History acceptance are still pending.
- [ ] Cloud provider smoke test and real reasoning/transcription/coaching pipeline. Default server authorization gates are closed; smoke command made no network requests.
- [ ] Full synthetic-only recording-to-coaching/debrief flow and live provider verification. This is a partial development checkpoint, not a live intelligence release.
- [ ] Git source checkpoint and exact APK-to-commit provenance; workspace remains dirty and Git was not written.
