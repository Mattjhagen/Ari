import { Room, RoomEvent, type Participant } from 'livekit-client';
import { startLiveKitAudioSession, stopLiveKitAudioSession } from './livekit-audio-session';

export type LiveKitSessionState = 'connecting' | 'ready' | 'receiving' | 'reconnecting' | 'disconnected';

/** One receive-capable room owner. The microphone is disabled on connection. */
export class LiveKitVoiceSession {
  private room: Room | null = null;
  private audioStarted = false;
  private listener?: (state: LiveKitSessionState, speaker?: string) => void;
  private readonly onConnected = () => this.listener?.('ready');
  private readonly onReconnecting = () => { void this.disableMicrophone(); this.listener?.('reconnecting'); };
  private readonly onReconnected = () => this.listener?.('ready');
  private readonly onDisconnected = () => { void this.disableMicrophone(); this.listener?.('disconnected'); };
  private readonly onSpeakers = (speakers: Participant[]) => this.listener?.(speakers.length ? 'receiving' : 'ready', speakers[0]?.name || (speakers.length ? 'Team member' : undefined));

  async connect(url: string, token: string, listener: (state: LiveKitSessionState, speaker?: string) => void) {
    await this.disconnect();
    this.listener = listener;
    this.listener('connecting');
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
      this.listener('ready');
    } catch (error) {
      await this.disconnect();
      throw error;
    }
  }

  async enableMicrophone() {
    if (!this.room || this.room.state !== 'connected') throw new Error('Ari Connect room is not connected.');
    const publication = await this.room.localParticipant.setMicrophoneEnabled(true);
    if (!publication || publication.isMuted || !publication.track) {
      await this.disableMicrophone();
      throw new Error('Microphone publication could not be confirmed.');
    }
  }

  async disableMicrophone() {
    const room = this.room;
    if (!room) return;
    try { await room.localParticipant.setMicrophoneEnabled(false); } catch { /* disconnect is the final local safeguard */ }
  }

  async disconnect() {
    const room = this.room;
    this.room = null;
    if (room) {
      try { await room.localParticipant.setMicrophoneEnabled(false); } catch { /* best effort before signaling disconnect */ }
      room.removeAllListeners();
      await room.disconnect().catch(() => {});
    }
    if (this.audioStarted) {
      this.audioStarted = false;
      await stopLiveKitAudioSession().catch(() => {});
    }
    this.listener?.('disconnected');
    this.listener = undefined;
  }
}
