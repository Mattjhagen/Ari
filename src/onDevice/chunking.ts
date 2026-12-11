/** Mirrors `OnDeviceChunking.characterBudget` in the Swift module. */
export function chunkCharacterBudget(contextSize: number, reservedTokens = 1_200): number {
  const size = Number.isFinite(contextSize) && contextSize > 0 ? Math.floor(contextSize) : 4_096;
  const usableTokens = Math.max(512, size - reservedTokens);
  return Math.max(2_000, usableTokens * 4);
}

/** Mirrors `OnDeviceChunking.chunkTranscript` in the Swift module. */
export function chunkTranscript(text: string, maxChars: number): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxChars) return [trimmed];
  const chunks: string[] = [];
  let remaining = trimmed;
  while (remaining.length > 0) {
    if (remaining.length <= maxChars) {
      chunks.push(remaining);
      break;
    }
    const window = remaining.slice(0, maxChars);
    let breakAt = -1;
    for (let index = window.length - 1; index > 0; index -= 1) {
      const char = window[index];
      if (char === '\n' || char === '.' || char === '?' || char === '!') {
        breakAt = index;
        break;
      }
    }
    const end = breakAt > 0 ? breakAt + 1 : maxChars;
    const chunk = remaining.slice(0, end).trim();
    if (!chunk) {
      chunks.push(remaining.slice(0, maxChars));
      remaining = remaining.slice(maxChars);
    } else {
      chunks.push(chunk);
      remaining = remaining.slice(end).trim();
    }
  }
  return chunks;
}
