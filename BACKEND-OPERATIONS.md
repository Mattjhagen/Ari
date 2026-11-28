# Ari backend operator preparation

This is a preparation guide only. No R510 service, reverse proxy or tunnel has been created or started by this change. Keep the API on loopback until the operator separately approves remote exposure.

## Runtime contract

- Node service: `/opt/ari/current/backend/server.mjs`
- Bind: `127.0.0.1:8787` (the backend rejects non-loopback binds)
- Protected environment: `/etc/ari/backend.env`, readable by root and the dedicated `ari` service group
- Persistent state: `/var/lib/ari/jobs`, owned by `ari:ari`, mode `0700`; job files are mode `0600`
- Unit template: `backend/deploy/ari.service.example`
- API token lifetime: eight hours. Token IDs can be revoked with `ARI_REVOKED_TOKEN_IDS` followed by a service restart.
- Development audio accepts only synthetic uploads from a token whose account has `recordings:synthetic`, appears in `ARI_SYNTHETIC_ACCOUNT_IDS`, and has synthetic processing enabled. Live jobs require the separate live switch and allowlist; the current server startup intentionally rejects live processing.

## Protected configuration inventory

The backend reads the protected environment file; these values must never be copied to Expo public config, app source or the APK. Existing provider credentials remain at `$HOME/.config/ari/backend.env`; the Ari operator copy is `/etc/ari/backend.env` with root ownership and Ari-group read access.

- R2: `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET` (default `ari-audio`).
- Gemini: `GEMINI_API_KEY`, plus `GEMINI_MODEL` and optional `GEMINI_FALLBACK_MODELS` only after those model IDs successfully generate under this account.
- ElevenLabs: `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, and the server-controlled `ARI_AVAILABLE_VOICE_IDS` / `ARI_DEVELOPMENT_VOICE_ID`.
- LiveKit: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET`. Token generation does not activate client media or PTT.
- Ari service authorization/state: generated `ARI_API_TOKEN_SECRET`, `ARI_JOB_DIRECTORY`, `ARI_SYNTHETIC_PROCESSING_ENABLED`, `ARI_SYNTHETIC_ACCOUNT_IDS`, `ARI_LIVE_PROCESSING_ENABLED=false`, `ARI_LIVE_ACCOUNT_IDS` empty, rate and upload limits, retention and storage cap.

Groq is optional/deferred and not needed for the current Gemini path. Do not broaden provider permissions or purchase services to resolve a failure.

## One-time secure host preparation

Run as an operator on the R510 after arranging the isolated `ari` service account. These commands do not expose secret values in output and do not activate the service:

```sh
sudo install -d -o root -g ari -m 0750 /etc/ari
sudo install -d -o ari -g ari -m 0700 /var/lib/ari/jobs
sudo bash -eu -c '
  source=$1
  target=/etc/ari/backend.env
  if [ -f "$target" ] && grep -q "^ARI_API_TOKEN_SECRET=." "$target"; then
    echo "A non-empty Ari signing secret already exists; refusing to replace it."
    exit 1
  fi
  tmp=$(mktemp /etc/ari/.backend.env.XXXXXX)
  trap "rm -f \"$tmp\"" EXIT
  install -o root -g ari -m 0640 "$source" "$tmp"
  sed -i "/^ARI_API_TOKEN_SECRET=/d" "$tmp"
  printf "ARI_API_TOKEN_SECRET=%s\n" "$(openssl rand -hex 32)" >> "$tmp"
  chmod 0640 "$tmp"
  chown root:ari "$tmp"
  mv -f "$tmp" "$target"
  trap - EXIT
' bash "$HOME/.config/ari/backend.env"
```

Edit `/etc/ari/backend.env` with `sudoedit` and explicitly set the development gate after confirming the exact synthetic test account with the product owner:

```dotenv
ARI_API_PORT=8787
ARI_API_BIND_ADDRESS=127.0.0.1
ARI_JOB_DIRECTORY=/var/lib/ari/jobs
ARI_SYNTHETIC_PROCESSING_ENABLED=true
ARI_SYNTHETIC_ACCOUNT_IDS=<approved-development-account-id>
ARI_LIVE_PROCESSING_ENABLED=false
ARI_LIVE_ACCOUNT_IDS=
ARI_API_REQUESTS_PER_MINUTE=120
ARI_API_UPLOADS_PER_HOUR=12
ARI_MAX_RECORDING_DURATION_MINUTES=10
ARI_MAX_UPLOAD_BYTES=15728640
```

