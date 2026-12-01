import { lookup } from 'node:dns/promises';
import { request as httpsRequest } from 'node:https';
import { BlockList, isIP } from 'node:net';

// Keep address families separate: Node's BlockList treats IPv4-mapped IPv6
// ranges as matching IPv4 addresses if both families share the same list.
const blocked4 = new BlockList();
const blocked6 = new BlockList();
const imageHostQueues = new Map();
const imageHostLastRequest = new Map();
for (const [network, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked4.addSubnet(network, prefix, 'ipv4');
for (const [network, prefix] of [
  ['::', 96], ['::ffff:0:0', 96], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64], ['2001::', 23], ['2001:db8::', 32], ['2002::', 16],
  ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
]) blocked6.addSubnet(network, prefix, 'ipv6');

export function isPublicAddress(address) {
  const family = isIP(address);
  return family === 4 ? !blocked4.check(address, 'ipv4') : family === 6 ? !blocked6.check(address, 'ipv6') : false;
}

function validateUrl(value, allowedHosts) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Research source returned an invalid URL.'); }
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !allowedHosts.has(url.hostname.toLowerCase()) || isIP(url.hostname)) throw new Error('Research fetch blocked a URL outside the HTTPS source allowlist.');
  return url;
}

async function requestOnce(url, addresses, { timeoutMs, maxBytes, requestFn, accept }) {
  return new Promise((resolve, reject) => {
    const address = addresses[0];
    const request = requestFn(url, {
      method: 'GET', servername: url.hostname, timeout: timeoutMs,
      headers: { 'user-agent': 'AriIntel/0.7 (+https://github.com/Mattjhagen/Ari; public research fetch)', accept, 'accept-encoding': 'identity' },
      lookup: (_hostname, options, callback) => options?.all
        ? callback(null, addresses.map(item => ({ address: item.address, family: item.family })))
        : callback(null, address.address, address.family),
    }, response => {
      const status = response.statusCode ?? 0;
      if ([301, 302, 303, 307, 308].includes(status)) {
        response.resume(); resolve({ status, location: response.headers.location }); return;
      }
      if (status !== 200) { response.resume(); reject(Object.assign(new Error(`Feed source returned HTTP ${status}.`), { status })); return; }
      const contentLength = Number(response.headers['content-length']);
      if (Number.isFinite(contentLength) && contentLength > maxBytes) { response.resume(); reject(new Error('Feed exceeds the response size limit.')); return; }
      const chunks = []; let size = 0;
      response.on('data', chunk => {
        size += chunk.length;
        if (size > maxBytes) response.destroy(new Error('Feed exceeds the response size limit.'));
        else chunks.push(chunk);
      });
      response.on('end', () => resolve({ status, body: Buffer.concat(chunks).toString('utf8'), contentType: String(response.headers['content-type'] ?? '') }));
      response.on('error', reject);
    });
    request.on('timeout', () => request.destroy(new Error('Feed request timed out.')));
    request.on('error', reject);
    request.end();
  });
}

function imageInfo(bytes) {
  if (bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && bytes.toString('ascii', 12, 16) === 'IHDR') {
    return { type: 'image/png', width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < Math.min(bytes.length, 256 * 1024)) {
      if (bytes[offset] !== 0xff) { offset += 1; continue; }
      const marker = bytes[offset + 1];
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { offset += 2; continue; }
      const length = bytes.readUInt16BE(offset + 2);
      if (length < 2 || offset + 2 + length > bytes.length) break;
      if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
        return { type: 'image/jpeg', height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
      }
      offset += 2 + length;
    }
  }
  if (bytes.length >= 30 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = bytes.toString('ascii', 12, 16);
    if (chunk === 'VP8X') return { type: 'image/webp', width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
    if (chunk === 'VP8 ' && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) return { type: 'image/webp', width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L' && bytes[20] === 0x2f) {
      const b1 = bytes[21], b2 = bytes[22], b3 = bytes[23], b4 = bytes[24];
      return { type: 'image/webp', width: 1 + (((b2 & 0x3f) << 8) | b1), height: 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6)) };
    }
  }
  return null;
}

