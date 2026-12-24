/* ============================================================================
   FREE TRIES — a gated page anyone can try before they sign in
   ----------------------------------------------------------------------------
   A PREMIUM page in the SEO registry (it carries #pp-about data-access="premium",
   written by scripts/seo.mjs) is opened to a visitor without a seat a few times before the guard asks them
   to sign in or pick a plan. Google is a signed-out visitor too, so it reads the
   real page, and a person who clicks through from a search lands on the tool, the
   same thing Google saw, instead of a sign-in wall.

   One try is one visit to one page: a reload in the same tab is the same try.
   After the last try, the guard shows the page's about panel with the way in.

     <html data-pp-sample="5">     five tries here instead of three
     <html data-pp-sample="open">  always open, nothing counted (a hub page)
     <html data-pp-no-sample>      no tries: the old wall

   Both guards import this one module (login-guard + premium-guard on the same
   page), so a visit is counted once. The verdict is UX only: anything that
   costs money (AI, printing) is also refused by the server.
   ========================================================================== */

const DEFAULT_TRIES = 3;
const root = document.documentElement;
const KEY = "pp-tries:" + location.pathname.replace(/index\.html$/, "");

let verdict = null;

/** Does this page give free tries at all? */
export function sampleOffered() {
  const about = document.getElementById("pp-about");
  return !!about && about.dataset.access === "premium" && !root.hasAttribute("data-pp-no-sample");
}

/**
 * Take (or re-use) this visit's try.
 * → { open, offered, used, total, always }
 */
export function takeTry() {
  if (verdict) return verdict;
  if (!sampleOffered()) return (verdict = { open: false, offered: false });
  const attr = root.getAttribute("data-pp-sample");
  if (attr === "open") return (verdict = { open: true, offered: true, always: true });
  const total = Math.max(1, Number(attr) || DEFAULT_TRIES);
  let used = 0;
  let thisTab = false;
  try { used = Number(localStorage.getItem(KEY)) || 0; } catch (_) {}
  try { thisTab = sessionStorage.getItem(KEY) === "1"; } catch (_) {}
  if (thisTab) return (verdict = { open: true, offered: true, used: Math.max(used, 1), total });
  if (used >= total) return (verdict = { open: false, offered: true, used, total });
  used += 1;
  try {
    localStorage.setItem(KEY, String(used));
    sessionStorage.setItem(KEY, "1");
  } catch (_) {}
  return (verdict = { open: true, offered: true, used, total });
}

/* ── the page is told, and the visitor sees where they stand ──────────────*/

const loginHref = () => "/?login=1&next=" + encodeURIComponent(location.pathname + location.search);

const CLOSE =
  '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';

function injectStyle() {
  if (document.getElementById("pp-try-style")) return;
  const s = document.createElement("style");
  s.id = "pp-try-style";
  s.textContent = `
.pp-try{position:fixed;left:50%;bottom:calc(12px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);
  z-index:2147483000;display:flex;align-items:center;gap:.7rem;max-width:calc(100vw - 24px);
  padding:.45rem .55rem .45rem .9rem;background:var(--paper,#fffdf8);color:var(--ink,#2b2722);
  border:1.5px solid var(--line,#d9d0c1);border-radius:0;box-shadow:0 6px 18px rgba(60,45,20,.16);
  font:600 13px/1.35 "JetBrains Mono",ui-monospace,monospace}
.pp-try b{font-weight:800}
.pp-try a{color:inherit;font-weight:800;text-decoration:underline;text-underline-offset:2px;white-space:nowrap}
.pp-try__x{all:unset;cursor:pointer;display:grid;place-items:center;width:26px;height:26px;border-radius:50%;opacity:.65}
.pp-try__x:hover,.pp-try__x:focus-visible{opacity:1;outline:2px solid currentColor;outline-offset:1px}
@media (max-width:560px){.pp-try{font-size:12px;gap:.5rem}}
@media print{.pp-try{display:none}}
html[data-theme="dark"] .pp-try{background:#1f1c18;color:#e8e1d6;border-color:#4a443b}`;
  document.head.appendChild(s);
}

function showBar(v, signedIn) {
  if (v.always || document.querySelector(".pp-try")) return;
  injectStyle();
  const bar = document.createElement("div");
  bar.className = "pp-try";
  bar.setAttribute("role", "status");
  const left = v.total - v.used;
  const say =
    left > 0
      ? `Free try <b>${v.used} of ${v.total}</b>`
      : `This is your <b>last free try</b>`;
  const links = [];
  if (!signedIn) links.push(`<a href="${loginHref()}" rel="nofollow">Sign in</a>`);
  links.push(`<a href="/subscribe.html#plans">See the plans</a>`);
  bar.innerHTML =
    `<span>${say}</span>${links.join("")}` +
    `<button type="button" class="pp-try__x" aria-label="Hide">${CLOSE}</button>`;
  bar.querySelector(".pp-try__x").addEventListener("click", () => bar.remove());
  (document.body || root).appendChild(bar);
}

/**
 * Let the visitor in on a free try: the page learns it through
 * html[data-pp-sample-on] and the "pp-sample" event (a page with its own
 * shorter demo, <html data-pp-demo>, also gets data-pp-demo-on + "pp-demo"),
 * and the visitor sees how many tries are left.
 */
export function enterSample(v, signedIn) {
  root.setAttribute("data-pp-sample-on", "");
  if (root.hasAttribute("data-pp-demo") && !root.hasAttribute("data-pp-demo-on")) {
    root.setAttribute("data-pp-demo-on", "");
    window.dispatchEvent(new CustomEvent("pp-demo"));
  }
  window.dispatchEvent(new CustomEvent("pp-sample", { detail: v }));
  const show = () => showBar(v, signedIn);
  if (document.body) show();
  else document.addEventListener("DOMContentLoaded", show, { once: true });
}

/** The tries are used up: say so at the top of the about panel. */
export function triesUsedNote(about, v, signedIn) {
  if (!v.offered || v.open || about.querySelector("[data-pp-tries-note]")) return;
  const p = document.createElement("p");
  p.className = "pp-about-note";
  p.setAttribute("data-pp-tries-note", "");
  p.style.fontWeight = "700";
  p.textContent = `You have used your ${v.total} free tries of this page. ${
    signedIn ? "A plan opens it for good." : "Sign in, or pick a plan, to keep going."
  }`;
  const title = about.querySelector(".pp-about-title");
  if (title) title.after(p);
  else about.prepend(p);
  if (signedIn) about.querySelectorAll("[data-pp-login]").forEach((a) => a.remove());
}
