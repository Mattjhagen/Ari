import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArticlePageImage, parseSyndicationFeed, scoreArticles, validateResearchSources } from '../research/feed-parser.mjs';
import { fetchAuthorizedArticleImage, fetchPublicArticlePage, fetchPublicFeed, isPublicAddress } from '../research/safe-fetch.mjs';
import { createResearchService } from '../research/service.mjs';
import { curatedLicensedImages, resolveLicensedTopicImage } from '../research/licensed-imagery.mjs';
import { createResearchScheduler } from '../research/scheduler.mjs';
import { createAriApi } from '../server.mjs';
import { issueMobileToken } from '../auth.mjs';

const source = { id: 'unit-feed', publisher: 'Unit Publisher', feedUrl: 'https://news.example.test/rss', allowedHosts: ['news.example.test'], topics: ['sales'], categories: ['business'] };
const rss = `<?xml version="1.0"?><rss version="2.0"><channel><item><title>Evidence &amp; coaching</title><link>https://news.example.test/story?utm_source=feed</link><pubDate>Sun, 29 Nov 2026 10:00:00 GMT</pubDate><description><![CDATA[Discovery practice &amp; skills]]></description><category>Sales</category></item><item><title>Future article</title><link>https://news.example.test/future</link><pubDate>Sun, 29 Nov 2030 10:00:00 GMT</pubDate></item></channel></rss>`;

