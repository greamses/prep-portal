# Response: Search Console, 442 "crawled, not indexed" are JS assets

**Status: Done.** Daniel approved the header on 2026-12-22; it is live.
**Answers:** `corrections/search-console-js-asset-indexing.md` (deleted when done)
**Date:** 2026-12-22

## Findings
- This is reporting noise, not a ranking problem. Google fetches JavaScript to render pages but never indexes a script as a page, so JS showing as "Crawled – currently not indexed" is expected. It does not affect the 80 indexed pages.
- Many listed URLs no longer exist. `/exam-archive/js/exam.js` and `/utils/avatar-picker.js` now return 404 (files moved or renamed). They are old crawls and drop out of the report on their own.
- The live `?v=<hash>` URLs are deliberate. `scripts/version-assets.mjs` stamps a content hash on the 5 game pages' modules so a browser can never run new HTML with old cached code (that broke the games before). The hash changes only when the code changes. **Keep them.**
- Do **not** block assets in `robots.txt`: Google would then render pages without their scripts. `robots.txt` already explains this.

## Change made (2026-12-22)
In `vercel.json` `headers`, add `X-Robots-Tag: noindex` for `/(.*).js`, `/(.*).mjs`, `/(.*).css`, `/(.*).json`, next to the existing Cache-Control rules.
- Google still fetches and uses the files to render; `noindex` only says "not a page".
- In Search Console they move from "Crawled – currently not indexed" to "Excluded by noindex"; the count should fall over a few weeks.
- No page, tool or UI changes.

## Fresh numbers (Search Console, 2026-12-22)
Of the 442 "Crawled – currently not indexed", **438 are assets and only 4 are pages**: `/prep-math/activity/maths-typing/`, `/prep-math/activity/polygon-angles/index.html` (an old duplicate URL, now 308-redirected), and the raven and lyrebird posts (given search titles and inbound links on 2026-12-22). So the asset noise was hiding nothing serious. Indexed pages: **80** (65 on 2026-12-20). Expect the count in this reason to fall over a few weeks as Google re-crawls the files with the header.
