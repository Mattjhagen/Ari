# MMG Field agent guide

## Mission

Build MMG Field as an original AI-native field-sales companion. The representative sells; Field listens, understands, organizes and coaches.

## Guardrails

- This repository is independent from MMG-Recovery. Do not import its application template or mutate it.
- Reference repositories are architectural evidence only. Do not copy proprietary code, assets, prompts, credentials or endpoints.
- Never enable real customer recording, external AI processing, production CRM writes, continuous location collection, paid services or production deployment without explicit authorization.
- Keep the Android package `com.mmg.field.dev` distinct from existing MMG applications.
- Preserve offline access boundaries: cached state may improve resilience, never bypass authorization or session expiry.

## Engineering loop

1. Keep the root navigator visible in every bootstrap state.
2. Make persistence and sync behavior deterministic and idempotent.
3. Prefer small typed modules with tests over broad framework adoption.
4. Run `npm run typecheck` and `npm test` before handing off changes.
5. Record evidence and blockers in `PROGRESS.md`.
