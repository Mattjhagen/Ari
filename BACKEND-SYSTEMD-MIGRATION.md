# Ari shared development backend: systemd preparation

## Current state

The shared backend is currently running in tmux session `ari-backend`, from `/home/matt/MMG-Field`, with Node.js 22. The protected environment file is `/home/matt/.config/ari/backend-dev.env`. Existing durable job/recording metadata is at `/home/matt/.local/share/ari/dev-jobs`; the systemd unit below deliberately retains this exact directory and does not migrate or delete data.

The current authenticated development account successfully called the provider capability endpoint on loopback (HTTP 200). A separate request through the private HTTPS front door without an Authorization header returned HTTP 401, which confirms that the request reached an authenticated API route but is not an authenticated end-to-end proxy check. The unauthenticated local health route added in this checkpoint is not yet running in the tmux process; it becomes available after a coordinated backend restart.

No service was installed, enabled, restarted, or migrated in this change. Do not start the systemd instance while the tmux instance owns the API port.

## Prepared unit behavior

- `backend/deploy/ari-dev.service.example` runs the existing backend as user `matt`, uses the same working tree and protected environment file, retains the existing job directory, and binds only according to the existing loopback configuration.
- It restarts on process failure, receives SIGTERM for graceful HTTP draining, uses journald, and limits write access to the existing durable job directory.
- `ari-dev-healthcheck.service.example` and `.timer.example` probe the loopback `/healthz` route every minute. They only report failures to the journal; they do not automatically restart the service because that could interrupt active processing.
- Journal persistence is controlled by the host's journald configuration. Verify it before relying on logs across reboot.

## Operator-controlled migration procedure

Perform only during an operator-approved quiet window, after confirming there are no active recordings, uploads, processing jobs, scheduled retries or floor leases. The service unit must be copied to `/etc/systemd/system` by an administrator. Review the unit and paths first. This is a short-downtime handover: systemd cannot prove health while tmux still owns the same port. Never run both owners concurrently.

```sh
cd /home/matt/MMG-Field
sudo install -o root -g root -m 0644 backend/deploy/ari-dev.service.example /etc/systemd/system/ari-dev.service
sudo install -o root -g root -m 0644 backend/deploy/ari-dev-healthcheck.service.example /etc/systemd/system/ari-dev-healthcheck.service
sudo install -o root -g root -m 0644 backend/deploy/ari-dev-healthcheck.timer.example /etc/systemd/system/ari-dev-healthcheck.timer
sudo systemd-analyze verify /etc/systemd/system/ari-dev.service /etc/systemd/system/ari-dev-healthcheck.service /etc/systemd/system/ari-dev-healthcheck.timer
sudo systemctl daemon-reload
sudo systemctl is-enabled ari-dev.service || true
sudo systemctl is-active ari-dev.service || true
```

Before handover, confirm no active job/session through authenticated application status and the durable job store; check the protected environment file's owner/mode and verify the API port is loopback-only. Record the existing tmux pane and launch command for rollback. Stop only the Ari pane's Node process gracefully (SIGTERM or the existing pane's normal Ctrl-C), not the tmux server or unrelated sessions. Wait for the process to exit and confirm port 8787 is free. Then start systemd:

```sh
sudo systemctl start ari-dev.service
sudo systemctl --no-pager --full status ari-dev.service
curl --fail --silent --show-error --max-time 5 http://127.0.0.1:8787/healthz
```

If `systemctl start` or any local/authenticated/external check fails, stop the systemd unit and confirm its process exited before restoring the recorded tmux command with the same environment file, working directory, port and job directory. Only after all checks pass should supervision be enabled:

```sh
sudo systemctl enable ari-dev.service
sudo systemctl enable --now ari-dev-healthcheck.timer
journalctl -u ari-dev.service -n 100 --no-pager
journalctl -u ari-dev-healthcheck.service -n 20 --no-pager
```

Rollback: `sudo systemctl disable --now ari-dev.service` (and stop the health timer if it was enabled), confirm the systemd process exited and the port is free, then restore the recorded tmux launch command. Never run both owners on the same port. Do not move/rename the environment file or data directory during this migration. Do not enable the service until rollback has been tested conceptually and the post-start checks below pass.

### Acceptance after handover

Check local `/healthz`, authenticated session/capabilities, the private HTTPS endpoint, Android and iOS Intel synchronization, job recovery from the same `ARI_JOB_DIRECTORY`, restart-on-failure using a controlled non-production test process (do not kill the production development backend to test it), and exactly one process listening on the API port. The timer is alert-only and does not perform automatic restart. Host journald persistence and retention are host-wide settings; inspect `/etc/systemd/journald.conf` and `journalctl --disk-usage` rather than claiming per-unit retention. Review cgroup memory/CPU limits against observed backend load before setting limits; no unmeasured hard cap is imposed by this example unit.

## Health endpoint

`GET /healthz` returns only `{"status":"ok"}` with no account, provider, credential, storage or configuration details. It is a process/API liveness check, not a dependency readiness check. Authenticated provider and Intel routes remain protected. The route is included in source after the Preview 4 commit; the running tmux process requires a coordinated restart before it serves the new route.
