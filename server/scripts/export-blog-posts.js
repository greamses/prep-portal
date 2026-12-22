/**
 * export-blog-posts.js — materialise published blog posts as STATIC,
 * crawlable HTML pages (data/cbt's pattern, applied to /blogs).
 *
 * WHY: /blogs/index.html is a client-rendered shell — Firebase fetches posts
 * and opens them in an in-page modal keyed by Firestore doc id, so Google
 * never sees individual article URLs or their content. This script fixes
 * that by giving every published post its own real, indexable page.
 *
 * Output:
 *   blogs/<subjectKey>/<slug>/index.html — a real crawlable article page
 *       (title, meta description, OG/Twitter tags, canonical, Article
 *       JSON-LD, full lesson HTML) styled with the site's own blog CSS.
 *   data/blogs/<subjectKey>.js           — static feed data (mirrors
 *       data/cbt/*.js), one slim record per post.
 *   sitemap-blogs.xml                    — every post URL + lastmod, kept
 *       separate from the hand-maintained sitemap.xml.
 *
 * Each post also gets a stable `slug` field written back to Firestore (only
 * once — re-running never changes an already-assigned slug, so published
 * URLs never break), which blogs/js/blog.js reads to link feed cards to
 * these pages.
 *
 * Resilient: on any failure it logs and exits 0 WITHOUT touching existing
 * output, so a flaky run never ships a half-written batch or breaks a build.
 *
 *   node server/scripts/export-blog-posts.js
 */

const fs = require("fs");
const path = require("path");

const SITE = "https://www.prepportal.com.ng";
const ROOT = path.join(__dirname, "..", "..");
const DATA_OUT_DIR = path.join(ROOT, "data", "blogs");
const SITEMAP_OUT = path.join(ROOT, "sitemap-blogs.xml");

// Search title + description overrides, keyed "<subjectKey>/<slug>" (see the
// file's _about). The on-page headline stays the post's own title.
let SEO_OVERRIDES = {};
try {
  SEO_OVERRIDES = JSON.parse(fs.readFileSync(path.join(__dirname, "blog-seo.json"), "utf8"));
} catch (_) {}

// Mirrors blogs/js/data.js SUBJECTS — keep both in sync when adding a subject.
const SUBJECTS = [
  {
    key: "plants",
    collectionName: "plantfacts-posts",
    name: "Plant Facts",
    labels: { plantfacts: "Plant Facts", botany: "Botany", horticulture: "Horticulture" },
  },
  {
    key: "animals",
    collectionName: "animalfacts-posts",
    name: "Animal Facts",
    labels: { animalfacts: "Animal Facts", zoology: "Zoology", wildlife: "Wildlife" },
  },
  {
    key: "humanbody",
    collectionName: "humanbody-posts",
    name: "Human Body Facts",
    labels: { anatomy: "Anatomy", senses: "Senses & Brain", health: "Health & Immunity" },
  },
  {
    key: "engineering",
    collectionName: "engineering-posts",
    name: "Engineering Facts",
    labels: { inventions: "Inventions", howitworks: "How It Works", amazing: "Amazing Builds", machines: "Cool Machines" },
  },
];
const CLASS_LABELS = {
  primary: (n) => `Grade ${n}`,
  jss: (n) => `Grade ${+n + 6}`,
  ss: (n) => `Grade ${+n + 9}`,
};
const CLASS_STYLES = { primary: "cls-primary", jss: "cls-jss", ss: "cls-ss" };

