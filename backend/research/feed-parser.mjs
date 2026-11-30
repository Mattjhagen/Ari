import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { isPublicAddress } from './safe-fetch.mjs';

export const INTEL_CATEGORIES = ['for-you', 'industry', 'technology', 'sales', 'local', 'business', 'personal'];

function decodeXml(value) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([\da-f]{1,6});/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d{1,7});/g, (_, decimal) => String.fromCodePoint(parseInt(decimal, 10)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/gi, entity => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&#39;': "'", '&nbsp;': ' ' }[entity.toLowerCase()] ?? entity))
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tag(block, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = block.match(new RegExp(`<(?:(?:[\\w.-]+):)?${escaped}\\b[^>]*>([\\s\\S]*?)<\\/(?:(?:[\\w.-]+):)?${escaped}\\s*>`, 'i'));
  return match?.[1];
}

function attribute(block, tagName, name) {
  const tagMatch = block.match(new RegExp(`<(?:(?:[\\w.-]+):)?${tagName}\\b([^>]*)\\/?\\s*>`, 'i'));
  if (!tagMatch) return undefined;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = tagMatch[1].match(new RegExp(`(?:^|\\s)${escaped}\\s*=\\s*(["'])(.*?)\\1`, 'i'));
  return match?.[2];
}

function safeHttpsUrl(value) {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !url.hostname || url.hostname.endsWith('.local') || url.hostname === 'localhost') return undefined;
    if (isIP(url.hostname) && !isPublicAddress(url.hostname)) return undefined;
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) if (/^(utm_.+|fbclid|gclid|mc_cid|mc_eid)$/i.test(key)) url.searchParams.delete(key);
    return url.toString();
  } catch { return undefined; }
}

function itemBlocks(xml) {
  const matches = [...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)];
  return matches.map(match => ({ kind: match[1].toLowerCase(), block: match[2] }));
}

function itemLink(block, kind) {
  if (kind === 'entry') {
    const atomLinks = [...block.matchAll(/<(?:[\w.-]+:)?link\b[^>]*\/?\s*>/gi)];
    for (const match of atomLinks) {
      const href = attribute(match[0], 'link', 'href');
      const rel = attribute(match[0], 'link', 'rel');
      if (href && (!rel || rel === 'alternate')) return href;
    }
  }
  return decodeXml(tag(block, 'link') ?? '');
}

function itemImage(block, allowedHosts) {
  const candidates = [
    // Prefer an explicitly sized thumbnail when a publisher supplies both; source
    // ordering is not reliable and must not make a larger image win by accident.
    ...[...block.matchAll(/<(?:media:)?thumbnail\b[^>]*\/?\s*>/gi)].map(match => ({ url: attribute(match[0], match[0].match(/<([\w:.-]+)/)?.[1] ?? 'thumbnail', 'url'), provenance: 'rss-media-thumbnail' })),
    ...[...block.matchAll(/<(?:media:)?content\b[^>]*\/?\s*>/gi)].map(match => ({ url: attribute(match[0], match[0].match(/<([\w:.-]+)/)?.[1] ?? 'content', 'url'), provenance: 'rss-media-content' })),
    ...[...block.matchAll(/<enclosure\b[^>]*\/?\s*>/gi)].filter(match => /image\//i.test(attribute(match[0], 'enclosure', 'type') ?? '')).map(match => ({ url: attribute(match[0], 'enclosure', 'url'), provenance: 'rss-image-enclosure' })),
    ...[...block.matchAll(/<img\b[^>]*>/gi)].map(match => ({ url: attribute(match[0], 'img', 'src'), alt: attribute(match[0], 'img', 'alt'), provenance: 'rss-embedded-image' })),
  ];
  const credit = decodeXml(tag(block, 'credit') ?? '').slice(0, 180) || undefined;
  for (const candidate of candidates) {
    const value = candidate.url && safeHttpsUrl(candidate.url);
    if (!value) continue;
    const host = new URL(value).hostname.toLowerCase();
    if (allowedHosts.some(allowed => host === allowed || host.endsWith(`.${allowed}`))) return { url: value, provenance: candidate.provenance, attribution: credit, alt: candidate.alt ? decodeXml(candidate.alt).slice(0, 240) : undefined };
  }
  return undefined;
}

function metaValue(html, property) {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const element = match[0];
    const key = attribute(element, 'meta', 'property') ?? attribute(element, 'meta', 'name');
    if (key?.toLowerCase() === property.toLowerCase()) return attribute(element, 'meta', 'content');
  }
  return undefined;
}

