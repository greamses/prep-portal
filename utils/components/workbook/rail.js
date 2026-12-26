/* ============================================================================
   PRINTABLE WORKBOOK — the bench, wired up
   ----------------------------------------------------------------------------
   The rail is read into one options object, the options build the paper, and
   the paper is scaled down to fit the column. There is no Generate button:
   every control rebuilds the workbook as it is moved, because the whole point
   of a preview that is page-accurate is that you can see what "one more
   question" costs before you print it.

   Everything in here is true of every workbook: the list of exercises with a
   count beside each, the paper size, the name-and-date line, the answer key,
   the seed code, the print button, and fitting the sheet to its column. What
   differs between one workbook and the next is a handful of extra controls —
   which base, how much help — and those are passed in as `extra`, read and
   written by the page that owns them. The page never touches the rest.

     mountBuilder({
       subject   for engine.js — see the note at the top of that file
       store     localStorage key for this workbook's settings
       glyphs    { groupId: svg } for the headings in the exercise list
       groups    the registry's groups, in the order they should be listed
       title     what the title box says before anyone types in it
       starter   { exerciseId: count } a brand-new visitor's first workbook
       extra     { ids, read(), write(saved), onInput(e) } — the page's own
                 controls: which element ids to listen to, how to read them
                 into the options, how to put a saved workbook back into them
     print     { workbook, label } — printing this workbook needs a
                 subscription (print-pass.js). Without it the workbook prints
                 free for anyone.
     interactive  { protractor } — the paper can be done on screen and
                 marked (interactive.js); `protractor` is the instrument's SVG
     free      { chapters, feature, part } — the page is open to everyone, and
                 only its first `chapters` chapters are free: the rest carry a
                 padlock for anyone the registry (feature/part) does not let in,
                 and pressing one shows the unlock receipt (utils/auth/unlock.js).
                 Without it every chapter is open to whoever reaches the page.
     })
   ========================================================================== */

import { mountLetterhead, loadHead } from "./letterhead.js";
import { renderWorkbook, PAPERS, whenMath, mathify } from "./engine.js";
import { seedCode, seedFrom } from "./seed.js";
import { ICON, faceOf } from "./icons.js";
import { printPass, guardPrinting, workbookKey } from "./print-pass.js";
import { mountInteractive } from "./interactive.js";
import { mountAssign } from "./assign.js";
import { enhanceSelects } from "/utils/components/pp-select.js";
import { UI } from "/utils/components/ui-icons.js";
import { mountDownload } from "/utils/components/doc-export.js";
import { mountTooltips } from "/utils/components/tooltip.js";
import { openMyWorkbooks, workbookId } from "./myworkbooks.js";
import { accessFor, unlockOr, lockIcon } from "/utils/auth/unlock.js";

