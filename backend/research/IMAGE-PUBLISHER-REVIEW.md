# Ari Intel publisher image authorization review

Reviewed against `backend/research/sources.json` on 2026-11-29.

## Current decision

No configured publisher has an approved image retrieval or caching policy. The source registry marks each source `imagePolicy: disabled`, provides no image-host allowlist, and sets `openGraphImagesAllowed: false`. RSS image metadata and page metadata are therefore ignored for these sources. The mobile feed must use clearly labeled category illustration artwork instead.

| Source | Publisher | Feed | Current image policy | Approval evidence needed |
|---|---|---|---|---|
| `techcrunch-main` | TechCrunch | `https://techcrunch.com/feed/` | Disabled | Written publisher terms or licensing basis permitting in-app display and any offline cache; approved image hosts; attribution requirements; page metadata discovery permission |
| `broadband-breakfast-main` | Broadband Breakfast | `https://broadbandbreakfast.com/feed/` | Disabled | Written publisher terms or licensing basis permitting in-app display and any offline cache; approved image hosts; attribution requirements; page metadata discovery permission |
| `nasa-news-releases` | NASA | `https://www.nasa.gov/news-release/feed/` | Disabled | Verify each candidate asset's specific NASA/public-domain status, third-party credit and restrictions; approved image hosts; allowed cache behavior |

## Enabling policy

Do not change a source to `publisher-permitted`, `licensed`, or `public-domain` based only on a URL being publicly accessible or on the presence of an RSS/JSON-LD/OG image tag. Record the policy basis, rights URL, approved image hosts, cache permission, attribution text rules and review date in the source registry. Use `openGraphImagesAllowed: true` only when article-page metadata retrieval is also authorized. Re-review when publisher terms change.

`backend/research/feed-parser.mjs` extracts RSS `media:thumbnail`, `media:content`, image enclosures, embedded image tags and authorized JSON-LD article image metadata. `backend/research/service.mjs` only requests Open Graph/Twitter/JSON-LD article-page metadata when the explicit source policy allows it. URL validation, redirect checks and public-address restrictions live in `safe-fetch.mjs`. Image bytes are not copied or proxied by this ingestion path.

Every article still renders a category-specific, explicitly illustrative fallback when no authorized source image exists or the image fails to load. Fallback artwork is never described as a photograph of the reported event.

## Coverage in this checkout

The configured registry has zero authorized image sources out of three. Accordingly, expected authentic publisher image coverage is **0%** and category fallback coverage is **100%** for newly ingested articles from this registry. Runtime coverage must be recalculated from the actual delivered feed before release claims; do not substitute this configured-policy estimate for a live backend measurement.