Replace the angle-bracket placeholder with an explicitly approved development account; do not copy it literally. Never enable live processing as part of synthetic setup. The API refuses startup if the signing secret is absent, persistent job storage is unset, synthetic processing is disabled, no synthetic account is allowlisted, the data directory is in the repo or group/world accessible, or live processing is enabled.

The currently configured Gemini model (`gemini-2.5-flash`) returned HTTP 404 with the provider message that it is no longer available to new users. The provider suggested a newer identifier, but minimal generation requests to suggested candidates timed out and did not verify that any model is callable. Do not treat model discovery as proof. After an operator obtains a successful minimal synthetic generation response, update `GEMINI_MODEL` and `GEMINI_FALLBACK_MODELS` in `/etc/ari/backend.env` to only the verified callable identifiers, then restart and re-test. The application explicitly excludes the known inaccessible 2.5/2.0 identifiers. Until then jobs remain persisted and retryable without fabricated content.

The service template expects a pre-created dedicated `ari` OS account and installed reviewed source under `/opt/ari/current`. The setup snippet intentionally does not create a user, copy code, start the unit or create external access. Review account ownership, ACLs and provider free-tier limits before executing it.

`ARI_REVOKED_TOKEN_IDS` is a comma-separated list of token `jti` identifiers. Updating it and restarting the service invalidates matching tokens. It is a revocation foundation, not a self-service session-management API.

## Install and local-only verification (not executed)

After an authorized deployment has copied a reviewed build to `/opt/ari/current`, install the unit template and inspect configuration without printing environment values:

```sh
sudo install -o root -g root -m 0644 /opt/ari/current/backend/deploy/ari.service.example /etc/systemd/system/ari.service
sudo systemctl daemon-reload
sudo systemd-analyze verify /etc/systemd/system/ari.service
sudo systemctl start ari.service
sudo systemctl is-active ari.service
sudo ss -ltnp 'sport = :8787'
sudo journalctl -u ari.service --since '10 minutes ago' --no-pager
```

The listener must be loopback-only. Logs should contain lifecycle/status messages only; do not enable HTTP header/body logging, shell tracing, debug provider payload logs or environment dumps. Health monitoring for the prepared service uses systemd process state and the loopback listener; no unauthenticated health route is exposed.

Mint a scoped token only in a trusted operator terminal, then transfer it directly into the app's SecureStore-backed Settings field:

```sh
cd /opt/ari/current
npm run api:token -- <approved-development-account-id>
```

This command prints a short-lived bearer token. Do not paste it into chat, a ticket, a log, shell history, Git or a shared clipboard. A token receives the synthetic scope only if its account is on the backend allowlist.

## External access requires separate approval

Do not add this listener to an existing shared Cloudflare Tunnel, reverse proxy or service. Before creating a **dedicated Ari hostname/tunnel** or otherwise exposing the API, obtain operator approval for hostname, access policy, identity boundary, TLS and rollback. Any tunnel should forward only to `http://127.0.0.1:8787`, enforce the approved access layer, and must not expose the service's environment or job directory.

## Backups and recovery

The JSON job directory contains account identifiers, transcripts, coaching and object keys. Back it up only to an approved encrypted destination, with access restricted to Ari operators and a tested deletion/retention policy. Do not put it in the repository, a general user home backup, or an unencrypted archive. Restore the directory with owner `ari:ari`, mode `0700` on directories and `0600` on job JSON files, then start the unit and verify recovery with an approved synthetic job. The service currently has no built-in multi-host replication or transactional backup coordinator.

## Provider checks

The existing `npm run provider:smoke` performs external provider calls; use it only with synthetic content and observe provider free-tier/credit limits. Its earlier record had R2 and River checks succeed, Gemini structured generation return HTTP 503, and Sia synthesis return HTTP 402. Mock tests are not live acceptance. Do not retry ElevenLabs Sia as part of this milestone; River is the approved development fallback.
