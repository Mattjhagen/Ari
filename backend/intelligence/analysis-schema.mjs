export const WORKSPACE_PRACTICES = ['field-sales', 'clinic', 'home-services', 'real-estate', 'insurance', 'education', 'inspections', 'general'];
export const CONVERSATION_OUTCOMES = [
  'successful_sale', 'interested_prospect', 'follow_up_requested', 'declined_offer', 'no_answer',
  'visit_completed', 'information_captured', 'inconclusive', 'unknown',
];
export const TRAINING_RELEVANCE = ['strong_example', 'improvement_opportunity', 'mixed_performance', 'low_training_value', 'insufficient_evidence'];
export const COACHING_CATEGORIES = [
  'opening_approach', 'rapport_building', 'discovery_questions', 'active_listening', 'objection_handling',
  'competitor_discussion', 'pricing', 'product_knowledge', 'value_explanation', 'closing_techniques',
  'follow_up', 'professionalism', 'customer_experience', 'stated_items', 'next_steps', 'concerns', 'visit_flow',
];

export function normalizeWorkspacePractice(value) {
  return WORKSPACE_PRACTICES.includes(value) ? value : 'field-sales';
}

const PRACTICE_GUARD = {
  clinic: ' This is a consented clinical or care conversation. Do not diagnose, prescribe, or invent unstated medical facts, conditions, medications, or plans. List only statements present in the transcript. Ari is documenting what was said, not providing clinical decision support.',
  insurance: ' This is a consented insurance conversation. Do not invent coverage, exclusions, premiums, or claim outcomes. List only statements present in the transcript.',
  education: ' This is a consented education conference. Do not invent grades, diagnoses, or official student-record facts. List only statements present in the transcript.',
  inspections: ' This is a consented inspection conversation. Do not certify a property or invent unstated defects. List only statements present in the transcript.',
  'field-sales': ' This is a sales conversation. Commercial outcome and interaction quality are separate judgments. Do not invent customer facts, outcomes, commitments, quotes, objections, product information, or timestamps.',
  'home-services': ' This is a consented home-service visit. Do not invent unstated repairs, prices, or safety findings. List only statements present in the transcript.',
  'real-estate': ' This is a consented real-estate conversation. Do not invent offers, contingencies, or legal conclusions. List only statements present in the transcript.',
  general: ' This is a consented general conversation. Do not invent facts, names, or commitments that are not spoken.',
};

export function analysisInstruction(practice) {
  const kind = normalizeWorkspacePractice(practice);
  return `Analyze this conversation using only the transcript and its timestamped segments as evidence.${PRACTICE_GUARD[kind]} Return JSON with exactly: title (short factual string), summary (string), statedItems (array of {statement:string,evidenceQuote:string} covering distinct spoken points), outcome (one of ${CONVERSATION_OUTCOMES.join('|')}), trainingRelevance (one of ${TRAINING_RELEVANCE.join('|')}), categories (array chosen from ${COACHING_CATEGORIES.join('|')}), strengths (array of {claim:string,evidenceQuote:string}), weaknesses (array of {claim:string,evidenceQuote:string}), objections (array of {text:string,response:string|null,evidenceQuote:string|null}), leads (array of {detail:string,evidenceQuote:string}), callbacks (array of {detail:string,evidenceQuote:string}), coaching (array of {action:string,rationale:string,evidenceQuote:string|null}), evidence (array of {startMs:number,endMs:number,quote:string,insight:string,kind:"positive"|"improvement",category:string,suggestedAlternative:string|null,confidence:number}). Every quote must exactly match spoken transcript words. Use unknown or insufficient_evidence when uncertain. Use a timestamp range overlapping its cited transcript segment and within the recording.`;
}

export function validateAnalysis(result, transcript, durationMs) {
  const required = ['title', 'summary', 'outcome', 'trainingRelevance', 'categories', 'strengths', 'weaknesses', 'objections', 'leads', 'callbacks', 'coaching', 'evidence'];
  for (const key of required) if (!(key in result)) throw new Error(`Structured output missing ${key}.`);
  if (typeof result.title !== 'string' || !result.title.trim() || result.title.length > 100 || typeof result.summary !== 'string' || !result.summary.trim() || result.summary.length > 2000) throw new Error('Title or summary is invalid.');
  if (!CONVERSATION_OUTCOMES.includes(result.outcome) || !TRAINING_RELEVANCE.includes(result.trainingRelevance) || !Array.isArray(result.categories) || result.categories.some(category => !COACHING_CATEGORIES.includes(category))) throw new Error('Invalid conversation classification.');
  for (const key of ['strengths', 'weaknesses', 'objections', 'leads', 'callbacks', 'coaching', 'evidence']) if (!Array.isArray(result[key])) throw new Error(`Field ${key} was not an array.`);
  if (result.statedItems !== undefined && !Array.isArray(result.statedItems)) throw new Error('statedItems was not an array.');
  const statedItems = Array.isArray(result.statedItems) ? result.statedItems : [];
  const transcriptText = transcript.text.toLocaleLowerCase();
  const evidenceQuote = value => typeof value === 'string' && transcriptText.includes(value.toLocaleLowerCase());
  for (const item of result.evidence) {
    if (!Number.isFinite(item.startMs) || !Number.isFinite(item.endMs) || item.startMs < 0 || item.endMs <= item.startMs || item.endMs > durationMs + 1000 || typeof item.quote !== 'string' || !transcriptText.includes(item.quote.toLocaleLowerCase()) || typeof item.insight !== 'string' || !['positive', 'improvement'].includes(item.kind) || !COACHING_CATEGORIES.includes(item.category) || !(item.suggestedAlternative === null || typeof item.suggestedAlternative === 'string') || !Number.isFinite(item.confidence) || item.confidence < 0 || item.confidence > 1) throw new Error('Evidence was not grounded in the transcript or had invalid timestamps.');
    const citedSegment = transcript.segments?.find(segment => segment.text.toLocaleLowerCase().includes(item.quote.toLocaleLowerCase()));
    if (!citedSegment || item.startMs > citedSegment.endMs + 500 || item.endMs < citedSegment.startMs - 500) throw new Error('Evidence timestamps do not overlap the quoted transcript segment.');
  }
  for (const key of ['strengths', 'weaknesses']) for (const item of result[key]) if (!item || typeof item.claim !== 'string' || !evidenceQuote(item.evidenceQuote)) throw new Error(`${key} must cite exact transcript evidence.`);
  for (const key of ['leads', 'callbacks']) for (const item of result[key]) if (!item || typeof item !== 'object' || !evidenceQuote(item.evidenceQuote)) throw new Error(`${key} must cite exact transcript evidence.`);
  for (const item of result.objections) if (!item || typeof item !== 'object' || typeof item.text !== 'string' || !(item.evidenceQuote === null || evidenceQuote(item.evidenceQuote))) throw new Error('Objection output is not grounded in the transcript.');
  for (const item of result.coaching) if (!item || typeof item !== 'object' || typeof item.action !== 'string' || typeof item.rationale !== 'string' || (item.evidenceQuote !== null && !evidenceQuote(item.evidenceQuote))) throw new Error('Coaching output is invalid or ungrounded.');
  for (const item of statedItems) {
    if (!item || typeof item.statement !== 'string' || !item.statement.trim() || item.statement.length > 400 || !evidenceQuote(item.evidenceQuote)) throw new Error('statedItems must quote exact transcript evidence.');
  }
  if (result.statedItems === undefined) return result;
  return { ...result, statedItems };
}
