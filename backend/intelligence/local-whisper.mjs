import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const runnerPath = fileURLToPath(new URL('./local_whisper.py', import.meta.url));

/** CPU-bounded local Whisper adapter. The runner receives audio on stdin and removes its temporary file. */
export class LocalWhisperAdapter {
  constructor({ python = 'python3', modelPath, modelId = 'faster-whisper-tiny.en', threads = 2, memoryLimitMb = 2048, timeoutMs = 180_000, execute = runWhisper } = {}) {
    if (!modelPath || !modelPath.startsWith('/')) throw new Error('A local Whisper model directory must be configured as an absolute path.');
    if (!Number.isInteger(threads) || threads < 1 || threads > 4) throw new Error('Local Whisper CPU threads must be between 1 and 4.');
    if (!Number.isInteger(memoryLimitMb) || memoryLimitMb < 1024 || memoryLimitMb > 4096) throw new Error('Local Whisper memory limit must be between 1024 and 4096 MiB.');
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 15 * 60_000) throw new Error('Local Whisper timeout must be between 1 second and 15 minutes.');
    this.python = python;
    this.modelPath = modelPath;
    this.modelId = modelId;
    this.threads = threads;
    this.memoryLimitMb = memoryLimitMb;
    this.timeoutMs = timeoutMs;
    this.execute = execute;
  }

  async transcribe(bytes, mimeType, durationMs) {
    if (!Buffer.isBuffer(bytes) && !(bytes instanceof Uint8Array)) throw new Error('Local transcription requires audio bytes.');
    if (!Number.isFinite(durationMs) || durationMs <= 0) throw new Error('Recording duration is required for local transcription.');
    const result = await this.execute({ python: this.python, modelPath: this.modelPath, modelId: this.modelId, threads: this.threads, memoryLimitMb: this.memoryLimitMb, timeoutMs: this.timeoutMs, runnerPath, bytes: Buffer.from(bytes), mimeType });
    if (typeof result.text !== 'string' || !result.text.trim() || !Array.isArray(result.segments) || typeof result.language !== 'string' || !Number.isFinite(result.processingMs)) throw new Error('Local transcription returned an incomplete result.');
    let lastEnd = 0;
    for (const segment of result.segments) {
      if (!Number.isFinite(segment.startMs) || !Number.isFinite(segment.endMs) || segment.startMs < lastEnd || segment.endMs <= segment.startMs || segment.endMs > durationMs + 1000 || typeof segment.text !== 'string' || !segment.text.trim()) throw new Error('Local transcription returned invalid timestamped segments.');
      segment.speaker = 'Unknown';
      lastEnd = segment.endMs;
    }
    return { ...result, provider: 'faster-whisper', model: result.model ?? this.modelPath, speakerSeparation: 'unavailable', durationMs };
  }
}

function runWhisper({ python, modelPath, modelId, threads, memoryLimitMb, timeoutMs, runnerPath, bytes }) {
  return new Promise((resolve, reject) => {
    const child = spawn(python, [runnerPath, modelPath, String(threads), modelId, String(memoryLimitMb)], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, OMP_NUM_THREADS: String(threads), OPENBLAS_NUM_THREADS: '1', OMP_WAIT_POLICY: 'PASSIVE' } });
    const stdout = []; const stderr = [];
    let outputBytes = 0; let errorBytes = 0; let settled = false;
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    const fail = error => { if (settled) return; settled = true; clearTimeout(timer); reject(error); };
    child.stdout.on('data', chunk => { outputBytes += chunk.length; if (outputBytes > 1_000_000) { child.kill('SIGKILL'); fail(new Error('Local transcription response exceeded its limit.')); } else stdout.push(chunk); });
    child.stderr.on('data', chunk => { errorBytes += chunk.length; if (errorBytes < 16_000) stderr.push(chunk); });
    child.on('error', () => fail(new Error('Local transcription runtime could not start.')));
    child.on('close', code => {
      if (settled) return;
      clearTimeout(timer);
      if (code !== 0) { fail(new Error(timedOut ? 'Local transcription exceeded its runtime limit.' : 'Local transcription runtime failed.')); return; }
      try { settled = true; resolve(JSON.parse(Buffer.concat(stdout).toString('utf8'))); }
      catch { fail(new Error('Local transcription returned invalid JSON.')); }
    });
    child.stdin.on('error', () => {});
    child.stdin.end(bytes);
    timer.unref?.();
  });
}
