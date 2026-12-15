/* ============================================================================
   PROMO FILMS: a page of the real site, worked by a pointer, filmed with no
   voice. Words on screen, a camera that moves, cards between the steps.
   ----------------------------------------------------------------------------
   *"make a voiceless video on how to make a cardboard truck... Text will do.
   Add effects, transitions, focus, scale, zoom"*

   The real page sits in a frame that fills a 1920 x 1080 stage. Everything
   the film adds (the pointer, the words, the cards, the camera) is drawn on
   this host page, so the page itself is never touched: events are made in
   the frame's OWN window, at the frame's own coordinates, and the camera only
   scales the frame as a picture.

   Every movement here is driven by requestAnimationFrame and the clock, never
   by CSS animations, so a render with a stepped clock
   (scripts/render-film/promo.mjs) films it frame for frame.
   ========================================================================== */

const W = 1920, H = 1080;
const ease = { io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), out: (t) => 1 - Math.pow(1 - t, 3), back: (t) => { const c = 1.70158, d = c + 1; return 1 + d * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }, lin: (t) => t };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** k from 0 to 1 over ms, each frame */
function tween(ms, fn, e = ease.io) {
  return new Promise((done) => {
    const t0 = performance.now();
    const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); fn(e(k), k); if (k < 1) requestAnimationFrame(step); else done(); };
    step();
  });
}
const lerp = (a, b, k) => a + (b - a) * k;

/* sounds: film-fx's synth, reported to the render with their moment */
let fx = null;
async function sfx(name) { try { fx ||= await import("/utils/components/workbook/film-fx.js"); fx.sfx(name); } catch { /* no sound */ } }

