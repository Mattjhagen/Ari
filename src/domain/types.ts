export type BootstrapState =
  | 'initializing'
  | 'migrating_database'
  | 'restoring_session'
  | 'signed_out'
  | 'authenticated'
  | 'offline_limited'
  | 'recoverable_error';

export type SyncState =
  | 'pending'
  | 'uploading'
  | 'acknowledged'
  | 'retry_scheduled'
  | 'authentication_required'
  | 'permission_denied'
  | 'conflict'
  | 'validation_failed';

export type FieldConfig = {
  schemaVersion: number;
  configVersion: number;
  features: { recording: boolean; liveVoice: boolean; aiCoaching: boolean; backgroundLocation: boolean };
  sync: { foregroundRefreshSeconds: number; batchSize: number; retryBaseSeconds: number; retryMaxSeconds: number };
  appearance: { theme: 'oled-dark'; accent: string; navigation: 'floating-dock' };
};

export type OutboxEvent = {
  id: string;
  accountId: string;
  type: 'activity.created' | 'callback.proposed';
  payload: Record<string, unknown>;
  createdAt: string;
  syncState: SyncState;
  attempts: number;
};

export type LocalProfile = { accountId: string; displayName: string; role: string };