// ── small text helpers (ported from blogs/js/blog.js, DOM-free) ───────────
const escHtml = (s) =>
  String(s || "").replace(
    /[&<>"']/g,
    (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]
  );

const stripHtml = (h) =>
  String(h || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

function markdownToHtml(text) {
  if (!text) return text;
  const tagCount = (text.match(/<(h[1-6]|p|ul|ol|li|blockquote|table|pre|div)\b/gi) || []).length;
  if (tagCount >= 6) return text;
  let html = text;
  html = html.replace(/```[\w]*\n?/g, "").replace(/```/g, "");
  html = html.replace(/^######\s+(.+)$/gm, "<h6>$1</h6>");
  html = html.replace(/^#####\s+(.+)$/gm, "<h5>$1</h5>");
  html = html.replace(/^####\s+(.+)$/gm, "<h4>$1</h4>");
  html = html.replace(/^###\s+(.+)$/gm, "<h3>$1</h3>");
  html = html.replace(/^##\s+(.+)$/gm, "<h2>$1</h2>");
  html = html.replace(/^#\s+(.+)$/gm, "<h1>$1</h1>");
  html = html.replace(/^[-*_]{3,}\s*$/gm, "<hr>");
  html = html.replace(/\*\*\*(.+?)\*\*\*/gs, "<strong><em>$1</em></strong>");
  html = html.replace(/___(.+?)___/gs, "<strong><em>$1</em></strong>");
  html = html.replace(/\*\*(.+?)\*\*/gs, "<strong>$1</strong>");
  html = html.replace(/__(.+?)__/gs, "<strong>$1</strong>");
  html = html.replace(/\*(.+?)\*/gs, "<em>$1</em>");
  html = html.replace(/_(.+?)_/gs, "<em>$1</em>");
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/^>\s+(.+)$/gm, "<blockquote>$1</blockquote>");
  html = html.replace(/^[-*+]\s+(.+)$/gm, "<li>$1</li>");
  html = html.replace(/(<li>[^]*?<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`);
  html = html.replace(/^\d+\.\s+(.+)$/gm, "<oli>$1</oli>");
  html = html.replace(
    /(<oli>[^]*?<\/oli>\n?)+/g,
    (m) => "<ol>" + m.replace(/<oli>/g, "<li>").replace(/<\/oli>/g, "</li>") + "</ol>"
  );
  html = html.replace(/<oli>/g, "<li>").replace(/<\/oli>/g, "</li>");
  const BLOCK = /^<(h[1-6]|p|ul|ol|blockquote|hr|table|pre|div|figure)/i;
  html = html
    .split(/\n{2,}/)
    .map((block) => {
      block = block.trim();
      if (!block) return "";
      if (BLOCK.test(block)) return block;
      return `<p>${block.replace(/\n/g, "<br>")}</p>`;
    })
    .filter(Boolean)
    .join("\n");
  return html;
}

const calcReadTime = (c) =>
  Math.max(1, Math.ceil(stripHtml(c).split(/\s+/).filter(Boolean).length / 200));

const getClassLabel = (classLevel) => {
  if (!classLevel) return "";
  const [type, num] = classLevel.split("-");
  return CLASS_LABELS[type] ? CLASS_LABELS[type](num) : classLevel;
};
const getClassStyle = (classLevel) => {
  if (!classLevel) return CLASS_STYLES.primary;
  if (classLevel.startsWith("primary")) return CLASS_STYLES.primary;
  if (classLevel.startsWith("jss")) return CLASS_STYLES.jss;
  return CLASS_STYLES.ss;
};

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "") || "lesson";

function metaDescription(post) {
  // Section headings ("The Hook", "Meet the Animal") are not prose — drop them,
  // markdown or HTML, so the snippet starts on the first real sentence. The
  // stored excerpt is only the body's opening cut short, headings and all, so
  // it is used only when there is no body.
  // A lesson-note post has its own lede paragraph; that is the summary.
  const html = markdownToHtml(post.content || "");
  const lede = html.match(/<p class="ln-lede">([\s\S]*?)<\/p>/);
  const body = stripHtml(
    lede ? lede[1] : html.replace(/<(h[1-6])\b[^>]*>[\s\S]*?<\/\1>|<div class="ln-kicker">[\s\S]*?<\/div>/gi, " ")
  );
  const src = body || (post.excerpt || "").trim();
  if (src.length <= 155) return src;
  return src.slice(0, 155).replace(/\s+\S*$/, "") + "…";
}

function ms(x) {
  if (!x) return 0;
  if (typeof x.toMillis === "function") return x.toMillis();
  if (typeof x === "number") return x;
  return 0;
}

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

// ─── VIDEOS ─────────────────────────────────────────────────
// Mirrors blogs/js/blog.js postVideoList(): the engine's `videos` array plus the
// older single `videoLink`, de-duplicated by YouTube id, lead video first.
const ytId = (url) =>
  (String(url).match(/(?:v=|youtu\.be\/|embed\/)([\w-]{6,})/) || [])[1] || "";
const videoList = (post) => {
  const seen = new Set();
  const out = [];
  const add = (url, title, duration) => {
    url = String(url || "").trim();
    const key = ytId(url) || url;
    if (!url || seen.has(key)) return;
    seen.add(key);
    out.push({ url, id: ytId(url), title: String(title || "").trim(), duration: String(duration || "").trim() });
  };
  (post.videos || []).forEach((v) => add(v && v.url, v && v.title, v && v.duration));
  add(post.videoLink);
  return out;
};

function renderResources(post) {
  const vids = videoList(post);
  if (!vids.length && !post.practiceLink) return "";
  const cards = vids
    .map((v, i) => {
      const href = v.id ? `https://www.youtube.com/watch?v=${v.id}` : v.url;
      const thumb = v.id ? `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg` : "";
      const label = v.title || (vids.length > 1 ? `Video ${i + 1}` : "Watch video");
      return `
        <a class="resource-card video-resource" href="${escHtml(href)}" target="_blank" rel="noopener">
          <div class="video-thumb-area">
            ${thumb ? `<img src="${escHtml(thumb)}" alt="${escHtml(label)}" loading="lazy" />` : ""}
            <div class="video-play-overlay">
              <svg viewBox="0 0 50 50" fill="none" aria-hidden="true"><circle cx="25" cy="25" r="25" fill="rgba(0,0,0,0.5)"></circle><polygon points="20,15 20,35 38,25" fill="white"></polygon></svg>
            </div>
            ${vids.length > 1 ? `<span class="video-order">${i + 1} / ${vids.length}</span>` : ""}
            ${v.duration ? `<span class="video-duration">${escHtml(v.duration)}</span>` : ""}
          </div>
          <div class="resource-card-footer"><span class="resource-type-label">${escHtml(label)}</span></div>
        </a>`;
    })
    .join("");
  const practice = post.practiceLink
    ? `
        <a class="resource-card practice-resource" href="${escHtml(post.practiceLink)}" target="_blank" rel="noopener">
          <div class="practice-card-body">
            <div class="practice-site-row"><span class="practice-site-name">Interactive Activity</span></div>
            <div class="practice-desc">Practise what you learned.</div>
          </div>
          <div class="resource-card-footer"><span class="resource-type-label">Open Lab</span></div>
        </a>`
    : "";
  return `
      <div class="resource-links-section">
        <div class="resource-links-heading">Learning Resources</div>
        <div class="resource-links-grid${vids.length > 1 ? " has-playlist" : ""}">${cards}${practice}
        </div>
      </div>
`;
}

/* KEEP READING: every post links to its neighbours (same subject first), by the words people
   search for. Before this each post had ONE link pointing at it (the blog index), and Google
   left eight of them "Discovered – currently not indexed": a page nothing links to looks
   unimportant. Plain links in the static HTML, so a crawler follows them. */
function renderRelated(related) {
  if (!related || !related.length) return "";
  return `
      <nav class="post-related" aria-label="Keep reading">
        <h2 class="post-related__title">Keep reading</h2>
        <ul class="post-related__list">
${related.map((r) => `          <li><a href="/blogs/${escHtml(r.subjectKey)}/${escHtml(r.slug)}/">${escHtml(r.label)}</a></li>`).join("\n")}
        </ul>
      </nav>`;
}

function renderPostPage({ subject, post, slug, related = [] }) {
  const subjLbl = subject.labels[post.subject] || subject.name;
  const clsLbl = getClassLabel(post.classLevel);
  const clsCls = getClassStyle(post.classLevel);
  const url = `${SITE}/blogs/${subject.key}/${slug}/`;
  const seo = SEO_OVERRIDES[`${subject.key}/${slug}`] || {};
  const desc = seo.desc || metaDescription(post);
  const headTitle = seo.title ? `${seo.title} | Prep Portal` : `${post.title} — ${subjLbl} | Prep Portal`;
  const socialTitle = seo.title || post.title;
  const image = post.featuredImage || `${SITE}/og-image.png`;
  const publishedIso = post.publishedAt ? new Date(ms(post.publishedAt)).toISOString() : null;
  const dateLabel = publishedIso
    ? new Date(publishedIso).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })
    : "";
  const rt = calcReadTime(post.content);
  const bodyHtml = markdownToHtml(post.content || "");
  const readerUrl = `/blogs/?s=${encodeURIComponent(subject.key)}#${post.id}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: desc,
    image: [image],
    datePublished: publishedIso || undefined,
    author: { "@type": "Organization", name: "Prep Portal" },
    publisher: {
      "@type": "Organization",
      name: "Prep Portal",
      logo: { "@type": "ImageObject", url: `${SITE}/logo/logo-light.svg` },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
  };

  const videoLd = videoList(post)
    .filter((v) => v.id)
    .map((v, i) =>
      `    <script type="application/ld+json">${JSON.stringify({
        "@context": "https://schema.org",
        "@type": "VideoObject",
        name: v.title || `${post.title} (video ${i + 1})`,
        description: desc,
        thumbnailUrl: [`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`],
        uploadDate: publishedIso || undefined,
        embedUrl: `https://www.youtube.com/embed/${v.id}`,
        contentUrl: `https://www.youtube.com/watch?v=${v.id}`,
      })}</script>\n`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escHtml(headTitle)}</title>
    <meta name="description" content="${escHtml(desc)}" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="${url}" />

    <link rel="icon" type="image/svg+xml" href="/logo/logo-light.svg" />

    <meta property="og:type" content="article" />
    <meta property="og:title" content="${escHtml(socialTitle)}" />
    <meta property="og:description" content="${escHtml(desc)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${escHtml(image)}" />
    <meta property="og:site_name" content="Prep Portal" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escHtml(socialTitle)}" />
    <meta name="twitter:description" content="${escHtml(desc)}" />
    <meta name="twitter:image" content="${escHtml(image)}" />

    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
${videoLd}
    <link rel="stylesheet" href="/blogs/css/render.css" />
    <link rel="stylesheet" href="/blogs/css/blog.css" />
    <link rel="stylesheet" href="/utils/components/nav.css" />
    <link rel="stylesheet" href="/utils/theme/theme.css" />

    <script type="importmap">
      {
        "imports": {
          "firebase/app": "https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js",
          "firebase/auth": "https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js",
          "firebase/firestore": "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js"
        }
      }
    </script>
  </head>

  <body>
    <nav class="site-nav" data-nav="main"></nav>

    <div class="single-post-content">
      <h1 class="post-title">${escHtml(post.title)}</h1>
      <div class="post-badges">
        <span class="sci-badge sci-${escHtml(post.subject || "default")}">${escHtml(subjLbl)}</span>
        ${clsLbl ? `<span class="cls-badge ${clsCls}">${escHtml(clsLbl)}</span>` : ""}
      </div>
      <div class="post-meta">
        ${dateLabel ? `<span>${escHtml(dateLabel)}</span>` : ""}
        <span>${rt} min read</span>
      </div>

      ${post.featuredImage ? `<img class="post-featured-img" src="${escHtml(post.featuredImage)}" alt="${escHtml(post.title)}" loading="lazy" />` : ""}

${renderResources(post)}
      <div class="single-post-body">${bodyHtml}</div>
${renderRelated(related)}

      <div class="post-end">
        <a class="pp-btn" href="${readerUrl}">Open the interactive reader</a>
        <a class="pp-btn pp-btn--ghost" href="/blogs/?s=${encodeURIComponent(subject.key)}">&larr; More ${escHtml(subject.name)} lessons</a>
      </div>
    </div>

    <script src="/utils/components/nav-builder.js" type="module"></script>
    <script src="/blogs/js/article-page.js" type="module"></script>
  </body>
</html>
`;
}

(async () => {
  const admin = require("firebase-admin");
  let credential;
  if (process.env.FIREBASE_SERVICE_ACCOUNT) credential = admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT));
  else credential = admin.credential.cert(require("../serviceAccountKey.json"));
  if (!admin.apps.length) admin.initializeApp({ credential });
  const db = admin.firestore();

  const sitemapUrls = [];
  let totalPosts = 0;

  // first every post (so each page can link to the others), then the pages
  const pages = [];
  const feeds = [];
  for (const subject of SUBJECTS) {
    const snap = await db.collection(subject.collectionName).get();
    const usedSlugs = new Set();
    const feedRecords = [];

    // Stable ordering so re-runs are deterministic and slug collisions resolve
    // the same way every time (oldest post keeps the plain slug).
    const docs = snap.docs
      .map((d) => ({ id: d.id, ref: d.ref, data: d.data() }))
      .filter((d) => !d.data.status || d.data.status === "published")
      .sort((a, b) => ms(a.data.publishedAt) - ms(b.data.publishedAt));

    for (const { id, ref, data } of docs) {
      const post = { id, ...data };
      let slug = post.slug;
      if (!slug) {
        let base = slugify(post.title);
        slug = base;
        let n = 2;
        while (usedSlugs.has(slug)) slug = `${base}-${n++}`;
        await ref.update({ slug });
      }
      usedSlugs.add(slug);

      pages.push({ subject, post, slug });

      const lastmod = post.publishedAt ? new Date(ms(post.publishedAt)).toISOString().slice(0, 10) : null;
      sitemapUrls.push({ loc: `${SITE}/blogs/${subject.key}/${slug}/`, lastmod });

      feedRecords.push({
        id: post.id,
        slug,
        title: post.title,
        excerpt: post.excerpt || null,
        content: post.content || "",
        subject: post.subject || null,
        classLevel: post.classLevel || null,
        featuredImage: post.featuredImage || null,
        videoLink: post.videoLink || null,
        practiceLink: post.practiceLink || null,
        publishedAt: ms(post.publishedAt),
        modelUsed: post.modelUsed || null,
      });
    }

    feedRecords.sort((a, b) => b.publishedAt - a.publishedAt);
    feeds.push({ subject, feedRecords });
  }

  const labelOf = (pg) => (SEO_OVERRIDES[`${pg.subject.key}/${pg.slug}`] || {}).title || pg.post.title;
  for (const pg of pages) {
    const same = pages.filter((o) => o !== pg && o.subject.key === pg.subject.key);
    const other = pages.filter((o) => o !== pg && o.subject.key !== pg.subject.key);
    // neighbours in publishing order, wrapping round, so every post is linked from several others
    const i = same.findIndex((o) => ms(o.post.publishedAt) > ms(pg.post.publishedAt));
    const ring = i < 0 ? same : [...same.slice(i), ...same.slice(0, i)];
    const pick = [...ring, ...other].slice(0, 6)
      .map((o) => ({ subjectKey: o.subject.key, slug: o.slug, label: labelOf(o) }));
    writeFile(path.join(ROOT, "blogs", pg.subject.key, pg.slug, "index.html"), renderPostPage({ ...pg, related: pick }));
  }

  for (const { subject, feedRecords } of feeds) {
    writeFile(
      path.join(DATA_OUT_DIR, `${subject.key}.js`),
      `// AUTO-GENERATED by server/scripts/export-blog-posts.js — do not edit by hand.\nexport const POSTS = ${JSON.stringify(feedRecords)};\n`
    );
    totalPosts += feedRecords.length;
    console.log(`${subject.key}: exported ${feedRecords.length} post page(s)`);
  }

  const sitemapXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    sitemapUrls
      .map(
        (u) =>
          `  <url>\n    <loc>${u.loc}</loc>\n` +
          (u.lastmod ? `    <lastmod>${u.lastmod}</lastmod>\n` : "") +
          `    <changefreq>monthly</changefreq>\n  </url>`
      )
      .join("\n") +
    `\n</urlset>\n`;
  writeFile(SITEMAP_OUT, sitemapXml);

  console.log(`Exported ${totalPosts} post page(s) across ${SUBJECTS.length} subject(s) → blogs/<subject>/<slug>/`);
  console.log(`Wrote sitemap-blogs.xml with ${sitemapUrls.length} URL(s).`);
  process.exit(0);
})().catch((e) => {
  console.error("export-blog-posts failed (keeping existing files):", e.message);
  process.exit(0); // never fail the build
});
