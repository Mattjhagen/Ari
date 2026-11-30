# Conversation Intelligence Standard

## Evidence-first pipeline

Persist each authorized job stage independently: source recording metadata, verified upload, transcript, structured analysis, coaching/evidence, optional speech. A provider failure leaves a durable retryable state and does not remove a verified upstream result. Only synthetic conversations are allowed in development.

## Transcript contract

Retain provider/model, language, processing time, duration, timestamped segments and speaker uncertainty. Never infer speaker identity when the provider cannot establish it. Validate segment bounds against original duration and require meaningful segment text to correspond to the transcript.

## Analysis contract

Commercial outcome and coaching quality are separate classifications. Every substantive observation must cite an exact transcript excerpt; evidence moments include category, kind, confidence, and start/end times overlapping the cited segment and inside the recording. Reject unsupported quotations, invalid categories, invented outcomes and out-of-range times. Treat model output as untrusted until schema validation passes.

## Playback and privacy

Evidence playback requires an authorized retained original and uses the centralized audio owner. Do not synthesize customer voices or treat a signed URL as authorization without an authenticated server check. Private Ari conversation, role-play, employer-authorized recording and shared training data are separate privacy domains. AI coaching supports human development and is not an automated employment decision.
