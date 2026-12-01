import { Room, RoomEvent, type Participant } from 'livekit-client';
import { startLiveKitAudioSession, stopLiveKitAudioSession } from './livekit-audio-session';
import { acquireConnectMicrophone, releaseConnectMicrophone } from './microphoneOwnership';

export type LiveKitSessionState = 'connecting' | 'ready' | 'receiving' | 'reconnecting' | 'disconnected';
export type LiveKitSessionListener = (state: LiveKitSessionState, speaker?: string, audioLevel?: number) => void;

/** One receive-capable room owner. The microphone is disabled on connection. */
export class LiveKitVoiceSession {
  private room: Room | null = null;
  private audioStarted = false;
  private publishing = false;
  private accountId?: string;
  private clientId?: string;
  private meter?: ReturnType<typeof setInterval>;
  private listener?: LiveKitSessionListener;
  private mediaState: LiveKitSessionState = 'disconnected';
  private emit(state: LiveKitSessionState, speaker?: string) {
    this.mediaState = state;
    this.listener?.(state, speaker, this.currentAudioLevel());
  }
  private readonly onConnected = () => this.emit('ready');
  private readonly onReconnecting = () => { void this.disableMicrophone(); this.emit('reconnecting'); };
  private readonly onReconnected = () => this.emit('ready');
  private readonly onDisconnected = () => { void this.disableMicrophone(); this.emit('disconnected'); };
  private readonly onSpeakers = (speakers: Participant[]) => {
    if (this.publishing) return;
    this.emit(speakers.length ? 'receiving' : 'ready', speakers[0]?.name || (speakers.length ? 'Team member' : undefined));
  };

  async connect(url: string, token: string, listener: LiveKitSessionListener, identity?: { accountId: string; clientId: string }) {
    await this.disconnect();
    this.listener = listener;
    this.accountId = identity?.accountId;
    this.clientId = identity?.clientId;
    this.emit('connecting');
    await startLiveKitAudioSession();
    this.audioStarted = true;
    const room = new Room({ adaptiveStream: true, dynacast: true });
    this.room = room;
    room.on(RoomEvent.Connected, this.onConnected);
    room.on(RoomEvent.Reconnecting, this.onReconnecting);
    room.on(RoomEvent.Reconnected, this.onReconnected);
    room.on(RoomEvent.Disconnected, this.onDisconnected);
    room.on(RoomEvent.ActiveSpeakersChanged, this.onSpeakers);
    try {
      await room.connect(url, token, { autoSubscribe: true });
      await room.localParticipant.setMicrophoneEnabled(false);
      this.startMeter();
      this.emit('ready');
    } catch (error) {
      await this.disconnect();
      throw error;
    }
  }

  isPublishing() { return this.publishing; }

  async enableMicrophone() {
    if (!this.room || this.room.state !== 'connected') throw new Error('Ari Connect room is not connected.');
    if (!this.accountId || !this.clientId) throw new Error('Ari Connect cannot publish without an authenticated session.');
    acquireConnectMicrophone(this.accountId, this.clientId);
    try {
      const publication = await this.room.localParticipant.setMicrophoneEnabled(true);
      if (!publication || publication.isMuted || !publication.track) {
        throw new Error('Microphone publication could not be confirmed.');
      }
      this.publishing = true;
    } catch (error) {
      await this.disableMicrophone();
      throw error;
    }
  }

  async disableMicrophone() {
    this.publishing = false;
    const room = this.room;
    if (room) {
      try { await room.localParticipant.setMicrophoneEnabled(false); } catch { /* disconnect is the final local safeguard */ }
    }
    if (this.clientId) releaseConnectMicrophone(this.clientId);
  }

  async disconnect() {
    this.stopMeter();
    const room = this.room;
    this.room = null;
    this.publishing = false;
    if (room) {
      try { await room.localParticipant.setMicrophoneEnabled(false); } catch { /* best effort before signaling disconnect */ }
      room.removeAllListeners();
      await room.disconnect().catch(() => {});
    }
    if (this.clientId) releaseConnectMicrophone(this.clientId);
    this.accountId = undefined;
    this.clientId = undefined;
    if (this.audioStarted) {
      this.audioStarted = false;
      await stopLiveKitAudioSession().catch(() => {});
    }
    this.mediaState = 'disconnected';
    this.listener?.('disconnected', undefined, 0);
    this.listener = undefined;
  }

  private currentAudioLevel() {
    const room = this.room;
    if (!room) return 0;
    if (this.publishing) return Math.max(0, Math.min(1, room.localParticipant.audioLevel ?? 0));
    let peak = 0;
    for (const participant of room.remoteParticipants.values()) peak = Math.max(peak, participant.audioLevel ?? 0);
    return Math.max(0, Math.min(1, peak));
  }

  private startMeter() {
    this.stopMeter();
    this.meter = setInterval(() => {
      if (!this.room || !this.listener || this.mediaState === 'disconnected' || this.mediaState === 'connecting') return;
      this.listener(this.mediaState, undefined, this.currentAudioLevel());
    }, 120);
  }

  private stopMeter() {
    if (this.meter) clearInterval(this.meter);
    this.meter = undefined;
  }
}
