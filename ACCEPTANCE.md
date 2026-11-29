# MMG Field Phase 1 acceptance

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
