import { distanceMeters, InteractionSegmentation } from '@/services/interactionSegmentation';

describe('field interaction boundary suggestions', () => {
  it('suggests a boundary only after speech, sustained movement, new-location dwell, and silence', () => {
    const detector = new InteractionSegmentation();
    const a = { latitude: 41.25, longitude: -96.0, accuracyMeters: 5 };
    const b = { latitude: 41.25, longitude: -95.99945, accuracyMeters: 5 };
    expect(distanceMeters(a, b)).toBeGreaterThan(40);
    detector.observeLocation(a, 0);
    detector.observeAudio(0.4, 0);
    detector.observeAudio(0.4, 4_000);
    detector.observeLocation(b, 5_000);
    detector.observeLocation(b, 11_000);
    detector.observeLocation(b, 20_000);
    expect(detector.observeAudio(0, 25_000)).toBeNull();
    expect(detector.observeAudio(0, 30_000)).toEqual({ confidence: 'high', reason: 'movement-and-dwell', suggestedAt: 30_000 });
  });

  it('does not split on GPS drift, poor accuracy, or a short customer pause', () => {
    const detector = new InteractionSegmentation();
    const a = { latitude: 41.25, longitude: -96, accuracyMeters: 6 };
    detector.observeLocation(a, 0);
    detector.observeAudio(0.4, 0);
    detector.observeAudio(0, 15_000);
    detector.observeLocation({ ...a, longitude: -95.99999, accuracyMeters: 8 }, 16_000);
    detector.observeLocation({ ...a, longitude: -95.9998, accuracyMeters: 100 }, 25_000);
    expect(detector.observeAudio(0, 30_000)).toBeNull();
  });

  it('uses long silence as a review prompt, never starts the next interaction, and resets on same-interaction resume', () => {
    const detector = new InteractionSegmentation();
    detector.observeAudio(0.3, 1_000);
    expect(detector.observeAudio(0, 46_000)).toEqual({ confidence: 'review', reason: 'extended-silence', suggestedAt: 46_000 });
    detector.resumeSameInteraction(50_000);
    expect(detector.observeAudio(0, 80_000)).toBeNull();
  });
});
