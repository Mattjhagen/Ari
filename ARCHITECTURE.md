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