const $ = (id) => document.getElementById(id);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export function mountBuilder(cfg) {
  const { subject, store, glyphs = {}, groups, title, starter = {}, extra = {} } = cfg;
  const exercises = subject.exercises;
  /* Chapters from this index on are locked (see `free` above). Infinity until
     the registry has answered: a subscriber never sees a padlock flash, and
     nobody's saved picks are touched while the answer is on its way. */
  let lockedFrom = Infinity;
  const free = cfg.free || null;
  /* A workbook whose printing needs a subscription gets the check; any other
     prints free, so its pages are always cleared for the printer. */
  let pass = null;
  let live = null;
  if (!cfg.print) document.documentElement.classList.add("wb-print-ok");

  /* ── the list of exercises, grouped, straight off the registry ──────────*/

  /* A workbook that has grown chapters shows one chapter at a time, behind a
     row of tabs: the first group of a chapter carries `chapter`, and the rest
     follow it. What is ticked in the other chapters stays ticked — the paper
     is everything ticked, in every tab — and each tab says how many. */
  const TAB_KEY = `${store}:tab`;
  let tabAt = 0;
  try { tabAt = Number(localStorage.getItem(TAB_KEY)) || 0; } catch (_) {}

  function chaptersOf() {
    const out = [];
    groups.forEach((g) => {
      if (g.chapter || !out.length) out.push({ name: g.chapter || "", groups: [] });
      out[out.length - 1].groups.push(g);
    });
    return out;
  }

  function showTab(i) {
    const host = $("wb-picks");
    const panels = host.querySelectorAll(".wb-picks__flow");
    tabAt = clamp(i, 0, panels.length - 1);
    panels.forEach((p, j) => { p.hidden = j !== tabAt; });
    host.querySelectorAll(".wb-tabs .builder-tab").forEach((t, j) => {
      t.classList.toggle("is-active", j === tabAt);
      t.setAttribute("aria-selected", String(j === tabAt));
    });
    try { localStorage.setItem(TAB_KEY, String(tabAt)); } catch (_) {}
    sayPicked();
  }

  /* The line under the tabs: which chapter this is, and what the paper already
     holds from the others. A first visit starts with some ticked, and icons
     with little numbers did not say so. */
  function sayPicked() {
    const line = $("wb-picks").querySelector(".wb-picked__words");
    if (!line) return;
    const chapters = chaptersOf(), name = (ch) => ch.name.split(" · ").pop();
    const counts = [...$("wb-picks").querySelectorAll(".wb-picks__flow")].map((p) => p.querySelectorAll('[data-role="on"]:checked').length);
    const others = chapters.filter((ch, j) => j !== tabAt && counts[j]).map(name);
    line.innerHTML = "<b></b> <span></span>";
    line.firstChild.textContent = name(chapters[tabAt]);
    line.lastChild.textContent = `${counts[tabAt] || "None"} ticked here.` + (others.length ? ` Also on the paper: ${others.join(", ")}.` : "");
    line.parentElement.querySelector("button").hidden = !counts.some(Boolean);
  }

  function countTabs() {
    const host = $("wb-picks");
    const tabs = host.querySelectorAll(".wb-tabs .builder-tab");
    host.querySelectorAll(".wb-picks__flow").forEach((p, j) => {
      const n = p.querySelectorAll('[data-role="on"]:checked').length;
      const badge = tabs[j] && tabs[j].querySelector(".wb-tab__n");
      if (badge) { badge.textContent = n; badge.hidden = !n; }
    });
    sayPicked();
  }

  function fillPicks(chosen) {
    const host = $("wb-picks");
    host.innerHTML = "";
    const chapters = chaptersOf();
    const tabbed = chapters.length > 1;
    if (tabbed) {
      const bar = document.createElement("div");
      bar.className = "builder-tabs builder-tabs--compact wb-tabs";
      bar.setAttribute("role", "tablist");
      chapters.forEach((ch, j) => {
        /* THE TAB IS AN ICON, and its name is the tooltip — the same rule the
           tool rail follows. A chapter wears the glyph of its first section,
           which is the group that carries `chapter`, so a new chapter brings
           its own tab picture with it and there is nothing extra to configure.
           The number is how many of its exercises are ticked, and that is not
           a name, so it stays. */
        const [num, topic] = ch.name.includes(" · ") ? ch.name.split(" · ") : ["", ch.name];
        const tab = document.createElement("button");
        tab.type = "button";
        tab.className = "pp-pill builder-tab wb-tab";
        tab.setAttribute("role", "tab");
        tab.dataset.tip = ch.name;
        tab.innerHTML =
          `<span class="wb-tab__ico" aria-hidden="true">${glyphs[ch.groups[0]?.id] || ICON.page}</span>` +
          `<b class="wb-tab__n" hidden></b>`;
        /* the same words as the tooltip, so a screen reader hears them once */
        tab.setAttribute("aria-label", ch.name || `${num} ${topic}`.trim());
        tab.addEventListener("click", () => showTab(j));
        bar.appendChild(tab);
      });
      host.appendChild(bar);
      const said = document.createElement("div");
      said.className = "wb-picked";
      said.innerHTML = `<p class="wb-picked__words" aria-live="polite"></p><button type="button" class="pp-sticky pp-sticky--c1 pp-note-btn">Untick all</button>`;
      said.querySelector("button").addEventListener("click", () => {
        const on = [...host.querySelectorAll('[data-role="on"]:checked')];
        on.forEach((box) => { box.checked = false; });
        on.forEach((box) => box.dispatchEvent(new Event("change", { bubbles: true })));
      });
      host.appendChild(said);
    }
    chapters.forEach((ch, j) => {
      const flow = document.createElement("div");
      flow.className = "wb-picks__flow";
      /* No role on the panels: the tab bar is the ONE tablist on the page and
         its buttons are the only things with a tab role. */
      host.appendChild(flow);
      ch.groups.forEach((g) => fillGroup(flow, g, chosen));
      flow.querySelectorAll(".wb-pick").forEach((row) => { row.dataset.chapter = String(j); });
    });
    if (tabbed) { showTab(tabAt); countTabs(); }
    applyLocks();
  }

  /* A locked chapter can be looked through (what is in it is the reason to
     subscribe) but not ticked: its rows are greyed, its tab wears a padlock,
     and pressing a row shows what Premium opens. */
  function applyLocks() {
    const host = $("wb-picks");
    if (!host) return;
    host.querySelectorAll(".wb-pick").forEach((row) => {
      const lock = Number(row.dataset.chapter) >= lockedFrom;
      row.classList.toggle("is-locked", lock);
      if (lock) row.querySelector('[data-role="on"]').checked = false;
    });
    host.querySelectorAll(".wb-tabs .builder-tab").forEach((tab, j) => {
      const lock = j >= lockedFrom;
      const badge = tab.querySelector(".pp-lock-badge");
      if (lock && !badge) {
        const b = document.createElement("span");
        b.className = "pp-lock-badge";
        b.innerHTML = lockIcon(14);
        tab.appendChild(b);
        tab.dataset.tip = `${tab.getAttribute("aria-label")} (Premium)`;
      } else if (!lock && badge) badge.remove();
    });
  }

  function lockedCopy() {
    const n = free.chapters;
    const all = chaptersOf().length;
    return {
      title: `Chapters ${n + 1} to ${all} are Premium`,
      text: `${n === 1 ? "Chapter 1 is" : n === 2 ? "Chapters 1 and 2 are" : `Chapters 1 to ${n} are`} free: build a paper, do it on screen and have it marked. Premium opens the rest of this workbook.`,
      points: [`All ${all} chapters of this workbook, on screen`, "Print any workbook you build", "Every Premium game, lab and workbook on Prep Portal"],
    };
  }

  /* A group is one box, so the list's columns never part a heading from its
     rows. The blurb under each exercise's name shows on hover (workbook.css). */
  function fillGroup(host, g, chosen) {
    const group = document.createElement("div");
    group.className = "wb-group";
    host.appendChild(group);
    const head = document.createElement("p");
    head.className = "wb-group__name";
    head.innerHTML = `${glyphs[g.id] || ""}${g.label}`;
    group.appendChild(head);

    exercises.filter((e) => e.group === g.id).forEach((ex) => {
      const row = document.createElement("label");
      row.className = "wb-pick";
      row.dataset.id = ex.id;
      const n = chosen[ex.id] ?? 0;
      row.innerHTML =
        `<input type="checkbox" data-role="on"${n ? " checked" : ""} />` +
        `<span class="wb-pick__label">` +
        `<span class="wb-pick__name">${ex.label}</span>` +
        `<span class="wb-pick__blurb">${ex.blurb}</span>` +
        `</span>` +
        `<input class="wb-pick__count" data-role="count" type="number" min="1" max="40" ` +
        `value="${n || ex.defaultCount}" aria-label="How many ${ex.label} questions" />`;
      row.addEventListener("click", (e) => {
        if (!row.classList.contains("is-locked")) return;
        e.preventDefault();
        unlockOr(free.feature, free.part, lockedCopy());
      });
      group.appendChild(row);
    });
  }

  /* ── reading and writing the options ────────────────────────────────────*/

  function readOptions() {
    const chosen = [];
    document.querySelectorAll(".wb-pick").forEach((row) => {
      const on = row.querySelector('[data-role="on"]');
      const count = row.querySelector('[data-role="count"]');
      if (!on.checked) return;
      chosen.push({ id: row.dataset.id, count: clamp(Number(count.value) || 1, 1, 40) });
    });
    return {
      title: $("wb-title").value.trim() || title,
      paper: $("wb-paper").value in PAPERS ? $("wb-paper").value : "a4",
      nameLine: $("wb-nameline").checked,
      /* the school's own heading, when the teacher has set one up */
      head: letterhead ? letterhead.read() : loadHead(),
      answers: $("wb-answers").checked,
      /* learning: fixed pages with the tools. exam: one flowing paper, cut into
         pages by the printer (engine.js flow) */
      layout: $("wb-layout")?.value === "exam" ? "exam" : "learn",
      breakSections: !!$("wb-newpage")?.checked,
      /* every question of every chosen exercise, shuffled into one numbered run (engine.js mixedRun) */
      mixed: !!$("wb-mixed")?.checked,
      seed: seedFrom($("wb-seedcode").value),
      code: $("wb-seedcode").value.trim().toUpperCase(),
      chosen,
      ...(extra.read ? extra.read() : {}),
    };
  }

  function save(o) {
    try {
      const { chosen, seed, code, ...rest } = o;
      localStorage.setItem(
        store,
        JSON.stringify({
          ...rest,
          code: $("wb-seedcode").value,
          chosen: Object.fromEntries(chosen.map((c) => [c.id, c.count])),
        })
      );
    } catch { /* a private window is not a reason to stop working */ }
  }

  function load() {
    try {
      const raw = localStorage.getItem(store);
      if (raw) return JSON.parse(raw);
    } catch { /* ditto */ }
    return null;
  }

  /**
   * An exercise that cannot run under these options is greyed out and SAID,
   * rather than removed. A menu that changes length when you change a setting
   * leaves you wondering what you lost; a line that stays put and says "base
   * ten only" tells you exactly what and why.
   */
  function markUnavailable(o) {
    document.querySelectorAll(".wb-pick").forEach((row) => {
      const ex = exercises.find((e) => e.id === row.dataset.id);
      const why = ex && subject.unavailable ? subject.unavailable(ex, o) : null;
      const locked = row.classList.contains("is-locked");
      row.classList.toggle("is-off", !!why);
      row.querySelector('[data-role="on"]').disabled = !!why || locked;
      row.querySelector('[data-role="count"]').disabled = !!why || locked;
      const blurb = row.querySelector(".wb-pick__blurb");
      if (ex) blurb.innerHTML = locked ? `<em>Premium</em> — ${ex.blurb}` : why ? `<em>${why}</em> — ${ex.blurb}` : ex.blurb;
    });
    /* the exercise list is set like the paper: names, blurbs, group labels
       (what is already set is skipped, and every formula is cached) */
    mathify($("wb-picks"));
  }

  /* ── build + fit ────────────────────────────────────────────────────────*/

  const sheet = () => $("wb-sheet");

  function render() {
    const o = readOptions();
    markUnavailable(o);
    save(o);

    if (!o.chosen.length) {
      sheet().replaceChildren();
      sheet().innerHTML =
        `<p class="wb-empty">Nothing chosen yet — tick an exercise and the paper appears.</p>`;
      $("wb-pages").textContent = "no pages";
      $("wb-print").disabled = true;
      modal?.count("Nothing ticked yet", false);
      fit();
      return;
    }

    const pages = renderWorkbook(sheet(), o, subject);
    /* the stylesheet and the tool rail both key off which layout this is */
    document.documentElement.dataset.wbLayout = o.layout;
    const newpage = $("wb-newpage");
    if (newpage) newpage.disabled = o.layout !== "exam";
    $("wb-pages").textContent = o.layout === "exam"
      ? `about ${pages} page${pages === 1 ? "" : "s"}`
      : pages === 1 ? "1 page" : `${pages} pages`;
    $("wb-print").disabled = false;
    modal?.count($("wb-pages").textContent, true);
    if (pass) pass.update(o, { pages, sections: o.chosen.length, code: $("wb-seedcode").value });
    /* the boxes come back to life on the rebuilt paper; if the fingerprint
       ever fails, the sheet is still laid out rather than left dead */
    if (live) {
      workbookKey(store, o)
        .then((k) => live.afterRender(k))
        .catch(() => live.afterRender(null));
    }
    pageRule(o.paper);
    fit();
  }

  /**
   * Scale the sheet down to the width of its column. The pages themselves are
   * always real millimetres — a preview that is a different SIZE from the
   * print is fine, a preview that is a different SHAPE is not — so this is a
   * transform and never a change of layout.
   */
  function fit() {
    const viewport = $("wb-viewport");
    const scaler = $("wb-scaler");
    const width = viewport.clientWidth;
    if (!width) return;
    const natural = sheet().offsetWidth || 1;
    const zoom = Math.min(1, width / natural);
    scaler.style.transform = `scale(${zoom})`;
    /* the paper sits in the middle when there is room either side of it */
    scaler.style.left = `${Math.max(0, (width - natural * zoom) / 2)}px`;
    viewport.style.height = `${sheet().offsetHeight * zoom}px`;
  }

  /**
   * The paper size has to reach the printer as an @page rule; a CSS variable
   * cannot. One stylesheet element, rewritten when the menu changes.
   */
  function pageRule(paperId) {
    const paper = PAPERS[paperId] || PAPERS.a4;
    let tag = $("wb-page-rule");
    if (!tag) {
      tag = document.createElement("style");
      tag.id = "wb-page-rule";
      document.head.appendChild(tag);
    }
    tag.textContent = `@page { size: ${paper.w}mm ${paper.h}mm; margin: 0; }`;
  }

  /* ── the booklet opens in a modal ───────────────────────────────────────
     The setup is the page; the booklet is built behind it as the setup
     changes, and opens over it — the paper, its toolbar, and interactive
     mode — from the bar at the foot of the setup. Closed, the booklet is
     still laid out (off screen, invisible, inert), because pagination
     measures the pages: a booklet hidden with display:none would measure
     nothing. The print styles put the paper back in any case. */
  let modal = null;
  function mountModal() {
    const preview = document.querySelector(".wb-work > .wb-preview");
    const toolbar = preview?.querySelector(".wb-toolbar");
    if (!preview || !toolbar || !document.querySelector(".wb-rail")) return null;

    /* the toolbar and (once it is mounted) the interactive tools stay in
       reach at the top of the booklet as it scrolls */
    const head = document.createElement("div");
    head.className = "wb-modal__head";
    toolbar.before(head);
    head.appendChild(toolbar);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "pp-btn wb-tint-4 wb-modal__close";
    faceOf(close, UI.close(), "Close");
    toolbar.appendChild(close);

    preview.classList.add("wb-modal");
    preview.setAttribute("role", "dialog");
    preview.setAttribute("aria-modal", "true");
    preview.setAttribute("aria-label", "The workbook");
    preview.inert = true;
    const backdrop = document.createElement("div");
    backdrop.className = "wb-modal__backdrop";
    backdrop.hidden = true;
    document.body.appendChild(backdrop);

    /* THE TOP BAR (2026-11-08, the Paper Test Builder's): over the setup, sticky as the page
       scrolls, how long the workbook is, then icons only: save it to My workbooks, My workbooks,
       print, and open the booklet. Outside the setup card: the card's paper clips, and a
       sticky bar inside it never sticks. */
    const bar = document.createElement("div");
    bar.className = "wb-openbar wb-topbar";
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", "The workbook");
    bar.innerHTML =
      `<span class="wb-openbar__count"><span data-icon="page"></span><span class="wb-openbar__pages"></span></span>` +
      `<span class="wb-topbar__spacer"></span>` +
      `<button type="button" class="pp-btn wb-topbar__btn" data-top="save"></button>` +
      `<button type="button" class="pp-btn wb-topbar__btn" data-top="files"></button>` +
      `<button type="button" class="pp-btn wb-topbar__btn" data-top="print"></button>` +
      `<button type="button" class="pp-btn wb-tint-2 wb-topbar__btn wb-openbar__go"></button>`;
    (document.querySelector(".wb-work") || document.body).before(bar);
    document.documentElement.classList.add("wb-has-topbar");
    const go = bar.querySelector(".wb-openbar__go");
    faceOf(go, UI.eye(18), "Open the workbook");
    faceOf(bar.querySelector('[data-top="save"]'), UI.savePlus(18), "Save this workbook to My workbooks");
    faceOf(bar.querySelector('[data-top="files"]'), UI.folder(18), "My workbooks");
    faceOf(bar.querySelector('[data-top="print"]'), UI.print(18), "Print");
    const mine = (focusSave) => openMyWorkbooks({
      wb: workbookId(), wbName: title || document.title, store,
      settings: () => { save(readOptions()); try { return localStorage.getItem(store) || "{}"; } catch { return "{}"; } },
      count: () => readOptions().chosen.reduce((n, c) => n + (Number(c.count) || 0), 0),
      focusSave,
    });
    bar.querySelector('[data-top="save"]').addEventListener("click", () => mine(true));
    bar.querySelector('[data-top="files"]').addEventListener("click", () => mine(false));
    bar.querySelector('[data-top="print"]').addEventListener("click", () => $("wb-print")?.click());

    const open = () => {
      preview.inert = false;
      preview.classList.add("is-open");
      backdrop.hidden = false;
      document.documentElement.classList.add("wb-modal-on");
      requestAnimationFrame(() => { fit(); close.focus({ preventScroll: true }); });
    };
    const shut = () => {
      preview.classList.remove("is-open");
      preview.inert = true;
      backdrop.hidden = true;
      document.documentElement.classList.remove("wb-modal-on");
      go.focus({ preventScroll: true });
    };
    go.addEventListener("click", open);
    close.addEventListener("click", shut);
    backdrop.addEventListener("click", shut);
    document.addEventListener("keydown", (e) => {
      /* the payment and assign dialogs close themselves first */
      if (e.key !== "Escape" || !preview.classList.contains("is-open") || document.querySelector(".wb-pay")) return;
      shut();
    });
    return {
      open, shut,
      count(text, ready) {
        bar.querySelector(".wb-openbar__pages").textContent = text;
        go.disabled = !ready;
      },
    };
  }

  /* Typing in the title box should not rebuild six pages per keystroke. */
  let pending = 0;
  const schedule = () => {
    clearTimeout(pending);
    pending = setTimeout(render, 140);
  };

  /* ── go ─────────────────────────────────────────────────────────────────*/

  /* ── the dials, packed into columns ────────────────────────────────────
     The setup card's dials (everything but the title and the exercise list)
     are dealt into REAL column boxes, each field into whichever column is
     shortest so far, so an uneven set packs with no holes.

     Not CSS `columns`, which this was for one release: an open dropdown is
     absolutely positioned, and inside a multi-column box the browser
     FRAGMENTS it like text — the list split and carried on at the top of the
     next column. Ordinary boxes side by side never do that.

     Dealt again only when the number of columns changes (the card goes from
     three to two to one as the window narrows). Moving the nodes keeps every
     listener on them. */
  let letterhead = null;
  let dialItems = null;
  function packDials() {
    const card = document.querySelector(".wb-rail__paper");
    if (!card) return;
    let dials = card.querySelector(".wb-rail__dials");
    if (!dials) {
      dials = document.createElement("div");
      dials.className = "wb-rail__dials";
      dialItems = [...card.children].filter((el) => !el.matches(".wb-rail__title, .wb-fieldset--picks"));
      const titleEl = card.querySelector(".wb-rail__title");
      if (titleEl) titleEl.after(dials); else card.prepend(dials);
      /* the setup as the Paper Test Builder's desk: the card it all sat on gives way to a card per
         column of dials and one for the list of exercises, across the page (workbook.css .wb-desk) */
      card.parentElement?.classList.add("wb-rail__shell");
      const picks = card.querySelector(":scope > .wb-fieldset--picks");
      if (picks) {
        const w = document.createElement("div");
        w.className = "pp-receipt wb-rail__card wb-rail__card--picks";
        const paper = document.createElement("div");
        paper.className = "pp-receipt__paper wb-rail__cardpaper";
        w.appendChild(paper);
        picks.before(w);
        paper.appendChild(picks);
      }
    }
    const n = Math.max(1, parseInt(getComputedStyle(card).getPropertyValue("--wb-rail-cols"), 10) || 1);
    if (Number(dials.dataset.cols) === n) return;
    dials.dataset.cols = String(n);
    const cards = Array.from({ length: n }, () => {
      const w = document.createElement("div");
      w.className = "pp-receipt wb-rail__card";
      const c = document.createElement("div");
      c.className = "pp-receipt__paper wb-rail__col";
      w.appendChild(c);
      return w;
    });
    const cols = cards.map((w) => w.firstChild);
    dials.replaceChildren(...cards);
    for (const el of dialItems) {
      const shortest = cols.reduce((a, b) => (b.offsetHeight < a.offsetHeight ? b : a));
      shortest.appendChild(el);
    }
  }

  /* A WORKBOOK FROM A LINK. `?only=bs-solve` (a section or an exercise, several with commas) builds a workbook of
     just those, each at its usual number of questions; `&open=1` opens it straight on the paper. The home page's
     cards use this, so a card for "Function machines" lands on a workbook of function machines, already open.
     The rest of the visitor's settings (paper, school heading, answers) are kept as they were. */
  const linked = (() => {
    try {
      const q = new URLSearchParams(location.search);
      const ids = String(q.get("only") || "").split(",").map((v) => v.trim()).filter(Boolean);
      const picks = {};
      exercises.forEach((ex) => { if (ids.includes(ex.id) || ids.includes(ex.group)) picks[ex.id] = ex.defaultCount || 4; });
      /* A WORKBOOK WORTH OPENING: at least three kinds of exercise and ten questions. A section with fewer kinds
         is joined by the next sections of the same chapter (a chapter runs from a group that names one to the
         next that does), then the questions are shared out until there are ten. */
      const MIN_KINDS = 3, MIN_QS = 10;
      if (Object.keys(picks).length) {
        const order = (groups || []).map((g) => g.id);
        const chapterOf = new Map();
        let ch = -1;
        (groups || []).forEach((g, i) => { if (g.chapter || i === 0) ch = i; chapterOf.set(g.id, ch); });
        const startGroup = exercises.find((ex) => picks[ex.id])?.group;
        const myChapter = chapterOf.get(startGroup);
        for (const gid of order.slice(order.indexOf(startGroup) + 1)) {
          if (Object.keys(picks).length >= MIN_KINDS || chapterOf.get(gid) !== myChapter) break;
          exercises.filter((ex) => ex.group === gid).forEach((ex) => { picks[ex.id] = ex.defaultCount || 4; });
        }
        const keys = Object.keys(picks);
        let total = keys.reduce((n, k) => n + picks[k], 0), i = 0;
        while (total < MIN_QS && keys.length) { const k = keys[i++ % keys.length]; if (picks[k] < 40) { picks[k]++; total++; } }
      }
      return { picks: Object.keys(picks).length ? picks : null, open: q.has("open") || Object.keys(picks).length > 0 };
    } catch { return { picks: null, open: false }; }
  })();

  function start() {
    if (free) {
      accessFor(free.feature, free.part).then((v) => {
        if (v.allowed) return;
        lockedFrom = free.chapters;
        applyLocks();
        render();
        countTabs();
      });
    }
    const saved = load();
    if (extra.write) extra.write(saved || {});
    fillPicks(linked.picks || saved?.chosen || starter);

    $("wb-title").value = saved?.title ?? title;
    $("wb-paper").value = saved?.paper ?? "a4";
    $("wb-nameline").checked = saved?.nameLine !== false;
    /* The letterhead is the TEACHER'S and not the workbook's, so it is mounted
       from its own key and every workbook on the machine shows the same one.
       It is built here rather than in each workbook's HTML: eleven copies of
       the same fieldset is eleven places for it to drift. */
    const sheetSet = [...document.querySelectorAll(".wb-rail__paper .wb-fieldset")]
      .find((f) => !f.classList.contains("wb-fieldset--picks"));
    if (sheetSet && !letterhead) {
      letterhead = mountLetterhead(sheetSet.parentElement, () => render());
      letterhead.write(saved?.head);
    }
    $("wb-answers").checked = saved?.answers !== false;
    /* The layout choice is the same on every workbook, so it is built here and
       not in each page's HTML. */
    const paperField = $("wb-paper")?.closest("label");
    if (paperField && !$("wb-layout")) {
      paperField.insertAdjacentHTML("afterend",
        `<label class="wb-field"><span>Layout</span>` +
        `<select class="wb-select" id="wb-layout">` +
        `<option value="learn">Learning · fixed pages</option>` +
        `<option value="exam">Exam · one flowing paper</option></select></label>` +
        `<label class="wb-toggle"><input type="checkbox" id="wb-newpage" /> Exam: start each section on a new page</label>`);
    }
    if (paperField && !$("wb-mixed")) {
      ($("wb-newpage")?.closest("label") || paperField).insertAdjacentHTML("afterend",
        `<label class="wb-toggle"><input type="checkbox" id="wb-mixed" /> Mix the questions together</label>`);
    }
    /* a workbook from a card is mixed practice; otherwise it is as the visitor left it */
    if ($("wb-mixed")) $("wb-mixed").checked = linked.picks ? true : !!saved?.mixed;
    if ($("wb-layout")) $("wb-layout").value = saved?.layout === "exam" ? "exam" : "learn";
    if ($("wb-newpage")) $("wb-newpage").checked = !!saved?.breakSections;
    $("wb-seedcode").value = saved?.code || seedCode((Math.random() * 0xffffffff) >>> 0);

    /* Every control on the paper page is a glyph with its name in the tooltip
       (icons.js faceOf), so they all sit on one row. */
    faceOf($("wb-print"), ICON.print, "Print");
    /* before the print check, the assign button and the interactive tools are
       mounted, so they are made inside the modal's head */
    modal = mountModal();
    if (cfg.print) {
      pass = printPass(cfg.print);
      guardPrinting(pass);
      /* the same workbook can be set for a class — teachers only */
      mountAssign({ workbook: cfg.print.workbook, label: cfg.print.label, getOptions: readOptions });
    }
    if (cfg.interactive) {
      live = mountInteractive({
        sheet: sheet(),
        viewport: $("wb-viewport"),
        scaler: $("wb-scaler"),
        toolbar: document.querySelector(".wb-toolbar"),
        refit: fit,
        protractor: cfg.interactive.protractor,
        places: cfg.interactive.places || "",
        /* which families of tools this workbook wants on its rail; left out,
           it gets all of them (interactive.js FAMILIES) */
        rail: cfg.interactive.rail || null,
        railWithout: cfg.interactive.railWithout || null,
        railNames: cfg.interactive.railNames || null,
        /* the few tools that start on the rail; the rest wait in its settings */
        railOn: cfg.interactive.railOn || null,
        /* How THIS workbook draws a pile of blocks, if it draws one at all.
           Splitting a flat into ten rods means drawing the pile again, and only
           the workbook knows how — the engine must not reach into a workbook's
           own modules, so the workbook hands the drawing in, the way it already
           hands in its protractor. */
        blocks: cfg.interactive.blocks || null,
        /* …and its place-value chart, on the same terms as the blocks. */
        chart: cfg.interactive.chart || null,
        /* a workbook that is a speed drill on screen (the Vedic Maths one) */
        timed: typeof cfg.interactive.timed === "function" ? () => cfg.interactive.timed(readOptions()) : cfg.interactive.timed || null,
      });
    }

    document.querySelectorAll("[data-icon]").forEach((el) => {
      el.innerHTML = (cfg.icons || ICON)[el.dataset.icon] || "";
    });

    /* The dials are the site's own dropdown, not the browser's: a native
       <select>'s open list is drawn by the operating system and cannot be
       given the paper everything else here is printed on. pp-select keeps the
       native element as the source of truth, so `sel.value = …` and every
       change listener on this page go on working. */
    enhanceSelects(document.querySelector(".wb-rail"), { className: "pp-select--sm" });

    /* every glyph-only control here — the chapter tabs, the paper page's row,
       the tool rail — names itself through the site's one tooltip */
    mountTooltips();

    packDials();
    window.addEventListener("resize", packDials, { passive: true });

    /* One listener on the rail: every control in it means the same thing —
       rebuild the paper. */
    const rail = document.querySelector(".wb-rail");
    rail.addEventListener("input", (e) => {
      if (e.target.id === "wb-seedcode") {
        const clean = e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 5);
        if (clean !== e.target.value) e.target.value = clean;
      }
      if (extra.onInput) extra.onInput(e);
      schedule();
    });
    rail.addEventListener("change", schedule);
    rail.addEventListener("change", (e) => { if (e.target.dataset.role === "on") countTabs(); });

    $("wb-reseed").addEventListener("click", () => {
      $("wb-seedcode").value = seedCode((Math.random() * 0xffffffff) >>> 0);
      render();
    });

    $("wb-print").addEventListener("click", () => (pass ? pass.print() : window.print()));
    /* the same pages as a PDF, a Word file or a Google Doc, behind the same subscription */
    mountDownload($("wb-print"), {
      pages: () => [...document.querySelectorAll(".wb-sheet .wb-page, .wb-page")].filter((p, i, a) => a.indexOf(p) === i),
      name: () => `${($("wb-title") && $("wb-title").value.trim()) || document.title.split("|")[0].trim()} ${($("wb-seedcode") && $("wb-seedcode").value) || ""}`.trim(),
      gate: async () => (pass && pass.can ? pass.can() : true),
    });

    /* The printer gets the pages at full size; the preview's transform would
       otherwise be baked into the print in some browsers. Undo it for the
       print and put it back afterwards. */
    window.addEventListener("beforeprint", () => {
      $("wb-scaler").style.transform = "none";
    });
    window.addEventListener("afterprint", fit);

    let resizeTimer = 0;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(fit, 120);
    });

    /* Measured pagination depends on the real metrics of every font on the
       paper, so the first build waits for them by NAME.
       
       document.fonts.ready is not enough on its own and the difference is not
       academic: it resolves when the fonts requested SO FAR have arrived, and
       the handwritten face is not requested until the first render has put a
       section letter on the page. So the honest sequence is — paginate against
       a fallback, request the real face, finish loading it, and never
       re-paginate — which leaves the last question of a page hanging over the
       edge. Asking for the three faces up front closes that window. */
    const faces = [
      '700 12pt "Shantell Sans"',
      '900 20pt Unbounded',
      '400 10pt "JetBrains Mono"',
      '700 10pt "JetBrains Mono"',
    ];
    if (document.fonts && document.fonts.load) {
      Promise.all(faces.map((f) => document.fonts.load(f).catch(() => {})))
        .then(() => document.fonts.ready)
        .then(render);
    }
    render();
    /* opened from a link: straight onto the paper (the preview modal) once it exists */
    if (linked.open) {
      let tries = 0;
      const tryOpen = () => {
        const go = document.querySelector(".wb-openbar__go");
        if (go) { go.click(); return; }
        if (++tries < 40) setTimeout(tryOpen, 100);
      };
      setTimeout(tryOpen, 150);
    }
    /* built again, set, if MathJax arrives after the first build */
    whenMath(render);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }

  return { render, fit };
}
