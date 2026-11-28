# MMG Field architecture

Ari (MMG Field) is an independent React Native + Expo + TypeScript application. It has a native shell and a synthetic-only audio pipeline under development; live customer processing remains disabled.

## Runtime layers

```text
Expo Router shell
  ├─ Bootstrap state machine (always renders a recoverable screen)
  ├─ Primary navigation (Today, Intel, Coaching, Settings)
  ├─ Today → History hub (Conversations, Recordings, Activity)
  ├─ SQLite local store (schema migrations + account-scoped rows)
  ├─ SecureStore session, API-token and AES key boundary
  └─ Encrypted audio queue and authenticated retry coordinator

Backend (not deployed): loopback Node API :8787 → authorization → persistent JSON jobs
  ├─ private R2 adapter → read-back checksum verification and expiring signed reads
  ├─ Gemini adapter → validated transcript and evidence-grounded coaching
  └─ ElevenLabs adapter → server-approved voice and private debrief audio
```

## Bootstrap contract

`initializing → migrating_database → restoring_session → signed_out | authenticated | offline_limited | recoverable_error`.

Every state has visible UI. Remote config is advisory and cannot grant permissions. The app ships with a safe default config and only accepts a validated cached config.

## Local data

SQLite stores migrations, profile cache, config cache, work sessions, activity events and outbox entries. Session material is kept in SecureStore under an account-specific key. Audio files and future native artifacts are intentionally not part of Phase 1.

## Reference-informed decisions

- Super Ivy: modular workflows and an expressive assistant surface, implemented originally here.
- Siro: Expo/Hermes-friendly cross-platform foundation and non-blocking update concepts.
- Pronto: separate durable writes from realtime delivery; realtime is never authoritative.
- Flipboard: bundled defaults and configuration-driven startup resilience.

Observed bundle inventories are evidence of presence, not proof of runtime behavior.

## Phase 1.5 interaction boundary

`MotionProvider` is mounted once below the root shell and owns the only Accelerometer subscription. It waits for the system reduced-motion preference, checks sensor availability, serializes start/stop races with a generation token, removes the listener on background/unmount, and resets shared parallax values when disabled. `GoldParticleBackground` and `ParticleOrb` consume the same shared values; both cancel Reanimated loops when inactive, reduced, or preference state is not ready.

Ambient rendering stays above bootstrap/auth/tab content through the root transparent shell. The orb is a deterministic Fibonacci-sphere point cloud projected with depth shading in native `react-native-svg` and animated with Reanimated. Ambient count adapts to viewport area and the persisted low/medium/high intensity setting; this is a density heuristic, not a device benchmark.

Appearance storage is validated on read, serialized through a write queue, and rolls back failed writes while exposing a recoverable error. Switches are native `Switch` controls with accessible labels and state.

## Navigation and history

The four primary destinations are Today, Intel, Coaching and Settings. Activity is a section in the dedicated History hub opened from Today’s clock. History uses a safe-area-aware header and persistent horizontal pill navigation for Conversations, Recordings and Activity; Conversations is the entry selection. Only the selected section is visible, each section retains its scroll state, and section changes pause the root-owned player through its lifecycle API without releasing it. Search filters locally available recordings/activity. Existing account-scoped SQLite events and recordings are read in place and are not rewritten or discarded. History separates private Ari conversations, employer-authorized sales recordings and work activity. Private conversation history is future durable account-scoped functionality and is never populated with fixtures. Long-term personal memory is separate, linked only through explicit authorized context and user controls. Intel presents an honest empty state until real attributable sources are connected.

## Audio playback ownership

The root `AudioPlaybackProvider` is the sole owner of one Expo Audio hook-managed player. Feature components own playback requests by stable account/session keys, not native player objects. Request resolution is abortable, generation-checked before native calls, and invalidated when an owner unmounts or navigation changes. Feature teardown may cancel pending work and request an owner-scoped pause while the root remains mounted; provider teardown never calls `pause`, `remove`, `release`, `replace` or `seekTo` on the hook-managed object. Expo's hook owns native release. Unit regressions simulate `ERR_USING_RELEASED_SHARED_OBJECT`; physical navigation-loop acceptance remains a separate device gate.

