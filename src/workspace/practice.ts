export const WORKSPACE_PRACTICES = ['field-sales', 'clinic', 'home-services', 'real-estate', 'insurance', 'education', 'inspections', 'general'] as const;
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
  intelTopics: string[];
};

const onDevice = 'Audio stays encrypted on this device until you separately authorize private upload and AI processing.';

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
    prompts: ['Brief me on my day', 'What’s my next callback?', 'Find news for my territory', 'Help me practice an objection', 'What did this customer state?'],
    consentTitle: 'Confirm participant consent',
    consentBody: `Confirm that everyone participating has been informed and agreed to this recording, and that your organization permits it. ${onDevice}`,
    startChoice: 'Consented field conversation',
    emptyOverview: 'No coaching has been generated yet. Results appear here only after successful provider processing.',
    overviewTitle: 'Conversation coaching',
    statedItemsTitle: 'What was stated',
    privacyNote: 'Consented recordings stay on this device until you separately authorize upload or AI.',
    disclaimer: '',
    intelTopics: ['broadband', 'fiber', 'telecommunications', 'technology', 'business'],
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
    prompts: ['What did this visit cover?', 'List what the patient stated', 'What follow-up was mentioned?', 'Open the visit transcript', 'Show health news'],
    consentTitle: 'Confirm patient and participant consent',
    consentBody: `Confirm that every patient and participant has been informed and agreed to this recording, and that your organization permits it. Ari is not an EHR and is not a HIPAA-certified medical record. Ari does not diagnose or prescribe. ${onDevice}`,
    startChoice: 'Consented clinic visit',
    emptyOverview: 'A visit overview appears only after authorized processing. Local transcripts stay on this device.',
    overviewTitle: 'Visit overview',
    statedItemsTitle: 'Everything stated',
    privacyNote: 'Clinic recordings stay on this device. Ari does not replace a medical record.',
    disclaimer: 'Ari documents what was said. It does not diagnose, treat, or replace clinical judgment.',
    intelTopics: ['healthcare', 'public health', 'research'],
  },
  'home-services': {
    id: 'home-services',
    label: 'Home services',
    todayHeading: 'Your service rhythm',
    overviewTab: 'Overview',
    interactionNoun: 'service visit',
    hostRole: 'Technician',
    guestRole: 'Homeowner',
    orbInstruction: 'Tap the orb to start a consented service visit',
    prompts: ['What did the homeowner report?', 'What work was agreed?', 'What follow-up was mentioned?', 'Energy and safety news', 'Open the visit transcript'],
    consentTitle: 'Confirm household consent',
    consentBody: `Confirm that everyone in the household participating has been informed and agreed to this recording, and that your organization permits it. ${onDevice}`,
    startChoice: 'Consented service visit',
    emptyOverview: 'A service overview appears only after authorized processing.',
    overviewTitle: 'Service overview',
    statedItemsTitle: 'Everything stated',
    privacyNote: 'Service-visit recordings stay on this device until you separately authorize upload or AI.',
    disclaimer: '',
    intelTopics: ['energy', 'home improvement', 'safety'],
  },
  'real-estate': {
    id: 'real-estate',
    label: 'Real estate',
    todayHeading: 'Your showing rhythm',
    overviewTab: 'Overview',
    interactionNoun: 'showing',
    hostRole: 'Agent',
    guestRole: 'Client',
    orbInstruction: 'Tap the orb to start a consented showing',
    prompts: ['What did the client ask for?', 'What conditions were mentioned?', 'What follow-up was agreed?', 'Housing and consumer news', 'Open the showing transcript'],
    consentTitle: 'Confirm participant consent',
    consentBody: `Confirm that every client and participant has been informed and agreed to this recording, and that your organization permits it. ${onDevice}`,
    startChoice: 'Consented showing',
    emptyOverview: 'A showing overview appears only after authorized processing.',
    overviewTitle: 'Showing overview',
    statedItemsTitle: 'Everything stated',
    privacyNote: 'Showing recordings stay on this device until you separately authorize upload or AI.',
    disclaimer: '',
    intelTopics: ['housing', 'consumer protection', 'business'],
  },
  insurance: {
    id: 'insurance',
    label: 'Insurance',
    todayHeading: 'Your appointment rhythm',
    overviewTab: 'Overview',
    interactionNoun: 'appointment',
    hostRole: 'Advisor',
    guestRole: 'Client',
    orbInstruction: 'Tap the orb to start a consented appointment',
    prompts: ['What coverage questions were asked?', 'What did the client state?', 'What follow-up was mentioned?', 'Consumer protection news', 'Open the appointment transcript'],
    consentTitle: 'Confirm participant consent',
    consentBody: `Confirm that every client and participant has been informed and agreed to this recording, and that your organization permits it. Ari does not determine coverage or claims. ${onDevice}`,
    startChoice: 'Consented appointment',
    emptyOverview: 'An appointment overview appears only after authorized processing.',
    overviewTitle: 'Appointment overview',
    statedItemsTitle: 'Everything stated',
    privacyNote: 'Appointment recordings stay on this device. Ari does not determine coverage.',
    disclaimer: 'Ari documents what was said. It does not bind coverage or settle claims.',
    intelTopics: ['consumer protection', 'labor', 'business'],
  },
  education: {
    id: 'education',
    label: 'Education',
    todayHeading: 'Your conference rhythm',
    overviewTab: 'Overview',
    interactionNoun: 'conference',
    hostRole: 'Educator',
    guestRole: 'Family',
    orbInstruction: 'Tap the orb to start a consented conference',
    prompts: ['What did the family state?', 'What goals were mentioned?', 'What follow-up was agreed?', 'Research and education news', 'Open the conference transcript'],
    consentTitle: 'Confirm family and participant consent',
    consentBody: `Confirm that every parent, student, and participant has been informed and agreed to this recording, and that your organization permits it. Ari is not a student information system. ${onDevice}`,
    startChoice: 'Consented conference',
    emptyOverview: 'A conference overview appears only after authorized processing.',
    overviewTitle: 'Conference overview',
    statedItemsTitle: 'Everything stated',
    privacyNote: 'Conference recordings stay on this device. Ari is not a student record system.',
    disclaimer: 'Ari documents what was said. It does not replace an official student record.',
    intelTopics: ['education', 'research', 'technology'],
  },
  inspections: {
    id: 'inspections',
    label: 'Inspections',
    todayHeading: 'Your inspection rhythm',
    overviewTab: 'Overview',
    interactionNoun: 'inspection',
    hostRole: 'Inspector',
    guestRole: 'Client',
    orbInstruction: 'Tap the orb to start a consented inspection',
    prompts: ['What findings were stated?', 'What did the client ask?', 'What follow-up was mentioned?', 'Standards and safety news', 'Open the inspection transcript'],
    consentTitle: 'Confirm participant consent',
    consentBody: `Confirm that everyone participating has been informed and agreed to this recording, and that your organization permits it. Ari is not a certified inspection report. ${onDevice}`,
    startChoice: 'Consented inspection',
    emptyOverview: 'An inspection overview appears only after authorized processing.',
    overviewTitle: 'Inspection overview',
    statedItemsTitle: 'Everything stated',
    privacyNote: 'Inspection recordings stay on this device. Ari is not a certified report.',
    disclaimer: 'Ari documents what was said. It does not certify a property or replace a written inspection report.',
    intelTopics: ['standards', 'safety', 'energy'],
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
    consentBody: `Confirm that everyone participating has been informed and agreed to this recording, and that your organization permits it. ${onDevice}`,
    startChoice: 'Consented conversation',
    emptyOverview: 'An overview of what was stated appears only after authorized processing.',
    overviewTitle: 'Conversation overview',
    statedItemsTitle: 'Everything stated',
    privacyNote: 'Consented recordings stay on this device until you separately authorize upload or AI.',
    disclaimer: '',
    intelTopics: ['technology', 'business'],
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

export function applyPracticeTopics(current: string[], previous: unknown, next: unknown) {
  const previousTopics = new Set(practiceCopy(previous).intelTopics.map(topic => topic.toLowerCase()));
  const kept = current.filter(topic => !previousTopics.has(topic.toLowerCase()));
  return [...new Set([...practiceCopy(next).intelTopics.map(topic => topic.toLowerCase()), ...kept])].slice(0, 25);
}
