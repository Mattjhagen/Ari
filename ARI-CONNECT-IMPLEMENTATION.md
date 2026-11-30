# Ari Connect implementation checkpoint — Preview 4 work

## Current behavior

- On Today, a deliberate leftward horizontal drag of at least 60 logical points over the orb changes the particle palette from Ari Intelligence gold to Ari Connect amethyst. A rightward drag returns to Intelligence. Vertical drags, short drags and swipes during recording do not change modes.
- Connect mode requests the authenticated account's configured destinations and presents them as horizontally selectable chips.
- A 350 ms hold requests an exclusive server-side floor lease. Pointer release, mode transition, app backgrounding, LiveKit reconnect/disconnect and component teardown mute the local mic and release the lease. Leases expire after 10 seconds by default; a connected holder renews every 3 seconds. The backend revokes LiveKit microphone permission when a lease expires.
- When the server LiveKit feature gate is open and the authenticated account has a configured membership, the app requests a 2-minute room-scoped token and joins receive-only. The token starts with no publish/data permission. After the server atomically grants a floor, LiveKit participant permissions are updated to microphone-only; the client then enables the mic. The transmitting UI appears only after LiveKit confirms a published, unmuted microphone track.
- Room permission failure does not grant a floor. Floor ownership is persisted before LiveKit permission elevation. Release revokes permission before removing the lease. If the server cannot confirm revocation, the room remains busy with a revocation-pending lease until a retry succeeds.
- With no configured account membership, the backend returns an empty destination list. It does not invent contacts or channels.

## Backend configuration

`ARI_LIVEKIT_ENABLED` is a separate server-only activation gate and defaults false. The backend must also have `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, and an approved `ARI_CONNECT_MEMBERSHIPS_JSON` entry. No client-supplied organization or destination grants access. Do not turn on the gate or add memberships until the operator approves a synthetic two-client test and transport terms/spend.

`ARI_CONNECT_MEMBERSHIPS_JSON` is an optional server-only map from authenticated account IDs to approved destinations. Example using synthetic values:

```json
{"synthetic-account":[{"id":"synthetic-team","label":"Synthetic team","kind":"team","room":"org-demo-team"}]}
```

Supported `kind` values are `person`, `group`, `team`, and `region`. `room` is the shared arbitration key; configure the same room only for members allowed to contend in that channel. Destination membership is read from backend configuration, never from a request's organization or membership claims. Token minting adds `connect:transmit` only for accounts with configured destinations; `connect:read` is a standard signed mobile scope. Tokens minted before this change must be reissued before using Connect.

Routes:

- `GET /v1/connect/destinations` — authenticated member list and configured transport state.
- `POST /v1/connect/token` — `connect:read`; accepts only an authorized destination and client ID, returns a 2-minute receive-only room token.
- `GET /v1/connect/floor/{destinationId}` — member-only available/busy state.
- `POST /v1/connect/floor/{destinationId}/request` — requires `connect:transmit`; atomically claims the room floor and grants transport microphone permission.
- `POST /v1/connect/floor/{destinationId}/heartbeat` — requires `connect:transmit`; only the exact account/device/lease can renew.
- `POST /v1/connect/floor/{destinationId}/release` — authenticated; revokes participant microphone permission before clearing the owner lease.

Floor state is stored with owner-only file permissions under `${ARI_JOB_DIRECTORY}/connect/`. This is suitable for the current single-instance development backend; it is not a distributed lock suitable for horizontally scaled APIs. Before scaling, move arbitration to a transactional shared database/Redis operation with a tenant/channel key and a lease TTL.

## Native media status

Expo SDK 54 / React Native 0.81.5 includes pinned LiveKit React Native/WebRTC dependencies and platform audio-session adapters. Ari now owns a LiveKit room, starts/stops the native audio session, subscribes to remote media, and gates mic publication behind the server floor. Network loss/reconnect and background transitions mute and release. This implementation is automated-test/typecheck validated only; no hosted room was joined and no two-client audio was tested. Physical Android routing, Bluetooth, notification and interruption behavior still require device verification. iOS uses the shared session API with a platform audio adapter but has not been compiled or tested.

The app deliberately does not import LiveKit context hooks or UI components. A reported Metro issue occurred with Expo SDK 54/RN 0.81.5 in LiveKit 2.10.2 when duplicate ESM/CJS context modules were loaded; the selected low-level adapter path avoids that pattern. Verify with a development build after dependency installation.

## Safety and known limits

- Current LiveKit service activation is disabled (`ARI_LIVEKIT_ENABLED` unset/false) and account memberships are absent. Protected config key presence was checked without revealing values. No LiveKit API request was made. Thus PTT audio, receiving audio, speaker/presence and Bluetooth behavior are not verified in this environment.
- Floor arbitration uses a protected local JSON file and file lock; it is single-instance only, not a distributed atomic lock. For horizontal scaling, migrate the lease to a transaction in shared PostgreSQL/Redis.
- Reconnection receives a new connected state but does not renew/refresh the room token; reconnect behavior after token expiration needs a controlled test and token refresh design.
- Background Connect disconnects and releases rather than claiming background reception. No PTT audio is recorded, transcribed or coached.
- The current development token issuer is operator-run and the token carries a time limit. Production membership and channel entitlements must come from the authoritative enterprise identity/entitlement service.
- Sales recording cannot switch modes while active; Connect does not capture or retain audio.
