import { analyzeSession, isAvailable, summarize, transcribeFile } from '../src/onDevice/ariOnDevice';
import { chunkCharacterBudget, chunkTranscript } from '../src/onDevice/chunking';
import { groundCoachingItems, quoteExistsInTranscript } from '../src/onDevice/grounding';
import { SYNTHETIC_MULTI_TURN_SALES_TRANSCRIPT } from '../src/onDevice/types';

describe('on-device AI wrapper', () => {
  it('reports unavailability in Jest without fabricating speech or language-model readiness', async () => {
    const availability = await isAvailable();
    expect(availability.speech.available).toBe(false);
    expect(availability.languageModel.available).toBe(false);
    expect(availability.speech.detail.length).toBeGreaterThan(10);
    expect(availability.languageModel.detail.length).toBeGreaterThan(10);
    expect(['platform_unsupported', 'native_module_missing']).toContain(availability.speech.reason);
    expect(['platform_unsupported', 'native_module_missing']).toContain(availability.languageModel.reason);
  });

  it('requires a local audio URI before calling native transcription', async () => {
    await expect(transcribeFile('   ')).rejects.toThrow('A local audio file URI is required.');
  });

  it('requires a transcript before calling native summarization or analysis', async () => {
    await expect(summarize('   ')).rejects.toThrow('A transcript is required to summarize.');
    await expect(analyzeSession('   ')).rejects.toThrow('A transcript is required to analyze.');
  });

  it('refuses transcription when the native module is absent', async () => {
    await expect(transcribeFile('file:///tmp/synthetic-sales-fixture.wav')).rejects.toThrow(/on-device/i);
  });
});

describe('dynamic context-size chunking', () => {
  it('uses the reported context window instead of a hardcoded 4096-token budget', () => {
    const ios26 = chunkCharacterBudget(4_096);
    const ios27 = chunkCharacterBudget(8_192);
    expect(ios26).toBe((4_096 - 1_200) * 4);
    expect(ios27).toBe((8_192 - 1_200) * 4);
    expect(ios27).toBeGreaterThan(ios26);
  });

  it('splits a long transcript into fewer chunks at 8192 tokens than at 4096', () => {
    const sentence = 'The customer asked about price. ';
    const transcript = sentence.repeat(400);
    const small = chunkTranscript(transcript, chunkCharacterBudget(4_096, 1_800));
    const large = chunkTranscript(transcript, chunkCharacterBudget(8_192, 1_800));
    expect(small.length).toBeGreaterThan(1);
    expect(large.length).toBeLessThan(small.length);
    expect(large.join(' ')).toContain('The customer asked about price.');
  });
});

describe('coaching quote grounding', () => {
  const transcript = SYNTHETIC_MULTI_TURN_SALES_TRANSCRIPT;

  it('accepts exact quotes that appear in the transcript', () => {
    expect(quoteExistsInTranscript('Price is the main issue.', transcript)).toBe(true);
    const grounded = groundCoachingItems([
      { action: 'Send the proposal Friday', rationale: 'The customer asked for it.', evidenceQuote: 'Send the proposal on Friday' },
    ], transcript);
    expect(grounded.droppedUngroundedQuotes).toBe(0);
    expect(grounded.coaching[0].evidenceQuote).toBe('Send the proposal on Friday');
  });

  it('drops ungrounded quotes instead of showing fabricated evidence', () => {
    const grounded = groundCoachingItems([
      { action: 'Offer a discount', rationale: 'Invented.', evidenceQuote: 'Give me 40 percent off today' },
      { action: 'Follow up Friday', rationale: 'The customer asked for a proposal.', evidenceQuote: 'Send the proposal on Friday' },
    ], transcript);
    expect(grounded.droppedUngroundedQuotes).toBe(1);
    expect(grounded.coaching[0].evidenceQuote).toBeNull();
    expect(grounded.coaching[0].action).toBe('Offer a discount');
    expect(grounded.coaching[1].evidenceQuote).toBe('Send the proposal on Friday');
  });
});
