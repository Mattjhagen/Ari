# Ari Intel publisher image authorization review

Reviewed against `backend/research/sources.json` and publisher terms on 2026-11-30.

## Current decision

No configured publisher has an approved image retrieval or caching policy. The source registry marks each source `imagePolicy: disabled`, provides no image-host allowlist, and sets `openGraphImagesAllowed: false`. RSS image metadata and page metadata are therefore ignored for these sources. Authentic publisher photography remains unauthorized. Presentation may use curated, rights-documented topic photography from `licensed-imagery.mjs`, then labeled category illustration artwork. Neither alternative is a photograph of the reported event.

| Source | Publisher | Feed | Current image policy | Approval evidence needed |
|---|---|---|---|---|
| `techcrunch-main` | TechCrunch | `https://techcrunch.com/feed/` | Disabled | [RSS terms](https://techcrunch.com/rss-terms-of-use/) permit displaying content provided in the feed with TechCrunch attribution and an article link. They do not clearly establish separate image reuse or caching. Confirm image scope and approved image hosts; page metadata retrieval is not authorized. |
| `broadband-breakfast-main` | Broadband Breakfast | `https://broadbandbreakfast.com/feed/` | Disabled | [Terms](https://broadbandbreakfast.com/terms-and-privacy/) do not establish a reusable editorial-image grant. Obtain image display, direct-link and cache permission, approved hosts and attribution rules. |
| `nasa-news-releases` | NASA | `https://www.nasa.gov/news-release/feed/` | Disabled | [NASA media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) generally allow factual editorial use of NASA imagery subject to attribution and non-endorsement, but NASA also uses third-party material. The current source-level policy cannot safely authorize mixed-rights assets; implement per-asset review before enabling. |
| `cdc-media` | CDC | `https://tools.cdc.gov/api/v2/resources/media/132608.rss` | Disabled | U.S. government feed for public-health notices. Images stay disabled until per-asset review. |
| `energy-news` | U.S. Department of Energy | `https://www.energy.gov/rss/energygov/2193718` | Disabled | U.S. government energy news. Images stay disabled until per-asset review. |
| `nist-news` | NIST | `https://www.nist.gov/news-events/news/rss.xml` | Disabled | U.S. government standards and research news. Images stay disabled until per-asset review. |
| `ftc-press` | FTC | `https://www.ftc.gov/feeds/press-release.xml` | Disabled | U.S. government consumer-protection releases. Images stay disabled until per-asset review. |

## Enabling policy

Do not change a source to `publisher-permitted`, `licensed`, or `public-domain` based only on a URL being publicly accessible or on the presence of an RSS/JSON-LD/OG image tag. Record the policy basis, rights URL, approved image hosts, cache permission, attribution text rules and review date in the source registry. Use `openGraphImagesAllowed: true` only when article-page metadata retrieval is also authorized. Re-review when publisher terms change.

`backend/research/feed-parser.mjs` extracts RSS `media:content` before image enclosures, thumbnails and embedded image tags, while rejecting unsupported declared formats and declared tracking-pixel/tiny dimensions. It also retains dimensions, content type, source provenance and a `feed-metadata-only` validation status. This is metadata validation only: it does not prove the remote image bytes, relevance or permissions. `backend/research/service.mjs` only requests Open Graph/Twitter/JSON-LD article-page metadata when the explicit source policy allows it. URL validation, redirect checks and public-address restrictions live in `safe-fetch.mjs`. Image bytes are not copied, proxied or cached by this ingestion path.

`presentArticle` attaches curated Wikimedia Commons topic illustrations when a publisher image is not authorized or fails validation. Those assets keep `imageProvenance: licensed-library`, `visualType: licensed-topic-photography`, and `imageContext: illustrative-topic`. They do not change source `imagePolicy` and are not publisher editorial images. Category-specific illustration artwork remains the load-failure and no-image fallback and is never described as a photograph of the reported event. Mobile `expo-image` uses disk caching only for images whose registry policy or licensed-library record permits display; current publisher registry entries permit no editorial-image caching.

## Coverage in this checkout

The configured registry has zero authorized publisher-image sources out of three. A live `npm run intel:smoke` on 2026-11-30 fetched 45 actual feed records from all three sources. Under current permissions, authentic publisher-image coverage was **0% (0/45)**. That smoke measured publisher-image policy, not the licensed-library presentation path. Physical-device acceptance of authentic publisher photography remains pending. Image-cache hit rate for publisher bytes is **not measurable**, because no article imagery is cached from the configured sources. This is a feed-level measurement from the smoke run, not a count of all production/backend account articles.
