# Search Console: 442 crawled-not-indexed are JS assets, not pages

Found 2026-12-21 in Google Search Console, prepportal.com.ng domain property.

## Evidence
- Page indexing: 80 indexed, 575 not indexed.
- Crawled - currently not indexed: 442.
- Drilldown of all 442: 438 (99.1%) are .js files with ?v=<hash>, e.g. /exam-archive/js/exam.js?v=..., /utils/avatar-picker.js?v=..., /data/...js?v=..., /prep-math/...js?v=...
- /exam-archive/ alone: 142.
- Only 4 HTML pages in list: /prep-math/activity/maths-typing/ (now indexed), /prep-math/geometry/polygon-angles/index.html, 2 old blog posts Sep/Oct 2026.
- Same JS filename repeats with different ?v= hashes, each deploy/cache-bust creates new URL Google crawls and declines to index.

## Fix to investigate
- Use stable asset URLs / proper cache headers instead of changing ?v= hashes, or
- robots rules for asset paths if safe, without blocking JS needed for rendering/indexing.
- Verify pages still load, tools work, Search Console count falls over time.
- Do not change UI. Show Daniel before deployment.

## When done
Delete this correction FILE only. Do not delete corrections folder/README.
