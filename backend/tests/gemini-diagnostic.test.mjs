import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyGeminiFailure,
  GEMINI_DIAGNOSTIC_LIMITS,
  geminiDiagnosticCostEnvelope,
  validateDiagnosticCoaching,
  validateDiagnosticTranscript,
} from '../intelligence/gemini-diagnostic-guard.mjs';

test('Gemini one-off maximum paid-tier envelope stays below the authorized ceiling', () => {
  const envelope = geminiDiagnosticCostEnvelope([800, 800]);
  assert.equal(envelope.baseUsd, 0.004176);
  assert.equal(envelope.maximumUsd, 0.04176);
  assert.equal(envelope.maximumUsd < 0.10, true);
  assert.equal(GEMINI_DIAGNOSTIC_LIMITS.maxGenerationRequests, 2);
  assert.throws(() => geminiDiagnosticCostEnvelope([801, 800]), /token ceiling/);
});

test('Gemini diagnostic classifies auth, model, quota, rate-limit and timeout failures', () => {
  assert.equal(classifyGeminiFailure({ status: 401 }), 'authentication_failed');
  assert.equal(classifyGeminiFailure({ status: 404, message: 'This model is no longer available to new users.' }), 'model_unavailable');
  assert.equal(classifyGeminiFailure({ status: 404 }), 'endpoint_or_model_not_found');
  assert.equal(classifyGeminiFailure({ status: 429, message: 'resource exhausted' }), 'rate_limited');
  assert.equal(classifyGeminiFailure({ status: 429, message: 'quota exceeded' }), 'quota_exhausted');
  assert.equal(classifyGeminiFailure({ status: 403, message: 'billing account disabled' }), 'quota_or_rate_limit');
  assert.equal(classifyGeminiFailure({ name: 'TimeoutError' }), 'timeout');
  assert.equal(classifyGeminiFailure({ status: 503 }), 'provider_unavailable');
});

const transcript = {
  text: 'My bill went up and video calls keep freezing.',
  segments: [{ startMs: 400, endMs: 2400, speaker: 'Customer', text: 'My bill went up and video calls keep freezing.' }],
};

test('Gemini diagnostic accepts bounded timestamped transcript and evidence-grounded coaching', () => {
  assert.equal(validateDiagnosticTranscript(transcript, 3000), transcript);
  const result = {
    title: 'Exploring service reliability and cost',
    summary: 'The customer described a higher bill and unreliable calls.',
    outcome: 'inconclusive',
    trainingRelevance: 'improvement_opportunity',
    evidence: [{ quote: 'video calls keep freezing', startMs: 400, endMs: 2400, insight: 'The customer raised an impact that merits exploration.', kind: 'improvement', category: 'discovery_questions', confidence: 0.8 }],
    coaching: [{ action: 'Ask how the outages affect the customer before presenting an offer.', rationale: 'This clarifies the value they need.', evidenceQuote: 'video calls keep freezing' }],
  };
  assert.equal(validateDiagnosticCoaching(result, transcript, 3000), result);
  assert.throws(() => validateDiagnosticCoaching({ ...result, evidence: [{ ...result.evidence[0], quote: 'fabricated quote' }] }, transcript, 3000), /evidence quote or timestamp is invalid/);
  assert.throws(() => validateDiagnosticTranscript({ ...transcript, segments: [{ ...transcript.segments[0], endMs: 5000 }] }, 3000), /timestamps or segment text/);
});
