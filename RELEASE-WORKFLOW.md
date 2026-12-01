# Ari release workflow — Android, iOS, Core and Web

Current cloud-inference and cost-authorization requirements are in `AI-PROVIDER-STANDARD.md`. Record actual provider evidence and distinguish live requests from mocks; no live provider calls may incur unapproved costs. R510 local model experiments are not part of release acceptance. Use `BRAND-STANDARDS.md` when validating Ari Ai launcher identity.

This policy applies to every Ari Android, iOS, Core and Web release, preview and stable. A development build is always a prerelease. Do not release an artifact whose source association or contents cannot be verified.

## Cross-product immutable identity

Published tags, releases, assets, packages and deployed build identities are immutable. Never move an existing tag, replace an asset, or publish different bytes under an existing identity. If a build changes, create a new revision and unique filename/tag. Do not rebuild solely to publish source or documentation.

- **Android/iOS:** preserve the binary identity requirements below, including native build number, signer identity, exact source commit, timestamp, size, SHA-256, tests and device acceptance.
- **Core:** identify the service/API version, exact source commit, deployment/build timestamp, deployable artifact or image digest where applicable, configuration schema/migration, tests, health and rollback evidence. Never publish secrets or environment files.
- **Web:** identify the app version, exact source commit, build/deployment identity and timestamp, artifact/deployment URL, integrity hash where available, tests and known limitations. Do not overwrite a published deployment identity; use a new immutable deployment/revision.

Every release description must name its recommended downloadable/deployed build and the matching checksum or immutable deployment identity. Verify pushed commits and remote artifacts after publication. For downloadable files, retrieve the remote file and confirm byte size and SHA-256. Never claim dirty-worktree artifacts correspond exactly to a clean commit.

## Immutable artifact identity (Android and iOS)

Every published binary is immutable and identified by platform, application version, native build number, exact source commit, build timestamp, artifact filename, byte size, SHA-256, signing identity, automated test results and physical acceptance results. Store these values in the version-specific handoff and release description. For iOS, include the bundle identifier, `CFBundleVersion`/build number, signing team/certificate identity (never private material), and archive/IPA identity as applicable.

Never replace or overwrite a published APK, IPA, archive or other release binary under the same identity. If a rebuild yields a different checksum, preserve the earlier file and assign a distinct build revision/native build number and unique artifact filename before publication. Never move an existing tag or silently replace a release asset. The release description must clearly name the recommended downloadable artifact and state its matching SHA-256 checksum.

After publication, download every remote binary and checksum file, verify exact size and SHA-256 against the reviewed local artifact, and record the result. A successful upload command alone is not integrity verification. Apply identical immutability and verification rules to Android and iOS.

## Required release bundle

For version `X.Y.Z` (and any preview suffix), preserve unique, versioned copies of:

1. `ari-vX.Y.Z[-preview.N].apk`
2. `ari-vX.Y.Z[-preview.N]-DEVELOPMENT-HANDOFF.md`
3. `ari-vX.Y.Z[-preview.N].apk.sha256`
4. GitHub release notes containing the complete sanitized handoff report, plus a short top summary if useful.
5. The exact Git source commit from which the APK was built.

The handoff reports test results, physical-device acceptance, known limitations, provider results and blockers. Mark mock results and live provider results separately. State “not tested” where appropriate. Never imply that compilation is device acceptance.

## Source and build integrity

1. Verify branch and remote state; inspect all staged and unstaged changes, ignored native configuration and generated files. Confirm platform/version/native build number and ensure no published artifact already owns that identity.
2. Finish code and docs, run typecheck, all automated tests, required provider checks and security review. Record exact commands and outcomes.
3. Commit the complete source checkpoint and verify the commit exists on the intended remote branch. Do not include provider credentials, local environment files, customer data, signing private keys or generated local state.
4. Build from a clean checkout/worktree at that commit. Record the commit hash, version, build command/environment and artifact path. If building from a dirty tree, do not claim exact correspondence or publish a commit-linked release; first make a verified source commit and rebuild.
5. Verify APK package, version, versionCode, application label, signer continuity and embedded application bundle. For iOS, verify bundle/version/build number, archive/IPA contents and signing identity. Calculate SHA-256, record file size and build timestamp, and compare the archived artifact byte-for-byte with the reviewed build output.
6. Refuse to overwrite any existing archive, report, checksum, tag or release. Choose a new unique version/preview/build-revision identifier and native build number if an asset already exists or a rebuild differs.

