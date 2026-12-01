import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createResearchService, loadResearchSources } from './service.mjs';

const temporaryDirectory = await mkdtemp(join(tmpdir(), 'ari-intel-live-'));
try {
  const sources = await loadResearchSources();
  const service = createResearchService({ directory: temporaryDirectory, sources });
  const refreshed = await service.refresh({ force: true });
  const feed = await service.list('synthetic-intel-smoke', 'for-you', 12);
  const articles = await service.list('synthetic-intel-smoke', 'for-you', 80);
  const imageCount = articles.articles.filter(article => Boolean(article.imageUrl)).length;
  const summary = {
    liveSourceFetch: true,
    fetchedAt: refreshed.fetchedAt,
    articleCount: refreshed.articleCount,
    imageCoverage: {
      measuredArticles: articles.articles.length,
      publisherImageCount: imageCount,
      authenticPublisherCoveragePercent: articles.articles.length ? Math.round(imageCount * 10_000 / articles.articles.length) / 100 : 0,
      categoryFallbackCount: articles.articles.length - imageCount,
      categoryFallbackCoveragePercent: articles.articles.length ? Math.round((articles.articles.length - imageCount) * 10_000 / articles.articles.length) / 100 : 0,
      permittedImageCachingCount: articles.articles.filter(article => article.imageUrl && article.imageCacheAllowed === true).length,
    },
    sourceResults: Object.entries(refreshed.sources).map(([id, result]) => ({ id, state: result.state, articleCount: result.articleCount, error: result.error })),
    realStories: feed.articles.slice(0, 8).map(({ title, publisher, canonicalUrl, publishedAt, sourceId, categories }) => ({ title, publisher, canonicalUrl, publishedAt, sourceId, categories })),
    rankingMethod: feed.rankingMethod,
  };
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  if (!refreshed.articleCount || !Object.values(refreshed.sources).some(source => source.state === 'available')) process.exitCode = 1;
} finally { await rm(temporaryDirectory, { recursive: true, force: true }); }
