import { loadBackendConfig } from './config.mjs';
import { issueMobileToken } from './auth.mjs';

const accountId = process.argv[2];
const ttlHours = Number(process.argv[3] ?? 8);
if (!accountId || !/^[A-Za-z0-9._:@-]{1,128}$/.test(accountId)) throw new Error('Usage: npm run api:token -- <account-id> [8|24]');
if (ttlHours !== 8 && ttlHours !== 24) throw new Error('Token lifetime must be 8 or 24 hours.');
const config = await loadBackendConfig();
if (!config.apiTokenSecret || config.apiTokenSecret.length < 32) throw new Error('ARI_API_TOKEN_SECRET must be configured before token issuance.');
const scopes = [
  ...(config.syntheticAccountIds.has(accountId) ? ['recordings:synthetic'] : []),
  ...(config.fieldCaptureEnabled && config.fieldCaptureAccountIds.has(accountId) ? ['recordings:field-capture'] : []),
  ...(config.fieldUploadEnabled && config.fieldUploadAccountIds.has(accountId) && config.fieldCaptureEnabled && config.fieldCaptureAccountIds.has(accountId) ? ['recordings:field-upload'] : []),
  ...(config.fieldProcessingEnabled && config.liveProcessingEnabled && config.liveAccountIds.has(accountId) && config.fieldProcessingAccountIds.has(accountId) ? ['recordings:field-process'] : []),
  ...((config.connectMembershipsByAccount[accountId]?.length ?? 0) > 0 ? ['connect:transmit'] : []),
];
process.stdout.write(`${issueMobileToken(accountId, config.apiTokenSecret, ttlHours * 60 * 60, Math.floor(Date.now() / 1000), scopes)}\n`);
