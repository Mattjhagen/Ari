import type { IntelArticle, IntelCategory, IntelPreferences } from '@/services/ariApi';

const EDITORIAL_IMAGE_PROVENANCE = ['rss-media-thumbnail', 'rss-media-content', 'rss-image-enclosure', 'rss-embedded-image', 'open-graph', 'twitter-card', 'json-ld-article-image'] as const;

function hasValidIntelImage(article: Partial<IntelArticle>) {
  if (!article.imageUrl) return true;
  if (!['publisher-permitted', 'public-domain', 'licensed'].includes(article.imageRights ?? '')) return false;
  const provenance = article.imageProvenance ?? '';
  const licensedLibrary = provenance === 'licensed-library';
  const editorial = (EDITORIAL_IMAGE_PROVENANCE as readonly string[]).includes(provenance);
  if (!licensedLibrary && !editorial) return false;
  if (licensedLibrary && (article.visualType === 'editorial-image' || article.imageContext === 'publisher-editorial')) return false;
  if (editorial && (article.visualType === 'licensed-topic-photography' || article.imageContext === 'illustrative-topic')) return false;
  if (article.imageAttribution && !(typeof article.imageAttribution === 'string' && !!article.imageAttribution.trim() && article.imageAttribution.length <= 180)) return false;
  try {
    const image = new URL(article.imageUrl);
    const rights = new URL(article.imageRightsUrl ?? '');
    return image.protocol === 'https:' && !image.username && !image.password && rights.protocol === 'https:' && !rights.username && !rights.password;
  } catch {
    return false;
  }
}

export function rankCachedIntel(articles: IntelArticle[], preferences: IntelPreferences, category: IntelCategory, savedIds: string[], feedback: Record<string, string>, now = Date.now()) {
  const saved = new Set(savedIds);
  return articles.filter(article => feedback[article.id] !== 'not-interested')
    .filter(article => category === 'for-you' || article.categories.includes(category) || (category === 'personal' && preferences.topics.some(topic => article.topics.some(value => value.toLowerCase().includes(topic.toLowerCase())))))
    .map(article => {
      const haystack = `${article.title} ${article.description} ${article.topics.join(' ')}`.toLowerCase();
      const matchedTopics = preferences.topics.filter(topic => haystack.includes(topic.toLowerCase()));
      const ageHours = Math.max(0, (now - Date.parse(article.publishedAt)) / 3_600_000);
      const freshness = Math.max(0, 72 - Math.min(72, ageHours)) / 24;
      const score = freshness + Math.min(15, matchedTopics.length * 5) + (preferences.publishers.includes(article.sourceId) ? 3 : 0) + (saved.has(article.id) ? 1 : 0);
      const relevanceReason = matchedTopics.length ? `Matches your topic: ${matchedTopics.slice(0, 2).join(', ')}` : preferences.publishers.includes(article.sourceId) ? 'From a publisher you follow' : preferences.topics.length ? 'Recent from your selected sources' : 'Recently published from a curated source';
      return { ...article, score, relevanceReason };
    }).sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || b.publishedAt.localeCompare(a.publishedAt));
}

export function isValidIntelArticle(value: unknown): value is IntelArticle {
  if (!value || typeof value !== 'object') return false;
  const article = value as Partial<IntelArticle>;
  if (!/^[a-f0-9]{64}$/.test(article.id ?? '') || !article.title?.trim() || article.title.length > 300 || !article.publisher?.trim() || article.publisher.length > 120) return false;
  try {
    const url = new URL(article.canonicalUrl ?? '');
    const date = Date.parse(article.publishedAt ?? '');
    const retrieved = Date.parse(article.retrievedAt ?? '');
    if (url.protocol !== 'https:' || url.username || url.password || !Number.isFinite(date) || !Number.isFinite(retrieved)) return false;
  } catch { return false; }
  return typeof article.description === 'string' && article.description.length <= 900
    && Array.isArray(article.topics) && article.topics.length <= 16 && article.topics.every(topic => typeof topic === 'string')
    && Array.isArray(article.categories) && article.categories.every(category => ['industry', 'technology', 'sales', 'local', 'business', 'personal', 'health'].includes(category))
    && typeof article.sourceId === 'string'
    && hasValidIntelImage(article)
    && (!article.imageAttribution || (typeof article.imageAttribution === 'string' && article.imageAttribution.length <= 180));
}