async function requestImageOnce(url, addresses, { timeoutMs, maxBytes, requestFn }) {
  return new Promise((resolve, reject) => {
    const address = addresses[0];
    const request = requestFn(url, {
      method: 'GET', servername: url.hostname, timeout: timeoutMs,
      headers: { 'user-agent': 'AriIntel/0.8 (+https://ariai.one; authorized editorial image validation)', accept: 'image/jpeg,image/png,image/webp', 'accept-encoding': 'identity' },
      lookup: (_hostname, options, callback) => options?.all
        ? callback(null, addresses.map(item => ({ address: item.address, family: item.family })) )
        : callback(null, address.address, address.family),
    }, response => {
      const status = response.statusCode ?? 0;
      if ([301,302,303,307,308].includes(status)) { response.resume(); resolve({ status, location: response.headers.location }); return; }
      if (status !== 200) { response.resume(); reject(Object.assign(new Error(`Image source returned HTTP ${status}.`), { status })); return; }
      const contentType = String(response.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
      if (!['image/jpeg','image/png','image/webp'].includes(contentType)) { response.resume(); reject(new Error('Image source returned an unsupported content type.')); return; }
      const contentLength = Number(response.headers['content-length']);
      if (Number.isFinite(contentLength) && (contentLength < 512 || contentLength > maxBytes)) { response.resume(); reject(new Error('Image byte length is outside the accepted range.')); return; }
      const chunks = []; let size = 0;
      response.on('data', chunk => {
        size += chunk.length;
        if (size > maxBytes) response.destroy(new Error('Image exceeds the response size limit.'));
        else chunks.push(chunk);
      });
      response.on('end', () => {
        const body = Buffer.concat(chunks);
        if (body.length < 512) return reject(new Error('Image is too small to be editorial imagery.'));
        const info = imageInfo(body);
        if (!info || info.type !== contentType || info.width < 320 || info.height < 180 || info.width * info.height < 100_000 || info.width / info.height < 0.35 || info.width / info.height > 3.2) return reject(new Error('Image signature, dimensions or aspect ratio are not acceptable.'));
        resolve({ status, body, contentType, width: info.width, height: info.height, bytes: body.length });
      });
      response.on('error', reject);
    });
    request.on('timeout', () => request.destroy(new Error('Image request timed out.')));
    request.on('error', reject);
    request.end();
  });
}

async function withImageHostLimit(host, operation, minIntervalMs) {
  const previous = imageHostQueues.get(host) ?? Promise.resolve();
  const current = previous.catch(() => {}).then(async () => {
    const wait = minIntervalMs - (Date.now() - (imageHostLastRequest.get(host) ?? 0));
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    try { return await operation(); }
    finally { imageHostLastRequest.set(host, Date.now()); }
  });
  imageHostQueues.set(host, current);
  try { return await current; }
  finally { if (imageHostQueues.get(host) === current) imageHostQueues.delete(host); }
}

/** Fetch an article image only after explicit source authorization; DNS is pinned per hop. */
export async function fetchAuthorizedArticleImage(imageUrl, source, { resolver = lookup, requestFn = httpsRequest, timeoutMs = 5_000, maxBytes = 4 * 1024 * 1024, maxRedirects = 1, minDomainIntervalMs = 250 } = {}) {
  const review = source?.imagePermissionReview;
  if (!['publisher-permitted','public-domain','licensed'].includes(source?.imagePolicy) || review?.verificationStatus !== 'verified' || review.imageDisplay !== 'permitted' || review.serverFetch !== true) throw new Error('Publisher image retrieval is not explicitly authorized.');
  const allowedHosts = new Set((source.imageHosts ?? []).map(host => host.toLowerCase()));
  let url = validateUrl(imageUrl, allowedHosts);
  for (let redirects = 0; redirects <= maxRedirects; redirects += 1) {
    const addresses = await resolver(url.hostname, { all: true, verbatim: true });
    if (!addresses.length || addresses.some(item => !isPublicAddress(item.address))) throw new Error('Image source resolves to a non-public network address.');
    const result = await withImageHostLimit(url.hostname.toLowerCase(), () => requestImageOnce(url, addresses, { timeoutMs, maxBytes, requestFn }), minDomainIntervalMs);
    if (!result.location) return { ...result, finalUrl: url.toString() };
    if (redirects === maxRedirects) throw new Error('Image source exceeded the redirect limit.');
    url = validateUrl(new URL(result.location, url).toString(), allowedHosts);
  }
  throw new Error('Image could not be fetched.');
}

export async function fetchPublicFeed(source, { resolver = lookup, requestFn = httpsRequest, timeoutMs = 8_000, maxBytes = 2 * 1024 * 1024, maxRedirects = 2 } = {}) {
  const allowedHosts = new Set((source.allowedHosts ?? []).map(host => host.toLowerCase()));
  let url = validateUrl(source.feedUrl, allowedHosts);
  for (let redirects = 0; redirects <= maxRedirects; redirects += 1) {
    const addresses = await resolver(url.hostname, { all: true, verbatim: true });
    if (!addresses.length || addresses.some(item => !isPublicAddress(item.address))) throw new Error('Research source resolves to a non-public network address.');
    const result = await requestOnce(url, addresses, { timeoutMs, maxBytes, requestFn, accept: 'application/atom+xml, application/rss+xml, application/xml, text/xml;q=0.9' });
    if (!result.location) return { ...result, finalUrl: url.toString() };
    if (redirects === maxRedirects) throw new Error('Research source exceeded the redirect limit.');
    url = validateUrl(new URL(result.location, url).toString(), allowedHosts);
  }
  throw new Error('Research source could not be fetched.');
}

/** Fetch only a publisher-allowlisted article page after an explicit metadata permission. */
export async function fetchPublicArticlePage(articleUrl, source, { resolver = lookup, requestFn = httpsRequest, timeoutMs = 5_000, maxBytes = 512 * 1024, maxRedirects = 1 } = {}) {
  if (source?.openGraphImagesAllowed !== true || !['publisher-permitted', 'public-domain', 'licensed'].includes(source.imagePolicy)) throw new Error('Publisher article-page image discovery is disabled by source policy.');
  const allowedHosts = new Set((source.allowedHosts ?? []).map(host => host.toLowerCase()));
  let url = validateUrl(articleUrl, allowedHosts);
  for (let redirects = 0; redirects <= maxRedirects; redirects += 1) {
    const addresses = await resolver(url.hostname, { all: true, verbatim: true });
    if (!addresses.length || addresses.some(item => !isPublicAddress(item.address))) throw new Error('Research page resolves to a non-public network address.');
    const result = await requestOnce(url, addresses, { timeoutMs, maxBytes, requestFn, accept: 'text/html,application/xhtml+xml;q=0.9' });
    if (result.location) {
      if (redirects === maxRedirects) throw new Error('Research page exceeded the redirect limit.');
      url = validateUrl(new URL(result.location, url).toString(), allowedHosts);
      continue;
    }
    if (!/^(text\/html|application\/xhtml\+xml)(?:\s*;|$)/i.test(result.contentType)) throw new Error('Publisher page did not return HTML.');
    return result;
  }
  throw new Error('Publisher article page could not be fetched.');
}
