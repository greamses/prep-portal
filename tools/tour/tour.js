/* ============================================================================
   PREPBOT TOURS — PrepBot drives the REAL pages, and it can be recorded
   ----------------------------------------------------------------------------
   *"create another one by using the exact pages not a simulated one. We want
   to teach and advertise. So show how to open page, set the question and use
   the tools to solve it"*

   A film (utils/components/workbook/*-films.js) is a drawing of a page. A
   tour is the page itself: the real site is loaded in a frame on a 16:9
   stage, and PrepBot works it the way a learner would — a pointer glides to
   the real button and presses it, the real keypad's keys are tapped one by
   one, a term on a real Algebra Moves card is tapped and the real move is
   chosen from the menu it opens. Nothing on the page is faked: what the page
   does next is whatever the page does.

   Why a frame on a host page, and not a script inside the page: the tour
   crosses pages (the home page, then the nav, then Algebra Moves), and a page
   that navigates throws away its own scripts, its voice and any recording it
   was making. The host never navigates, so PrepBot keeps talking, the
   captions keep their place and ONE recording covers the whole tour.

   A tour is a script of plain awaits (./tours/<id>.js):

       await T.say("Words, said and captioned.");
       await T.click(T.find(() => T.doc.querySelector(".nav-main-label")));
       await T.keys(["x", "+", "y", "=", "5"]);
       await T.glyph(card, "x"); await T.move(/Take x from both sides/);

   Events are made in the element's OWN window (its PointerEvent, its
   KeyboardEvent), because a page that checks `e instanceof InputEvent`
   checks against its own realm's InputEvent.
   ========================================================================== */

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function makeTour({ stage, frame, layer, teacher, cards }) {
  const cursor = layer.querySelector(".tour-cursor");
  const cap = layer.querySelector(".tour-cap");
  const ask = layer.querySelector(".tour-ask");
  /* WHILE A PAGE LOADS: a card saying where we are going, never a blank white screen */
  const cover = stage.querySelector(".tour-cover");
  const covering = (on, label = "") => {
    if (!cover) return;
    if (label) cover.querySelector(".tour-cover__where").textContent = label;
    cover.classList.toggle("is-on", on);
  };
  let at = { x: stage.clientWidth * 0.62, y: stage.clientHeight * 0.55 };
  let stopped = false;
  const log = [];

  const T = {
    log,
    get doc() { return frame.contentDocument; },
    get win() { return frame.contentWindow; },
    wait,
    stop() { stopped = true; teacher.stop(); },
    get stopped() { return stopped; },

    /* ── where a thing is, on the stage ───────────────────────────────────
       An element's box in its own window, carried out through every frame it
       sits in, up to the stage's own frame (which fills the stage). */
    rectOf(el) {
      let r = el.getBoundingClientRect();
      let x = r.left, y = r.top;
      let w = el.ownerDocument.defaultView;
      while (w && w !== frame.contentWindow) {
        const fe = w.frameElement;
        if (!fe) break;
        const fr = fe.getBoundingClientRect();
        x += fr.left + fe.clientLeft;
        y += fr.top + fe.clientTop;
        w = w.parent;
      }
      const k = stage.clientWidth / (frame.clientWidth || stage.clientWidth);
      return { x: x * k, y: y * k, w: r.width * k, h: r.height * k, cx: (x + r.width / 2) * k, cy: (y + r.height / 2) * k };
    },

    /* ── waiting for the page ─────────────────────────────────────────── */
    async find(fn, ms = 15000) {
      const t0 = Date.now();
      for (;;) {
        let v = null;
        try { v = fn(); } catch { v = null; }
        if (v) return v;
        if (Date.now() - t0 > ms || stopped) throw new Error(`tour: not found in ${ms} ms: ${fn}`);
        await wait(120);
      }
    },
    /** Where the question banner ends, in the frame's own pixels (0 when there is none): the cards
        stand below it, however many lines the question takes. */
    askFoot() {
      if (ask.hidden) return 0;
      const k = stage.clientWidth / (frame.clientWidth || stage.clientWidth);
      return (ask.getBoundingClientRect().bottom - stage.getBoundingClientRect().top) / k;
    },
    /** Load a page in the frame and wait for it to be ready. */
    async open(url, ready = () => true, label = "Opening prepportal.com.ng") {
      covering(true, label);
      const loaded = new Promise((r) => frame.addEventListener("load", r, { once: true }));
      frame.src = url;
      await loaded;
      await T.find(() => ready(T.doc, T.win), 45000);
      T.unveil();
      await wait(600);          // the page paints its first picture under the card
      covering(false);
    },
    /** The press on a link is shown; the page is then changed by the frame itself (a link followed from a
        script inside a page that is busy with its own menu can stall), and the next page waited for. */
    async go(url, ready = () => true, label = "Opening the page") {
      covering(true, label);
      try { await T._go(url, ready); } finally { await wait(500); covering(false); }
    },
    async _go(url, ready) {
      /* a page that stalls (a slow or dropped load) is asked for again, as anyone would press reload */
      for (let attempt = 1; ; attempt++) {
        const loaded = new Promise((r) => frame.addEventListener("load", r, { once: true }));
        frame.src = attempt > 1 ? `${url}${url.includes("?") ? "&" : "?"}r=${attempt}` : url;
        await Promise.race([loaded, wait(25000)]);
        try { await T.find(() => frame.contentDocument?.readyState === "complete" && ready(T.doc, T.win), 25000); break; }
        catch (err) { if (attempt >= 3 || stopped) throw err; T.log.push({ probe: [`reloading ${url} (try ${attempt + 1})`] }); }
      }
      T.unveil();
    },
    /** A link was clicked inside the frame: wait for the next page. */
    async arrive(ready = () => true) {
      await T.find(() => frame.contentDocument?.readyState === "complete" && ready(T.doc, T.win), 45000);
      T.unveil();
    },
    /* the page's own sign-in veils are lifted by the page once it knows who is signed in; a
       test with no account (tools/tour/?test=1) lifts them by hand, here only */
    unveil() {
      if (!/[?&]test=1/.test(location.search)) return;
      const go = (d) => d?.querySelectorAll("#pp-premium-veil, #pp-login-veil, .pp-premium-veil, .pp-login-veil, .log-in, #pp-about").forEach((n) => n.remove());
      /* a veil can be put up after the page has arrived: keep lifting them while the test runs */
      if (!T._unveiling) T._unveiling = setInterval(() => T.unveil(), 800);
      go(frame.contentDocument);
      frame.contentDocument?.querySelectorAll("iframe").forEach((f) => { try { go(f.contentDocument); } catch { /* not ours */ } });
    },

    /* ── the voice, and the words on the screen ────────────────────────── */
    /** Say a line (captioned), and wait for it to be said. */
    async say(text, { pause = 0.35, caption = true } = {}) {
      if (stopped) return;
      log.push({ t: performance.now(), say: text });
      await Promise.race([teacher.prepare?.(text), wait(2500)]);
      /* THE CAPTION GOES A SENTENCE AT A TIME, paced to the voice (about 2.6 words a second): a whole
         paragraph in one box covers the page it is talking about */
      const chunks = caption ? T.chunks(text) : [];
      const timers = [];
      let t = 0;
      chunks.forEach((c) => { timers.push(setTimeout(() => T.caption(c), t * 1000)); t += c.split(/\s+/).length / 2.6; });
      if (!caption) T.caption("");
      teacher.speak([{ text, mode: "speech" }]);
      try { await teacher.narrationDone; } catch { /* stopped */ }
      timers.forEach(clearTimeout);
      if (chunks.length) T.caption(chunks[chunks.length - 1]);
      await wait(pause * 1000);
    },
    /** A line cut into caption-sized pieces: whole sentences, joined while they stay short. */
    chunks(text) {
      const out = [];
      for (const s of String(text).split(/(?<=[.?!])\s+/)) {
        const last = out[out.length - 1];
        if (last && (last + " " + s).split(/\s+/).length <= 14) out[out.length - 1] = last + " " + s;
        else out.push(s);
      }
      return out;
    },
    /** Say a line WHILE doing something: both have to finish. */
    async sayWhile(text, act) {
      await Promise.all([T.say(text, { pause: 0.2 }), (async () => { await wait(350); await act(); })()]);
    },
    caption(text) { cap.textContent = text || ""; cap.hidden = !text; },
    /** The question, across the top of the stage (TeX between \( \) is set in MathJax). */
    async question(html) {
      if (!html) { ask.hidden = true; return; }
      const { mathLoad, texInline } = await import("/utils/components/workbook/film-math.js");
      await mathLoad();
      ask.innerHTML = html.replace(/\\\((.*?)\\\)/g, (_, tex) => `<span class="tour-ask__m">${texInline(tex) || tex}</span>`);
      ask.hidden = false;
    },

    /* ── the pointer ───────────────────────────────────────────────────── */
    async glide(x, y, ms = 650) {
      const from = { ...at };
      const d = Math.hypot(x - from.x, y - from.y);
      const dur = Math.max(260, Math.min(ms, 200 + d * 0.9));
      const t0 = performance.now();
      cursor.hidden = false;
      await new Promise((done) => {
        const tick = (now) => {
          const t = Math.min(1, Math.max(0, (now - t0) / dur)), e = ease(t);
          at = { x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e };
          cursor.style.transform = `translate(${at.x}px, ${at.y}px)`;
          if (t < 1) requestAnimationFrame(tick); else done();
        };
        requestAnimationFrame(tick);
      });
    },
    async point(el, ms) {
      /* something scrolled out of sight (a long table in a panel) is brought into view first */
      const own = el.getBoundingClientRect(), W = el.ownerDocument.defaultView;
      if (own.bottom > W.innerHeight - 8 || own.top < 8) { el.scrollIntoView({ block: "center", behavior: "instant" }); await wait(150); }
      const r = T.rectOf(el);
      await T.glide(r.cx, r.cy, ms);
      T.fire(el, ["pointerover", "pointerenter", "mouseover", "mouseenter", "pointermove", "mousemove"]);
      return r;
    },
    /** Point at a spot inside an element, given in the element's own CSS pixels (a point on a graph). */
    async pointAt(el, px, py, ms) {
      const r = T.rectOf(el);
      const k = r.w / (el.getBoundingClientRect().width || 1);
      await T.glide(r.x + px * k, r.y + py * k, ms);
      return { x: r.x + px * k, y: r.y + py * k };
    },
    /** A ring round a spot on the stage. */
    ringAt(x, y, d = 46, ms = 2600) {
      const g = document.createElement("div");
      g.className = "tour-ring";
      Object.assign(g.style, { left: `${x - d / 2}px`, top: `${y - d / 2}px`, width: `${d}px`, height: `${d}px` });
      layer.appendChild(g);
      setTimeout(() => g.remove(), ms);
    },
    /** A ring drawn round something, to say "this". */
    async ring(el, ms = 1600) {
      const r = T.rectOf(el);
      const g = document.createElement("div");
      g.className = "tour-ring";
      Object.assign(g.style, { left: `${r.x - 6}px`, top: `${r.y - 6}px`, width: `${r.w + 12}px`, height: `${r.h + 12}px` });
      layer.appendChild(g);
      setTimeout(() => g.remove(), ms);
    },
    /** The events of a press, made in the element's own window, at its middle. */
    fire(el, types, extra = {}) {
      const W = el.ownerDocument.defaultView;
      const r = el.getBoundingClientRect();
      const o = { bubbles: true, cancelable: true, composed: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2,
        button: 0, pointerId: 1, pointerType: "mouse", isPrimary: true, view: W, ...extra };
      for (const t of types) {
        const Ctor = t.startsWith("pointer") ? W.PointerEvent : W.MouseEvent;
        el.dispatchEvent(new Ctor(t, /down$/.test(t) ? { ...o, buttons: 1 } : o));
      }
    },
    /** Glide to it and press it, with a ripple where the press lands. */
    async click(el, { ms, after = 350, follow = true } = {}) {
      if (stopped) return;
      el = await el;
      const r = await T.point(el, ms);
      cursor.classList.add("is-down");
      const rip = document.createElement("span");
      rip.className = "tour-ripple";
      Object.assign(rip.style, { left: `${r.cx}px`, top: `${r.cy}px` });
      layer.appendChild(rip);
      setTimeout(() => rip.remove(), 700);
      await wait(90);
      T.fire(el, ["pointerdown", "mousedown"]);
      await wait(70);
      T.fire(el, ["pointerup", "mouseup", "click"]);
      /* a real link is followed by the browser on a trusted click only: follow it ourselves */
      const a = el.closest?.("a[href]");
      if (follow && a && !a.getAttribute("href").startsWith("#")) a.ownerDocument.defaultView.location.href = a.href;
      cursor.classList.remove("is-down");
      await wait(after);
    },

    /* ── typing ────────────────────────────────────────────────────────── */
    /** Keys typed into a field, as key presses (Algebra Moves reads each keydown into its boxes). */
    async typeKeys(input, text, gap = 110) {
      const W = input.ownerDocument.defaultView;
      await T.point(input, 500);
      input.focus();
      for (const ch of text) {
        input.dispatchEvent(new W.KeyboardEvent("keydown", { key: ch, bubbles: true, cancelable: true }));
        await wait(gap);
      }
    },
    /** Text typed into a plain field, as input events (the grapher reads the field's value). */
    async typeValue(input, text, gap = 90) {
      const W = input.ownerDocument.defaultView;
      await T.click(input, { after: 120 });
      input.focus();
      for (const ch of text) {
        input.value += ch;
        input.dispatchEvent(new W.InputEvent("input", { bubbles: true, data: ch, inputType: "insertText" }));
        await wait(gap);
      }
    },
    async enter(input) {
      const W = input.ownerDocument.defaultView;
      input.dispatchEvent(new W.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      await wait(500);
    },

    /* ── the cards on the screen (the TV's own title and practise cards) ── */
    async card(kind, title = "") {
      const div = document.createElement("div");
      div.className = "tour-card";
      layer.appendChild(div);
      const step = kind === "intro" ? cards.introStep(title) : cards.outroStep();
      cursor.hidden = true;      // the hand is off the page while the card is up
      step.show(div);
      await T.say(step.say, { pause: 0.8, caption: false });
      if (kind === "intro") { div.classList.add("is-gone"); setTimeout(() => div.remove(), 600); }
      return div;
    },
  };
  return T;
}

/* ═══ ALGEBRA MOVES, as a learner works it ═════════════════════════════════
   The keypad's keys by their names, a card by its name (E₁), a glyph on a
   card's live line by what it says, a move in the menu by what it is called.
   Every one is found on the real page, never assumed. */
export function algebraMoves(T) {
  const vis = (n) => !!(n && n.getClientRects().length && n.ownerDocument.defaultView.getComputedStyle(n).visibility !== "hidden");
  const keyEl = (label) => [...T.doc.querySelectorAll(".am-key")].find((k) => vis(k) && (k.getAttribute("aria-label") || k.textContent.trim()) === label);
  const cardsOn = () => [...T.doc.querySelectorAll(".am-card")];
  const nameOf = (c) => (c.querySelector(".am-card__label")?.textContent || "").replace(/\s/g, "");
  const textOf = (h) => (h.textContent || h.getAttribute("aria-label") || "").trim();
  const AM = {
    key: (label) => T.find(() => keyEl(label), 5000),
    /** A key, from whichever of the keypad's tabs (123, ABC ...) has it: the tab is pressed first. */
    async keyAnyTab(label) {
      if (keyEl(label)) return keyEl(label);
      for (const tab of [...T.doc.querySelectorAll(".am-subtab")].filter(vis)) {
        await T.click(tab, { ms: 380, after: 300 });
        if (keyEl(label)) return keyEl(label);
      }
      return AM.key(label);
    },
    /** Type on the keypad, key by key, and put it on the canvas. */
    async keys(list, { submit = true } = {}) {
      for (const l of list) await T.click(await AM.keyAnyTab(l), { ms: 380, after: 140 });
      if (submit) await T.click(await AM.keyAnyTab("Put it on the canvas"), { after: 900 });
    },
    /** The keypad, opened from the bottom bar if it is put away. */
    async openKeypad() {
      if (keyEl("Put it on the canvas")) return;
      await T.click(T.find(() => T.doc.querySelector(".am-tool--key")), { after: 600 });
    },
    card: (n) => T.find(() => cardsOn().find((c) => nameOf(c) === `E${n}` || nameOf(c) === `E${"₀₁₂₃₄₅₆₇₈₉"[n]}`) || cardsOn()[n - 1], 8000),
    glyphEl: (card, text, i = 0) => [...card.querySelectorAll(".am-work.is-live .am-hit")].filter((h) => textOf(h) === text)[i],
    /** Tap a glyph on a card's live line. */
    async tap(card, text, i = 0, opts) {
      const h = await T.find(() => AM.glyphEl(card, text, i), 6000);
      await T.click(h, { after: 500, ...opts });
    },
    /** Choose a move from the menu that tapping opened. */
    async move(re) {
      const offered = () => [...T.doc.querySelectorAll(".am-menu:not([hidden]) .am-move")];
      const b = await T.find(() => offered().find((m) => re.test(m.getAttribute("aria-label") || "")), 5000)
        .catch((err) => { T.log.push({ probe: ["no move " + re, ...offered().map((m) => m.getAttribute("aria-label"))] }); throw err; });
      await T.point(b, 500);
      await wait(250);
      await T.click(b, { after: 650 });
      await AM.respace();
      await wait(700);
    },
    /** Tap one term, then the term it joins (Algebra Moves' destination tap). */
    async join(card, a, ai, b, bi) {
      await AM.tap(card, a, ai);
      await AM.tap(card, b, bi, { after: 650 });
      await AM.respace();
      await wait(700);
    },
    /** The first of several taps that offers its move (a page may offer a move on one glyph and not
        another): each is [glyph, index, move]. The menu is closed between tries by tapping the glyph again. */
    async either(card, tries) {
      for (const [text, i, re] of tries) {
        const h = AM.glyphEl(card, text, i);
        if (!h) continue;
        await T.click(h, { after: 500 });
        const m = [...T.doc.querySelectorAll(".am-menu:not([hidden]) .am-move")].find((b) => re.test(b.getAttribute("aria-label") || ""));
        if (m) { await T.point(m, 500); await wait(250); await T.click(m, { after: 650 }); await AM.respace(); await wait(700); return true; }
        T.log.push({ probe: [`no ${re} on ${text}`, ...[...T.doc.querySelectorAll(".am-menu:not([hidden]) .am-move")].map((x) => x.getAttribute("aria-label"))] });
        await wait(450);   // never a double tap
      }
      throw new Error("tour: none of the tries offered its move");
    },
    live: (card) => [...card.querySelectorAll(".am-work.is-live .am-hit")].map(textOf).join(" "),
    /** A CLEAN CANVAS: every card already on it comes off, by its own close key, and the view goes back
        to the middle (the page's own key). The first few are shown being closed; the rest go quickly. */
    /** Anything left from before: an open tool panel (the Graph, the calculator) or a card. */
    leftovers: () => !!(T.doc.querySelector(".am-card") || [...T.doc.querySelectorAll(".wb-panel__close")].some((x) => x.getClientRects().length)),
    /** HOME, THE MENU, ALGEBRA MOVES: the way a learner gets there, then a clean canvas. */
    async openFromHome(hello, { leaf: leafName = "Algebra Moves", query = "", ready: isReady = null, under = "Prep-Math Activities", cleanUp = true } = {}) {
      await T.open("/", (d) => d.querySelector(".nav-main-label"));
      await T.say(hello);
      await T.wait(1200);   // the home page settles (it can scroll itself as it loads)
      T.win.scrollTo(0, 0);
      const activities = await T.find(() => [...T.doc.querySelectorAll(".nav-main-label")].find((n) => n.textContent.trim() === "Activities"));
      /* the menu is open when its item says so (nav-builder.js puts "open" on the <li>); a closed
         menu keeps its links laid out, only unseen, so a link's box says nothing */
      const isOpen = () => !!activities.closest("li")?.classList.contains("open");
      const leaf = () => [...(activities.closest("li")?.querySelectorAll("a.nav-leaf") || [])].find((a) => a.textContent.trim().startsWith(leafName));
      await T.sayWhile("Up in the menu, open Activities.", async () => {
        /* a press that lands while the page is still settling can miss: press again, as anyone would */
        for (let i = 0; i < 3 && !isOpen(); i++) { await T.click(activities, { after: 900 }); }
      });
      const link = await T.find(() => isOpen() && leaf());
      await T.point(link);
      T.ring(link);
      await T.say(`Under ${under}, there's ${leafName}. That's the one we want.`);
      await T.click(link, { after: 200, follow: false });
      await T.go(link.href + query, isReady || ((d) => d.querySelector(".am-key") && d.querySelector(".am-line")), `Opening ${leafName}`);
      await wait(1800);   // cards saved from before can arrive a moment after the page
      if (cleanUp && AM.leftovers()) {
        await T.sayWhile("First, a clean canvas. Anything left open from before gets closed.", () => AM.clear());
      }
    },
    /** Every open tool panel (the Graph, the calculator) closed by its own close key. */
    async closePanels() {
      for (let i = 0; i < 8; i++) {
        const x = [...T.doc.querySelectorAll(".wb-panel__close")].find((b) => b.getClientRects().length);
        if (!x) break;
        await T.click(x, { ms: 420, after: 450 });
      }
    },
    async clear() {
      /* the side rail's panels first (*"prepbot do not close the graph before start afresh"*) */
      await AM.closePanels();
      for (let i = 0; i < 60; i++) {
        const x = cardsOn().map((c) => c.querySelector('[data-act="close"]')).find(Boolean);
        if (!x) break;
        if (i < 4) await T.click(x, { ms: 420, after: 320 });
        else x.click();
      }
      const mid = T.doc.querySelector("#am-zoom-reset");
      if (mid) await T.click(mid, { after: 500 });
    },
    /** THE CARDS IN ONE ROW, side by side and top-aligned, centred in the room beside the rail. A card is
        placed by its left/top in the canvas's own pixels (workspace.js), so that is what moves. */
    async arrange(list, { top = 168, gap = 44 } = {}) {
      list = list.filter((c) => c && c.isConnected);
      top = Math.max(top, T.askFoot() + 22);
      if (!list.length) return;
      const W = T.win.innerWidth;
      const railKey = [...T.doc.querySelectorAll(".wb-tools__btn")].find((b) => b.getClientRects().length && b.getBoundingClientRect().left >= 0);
      const lo = railKey ? railKey.getBoundingClientRect().right + 48 : 32, hi = W - 32;
      const rects = list.map((c) => c.getBoundingClientRect());
      const total = rects.reduce((a, r) => a + r.width, 0) + gap * (list.length - 1);
      let x = Math.max(lo, (lo + hi) / 2 - total / 2);
      list.forEach((c, i) => {
        const r = rects[i], k = r.width / (c.offsetWidth || r.width) || 1;
        c.style.transition = "left .7s cubic-bezier(.3,.7,.2,1), top .7s cubic-bezier(.3,.7,.2,1)";
        c.style.left = `${(parseFloat(c.style.left) || 0) + (x - r.left) / k}px`;
        c.style.top = `${(parseFloat(c.style.top) || 0) + (top - r.top) / k}px`;
        setTimeout(() => { c.style.transition = ""; }, 800);
        x += r.width + gap;
      });
      await wait(850);
    },
    /** THE ROW IS KEPT: a card grows wider as lines are added, so after every move the row is laid out
        again (a short slide, only when something would touch). */
    row: null,
    follow(list) { AM.row = list; return AM.arrange(list); },
    async respace() {
      const list = (AM.row || []).filter((c) => c.isConnected);
      /* a card grown past the bottom bar: the page's own Zoom out key, as a learner would press it */
      const foot = T.win.innerHeight - 96;
      if (list.some((c) => c.getBoundingClientRect().bottom > foot)) {
        const out = T.doc.querySelector("#am-zoom-out");
        if (out) { await T.click(out, { after: 500 }); await AM.arrange(list); return; }
      }
      if (list.length < 2) return;
      const rs = list.map((c) => c.getBoundingClientRect());
      /* a card that grew is touching its neighbour, or one that narrowed has left a hole */
      const off = rs.some((r, i) => i && (r.left - rs[i - 1].right < 30 || r.left - rs[i - 1].right > 90));
      if (off) await AM.arrange(list);
    },
    /** The side rail tucked away (more room for the cards) or brought back (for its tools). */
    async rail(open) {
      const tab = await T.find(() => T.doc.querySelector(".wb-tools__tab"));
      const isOpen = !!T.doc.querySelector(".wb-tools__btn") && [...T.doc.querySelectorAll(".wb-tools__btn")].some((b) => b.getClientRects().length && b.getBoundingClientRect().left >= 0);
      if (isOpen !== open) await T.click(tab, { after: 700 });
    },
    tool: (label) => T.find(() => [...T.doc.querySelectorAll(".wb-tools__btn")].find((n) => n.getAttribute("aria-label") === label)),
  };
  return AM;
}

/* ═══ A TOUR AS ONE STEP OF A PREPBOT TV FILM ═══════════════════════════════
   *"The TV should keep its design while showing our site"*. The tour plays INSIDE the TV's
   screen: the set keeps its frame, panel and stand, its curtain and title card open it and its
   practise card closes it (prepbot-tv.js openTv adds those to every film). This is the one step
   between them. prepbot-tv.js `go()` sees `run` and hands the screen over until the tour ends;
   pause, the arrows, leaving the page or turning the TV off call `stop()`, and play starts the
   tour again from the top. */
const CURSOR = `<svg viewBox="0 0 24 24"><path d="M4 2.5 L19.5 13.6 L12.4 14.6 L16.2 21.6 L13.3 23 L9.6 16 L4.6 20.6 Z" fill="#fffdf6" stroke="#14130f" stroke-width="1.4" stroke-linejoin="round"/></svg>`;

export function tourStep(id) {
  let T = null;
  return {
    once: true,      // a tour is never replayed under the steps after it
    say: "",
    show() { /* the screen is laid when the tour runs */ },
    async run(stage, { teacher }) {
      if (!document.querySelector('link[href="/tools/tour/tour.css"]')) {
        const l = document.createElement("link");
        l.rel = "stylesheet"; l.href = "/tools/tour/tour.css";
        document.head.appendChild(l);
      }
      const box = document.createElement("div");
      box.className = "tour-box";
      /* fullscreen is the TV's to take: a page in the frame that fills the screen covers PrepBot */
      box.innerHTML = `<iframe class="tour-frame" title="Prep Portal" src="about:blank" allow="fullscreen 'none'"></iframe>`
        + `<div class="tour-cover is-on"><span class="tour-cover__dots"><i></i><i></i><i></i></span><span class="tour-cover__where">Opening prepportal.com.ng</span></div>`
        + `<div class="tour-layer"><div class="tour-ask" hidden></div><div class="tour-cap" hidden></div>`
        + `<div class="tour-cursor" hidden>${CURSOR}</div></div>`;
      stage.appendChild(box);
      const screen = stage.closest(".mm-tv-screen");
      screen?.classList.add("is-touring");
      const frame = box.querySelector(".tour-frame"), layer = box.querySelector(".tour-layer");
      /* THE SITE AT ITS OWN SIZE (*"the site seemed to be zoomed in to 80% and it is showing smaller than
         normal"*): the frame is the screen's real size, unscaled, whenever the screen is at least
         1280 across; only a smaller screen lays the page out at 1280 and shrinks it to fit */
      /* *"the page seemed zoomed in to 80%. Please zoom out to 100%"*: the page is laid out 1536 wide
         (a laptop's own width) and scaled to the screen, so a 1920 recording shows it at 125%, the
         size a person sees it at 100% on their own screen, not a desktop zoomed out */
      const LAYOUT = 1280;      // 1.5x in a 1920 video (1536 was still too small: "it didnt scale up")
      const fit = () => {
        const w = box.clientWidth, h = box.clientHeight;
        if (!w || !h) return;
        const k = w / LAYOUT;
        frame.style.width = `${LAYOUT}px`;
        frame.style.height = `${h / k}px`;
        frame.style.transform = `scale(${k})`;
      };
      const watch = new ResizeObserver(fit);
      watch.observe(box);
      fit();
      T = makeTour({ stage: box, frame, layer, teacher, cards: null });
      if (typeof window !== "undefined") window.__tour = T;
      try {
        const { TOURS } = await import("./tours/index.js");
        const tour = TOURS.find((t) => t.id === id);
        await (await tour.load()).default(T);
      } finally {
        screen?.classList.remove("is-touring");
        watch.disconnect();
        if (T._unveiling) clearInterval(T._unveiling);
      }
    },
    stop() { T?.stop(); if (T?._unveiling) clearInterval(T._unveiling); document.querySelector(".mm-tv-screen.is-touring")?.classList.remove("is-touring"); },
  };
}
