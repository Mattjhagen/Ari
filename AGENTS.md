# MMG Field agent guide

## Mission

Build MMG Field as an original AI-native field-sales companion. The representative sells; Field listens, understands, organizes and coaches.

## Guardrails

- This repository is independent from MMG-Recovery. Do not import its application template or mutate it.
- Reference repositories are architectural evidence only. Do not copy proprietary code, assets, prompts, credentials or endpoints.
- Never enable real customer recording, external AI processing, production CRM writes, continuous location collection, paid services or production deployment without explicit authorization.
- Keep the Android package `com.mmg.field.dev` distinct from existing MMG applications.
- Preserve offline access boundaries: cached state may improve resilience, never bypass authorization or session expiry.
- Keep live processing disabled until a separate authorization and compliance review. Synthetic jobs require server-side enablement, an approved account allowlist and a scoped, expiring token; client headers are not authorization.
- Never print or commit protected provider credentials. Use backend-only configuration and synthetic test content.
- Do not start later Ari roadmap phases while the v0.3.1 cloud security gate is open. Phase 1.5 remains at its Pixel acceptance gate.
- Do not deploy or expose the Ari API through a proxy or tunnel without explicit approval. Do not alter unrelated R510 services.
- Preserve the existing development package, signing continuity and local application data; archive an APK before changing build output.
- Every APK release must follow `RELEASE-WORKFLOW.md`: include a versioned APK, version-specific sanitized handoff, SHA-256 file, complete handoff-based release notes, source commit, test results, device acceptance state and limitations. Development builds are prereleases.
- Never overwrite an existing versioned APK, report, checksum or GitHub release. Verify credentials, tokens, signing private material, customer data and sensitive infrastructure are absent before publication.
- Do not claim exact APK-to-source correspondence unless the APK was built from the named clean source commit and its artifact checksum and build provenance were verified.
- Treat `branding/references/` as Ari's permanent local visual-reference library. Before implementing or redesigning a screen, consult its matching entry in `DESIGN-REFERENCES.md` and the image's approval status in `branding/references/approved-designs/REFERENCE-INDEX.md`. Consult `DESIGN-SYSTEM.md` for shared tokens and patterns.
- Distinguish approved design targets from existing APK screenshots, unverified library mockups, illustrative static recreations, and third-party inspiration. A visual reference is not evidence that its feature exists or that sample content is real. Do not reproduce fictional news, recordings, conversations, metrics, citations, dates, or provider results.
- Preserve reference images and recordings unchanged. `branding/references/` is excluded from Git; do not add reference media to source checkpoints, APKs, handoffs, or GitHub releases without operator review. Use third-party applications only for behavioral or aesthetic inspiration; never copy their proprietary assets, code, text, prompts, or branding.
- When new targets or approval decisions arrive, update `DESIGN-SYSTEM.md` and `DESIGN-REFERENCES.md`; keep historical screenshots so Ari's visual evolution remains reviewable.

## Engineering loop

1. Keep the root navigator visible in every bootstrap state.
2. Make persistence and sync behavior deterministic and idempotent.
3. Prefer small typed modules with tests over broad framework adoption.
4. Run `npm run typecheck` and `npm test` before handing off changes.
5. Record evidence and blockers in `PROGRESS.md`.
6. For backend changes, test account isolation, fail-closed provider authorization, request bounds, retry and persistence recovery.
