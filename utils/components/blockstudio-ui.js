/* ============================================================================
   BLOCK STUDIOS — the chrome the two studios share
   ----------------------------------------------------------------------------
   Both studios (Game Studio, /code/studio, and Sentence Studio,
   /writing/blocks) are the same shape: a rail of categories, a canvas of
   blocks, a writing/code panel and a preview. This file lays that shape out,
   once for both:

     STUDIO BAR    one bar under the nav: the studio's name on the left, the
                   modes in the middle, the actions (full screen) on the right.
                   The studio's old header strip, which held only the name, is
                   folded into it.

     THE DOCK      on a wide screen (>= 1024px) the code and the preview sit
                   BESIDE the blocks, stacked in a dock on the right, so a
                   block placed is code written and a page run in the same
                   look. The dock's width and the line between its two sheets
                   can be dragged (double-click puts them back), and either
                   sheet folds down to its bar. Below 1024px the old tabs come
                   back: a drawer over part of the canvas on a tablet, the
                   whole canvas on a phone.

     FULL SCREEN   an icon in the bar (or F) hands the whole window to the
                   studio; Esc brings the nav back. Real Fullscreen API where
                   allowed, a fixed full-window dress where it is not (the
                   workbook opens these studios in a frame).

     PANELS        the writing/code panel and the preview are receipts, the
                   way every other sheet of paper on this site is.

   Blockly measures itself against its container, so every change of size ends
   with Blockly.svgResize on the visible workspace — without it the blocks
   keep the old size and the drag maths goes wrong.
   ========================================================================== */

