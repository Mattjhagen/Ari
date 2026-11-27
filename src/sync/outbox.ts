import { enqueueEvent } from '@/persistence/database';
import type { OutboxEvent } from '@/domain/types';

export async function recordActivity(accountId: string, disposition: string, id = `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`) {
  const event: OutboxEvent = {
    id,
    accountId,
    type: 'activity.created',
    payload: { disposition, source: 'local-demo' },
    createdAt: new Date().toISOString(),
    syncState: 'pending',
    attempts: 0,
  };
  await enqueueEvent(event);
  return event;
}
