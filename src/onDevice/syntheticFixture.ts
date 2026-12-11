import { Asset } from 'expo-asset';

export async function resolveSyntheticFixtureUri(): Promise<string> {
  const asset = Asset.fromModule(require('../../assets/on-device/synthetic-sales-fixture.wav'));
  await asset.downloadAsync();
  if (!asset.localUri) throw new Error('The synthetic test recording could not be loaded on this device.');
  return asset.localUri;
}
