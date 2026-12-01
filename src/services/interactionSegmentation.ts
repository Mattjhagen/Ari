export type InteractionLocation = { latitude: number; longitude: number; accuracyMeters: number };
export type BoundarySuggestion = { confidence: 'high' | 'review'; reason: 'movement-and-dwell' | 'extended-silence'; suggestedAt: number };

const EARTH_METERS = 6_371_000;
const radians = (degrees: number) => degrees * Math.PI / 180;

export function distanceMeters(a: Pick<InteractionLocation, 'latitude' | 'longitude'>, b: Pick<InteractionLocation, 'latitude' | 'longitude'>) {
  const dLat = radians(b.latitude - a.latitude); const dLon = radians(b.longitude - a.longitude);
  const lat1 = radians(a.latitude); const lat2 = radians(b.latitude);
  const chord = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return EARTH_METERS * 2 * Math.atan2(Math.sqrt(chord), Math.sqrt(Math.max(0, 1 - chord)));
}

function requiredDepartureMeters(anchor: InteractionLocation, location: InteractionLocation) {
  return Math.max(25, (anchor.accuracyMeters + location.accuracyMeters) * 1.25);
}

function stationaryRadiusMeters(location: InteractionLocation) {
  return Math.max(12, location.accuracyMeters);
}

/** Advisory-only boundary detector. It can request a mic pause, never start a new interaction. */
export class InteractionSegmentation {
  private voiceSeen = false;
  private lastVoiceAt = 0;
  private anchor?: InteractionLocation;
  private previous?: InteractionLocation;
  private movementCandidateAt?: number;
  private movementEvidence = false;
  private movedLocation?: InteractionLocation;
  private dwellStartedAt?: number;
  private suggested = false;

  observeAudio(level: number, at: number): BoundarySuggestion | null {
    if (!Number.isFinite(level) || !Number.isFinite(at)) return null;
    if (level >= 0.22) { this.voiceSeen = true; this.lastVoiceAt = at; this.suggested = false; return null; }
    if (!this.voiceSeen || this.suggested) return null;
    const silenceMs = at - this.lastVoiceAt;
    const locationTransition = this.movementEvidence && this.dwellStartedAt !== undefined && at - this.dwellStartedAt >= 8_000;
    if (locationTransition && silenceMs >= 20_000) {
      this.suggested = true;
      return { confidence: 'high', reason: 'movement-and-dwell', suggestedAt: at };
    }
    if (silenceMs >= 45_000) {
      this.suggested = true;
      return { confidence: 'review', reason: 'extended-silence', suggestedAt: at };
    }
    return null;
  }

  observeLocation(location: InteractionLocation, at: number): void {
    if (![location.latitude, location.longitude, location.accuracyMeters, at].every(Number.isFinite)
      || Math.abs(location.latitude) > 90 || Math.abs(location.longitude) > 180 || location.accuracyMeters < 0 || location.accuracyMeters > 45) return;
    this.anchor ??= location;
    if (!this.previous) { this.previous = location; return; }

    if (!this.movementEvidence) {
      const movedFromAnchor = distanceMeters(this.anchor, location);
      if (movedFromAnchor >= requiredDepartureMeters(this.anchor, location)) {
        this.movementCandidateAt ??= at;
        if (at - this.movementCandidateAt >= 5_000) {
          this.movementEvidence = true;
          this.movedLocation = location;
          this.dwellStartedAt = at;
        }
      } else {
        this.movementCandidateAt = undefined;
      }
    } else {
      const reference = this.movedLocation ?? location;
      const stationary = distanceMeters(reference, location) <= stationaryRadiusMeters(location);
      if (stationary) this.dwellStartedAt ??= at;
      else {
        this.movedLocation = location;
        this.dwellStartedAt = undefined;
      }
    }
    this.previous = location;
  }

  resumeSameInteraction(at: number) {
    this.suggested = false;
    this.voiceSeen = false;
    this.lastVoiceAt = at;
    this.anchor = this.previous;
    this.movementCandidateAt = undefined;
    this.movementEvidence = false;
    this.movedLocation = undefined;
    this.dwellStartedAt = undefined;
  }

  reset() {
    this.voiceSeen = false;
    this.lastVoiceAt = 0;
    this.anchor = undefined;
    this.previous = undefined;
    this.movementCandidateAt = undefined;
    this.movementEvidence = false;
    this.movedLocation = undefined;
    this.dwellStartedAt = undefined;
    this.suggested = false;
  }
}
