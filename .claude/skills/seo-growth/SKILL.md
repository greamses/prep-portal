---
name: seo-growth
description: Grow Prep Portal's Google traffic from Search Console data. Pull the Performance and Page indexing reports, sort every page into a bucket (snippet fix, striking distance, not indexed, missing page), fix it through the SEO registry, request indexing, and log the result against the baseline. Use when the user asks to "get more views/clicks/traffic", "analyze Search Console", "why is this page not ranking", "improve CTR", "SEO pass", or after shipping a new public page.
---

# SEO growth loop for prepportal.com.ng

The site gets seen but not chosen, and is seen for very little besides its own
name. This skill is the loop that changes that: **measure → pick the bucket →
fix in the registry → re-index → measure again 14–28 days later.** Every pass
starts from Search Console data, never from guesses about what people search.

Read first, every time:
- `references/baseline.md` (in this folder): the numbers to beat and what was already tried.
- Memory `seo-registry-system`: how titles, descriptions, about-blocks and the sitemap are generated.
- Memory `positioning-holistic-tutoring` and `copyright-stance`: what the copy may claim.
- Skill `humanize-writing`: every title, description and intro you write goes through it.

---

## 1. The diagnosis (baseline, 2026-12-20, last 3 months)

| Metric | Value |
|---|---|
| Clicks | 208 |
| Impressions | 6.3K |
| CTR | 3.3% |
| Avg position | 8.6 |
| Indexed pages | 65 (of ~150 in sitemap) |

What the data says, in order of how much traffic it is costing:

1. **Brand-only traffic.** Of the 55 clicks Google attributes to a visible query, ~43 are
   "prep portal", "my prep portal", "my prep.ng", "prepportal", "preportal". Non-brand
   queries bring almost nothing. Growth has to come from topic queries.
2. **Page 1, zero clicks (snippet problem).** Blog posts rank at 6–9 and get no clicks:
   octopus (233 impr, pos 7.1, 1 click), bristlecone pine (132, 0), yeti crab (93, 0),
   star-nosed mole (79, 0), waggle dance (68, 0). Also chemistry-2d (503 impr, 9 clicks),
   fruit-sums (68, pos 5.8, 0), cartesian-art (83, 1). Titles run ~100 characters and are cut
   off; blog descriptions open with "Imagine an animal…" filler instead of the answer.
3. **Striking distance (positions 11–35 with impressions).** The workbooks and maths studios
   sit on pages 2–3: maths-workbook (pos 30), algebra-workbook (23.7), geometry-workbook (24.7),
   statistics-workbook (11.7), word-problems (11.5), vedic-maths (18.7), pythagoras (17.5),
   circle-theorems (21), card-tricks (25), engineering/gears (27.7), engineering/pulleys (12.4),
   virtual-lab/chemistry (13.6), virtual-lab/biology/heart (32.4). These need more real content
   and more internal links, not new titles.
4. **Demand we are not matching.** The biggest non-brand cluster is *virtual chemistry lab*:
   "virtual chemistry lab 3d", "chemistry practical virtual lab", "chemistry practical online",
   "online chemistry lab", "virtual chemistry lab online", "virtual laboratory chemistry",
   "titration 3d model" (≈110 impressions combined, positions 4–35). Second: *CBT practice*
   ("cbt practice", "free cbt practice test", "neco cbt practice", "cbt practice test for
   common entrance", ≈45). Third: games ("flappy maths/math/bird math", "free throw game",
   "graph predictor / predict the graph", "math games online"). Our lab titles say
   "Chemistry Bench" and "Build Your Own Experiment", words nobody types.
5. **Indexing.** 220 "Crawled – currently not indexed" sounds bad but 215 are `.js?v=` asset
   URLs (harmless). The real gap is "Discovered – currently not indexed" (26): blog posts,
   /code/studio/, spelling-workbook. Google found them and did not think them worth fetching:
   that is a link-equity and thin-content signal.
6. **Duplicate URLs earning impressions.** `/index.html` (60 + 25 impr) and
   `/exam-archive/national/exams/index.html` (49) show separately from their `/` versions,
   and `/` appears twice (www and apex). Impressions are split across copies.
