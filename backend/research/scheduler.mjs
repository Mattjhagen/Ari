import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const safeAccount = value => typeof value === 'string' && /^[A-Za-z0-9._:@-]{1,128}$/.test(value);
const accountHash = value => createHash('sha256').update(value).digest('hex');
const localClock = (timestamp, timezone) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return { date: `${values.year}-${values.month}-${values.day}`, time: `${values.hour}:${values.minute}` };
};

export function createResearchScheduler({ directory, now = () => Date.now(), leaseMs = 60_000 }) {
  const file = join(directory, 'intel', 'research-schedule.json');
  let writes = Promise.resolve();
  const serialize = operation => {
    const result = writes.then(operation);
    writes = result.catch(() => {});
    return result;
  };
  async function read() {
    try { const value = JSON.parse(await readFile(file, 'utf8')); return value?.version === 1 ? value : { version: 1, schedules: {}, jobs: {} }; }
    catch (error) { if (error?.code === 'ENOENT') return { version: 1, schedules: {}, jobs: {} }; throw new Error('Research schedule storage could not be read.'); }
  }
  async function write(state) {
    await mkdir(join(directory, 'intel'), { recursive: true, mode: 0o700 });
    const temporary = `${file}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(state), { mode: 0o600 });
    await rename(temporary, file);
  }
  return {
    setDaily(accountId, { enabled, timezone, localTime }) { return serialize(async () => {
      if (!safeAccount(accountId) || typeof enabled !== 'boolean' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(localTime ?? '')) throw new Error('Daily research schedule is invalid.');
      try { new Intl.DateTimeFormat('en', { timeZone: timezone }); } catch { throw new Error('Daily research timezone is invalid.'); }
      const state = await read();
      const key = accountHash(accountId);
      if (enabled) state.schedules[key] = { accountId, timezone, localTime, enabled: true, lastQueuedDate: state.schedules[key]?.lastQueuedDate ?? null };
      else delete state.schedules[key];
      await write(state);
      return { enabled, timezone, localTime };
    }); },
    enqueueDue(timestamp = now()) { return serialize(async () => {
      const state = await read(); let added = 0;
      for (const schedule of Object.values(state.schedules)) {
        const local = localClock(timestamp, schedule.timezone);
        if (local.time < schedule.localTime || schedule.lastQueuedDate === local.date) continue;
        const id = createHash('sha256').update(`${accountHash(schedule.accountId)}:${local.date}:intel`).digest('hex');
        if (!state.jobs[id]) { state.jobs[id] = { id, accountId: schedule.accountId, localDate: local.date, timezone: schedule.timezone, status: 'pending', createdAt: new Date(timestamp).toISOString(), attempts: 0 }; added += 1; }
        schedule.lastQueuedDate = local.date;
      }
      await write(state);
      return added;
    }); },
    claimDue(timestamp = now()) { return serialize(async () => {
      const state = await read();
      const claimed = [];
      for (const job of Object.values(state.jobs)) {
        const leaseExpired = job.status === 'running' && Date.parse(job.leaseExpiresAt ?? '') <= timestamp;
        if (job.status !== 'pending' && !leaseExpired) continue;
        job.status = 'running'; job.attempts += 1; job.leaseExpiresAt = new Date(timestamp + leaseMs).toISOString();
        claimed.push({ id: job.id, accountId: job.accountId, localDate: job.localDate, timezone: job.timezone, attempts: job.attempts });
      }
      await write(state);
      return claimed;
    }); },
    finish(id, { success, errorCode } = {}) { return serialize(async () => {
      const state = await read(); const job = state.jobs[id];
      if (!job || job.status !== 'running') return false;
      job.status = success === true ? 'complete' : 'retryable';
      job.lastErrorCode = success === true ? undefined : String(errorCode ?? 'research_failed').slice(0, 64);
      delete job.leaseExpiresAt;
      await write(state);
      return true;
    }); },
  };
}
