/* CONTROL PANELS for the things that have been made: pedals, sticks, keys, dials and lamps.
   Each project puts together its own. A control reports by calling back; `keys` are the same
   controls from the keyboard. Nothing here knows what it is driving. */
import { click } from "./sound.js";

const el = (cls, html = "", tag = "div") => { const n = document.createElement(tag); n.className = cls; n.innerHTML = html; return n; };
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
const NS = (x, y, r, a) => [x + Math.cos(a) * r, y + Math.sin(a) * r];

/** An empty panel in `host` → { add, keys, off } */
export function panel(host, name) {
  host.innerHTML = "";
  const root = el("mk-panel"), keys = {}, stops = [];
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", name);
  host.append(root);
  root.addEventListener("contextmenu", (e) => e.preventDefault());
  const add = (n, label) => { const c = el("mk-ctl"); c.append(n); if (label) c.append(el("mk-ctl__name", label, "span")); root.append(c); return c; };
  /* a control that is held: from the finger going down to its letting go */
  const held = (n, down, moved, up) => {
    let id = null;
    n.addEventListener("pointerdown", (e) => { if (id !== null || e.button > 0) return; id = e.pointerId; n.setPointerCapture(id); e.preventDefault(); n.focus?.({ preventScroll: true }); down(e); });
    n.addEventListener("pointermove", (e) => { if (e.pointerId === id) moved?.(e); });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) n.addEventListener(t, (e) => { if (e.pointerId === id) { id = null; up(); } });
    stops.push(() => { id = null; up(); });
  };

  return {
    root, keys,
    letGo() { stops.forEach((f) => f()); },

    /** An ignition key. on(to) → false if it may not turn */
    ignition(o) {
      const b = el("mk-ign pp-plain", `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="27" fill="#17181b"/><circle cx="30" cy="30" r="24" fill="#8d949c"/><circle cx="30" cy="30" r="18" fill="#c9ced4"/><g class="mk-ign__key"><circle cx="30" cy="30" r="12" fill="#3a3d42"/><path d="M27 12h6v36h-6z" fill="#d9a441"/><path d="M27 12h6v36h-6z" fill="none" stroke="#7a5a1c"/></g></svg>`, "button");
      b.type = "button";
      const set = (on) => { b.setAttribute("aria-pressed", String(on)); b.setAttribute("aria-label", on ? o.off : o.on); b.dataset.tip = on ? o.off : o.on; };
      b.addEventListener("click", () => { click(on() ? 700 : 1100); o.turn(); });
      const on = () => b.getAttribute("aria-pressed") === "true";
      set(false);
      add(b, "key");
      if (o.key) keys[o.key] = { down: () => b.click(), up() {} };
      return { set };
    },

    /** A pedal: the further down it is pressed, the more it gives (0 to 1) */
    pedal(o) {
      const b = el(`mk-pedal mk-pedal--${o.kind} pp-plain`, "<i></i>", "button");
      let want = 0, v = 0, timer = 0;
      b.type = "button";
      b.setAttribute("aria-label", o.name);
      const go = () => { // a foot takes a moment
        v += clamp(want - v, -0.12, 0.09);
        b.style.setProperty("--down", v.toFixed(3));
        o.on(v);
        timer = v === want ? 0 : requestAnimationFrame(go);
      };
      const to = (w) => { want = w; if (!timer) timer = requestAnimationFrame(go); };
      const how = (e) => { const r = b.getBoundingClientRect(); return clamp(0.3 + ((e.clientY - r.top) / r.height) * 0.9, 0.3, 1); };
      held(b, (e) => to(how(e)), (e) => to(how(e)), () => to(0));
      add(b, o.label);
      for (const q of [].concat(o.key || [])) keys[q] = { down: () => to(1), up: () => to(0) };
      for (const q of [" ", "Enter"]) { b.addEventListener("keydown", (e) => { if (e.key === q) { e.preventDefault(); to(1); } }); b.addEventListener("keyup", (e) => { if (e.key === q) to(0); }); }
      return { set() { to(0); } };
    },

    /** A stick in a square gate that springs back to the middle. on(x, y), each −1 to 1 */
    stick(o) {
      const arrow = (d) => `<path d="${d}" fill="none" stroke="#f4f1ea" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
      const b = el("mk-stick", `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 18v64M18 50h64" stroke="#0c0d0e" stroke-width="11" stroke-linecap="round"/>${o.x === false ? "" : arrow("M12 44l-6 6 6 6M88 44l6 6-6 6")}${o.y === false ? "" : arrow("M44 12l6-6 6 6M44 88l6 6 6-6")}</svg><i></i>`);
      let x = 0, y = 0;
      b.tabIndex = 0;
      b.setAttribute("role", "application");
      b.setAttribute("aria-label", o.name);
      const set = (a, c) => { x = Math.abs(a) < 0.12 ? 0 : a; y = Math.abs(c) < 0.12 ? 0 : c; b.style.setProperty("--x", x); b.style.setProperty("--y", y); o.on(x, y); };
      const at = (e) => { const r = b.getBoundingClientRect(), k = r.width * 0.32; let a = clamp((e.clientX - r.left - r.width / 2) / k), c = clamp(-(e.clientY - r.top - r.height / 2) / k); if (Math.abs(a) > Math.abs(c) * 2) c = 0; else if (Math.abs(c) > Math.abs(a) * 2) a = 0; set(o.x === false ? 0 : a, o.y === false ? 0 : c); };
      held(b, at, at, () => set(0, 0));
      add(b, o.label);
      const way = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] };
      for (const [q, w] of Object.entries(o.keys || {})) keys[q] = { down: () => set(way[w][0] || x, way[w][1] || y), up: () => set(way[w][0] ? 0 : x, way[w][1] ? 0 : y) };
      return { set };
    },

    /** A steering wheel that comes back to straight on. on(−1 to the left … 1 to the right) */
    wheel(o) {
      const b = el("mk-wheel", `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="41" fill="none" stroke="#0c0d0e" stroke-width="14"/><circle cx="50" cy="50" r="41" fill="none" stroke="#3a3d42" stroke-width="9"/><path d="M16 48c20-8 48-8 68 0l-2 10c-14-3-21 2-25 24H43c-4-22-11-27-25-24z" fill="#54585e" stroke="#17181b" stroke-width="1.5"/><circle cx="50" cy="55" r="10" fill="#2a2c30" stroke="#868d95" stroke-width="1.5"/><path d="M46 5h8v9h-8z" fill="#ffd43b"/></svg>`);
      let want = 0, v = 0, timer = 0, from = 0;
      b.tabIndex = 0;
      b.setAttribute("role", "application");
      b.setAttribute("aria-label", o.name);
      const go = () => { v += clamp(want - v, -0.09, 0.09); b.firstChild.style.transform = `rotate(${v * 110}deg)`; o.on(v); timer = v === want ? 0 : requestAnimationFrame(go); };
      const to = (w) => { want = w; if (!timer) timer = requestAnimationFrame(go); };
      held(b, (e) => { const r = b.getBoundingClientRect(); from = e.clientX; const a = (e.clientX - r.left) / r.width - 0.5; if (Math.abs(a) > 0.22) { from -= Math.sign(a) * 34; to(Math.sign(a) * 0.6); } }, (e) => to(clamp((e.clientX - from) / 56)), () => to(0));
      add(b, o.label);
      for (const [q, w] of Object.entries(o.keys || {})) keys[q] = { down: () => to(w), up: () => { if (want === w) to(0); } };
      return { set: to };
    },

    /** Square keys, three to a row. keys: { id, icon, name, key, loud } or null for a gap; down(id), up(id) */
    keypad(o) {
      const n = el("mk-keypad");
      n.setAttribute("role", "group");
      n.setAttribute("aria-label", o.name);
      for (const q of o.keys) {
        if (!q) { n.append(el("")); continue; }
        const b = el(`mk-kkey pp-plain${q.loud ? " is-loud" : ""}`, q.icon(26), "button"), down = () => { click(q.loud ? 900 : 1500); o.down(q.id); }, up = () => o.up?.(q.id);
        b.type = "button";
        b.setAttribute("aria-label", q.name);
        b.dataset.tip = q.name;
        held(b, down, null, up);
        b.addEventListener("click", (e) => { if (e.detail === 0) { down(); up(); } }); // pressed from the keyboard
        for (const x of q.key || []) keys[x] = { down, up };
        n.append(b);
      }
      add(n, o.label);
      return n;
    },

    /** A round dial with a needle: { max, unit, step } */
    dial(o) {
      const A0 = Math.PI * 0.75, A1 = Math.PI * 2.25, at = (v) => A0 + (A1 - A0) * clamp(v / o.max, 0, 1);
      let s = "";
      for (let v = 0; v <= o.max; v += o.step / 2) { const big = v % o.step === 0, [x1, y1] = NS(50, 50, 41, at(v)), [x2, y2] = NS(50, 50, big ? 33 : 37, at(v)); s += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#f4f1ea" stroke-width="${big ? 2.4 : 1.2}"/>`; if (big) { const [x, y] = NS(50, 50, 25, at(v)); s += `<text x="${x}" y="${y}" fill="#f4f1ea" font-size="9.5" text-anchor="middle" dominant-baseline="central">${v}</text>`; } }
      const n = el("mk-dial", `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="#8d949c"/><circle cx="50" cy="50" r="45" fill="#101113"/>${s}<text x="50" y="80" fill="#9aa1a9" font-size="8" text-anchor="middle">${o.unit}</text><g class="mk-dial__hand"><path d="M48.6 50L50 12l1.4 38z" fill="#ff5a36"/></g><circle cx="50" cy="50" r="5" fill="#8d949c"/></svg>`), hand = n.querySelector("g");
      hand.style.transformOrigin = "50px 50px";
      add(n);
      let last = null;
      return { set(v) { const d = Math.round((at(v) * 180) / Math.PI + 90); if (d !== last) hand.style.transform = `rotate(${(last = d)}deg)`; } };
    },

    /** A little screen: rows of [name, reading], and a bar that goes from green to red */
    screen(o) {
      const n = el("mk-screen", o.rows.map((r) => `<p><span>${r}</span><b></b></p>`).join("") + (o.bar ? `<div class="mk-load" aria-hidden="true"><i></i></div>` : "")), b = [...n.querySelectorAll("b")], bar = n.querySelector("i");
      add(n);
      return { set(values, part = 0) { values.forEach((v, i) => { if (b[i].textContent !== String(v)) b[i].textContent = v; }); if (bar) { bar.style.width = `${clamp(part, 0, 1) * 100}%`; bar.dataset.at = part > 0.95 ? "over" : part > 0.75 ? "near" : "ok"; } } };
    },

    /** A big round push button */
    button(o) {
      const b = el("mk-push pp-plain", o.icon ? o.icon(22) : "", "button");
      b.type = "button";
      b.setAttribute("aria-label", o.name);
      b.dataset.tip = o.name;
      b.addEventListener("click", () => { click(); o.press(); });
      add(b, o.label);
      if (o.key) keys[o.key] = { down: () => b.click(), up() {} };
      return { set(ready) { b.disabled = !ready; } };
    },
  };
}
