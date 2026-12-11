import { isAvailable, summarize, transcribeFile } from '../src/onDevice/ariOnDevice';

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

  it('requires a transcript before calling native summarization', async () => {
    await expect(summarize('   ')).rejects.toThrow('A transcript is required to summarize.');
  });

  it('refuses transcription when the native module is absent', async () => {
    await expect(transcribeFile('file:///tmp/synthetic-sales-fixture.wav')).rejects.toThrow(/on-device/i);
  });
});
