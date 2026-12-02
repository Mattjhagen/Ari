export const WORKSPACE_PRACTICES = ['field-sales', 'clinic', 'general'] as const;
export type WorkspacePractice = (typeof WORKSPACE_PRACTICES)[number];

export function isWorkspacePractice(value: unknown): value is WorkspacePractice {
  return typeof value === 'string' && (WORKSPACE_PRACTICES as readonly string[]).includes(value);
}

export function normalizeWorkspacePractice(value: unknown): WorkspacePractice {
  return isWorkspacePractice(value) ? value : 'field-sales';
}

export type PracticeCopy = {
  id: WorkspacePractice;
  label: string;
  todayHeading: string;
  overviewTab: string;
  interactionNoun: string;
  hostRole: string;
  guestRole: string;
  orbInstruction: string;
  prompts: string[];
  consentTitle: string;
  consentBody: string;
  startChoice: string;
  emptyOverview: string;
  overviewTitle: string;
  statedItemsTitle: string;
  privacyNote: string;
  disclaimer: string;
};

const copy: Record<WorkspacePractice, PracticeCopy> = {
  'field-sales': {
    id: 'field-sales',
    label: 'Field sales',
    todayHeading: 'Your field rhythm',
    overviewTab: 'Coaching',
    interactionNoun: 'customer conversation',
    hostRole: 'Representative',
    guestRole: 'Customer',
    orbInstruction: 'Tap the orb to start a field session',
    prompts: ['Brief me on my day', 'What’s my next callback?', 'Summarize my manager’s update', 'Find news relevant to my territory', 'Help me practice a sales objection'],
    consentTitle: 'Confirm participant consent',
    consentBody: 'Confirm that everyone participating has been informed and agreed to this recording, and that your organization permits it. This confirmation is stored with the local recording. Field audio stays encrypted on this device until you separately authorize private upload and AI processing.',
    startChoice: 'Consented field conversation',
    emptyOverview: 'No coaching has been generated yet. Results appear here only after successful provider processing.',
    overviewTitle: 'Conversation coaching',
    statedItemsTitle: 'What was stated',
    privacyNote: 'Consented recordings are encrypted and kept on this device; they are not uploaded or sent to AI until you separately authorize those steps.',
    disclaimer: '',
  },
  clinic: {
    id: 'clinic',
    label: 'Clinic visits',
    todayHeading: 'Your visit rhythm',
    overviewTab: 'Overview',
    interactionNoun: 'visit',
    hostRole: 'Clinician',
    guestRole: 'Patient',
    orbInstruction: 'Tap the orb to start a consented visit recording',
    prompts: ['Show today’s visit list', 'What did this visit cover?', 'List what the patient stated', 'What follow-up was mentioned?', 'Open the visit transcript'],
    consentTitle: 'Confirm patient and participant consent',
    consentBody: 'Confirm that every patient and participant has been informed and agreed to this recording, and that your organization permits it. Ari is not an EHR and is not a HIPAA-certified medical record. Visit audio stays encrypted on this device until you separately authorize private upload and AI processing. Ari does not diagnose or prescribe.',
    startChoice: 'Consented clinic visit',
    emptyOverview: 'A visit overview appears only after authorized processing. Local transcripts stay on this device.',
    overviewTitle: 'Visit overview',
    statedItemsTitle: 'Everything stated',
    privacyNote: 'Clinic recordings stay encrypted on this device. Upload and AI processing require separate authorization. Ari does not replace a medical record.',
    disclaimer: 'Ari documents what was said. It does not diagnose, treat, or replace clinical judgment.',
  },
  general: {
    id: 'general',
    label: 'General conversations',
    todayHeading: 'Your conversation rhythm',
    overviewTab: 'Overview',
    interactionNoun: 'conversation',
    hostRole: 'Host',
    guestRole: 'Participant',
    orbInstruction: 'Tap the orb to start a consented recording',
    prompts: ['Summarize the last conversation', 'What was stated?', 'What follow-up was mentioned?', 'Find related notes', 'Open the transcript'],
    consentTitle: 'Confirm participant consent',
    consentBody: 'Confirm that everyone participating has been informed and agreed to this recording, and that your organization permits it. Audio stays encrypted on this device until you separately authorize private upload and AI processing.',
    startChoice: 'Consented conversation',
    emptyOverview: 'An overview of what was stated appears only after authorized processing.',
    overviewTitle: 'Conversation overview',
    statedItemsTitle: 'Everything stated',
    privacyNote: 'Consented recordings are encrypted on this device until you separately authorize upload or AI processing.',
    disclaimer: '',
  },
};

export function practiceCopy(practice: unknown): PracticeCopy {
  return copy[normalizeWorkspacePractice(practice)];
}

export function displaySpeaker(speaker: string | undefined, practice: unknown) {
  const labels = practiceCopy(practice);
  if (speaker === 'Representative') return labels.hostRole;
  if (speaker === 'Customer') return labels.guestRole;
  if (!speaker || speaker === 'Unknown') return 'Speaker unknown';
  return speaker;
}