7. **Audience leak.** US (888 impr, 1.7% CTR) and UK (797, 0.4%) see us but do not click;
   Nigeria converts at 6.2%. Titles that say who the page is for (Nigerian syllabus, JSS/SSS,
   WAEC-style) win the audience we can serve and stop wasting foreign impressions.

---

## 2. Pull fresh data (Claude in Chrome)

The GSC property is a **domain** property: `sc-domain:prepportal.com.ng`. The user is signed in
in Chrome. Load the chrome tools in one ToolSearch call, then:

1. Navigate to
   `https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Aprepportal.com.ng&num_of_days=90&metrics=CLICKS%2CIMPRESSIONS%2CCTR%2CPOSITION`
   (the `metrics=` part turns on CTR and Position columns). Add `&breakdown=page` for pages,
   `&breakdown=country` for countries. Use `num_of_days=28` to measure a recent change.
2. Set **Rows per page** to 500 (listbox at the bottom of the table; `find` "rows per page").
3. Scrape into a window variable, because javascript_tool output is cut at 1,000 characters:
   ```js
   window._r=[...document.querySelectorAll('table tbody tr')]
     .map(tr=>[...tr.querySelectorAll('td')].map(td=>td.innerText.trim().split('\n')[0]))
     .filter(r=>r.length>=5)
     .map(r=>({k:r[0].replace(/https:\/\/(www\.)?prepportal\.com\.ng/,''),c:+r[1],i:+r[2].replace(/,/g,''),p:+r[4]}))
     .sort((a,b)=>b.i-a.i); window._r.length
   ```
   then read it in slices: `window._r.slice(0,40).map(r=>`${r.k} ${r.c} ${r.i} ${r.p}`).join(', ')`.
   Strip `?query` from URLs before returning them or the extension blocks the output.
4. For a single page's queries: Performance → **+ Add filter → Page → exact URL**, then the
   Queries tab. Do this for every page you are about to rewrite: the title must use the words
   in *its* queries.
5. Indexing: `https://search.google.com/search-console/index?resource_id=sc-domain%3Aprepportal.com.ng`,
   click a reason row, set 500 rows, pull URLs the same way. Ignore `.js`, `.css`, `.json`.
