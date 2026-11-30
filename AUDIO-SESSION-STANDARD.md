# Audio Session Standard

A single central audio-session owner arbitrates recording, private conversation capture, team media, preview, coaching narration and original-evidence playback. Each transition is explicit and mutually exclusive where microphones or output routes conflict.

Recording is deliberate, consent-aware and visibly indicated by the OS and app. Preserve screen-off behavior already verified on Pixel; do not regress its foreground recording service/notification. Playback components request ownership but never manually release hook-managed Expo Audio shared objects. Cancel asynchronous URI/player work when an owner ends. No stale shared-object calls, overlapping player or player creation per list row.

Private AI speech cannot replace an active work recording. PTT cannot publish a customer conversation. Interrupted/finalized metadata and unuploaded encrypted audio remain recoverable. iOS AVAudioSession/background audio and ActivityKit require separate native physical verification; shared TypeScript is not proof of iOS support.
