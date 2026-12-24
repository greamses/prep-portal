/**
 * Login page guard — drop-in, self-contained.
 *
 * Add to any page that should only be usable by a signed-in user (no plan
 * requirement):
 *   <script type="module" src="/utils/auth/login-guard.js"></script>
 *
 * Logged-out visitors are sent to the login gate (with ?next= so they return
 * here after signing in). This is client-side defense-in-depth: the server
 * login middleware also gates the page, but it fails OPEN on any error, so this
 * guarantees a learner can't actually use the activity without logging in.
 *
 * SELF-CONTAINED on purpose: it loads Firebase from full gstatic URLs (not bare
 * specifiers), so it does NOT depend on the host page having an import map, and
 * reuses the already-initialised app when one exists.
 *
 * Failure policy: a transient auth glitch fails OPEN after a few seconds (the
 * veil lifts) so a real, signed-in learner is never trapped.
 */
import {
  initializeApp, getApps, getApp,
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js";
import { takeTry, enterSample, triesUsedNote } from "/utils/auth/sample.js";

const firebaseConfig = {
  apiKey: "AIzaSyA2N3uI_XfSIVsto2Ku1g_qSezmD3qFmbk",
  authDomain: "prep-portal-2026.firebaseapp.com",
  projectId: "prep-portal-2026",
  storageBucket: "prep-portal-2026.firebasestorage.app",
  messagingSenderId: "837672918701",
  appId: "1:837672918701:web:c0e40bcae21c3ec4e23024",
  measurementId: "G-N9D8N7D2H2",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

// Cover the page until login is confirmed so the activity can't be used by a
// logged-out visitor before the redirect fires.
const veil = (() => {
  const dark =
    document.documentElement.getAttribute("data-theme") === "dark" ||
    (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  const el = document.createElement("div");
  el.id = "pp-login-veil";
  el.style.cssText =
    "position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;" +
    "justify-content:center;font:600 14px/1.5 system-ui,-apple-system,sans-serif;" +
    (dark ? "background:#1a1815;color:#cfc8bd;" : "background:#fffdf8;color:#6b655c;");
  el.textContent = "Checking your access…";
  (document.body || document.documentElement).appendChild(el);
  return el;
})();
const reveal = () => veil.remove();
// Safety net: never trap a signed-in learner if auth stalls (flaky network).
const veilTimeout = setTimeout(reveal, 6000);

/* A free demo, for a page that offers one (<html data-pp-demo>): opened with
   ?demo=1, a visitor without a seat is let in, and the page is told so
   (html[data-pp-demo-on]) — it is the page's job to keep the demo short. The
   about panel a signed-out visitor sees carries the way in. */
const demoOffered = document.documentElement.hasAttribute("data-pp-demo");
const demoAsked = demoOffered && new URLSearchParams(location.search).has("demo");
function enterDemo() {
  if (!demoAsked) return false;
  document.documentElement.setAttribute("data-pp-demo-on", "");
  window.dispatchEvent(new CustomEvent("pp-demo"));
  reveal();
  return true;
}
function addDemoLink(about) {
  if (!demoOffered || about.querySelector("[data-pp-demo-link]")) return;
  const p = document.createElement("p");
  p.className = "pp-about-note";
  const a = document.createElement("a");
  a.href = location.pathname + "?demo=1";
  a.setAttribute("data-pp-demo-link", "");
  a.textContent = "Try the free demo: no sign-in needed";
  a.style.fontWeight = "700";
  p.appendChild(a);
  about.appendChild(p);
}


// A page in the SEO registry carries a description of itself (#pp-about,
// written by scripts/seo.mjs). A signed-out visitor is shown THAT, with a
// sign-in button, rather than being bounced to the home page: a search crawler
// is a signed-out visitor too, and a page that only ever redirects can never
// be listed. Pages without the block keep the plain redirect.
function showAbout() {
  const about = document.getElementById("pp-about");
  if (!about) return false;
  triesUsedNote(about, takeTry(), false);
  const next = encodeURIComponent(location.pathname + location.search);
  about.querySelectorAll("[data-pp-login]").forEach((a) => {
    a.href = "/?login=1&next=" + next;
  });
  veil.textContent = "";
  veil.style.display = "block";
  veil.style.overflow = "auto";
  veil.style.font = "";
  about.hidden = false;
  addDemoLink(about);
  veil.appendChild(about);
  return true;
}

/* A page that gives free tries (utils/auth/sample.js): a signed-out visitor is
   let in while one is left. On a premium page the premium guard decides the
   same way, from the same count. */
function trySample() {
  const v = takeTry();
  if (!v.open) return false;
  enterSample(v, false);
  const about = document.getElementById("pp-about");
  if (about) about.hidden = false;
  reveal();
  return true;
}

function toLogin() {
  if (showAbout()) return;
  const next = encodeURIComponent(location.pathname + location.search);
  location.replace("/?login=1&next=" + next);
}

onAuthStateChanged(auth, (user) => {
  clearTimeout(veilTimeout);
  if (!user) return enterDemo() || trySample() || toLogin();
  reveal(); // signed in → allow
});
