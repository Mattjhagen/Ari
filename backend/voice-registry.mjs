const curated = [
  { id: 'CUvmi6RSy4BQr6vnMyEw', name: 'Sia', role: 'The Counselor & Friend', intendedDefault: true },
  { id: 'PStJ2DzQnh8zxG5PDf1s', name: 'Lyan', role: 'The Guide' },
  { id: '19STyYD15bswVz51nqLf', name: 'Samara X', role: 'The Advisor' },
  { id: 'SAz9YHcvj6GT2YYXdXww', name: 'River', role: 'The Optimist' },
  { id: 'eVbXsk380msCd98VvvmQ', name: 'Brady J', role: 'The Coach' },
];

/** Curated catalog with server-owned availability; no provider API catalog sync. */
export function listAriVoices(availableVoiceIds = []) {
  const enabled = new Set(availableVoiceIds);
  return curated.map(voice => ({
    ...voice,
    available: enabled.has(voice.id),
    previewAvailable: enabled.has(voice.id),
    unavailableReason: enabled.has(voice.id) ? null : 'Not enabled by the Ari backend.',
  }));
}
