import { observeInteractionBoundary, observeLocationBoundary, type InteractionBoundary } from '../src/audio/interactionBoundary';
import { isUploadEligible } from '../src/services/recordingPolicy';

it('keeps two simulated interaction boundaries and upload choices independent', () => {
  let first: InteractionBoundary | undefined;
  let suggestion = false;
  for (let time = 0; time <= 13_000; time += 250) {
    const result = observeInteractionBoundary(first, time, time < 750 ? -14 : -74);
    first = result.boundary;
    suggestion = result.suggestEnd;
  }
  expect(suggestion).toBe(true);
  const second = observeInteractionBoundary(undefined, 20_000, -75);
  expect(second.suggestEnd).toBe(false);
  expect(isUploadEligible('field-consented', '2026-12-01T15:00:00Z')).toBe(true);
  expect(isUploadEligible('field-consented')).toBe(false);
});

it('does not count background sampling gaps as observed silence', () => {
  const voice = observeInteractionBoundary(undefined, 0, -20);
  const silence = observeInteractionBoundary(voice.boundary, 250, -75);
  expect(observeInteractionBoundary(silence.boundary, 20_000, -75).suggestEnd).toBe(false);
});

it('requires accurate movement and a dwell before suggesting a GPS boundary', () => {
  const origin = { latitude: 41, longitude: -87, accuracy: 8, timestamp: 1000 };
  const anchor = observeLocationBoundary(undefined, origin);
  expect(observeLocationBoundary(anchor.boundary, { ...origin, latitude: 41.001, accuracy: 80, timestamp: 2000 }).movedAndDwelled).toBe(false);
  const moved = observeLocationBoundary(anchor.boundary, { ...origin, latitude: 41.001, timestamp: 3000 });
  expect(moved.movedAndDwelled).toBe(false);
  const dwell = observeLocationBoundary(moved.boundary, { ...origin, latitude: 41.00101, timestamp: 18_000 });
  expect(dwell.movedAndDwelled).toBe(true);
  expect(observeLocationBoundary(dwell.boundary, { ...origin, timestamp: 19_000 }).movedAndDwelled).toBe(false);
});
