import { applyPracticeTopics, displaySpeaker, normalizeWorkspacePractice, practiceCopy } from '@/workspace/practice';

describe('workspace practice', () => {
  it('defaults unknown values to field sales', () => {
    expect(normalizeWorkspacePractice('clinic')).toBe('clinic');
    expect(normalizeWorkspacePractice('unknown')).toBe('field-sales');
  });

  it('uses clinic copy for visits and stated-item overview', () => {
    const clinic = practiceCopy('clinic');
    expect(clinic.overviewTab).toBe('Overview');
    expect(clinic.guestRole).toBe('Patient');
    expect(clinic.statedItemsTitle).toBe('Everything stated');
    expect(clinic.consentBody).toMatch(/not an EHR/i);
    expect(clinic.disclaimer).toMatch(/does not diagnose/i);
  });

  it('maps transcript speakers to the selected practice', () => {
    expect(displaySpeaker('Customer', 'clinic')).toBe('Patient');
    expect(displaySpeaker('Representative', 'clinic')).toBe('Clinician');
    expect(displaySpeaker('Unknown', 'general')).toBe('Speaker unknown');
  });

  it('attaches field-relevant Intel topics and replaces the previous practice set', () => {
    expect(practiceCopy('home-services').intelTopics).toEqual(expect.arrayContaining(['energy', 'safety']));
    expect(practiceCopy('real-estate').intelTopics).toEqual(expect.arrayContaining(['housing', 'consumer protection']));
    expect(practiceCopy('insurance').intelTopics).toEqual(expect.arrayContaining(['consumer protection']));
    expect(practiceCopy('education').intelTopics).toEqual(expect.arrayContaining(['education', 'research']));
    expect(practiceCopy('inspections').intelTopics).toEqual(expect.arrayContaining(['standards', 'safety']));
    expect(applyPracticeTopics(['healthcare', 'my-custom-topic'], 'clinic', 'home-services')).toEqual(['energy', 'home improvement', 'safety', 'my-custom-topic']);
  });
});
