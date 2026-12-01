const asSet = value => value instanceof Set ? value : new Set(Array.isArray(value) ? value : []);

/** Fail closed unless job class, runtime switch and account allowlist all agree. */
export function isProcessingAuthorized(job, config) {
  if (!job?.accountId) return false;
  if (job.synthetic === true) {
    return config.syntheticProcessingEnabled === true && asSet(config.syntheticAccountIds).has(job.accountId);
  }
  if (job.audioScope === 'field-consented') {
    const authorizedProviders = asSet(config.authorizedCloudProviders);
    return job.fieldProcessingAuthorization?.grantedAt != null
      && config.fieldProcessingEnabled === true
      && asSet(config.fieldProcessingAccountIds).has(job.accountId)
      && config.liveProcessingEnabled === true
      && asSet(config.liveAccountIds).has(job.accountId)
      && config.cloudProviderCallsEnabled === true
      && authorizedProviders.has(config.transcriptionProvider)
      && authorizedProviders.has(config.analysisProvider)
      && Boolean(config.usageLedger);
  }
  return config.liveProcessingEnabled === true && asSet(config.liveAccountIds).has(job.accountId);
}

export function assertProcessingAuthorized(job, config) {
  if (!isProcessingAuthorized(job, config)) {
    throw Object.assign(new Error('Processing is disabled for this job or account.'), { status: 403, code: 'PROCESSING_NOT_AUTHORIZED' });
  }
}
