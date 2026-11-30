import { mkdir, open, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

const safeId = value => typeof value === 'string' && /^[A-Za-z0-9._:@-]{1,128}$/.test(value);
const sleep = ms => new Promise(resolveSleep => setTimeout(resolveSleep, ms));

export function createFloorControl({ directory, memberships = {}, now = () => Date.now(), leaseMs = 10_000, authorizePublish = async () => {}, revokePublish = async () => {}, transport = null }) {
  if (typeof directory !== 'string' || !resolve(directory).startsWith('/') || !Number.isSafeInteger(leaseMs) || leaseMs < 1000 || leaseMs > 30_000) throw new Error('Connect floor-control configuration is invalid.');
  const root = resolve(directory);
  const statePath = join(root, 'floor-state.json');
  const lockPath = join(root, '.floor-state-lock');
  let localQueue = Promise.resolve();

  function member(accountId, destinationId) {
    if (!safeId(accountId) || !safeId(destinationId)) return null;
    return (memberships[accountId] ?? []).find(item => item.id === destinationId) ?? null;
  }

  async function acquireDiskLock() {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      try { await mkdir(lockPath, { mode: 0o700 }); return; }
      catch (error) {
        if (error?.code !== 'EEXIST') throw error;
        try {
          const details = await stat(lockPath);
          if (now() - details.mtimeMs > 30_000) { await rm(lockPath, { recursive: true, force: true }); continue; }
        } catch { continue; }
        await sleep(10);
      }
    }
    throw new Error('Connect floor arbitration is busy; retry the request.');
  }

  async function withState(operation) {
    const previous = localQueue;
    let release;
    localQueue = new Promise(resolveQueue => { release = resolveQueue; });
    await previous;
    await mkdir(root, { recursive: true, mode: 0o700 });
    await acquireDiskLock();
    try {
      let state;
      try { state = JSON.parse(await readFile(statePath, 'utf8')); }
      catch (error) { if (error?.code !== 'ENOENT') throw new Error('Connect floor state could not be read safely.'); state = { version: 1, floors: {} }; }
      if (state?.version !== 1 || !state.floors || typeof state.floors !== 'object' || Array.isArray(state.floors)) throw new Error('Connect floor state is invalid.');
      const compensations = [];
      const result = await operation(state, compensation => compensations.push(compensation));
      const temporary = join(root, `.floor-state-${randomUUID()}.tmp`);
      try {
        await writeFile(temporary, JSON.stringify(state), { mode: 0o600, flag: 'wx' });
        await rename(temporary, statePath);
      } catch (error) {
        await Promise.allSettled(compensations.reverse().map(compensate => compensate()));
        throw error;
      }
      return result;
    } finally { await rm(lockPath, { recursive: true, force: true }); release(); }
  }

  function activeFloor(state, destinationId) {
    const floor = state.floors[destinationId];
    if (!floor) return null;
    return floor;
  }

  return {
    listDestinations(accountId) {
      if (!safeId(accountId)) return [];
      return (memberships[accountId] ?? []).map(({ id, label, kind }) => ({ id, label, kind }));
    },
    async roomToken(accountId, destinationId, clientId) {
      const destination = member(accountId, destinationId);
      if (!destination) throw Object.assign(new Error('Connect destination is not authorized for this account.'), { status: 403 });
      if (!transport?.enabled || typeof transport.issueRoomToken !== 'function') throw Object.assign(new Error('Ari Connect audio transport is not enabled.'), { status: 503 });
      return transport.issueRoomToken({ accountId, clientId, destination });
    },
    async requestFloor(accountId, destinationId, clientId) {
      const destination = member(accountId, destinationId);
      if (!destination) throw Object.assign(new Error('Connect destination is not authorized for this account.'), { status: 403 });
      if (!safeId(clientId)) throw Object.assign(new Error('Connect client identifier is invalid.'), { status: 400 });
      const reservation = await withState(async state => {
        const current = activeFloor(state, destination.room);
        if (current && (!Number.isFinite(current.expiresAt) || current.expiresAt <= now())) {
          const expiredDestination = member(current.accountId, current.destinationId) ?? { id: current.destinationId, room: current.room ?? destination.room };
          await revokePublish({ destination: expiredDestination, accountId: current.accountId, clientId: current.clientId, leaseId: current.leaseId });
          delete state.floors[destination.room];
        }
        const active = activeFloor(state, destination.room);
        if (active) return { busy: true, retryAfterMs: Math.max(0, active.expiresAt - now()) };
        const floor = { accountId, destinationId, room: destination.room, clientId, leaseId: randomUUID(), expiresAt: now() + leaseMs, state: 'authorizing' };
        state.floors[destination.room] = floor;
        return { floor };
      });
      if (reservation.busy) return { granted: false, state: 'busy', retryAfterMs: reservation.retryAfterMs };

      let publishAuthorizationAttempted = false;
      try {
        // The lease reservation is durable before LiveKit can make this participant publishable.
        publishAuthorizationAttempted = true;
        await authorizePublish({ destination, accountId, clientId, leaseId: reservation.floor.leaseId });
        const committed = await withState(state => {
          const floor = activeFloor(state, destination.room);
          if (!floor || floor.leaseId !== reservation.floor.leaseId || floor.expiresAt <= now()) return false;
          floor.state = 'granted';
          return true;
        });
        if (!committed) throw new Error('Speaking-floor reservation expired before transport authorization completed.');
        return { granted: true, state: 'granted', leaseId: reservation.floor.leaseId, expiresAt: new Date(reservation.floor.expiresAt).toISOString(), leaseMs };
      } catch (error) {
        let revoked = !publishAuthorizationAttempted;
        if (publishAuthorizationAttempted) {
          try { await revokePublish({ destination, accountId, clientId, leaseId: reservation.floor.leaseId }); revoked = true; }
          catch { revoked = false; }
        }
        await withState(state => {
          const floor = state.floors[destination.room];
          if (floor?.leaseId !== reservation.floor.leaseId) return;
          if (revoked) delete state.floors[destination.room];
          else { floor.state = 'revocation_pending'; floor.expiresAt = now() + leaseMs; }
        }).catch(() => {});
        throw error;
      }
    },
    async releaseFloor(accountId, destinationId, leaseId) {
      const destination = member(accountId, destinationId);
      if (!destination) throw Object.assign(new Error('Connect destination is not authorized for this account.'), { status: 403 });
      if (typeof leaseId !== 'string' || !/^[0-9a-f-]{36}$/i.test(leaseId)) throw Object.assign(new Error('Connect floor lease is invalid.'), { status: 400 });
      return withState(async state => {
        const floor = activeFloor(state, destination.room);
        if (!floor) return { released: true, state: 'available' };
        if (floor.accountId !== accountId || floor.leaseId !== leaseId) return { released: false, state: 'not_owner' };
        await revokePublish({ destination, accountId, clientId: floor.clientId, leaseId: floor.leaseId });
        delete state.floors[destination.room];
        return { released: true, state: 'available' };
      });
    },
    async renewFloor(accountId, destinationId, clientId, leaseId) {
      const destination = member(accountId, destinationId);
      if (!destination) throw Object.assign(new Error('Connect destination is not authorized for this account.'), { status: 403 });
      if (!safeId(clientId) || typeof leaseId !== 'string' || !/^[0-9a-f-]{36}$/i.test(leaseId)) throw Object.assign(new Error('Connect floor renewal is invalid.'), { status: 400 });
      return withState(state => {
        const floor = activeFloor(state, destination.room);
        if (!floor || floor.accountId !== accountId || floor.destinationId !== destinationId || floor.clientId !== clientId || floor.leaseId !== leaseId) return { renewed: false, state: 'not_owner' };
        floor.expiresAt = now() + leaseMs;
        return { renewed: true, expiresAt: new Date(floor.expiresAt).toISOString(), leaseMs };
      });
    },
    async releaseExpired() {
      return withState(async state => {
        let released = 0;
        for (const [room, floor] of Object.entries(state.floors)) {
          if (Number.isFinite(floor.expiresAt) && floor.expiresAt > now()) continue;
          const destination = member(floor.accountId, floor.destinationId) ?? { id: floor.destinationId, room: floor.room ?? room };
          await revokePublish({ destination, accountId: floor.accountId, clientId: floor.clientId, leaseId: floor.leaseId });
          delete state.floors[room];
          released += 1;
        }
        return released;
      });
    },
    async status(accountId, destinationId) {
      const destination = member(accountId, destinationId);
      if (!destination) throw Object.assign(new Error('Connect destination is not authorized for this account.'), { status: 403 });
      return withState(state => {
        const floor = activeFloor(state, destination.room);
        if (!floor || !Number.isFinite(floor.expiresAt) || floor.expiresAt <= now()) return { state: 'available' };
        return { state: 'busy', retryAfterMs: Math.max(0, floor.expiresAt - now()), ownedByAccount: floor.accountId === accountId };
      });
    },
  };
}
