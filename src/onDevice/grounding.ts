export type CoachingItemInput = {
  action: string;
  rationale: string;
  evidenceQuote?: string | null;
};

export type GroundedCoachingItem = {
  action: string;
  rationale: string;
  evidenceQuote: string | null;
};

export type QuoteGroundingResult = {
  coaching: GroundedCoachingItem[];
  droppedUngroundedQuotes: number;
};

export function quoteExistsInTranscript(quote: string, transcript: string): boolean {
  const needle = quote.trim().toLocaleLowerCase();
  if (!needle) return false;
  return transcript.toLocaleLowerCase().includes(needle);
}

export function groundCoachingItems(items: CoachingItemInput[], transcript: string): QuoteGroundingResult {
  let droppedUngroundedQuotes = 0;
  const coaching: GroundedCoachingItem[] = [];
  for (const item of items) {
    const action = item.action.trim();
    const rationale = item.rationale.trim();
    if (!action || !rationale) continue;
    const quote = item.evidenceQuote?.trim() ?? '';
    if (!quote) {
      coaching.push({ action, rationale, evidenceQuote: null });
      continue;
    }
    if (quoteExistsInTranscript(quote, transcript)) {
      coaching.push({ action, rationale, evidenceQuote: quote });
      continue;
    }
    droppedUngroundedQuotes += 1;
    coaching.push({ action, rationale, evidenceQuote: null });
  }
  return { coaching, droppedUngroundedQuotes };
}
