/* ============================================================================
   UNLOCK — the paywall INSIDE a page, not in front of it
   ----------------------------------------------------------------------------
   An open page (no premium-guard, no login-guard) lets anyone use its core,
   signed in or not, and Google reads the real page. What a plan pays for is
   a feature inside it: chess against the hard computer, the cube's Practice
   and Camera modes, a workbook's later chapters, PrepBot after the free
   questions. This module answers "may this person use that?" through the
   same registry every other gate uses (/utils/features.js), and when the
   answer is no it shows the reason on one receipt (pp-cover.js), with the way
   in: sign in, or see the plans.

     import { accessFor, unlockOr, showUnlock } from "/utils/auth/unlock.js";

     // at the moment of use:
     if (!(await unlockOr("games-3d", "chess", {
       title: "The hard computer is Premium",
       text: "Easy and Medium are free. Hard thinks further ahead …",
     }))) return;

     // to draw a lock badge ahead of time:
     const { allowed } = await accessFor("games-3d", "chess");

   SELF-CONTAINED like the guards: Firebase from full gstatic URLs, so a page
   without an import map still works. The verdict is UX only: anything that
   costs money (AI, printing, refills) is also refused by the server.
   ========================================================================== */

import { resolveUserAccess } from "/utils/features.js";
import { makeCover } from "/utils/components/pp-cover.js";
import { UI } from "/utils/components/ui-icons.js";

const CONFIG = {
  apiKey: "AIzaSyA2N3uI_XfSIVsto2Ku1g_qSezmD3qFmbk",
  authDomain: "www.prepportal.com.ng",   // sign-in runs through our own domain (vercel.json proxies /__/ to Firebase): some networks block firebaseapp.com
  projectId: "prep-portal-2026",
  storageBucket: "prep-portal-2026.firebasestorage.app",
  messagingSenderId: "837672918701",
  appId: "1:837672918701:web:c0e40bcae21c3ec4e23024",
};

let fb = null;          // the started Firebase pieces
let current;            // undefined until Firebase has answered, then user|null
const userListeners = new Set();

function start() {
  if (fb) return fb;
  fb = (async () => {
    const [appMod, authMod, fsMod] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js"),
    ]);
    const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(CONFIG);
    const auth = authMod.getAuth(app);
    const db = fsMod.getFirestore(app);
    authMod.onAuthStateChanged(auth, (user) => {
      current = user || null;
      profiles.clear();
      verdicts.clear();
      userListeners.forEach((fn) => { try { fn(current); } catch { /* one listener's trouble */ } });
    });
    return { auth, db, fsMod };
  })().catch(() => {
    current = null;
    return null;
  });
  return fb;
}

/** Call back with the user (or null) once known, and on every change. */
export function onUser(fn) {
  userListeners.add(fn);
  if (current !== undefined) fn(current);
  start();
  return () => userListeners.delete(fn);
}

/** The signed-in user once Firebase has answered, or null. */
export function currentUser() {
  start();
  if (current !== undefined) return Promise.resolve(current);
  return new Promise((resolve) => {
    const off = onUser((u) => { off(); resolve(u); });
  });
}

const profiles = new Map();   // uid → Promise<profile|null>
const verdicts = new Map();   // "feature/part" → Promise<verdict>

async function profileOf(user) {
  if (!profiles.has(user.uid)) {
    profiles.set(user.uid, (async () => {
      const f = await start();
      if (!f) return null;
      try {
        const snap = await f.fsMod.getDoc(f.fsMod.doc(f.db, "users", user.uid));
        return snap.exists() ? snap.data() : {};
      } catch { return null; }
    })());
  }
  return profiles.get(user.uid);
}

/**
 * May the current visitor use this feature (or part)?
 * → { user, allowed, reason }  reason: "login" when nobody is signed in, else
 *   the registry's ("premium", "free", "premium-required", "off" …).
 */
export function accessFor(featureId, partId) {
  const key = `${featureId}/${partId || ""}`;
  if (!verdicts.has(key)) {
    verdicts.set(key, (async () => {
      const user = await currentUser();
      if (!user) return { user: null, allowed: false, reason: "login" };
      const profile = await profileOf(user);
      try {
        const v = await resolveUserAccess({ featureId, partId, profile, email: user.email });
        return { user, allowed: !!v.allowed, reason: v.reason };
      } catch {
        /* the registry could not be asked: the premium flag decides */
        const ok = !!(profile && profile.isPremium);
        return { user, allowed: ok, reason: ok ? "premium" : "premium-required" };
      }
    })());
  }
  return verdicts.get(key);
}

const loginHref = () => `/?login=1&next=${encodeURIComponent(location.pathname + location.search)}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/**
 * The receipt that says what is locked and how to get in.
 * @param title   what is locked, said plainly
 * @param text    why it is worth it / what is still free
 * @param points  optional list of what Premium adds here
 * @param need    "premium" (default) | "login" (a free account is enough) | "off"
 * @param signedIn whether someone is signed in (decides the Sign in button)
 */
export function showUnlock({ title, text = "", points = [], need = "premium", signedIn = false }) {
  document.querySelector(".pp-cover.pp-unlock")?.remove();
  const tag = need === "login" ? "Free account" : need === "off" ? "Not open yet" : "Premium";
  const { root, paper, close } = makeCover({ label: title, scrim: true, tag, colour: need === "login" ? 2 : 4 });
  root.classList.add("pp-unlock");
  const go = [];
  if (need === "premium") go.push(`<a class="pp-btn" href="/subscribe.html#plans">See the plans</a>`);
  if (need !== "off" && !signedIn) go.push(`<a class="pp-btn" href="${loginHref()}">Sign in</a>`);
  go.push(`<button type="button" class="pp-btn" data-unlock-close>Not now</button>`);
  paper.innerHTML =
    `<span class="pp-cover__icon" aria-hidden="true">${UI.lock(58)}</span>` +
    `<h2 class="pp-cover__title" style="text-align:center">${esc(title)}</h2>` +
    (text ? `<p class="pp-cover__text" style="text-align:center">${esc(text)}</p>` : "") +
    (points.length ? `<ul class="pp-cover__list">${points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : "") +
    `<div class="pp-cover__go">${go.join("")}</div>`;
  const done = () => { close(); document.removeEventListener("keydown", onKey); };
  const onKey = (e) => { if (e.key === "Escape") done(); };
  document.addEventListener("keydown", onKey);
  paper.querySelector("[data-unlock-close]").addEventListener("click", done);
  root.addEventListener("click", (e) => { if (e.target === root) done(); });
  paper.querySelector(".pp-btn")?.focus();
  return done;
}

/**
 * At the moment of use: resolves true when the visitor may go ahead; otherwise
 * shows the unlock receipt (sign in, or see the plans) and resolves false.
 */
export async function unlockOr(featureId, partId, copy = {}) {
  const v = await accessFor(featureId, partId);
  if (v.allowed) return true;
  const need = v.reason === "login" || v.reason === "premium-required" ? "premium" : "off";
  showUnlock({
    title: copy.title || "This is part of Premium",
    text: need === "off" ? "It is switched off for now. Please check back soon." : copy.text,
    points: need === "off" ? [] : copy.points || [],
    need,
    signedIn: !!v.user,
  });
  return false;
}

/** A small lock badge for a control whose feature is locked (an <svg> string). */
export const lockIcon = (size = 14) => UI.lock(size);