test('RSS and Atom parsing validates dates, strips feed markup and canonicalizes tracking URLs', () => {
  const parsed = parseSyndicationFeed(rss, source, { now: Date.parse('2026-11-29T12:00:00Z') });
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'Evidence & coaching');
  assert.equal(parsed[0].canonicalUrl, 'https://news.example.test/story');
  assert.match(parsed[0].description, /Discovery practice & skills/);
  const imageFeed = rss.replace('<description><![CDATA[Discovery practice &amp; skills]]></description>', '<description>Discovery</description><enclosure url="https://news.example.test/image.jpg" type="image/jpeg"/>');
  assert.equal(parseSyndicationFeed(imageFeed, source, { now: Date.parse('2026-11-29T12:00:00Z') })[0].imageUrl, undefined);
  const licensed = { ...source, imagePolicy: 'licensed', imageHosts: ['news.example.test'], imageRightsUrl: 'https://news.example.test/terms', imagePermissionReview: { verificationStatus: 'verified', imageDisplay: 'permitted', directLink: true, serverFetch: true, cache: false, attribution: 'Credit the publisher and photographer where supplied', policyUrl: 'https://news.example.test/terms', reviewedOn: '2026-11-30' } };
  const imageResult = parseSyndicationFeed(imageFeed, licensed, { now: Date.parse('2026-11-29T12:00:00Z') })[0];
  assert.equal(imageResult.imageUrl, 'https://news.example.test/image.jpg');
  assert.equal(imageResult.imageRights, 'licensed');
  const media = `<rss><channel><item><title>Media story</title><link>https://news.example.test/media</link><pubDate>Sun, 29 Nov 2026 10:00:00 GMT</pubDate><media:content url="https://news.example.test/content.jpg" type="image/jpeg"/><media:thumbnail url="https://news.example.test/thumb.jpg"/><media:credit>Photographer</media:credit></item></channel></rss>`;
  const mediaArticle = parseSyndicationFeed(media, licensed, { now: Date.parse('2026-11-29T12:00:00Z') })[0];
  assert.equal(mediaArticle.imageProvenance, 'rss-media-content');
  assert.equal(mediaArticle.imageAttribution, 'Photographer');
  assert.equal(mediaArticle.imageValidationStatus, 'metadata-unverified');
  assert.equal(mediaArticle.imageCacheAllowed, false);
  const qualityFeed = media.replace('type="image/jpeg"', 'type="image/svg+xml"').replace('url="https://news.example.test/thumb.jpg"', 'url="https://news.example.test/tiny.jpg" width="1" height="1"');
  assert.equal(parseSyndicationFeed(qualityFeed, licensed, { now: Date.parse('2026-11-29T12:00:00Z') })[0].imageUrl, undefined);
  const og = '<html><meta property="og:image" content="https://news.example.test/og.jpg"><meta property="og:image:credit" content="Staff photographer"></html>';
  assert.equal(parseArticlePageImage(og, { ...licensed, openGraphImagesAllowed: true }).provenance, 'open-graph');
  assert.equal(parseArticlePageImage(og, { ...licensed, openGraphImagesAllowed: false }), undefined);
  assert.equal(parseArticlePageImage('<meta property="og:image" content="https://attacker.example/image.jpg">', { ...licensed, openGraphImagesAllowed: true }), undefined);
  const jsonLd = '<script type="application/ld+json">{"@type":"NewsArticle","image":{"url":"https://news.example.test/jsonld.jpg","creditText":"Publisher archive"}}</script>';
  assert.deepEqual(parseArticlePageImage(jsonLd, { ...licensed, openGraphImagesAllowed: true }), { url: 'https://news.example.test/jsonld.jpg', provenance: 'json-ld-article-image', alt: undefined, attribution: 'Publisher archive', rights: 'licensed', width: undefined, height: undefined, validationStatus: 'page-metadata-only', cacheAllowed: false });
  assert.throws(() => validateResearchSources([{ ...source, imagesAllowed: true }]), /explicit image rights policy/);
  assert.throws(() => validateResearchSources([{ ...licensed, imagePermissionReview: { ...licensed.imagePermissionReview, verificationStatus: 'review-required' } }]), /verified display/);
  const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Atom story</title><link rel="alternate" href="https://news.example.test/atom"/><updated>2026-11-29T10:00:00Z</updated><summary>Useful context</summary></entry></feed>`;
  assert.equal(parseSyndicationFeed(atom, source, { now: Date.parse('2026-11-29T12:00:00Z') })[0].title, 'Atom story');
  assert.throws(() => parseSyndicationFeed('<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]><rss/>', source), /forbidden XML/);
});

test('source registry and safe fetch reject untrusted or private targets before network access', async () => {
  assert.throws(() => validateResearchSources([{ ...source, feedUrl: 'http://news.example.test/rss' }]), /HTTPS/);
  assert.equal(isPublicAddress('8.8.8.8'), true);
  assert.equal(isPublicAddress('127.0.0.1'), false);
  assert.equal(isPublicAddress('::ffff:127.0.0.1'), false);
  let requests = 0;
  await assert.rejects(fetchPublicFeed(source, { resolver: async () => [{ address: '10.0.0.3', family: 4 }], requestFn: () => { requests += 1; } }), /non-public/);
  assert.equal(requests, 0);
  await assert.rejects(fetchPublicFeed(source, { resolver: async () => [{ address: '8.8.8.8', family: 4 }], requestFn: (_url, _options, callback) => { requests += 1; callback({ statusCode: 302, headers: { location: 'https://attacker.example/rss' }, resume() {} }); return { on() {}, end() {} }; } }), /allowlist/);
  assert.equal(requests, 1);
  const imageSource = { ...source, imagePolicy: 'licensed', imageHosts: ['images.example.test'], imageRightsUrl: 'https://news.example.test/terms', openGraphImagesAllowed: true };
  const page = await fetchPublicArticlePage('https://news.example.test/story', imageSource, { resolver: async () => [{ address: '8.8.8.8', family: 4 }], requestFn: (_url, options, callback) => { const response = { statusCode: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, on(event, handler) { if (event === 'end') queueMicrotask(handler); if (event === 'data') queueMicrotask(() => handler(Buffer.from('<html/>'))); }, resume() {} }; callback(response); return { on() {}, end() {} }; } });
  assert.match(page.body, /html/);
  await assert.rejects(fetchPublicArticlePage('https://attacker.example/story', imageSource, { resolver: async () => [{ address: '8.8.8.8', family: 4 }], requestFn: () => { throw new Error('must not request'); } }), /allowlist/);
});

test('publisher image bytes require explicit permission, public pinned hosts, valid image signatures and bounded dimensions', async () => {
  const sourceWithImageRights = {
    ...source, imagePolicy: 'licensed', imageHosts: ['images.example.test'],
    imagePermissionReview: { verificationStatus: 'verified', imageDisplay: 'permitted', directLink: true, serverFetch: true, cache: false, attribution: 'Publisher credit required', policyUrl: 'https://news.example.test/terms', reviewedOn: '2026-11-30' },
  };
  const png = Buffer.alloc(512);
  Buffer.from([137,80,78,71,13,10,26,10]).copy(png, 0);
  png.write('IHDR', 12, 'ascii'); png.writeUInt32BE(640, 16); png.writeUInt32BE(360, 20);
  const requestFn = (_url, _options, callback) => {
    const response = { statusCode: 200, headers: { 'content-type': 'image/png', 'content-length': String(png.length) }, on(event, handler) { if (event === 'data') queueMicrotask(() => handler(png)); if (event === 'end') queueMicrotask(handler); }, resume() {} };
    callback(response); return { on() {}, end() {} };
  };
  const image = await fetchAuthorizedArticleImage('https://images.example.test/story.png', sourceWithImageRights, { resolver: async () => [{ address: '8.8.8.8', family: 4 }], requestFn, minDomainIntervalMs: 0 });
  assert.equal(image.contentType, 'image/png'); assert.equal(image.width, 640); assert.equal(image.height, 360); assert.equal(image.bytes, 512);
  let requests = 0;
  await assert.rejects(fetchAuthorizedArticleImage('https://images.example.test/story.png', { ...sourceWithImageRights, imagePermissionReview: { ...sourceWithImageRights.imagePermissionReview, serverFetch: false } }, { resolver: async () => { requests += 1; return [{ address: '8.8.8.8', family: 4 }]; }, requestFn }), /not explicitly authorized/);
  await assert.rejects(fetchAuthorizedArticleImage('https://images.example.test/story.png', sourceWithImageRights, { resolver: async () => [{ address: '127.0.0.1', family: 4 }], requestFn: () => { throw new Error('must not request'); }, minDomainIntervalMs: 0 }), /non-public/);
  await assert.rejects(fetchAuthorizedArticleImage('https://images.example.test/story.png', sourceWithImageRights, { resolver: async () => [{ address: '8.8.8.8', family: 4 }], requestFn: (_url, _options, callback) => { callback({ statusCode: 200, headers: { 'content-type': 'text/html' }, resume() {} }); return { on() {}, end() {} }; }, minDomainIntervalMs: 0 }), /unsupported content type/);
  assert.equal(requests, 0);
});

test('ranking is deterministic, topic-aware, category-aware and applies negative feedback', () => {
  const now = Date.parse('2026-11-29T12:00:00Z');
  const articles = parseSyndicationFeed(rss, source, { now });
  const other = { ...articles[0], id: 'b'.repeat(64), title: 'General update', topics: ['business'], categories: ['business'], publishedAt: '2026-11-29T11:00:00.000Z' };
  const ranked = scoreArticles([...articles, other], { preferences: { topics: ['discovery'], publishers: [] }, actions: { saved: [], feedback: { [articles[0].id]: 'not-interested' } }, category: 'for-you', now });
  assert.deepEqual(ranked.map(item => item.id), [other.id]);
  assert.equal(scoreArticles([other], { category: 'sales', now }).length, 0);
  assert.equal(scoreArticles([other], { category: 'business', now }).length, 1);
});

test('Intel articles refresh from real-shaped feed data, cache offline, and persist account-isolated preferences/actions', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-intel-test-'));
  let calls = 0;
  let pageCalls = 0;
  const service = createResearchService({ directory, sources: [source], now: () => Date.parse('2026-11-29T12:00:00Z'), fetchSource: async () => { calls += 1; return { body: rss }; }, fetchArticlePage: async () => { pageCalls += 1; return { body: '<html/>' }; } });
  try {
    const refresh = await service.refresh({ force: true });
    assert.equal(refresh.articleCount, 1); assert.equal(calls, 1);
    assert.equal(pageCalls, 0);
    const article = (await service.list('account-a')).articles[0];
    await service.savePreferences('account-a', { topics: ['discovery'], publishers: ['unit-feed'], timezone: 'America/Chicago', briefingTime: '08:15', briefingEnabled: true });
    await service.applyAction('account-a', { articleId: article.id, action: 'save', value: true });
    await service.applyAction('account-a', { articleId: article.id, action: 'feedback', value: 'interested' });
    await service.applyAction('account-a', { articleId: article.id, action: 'follow-topic', value: 'home improvement' });
    const restarted = createResearchService({ directory, sources: [source], now: () => Date.parse('2026-11-29T12:01:00Z'), fetchSource: async () => { throw new Error('offline'); } });
    const accountA = await restarted.list('account-a'); const accountB = await restarted.list('account-b');
    assert.deepEqual(accountA.savedIds, [article.id]); assert.deepEqual(accountB.savedIds, []);
    assert.ok(accountA.preferences.topics.includes('home improvement'));
    assert.equal((await restarted.detail('account-a', article.id)).summaryState, 'unavailable');
    assert.equal((await restarted.refresh()).cached, true); assert.equal(calls, 1);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('authorized validated article imagery is cached in private storage, attributed, and returned with a fallback contract', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-intel-images-'));
  const imageSource = {
    ...source, imagePolicy: 'licensed', imageHosts: ['news.example.test'], imageRightsUrl: 'https://news.example.test/terms',
    imagePermissionReview: { verificationStatus: 'verified', imageDisplay: 'permitted', directLink: true, serverFetch: true, cache: true, attribution: 'Photographer credit required', policyUrl: 'https://news.example.test/terms', reviewedOn: '2026-11-30' },
  };
  const imageFeed = rss.replace('<description><![CDATA[Discovery practice &amp; skills]]></description>', '<description>Discovery</description><media:content url="https://news.example.test/story.jpg" type="image/jpeg"/><media:credit>Fixture Photographer</media:credit>');
  const bytes = Buffer.alloc(512, 0x01); let stored;
  const storage = {
    async head() { if (!stored) throw Object.assign(new Error('missing'), { name: 'NotFound' }); return { Metadata: { sha256: stored.checksum }, ContentLength: stored.bytes.length }; },
    async put(key, body, metadata) { stored = { key, bytes: Buffer.from(body), checksum: metadata.sha256 }; return { checksum: stored.checksum }; },
    async verify(key, checksum) { assert.equal(key, stored.key); assert.equal(checksum, stored.checksum); return { body: stored.bytes, checksum }; },
    async signedReadUrl(key) { assert.equal(key, stored.key); return 'https://signed.example.test/private-intel-image'; },
  };
  const service = createResearchService({ directory, sources: [imageSource], imageStorage: storage, now: () => Date.parse('2026-11-29T12:00:00Z'), fetchSource: async () => ({ body: imageFeed }), fetchImage: async url => ({ finalUrl: url, body: bytes, contentType: 'image/jpeg', width: 640, height: 360, bytes: bytes.length }) });
  try {
    await service.refresh({ force: true });
    const article = (await service.list('image-account')).articles[0];
    assert.equal(article.imageUrl, 'https://signed.example.test/private-intel-image');
    assert.equal(article.imageOriginalUrl, 'https://news.example.test/story.jpg');
    assert.equal(article.imageCacheStatus, 'stored');
    assert.equal(article.imageCacheAllowed, true);
    assert.equal(article.imageAttribution, 'Fixture Photographer');
    assert.equal(article.imageValidationStatus, 'validated');
    assert.equal(article.imageProvenance, 'rss-media-content');
    assert.equal(article.imageContext, 'publisher-editorial');
    assert.equal(article.visualType, 'editorial-image');
    assert.notEqual(article.imageProvenance, 'licensed-library');
    const fallback = await service.detail('image-account', 'f'.repeat(64));
    assert.equal(fallback, null);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('Intel API presents distinct rights-documented topic photography for articles without permitted publisher images', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-intel-licensed-'));
  const feed = `<rss><channel>${[
    ['Fiber expansion', 'Broadband fiber internet service'],
    ['Wireless network update', 'Cellular 5G tower coverage'],
    ['AI systems', 'Artificial intelligence automation'],
  ].map(([title, description], i) => `<item><title>${title}</title><link>https://news.example.test/${i}</link><pubDate>Sun, 29 Nov 2026 10:0${i}:00 GMT</pubDate><description>${description}</description><category>business</category></item>`).join('')}</channel></rss>`;
  const service = createResearchService({ directory, sources: [source], now: () => Date.parse('2026-11-29T12:00:00Z'), fetchSource: async () => ({ body: feed }) });
  try {
    await service.refresh({ force: true });
    const articles = (await service.list('account-a')).articles;
    assert.equal(articles.length, 3);
    assert.equal(new Set(articles.map(article => article.imageCacheId)).size, 3);
    for (const article of articles) {
      assert.match(article.imageUrl, /^https:\/\/(thumb|upload)\.wikimedia\.org\//);
      assert.equal(article.imageValidationStatus, 'validated');
      assert.equal(article.imagePermissionStatus, 'verified');
      assert.equal(article.imageCacheAllowed, true);
      assert.ok(article.imageAttribution);
      assert.ok(article.imageLicense);
      assert.match(article.imageRightsUrl, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      assert.equal(article.imageProvenance, 'licensed-library');
      assert.equal(article.imageRights, 'public-domain');
      assert.equal(article.imageContext, 'illustrative-topic');
      assert.equal(article.visualType, 'licensed-topic-photography');
      assert.notEqual(article.visualType, 'editorial-image');
      assert.notEqual(article.visualType, 'category-artwork');
    }
    assert.equal(resolveLicensedTopicImage({ title: 'Fiber broadband' }).imageCacheId, 'wikimedia-fiber-optical-cable-cc0-v1');
    assert.equal(curatedLicensedImages().length, 5);
    assert.ok(curatedLicensedImages().every(image => image.imageLicense && image.imageAttribution && image.imageCacheId));
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('daily research scheduler serializes concurrent writes and deduplicates by account local date', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-schedule-test-'));
  let timestamp = Date.parse('2026-11-29T15:00:00Z');
  const scheduler = createResearchScheduler({ directory, now: () => timestamp });
  try {
    await Promise.all(['account-a', 'account-b'].map(accountId => scheduler.setDaily(accountId, { enabled: true, timezone: 'America/Chicago', localTime: '08:00' })));
    const added = await Promise.all([scheduler.enqueueDue(), scheduler.enqueueDue()]);
    assert.equal(added.reduce((sum, value) => sum + value, 0), 2);
    const claimed = await scheduler.claimDue(); assert.equal(claimed.length, 2);
    assert.equal(await scheduler.finish(claimed[0].id, { success: true }), true);
    assert.equal(await scheduler.enqueueDue(), 0);
    timestamp += 86_400_000;
    assert.equal(await scheduler.enqueueDue(), 2);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('authenticated Intel API scopes saved state to the verified session account', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-intel-api-test-'));
  const secret = 'unit-test-secret-not-a-provider-key-123456789';
  const research = createResearchService({ directory, sources: [source], fetchSource: async () => ({ body: rss }) });
  await research.refresh({ force: true });
  const api = createAriApi({ config: { apiTokenSecret: secret, jobDirectory: directory, apiRequestsPerMinute: 100 }, providers: { storage: {} }, schedule() {}, research });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${api.address().port}`;
  const token = account => issueMobileToken(account, secret);
  try {
    const article = (await (await fetch(`${base}/v1/intel/feed`, { headers: { authorization: `Bearer ${token('account-a')}` } })).json()).articles[0];
    const saved = await fetch(`${base}/v1/intel/actions`, { method: 'POST', headers: { authorization: `Bearer ${token('account-a')}`, 'content-type': 'application/json' }, body: JSON.stringify({ articleId: article.id, action: 'save', value: true }) });
    assert.equal(saved.status, 200);
    const feedA = await (await fetch(`${base}/v1/intel/feed`, { headers: { authorization: `Bearer ${token('account-a')}` } })).json();
    const feedB = await (await fetch(`${base}/v1/intel/feed`, { headers: { authorization: `Bearer ${token('account-b')}` } })).json();
    assert.deepEqual(feedA.savedIds, [article.id]); assert.deepEqual(feedB.savedIds, []);
    assert.equal((await fetch(`${base}/v1/intel/feed`, { headers: { authorization: 'Bearer invalid' } })).status, 401);
  } finally {
    await new Promise(resolve => api.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
});
