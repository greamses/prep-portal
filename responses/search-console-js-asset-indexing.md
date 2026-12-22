# Response: Search Console, 442 "crawled, not indexed" are JS assets

**Status: Awaiting Daniel.** Analysis done; one small change proposed; nothing deployed (the note asked to show Daniel first).
**Answers:** `corrections/search-console-js-asset-indexing.md` (kept until the decision)
**Date:** 2026-12-22

## Findings
- This is reporting noise, not a ranking problem. Google fetches JavaScript to render pages but never indexes a script as a page, so JS showing as "Crawled – currently not indexed" is expected. It does not affect the 80 indexed pages.
- Many listed URLs no longer exist. `/exam-archive/js/exam.js` and `/utils/avatar-picker.js` now return 404 (files moved or renamed). They are old crawls and drop out of the report on their own.
- The live `?v=<hash>` URLs are deliberate. `scripts/version-assets.mjs` stamps a content hash on the 5 game pages' modules so a browser can never run new HTML with old cached code (that broke the games before). The hash changes only when the code changes. **Keep them.**
- Do **not** block assets in `robots.txt`: Google would then render pages without their scripts. `robots.txt` already explains this.

## Proposed change (not yet made)
In `vercel.json` `headers`, add `X-Robots-Tag: noindex` for `/(.*).js`, `/(.*).mjs`, `/(.*).css`, `/(.*).json`, next to the existing Cache-Control rules.
- Google still fetches and uses the files to render; `noindex` only says "not a page".
- In Search Console they move from "Crawled – currently not indexed" to "Excluded by noindex"; the count should fall over a few weeks.
- No page, tool or UI changes.

## Waiting on
Daniel's yes before the header is added and deployed.
