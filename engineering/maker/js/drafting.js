/* Marking out: the instruments that lie on the card, and what the pencil, the compass, the
   rubber and the tape do. The maker decides where every line goes; the bench only makes the
   strokes. What the lines add up to is draft.js's to say. */
import { CARD } from "./cut.js";
import { anchors, check, lengthOf, perfect, posed, samples, thin, SHEET } from "./draft.js";
import { outlinesOf, foldsOf } from "./cut.js";
import { rub, click } from "./sound.js";

const hyp = Math.hypot, r2 = (v) => Math.round(v * 100) / 100, tenth = (v) => Math.round(v * 10) / 10;
export const INSTRUMENTS = ["ruler", "set45", "set60", "protractor", "french"];
export const DRAW_TOOLS = ["hand", "pencil", "marker", "compass", "eraser", "tape"];
const NAMES = { ruler: "ruler", set45: "45° set square", set60: "30° and 60° set square", protractor: "protractor", french: "French curve" };
const HOME = { ruler: [0, -4.2, 0], set45: [4.5, 1.5, 0], set60: [-5.5, 1, 0], protractor: [0, 1, 0], french: [0, 1.5, 0] };

/** s along a line of points → the point there; and the other way round */
function along(pts, s) {
  for (let i = 1; i < pts.length; i++) { const L = hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (s <= L || i === pts.length - 1) { const k = L ? Math.min(1, s / L) : 0; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; } s -= L; }
  return pts[0];
}
function nearest(pts, q) {
  let best = { d: 1e9, s: 0 }, s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = hyp(b[0] - a[0], b[1] - a[1]) || 1e-9, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (L * L))), d = hyp(a[0] + (b[0] - a[0]) * t - q[0], a[1] + (b[1] - a[1]) * t - q[1]);
    if (d < best.d) best = { d, s: s + t * L };
    s += L;
  }
  return best;
}
const within = (poly, [x, z]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > z) !== (poly[j][1] > z) && x < ((poly[j][0] - poly[i][0]) * (z - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c; return c; };

/* k: { T, V, B, stage, say, keep, finish, redrawCard, move(secs, go, end), strokes() } */
export function createDrafting(k) {

  const out = {}; // which instruments lie on the card: id → { x, z, a, node, shape }
  let sheet = null, piece = null, temp = null, bad = [], tape = null, ghost = false, pass = null, checking = 0, drew = false, tapeMarks = [], lens = null;

  const strokes = () => k.strokes();
  const paint = () => {
    sheet?.draw({ strokes: temp ? [...strokes(), temp] : strokes(), bad, tape, tapeMarks, ...k.extra(), ghost: ghost && piece ? (piece.free ? [samples(perfect(piece)[0]), samples(perfect(piece)[1])] : [...outlinesOf(piece).map((l) => [...l, l[0]]), ...foldsOf(piece)]) : null });
    k.stage.wake();
  };
  const toLocal = (o, p) => { const [x, z] = posed([[p[0] - o.x, p[1] - o.z]], { x: 0, z: 0, a: -o.a })[0]; return [x, z]; };
  const toSheet = (o, p) => posed([p], o)[0];
  const seat = (o) => { o.node.position = k.V(o.x, 0.14 + CARD + 0.03, o.z); o.node.rotation.y = -o.a; k.stage.wake(); };
  function lay(id, on) {
    if (!on) { out[id]?.node.dispose(false, false); if (out[id]) HOME[id] = [out[id].x, out[id].z, out[id].a]; delete out[id]; k.stage.wake(); return; }
    const shape = k.T.instrument(id, k.floor()), [x, z, a] = HOME[id];
    out[id] = { id, x, z, a, node: shape.node, shape };
    seat(out[id]);
    k.stage.cast(shape.node);
    pins(out[id]);
  }

  /* ── marks made on an instrument: they go about with it, and the pencil stops at them ── */
  const marksOf = (id) => (id === "tape" ? tapeMarks : (k.marks()[id] ||= []));
  const spot = (e, s) => along(e.pts, e.ring ? ((s % e.length) + e.length) % e.length : s);
  function pins(o) {
    for (const n of o.pins || []) n.dispose(false, false);
    const c = o.shape.outline.reduce((m, p) => [m[0] + p[0] / o.shape.outline.length, m[1] + p[1] / o.shape.outline.length], [0, 0]), red = k.T.mat("#e8590c", { rough: 0.35 });
    o.pins = marksOf(o.id).map(({ e, s }) => {
      const edge = o.shape.edges[e], p = spot(edge, s), q = spot(edge, edge.ring ? s + 0.05 : Math.min(edge.length, s + 0.05)), r = spot(edge, edge.ring ? s - 0.05 : Math.max(0, s - 0.05)), L = hyp(q[0] - r[0], q[1] - r[1]) || 1;
      let v = [-(q[1] - r[1]) / L, (q[0] - r[0]) / L];
      if ((c[0] - p[0]) * v[0] + (c[1] - p[1]) * v[1] < 0) v = v.map((x) => -x);
      const n = k.T.group("pin", o.node, k.V(p[0], 0.2, p[1]));
      n.rotation.y = Math.atan2(v[0], v[1]);
      k.T.box(0.07, 0.03, 0.95, k.V(0, 0, 0.47), red, n, null).isPickable = false;
      const tip = k.T.cyl(0.34, 0.05, k.V(0, 0.01, -0.12), red, n, null, undefined, 20);
      tip.isPickable = false;
      return n;
    });
    k.stage.wake();
  }
  /* the tape is an edge to draw along as well, while it is out */
  const tapeEdge = () => { if (!tape) return null; const [a, b] = tape, L = hyp(b[0] - a[0], b[1] - a[1]); return L < 0.3 ? null : { id: "tape", x: a[0], z: a[1], a: Math.atan2(b[1] - a[1], b[0] - a[0]), shape: { edges: [tapeLine(L)] } }; };
  let blade = null; // (the same edge each time it is asked for, so that marks can be told apart)
  const tapeLine = (L) => { if (!blade || blade.length !== L) blade = { pts: [[0, 0], [L, 0]], length: L, zero: 0, step: 0.1 }; return blade; };
  /* everything worth stopping at: on the card, on the instruments, on the tape */
  const points = () => { const t = tapeEdge(), on = Object.values(out).flatMap((o) => marksOf(o.id).map((m) => toSheet(o, spot(o.shape.edges[m.e], m.s)))); return [...anchors(strokes()), ...on, ...(t ? [tape[0], tape[1], ...tapeMarks.map((m) => toSheet(t, [m.s, 0]))] : [])]; };
  const see = (at, text) => { lens = { at, text }; };

  /* what the pencil would run along at p: the nearest edge of anything on the card */
  function edgeAt(p, reach) {
    let best = null;
    for (const o of [...Object.values(out), tapeEdge()].filter(Boolean)) {
      const q = toLocal(o, p);
      for (const e of o.shape.edges) { const n = nearest(e.pts, q); if (n.d < reach && (!best || n.d < best.d)) best = { ...n, o, e }; }
    }
    return best;
  }
  const bodyAt = (p) => Object.values(out).reverse().find((o) => within(o.shape.outline, toLocal(o, p)));
  const knobAt = (p) => Object.values(out).find((o) => { const q = toLocal(o, p); return hyp(q[0] - o.shape.knob[0], q[1] - o.shape.knob[1]) < 0.75; });

  /* the place along an edge the pencil really starts or stops: at a mark on the card if there is one near, or on the scale */
  function settle(h, s) {
    const mark = marksOf(h.o.id).filter((m) => h.o.shape.edges[m.e] === h.e && Math.abs(m.s - s) < (h.e.degrees ? 0.3 : 0.35)).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s))[0];
    if (mark) return mark.s;
    for (const a of anchors(strokes())) { const n = nearest(h.e.pts, toLocal(h.o, a)); if (n.d < 0.16 && Math.abs(n.s - s) < 0.26) return n.s; }
    if (h.e.step) return Math.max(0, Math.min(h.e.length, h.e.zero + Math.round((s - h.e.zero) / h.e.step) * h.e.step));
    return s;
  }
  const snapTo = (p, reach = 0.3) => { let best = null; for (const a of points()) { const d = hyp(a[0] - p[0], a[1] - p[1]); if (d < reach && (!best || d < best.d)) best = { d, a }; } return best ? best.a : null; };
  const fine = (h, s) => { const e = h.e; if (e.step === undefined) return s; return Math.max(0, Math.min(e.length, e.zero + Math.round((s - e.zero) / e.step) * e.step)); };
  const reading = (h, s) => (h.e.zero === undefined ? "that place" : h.e.degrees ? `${Math.round((s - h.e.zero) / h.e.step)}°` : `${tenth(Math.abs(s - h.e.zero))} cm`);

  function add(s) {
    strokes().push(s);
    bad = [];
    k.keep();
    paint();
    k.redrawCard();
    clearTimeout(checking);
    checking = setTimeout(() => look(true), 250);
  }
  /** Does it match the plan? quiet: only speak up if it does. */
  function look(quiet = false) {
    if (!sheet || !piece || (quiet && pass)) return;
    const r = check(k.uncut(), piece);
    bad = quiet ? [] : r.bad || [];
    paint();
    if (r.ok) { if (quiet && drew) return; drew = true; return k.say(`It matches the plan, ${r.neat > 0.8 ? "to the millimetre" : "near enough"}. Take the knife or the scissors and cut it out.`, "good"); }
    if (!quiet) k.say(r.why, "warn");
  }

  return {
    begin(sh, p) { sheet = sh; piece = p; temp = null; tape = null; tapeMarks = []; lens = null; bad = []; ghost = false; drew = false; pass = null; for (const id of Object.keys(out)) { out[id].node.dispose(false, false); const { x, z, a } = out[id]; HOME[id] = [x, z, a]; delete out[id]; lay(id, true); } paint(); },
    end() { clearTimeout(checking); pass = null; sheet = null; piece = null; for (const id of Object.keys(out)) { HOME[id] = [out[id].x, out[id].z, out[id].a]; out[id].node.dispose(false, false); out[id].gone = true; } },
    /* the instruments come back with the next thing to draw */
    isOut: (id) => !!out[id],
    toggle(id) {
      if (out[id]) { lay(id, false); return k.say(`The ${NAMES[id]} is put away.`); }
      lay(id, true);
      click(900);
      k.say(id === "protractor" ? "The protractor is on the card. Drag it so that its middle mark is on the corner; the pencil near its edge marks the angle." : id === "french" ? "The French curve is on the card. Drag it about, turn it by its orange knob, and run the pencil along any part of its edge." : `The ${NAMES[id]} is on the card. Drag it into place, turn it by its orange knob, and run the pencil along its edge.`);
    },
    /** Has the finger got hold of an instrument here? */
    grips: (p) => !!(knobAt(p) || bodyAt(p)),
    /** What the glass should be held over: { at, text } or null. p: the pointer, when nothing is being done */
    focus(p, tool) {
      if (pass) return lens;
      const h = p && ["pencil", "marker", "tape", "compass"].includes(tool) && edgeAt(p, tool === "marker" ? 1.2 : 0.5);
      if (!h || h.e.zero === undefined) return null;
      const s = tool === "marker" ? fine(h, h.s) : settle(h, h.s);
      return { at: toSheet(h.o, along(h.e.pts, s)), text: reading(h, s) };
    },
    get shown() { return { strokes: temp ? [...strokes(), temp] : strokes(), objs: Object.values(out).map((o) => ({ x: o.x, z: o.z, a: o.a, shape: o.shape, marks: marksOf(o.id).map((m) => ({ ...m, at: spot(o.shape.edges[m.e], m.s) })) })), tape: tape && { a: tape[0], b: tape[1], marks: tapeMarks.map((m) => m.s) } }; },
    /** The marks have been changed from outside (taken back). */
    repin: () => Object.values(out).forEach(pins),
    look, paint, plan(p) { piece = p; ghost = false; bad = []; drew = false; paint(); },
    get ghost() { return ghost; },
    showGhost() { ghost = !ghost; paint(); k.say(ghost ? "A faint copy of the plan is on the card. Line your ruler up with it, and draw the lines yourself." : "The faint plan is off."); },
    undo() { if (!strokes().length) return k.say("There is nothing to take back."); strokes().pop(); bad = []; k.keep(); paint(); k.redrawCard(); k.say("The last mark is rubbed out."); },
    clear() { strokes().length = 0; bad = []; k.keep(); paint(); k.redrawCard(); },

    /** The finger goes down at p = [x, z]. Returns true if it took hold of something. */
    down(p, tool, touch) {
      const reach = touch ? 0.75 : 0.5, knob = knobAt(p);
      bad = [];
      if (knob) { const o = knob, c = toSheet(o, o.shape.pivot), from = Math.atan2(p[1] - c[1], p[0] - c[0]); pass = { what: "turn", o, c, from, a0: o.a }; return true; }
      const body = bodyAt(p), edge = edgeAt(p, reach);
      if (body && (tool === "hand" || ((tool === "pencil" || tool === "eraser") && !edge))) { pass = { what: "move", o: body, dx: p[0] - body.x, dz: p[1] - body.z }; return true; }
      if (tool === "pencil") {
        if (edge) { const s = settle(edge, edge.s); pass = { what: "rule", h: edge, s0: s, s1: s, last: edge.s, turn: 0, at: performance.now() }; return true; }
        pass = { what: "free", p: [snapTo(p) || p], at: performance.now() };
        return true;
      }
      if (tool === "marker") {
        const h = edgeAt(p, touch ? 1.6 : 1.2);
        if (!h) { k.say(Object.keys(out).length || tape ? "Press on the edge of the ruler, the set square, the protractor or the tape to mark it." : "Put a ruler on the card first, or lay the tape. Then mark it where you want to stop.", "warn"); return false; }
        const list = marksOf(h.o.id), e = h.o.shape.edges.indexOf(h.e), old = list.find((m) => m.e === e && Math.abs(m.s - h.s) < 0.2), m = old || { e, s: fine(h, h.s) };
        if (!old) list.push(m);
        pass = { what: "mark", h, m, old: !!old, from: p };
        this.marked();
        return true;
      }
      if (tool === "compass") { const c = snapTo(p) || [tenth(p[0]), tenth(p[1])]; pass = { what: "compass", c, r: 0, a: 0 }; k.T.compassSet(pass.c, 0.4, 0); return true; }
      if (tool === "eraser") { pass = { what: "rub" }; this.rub(p); return true; }
      if (tool === "tape") { pass = { what: "tape", a: snapTo(p, 0.4) || p.map(r2) }; tape = null; tapeMarks = []; return true; }
      if (tool === "hand") k.say("Pick up the pencil to draw, or drag an instrument about.");
      return false;
    },
    marked() {
      const { h, m } = pass;
      see(toSheet(h.o, spot(h.e, m.s)), reading(h, m.s));
      if (h.o.id === "tape") paint(); else pins(out[h.o.id]);
    },
    rub(p) {
      const list = strokes();
      let best = null;
      list.forEach((s, i) => { for (const q of s.t === "dot" ? [s.c] : samples(s, 0.15)) { const d = hyp(q[0] - p[0], q[1] - p[1]); if (d < 0.35 && (!best || d < best.d)) best = { d, i }; } });
      if (!best) return;
      list.splice(best.i, 1);
      rub("pencil", 0.18);
      k.keep();
      paint();
      k.redrawCard();
    },
    move(p) {
      if (!pass) return;
      const q = pass;
      if (q.what === "mark") {
        if (hyp(p[0] - q.from[0], p[1] - q.from[1]) > 0.08) q.moved = true;
        if (!q.moved) return;
        q.m.s = fine(q.h, nearest(q.h.e.pts, toLocal(q.h.o, p)).s);
        this.marked();
        return k.say(`The mark is at ${reading(q.h, q.m.s)}.`);
      }
      if (q.what === "turn") {
        const a = q.a0 + Math.atan2(p[1] - q.c[1], p[0] - q.c[0]) - q.from, quarter = Math.PI / 12, ways = [Math.round(a / quarter) * quarter];
        for (const s of strokes()) if (s.t === "line") { const w = Math.atan2(s.p[1][1] - s.p[0][1], s.p[1][0] - s.p[0][0]); for (const e of q.o.shape.edges) if (e.pts.length === 2) for (const half of [0, Math.PI]) { const own = Math.atan2(e.pts[1][1] - e.pts[0][1], e.pts[1][0] - e.pts[0][0]); let v = w + half - own; v += Math.round((a - v) / (2 * Math.PI)) * 2 * Math.PI; ways.push(v); } }
        const near = ways.reduce((b, v) => (Math.abs(v - a) < Math.abs(b - a) ? v : b));
        q.o.a = Math.abs(near - a) < 0.05 ? near : a;
        const piv = posed([q.o.shape.pivot], { x: 0, z: 0, a: q.o.a })[0];
        q.o.x = q.c[0] - piv[0]; q.o.z = q.c[1] - piv[1];
        seat(q.o);
        const deg = ((Math.round((q.o.a * 180) / Math.PI) % 180) + 180) % 180;
        return k.say(`Turned to ${deg}°.`);
      }
      if (q.what === "move") {
        const o = q.o;
        o.x = Math.max(-13, Math.min(13, p[0] - q.dx)); o.z = Math.max(-11, Math.min(11, p[1] - q.dz));
        // an edge comes to rest against a mark, and then its zero against one too
        const marks = anchors(strokes());
        let best = null;
        lens = null;
        for (const e of o.shape.edges) if (e.pts.length === 2) for (const m of marks) {
          const l = toLocal(o, m), [a, b] = e.pts, L = hyp(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], off = (l[0] - a[0]) * -u[1] + (l[1] - a[1]) * u[0], s = (l[0] - a[0]) * u[0] + (l[1] - a[1]) * u[1];
          if (Math.abs(off) < 0.26 && s > -0.3 && s < L + 0.3 && (!best || Math.abs(off) < Math.abs(best.off))) best = { off, u, e, a, m };
        }
        if (best) {
          const d = posed([[-best.u[1] * best.off, best.u[0] * best.off]], { x: 0, z: 0, a: o.a })[0];
          o.x += d[0]; o.z += d[1];
          if (best.e.zero !== undefined) { let slip = null; for (const m of marks) { const l = toLocal(o, m), n = nearest(best.e.pts, l); if (n.d < 0.06) { const v = n.s - best.e.zero; if (Math.abs(v) < 0.26 && (slip === null || Math.abs(v) < Math.abs(slip))) slip = v; } } if (slip !== null) { const e = posed([[best.u[0] * slip, best.u[1] * slip]], { x: 0, z: 0, a: o.a })[0]; o.x += e[0]; o.z += e[1]; } }
          if (best.e.zero !== undefined) see(best.m, reading({ e: best.e }, nearest(best.e.pts, toLocal(o, best.m)).s));
        }
        return seat(o);
      }
      if (q.what === "rule") {
        const n = nearest(q.h.e.pts, toLocal(q.h.o, p));
        if (q.h.e.ring) { // round and round: keep count of which way it went
          let d = n.s - q.last;
          if (d > q.h.e.length / 2) d -= q.h.e.length; else if (d < -q.h.e.length / 2) d += q.h.e.length;
          q.last = n.s;
          q.raw = Math.max(q.s0 - q.h.e.length, Math.min(q.s0 + q.h.e.length, (q.raw ?? q.s1) + d));
          const L = q.h.e.length, stop = marksOf(q.h.o.id).filter((m) => q.h.o.shape.edges[m.e] === q.h.e).map((m) => m.s + Math.round((q.raw - m.s) / L) * L).find((s) => Math.abs(s - q.raw) < 0.3);
          q.s1 = stop ?? q.raw;
        } else q.s1 = settle(q.h, n.s);
        temp = this.ruled(q);
        see(toSheet(q.h.o, spot(q.h.e, q.s1)), q.h.e.zero === undefined ? `${tenth(Math.abs(q.s1 - q.s0))} cm` : reading(q.h, q.s1));
        k.T.held?.(...(temp ? (temp.p[temp.p.length - 1]) : p));
        paint();
        return k.say(q.h.e.degrees ? `From ${reading(q.h, q.s0)} round to ${reading(q.h, q.s1)}.` : q.h.e.zero === undefined ? `${tenth(Math.abs(q.s1 - q.s0))} cm along the curve.` : `${tenth(Math.abs(q.s1 - q.s0))} cm long: from ${reading(q.h, q.s0)} to ${reading(q.h, q.s1)} on the scale.`);
      }
      if (q.what === "free") { const l = q.p[q.p.length - 1]; if (hyp(p[0] - l[0], p[1] - l[1]) > 0.1) { q.p.push([r2(p[0]), r2(p[1])]); temp = { t: "path", p: q.p }; paint(); } return; }
      if (q.what === "compass") { const to = snapTo(p, 0.22); q.r = to ? r2(hyp(to[0] - q.c[0], to[1] - q.c[1])) : tenth(hyp(p[0] - q.c[0], p[1] - q.c[1])); see(to || p, `${q.r} cm`); q.a = Math.atan2(p[1] - q.c[1], p[0] - q.c[0]); k.T.compassSet(q.c, Math.max(0.4, q.r), q.a); k.stage.wake(); return k.say(`The compass is open ${q.r} cm. Let go and it swings round.`); }
      if (q.what === "rub") return this.rub(p);
      if (q.what === "tape") { let b = snapTo(p, 0.3); if (!b) { const L = hyp(p[0] - q.a[0], p[1] - q.a[1]) || 1, n = tenth(L); b = [q.a[0] + ((p[0] - q.a[0]) / L) * n, q.a[1] + ((p[1] - q.a[1]) / L) * n]; } tape = [q.a, b]; see(b, `${tenth(hyp(b[0] - q.a[0], b[1] - q.a[1]))} cm`); paint(); return k.say(`The tape says ${tenth(hyp(b[0] - q.a[0], b[1] - q.a[1]))} cm.`); }
    },
    ruled(q) {
      if (Math.abs(q.s1 - q.s0) < 0.05) return null;
      const e = q.h.e, n = e.pts.length === 2 ? 1 : Math.max(2, Math.ceil(Math.abs(q.s1 - q.s0) / 0.22));
      const p = Array.from({ length: n + 1 }, (_, i) => { const s = q.s0 + ((q.s1 - q.s0) * i) / n; return toSheet(q.h.o, along(e.pts, e.ring ? ((s % e.length) + e.length) % e.length : s)).map(r2); });
      return n === 1 ? { t: "line", p } : { t: "path", curve: true, p };
    },
    up() {
      const q = pass;
      pass = null;
      temp = null;
      lens = null;
      if (!q || !sheet) return;
      if (q.what === "mark") {
        const list = marksOf(q.h.o.id), wiped = q.old && !q.moved;
        if (wiped) list.splice(list.indexOf(q.m), 1); else { const twin = list.findIndex((m) => m !== q.m && m.e === q.m.e && Math.abs(m.s - q.m.s) < 0.04); if (twin >= 0) list.splice(twin, 1); }
        click(1500);
        k.keep();
        if (q.h.o.id === "tape") paint(); else pins(out[q.h.o.id]);
        return k.say(wiped ? "That mark is wiped off." : `Marked at ${reading(q.h, q.m.s)}. The pencil stops there by itself. Press a mark again to wipe it off.`, "good");
      }
      if (q.what === "tape") {
        const L = tape ? hyp(tape[1][0] - tape[0][0], tape[1][1] - tape[0][1]) : 0;
        if (L < 0.3) tape = null;
        paint();
        return k.say(tape ? `${tenth(L)} cm. The tape stays out: mark it, or run the pencil along it. Tap with it to roll it up.` : "The tape is rolled up.", tape ? "good" : undefined);
      }
      if (q.what === "rule") {
        const s = this.ruled(q);
        if (s && lengthOf(s.p) >= 0.2) { rub("pencil", Math.min(0.5, 0.12 + lengthOf(s.p) / 30)); return add(s); }
        const c = toSheet(q.h.o, along(q.h.e.pts, q.s0)).map(r2); // just a touch: a mark to measure from
        rub("pencil", 0.08);
        add({ t: "dot", c });
        return k.say(q.h.e.zero === undefined ? "A mark on the curve." : `A mark at ${reading(q.h, q.s0)}.`);
      }
      if (q.what === "free") {
        if (q.p.length < 3 && lengthOf(q.p) < 0.4) { rub("pencil", 0.08); return add({ t: "dot", c: q.p[0].map(r2) }); }
        const end = snapTo(q.p[q.p.length - 1]);
        if (end) q.p.push(end);
        rub("pencil", 0.25);
        return add({ t: "path", p: thin(q.p.map((v) => v.map(r2)), 0.03) });
      }
      if (q.what === "compass") {
        if (q.r < 0.4) { k.T.compassSet(null); paint(); return k.say("Press where the needle goes, then drag outward to open the compass.", "warn"); }
        const secs = 0.5 + q.r * 0.16;
        rub("pencil", secs);
        k.busy(true);
        return k.move(secs, (t) => {
          const a = q.a + t * Math.PI * 2, n = Math.max(2, Math.ceil(t * 60));
          temp = { t: "path", p: Array.from({ length: n + 1 }, (_, i) => [q.c[0] + Math.cos(q.a + (i / n) * t * Math.PI * 2) * q.r, q.c[1] + Math.sin(q.a + (i / n) * t * Math.PI * 2) * q.r]) };
          k.T.compassSet(q.c, q.r, a);
          paint();
        }, () => { temp = null; k.busy(false); k.T.compassSet(null); add({ t: "circle", c: q.c.map(r2), r: q.r }); k.say(`A circle with a radius of ${q.r} cm.`); });
      }
      paint();
    },
  };
}
export { SHEET };