(function (global) {
  "use strict";

  const doc = global.document;
  if (!doc) return;

  const FULL = "pp-studio-full";
  const DOCK = "pp-studio-dock";
  const WIDE = global.matchMedia ? global.matchMedia("(min-width: 1024px)") : null;
  const STORE = "pp-studio-dock-v1";

  /* our own icons, filled, the site's one icon language */
  const svg = (d, size) => `<svg viewBox="0 0 24 24" width="${size || 18}" height="${size || 18}" aria-hidden="true" focusable="false">${d}</svg>`;
  const ICON = {
    open: svg('<path d="M3 3h7v3H6v4H3zM21 21h-7v-3h4v-4h3zM14 3h7v7h-3V6h-4zM3 14h3v4h4v3H3z" fill="currentColor"/>'),
    shut: svg('<path d="M7 3h3v7H3V7h4zM17 21h-3v-7h7v3h-4zM14 3h3v4h4v3h-7zM3 14h7v7H7v-4H3z" fill="currentColor"/>'),
    blocks: svg('<path d="M3 4h7v3h1.5a1.5 1.5 0 0 1 0 3H10v3H3zM12 14h3v-1.5a1.5 1.5 0 0 1 3 0V14h3v7h-9z" fill="currentColor"/>'),
    code: svg('<path d="M8.6 5.4 10.7 7.5 6.2 12l4.5 4.5-2.1 2.1L2 12zM15.4 5.4 22 12l-6.6 6.6-2.1-2.1 4.5-4.5-4.5-4.5z" fill="currentColor"/>'),
    writing: svg('<path d="M4 4h16v3H4zM4 9.5h16v3H4zM4 15h10v3H4z" fill="currentColor"/>'),
    preview: svg('<path d="M2 4h20v16H2zm3 5v8h14V9z" fill="currentColor"/><path d="M5 5.5h2v2H5zM8.5 5.5h2v2h-2z" fill="var(--surface-primary, #fff)"/>'),
    run: svg('<path d="M12 4a8 8 0 1 1-7.6 5.5l2.9.9A5 5 0 1 0 12 7v3L7 5.5 12 1z" fill="currentColor"/>', 16),
    fold: svg('<path d="M5 9.5 7.1 7.4 12 12.3l4.9-4.9L19 9.5l-7 7z" fill="currentColor"/>', 16),
  };

  /* ── Blockly's size ─────────────────────────────────────────────────────── */

  /** Blockly only knows it has changed size if it is told. */
  function remeasure() {
    const B = global.Blockly;
    if (!B || !B.svgResize) return;
    const all = (B.Workspace && B.Workspace.getAll && B.Workspace.getAll()) || [];
    all.forEach((ws) => {
      const div = ws.getInjectionDiv && ws.getInjectionDiv();
      if (!div || !div.offsetParent) return;      // the hidden modes can wait
      try { B.svgResize(ws); } catch (e) { /* a workspace mid-teardown */ }
    });
  }
  const remeasureSoon = () => { remeasure(); setTimeout(remeasure, 260); };

  /* ── full screen ────────────────────────────────────────────────────────── */

  const isFull = () => doc.documentElement.classList.contains(FULL);

  function setFull(on) {
    doc.documentElement.classList.toggle(FULL, on);
    const btn = doc.getElementById("pp-studio-fs");
    if (btn) {
      const words = on ? "Leave full screen (Esc)" : "Full screen (F)";
      btn.innerHTML = on ? ICON.shut : ICON.open;
      btn.setAttribute("data-tip", words);
      btn.setAttribute("aria-label", words);
      btn.setAttribute("aria-pressed", String(on));
    }
    layoutDock();
    remeasureSoon();
  }

  async function toggle() {
    const want = !isFull();
    const el = doc.documentElement;
    try {
      if (want && el.requestFullscreen) await el.requestFullscreen();
      else if (!want && doc.fullscreenElement && doc.exitFullscreen) await doc.exitFullscreen();
    } catch (e) {
      /* refused (an iframe with no allowfullscreen): the CSS dress alone
         still fills the window, which is the point of it */
    }
    setFull(want);
  }

  /* ── the studio bar ─────────────────────────────────────────────────────── */

  function buildBar() {
    const bar = doc.querySelector(".editor-header");
    if (!bar || bar.dataset.ppBar) return;
    bar.dataset.ppBar = "1";

    /* the name, moved in from the old header strip */
    const label = doc.getElementById("header-label");
    const title = doc.createElement("span");
    title.className = "pp-studio-title";
    title.textContent = (label && label.textContent.trim()) || doc.title.split(":")[0];
    bar.insertBefore(title, bar.firstChild);

    const actions = doc.createElement("div");
    actions.className = "pp-studio-actions";
    bar.appendChild(actions);

    const fs = doc.createElement("button");
    fs.id = "pp-studio-fs";
    fs.type = "button";
    fs.className = "pp-studio-fs";
    fs.innerHTML = ICON.open;
    fs.setAttribute("data-tip", "Full screen (F)");
    fs.setAttribute("aria-label", "Full screen (F)");
    fs.addEventListener("click", toggle);
    actions.appendChild(fs);
  }

  /** The bottom tabs: our icons instead of the old text glyphs, and only the
   *  icon (the words go to the tooltip, as on every button here). */
  function dressTabs() {
    const faces = { "tab-blocks": ICON.blocks, "tab-code": null, "tab-preview": ICON.preview };
    Object.keys(faces).forEach((id) => {
      const btn = doc.getElementById(id);
      if (!btn || btn.dataset.ppFace) return;
      const words = btn.textContent.replace(/[^\w\s]/g, "").trim();
      const icon = faces[id] || (/writ/i.test(words) ? ICON.writing : ICON.code);
      btn.dataset.ppFace = "1";
      btn.innerHTML = icon + `<span class="sr-only">${words}</span>`;
      btn.setAttribute("data-tip", words);
      btn.setAttribute("aria-label", words);
    });
  }

  /** The panels' two bars get their own controls: run again, and fold. */
  function dressPanelBars() {
    const pbar = doc.querySelector("#preview-panel .browser-bar");
    if (pbar && !pbar.querySelector(".pp-dock-fold")) {
      const name = doc.createElement("span");
      name.className = "pp-dock-name";
      name.textContent = "Preview";
      pbar.insertBefore(name, pbar.firstChild);
      const run = doc.createElement("button");
      run.type = "button";
      run.className = "pp-dock-btn pp-dock-run pp-plain";
      run.innerHTML = ICON.run;
      run.setAttribute("data-tip", "Run it again");
      run.setAttribute("aria-label", "Run it again");
      run.addEventListener("click", () => refresh(true));
      pbar.appendChild(run);
      pbar.appendChild(foldButton("preview"));
    }
    const cbar = doc.querySelector("#code-panel .code-toolbar");
    if (cbar && !cbar.querySelector(".pp-dock-fold")) cbar.appendChild(foldButton("code"));
  }

  function foldButton(which) {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "pp-dock-btn pp-dock-fold pp-plain";
    b.dataset.fold = which;
    b.innerHTML = ICON.fold;
    b.addEventListener("click", () => fold(which));
    return b;
  }

  /** The two overlay panels are sheets of paper, like every other one here. */
  function asReceipts() {
    doc.querySelectorAll(".overlay-panel").forEach((panel) => {
      if (panel.classList.contains("pp-receipt")) return;
      panel.classList.add("pp-receipt");
      const paper = doc.createElement("div");
      paper.className = "pp-receipt__paper";
      while (panel.firstChild) paper.appendChild(panel.firstChild);
      panel.appendChild(paper);
    });
  }

  /* ── the dock ───────────────────────────────────────────────────────────── */

  const area = () => doc.querySelector(".workspace-area");
  const FOLDED = 52;                 // a sheet folded to its bar, teeth and all
  const state = Object.assign({ w: 0, split: 0.55, folded: "" }, readStore());

  function readStore() {
    try { return JSON.parse(global.localStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }
  function writeStore() {
    try { global.localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }

  const isDock = () => doc.documentElement.classList.contains(DOCK);

  function defaultWidth(total) { return Math.round(Math.min(640, Math.max(360, total * 0.38))); }
  function clampWidth(w, total) { return Math.round(Math.min(total * 0.6, Math.max(320, w))); }

  /** Puts the dock's numbers on the workspace area as CSS variables. */
  function layoutDock() {
    const a = area();
    if (!a || !isDock()) return;
    const total = a.clientWidth;
    const w = clampWidth(state.w || defaultWidth(total), total);
    const h = a.clientHeight - 24;                       // the dock's 12px margins
    let top;
    if (state.folded === "preview") top = FOLDED;
    else if (state.folded === "code") top = h - FOLDED;
    else top = Math.round(Math.min(h - 140, Math.max(140, h * state.split)));
    a.style.setProperty("--pp-dock-w", w + "px");
    a.style.setProperty("--pp-dock-split", top + "px");
    a.dataset.folded = state.folded || "";
    doc.querySelectorAll(".pp-dock-fold").forEach((b) => {
      const shut = state.folded === b.dataset.fold;
      const words = (shut ? "Open " : "Fold ") + (b.dataset.fold === "preview" ? "the preview" : "the code");
      b.setAttribute("aria-label", words);
      b.setAttribute("data-tip", words);
      b.setAttribute("aria-expanded", String(!shut));
    });
  }

  function fold(which) {
    state.folded = state.folded === which ? "" : which;
    writeStore();
    layoutDock();
  }

  /** A grip you can drag: calls move(dx, dy) from where the drag began. */
  function grip(el, onStart, onMove, onReset) {
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add("is-dragging");
      doc.documentElement.classList.add("pp-dock-dragging");
      const x0 = e.clientX, y0 = e.clientY;
      onStart();
      const move = (ev) => { onMove(ev.clientX - x0, ev.clientY - y0); };
      const up = () => {
        el.classList.remove("is-dragging");
        doc.documentElement.classList.remove("pp-dock-dragging");
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        writeStore();
        remeasure();
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    });
    el.addEventListener("dblclick", () => { onReset(); writeStore(); layoutDock(); remeasure(); });
  }

  function buildDock() {
    const a = area();
    if (!a || a.querySelector(".pp-dock-bed")) return;
    const bed = doc.createElement("div");
    bed.className = "pp-dock-bed";
    bed.setAttribute("aria-hidden", "true");
    a.appendChild(bed);

    const side = doc.createElement("div");
    side.className = "pp-dock-grip pp-dock-grip--side";
    side.setAttribute("role", "separator");
    side.setAttribute("aria-orientation", "vertical");
    side.setAttribute("data-tip", "Drag to make the blocks wider or narrower");
    a.appendChild(side);

    const mid = doc.createElement("div");
    mid.className = "pp-dock-grip pp-dock-grip--mid";
    mid.setAttribute("role", "separator");
    mid.setAttribute("aria-orientation", "horizontal");
    mid.setAttribute("data-tip", "Drag to share the space between preview and code");
    a.appendChild(mid);

    let w0 = 0, s0 = 0;
    grip(side,
      () => { w0 = parseFloat(getComputedStyle(a).getPropertyValue("--pp-dock-w")) || defaultWidth(a.clientWidth); },
      (dx) => { state.w = clampWidth(w0 - dx, a.clientWidth); layoutDock(); remeasure(); },
      () => { state.w = 0; });
    grip(mid,
      () => { s0 = parseFloat(getComputedStyle(a).getPropertyValue("--pp-dock-split")) || 0; state.folded = ""; },
      (dx, dy) => { state.split = Math.min(0.85, Math.max(0.15, (s0 + dy) / (a.clientHeight - 24))); layoutDock(); },
      () => { state.split = 0.55; state.folded = ""; });
  }

  /* Both sheets are live while docked: every change to the blocks rewrites the
     code and reruns the preview. The studios only refresh the TAB that is
     open, so the dock does it for them. */
  let pending = 0;
  function refresh(now) {
    clearTimeout(pending);
    const go = () => {
      try { if (typeof global.updateCode === "function") global.updateCode(); } catch (e) { /* not ready */ }
      try { if (typeof global.updatePreview === "function") global.updatePreview(); } catch (e) { /* not ready */ }
    };
    if (now === true) go(); else pending = setTimeout(go, 350);
  }

  function watchWorkspaces() {
    const B = global.Blockly;
    const all = (B && B.Workspace && B.Workspace.getAll && B.Workspace.getAll()) || [];
    let found = 0;
    all.forEach((ws) => {
      if (ws.isFlyout || ws.__ppDockWatch) return;
      ws.__ppDockWatch = true;
      found++;
      ws.addChangeListener((e) => { if (isDock() && !(e && e.isUiEvent)) refresh(); });
    });
    return found;
  }

  function setDock(on) {
    const was = isDock();
    doc.documentElement.classList.toggle(DOCK, on);
    if (on) {
      layoutDock();
      refresh(true);
    } else if (was && typeof global.switchTab === "function") {
      global.switchTab("blocks");                 // back to the tabs, on the blocks
    }
    remeasureSoon();
  }

  /* ── start ──────────────────────────────────────────────────────────────── */

  function start() {
    buildBar();
    dressTabs();
    asReceipts();
    dressPanelBars();
    buildDock();

    /* the studios build their workspaces on DOMContentLoaded too; wait for them */
    let tries = 0;
    const wait = setInterval(() => { if (watchWorkspaces() || ++tries > 40) clearInterval(wait); }, 100);

    /* a mode change shows another workspace's code: rewrite it */
    doc.querySelectorAll(".lang-toggler").forEach((t) =>
      t.addEventListener("click", () => { if (isDock()) setTimeout(() => refresh(true), 0); }));

    if (WIDE) {
      setDock(WIDE.matches);
      const onWide = (e) => setDock(e.matches);
      if (WIDE.addEventListener) WIDE.addEventListener("change", onWide);
      else if (WIDE.addListener) WIDE.addListener(onWide);
    }

    /* F for full screen, Esc to come back — but never while typing */
    doc.addEventListener("keydown", (e) => {
      const t = e.target;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if (typing) return;
      if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "f" || e.key === "F")) { e.preventDefault(); toggle(); }
      if (e.key === "Escape" && isFull()) { e.preventDefault(); toggle(); }
    });
    /* leaving full screen by the browser's own means (Esc in Chrome) */
    doc.addEventListener("fullscreenchange", () => {
      if (!doc.fullscreenElement && isFull()) setFull(false);
    });
    global.addEventListener("resize", () => { layoutDock(); remeasure(); }, { passive: true });
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start);
  else start();

  global.BlockStudioUI = { toggle, remeasure, isFull, isDock, refresh };
})(typeof window !== "undefined" ? window : globalThis);
