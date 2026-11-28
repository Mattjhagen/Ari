const curated = [
  { id: 'CUvmi6RSy4BQr6vnMyEw', name: 'Sia', role: 'The Counselor & Friend', intendedDefault: true },
  { id: 'PStJ2DzQnh8zxG5PDf1s', name: 'Lyan', role: 'The Guide' },
  { id: '19STyYD15bswVz51nqLf', name: 'Samara X', role: 'The Advisor' },
  { id: 'SAz9YHcvj6GT2YYXdXww', name: 'River', role: 'The Optimist' },
  { id: 'eVbXsk380msCd98VvvmQ', name: 'Brady J', role: 'The Coach' },
];

/** Resolve provider availability server-side; never return credentials. */
export async function listAriVoices(apiKey) {
  const response = await fetch('https://api.elevenlabs.io/v2/voices?voice_type=saved&page_size=100', { headers: { 'xi-api-key': apiKey } });
  if (!response.ok) throw new Error(`ElevenLabs voice listing failed (${response.status}).`);
  const body = await response.json();
  const byId = new Map((body.voices ?? []).map(voice => [voice.voice_id, voice]));
  return curated.map(voice => {
    const providerVoice = byId.get(voice.id);
    return { ...voice, available: Boolean(providerVoice), previewAvailable: voice.id === 'SAz9YHcvj6GT2YYXdXww' && Boolean(providerVoice), unavailableReason: providerVoice ? null : 'Not available in the current account API catalog.' };
  });
}