export function makePromo(stage) {
  const frame = stage.querySelector("iframe"), cam = stage.querySelector(".pm-cam"), layer = stage.querySelector(".pm-layer");
  const cursor = layer.querySelector(".pm-cursor"), cap = layer.querySelector(".pm-cap"), spot = layer.querySelector(".pm-spot"), bar = layer.querySelector(".pm-bar i");
  const view = { cx: W / 2, cy: H / 2, s: 1 };
  const ptr = { x: W * 0.6, y: H * 0.6, on: false, down: false };
  let focused = null; // a box in the frame, kept lit while the camera moves

  const clampView = (v) => { const s = Math.max(1, v.s), hx = W / 2 / s, hy = H / 2 / s; return { s, cx: Math.min(W - hx, Math.max(hx, v.cx)), cy: Math.min(H - hy, Math.max(hy, v.cy)) }; };
  const toStage = (x, y) => [(x - view.cx) * view.s + W / 2, (y - view.cy) * view.s + H / 2];
  function paint() {
    cam.style.transform = `translate(${W / 2 - view.cx * view.s}px, ${H / 2 - view.cy * view.s}px) scale(${view.s})`;
    const [x, y] = toStage(ptr.x, ptr.y);
    cursor.style.transform = `translate(${x}px, ${y}px) scale(${ptr.down ? 0.86 : 1})`;
    cursor.style.opacity = ptr.on ? 1 : 0;
    if (focused) { const [a, b] = toStage(focused.x, focused.y), [c, d] = toStage(focused.x + focused.w, focused.y + focused.h); spot.style.cssText = `left:${a}px;top:${b}px;width:${c - a}px;height:${d - b}px;opacity:${focused.o}`; }
  }
  (function loop() { paint(); requestAnimationFrame(loop); })();

  const P = {
    W, H, wait, tween, ease, sfx, frame, layer, view,
    get doc() { return frame.contentDocument; },
    get win() { return frame.contentWindow; },

    async load(url, ready, ms = 120000) {
      frame.src = url;
      await new Promise((r) => frame.addEventListener("load", r, { once: true }));
      const t0 = Date.now();
      while (!(await ready(P))) { if (Date.now() - t0 > ms) throw new Error(`not ready: ${url}`); await wait(100); }
    },
    async until(fn, ms = 20000, gap = 60) { const t0 = performance.now(); while (!fn()) { if (performance.now() - t0 > ms) return false; await wait(gap); } return true; },
    $: (sel) => frame.contentDocument.querySelector(sel),
    $$: (sel) => [...frame.contentDocument.querySelectorAll(sel)],
    box(el) { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; },

    /* ── the camera ── a place in the frame to look at, and how near */
    async camera(to, ms = 900, e = ease.io) {
      const from = { ...view }, goal = clampView({ ...view, ...to });
      await tween(ms, (k) => { view.cx = lerp(from.cx, goal.cx, k); view.cy = lerp(from.cy, goal.cy, k); view.s = lerp(from.s, goal.s, k); }, e);
    },
    wide: (ms = 900) => P.camera({ cx: W / 2, cy: H / 2, s: 1 }, ms),
    /** look at an element (or a point), near enough that it fills about `fill` of the height */
    async look(el, { s = null, ms = 900, dx = 0, dy = 0 } = {}) {
      const b = el.nodeType ? P.box(el) : el;
      await P.camera({ cx: b.cx + dx, cy: b.cy + dy, s: s ?? Math.min(2.2, Math.max(1.15, (H * 0.42) / Math.max(b.h, 60))) }, ms);
    },
    /** a quick push in and back, for a moment that matters */
    async punch(k = 0.06, ms = 320) { const s0 = view.s; await tween(ms / 2, (e) => { view.s = s0 * (1 + k * e); }, ease.out); await tween(ms / 2, (e) => { view.s = s0 * (1 + k * (1 - e)); }, ease.io); },
    /* ── focus: everything dimmed but one box ── */
    async focus(el, ms = 400) { const b = el ? (el.nodeType ? P.box(el) : el) : null; if (!b) { if (focused) { const f = focused; await tween(ms, (k) => { f.o = 1 - k; }); } focused = null; spot.style.opacity = 0; return; } const pad = 14; focused = { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2, o: 0 }; const f = focused; await tween(ms, (k) => { f.o = k; }); },

    /* ── the pointer ── moving it moves the page's own pointer too */
    show(on = true) { ptr.on = on; },
    fire(el, type, x, y, extra = {}) {
      const Wn = el.ownerDocument.defaultView, C = type.startsWith("pointer") ? Wn.PointerEvent : Wn.MouseEvent;
      const pressed = type === "pointerdown" || type === "mousedown" || ((type === "pointermove" || type === "mousemove") && ptr.down);
      el.dispatchEvent(new C(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: pressed ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true, view: Wn, ...extra }));
    },
    under(x, y) { return frame.contentDocument.elementFromPoint(x, y) || frame.contentDocument.body; },
    async glide(x, y, ms = 650, { target = null } = {}) {
      ptr.on = true;
      const x0 = ptr.x, y0 = ptr.y, d = Math.hypot(x - x0, y - y0);
      if (d < 1) return;
      const bend = Math.min(90, d * 0.18), nx = -(y - y0) / d, ny = (x - x0) / d; // a hand moves in a slight curve
      await tween(ms, (k) => {
        const b = Math.sin(k * Math.PI) * bend;
        ptr.x = lerp(x0, x, k) + nx * b * (ptr.down ? 0.15 : 1); ptr.y = lerp(y0, y, k) + ny * b * (ptr.down ? 0.15 : 1);
        P.fire(target || P.under(ptr.x, ptr.y), "pointermove", ptr.x, ptr.y);
      });
    },
    async ripple() {
      const [x, y] = toStage(ptr.x, ptr.y), r = document.createElement("i");
      r.className = "pm-ripple"; layer.append(r);
      await tween(420, (k) => { r.style.transform = `translate(${x}px, ${y}px) scale(${0.3 + k * 1.4})`; r.style.opacity = 1 - k; }, ease.out);
      r.remove();
    },
    /** press a button of the page: glide to it, press, let go, click */
    async click(el, { ms = 600, after = 380, sound = "tick" } = {}) {
      if (!el) throw new Error("nothing to click");
      el.scrollIntoView?.({ block: "nearest" });
      const b = P.box(el);
      await P.glide(b.cx, b.cy, ms);
      ptr.down = true; P.fire(el, "pointerdown", b.cx, b.cy); P.fire(el, "mousedown", b.cx, b.cy);
      sfx(sound); P.ripple();
      await wait(90);
      ptr.down = false; P.fire(el, "pointerup", b.cx, b.cy); P.fire(el, "mouseup", b.cx, b.cy); P.fire(el, "click", b.cx, b.cy, { detail: 1 });
      await wait(after);
    },
    /** press at a place on a canvas (or anything): down, (a drag), up */
    async press(x, y, { on = null, ms = 600, hold = 90, to = null, dragMs = 900, sound = "tick" } = {}) {
      await P.glide(x, y, ms);
      const el = on || P.under(x, y);
      ptr.down = true; P.fire(el, "pointerdown", x, y);
      if (sound) sfx(sound);
      P.ripple();
      await wait(hold);
      if (to) await P.glide(to[0], to[1], dragMs, { target: el });
      ptr.down = false; P.fire(el, "pointerup", ptr.x, ptr.y);
    },
    key(key, type = "keydown") { const Wn = frame.contentWindow; (frame.contentDocument.activeElement || frame.contentDocument.body).dispatchEvent(new Wn.KeyboardEvent(type, { key, code: key, bubbles: true, cancelable: true })); },

    /* ── words ── a caption low on the screen, typed in */
    async caption(text, { ms = 0 } = {}) {
      const was = cap.dataset.text || "";
      if (was === text) return;
      if (was) await tween(220, (k) => { cap.style.opacity = 1 - k; cap.style.transform = `translate(-50%, ${k * 18}px)`; }, ease.io);
      cap.dataset.text = text || "";
      if (!text) { cap.style.opacity = 0; return; }
      cap.innerHTML = text.split(" ").map((w) => `<span>${w}</span>`).join(" ");
      const words = [...cap.querySelectorAll("span")];
      words.forEach((w) => { w.style.opacity = 0; });
      cap.style.opacity = 1;
      await tween(260, (k) => { cap.style.transform = `translate(-50%, ${(1 - k) * 30}px)`; }, ease.out);
      const each = Math.min(70, 900 / words.length);
      for (const w of words) { w.style.opacity = 1; await wait(each); }
      if (ms) await wait(ms);
    },
    progress(k) { bar.style.transform = `scaleX(${k})`; },

    /* ── cards ── a full-screen card that comes over everything, and goes */
    card(html, cls = "") {
      const c = document.createElement("section");
      c.className = `pm-card ${cls}`;
      c.innerHTML = html;
      layer.append(c);
      return c;
    },
    /** a wipe across the screen in two colours: covered() runs while the screen is hidden */
    async wipe(covered = null, { hold = 0 } = {}) {
      const a = document.createElement("i"), b = document.createElement("i");
      a.className = "pm-wipe pm-wipe--a"; b.className = "pm-wipe pm-wipe--b";
      layer.append(a, b);
      sfx("whoosh");
      await tween(520, (k) => { a.style.transform = `translateX(${(1 - k) * 105}%) skewX(-12deg)`; b.style.transform = `translateX(${(1 - Math.max(0, k * 1.25 - 0.25)) * 105}%) skewX(-12deg)`; }, ease.io);
      if (covered) await covered();
      if (hold) await wait(hold);
      await tween(520, (k) => { b.style.transform = `translateX(${-k * 108}%) skewX(-12deg)`; a.style.transform = `translateX(${-Math.max(0, k * 1.25 - 0.25) * 108}%) skewX(-12deg)`; }, ease.io);
      a.remove(); b.remove();
    },
    async flash() { const f = document.createElement("i"); f.className = "pm-flash"; layer.append(f); await tween(380, (k) => { f.style.opacity = 1 - k; }, ease.out); f.remove(); },
  };
  return P;
}
