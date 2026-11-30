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
  const summary = {
    liveSourceFetch: true,
    fetchedAt: refreshed.fetchedAt,
    articleCount: refreshed.articleCount,
    sourceResults: Object.entries(refreshed.sources).map(([id, result]) => ({ id, state: result.state, articleCount: result.articleCount, error: result.error })),
    realStories: feed.articles.slice(0, 8).map(({ title, publisher, canonicalUrl, publishedAt, sourceId, categories }) => ({ title, publisher, canonicalUrl, publishedAt, sourceId, categories })),
    rankingMethod: feed.rankingMethod,
  };
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  if (!refreshed.articleCount || !Object.values(refreshed.sources).some(source => source.state === 'available')) process.exitCode = 1;
} finally { await rm(temporaryDirectory, { recursive: true, force: true }); }