6. Never press Export (it downloads a file and needs the user's OK). Close your tab when done.

---

## 3. Sort every page into one bucket

Work from the page table. For each page with ≥20 impressions:

| Bucket | Rule | Fix (section) |
|---|---|---|
| **A. Snippet** | position ≤ 10 and CTR < 3% | §4 title + description |
| **B. Striking distance** | position 11–35 | §5 depth + internal links |
| **C. Not indexed** | in sitemap but not in Indexed list | §6 |
| **D. Missing page** | a query cluster with ≥20 impressions and no page built for it | §7 |
| **E. Duplicate** | the same page under two URLs | §8 |

Rough CTR to expect by position (use it to judge bucket A): pos 1 ≈ 25–30%, 2 ≈ 15%,
3 ≈ 10%, 4–5 ≈ 6–8%, 6–10 ≈ 2–4%. A page clearly under its line is a snippet problem.

Do the work in this order: **E → A → C → B → D.** E and A are minutes each and pay within
days; D is the biggest prize but takes a build.

---

## 4. Bucket A — titles and descriptions that get the click

All registered pages are edited **only** in `scripts/seo/pages.mjs` (`title`, `desc`), then
`node scripts/seo.mjs`. The brand " | Prep Portal" is appended for you. Blog posts get their
head from `server/scripts/export-blog-posts.js`; home/about/subscribe are hand-written.

Title rules:
- **Lead with the words people typed** (from that page's GSC queries), not our internal name.
  "Chemistry Bench" → "Virtual Chemistry Lab: Do Practicals Online (Free)".
- 50–60 characters total including the brand. Count. Anything past ~60 is cut.
- One concrete promise or differentiator: *free*, *no download*, *3D*, *printable PDF*,
  *with answers*, *JSS1–SS3*, *for Nigerian students*.
- Say who it is for when the page is Nigeria-specific (WAEC-style, NECO-style, Common
  Entrance). Never "past questions" (copyright stance).
- Blog titles answer the question the searcher had: "How Smart Is an Octopus? 9 Things It Can
  Do" beats "Octopus intelligence: Solves puzzles, opens jars, recognizes human faces — Animal
  Facts". Questions and numbers work for fact posts.

Description rules:
- 140–155 characters. First clause = the direct answer or the action ("Run titrations,
  flame tests and gas tests in a free 3D chemistry lab in your browser.").
- Then the reason to pick us over the next result (hands-on, free, marked for you, printable).
- No "Imagine…", "Have you ever wondered…", "In this article…". No AI tells (run
  `humanize-writing`).
- Google rewrites descriptions it thinks are weak; it keeps ones that match the query. So
  write it in the query's words.

After the change: request indexing for the page (§6) and write the old and new title in
`references/baseline.md` with the date, so the next pass can see whether CTR moved.

---

## 5. Bucket B — move page 2–3 pages onto page 1

Positions 11–35 mean Google thinks the page is relevant but not the best answer. A new title
will not fix that. What does:

1. **Crawler-visible depth.** Activity pages render most of their content in JS; the only text
   Google trusts is the `intro` + `points` in the about block (~100–350 words). Raise each
   striking-distance page to 500–900 words of real, useful text in `pages.mjs` (`intro`,
   `points`), or a static section in the HTML: what the tool teaches, a worked example, which
   class/syllabus topic it covers, 3–5 FAQs a learner or parent would ask. Write it for a
   person; keep the keyword phrases from the page's queries in headings and the first lines.
2. **FAQ / HowTo content.** Add FAQ text the page shows on screen (Google ignores FAQ schema for
   rich results on most sites now, but the text itself ranks and gets quoted in AI Overviews).
3. **Internal links with the target words.** Every striking-distance page should get links
   from 3+ related indexed pages, with anchor text that is the query ("algebra workbook with
   answers", not "click here"). The about-block neighbour links do part of this; add
   contextual links in blog posts and hub pages (`editorials/`, `virtual-lab/`, `home/games/`,
   `engineering/`).
4. **Link from the strong pages.** Home (`/`, 1.7K impr) and `/virtual-lab/` (710 impr) carry
   the most weight. A link from home to the 5 pages we most want up is worth more than ten
   links from weak pages. Check the home `seo:explore` footer and the showcase.
5. **Freshness.** Update the page meaningfully (new example, new section) rather than just
   touching it; lastmod comes from git.

6. **Check the gate first.** As of 2026-12-20, 51 of the 69 registered pages sit behind
   `login-guard.js` or `premium-guard.js` (38 premium). A signed-out visitor, Googlebot included,
   gets a 0–6 s "Checking your access…" veil and then only the `#pp-about` panel with a sign-in
   button, never the tool. Almost every page stuck on pages 2–3 (all the workbooks, Pythagoras,
   circle theorems, card tricks, the 3D lab) is premium; the free pages (graphing, exams,
   theory) rank on page 1. And a searcher who does click lands on a sign-in wall and goes back,
   which pulls the ranking down further. For a gated page, the real fix is a usable free
   sample a signed-out visitor can try (the guard already supports `<html data-pp-demo>` +
   `?demo=1`), gating saving, progress and the rest of the content, plus a thick about panel
   (worked example, sample page images, FAQs). Never show Google content a person would not
   see (that is cloaking). Whether to open a page up is the user's business call: ask.
   **Decided 2026-12-23 (user chose "first chapter free"):** workbooks have no guard and pass
   `free: { chapters: 1 }` to the builder (chapter 1 on screen, the rest padlocked; printing and
   saving need a plan / sign-in); every other premium registered page gives **3 free tries** per
   visitor (`utils/auth/sample.js`, used by both guards; `data-pp-sample="open"` for a hub,
   `data-pp-no-sample` to opt out). Google, a signed-out visitor, reads the real tool.

Re-check after 28 days. If a page has not moved, read the top 3 results for its main query
(WebSearch / web-fetch) and write down what they have that we do not.

---

## 6. Bucket C — get it indexed

1. Confirm the page is in `pages.mjs` (otherwise it is `noindex` by design).
2. Inspect the URL in GSC (top search box). If "Discovered – not indexed" or "Crawled – not
   indexed": the page is thin or poorly linked. Do §5 steps 1 and 3 first, *then* request.
3. Request indexing: inspect box → REQUEST INDEXING → wait 30–50 s for the live test → wait
   for "Indexing requested". Never press Escape before that dialog. Quota is ~9–12 a day;
   spend it on pages you just improved, highest-value first.
4. Blog posts stuck in Discovered: link each one from 2+ indexed posts in the same category
   and from the category hub; make sure it is in `sitemap-blogs.xml`.
5. The `.js?v=` URLs in "Crawled – not indexed" are noise. Optionally send
   `X-Robots-Tag: noindex` for `*.js` in `vercel.json` headers to stop them filling the
   report; do not block them in robots.txt (Google needs them to render).

---

## 7. Bucket D — build the page the demand is asking for

Take query clusters from GSC (and from Google autocomplete / "People also ask" via WebSearch).
A cluster with ≥20 impressions that lands on a page not made for it, or on no page, gets its
own landing page. Current clusters, biggest first:

| Cluster | Queries seen | Today lands on | Build |
|---|---|---|---|
| Virtual chemistry lab | virtual chemistry lab (3d/online), chemistry practical online/virtual lab, online chemistry lab, virtual laboratory chemistry, titration 3d model, experiment bench online | /virtual-lab/, /virtual-lab/chemistry/, chemistry-2d (pos 4–35) | Retitle the hub as "Virtual Chemistry Lab"; one indexable page per practical students search for (titration, flame test, test for gases, salt analysis / qualitative analysis, preparation of salts) each with the steps, observations, inference table and a "do it in the lab" button. These map to WAEC chemistry practicals. |
| CBT practice | cbt practice (test free), free cbt practice test, neco cbt practice, cbt exam, cbt practice test for common entrance, exam practice | /exam-archive/national/exams/ | Landing pages per exam and class: "Free Common Entrance CBT Practice", "NECO-style CBT Practice", "JSS3 BECE-style CBT". Static sample questions on the page (5–10, original), timer explained, start button. |
| Maths games | flappy maths/math, flappy bird math, math games online, free throw (basketball) game, graph predictor / predict the graph | game pages | Titles that say "maths game" + skill ("Flappy Maths: a Free Times-Tables Game"); a /home/games/ hub titled "Free Maths Games Online". |
| Animal facts | octopus, yeti crab, waggle dance, star-nosed mole, bristlecone pine, caecilian, tasmanian tiger | blog posts (pos 6–11) | Fix snippets (§4). Then write more posts in the same pattern: the format already ranks. |
| Geometry how-to | kite definition and properties, non-parallel… | geometry-workbook (pos 54) | A short static "Properties of a kite / quadrilaterals" explainer page with diagrams, linking into the workbook. |

Rules for new pages: original content only (copyright stance); a real tool or worked content
above the fold, not a sales page; registered in `pages.mjs`; linked from its hub and from home
if it is a top-3 bet; indexing requested the day it ships.

---

## 8. Bucket E — one URL per page

- Every internal link points at the trailing-slash folder URL (`/exam-archive/national/exams/`),
  never `index.html`. Grep: `grep -rn 'href="[^"]*index\.html"' --include=*.html . | grep -v node_modules`.
- Add 308 redirects in `vercel.json` from `/index.html` → `/` and `/<dir>/index.html` →
  `/<dir>/` (three rules per path as the registry memory says), then confirm with
  `curl -sI https://www.prepportal.com.ng/index.html`.
- Canonical must be the www slash URL (the generator already does this; check hand-written
  heads).
- Apex `prepportal.com.ng` already 308s to www; if GSC still shows two `/` rows, inspect both.

---

## 9. Beyond Google search (views, not just clicks)

Search is slow. Pair each SEO pass with one distribution push so the pages get visits and
links now (see memories `social-posting`, `social-kit`):
- Share the page a cluster points at, with a short clip of the tool in use, on the channels the
  user posts to. A clip of the 3D lab doing a titration is the strongest asset we have.
- Teachers and parents: a printable workbook page is linkable; offer it to school WhatsApp
  groups and teacher Facebook groups (the user posts; never post for them without asking).
- Every page people land on should lead to a second page (next activity, related workbook):
  that is what turns one view into several.

---

## 10. Log it

Append to `references/baseline.md` after each pass: date, range, clicks / impressions / CTR /
position, indexed count, and a line per page changed (old title → new title, what was added,
indexing requested yes/no). Re-pull the same pages 28 days later and note the change. Keep
what worked; undo what lost clicks.

Deploy as usual after edits (`npm run deploy` runs `seo.mjs`); follow the memory rules on
checking other sessions before a prod deploy.