## Adaptive appearance direction

The current appearance implementation only persists particle, motion, haptic and Today-card preferences; it does not yet implement Light/Dark/System themes. The approved design calls for a centralized semantic-token theme provider with Light, Dark and System (default), live OS preference updates, immediate onboarding previews, Settings controls, optional outdoor contrast and reduced motion. Theme colors must meet WCAG AA text contrast, preserve dynamic type, adapt particles and avoid color-only status cues. Switching themes must not remount or interrupt the active recorder or root-owned audio player. This is roadmap scope after the P0 lifecycle acceptance.

## Shared intelligence engine

Talk, Actions, Brief, Intel and Coach will consume authorized context from one engine. The modular workflows, connector grants, approval boundaries and prospective data schemas are specified in [Intelligence architecture](INTELLIGENCE-ARCHITECTURE.md).

## Phase 2 cloud intelligence boundary

New native recordings require an explicit synthetic role-play confirmation. Audio is encrypted with per-account AES-256-GCM keys in SecureStore, with account and recording identifiers bound as AAD. The v2 SQLite migration marks pre-v0.3 sessions `unverified`; the queue will not upload those legacy sessions.

The Android client stores the backend URL and short-lived API token in SecureStore. The API validates an HMAC token, expiry, audience, scope and token ID; account scope comes from its subject. A server-configured revocation list is checked on every request. Synthetic upload requires a synthetic token scope, approved account allowlist and server enable switch; a client header alone cannot authorize work. Live processing requires separate server authorization, and startup currently rejects live-enabled configuration. Account request limits, upload limits and recording metadata bounds are enforced. API binds only to loopback; remote proxy/tunnel access requires separate approval.

The mobile queue serializes foreground/network retries, bounds local storage and duration, encrypts finalized audio with per-account AES-256-GCM, hashes upload content with SHA-256 and checks the receipt. Encryption uses a temporary incomplete file, verifies decryption before final rename, and removes source plaintext only after success. On encryption failure it removes staged plaintext and retains session metadata with an error state. Expo Audio still creates a temporary plaintext source while capture is active; a native encrypted streaming writer is a remaining security improvement. Startup cleanup removes only Ari-derived temporary cache files and incomplete Ari encryption writes, never arbitrary files.

Backend jobs are atomically replaced JSON records under external `ARI_JOB_DIRECTORY`, with mode 0700 directories and mode 0600 files. Startup recovery and retries filter through current authorization. Provider calls recheck authorization before each stage. Gemini uses configured callable candidates and bounded 503 retries; known account-unavailable identifiers are excluded. Transcript segments, timestamps, quote evidence, leads, callbacks and coaching are validated before persistence. River synthesis occurs only after real analysis succeeds and generated audio is stored with an R2 checksum. Signed playback links expire after three minutes. Deletion removes cloud objects and job content; retention cleanup runs every six hours. JSON persistence is a single-host file queue, not a multi-instance transactional database.

Local demo authentication alone is not cloud authorization. The app requires an account-matching eight-hour token minted on the backend. Provider credentials are loaded only from protected backend configuration. The API will not start without `ARI_API_TOKEN_SECRET` (at least 32 characters), an external private job directory, synthetic processing enablement and an explicitly approved development account; it also refuses live-enabled startup. No provider keys are in Expo public configuration.

### Current v0.3 boundaries

- API, worker, queue, Settings panel, onboarding voice selector, voice registry and preview cache have automated test coverage; this is not live pipeline acceptance.
- Gemini discovery found 49 `generateContent` candidates. Configured `gemini-2.5-flash` returned HTTP 404: provider said it was no longer available to new users. Minimal requests to suggested newer IDs timed out. No callable model or live transcript/coaching is verified.
- v0.3.1 uses Android versionCode 9 and keeps package `com.mmg.field.dev`; verify signer continuity against archived v0.3.0 after build.
- R510 service deployment, token provisioning, HTTPS approval, a callable Gemini model, physical upload/recovery/playback and real synthetic end-to-end processing remain open.
