import test from 'node:test';
import assert from 'node:assert/strict';
import { analysisInstruction, normalizeWorkspacePractice, validateAnalysis } from '../intelligence/analysis-schema.mjs';

const transcript = {
  text: 'The headache started yesterday. Call me Friday.',
  segments: [
    { startMs: 0, endMs: 900, speaker: 'Customer', text: 'The headache started yesterday.' },
    { startMs: 1000, endMs: 1800, speaker: 'Representative', text: 'Call me Friday.' },
  ],
};

test('clinic analysis instructions forbid diagnosis', () => {
  assert.equal(normalizeWorkspacePractice('clinic'), 'clinic');
  assert.match(analysisInstruction('clinic'), /Do not diagnose/);
  assert.doesNotMatch(analysisInstruction('field-sales'), /Do not diagnose/);
});

test('statedItems must quote the transcript and missing statedItems become empty', () => {
  const base = {
    title: 'Visit notes', summary: 'The caller described a headache and asked for Friday.',
    outcome: 'information_captured', trainingRelevance: 'insufficient_evidence', categories: ['stated_items'],
    strengths: [], weaknesses: [], objections: [], leads: [], callbacks: [], coaching: [],
    evidence: [{ startMs: 0, endMs: 900, quote: 'The headache started yesterday.', insight: 'A symptom was stated.', kind: 'positive', category: 'stated_items', suggestedAlternative: null, confidence: 0.8 }],
  };
  const withItems = validateAnalysis({
    ...base,
    statedItems: [{ statement: 'Headache started yesterday', evidenceQuote: 'The headache started yesterday.' }],
  }, transcript, 2000);
  assert.equal(withItems.statedItems.length, 1);
  const withoutItems = validateAnalysis(base, transcript, 2000);
  assert.equal(withoutItems.statedItems, undefined);
  assert.throws(() => validateAnalysis({
    ...base,
    statedItems: [{ statement: 'Invented diagnosis', evidenceQuote: 'This quote is not in the transcript.' }],
  }, transcript, 2000), /statedItems/);
});
