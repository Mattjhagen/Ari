import { displaySpeaker, normalizeWorkspacePractice, practiceCopy } from '@/workspace/practice';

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
});
