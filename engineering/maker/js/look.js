/* From the things on the table (world.js) to what is seen: each thing in its place, the glue,
   screws and bolts between them, the wires and the string. The bench and the picture maps are
   both drawn with it, so a map always looks like what will be built. */
import { KINDS, holesOf, nameOf, out, overPulley, turn } from "./world.js";
import { isTape } from "./tapes.js";

export function createLook(stage, T) {
  const { B, V } = stage, v3 = (a) => V(a[0], a[1], a[2]), of = (w, id) => w.items.find((t) => t.id === id);
  const seat = (node, t) => { node.position = v3(t.p); node.rotationQuaternion = new B.Quaternion(...t.q); };
  const unpick = (n) => { n.isPickable = false; n.getChildMeshes().forEach((m) => { m.isPickable = false; }); return n; };

  /** Glue, screws and bolts, hung on the things they are in. node(id) gives a thing's node. */
  function joints(w, node, show = () => true) {
    const made = [];
    for (const j of w.joints) {
      const a = of(w, j.a), on = a && show(j.a) && show(j.b) && node(j.a);
      if (!on) continue;
      for (const [i, at] of j.at.entries()) {
        if (isTape(j.k)) { if (j.strips?.[i]) made.push(unpick(T.strip(j.k, j.strips[i], on))); continue; }
        const n = j.k === "glue" ? T.blob(v3(at), on) : j.k === "screw" ? T.screw(on, null) : T.bolt(on, null);
        n.position = v3(at);
        if (j.k === "screw" && a.kind === "card" && turn(a.q, [0, 1, 0])[1] < -0.5) n.rotation.x = Math.PI;
        if (j.k === "bolt") { const up = turn([-a.q[0], -a.q[1], -a.q[2], a.q[3]], holesOf(a)[0]?.d || [0, 1, 0])[1] * turn(a.q, [0, 1, 0])[1]; n.position = v3(at.map((x, i) => (i === 1 ? x + (up < 0 ? -0.35 : 0.35) : x))); if (up < 0) n.rotation.x = Math.PI; n.scaling.setAll(0.8); }
        unpick(n);
        made.push(n);
      }
    }
    return made;
  }

  /** Where a terminal is on the table, and which way is away from what its part stands on. */
  const term = (w, [id, name]) => { const t = of(w, id); return t?.p ? { at: out(t, KINDS[t.kind].terms[name][1]), up: turn(t.q, [0, 1, 0]) } : null; };
  /* a wire: an end is on a terminal, or lies on the table; bare copper shows where it has been stripped */
  function wire(w, t, parent, i = 0, meta = { id: t.id }) {
    const n = T.group("wire", parent), ends = t.ends.map((e) => (e.t ? term(w, e.t) : { at: e.p, up: [0, 1, 0], loose: true }));
    if (ends.some((e) => !e)) return n;
    const [a, b] = ends.map((e) => v3(e.at)), up = V(ends[0].up[0] + ends[1].up[0], ends[0].up[1] + ends[1].up[1], ends[0].up[2] + ends[1].up[2]), way = up.length() < 0.3 ? V(0, 1, 0) : up.normalize();
    const far = B.Vector3.Distance(a, b), both = ends[0].loose && ends[1].loose, side = B.Vector3.Cross(V(0, 1, 0), b.subtract(a)).normalize();
    const lift = (k) => (both ? side.scale(k * 0.7) : way.scale(k * (0.8 + i * 0.22 + far * 0.05)));
    const pts = [a, a.add(b.subtract(a).scale(0.12)).add(ends[0].loose ? side.scale(0.2) : v3(ends[0].up).scale(0.8)), a.add(b).scale(0.5).add(lift(both ? -0.7 : 1.1)), b.add(a.subtract(b).scale(0.12)).add(ends[1].loose ? side.scale(0.2) : v3(ends[1].up).scale(0.8)), b];
    const path = B.Curve3.CreateCatmullRomSpline(pts, 9, false).getPoints(), skin = T.mat(t.hex, { rough: 0.34 }), copper = T.mat("#c8793a", { metal: 0.9, rough: 0.3 });
    const L = path.length, cut0 = t.bare[0] ? 3 : 0, cut1 = t.bare[1] ? L - 3 : L;
    T.tube(path.slice(cut0, cut1), 0.13, skin, n, meta, 12);
    [[0, cut0, path.slice(0, 4)], [1, L - cut1, path.slice(-4)]].forEach(([k, bared, seg]) => {
      if (bared) { for (const d of [-0.035, 0.035]) T.tube(seg.map((q) => q.add(V(d, d, 0))), 0.05, copper, n, meta, 6); }
      else { const c = T.ball(0.28, path[k ? L - 1 : 0].clone(), skin, n, meta); c.scaling.setAll(0.95); }
      const grip = T.ball(1.1, path[k ? L - 1 : 0].clone(), T.mat("#ffffff", { alpha: 0.01 }), n, { ...meta, end: k, pad: true });
      grip.visibility = 0.01;
    });
    return n;
  }

  /** The string, from the spool over the pulleys to the hook. hang: false leaves out the part that hangs down. */
  function string(w, t, parent, meta = { id: t.id }, hang = true) {
    const n = T.group("string", parent), m = T.string(), things = t.path.map((id) => of(w, id)), pts = [];
    if (things.some((x) => !x?.p)) return n;
    const [s] = things, hook = things[things.length - 1], mid = things.slice(1, -1), next = mid[0].p, dir = v3(next).subtract(v3(s.p)).normalize();
    pts.push(v3(s.p).add(B.Vector3.Cross(dir, v3(turn(s.q, [0, 0, 1]))).normalize().scale(-0.6).scale(Math.sign(B.Vector3.Cross(dir, v3(turn(s.q, [0, 0, 1]))).y) * -1 || 1)));
    for (const p of mid) { const { c, r } = KINDS.pulley.wheel, o = v3(out(p, c)), f = v3(overPulley(p)).subtract(o); f.y = 0; f.normalize(); for (let a = 100; a >= 0; a -= 20) pts.push(o.add(f.scale(Math.cos((a * Math.PI) / 180) * r)).add(V(0, Math.sin((a * Math.PI) / 180) * r, 0))); }
    T.tube(pts, 0.06, m, n, meta, 8);
    if (hang) {
      const last = v3(overPulley(mid[mid.length - 1])), top = v3(hook.p).add(V(0, hook.kind === "hook2" ? 2.75 : 1.65, 0));
      T.tube([last, top], 0.06, m, n, meta, 8);
      if (hook.kind === "hook2") T.tube([last.add(V(-1.4, -0.6, 0)), top.add(V(-0.55, -0.6, 0))], 0.06, m, n, meta, 8);
    }
    return n;
  }

  /** A whole model drawn under `parent`. only: the ids to show; apart: how far to draw each from its place. */
  function model(w, parent, { only = null, apart = {} } = {}) {
    const nodes = new Map(), show = (id) => !only || only.has(id), moved = { ...w, items: w.items.map((t) => (t.p && apart[t.id] ? { ...t, p: t.p.map((x, i) => x + apart[t.id][i]) } : t)) }, pulled = Object.keys(apart).length > 0;
    for (const t of moved.items) if (t.p && show(t.id)) { const { node } = T.thing(t, parent); seat(node, t); nodes.set(t.id, node); }
    if (!pulled) joints(moved, (id) => nodes.get(id), show);
    let i = 0;
    for (const t of moved.items) if (show(t.id)) { if (t.kind === "wire" && !pulled) wire(moved, t, parent, i++); if (t.kind === "string" && !pulled) string(moved, t, parent); }
    return nodes;
  }
  return { seat, joints, term, wire, string, model, nameOf, v3 };
}
