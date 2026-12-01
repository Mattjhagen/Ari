import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { parseArticlePageImage, parseSyndicationFeed, scoreArticles, validateResearchSources } from './feed-parser.mjs';
import { fetchAuthorizedArticleImage, fetchPublicArticlePage, fetchPublicFeed } from './safe-fetch.mjs';
import { createResearchScheduler } from './scheduler.mjs';

const registryPath = fileURLToPath(new URL('./sources.json', import.meta.url));
const safeAccount = id => typeof id === 'string' && /^[A-Za-z0-9._:@-]{1,128}$/.test(id);
const accountKey = id => createHash('sha256').update(id).digest('hex');
const lockByFile = new Map();
const refreshLocks = new Map();

async function atomicJson(directory, filename, value) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const target = join(directory, filename);
  const temporary = join(directory, `.${filename}.${randomUUID()}.tmp`);
  await writeFile(temporary, JSON.stringify(value), { mode: 0o600 });
  await rename(temporary, target);
}

async function readJson(path, fallback) {
  try { return JSON.parse(await readFile(path, 'utf8')); } catch (error) {
    if (error?.code === 'ENOENT') return fallback;
    throw new Error('Persisted Intel data could not be read safely.');
  }
}

async function withFileLock(key, operation) {
  const previous = lockByFile.get(key) ?? Promise.resolve();
  let release;
  const turn = new Promise(resolveTurn => { release = resolveTurn; });
  const tail = previous.catch(() => {}).then(() => turn);
  lockByFile.set(key, tail);
  await previous.catch(() => {});
  try { return await operation(); }
  finally { release(); if (lockByFile.get(key) === tail) lockByFile.delete(key); }
}

export async function loadResearchSources(path = registryPath) {
  const parsed = JSON.parse(await readFile(path, 'utf8'));
  return validateResearchSources(parsed);
}

function validatePreferences(value, sources) {
  const sourceIds = new Set(sources.map(source => source.id));
  const topics = [...new Set((Array.isArray(value?.topics) ? value.topics : []).map(topic => String(topic).trim().toLowerCase()).filter(topic => topic && topic.length <= 80))].slice(0, 25);
  const publishers = [...new Set((Array.isArray(value?.publishers) ? value.publishers : []).filter(id => sourceIds.has(id)))].slice(0, 20);
  const timezone = typeof value?.timezone === 'string' && value.timezone.length <= 64 ? value.timezone : 'UTC';
  try { new Intl.DateTimeFormat('en', { timeZone: timezone }); } catch { throw new Error('Intel timezone is invalid.'); }
  const briefingTime = typeof value?.briefingTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value.briefingTime) ? value.briefingTime : '07:00';
  return { topics, publishers, timezone, briefingTime, briefingEnabled: typeof value?.briefingEnabled === 'boolean' ? value.briefingEnabled : false };
}