/** Extract publisher-authorized social preview metadata. This never fetches the page. */
export function parseArticlePageImage(html, source) {
  if (typeof html !== 'string' || html.length > 512 * 1024 || source?.openGraphImagesAllowed !== true || !['publisher-permitted', 'public-domain', 'licensed'].includes(source.imagePolicy)) return undefined;
  const hosts = (source.imageHosts ?? []).map(host => host.toLowerCase());
  if (!hosts.length) return undefined;
  const candidates = [
    { raw: metaValue(html, 'og:image:secure_url') ?? metaValue(html, 'og:image'), provenance: 'open-graph' },
    { raw: metaValue(html, 'twitter:image:src') ?? metaValue(html, 'twitter:image'), provenance: 'twitter-card' },
  ];
  // Read bounded JSON-LD metadata only from pages the source registry has
  // explicitly authorized. This extracts metadata; it does not follow image URLs.
  for (const match of html.matchAll(/<script\b[^>]*type\s*=\s*(["'])application\/ld\+json\1[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    if (match.index > 512 * 1024) break;
    try {
      const parsed = JSON.parse(match[2].replace(/^\s*<!--|-->\s*$/g, '').trim());
      const stack = Array.isArray(parsed) ? [...parsed] : [parsed];
      let inspected = 0;
      while (stack.length && inspected++ < 100) {
        const item = stack.pop();
        if (!item || typeof item !== 'object') continue;
        if (Array.isArray(item)) { stack.push(...item.slice(0, 100)); continue; }
        if (Array.isArray(item['@graph'])) stack.push(...item['@graph'].slice(0, 100));
        const types = Array.isArray(item['@type']) ? item['@type'] : [item['@type']];
        if (!types.some(type => ['Article', 'NewsArticle', 'BlogPosting', 'ReportageNewsArticle'].includes(type))) continue;
        const images = Array.isArray(item.image) ? item.image : [item.image];
        for (const image of images) {
          const raw = typeof image === 'string' ? image : image?.url ?? image?.contentUrl;
          if (typeof raw === 'string') candidates.push({ raw, provenance: 'json-ld-article-image', credit: typeof image?.creditText === 'string' ? image.creditText : undefined });
        }
      }
    } catch { /* Malformed third-party JSON-LD is untrusted optional metadata. */ }
  }
  for (const candidate of candidates) {
    const url = candidate.raw && safeHttpsUrl(decodeXml(candidate.raw));
    if (!url) continue;
    const hostname = new URL(url).hostname.toLowerCase();
    if (hosts.some(host => hostname === host || hostname.endsWith(`.${host}`))) {
      const alt = metaValue(html, 'og:image:alt') ?? metaValue(html, 'twitter:image:alt');
      const credit = candidate.credit ?? metaValue(html, 'og:image:credit') ?? metaValue(html, 'twitter:image:credit');
      return { url, provenance: candidate.provenance, alt: alt ? decodeXml(alt).slice(0, 240) : undefined, attribution: credit ? decodeXml(credit).slice(0, 180) : undefined, rights: source.imagePolicy };
    }
  }
  return undefined;
}

export function parseSyndicationFeed(xml, source, { now = Date.now(), maxArticles = 80 } = {}) {
  if (typeof xml !== 'string' || !xml.trim() || Buffer.byteLength(xml, 'utf8') > 4 * 1024 * 1024) throw new Error('Feed content is empty or exceeds the size limit.');
  if (/<!\s*(?:doctype|entity)\b/i.test(xml)) throw new Error('Feed contains a forbidden XML declaration.');
  if (!/<(?:rss|feed|rdf:RDF)\b/i.test(xml)) throw new Error('Response is not an RSS or Atom feed.');
  const allowedHosts = (source.allowedHosts ?? []).map(host => host.toLowerCase());
  const items = itemBlocks(xml).slice(0, maxArticles);
  const articles = [];
  for (const { kind, block } of items) {
    const title = decodeXml(tag(block, 'title') ?? '').slice(0, 300);
    const link = safeHttpsUrl(itemLink(block, kind));
    const publishedRaw = tag(block, 'pubDate') ?? tag(block, 'published') ?? tag(block, 'updated') ?? tag(block, 'date');
    const publishedMs = publishedRaw ? Date.parse(decodeXml(publishedRaw)) : NaN;
    if (!title || !link || !Number.isFinite(publishedMs) || publishedMs > now + 24 * 60 * 60_000) continue;
    const description = decodeXml(tag(block, 'description') ?? tag(block, 'summary') ?? tag(block, 'content') ?? '').slice(0, 900);
    const author = decodeXml(tag(block, 'creator') ?? tag(block, 'author') ?? '').slice(0, 100) || undefined;
    const id = createHash('sha256').update(link).digest('hex');
    const imagePolicy = source.imagePolicy ?? 'disabled';
    const image = ['publisher-permitted', 'public-domain', 'licensed'].includes(imagePolicy) ? itemImage(block, (source.imageHosts ?? source.allowedHosts ?? []).map(host => host.toLowerCase())) : undefined;
    articles.push({
      id, title, publisher: source.publisher, canonicalUrl: link,
      publishedAt: new Date(publishedMs).toISOString(), retrievedAt: new Date(now).toISOString(),
      // Rights are an explicit source policy, independent of network allowlisting.
      imageUrl: image?.url, imageAlt: image?.alt, imageAttribution: image?.attribution, imageProvenance: image?.provenance,
      imageRights: imagePolicy, imageRightsUrl: source.imageRightsUrl, description,
      topics: [...new Set([...(source.topics ?? []), ...[...block.matchAll(/<(?:category|dc:subject)\b[^>]*>([\s\S]*?)<\/(?:category|dc:subject)\s*>/gi)].map(match => decodeXml(match[1]).toLowerCase()).filter(Boolean)])].slice(0, 16),
      categories: [...new Set(source.categories ?? [])], sourceId: source.id, author,
    });
  }
  return articles;
}

export function validateResearchSources(sources) {
  if (!Array.isArray(sources) || sources.length > 50) throw new Error('The research source registry is invalid.');
  const ids = new Set();
  return sources.map(source => {
    if (!source || !/^[a-z0-9][a-z0-9-]{1,63}$/.test(source.id) || ids.has(source.id) || typeof source.publisher !== 'string' || source.publisher.length > 120) throw new Error('The research source registry contains an invalid entry.');
    ids.add(source.id);
    const url = new URL(source.feedUrl);
    const hosts = (source.allowedHosts ?? []).map(host => String(host).toLowerCase());
    if (url.protocol !== 'https:' || url.port || url.username || url.password || isIP(url.hostname) || !hosts.includes(url.hostname.toLowerCase()) || hosts.length === 0 || hosts.length > 10) throw new Error(`Research source ${source.id} must use HTTPS and an explicit host allowlist.`);
    if (source.imagesAllowed !== undefined) throw new Error(`Research source ${source.id} must use an explicit image rights policy instead of imagesAllowed.`);
    const imagePolicy = source.imagePolicy ?? 'disabled';
    if (!['disabled', 'publisher-permitted', 'public-domain', 'licensed'].includes(imagePolicy)) throw new Error(`Research source ${source.id} has an unsupported image rights policy.`);
    const imageHosts = (source.imageHosts ?? (imagePolicy === 'disabled' ? [] : hosts)).map(host => String(host).toLowerCase());
    if (imagePolicy !== 'disabled' && (!imageHosts.length || imageHosts.length > 10 || imageHosts.some(host => !/^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/.test(host)))) throw new Error(`Research source ${source.id} needs an explicit image-host allowlist for permitted images.`);
    if (imagePolicy !== 'disabled') {
      let rightsUrl;
      try { rightsUrl = new URL(source.imageRightsUrl); } catch { throw new Error(`Research source ${source.id} needs an HTTPS image-rights reference.`); }
      if (rightsUrl.protocol !== 'https:' || rightsUrl.username || rightsUrl.password || !hosts.includes(rightsUrl.hostname.toLowerCase())) throw new Error(`Research source ${source.id} image-rights reference must use its allowlisted publisher host.`);
    }
    if (source.openGraphImagesAllowed === true && imagePolicy === 'disabled') throw new Error(`Research source ${source.id} cannot enable article-page imagery while image rights are disabled.`);
    if (!Array.isArray(source.categories) || source.categories.some(category => !INTEL_CATEGORIES.includes(category) || category === 'for-you')) throw new Error(`Research source ${source.id} has invalid categories.`);
    return { ...source, allowedHosts: hosts, imagePolicy, imageHosts };
  });
}

export function scoreArticles(articles, { preferences = {}, actions = {}, category = 'for-you', now = Date.now() } = {}) {
  if (!INTEL_CATEGORIES.includes(category)) throw new Error('Unsupported Intel category.');
  const interests = (preferences.topics ?? []).map(topic => String(topic).toLowerCase()).filter(Boolean);
  const preferredSources = new Set(preferences.publishers ?? []);
  const saved = new Set(actions.saved ?? []);
  const feedback = actions.feedback ?? {};
  const filtered = articles.filter(article => category === 'for-you' || (article.categories ?? []).includes(category) || (category === 'personal' && interests.some(topic => article.topics.some(item => item.includes(topic)))));
  return filtered.map(article => {
    const haystack = `${article.title} ${article.description} ${(article.topics ?? []).join(' ')}`.toLowerCase();
    const matchedTopics = interests.filter(topic => haystack.includes(topic));
    const ageHours = Math.max(0, (now - Date.parse(article.publishedAt)) / 3_600_000);
    const freshness = Math.max(0, 72 - Math.min(72, ageHours)) / 24;
    let score = freshness + Math.min(15, matchedTopics.length * 5) + (preferredSources.has(article.sourceId) ? 3 : 0) + (saved.has(article.id) ? 1 : 0);
    if (feedback[article.id] === 'not-interested') score -= 100;
    const relevanceReason = matchedTopics.length
      ? `Matches your topic: ${matchedTopics.slice(0, 2).join(', ')}`
      : preferredSources.has(article.sourceId) ? 'From a publisher you follow' : interests.length ? 'Recent from your selected sources' : 'Recently published from a curated source';
    return { ...article, score, relevanceReason, matchedTopics };
  }).filter(article => feedback[article.id] !== 'not-interested').sort((a, b) => b.score - a.score || b.publishedAt.localeCompare(a.publishedAt));
}
