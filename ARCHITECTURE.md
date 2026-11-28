# MMG Field architecture

MMG Field is an independent React Native + Expo + TypeScript application. The first release establishes a durable native shell before audio, location or external AI providers are introduced.

## Runtime layers

```text
Expo Router shell
  ├─ Bootstrap state machine (always renders a recoverable screen)
  ├─ Feature UI (Today, Activity, Coaching, Settings)
  ├─ SQLite local store (schema migrations + account-scoped rows)
  ├─ SecureStore session boundary
  └─ Outbox/sync coordinator (idempotent event delivery)

Future, gated layers:
  Native audio/location modules → provider-independent intelligence worker
  Typed policy-checked tools → dedicated MMG API/PostgreSQL/PostGIS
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

## Shared intelligence engine

Talk, Actions, Brief, Intel and Coach will consume authorized context from one engine. The modular workflows, connector grants, approval boundaries and prospective data schemas are specified in [Intelligence architecture](INTELLIGENCE-ARCHITECTURE.md).

## Phase 2 audio implementation status

Today now uses Expo Audio capture with explicit permission, live metering, a visible start/stop control, interruption capture and local native playback. Finalized files are indexed by account in SQLite; Activity shows duration and the real queued/interrupted state. The backend processing function persists job state, uploads R2 objects and performs Gemini transcription/analysis with bounded exponential retry on HTTP 503.

The mobile queue is local and durable, but the authenticated upload API/handshake is not connected yet. Therefore local audio is retained and sessions remain queued; the app must not mark cloud acknowledgement or discard pending files. Local demo identity does not authorize backend processing.
