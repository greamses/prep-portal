/* ============================================================================
   BLOCK STUDIOS — the blocks, in the site's colours
   ----------------------------------------------------------------------------
   The two studios (Sentence Studio, Game Studio) name a colour on every block
   they define — the Material palette they were written with: #1565C0 blue,
   #C62828 red, #2E7D32 green and so on. Blockly paints a block from that
   colour, so no stylesheet can reach it: by the time the SVG exists the fill
   is already decided.

   So this file is loaded BETWEEN Blockly and the block definitions, and wraps
   the one method every definition goes through. Each Material colour is
   translated to the pastel this site uses for the same idea (the badge
   palette in theme.css), and anything it does not recognise is simply washed
   out toward paper. Blocks then read as our sticky notes do: a soft colour
   with ink written on it — and blockstudio.css turns the block text to ink to
   match.

   One place, one map. A studio that adds a block in a new colour gets a
   sensible wash without anyone editing this file.
   ========================================================================== */

(function (global) {
  "use strict";

  /* Material (what the studios were written in) → ours (theme.css badges) */
  const MAP = {
    "#1565c0": "#bfe3ff", // blue    — structure, the page itself
    "#1976d2": "#bfe3ff",
    "#2196f3": "#cfe9ff",
    "#00897b": "#b8ece2", // teal    — text and content
    "#00bfa5": "#b8ece2",
    "#009688": "#b8ece2",
    "#2e7d32": "#c8f0c0", // green   — lists, loops, things that hold things
    "#388e3c": "#c8f0c0",
    "#43a047": "#d3f3cd",
    "#c62828": "#f6c9c4", // red     — links, events, the loud ones
    "#e53935": "#f6c9c4",
    "#d32f2f": "#f6c9c4",
    "#ad1457": "#f7cfe3", // pink    — figures of speech, flourishes
    "#c2185b": "#f7cfe3",
    "#7b1fa2": "#e8c8ff", // purple  — media, images
    "#6a1b9a": "#e8c8ff",
    "#8e24aa": "#efdcff",
    "#ffb800": "#fff3a8", // yellow  — the studio's own accent
    "#f9a825": "#fff3a8",
    "#fb8c00": "#ffd7a3", // orange  — attributes, style
    "#ff6000": "#ffd7a3",
    "#ef6c00": "#ffd7a3",
    "#455a64": "#dfe4e6", // slate   — plumbing
    "#607d8b": "#dfe4e6",
  };

  const hex = (n) => `#${Math.round(n).toString(16).padStart(2, "0")}`;

  /** A colour washed toward paper: still its own hue, soft enough for ink. */
  function wash(colour) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(colour).trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    const mix = (c) => c + (0xff - c) * 0.62;
    return hex(mix((n >> 16) & 255)) + hex(mix((n >> 8) & 255)).slice(1) + hex(mix(n & 255)).slice(1);
  }

  /** hsv → hex, for the blocks that name a hue instead of a colour. */
  function fromHsv(h, s, v) {
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
      : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return hex((r + m) * 255) + hex((g + m) * 255).slice(1) + hex((b + m) * 255).slice(1);
  }

  /** The hue of a hex colour, 0–360 (0 when it is grey). */
  function hueOf(colour) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(colour).trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    const r = ((n >> 16) & 255) / 255; const g = ((n >> 8) & 255) / 255; const b = (n & 255) / 255;
    const hi = Math.max(r, g, b); const lo = Math.min(r, g, b); const d = hi - lo;
    if (!d) return 0;
    const h = hi === r ? ((g - b) / d) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  }

  /** The pastel this site would use for that colour. */
  function ours(colour) {
    const key = String(colour ?? "").trim().toLowerCase();
    if (MAP[key]) return MAP[key];
    /* Blockly also takes a HUE ("250"), which is how a few blocks in the Game
       Studio are coloured; those came out loud while every hex block was
       soft, so they are washed the same way. */
    if (/^\d{1,3}$/.test(key)) return fromHsv(Number(key) % 360, 0.3, 0.98);
    if (!/^#[0-9a-f]{6}$/i.test(key)) return null;
    return wash(key);
  }

  /* The rail of categories is not a block: its glyphs are drawn in white, so
     its squares keep a mid-tone — one of the site's accents, by hue. */
  const ACCENTS = [
    [0, "#f07a7a"], [28, "#f0a868"], [48, "#f4c95d"], [95, "#7cc47c"],
    [165, "#5ec9bd"], [200, "#6fb7e8"], [265, "#b8a8e8"], [320, "#f0a8c9"],
  ];

  /** One of the site's accent colours, nearest in hue to what was asked for. */
  function accent(colour) {
    const h = hueOf(colour);
    if (h === null) return null;
    let best = ACCENTS[0];
    let gap = 999;
    for (const a of ACCENTS) {
      const d = Math.min(Math.abs(a[0] - h), 360 - Math.abs(a[0] - h));
      if (d < gap) { gap = d; best = a; }
    }
    return best[1];
  }


  /* ── the workspace itself ──────────────────────────────────────────────
     Blockly paints its own canvas, flyout and scrollbars from a theme
     object handed to inject(), not from CSS, and the two studios had the
     charcoal colours written into theirs. This builds one from whatever the
     page's theme says right now, so a studio follows the site into dark mode
     without either studio knowing the colours. */
  function token(name, fallback) {
    if (typeof getComputedStyle === "undefined") return fallback;
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  function theme() {
    const B = global.Blockly;
    if (!B || !B.Theme) return null;
    return B.Theme.defineTheme("prepportal" + Math.random().toString(36).slice(2, 6), {
      base: B.Themes && B.Themes.Zelos,
      componentStyles: {
        workspaceBackgroundColour: token("--app-bg", "#f0ece3"),
        flyoutBackgroundColour: token("--surface-secondary", "#f4f0e8"),
        flyoutForegroundColour: token("--text-secondary", "#6b655c"),
        flyoutOpacity: 1,
        scrollbarColour: token("--text-tertiary", "#9a948a"),
        scrollbarOpacity: 0.4,
        insertionMarkerColour: token("--ink", "#2a2723"),
        insertionMarkerOpacity: 0.3,
        markerColour: token("--accent-primary", "#f4c95d"),
        cursorColour: token("--accent-primary", "#f4c95d"),
      },
      fontStyle: { family: token("--font-mono", "monospace"), weight: "600", size: 11 },
    });
  }

  /** The options every studio workspace is injected with. */
  function options(extra) {
    /* media: Blockly fetches its zoom, bin and cursor pictures from here. Left
       to itself it looks beside the page (./media/), which this site does not
       have, so the controls drew as broken images. Same pin as the scripts. */
    return Object.assign({
      renderer: "zelos",
      theme: theme(),
      media: "https://cdn.jsdelivr.net/npm/blockly@11.2.1/media/",
    }, extra || {});
  }

  /* The word under each square on the rail. The studios keep their Blockly
     category names blank (the hidden toolbox would otherwise print them), so
     the rail names a category from its key: "ph:scene" is "Scene". */
  const RAIL_WORDS = { dom: "DOM", fx: "Effects", generic: "Basics", attrs: "Attributes" };
  function railName(key) {
    const k = String(key || "").split(":").pop();
    if (!k) return "";
    return RAIL_WORDS[k] || k.charAt(0).toUpperCase() + k.slice(1);
  }

  function dress(Blockly) {
    const proto = Blockly && Blockly.Block && Blockly.Block.prototype;
    if (!proto || proto.__ppDressed) return false;
    const original = proto.setColour;
    proto.setColour = function (colour) {
      return original.call(this, ours(colour) || colour);
    };
    proto.__ppDressed = true;
    return true;
  }

  /* Blockly is a plain script tag above this one, so it is already here; the
     retry is only for a page that loads it late. */
  if (!dress(global.Blockly)) {
    let tries = 0;
    const t = setInterval(() => {
      if (dress(global.Blockly) || ++tries > 40) clearInterval(t);
    }, 50);
  }

  /* ── Blockly's questions, asked ON the page ──────────────────────────────
     "Delete all 3 blocks?" (the workspace menu's Delete N Blocks) went to the
     browser's own confirm(). A browser that blocks or dismisses dialogs — an
     embedded view, a tester's automated browser, a tap outside on some phones —
     answers "no" without anyone seeing it, so the menu seemed to do nothing.
     Blockly lets a page supply its own dialogs; these are a small card over the
     studio, answered with a click, Enter or Escape. */
  const ASK_CSS = `
.bs-ask { position: fixed; inset: 0; z-index: 10000; display: grid; place-items: center; background: rgba(40, 32, 20, .28); }
.bs-ask__card { min-width: min(320px, 90vw); max-width: 90vw; padding: 18px 20px 16px; background: var(--surface-primary, #fffdf8); color: var(--ink, #2b2620); box-shadow: 0 10px 30px rgba(0,0,0,.18); font: 600 0.98rem/1.45 var(--font-mono, monospace); }
.bs-ask__msg { margin: 0 0 14px; }
.bs-ask__row { display: flex; gap: 10px; justify-content: flex-end; }`;
  function ask(message, withCancel) {
    return new Promise((resolve) => {
      if (!document.getElementById("bs-ask-css")) {
        const st = document.createElement("style");
        st.id = "bs-ask-css"; st.textContent = ASK_CSS;
        document.head.appendChild(st);
      }
      const back = document.createElement("div");
      back.className = "bs-ask";
      back.innerHTML = `<div class="bs-ask__card" role="alertdialog" aria-modal="true">
          <p class="bs-ask__msg"></p>
          <div class="bs-ask__row">
            ${withCancel ? '<button type="button" class="pp-sticky--c3" data-no>Cancel</button>' : ""}
            <button type="button" class="pp-sticky--c0" data-yes>${withCancel ? "Yes" : "OK"}</button>
          </div></div>`;
      back.querySelector(".bs-ask__msg").textContent = String(message || "");
      const done = (yes) => { document.removeEventListener("keydown", onKey, true); back.remove(); resolve(yes); };
      const onKey = (e) => {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done(false); }
        else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); done(true); }
      };
      back.addEventListener("click", (e) => {
        if (e.target.closest("[data-yes]")) done(true);
        else if (e.target.closest("[data-no]") || e.target === back) done(false);
      });
      document.addEventListener("keydown", onKey, true);
      document.body.appendChild(back);
      back.querySelector("[data-yes]").focus();
    });
  }
  function dialogs(B) {
    if (!B || !B.dialog || B.dialog.__ppAsk) return !!(B && B.dialog);
    B.dialog.setConfirm((message, callback) => { ask(message, true).then(callback); });
    B.dialog.setAlert((message, callback) => { ask(message, false).then(() => callback && callback()); });
    B.dialog.__ppAsk = true;
    return true;
  }
  if (!dialogs(global.Blockly)) {
    let tries = 0;
    const t = setInterval(() => { if (dialogs(global.Blockly) || ++tries > 40) clearInterval(t); }, 50);
  }

  /* ── "Clean up Blocks" clear of the rail ─────────────────────────────────
     The canvas runs under the category rail (the flyout is shifted past it), and
     Blockly's own clean-up stacks every block at the canvas's left edge — i.e.
     behind the rail, half hidden. This does the same stacking (top to bottom, in
     reading order) but at the first column the learner can actually see, and as
     ONE step for Undo. */
  function railEdge(ws) {
    const svg = ws.getParentSvg && ws.getParentSvg();
    const area = svg && svg.closest(".workspace-area");
    const rail = area && [...area.querySelectorAll(".sidebar-container")].find((r) => !r.classList.contains("hidden") && r.offsetWidth);
    return rail ? rail.getBoundingClientRect().right + 16 : null;
  }
  function cleanUpClear(B, ws) {
    const blocks = ws.getTopBlocks(true).filter((b) => b.isMovable());
    if (!blocks.length) return;
    const edge = railEdge(ws);
    const b0 = blocks[0], xy0 = b0.getRelativeToSurfaceXY();
    const originX = b0.getSvgRoot().getBoundingClientRect().left - xy0.x * ws.scale;   // screen x of workspace x = 0
    const x0 = edge == null ? 0 : Math.max(0, (edge - originX) / ws.scale);
    const gap = (ws.getRenderer && ws.getRenderer().getConstants().MIN_BLOCK_HEIGHT) || 24;
    B.Events.setGroup(true);
    ws.setResizesEnabled(false);
    try {
      let y = 0;
      for (const b of blocks) {
        const xy = b.getRelativeToSurfaceXY();
        b.moveBy(x0 - xy.x, y - xy.y, ["cleanup"]);
        b.snapToGrid && b.snapToGrid();
        y = b.getRelativeToSurfaceXY().y + b.getHeightWidth().height + gap;
      }
    } finally {
      ws.setResizesEnabled(true);
      B.Events.setGroup(false);
    }
  }
  function cleanUp(B) {
    const reg = B && B.ContextMenuRegistry && B.ContextMenuRegistry.registry;
    const item = reg && reg.getItem("cleanWorkspace");
    if (!item) return false;
    if (item.__pp) return true;
    item.callback = (scope) => cleanUpClear(B, scope.workspace);
    item.__pp = true;
    return true;
  }
  if (!cleanUp(global.Blockly)) {
    let tries = 0;
    const t = setInterval(() => { if (cleanUp(global.Blockly) || ++tries > 40) clearInterval(t); }, 50);
  }

  global.BlockStudioTheme = { ours, wash, accent, hueOf, theme, options, railName, MAP, ask };
})(typeof window !== "undefined" ? window : globalThis);