## Sanitization and scan gate

Before archive and again before publication, review the complete handoff and release-note text for API keys, passwords, bearer tokens, JWTs, signing private material, private customer data and sensitive infrastructure details (private hostnames/IPs, internal paths, access policy specifics and tunnel/proxy configuration). Redact details that do not belong in a public release note while preserving truthful technical results. Provider names/model IDs and sanitized HTTP status/error summaries may be included when safe. Do not include credential values or test payloads containing personal data.

Scan current source and all reachable Git history with a secret scanner; inspect the APK and embedded JavaScript bundle as well. Record the scanner/tool and scope, exclusions, findings and limitations. A pattern scan is not represented as exhaustive if the dedicated scanner did not finish. If a potential secret appears, do not publish; investigate exposure and follow the credential owner’s rotation process.

## Local archive and checksum

From the repository root, after verifying the versioned file names do not already exist:

```sh
set -eu
version='0.3.1-preview.1'
apk="artifacts/releases/ari-v${version}.apk"
report="artifacts/releases/ari-v${version}-DEVELOPMENT-HANDOFF.md"
checksum="artifacts/releases/ari-v${version}.apk.sha256"
test ! -e "$apk" && test ! -e "$report" && test ! -e "$checksum"
install -m 0644 /path/to/verified.apk "$apk"
install -m 0644 /path/to/sanitized-handoff.md "$report"
(cd artifacts/releases && sha256sum "ari-v${version}.apk" > "ari-v${version}.apk.sha256")
sha256sum -c "$checksum"
```

Use actual tested version names; the sample is illustrative. Keep APKs out of ordinary source commits unless repository policy explicitly changes; upload them as release assets. A version-specific report/checksum may be committed if sanitized. Never overwrite an existing archive.

## GitHub prerelease publication

After the source commit is pushed and its relationship to the build has been verified, inspect remote tags and releases for collisions. Prepare release notes from the complete sanitized version-specific report. Then, only in an authorized release operation:

```sh
git tag -a "v${version}" -m "Ari ${version}"
git push origin "v${version}"
gh release create "v${version}" \
  "$apk" "$report" "$checksum" \
  --prerelease \
  --title "Ari ${version}" \
  --notes-file "$report"
```

Use a new preview tag for each prerelease. Never force-push, replace an existing tag/release or silently edit an existing published artifact. Download remote release assets after creation and verify their sizes and checksums against local artifacts. Ensure the release description identifies the recommended downloadable build and matching checksum. If Git or GitHub writes are unavailable, stop before publication and provide exact operator commands plus the sanitized, reviewable bundle.

## Acceptance record

The release report must state:

- App version, Android versionCode, package, label, signer-continuity result, APK size and SHA-256.
- Platform, native build number, UTC build timestamp and exact artifact filename/byte size. iOS reports identify the signing team/certificate without disclosing private material.
- Recommended downloadable artifact and its corresponding checksum.
- Remote post-publication download, size and SHA-256 verification result.
- Source commit and whether exact APK-to-source correspondence was verified.
- TypeScript, automated unit/integration/security test counts and outcomes.
- Actual live provider results distinguished from mocked adapters/tests.
- Physical-device model/test result or explicit pending status.
- Security scan tool/scope/results and its limitations.
- Known limitations and unresolved blockers.
- Explicit confirmation that no secrets, customer information or sensitive infrastructure detail is in public notes/assets.
