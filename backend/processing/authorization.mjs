const asSet = value => value instanceof Set ? value : new Set(Array.isArray(value) ? value : []);

/** Fail closed unless job class, runtime switch and account allowlist all agree. */
export function isProcessingAuthorized(job, config) {
  if (!job?.accountId) return false;
  if (job.synthetic === true) {
    return config.syntheticProcessingEnabled === true && asSet(config.syntheticAccountIds).has(job.accountId);
  }
  return config.liveProcessingEnabled === true && asSet(config.liveAccountIds).has(job.accountId);
}

export function assertProcessingAuthorized(job, config) {
  if (!isProcessingAuthorized(job, config)) {
    throw Object.assign(new Error('Processing is disabled for this job or account.'), { status: 403, code: 'PROCESSING_NOT_AUTHORIZED' });
  }
}
