/**
 * Tutor popup: the home page's "Book a tutor" card, in the middle of the screen.
 *
 * Tutoring is what Prep Portal is for, so this is the one card that asks for the
 * whole screen: a dimmed page behind it, a torn-paper .pp-receipt in front, our
 * own two film children (media/characters, rendered to small WebPs) standing at
 * a whiteboard, and one taped sticky-note link to the tutor tab of the subscribe
 * page. Words and prices come from subscribe.js TUTOR_PACKAGES: change them there
 * first. No emoji; every mark is ours.
 *
 * Shown a few seconds after the home page loads, at most once a day per browser
 * (signed in or not). Closes on the close key, "Not now", Esc, or a click on the
 * dimmed page.
 */
(function () {
  const DELAY_MS = 4000;
  const KEY = "pp-tutor-popup";
  const DAY = 24 * 60 * 60 * 1000;
  let shown = false;

  function seenToday() {
    try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < DAY; } catch { return false; }
  }
  function markSeen() {
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* shown again next visit */ }
  }

  function ensureComponents() {
    if (document.querySelector('link[href$="/utils/components/components.css"]')) return;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "/utils/components/components.css";
    document.head.appendChild(l);
  }

  function injectStyles() {
    if (document.getElementById("pp-tutorpop-styles")) return;
    const s = document.createElement("style");
    s.id = "pp-tutorpop-styles";
    s.textContent = `
      #pp-tutorpop { position: fixed; inset: 0; z-index: 100001; display: grid; place-items: center;
        padding: 18px; background: rgba(28, 26, 22, .5); opacity: 0;
        transition: opacity .25s ease; }
      #pp-tutorpop.show { opacity: 1; }
      /* the sign-up card (join-popup.js) waits in its corner until this one is answered */
      body:has(#pp-tutorpop) #pp-join { visibility: hidden; }
      #pp-tutorpop .pp-receipt:focus { outline: none; }
      #pp-tutorpop .pp-receipt { width: min(700px, 100%); transform: translateY(16px) scale(.97);
        transition: transform .38s cubic-bezier(.16,1,.3,1); }
      #pp-tutorpop.show .pp-receipt { transform: none; }
      .pp-tutorpop__paper { display: grid; grid-template-columns: 270px 1fr; gap: 0; padding: 0;
        max-height: calc(100vh - 60px); overflow: auto; }
      .pp-tutorpop__art { position: relative; min-height: 340px; overflow: hidden;
        background: color-mix(in srgb, var(--accent-secondary, #6fb7e8) 22%, var(--surface-primary, #fffdf8)); }
      .pp-tutorpop__board { position: absolute; left: 50%; top: 34px; width: 210px; transform: translateX(-50%); }
      .pp-tutorpop__kid { position: absolute; bottom: 0; height: 232px; width: auto; }
      .pp-tutorpop__kid--a { left: 14px; }
      .pp-tutorpop__kid--b { right: 16px; height: 222px; }
      .pp-tutorpop__body { padding: 2.4rem 2.2rem 2rem 2rem; font-family: var(--font-mono, ui-monospace, monospace);
        color: var(--ink, #2a2723); }
      .pp-tutorpop__title { font: 900 clamp(1.8rem, 4vw, 2.5rem)/1.02 var(--font-display, system-ui), sans-serif;
        margin: 0 0 .75rem; color: var(--ink, #2a2723); }
      .pp-tutorpop__text { font-size: .9rem; line-height: 1.6; color: var(--text-secondary, #6b655c); margin: 0 0 1rem; }
      .pp-tutorpop__facts { display: flex; flex-wrap: wrap; gap: .5rem; margin: 0 0 1.5rem; padding: 0; list-style: none; }
      .pp-tutorpop__facts .pp-pill { cursor: default; }
      .pp-tutorpop__facts .pp-pill:hover { transform: none; }
      .pp-tutorpop__actions { display: flex; flex-wrap: wrap; align-items: center; gap: 1.1rem; }
      .pp-tutorpop__cta { font-size: 1.15rem; padding: .75rem 1.5rem .8rem; text-decoration: none; --pp-note-tilt: -2.5deg; }
      .pp-tutorpop__cta:hover, .pp-tutorpop__cta:focus-visible { --pp-note-tilt: 0deg; }
      .pp-tutorpop__later { font-size: .85rem; }
      .pp-tutorpop__close { position: absolute; top: 20px; right: 16px; z-index: 4; width: 36px; height: 36px;
        display: grid; place-items: center; padding: 0; }
      .pp-tutorpop__close svg { width: 16px; height: 16px; }
      .pp-tutorpop__tag { position: absolute; top: -14px; left: 22px; z-index: 4; font-size: .85rem; --pp-note-tilt: -5deg; }
      @media (max-width: 620px) {
        .pp-tutorpop__paper { grid-template-columns: 1fr; }
        .pp-tutorpop__art { min-height: 210px; }
        .pp-tutorpop__board { top: 22px; width: 160px; }
        .pp-tutorpop__kid { height: 170px; }
        .pp-tutorpop__kid--b { height: 162px; }
        .pp-tutorpop__body { padding: 1.4rem 1.4rem 1.5rem; }
      }
      @media (prefers-reduced-motion: reduce) {
        #pp-tutorpop, #pp-tutorpop .pp-receipt { transition: none; }
      }`;
    document.head.appendChild(s);
  }

  // A whiteboard with a worked line on it: the session the two children are in.
  const BOARD_SVG =
    '<svg class="pp-tutorpop__board" viewBox="0 0 210 132" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<rect x="3" y="3" width="204" height="118" fill="#fff" stroke="#8a8378" stroke-width="5"/>' +
      '<rect x="60" y="121" width="90" height="7" fill="#8a8378"/>' +
      '<text x="24" y="48" font-family="Shantell Sans, Segoe Print, cursive" font-size="24" font-weight="600" fill="#2f6fb0">3x + 2 = 11</text>' +
      '<text x="24" y="86" font-family="Shantell Sans, Segoe Print, cursive" font-size="24" font-weight="600" fill="#2f6fb0">3x = 9</text>' +
      '<text x="122" y="86" font-family="Shantell Sans, Segoe Print, cursive" font-size="24" font-weight="700" fill="#d9534f">x = 3</text>' +
      '<path d="M117 96c14 4 46 4 66-2" stroke="#d9534f" stroke-width="3" fill="none" stroke-linecap="round"/>' +
    '</svg>';
  const CLOSE_SVG =
    '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="10.6" y="2.5" width="2.8" height="19" rx="1.4" fill="currentColor" transform="rotate(45 12 12)"/><rect x="10.6" y="2.5" width="2.8" height="19" rx="1.4" fill="currentColor" transform="rotate(-45 12 12)"/></svg>';

  function build() {
    if (shown || seenToday() || document.getElementById("pp-tutorpop")) return;
    shown = true;
    markSeen();
    ensureComponents();
    injectStyles();

    const before = document.activeElement;
    const root = document.createElement("div");
    root.id = "pp-tutorpop";
    root.innerHTML =
      '<div class="pp-receipt" role="dialog" aria-modal="true" aria-labelledby="pp-tutorpop-title" tabindex="-1">' +
        // tag + close sit OUTSIDE the masked paper (the mask clips descendants)
        '<span class="pp-sticky pp-sticky--c4 pp-sticky--tape pp-tutorpop__tag">One to one</span>' +
        '<button type="button" class="pp-tutorpop__close" aria-label="Close" data-tip="Close">' + CLOSE_SVG + '</button>' +
        '<div class="pp-receipt__paper pp-tutorpop__paper">' +
          '<div class="pp-tutorpop__art" aria-hidden="true">' +
            BOARD_SVG +
            '<img class="pp-tutorpop__kid pp-tutorpop__kid--a" src="/media/characters/webp/girl-overalls.webp" alt="" width="102" height="440" decoding="async">' +
            '<img class="pp-tutorpop__kid pp-tutorpop__kid--b" src="/media/characters/webp/boy-curly.webp" alt="" width="104" height="440" decoding="async">' +
          '</div>' +
          '<div class="pp-tutorpop__body">' +
            '<h2 class="pp-tutorpop__title" id="pp-tutorpop-title">Book a tutor</h2>' +
            '<p class="pp-tutorpop__text">A qualified tutor works with your child one to one, at their pace, ' +
              'and we match you with one within 24 hours.</p>' +
            '<ul class="pp-tutorpop__facts">' +
              '<li class="pp-pill" style="--tile: var(--accent-secondary)">Maths, English, Science</li>' +
              '<li class="pp-pill" style="--tile: var(--accent-success)">Notes after every class</li>' +
              '<li class="pp-pill" style="--tile: var(--accent-warning)">From &#8358;8,000 an hour</li>' +
            '</ul>' +
            '<div class="pp-tutorpop__actions">' +
              '<a class="pp-sticky pp-sticky--tape pp-note-btn pp-sticky--c0 pp-tutorpop__cta" href="/subscribe.html#tutor">Book a tutor</a>' +
              '<button type="button" class="pp-tutorpop__later">Not now</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);
    requestAnimationFrame(() => root.classList.add("show"));
    root.querySelector('[role="dialog"]').focus({ preventScroll: true });

    function close() {
      document.removeEventListener("keydown", onKey);
      root.classList.remove("show");
      setTimeout(() => root.remove(), 260);
      if (before && before.focus) try { before.focus({ preventScroll: true }); } catch { /* gone */ }
    }
    function onKey(e) {
      if (e.key === "Escape") return close();
      if (e.key !== "Tab") return;
      // keep Tab inside the card while it is open
      const keys = [...root.querySelectorAll("a[href], button")];
      const i = keys.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); keys[keys.length - 1].focus(); }
      else if (!e.shiftKey && i === keys.length - 1) { e.preventDefault(); keys[0].focus(); }
    }
    root.querySelector(".pp-tutorpop__close").onclick = close;
    root.querySelector(".pp-tutorpop__later").onclick = close;
    root.addEventListener("click", (e) => { if (e.target === root) close(); });
    document.addEventListener("keydown", onKey);
  }

  const start = () => setTimeout(build, DELAY_MS);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