export function createResearchService({ directory, sources, fetchSource = fetchPublicFeed, fetchArticlePage = fetchPublicArticlePage, fetchImage = fetchAuthorizedArticleImage, imageStorage, now = () => Date.now(), cacheMinutes = 15, maxImagesPerSourceRefresh = 8 }) {
  if (!directory || !resolve(directory).startsWith('/')) throw new Error('Intel storage path must be absolute.');
  const registry = validateResearchSources(sources);
  const researchDir = join(resolve(directory), 'intel');
  const scheduler = createResearchScheduler({ directory: resolve(directory), now });
  const articlePath = join(researchDir, 'public-articles.json');
  const statusPath = join(researchDir, 'source-status.json');
  const accountPath = accountId => join(researchDir, 'accounts', accountKey(accountId) + '.json');
  const emptyAccount = { version: 1, preferences: { topics: [], publishers: [], timezone: 'UTC', briefingTime: '07:00', briefingEnabled: false }, saved: [], feedback: {}, updatedAt: new Date(now()).toISOString() };

  async function resolveImage(article, source, candidate) {
    try {
      if (typeof candidate.url !== 'string') return false;
      const fetched = await fetchImage(candidate.url, source, { timeoutMs: 5_000, maxBytes: 4 * 1024 * 1024, maxRedirects: 1 });
      const checksum = createHash('sha256').update(fetched.body).digest('hex');
      const rights = source.imagePermissionReview;
      const image = {
        imageUrl: fetched.finalUrl,
        imageOriginalUrl: fetched.finalUrl,
        imageSourceType: candidate.provenance,
        imageProvenance: candidate.provenance,
        imagePublisher: source.publisher,
        imageAttribution: candidate.attribution || rights.attribution,
        imageRights: source.imagePolicy,
        imageRightsUrl: source.imageRightsUrl,
        imagePermissionStatus: rights.verificationStatus,
        imageCacheAllowed: rights.cache === true,
        imageWidth: fetched.width,
        imageHeight: fetched.height,
        imageContentType: fetched.contentType,
        imageBytes: fetched.bytes,
        imageChecksum: checksum,
        imageValidationStatus: 'validated',
        imageValidatedAt: new Date(now()).toISOString(),
      };
      if (rights.cache === true && imageStorage) {
        const extension = fetched.contentType === 'image/png' ? 'png' : fetched.contentType === 'image/webp' ? 'webp' : 'jpg';
        const key = `intel-images/v1/${checksum}.${extension}`;
        let cached = false;
        try {
          const head = await imageStorage.head(key);
          cached = head.Metadata?.sha256 === checksum && Number(head.ContentLength) === fetched.bytes;
        } catch { /* First write or an invalid cache object is replaced below. */ }
        if (!cached) await imageStorage.put(key, fetched.body, { contentType: fetched.contentType, sha256: checksum, kind: 'editorial-image' });
        await imageStorage.verify(key, checksum);
        image.imageCacheKey = key;
        image.imageCacheStatus = cached ? 'hit' : 'stored';
      } else image.imageCacheStatus = 'not-permitted';
      Object.assign(article, image);
      return true;
    } catch {
      return false;
    }
  }

  async function presentArticle(article) {
    const result = { ...article };
    delete result.imageCandidates;
    if (result.imageCacheKey) {
      try { result.imageUrl = await imageStorage.signedReadUrl(result.imageCacheKey, 3600); }
      catch { result.imageUrl = undefined; }
    }
    if (result.imageValidationStatus !== 'validated' || !['publisher-permitted', 'public-domain', 'licensed'].includes(result.imageRights) || result.imagePermissionStatus !== 'verified') {
      for (const key of ['imageUrl','imageCacheKey','imageOriginalUrl','imageAttribution','imageProvenance','imageSourceType','imagePublisher','imageWidth','imageHeight','imageContentType','imageBytes','imageChecksum']) delete result[key];
      result.visualType = 'category-artwork';
      result.visualFallbackCategory = result.categories?.[0] ?? 'industry';
      result.visualFallbackId = `${result.visualFallbackCategory}-${createHash('sha256').update(result.id).digest('hex').slice(0, 2)}`;
      result.visualFallbackLabel = 'Illustrative category artwork · not article photography';
      result.imageCacheAllowed = false;
    } else {
      result.visualType = 'editorial-image';
      result.visualFallbackCategory = result.categories?.[0] ?? 'industry';
      if (!result.imageUrl) {
        result.visualType = 'category-artwork';
        result.visualFallbackId = `${result.visualFallbackCategory}-${createHash('sha256').update(result.id).digest('hex').slice(0, 2)}`;
        result.visualFallbackLabel = 'Illustrative category artwork · image unavailable';
      }
    }
    return result;
  }

  async function getAccount(accountId) {
    if (!safeAccount(accountId)) throw new Error('Intel account scope is invalid.');
    // Never share a mutable fallback object between accounts that have not yet
    // written preferences; updateAccount mutates its current state in place.
    const value = await readJson(accountPath(accountId), structuredClone(emptyAccount));
    if (value?.version !== 1 || !Array.isArray(value.saved) || !value.feedback || typeof value.feedback !== 'object') throw new Error('Persisted Intel account state is invalid.');
    value.preferences = validatePreferences(value.preferences, registry);
    return value;
  }

  async function updateAccount(accountId, update) {
    if (!safeAccount(accountId)) throw new Error('Intel account scope is invalid.');
    const path = accountPath(accountId);
    return withFileLock(path, async () => {
      const state = await getAccount(accountId);
      const next = await update(state);
      next.version = 1; next.updatedAt = new Date(now()).toISOString();
      await atomicJson(join(researchDir, 'accounts'), accountKey(accountId) + '.json', next);
      return next;
    });
  }

  async function refresh({ force = false } = {}) {
    if (refreshLocks.has('global')) return refreshLocks.get('global');
    const operation = (async () => {
      const status = await readJson(statusPath, { lastRefreshAt: null, sources: {} });
      const previous = Date.parse(status.lastRefreshAt ?? '');
      if (!force && Number.isFinite(previous) && now() - previous < cacheMinutes * 60_000) {
        return { refreshed: false, cached: true, articleCount: (await readJson(articlePath, [])).length, sources: status.sources, fetchedAt: status.lastRefreshAt };
      }
      const results = await Promise.all(registry.map(async source => {
        try {
          const response = await fetchSource(source, { timeoutMs: 8_000, maxBytes: 2 * 1024 * 1024, maxRedirects: 2 });
          const articles = parseSyndicationFeed(response.body, source, { now: now(), maxArticles: 80 });
          if (source.openGraphImagesAllowed === true && ['publisher-permitted', 'public-domain', 'licensed'].includes(source.imagePolicy)) {
            for (let index = 0; index < Math.min(3, articles.length); index += 1) {
              if (articles[index].imageCandidates?.length) continue;
              try {
                const page = await fetchArticlePage(articles[index].canonicalUrl, source, { timeoutMs: 5_000, maxBytes: 512 * 1024, maxRedirects: 1 });
                const image = parseArticlePageImage(page.body, { ...source, pageUrl: articles[index].canonicalUrl });
                if (image) articles[index].imageCandidates = [image];
              } catch { /* Optional publisher metadata discovery must not break feed ingestion. */ }
            }
          }
          let validatedImages = 0;
          for (const article of articles) {
            const candidates = article.imageCandidates ?? [];
            if (candidates.length && validatedImages < maxImagesPerSourceRefresh) {
              validatedImages += 1;
              for (const candidate of candidates.slice(0, 4)) if (await resolveImage(article, source, candidate)) break;
            }
            delete article.imageCandidates;
            if (article.imageValidationStatus !== 'validated') {
              for (const key of ['imageUrl','imageAttribution','imageProvenance','imageWidth','imageHeight','imageContentType','imageCacheAllowed']) delete article[key];
            }
          }
          return { source, articles, status: { state: 'available', articleCount: articles.length, checkedAt: new Date(now()).toISOString() } };
        } catch (error) {
          return { source, articles: [], status: { state: 'unavailable', articleCount: 0, checkedAt: new Date(now()).toISOString(), error: error?.status ? `HTTP ${error.status}` : String(error?.message ?? '').slice(0, 120) } };
        }
      }));
      const current = await readJson(articlePath, []);
      const byUrl = new Map(current.map(article => [article.canonicalUrl, article]));
      for (const result of results) for (const article of result.articles) {
        const old = byUrl.get(article.canonicalUrl);
        if (!article.imageUrl && old?.imageValidationStatus === 'validated' && old.imageRights === result.source.imagePolicy && result.source.imagePermissionReview?.verificationStatus === 'verified') {
          for (const key of ['imageUrl','imageOriginalUrl','imageSourceType','imageProvenance','imagePublisher','imageAttribution','imageRights','imageRightsUrl','imagePermissionStatus','imageCacheAllowed','imageWidth','imageHeight','imageContentType','imageBytes','imageChecksum','imageValidationStatus','imageValidatedAt','imageCacheKey','imageCacheStatus']) if (old[key] !== undefined) article[key] = old[key];
        }
        byUrl.set(article.canonicalUrl, article);
      }
      const maxAge = now() - 30 * 86_400_000;
      const articles = [...byUrl.values()].filter(article => Date.parse(article.publishedAt) >= maxAge)
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 500);
      const fetchedAt = new Date(now()).toISOString();
      const sourceStatus = Object.fromEntries(results.map(result => [result.source.id, result.status]));
      await atomicJson(researchDir, 'public-articles.json', articles);
      await atomicJson(researchDir, 'source-status.json', { lastRefreshAt: fetchedAt, sources: sourceStatus });
      return { refreshed: true, cached: false, articleCount: articles.length, newArticleCount: results.reduce((sum, result) => sum + result.articles.length, 0), sources: sourceStatus, fetchedAt };
    })();
    refreshLocks.set('global', operation);
    try { return await operation; }
    finally { if (refreshLocks.get('global') === operation) refreshLocks.delete('global'); }
  }

  async function list(accountId, category = 'for-you', limit = 30) {
    const [account, articles, status] = await Promise.all([getAccount(accountId), readJson(articlePath, []), readJson(statusPath, { lastRefreshAt: null, sources: {} })]);
    const ranked = scoreArticles(articles, { preferences: account.preferences, actions: { saved: account.saved, feedback: account.feedback }, category, now: now() });
    return { articles: await Promise.all(ranked.slice(0, limit).map(presentArticle)), categories: ['for-you', ...new Set(registry.flatMap(source => source.categories)), 'sales', 'local', 'personal'].filter((item, index, all) => all.indexOf(item) === index), preferences: account.preferences, savedIds: account.saved, feedback: account.feedback, personalized: account.preferences.topics.length > 0 || account.preferences.publishers.length > 0, rankingMethod: account.preferences.topics.length || account.preferences.publishers.length ? 'local-topic-and-source-preference-with-freshness' : 'deterministic-freshness', fetchedAt: status.lastRefreshAt, sources: registry.map(source => ({ id: source.id, publisher: source.publisher, topics: source.topics, categories: source.categories, status: status.sources[source.id]?.state ?? 'not-fetched', checkedAt: status.sources[source.id]?.checkedAt ?? null, articleCount: status.sources[source.id]?.articleCount ?? 0 })) };
  }

  async function savePreferences(accountId, value) {
    const preferences = validatePreferences(value, registry);
    const state = await updateAccount(accountId, current => ({ ...current, preferences }));
    const schedule = await scheduler.setDaily(accountId, { enabled: preferences.briefingEnabled, timezone: preferences.timezone, localTime: preferences.briefingTime });
    return { ...state.preferences, schedule };
  }

  async function applyAction(accountId, { articleId, action, value }) {
    if (!/^[a-f0-9]{64}$/.test(articleId ?? '') || !['save', 'feedback', 'follow-topic'].includes(action)) throw new Error('Intel action is invalid.');
    const articles = await readJson(articlePath, []);
    const article = articles.find(item => item.id === articleId);
    if (!article) throw Object.assign(new Error('Article is not in the current research cache.'), { status: 404 });
    const state = await updateAccount(accountId, current => {
      if (action === 'save') {
        current.saved = value === true ? [...new Set([...current.saved, articleId])].slice(-500) : current.saved.filter(id => id !== articleId);
      } else if (action === 'feedback') {
        if (!['interested', 'not-interested', 'neutral'].includes(value)) throw new Error('Intel feedback value is invalid.');
        current.feedback[articleId] = value;
        if (value === 'neutral') delete current.feedback[articleId];
        const keys = Object.keys(current.feedback);
        for (const key of keys.slice(0, Math.max(0, keys.length - 1000))) delete current.feedback[key];
      } else {
        const topic = typeof value === 'string' ? value.trim().toLowerCase() : '';
        if (!topic || topic.length > 80) throw new Error('Intel topic is invalid.');
        current.preferences.topics = [...new Set([...current.preferences.topics, topic])].slice(0, 25);
      }
      return current;
    });
    return { savedIds: state.saved, feedback: state.feedback, preferences: state.preferences };
  }

  async function detail(accountId, articleId) {
    if (!safeAccount(accountId)) throw new Error('Intel account scope is invalid.');
    const article = (await readJson(articlePath, [])).find(item => item.id === articleId);
    if (!article) return null;
    const account = await getAccount(accountId);
    return { ...(await presentArticle(article)), saved: account.saved.includes(articleId), feedback: account.feedback[articleId] ?? null, summary: null, summaryState: 'unavailable', sourceExcerpt: article.description || null };
  }

  return { refresh, list, getPreferences: async accountId => (await getAccount(accountId)).preferences, savePreferences, applyAction, detail, sources: registry.map(({ id, publisher, topics, categories }) => ({ id, publisher, topics, categories })), scheduler };
}
