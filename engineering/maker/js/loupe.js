/* THE MAGNIFYING GLASS: what is under the pencil, much bigger, with every millimetre of the
   scale drawn clean and the reading written under it. Lengths are centimetres. */
import { posed, samples } from "./draft.js";
import { STUFF } from "./cut.js";

const SIZE = 184, PX = 64, INK = "#14233a", MARK = "#e8590c";
export function createLoupe(host) {
  const c = document.createElement("canvas"), d = Math.min(2, window.devicePixelRatio || 1), g = c.getContext("2d");
  c.className = "mk-glass";
  c.width = c.height = SIZE * d;
  c.hidden = true;
  c.setAttribute("aria-hidden", "true");
  host.append(c);

  /* at: the place looked at; e: the pointer; text: the reading;
     objs: instruments { x, z, a, shape, marks: [{ e, s, at }] }; tape: { a, b, marks: [s] } */
  function show(e, { at, text, strokes = [], cuts = [], gone = [], objs = [], tape = null, stuff = "carton" }) {
    const X = (p) => (p[0] - at[0]) * PX, Y = (p) => (at[1] - p[1]) * PX, near = (p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < 2.2;
    const follow = (l) => { g.beginPath(); l.forEach((p, i) => (i ? g.lineTo(X(p), Y(p)) : g.moveTo(X(p), Y(p)))); };
    const line = (a, b, w, style = INK) => { g.strokeStyle = style; g.lineWidth = w; g.beginPath(); g.moveTo(X(a), Y(a)); g.lineTo(X(b), Y(b)); g.stroke(); };
    const word = (t, p, size) => { g.fillStyle = INK; g.font = `700 ${size}px "JetBrains Mono", monospace`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, X(p), Y(p)); };
    const arrow = (p, v) => { const w = [-v[1], v[0]], q = (k, s) => [p[0] + v[0] * k + w[0] * s, p[1] + v[1] * k + w[1] * s]; line(p, q(0.9, 0), 2.6, MARK); follow([q(0, 0), q(-0.22, 0.13), q(-0.22, -0.13)]); g.closePath(); g.fillStyle = MARK; g.fill(); };
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, SIZE, SIZE);
    g.save();
    g.beginPath(); g.arc(SIZE / 2, SIZE / 2, SIZE / 2, 0, 7); g.clip();
    g.fillStyle = STUFF[stuff]?.face || "#a9845c"; g.fillRect(0, 0, SIZE, SIZE);
    g.translate(SIZE / 2, SIZE / 2 - 12);
    g.lineCap = "round"; g.lineJoin = "round";
    for (const l of gone) { follow(l); g.closePath(); g.fillStyle = "#1f7a5c"; g.fill(); }
    for (const s of strokes) {
      if (s.t === "dot") { g.fillStyle = "#211f1e"; g.beginPath(); g.arc(X(s.c), Y(s.c), 5, 0, 7); g.fill(); continue; }
      const l = samples(s, s.t === "line" ? 9 : 0.1);
      if (s.t === "circle") l.push(l[0]);
      follow(l); g.strokeStyle = "rgba(40,37,35,0.8)"; g.lineWidth = 4; g.stroke();
    }
    for (const l of cuts) { follow(l); g.strokeStyle = "#140c06"; g.lineWidth = 6; g.stroke(); }

    for (const o of objs) {
      const to = (p) => posed([p], o)[0], { outline, edges, name } = o.shape, mid = outline.reduce((m, p) => [m[0] + p[0] / outline.length, m[1] + p[1] / outline.length], [0, 0]), zero = to([0, 0]);
      const turned = (v) => { const p = to(v); return [p[0] - zero[0], p[1] - zero[1]]; };
      follow(outline.map(to)); g.closePath(); g.fillStyle = "rgba(240,248,252,0.72)"; g.fill(); g.strokeStyle = "#7b919c"; g.lineWidth = 2; g.stroke();
      edges.forEach((e, k) => {
        const inward = (s) => { // the place, and the way in from the edge
          if (e.degrees) { const a = (((s - e.zero) / e.step) * Math.PI) / 180, r = e.length / Math.PI; return [[Math.cos(a) * r, Math.sin(a) * r], [-Math.cos(a), -Math.sin(a)]]; }
          const [a, b] = e.pts, u = [(b[0] - a[0]) / e.length, (b[1] - a[1]) / e.length], v = [-u[1], u[0]], side = (mid[0] - a[0]) * v[0] + (mid[1] - a[1]) * v[1] < 0 ? -1 : 1;
          return [[a[0] + u[0] * s, a[1] + u[1] * s], [v[0] * side, v[1] * side]];
        };
        if (!e.ring && !(name && k === 2)) {
          const n = e.degrees ? 180 : Math.floor((e.length - e.zero) * 10 - (name ? 8 : 3.9));
          for (let i = 0; i <= n; i++) {
            const [p, v] = inward(e.zero + i * e.step), P = to(p);
            if (!near(P)) continue;
            const w = turned(v), deep = i % 10 ? (i % 5 ? 0.24 : 0.38) : 0.52;
            line(P, [P[0] + w[0] * deep, P[1] + w[1] * deep], i % 10 ? 1.3 : 2.6);
            if (i % 10 === 0 && (i || !name)) word(String(e.degrees ? i : i / 10), [P[0] + w[0] * 0.76, P[1] + w[1] * 0.76], e.degrees ? 14 : 18);
          }
        }
        for (const m of o.marks || []) if (m.e === k) {
          if (e.ring) { const p = to(m.at); g.fillStyle = MARK; g.beginPath(); g.arc(X(p), Y(p), 6, 0, 7); g.fill(); } else { const [p, v] = inward(m.s); arrow(to(p), turned(v)); }
        }
      });
    }
    if (tape) {
      const { a, b, marks = [] } = tape, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], v = [u[1], -u[0]], q = (s, k) => [a[0] + u[0] * s + v[0] * k, a[1] + u[1] * s + v[1] * k];
      follow([q(0, 0), q(L, 0), q(L, 0.72), q(0, 0.72)]); g.closePath(); g.fillStyle = "rgba(255,212,59,0.94)"; g.fill(); line(q(0, -0.08), q(0, 0.8), 6, "#868e96");
      for (let i = 0; i <= L * 10 + 0.01; i++) { const p = q(i / 10, 0); if (!near(p)) continue; line(p, q(i / 10, i % 10 ? (i % 5 ? 0.16 : 0.24) : 0.32), i % 10 ? 1.3 : 2.6); if (i && i % 10 === 0) word(String(i / 10), q(i / 10, 0.52), 17); }
      for (const s of marks) arrow(q(s, 0), v);
    }
    // the very place
    g.strokeStyle = "#d62828"; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 7, 0, 7);
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x * 4, y * 4); g.lineTo(x * 15, y * 15); }
    g.stroke();
    g.setTransform(d, 0, 0, d, 0, 0);
    g.fillStyle = "#2a2723"; g.fillRect(0, SIZE - 40, SIZE, 40);
    g.fillStyle = "#fffdf7"; g.font = '700 15px "JetBrains Mono", monospace'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text || "", SIZE / 2, SIZE - 25);
    g.restore();
    // over the pointer, and clear of it: a finger hides what is under it
    const x = Math.max(8, Math.min(window.innerWidth - SIZE - 20, e.clientX - SIZE / 2 + (e.pointerType === "touch" ? 0 : 124))), y = e.clientY - SIZE - 40;
    c.style.left = `${x}px`;
    c.style.top = `${y < 8 ? Math.min(window.innerHeight - SIZE - 20, e.clientY + 54) : y}px`;
    c.hidden = false;
  }
  return { show, hide: () => { c.hidden = true; } };
}
