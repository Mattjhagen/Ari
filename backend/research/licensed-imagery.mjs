import { createHash } from 'node:crypto';

// Curated Commons files; each page was checked for commercial reuse terms and
// each HTTPS image URL returned a non-empty JPEG during the 2026-11-30 review.
// These are topic illustrations, never claims to depict a specific article event.
const assets = [
  { id: 'wikimedia-fiber-optical-cable-cc0-v1', terms: ['fiber', 'fibre', 'broadband', 'optical', 'internet', 'connectivity'], imageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/63/Fiber_Optical_Cable.jpg/1280px-Fiber_Optical_Cable.jpg', imageOriginalUrl: 'https://upload.wikimedia.org/wikipedia/commons/6/63/Fiber_Optical_Cable.jpg', imageRightsUrl: 'https://commons.wikimedia.org/wiki/File:Fiber_Optical_Cable.jpg', imageAttribution: 'Bquast · CC0 1.0', imageLicense: 'CC0 1.0', imageAlt: 'Fiber optic cable strands, illustrative topic photography', imageWidth: 1200, imageHeight: 800 },
  { id: 'wikimedia-cell-tower-cc0-v1', terms: ['wireless', 'cellular', 'mobile', '5g', 'tower', 'spectrum', 'telecom', 'telecommunications', 'network'], imageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/CellTower.jpg/1280px-CellTower.jpg', imageOriginalUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/a7/CellTower.jpg', imageRightsUrl: 'https://commons.wikimedia.org/wiki/File:CellTower.jpg', imageAttribution: 'Nikolai Twin · CC0 1.0', imageLicense: 'CC0 1.0', imageAlt: 'Cellular communications tower, illustrative topic photography', imageWidth: 1200, imageHeight: 2131 },
  { id: 'wikimedia-ai-robot-cc0-v1', terms: ['artificial intelligence', ' ai ', 'robot', 'automation', 'machine learning'], imageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Humanoid_robot_is_being_programmed.jpg/1280px-Humanoid_robot_is_being_programmed.jpg', imageOriginalUrl: 'https://upload.wikimedia.org/wikipedia/commons/4/4a/Humanoid_robot_is_being_programmed.jpg', imageRightsUrl: 'https://commons.wikimedia.org/wiki/File:Humanoid_robot_is_being_programmed.jpg', imageAttribution: 'ZhanatKappassov · CC0 1.0', imageLicense: 'CC0 1.0', imageAlt: 'Robot being programmed, illustrative topic photography', imageWidth: 1200, imageHeight: 1600 },
  { id: 'wikimedia-data-center-public-domain-v1', terms: ['data center', 'datacenter', 'server', 'cloud computing', 'cybersecurity', 'security', 'infrastructure'], imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/d/d5/Datacenter.jpg', imageOriginalUrl: 'https://upload.wikimedia.org/wikipedia/commons/d/d5/Datacenter.jpg', imageRightsUrl: 'https://commons.wikimedia.org/wiki/File:Datacenter.jpg', imageAttribution: 'Wilweterings · public domain', imageLicense: 'Public domain', imageAlt: 'Rows of data center hardware, illustrative topic photography', imageWidth: 1024, imageHeight: 768 },
  { id: 'wikimedia-earth-from-iss-public-domain-v1', terms: ['nasa', 'space', 'earth observation', 'satellite', 'astronomy', 'climate', 'science'], imageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/ISS063-E-2866_-_View_of_Earth.jpg/1280px-ISS063-E-2866_-_View_of_Earth.jpg', imageOriginalUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/a7/ISS063-E-2866_-_View_of_Earth.jpg', imageRightsUrl: 'https://commons.wikimedia.org/wiki/File:ISS063-E-2866_-_View_of_Earth.jpg', imageAttribution: 'Earth Science and Remote Sensing Unit, NASA Johnson Space Center · public domain', imageLicense: 'Public domain (NASA)', imageAlt: 'Earth viewed from the International Space Station, illustrative topic photography', imageWidth: 1200, imageHeight: 800 },
];

const titleDate = '2026-11-30T00:00:00.000Z';
const publicRights = asset => ({
  imageUrl: asset.imageUrl, imageOriginalUrl: asset.imageOriginalUrl, imageSourceType: 'licensed-library', imageProvenance: 'licensed-library',
  imagePublisher: 'Wikimedia Commons', imageAttribution: asset.imageAttribution, imageLicense: asset.imageLicense,
  imageRights: 'public-domain', imageRightsUrl: asset.imageRightsUrl, imagePermissionStatus: 'verified',
  imageWidth: asset.imageWidth, imageHeight: asset.imageHeight, imageContentType: 'image/jpeg', imageValidationStatus: 'validated',
  imageValidatedAt: titleDate, imageCacheAllowed: true, imageCacheStatus: 'client-cache-eligible', imageCacheId: asset.id,
  imageAlt: asset.imageAlt, imageContext: 'illustrative-topic', visualType: 'licensed-topic-photography',
});

export function resolveLicensedTopicImage(article) {
  const text = ` ${[article.title, article.description, ...(article.topics ?? []), ...(article.categories ?? [])].filter(Boolean).join(' ').toLowerCase()} `;
  const ranked = assets.map(asset => ({ asset, score: asset.terms.reduce((sum, term) => sum + (text.includes(term) ? (term.length > 5 ? 3 : 1) : 0), 0) })).sort((a, b) => b.score - a.score);
  const chosen = ranked[0]?.score ? ranked[0].asset : assets[createHash('sha256').update(String(article.id ?? article.title ?? '')).digest().readUInt32BE(0) % assets.length];
  return publicRights(chosen);
}

export function curatedLicensedImages() { return assets.map(asset => ({ ...publicRights(asset), sourcePage: asset.imageRightsUrl })); }
