export function assertProviderSmokeAuthorized(config) {
  if (config.providerSmokeAuthorized !== true || config.cloudProviderCallsEnabled !== true || !config.authorizedCloudProviders?.has('gemini') || !config.authorizedCloudProviders?.has('elevenlabs')) {
    throw new Error('Provider smoke test made no network requests. An approved synthetic test requires the smoke authorization, global cloud request switch, and exact provider allowlist.');
  }
}
