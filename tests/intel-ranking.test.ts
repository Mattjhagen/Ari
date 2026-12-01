import { isValidIntelArticle, rankCachedIntel } from '@/intel/ranking';
import type { IntelArticle, IntelPreferences } from '@/services/ariApi';

const now = Date.parse('2026-11-29T12:00:00.000Z');
const preferences: IntelPreferences = { topics: ['home improvement'], publishers: ['publisher-a'], timezone: 'America/Chicago', briefingTime: '07:00', briefingEnabled: false };
const article = (overrides: Partial<IntelArticle> = {}): IntelArticle => ({
  id: 'a'.repeat(64), title: 'Home improvement sales skills', publisher: 'Publisher A', canonicalUrl: 'https://example.com/story',
  publishedAt: new Date(now - 60_000).toISOString(), retrievedAt: new Date(now).toISOString(),
  description: 'An article about home improvement.', topics: ['home improvement'], categories: ['sales'], sourceId: 'publisher-a', score: 0, relevanceReason: '', matchedTopics: [], ...overrides,
});

describe('Intel cached ranking and article validation', () => {
  it('prioritizes matched topics and followed publishers with deterministic freshness scoring', () => {
    const relevant = article(); const general = article({ id: 'b'.repeat(64), title: 'General news', topics: [], sourceId: 'publisher-b', publishedAt: new Date(now - 3_600_000).toISOString() });
    const ranked = rankCachedIntel([general, relevant], preferences, 'for-you', [], {}, now);
    expect(ranked[0].id).toBe(relevant.id);
    expect(ranked[0].relevanceReason).toContain('home improvement');
  });

  it('filters category mismatches and explicit negative feedback', () => {
    expect(rankCachedIntel([article()], preferences, 'technology', [], {}, now)).toHaveLength(0);
    expect(rankCachedIntel([article()], preferences, 'for-you', [], { ['a'.repeat(64)]: 'not-interested' }, now)).toHaveLength(0);
  });

  it('accepts well-formed attributed public articles and rejects unsafe URLs or dates', () => {
    expect(isValidIntelArticle(article())).toBe(true);
    expect(isValidIntelArticle(article({ canonicalUrl: 'javascript:alert(1)' }))).toBe(false);
    expect(isValidIntelArticle(article({ imageUrl: 'file:///tmp/private.png' }))).toBe(false);
    const permittedImage = { imageUrl: 'https://cdn.example.com/story.jpg', imageRights: 'licensed' as const, imageProvenance: 'rss-media-thumbnail' as const, imageAttribution: 'Publisher A', imageRightsUrl: 'https://example.com/terms', visualType: 'editorial-image' as const, imageContext: 'publisher-editorial' as const };
    expect(isValidIntelArticle(article(permittedImage))).toBe(true);
    expect(isValidIntelArticle(article({ ...permittedImage, imageRightsUrl: 'http://example.com/terms' }))).toBe(false);
    // Credit is optional metadata; never invent a credit when the publisher did not supply one.
    expect(isValidIntelArticle(article({ ...permittedImage, imageAttribution: '' }))).toBe(true);
    const licensedTopic = {
      imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/d/d5/Datacenter.jpg',
      imageRights: 'public-domain' as const,
      imageProvenance: 'licensed-library' as const,
      imageAttribution: 'Wilweterings · public domain',
      imageRightsUrl: 'https://commons.wikimedia.org/wiki/File:Datacenter.jpg',
      imageLicense: 'Public domain',
      imageContext: 'illustrative-topic' as const,
      visualType: 'licensed-topic-photography' as const,
    };
    expect(isValidIntelArticle(article(licensedTopic))).toBe(true);
    expect(isValidIntelArticle(article({ ...licensedTopic, visualType: 'editorial-image' }))).toBe(false);
    expect(isValidIntelArticle(article({ ...licensedTopic, imageContext: 'publisher-editorial' }))).toBe(false);
    expect(isValidIntelArticle(article({ ...permittedImage, visualType: 'licensed-topic-photography' }))).toBe(false);
    expect(isValidIntelArticle({ ...article(permittedImage), imageProvenance: 'invented-stock' })).toBe(false);
  });
});
