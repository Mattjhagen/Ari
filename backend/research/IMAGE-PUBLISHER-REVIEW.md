# Ari Intel publisher image authorization review

Reviewed against `backend/research/sources.json` and publisher terms on 2026-11-30.

## Current decision

No configured publisher has an approved image retrieval or caching policy. The source registry marks each source `imagePolicy: disabled`, provides no image-host allowlist, and sets `openGraphImagesAllowed: false`. RSS image metadata and page metadata are therefore ignored for these sources. The mobile feed must use clearly labeled category illustration artwork instead.

| Source | Publisher | Feed | Current image policy | Approval evidence needed |
|---|---|---|---|---|
| `techcrunch-main` | TechCrunch | `https://techcrunch.com/feed/` | Disabled | [RSS terms](https://techcrunch.com/rss-terms-of-use/) permit displaying content provided in the feed with TechCrunch attribution and an article link. They do not clearly establish separate image reuse or caching. Confirm image scope and approved image hosts; page metadata retrieval is not authorized. |
| `broadband-breakfast-main` | Broadband Breakfast | `https://broadbandbreakfast.com/feed/` | Disabled | [Terms](https://broadbandbreakfast.com/terms-and-privacy/) do not establish a reusable editorial-image grant. Obtain image display, direct-link and cache permission, approved hosts and attribution rules. |
| `nasa-news-releases` | NASA | `https://www.nasa.gov/news-release/feed/` | Disabled | [NASA media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) generally allow factual editorial use of NASA imagery subject to attribution and non-endorsement, but NASA also uses third-party material. The current source-level policy cannot safely authorize mixed-rights assets; implement per-asset review before enabling. |

## Enabling policy

Do not change a source to `publisher-permitted`, `licensed`, or `public-domain` based only on a URL being publicly accessible or on the presence of an RSS/JSON-LD/OG image tag. Record the policy basis, rights URL, approved image hosts, cache permission, attribution text rules and review date in the source registry. Use `openGraphImagesAllowed: true` only when article-page metadata retrieval is also authorized. Re-review when publisher terms change.

`backend/research/feed-parser.mjs` extracts RSS `media:content` before image enclosures, thumbnails and embedded image tags, while rejecting unsupported declared formats and declared tracking-pixel/tiny dimensions. It also retains dimensions, content type, source provenance and a `feed-metadata-only` validation status. This is metadata validation only: it does not prove the remote image bytes, relevance or permissions. `backend/research/service.mjs` only requests Open Graph/Twitter/JSON-LD article-page metadata when the explicit source policy allows it. URL validation, redirect checks and public-address restrictions live in `safe-fetch.mjs`. Image bytes are not copied, proxied or cached by this ingestion path.

Every article still renders a category-specific, explicitly illustrative fallback when no authorized source image exists or the image fails to load. Fallback artwork is never described as a photograph of the reported event. Mobile `expo-image` uses disk caching only for images whose registry policy permits display; current registry entries permit no image caching.

## Coverage in this checkout

The configured registry has zero authorized image sources out of three. A live `npm run intel:smoke` on 2026-11-30 fetched 45 actual feed records from all three sources. Under current permissions, publisher-image coverage was **0% (0/45)** and category-fallback visual coverage was **100% (45/45)**. Permitted alternative photography: **0%**; image-cache hit rate: **not measurable**, because no article imagery is cached. This is a feed-level measurement from the smoke run, not a count of all production/backend account articles.
