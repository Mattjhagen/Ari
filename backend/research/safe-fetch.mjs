import { lookup } from 'node:dns/promises';
import { request as httpsRequest } from 'node:https';
import { BlockList, isIP } from 'node:net';

// Keep address families separate: Node's BlockList treats IPv4-mapped IPv6
// ranges as matching IPv4 addresses if both families share the same list.
const blocked4 = new BlockList();
const blocked6 = new BlockList();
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
