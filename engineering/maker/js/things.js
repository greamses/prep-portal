/* What everything in the Maker Workshop looks like: the cutting mat, cardboard, the truck's
   pieces and parts, the tools, the test track. One unit is a centimetre. */
import { CARD } from "./cut.js";
import { extrude } from "./solid.js";
import { samples, SHEET as SIZE } from "./draft.js";
import { WHEEL, PIECES as TRUCK, toothR, AXLE, TRACK, rise } from "./truck.js";
import { PIECES as CRANE, SPOOL, TROLLEY, CRATE, PLATFORM, LINE_Z } from "./crane.js";

const PIECES = { ...CRANE, ...TRUCK };

export function createThings(stage) {
  const { B, scene, V, models } = stage, { mat } = models;
  const group = (name, parent, at = V(0, 0, 0)) => { const n = new B.TransformNode(name, scene); n.parent = parent || null; n.position = at; return n; };
  const fit = (m, material, parent, at, meta = null) => { m.material = material; m.parent = parent || null; if (at) m.position = at; m.metadata = meta; return m; };
  const box = (w, h, d, at, m, parent, meta, uv) => fit(B.MeshBuilder.CreateBox("box", { width: w, height: h, depth: d, ...(uv ? { faceUV: uv, wrap: true } : {}) }, scene), m, parent, at, meta);
  const cyl = (d, h, at, m, parent, meta, d2 = d, t = 28) => fit(B.MeshBuilder.CreateCylinder("cyl", { diameterBottom: d, diameterTop: d2, height: h, tessellation: t }, scene), m, parent, at, meta);
  const tube = (path, r, m, parent, meta, t = 10) => fit(B.MeshBuilder.CreateTube("tube", { path, radius: r, tessellation: t, cap: B.Mesh.CAP_ALL }, scene), m, parent, null, meta);
  const ball = (d, at, m, parent, meta) => fit(B.MeshBuilder.CreateSphere("ball", { diameter: d, segments: 12 }, scene), m, parent, at, meta);
  const steel = () => mat("#cfd3d9", { metal: 0.9, rough: 0.28 }), black = () => mat("#1b1b1f", { rough: 0.45 });
  const red = () => mat("#d62828", { rough: 0.35 }), copper = () => mat("#c8793a", { metal: 0.9, rough: 0.3 });

  /* brown card: the face on the upper three quarters of one picture, the wavy edge on the rest */
  const card = models.painted("card", 512, 512, (g, W, H) => {
    let s = 11;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.fillStyle = "#9c7650"; g.fillRect(0, 0, W, H);
    for (let y = 0; y < 384; y += 9) { g.fillStyle = `rgba(92,58,26,${0.05 + rnd() * 0.07})`; g.fillRect(0, y, W, 3); g.fillStyle = "rgba(255,232,196,0.06)"; g.fillRect(0, y + 4, W, 2); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? "90,56,24" : "255,236,200"},${rnd() * 0.16})`; g.fillRect(rnd() * W, rnd() * 384, 1 + rnd() * 5, 1); }
    g.fillStyle = "#6f4b2b"; g.fillRect(0, 384, W, 128);
    g.strokeStyle = "#b58f66"; g.lineWidth = 13; g.beginPath();
    for (let x = 0; x <= W; x += 4) g.lineTo(x, 448 + Math.sin((x / W) * Math.PI * 2 * 24) * 40);
    g.stroke();
    g.fillStyle = "#c2986a"; g.fillRect(0, 384, W, 16); g.fillRect(0, 496, W, 16);
  }, { rough: 0.95 });
  // a little less glare than the circuit bench: card and paper are dull things
  Object.assign(scene.imageProcessingConfiguration, { contrast: 1.18, exposure: 0.92 });
  // the same card, cut to any shape: its picture lies on it as it lies on the sheet
  const cut = (name, outer, holes, tall, parent, meta = null) => fit(extrude(B, scene, name, outer, holes, tall, { face: (x, z) => [x / 14, 0.27 + ((((z + 9) / 18) % 1 + 1) % 1) * 0.72], rim: (s, up) => [s / 14, 0.005 + up * 0.24] }), card, parent, null, meta);
  // (a picture's v runs upward: the face is the top three quarters)
  const face = new B.Vector4(0, 0.26, 1, 1), edge = (len) => new B.Vector4(0, 0.005, Math.max(0.1, len / 14), 0.245);
  const cardBox = (w, h, d, at, parent, meta) => box(w, h, d, at, card, parent, meta,
    h <= w && h <= d ? [edge(w), edge(w), edge(d), edge(d), face, face] : w <= d ? [edge(h), edge(h), face, face, edge(d), edge(d)] : [face, face, edge(h), edge(h), edge(w), edge(w)]);

  /* ── the mat, and a sheet of card with its pencil lines ── */
  function cuttingMat(parent) {
    const n = group("mat", parent);
    const m = models.painted("cutmat", 1024, 820, (g, W, H) => {
      g.fillStyle = "#1f7a5c"; g.fillRect(0, 0, W, H);
      const u = W / 30;
      for (let i = 0; i <= 30; i++) { g.strokeStyle = `rgba(255,255,255,${i % 5 ? 0.16 : 0.42})`; g.lineWidth = i % 5 ? 1 : 2; g.beginPath(); g.moveTo(i * u, 0); g.lineTo(i * u, H); g.moveTo(0, i * u); g.lineTo(W, i * u); g.stroke(); }
      g.strokeStyle = "rgba(255,255,255,0.7)"; g.lineWidth = 4; g.strokeRect(6, 6, W - 12, H - 12);
    }, { rough: 0.8 });
    const top = B.MeshBuilder.CreateGround("mat", { width: 30, height: 24 }, scene);
    fit(top, m, n, V(0, 0.13, 0));
    box(30, 0.12, 24, V(0, 0.06, 0), mat("#175c45", { rough: 0.8 }), n);
    return n;
  }
  const SHEET = { ...SIZE, px: 48 };
  function sheet(parent) {
    const n = group("sheet", parent, V(0, 0.14, 0));
    const whole = cardBox(SHEET.w, CARD, SHEET.d, V(0, CARD / 2, 0), n, { sheet: true });
    const tex = new B.DynamicTexture("lines", { width: SHEET.w * SHEET.px, height: SHEET.d * SHEET.px }, scene, true);
    tex.hasAlpha = true;
    const m = new B.StandardMaterial("lines", scene);
    Object.assign(m, { diffuseTexture: tex, emissiveColor: B.Color3.White(), disableLighting: true, useAlphaFromDiffuseTexture: true });
    const over = B.MeshBuilder.CreateGround("lines", { width: SHEET.w, height: SHEET.d }, scene);
    fit(over, m, n, V(0, CARD + 0.02, 0));
    over.isPickable = false;
    const X = (x) => (x + SHEET.w / 2) * SHEET.px, Y = (z) => (SHEET.d / 2 - z) * SHEET.px;
    const follow = (g, pts) => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1])))); };
    return {
      node: n,
      /* strokes: pencil marks (draft.js); segs: what the blade has done: [{ p, deep: 0 | 1 | 2 for each point }];
         ghost: faint lines of the plan; bad: points to show in red; tape: [from, to] */
      draw({ strokes = [], segs = [], ghost = null, bad = [], tape = null } = {}) {
        const g = tex.getContext();
        g.clearRect(0, 0, SHEET.w * SHEET.px, SHEET.d * SHEET.px);
        g.lineCap = "round"; g.lineJoin = "round";
        if (ghost) { g.strokeStyle = "rgba(29,78,137,0.4)"; g.lineWidth = 5; g.setLineDash([5, 15]); for (const l of ghost) { follow(g, l); g.stroke(); } g.setLineDash([]); }
        for (const s of strokes) { // graphite: a soft grey line with a darker, broken one in it
          if (s.t === "dot") { g.fillStyle = "#2f2c2a"; g.beginPath(); g.arc(X(s.c[0]), Y(s.c[1]), 4.5, 0, 7); g.fill(); continue; }
          const pts = samples(s, s.t === "line" ? 9 : 0.12);
          if (s.t === "circle") { pts.push(pts[0]); g.fillStyle = "#4a4643"; g.beginPath(); g.arc(X(s.c[0]), Y(s.c[1]), 3, 0, 7); g.fill(); }
          follow(g, pts); g.strokeStyle = "rgba(58,54,52,0.62)"; g.lineWidth = 4.4; g.stroke();
          g.setLineDash([9, 3, 17, 2, 5, 3]); g.strokeStyle = "rgba(30,28,27,0.75)"; g.lineWidth = 2; g.stroke(); g.setLineDash([]);
        }
        for (const q of segs) for (let d = 1; d <= 2; d++) {
          const run = (style, width, dx = 0) => { g.strokeStyle = style; g.lineWidth = width; g.beginPath(); for (let i = 1; i < q.p.length; i++) if (Math.min(q.deep[i], q.deep[i - 1]) >= d) { g.moveTo(X(q.p[i - 1][0]) + dx, Y(q.p[i - 1][1]) + dx); g.lineTo(X(q.p[i][0]) + dx, Y(q.p[i][1]) + dx); } g.stroke(); };
          if (d === 1) { run("rgba(232,203,164,0.9)", 6, 1.5); run("rgba(70,44,22,0.85)", 2.6); } else { run("rgba(226,196,156,0.95)", 11, 2); run("#140c06", 6.5); }
        }
        for (const q of bad) { g.fillStyle = "rgba(214,40,40,0.75)"; g.beginPath(); g.arc(X(q[0]), Y(q[1]), 6, 0, 7); g.fill(); }
        if (tape) {
          const [a, b] = tape, x = X(a[0]), y = Y(a[1]), L = Math.hypot(X(b[0]) - x, Y(b[1]) - y);
          g.save(); g.translate(x, y); g.rotate(Math.atan2(Y(b[1]) - y, X(b[0]) - x));
          g.fillStyle = "#ffd43b"; g.fillRect(0, 0, L, 34); g.fillStyle = "#868e96"; g.fillRect(-7, -3, 8, 40);
          g.fillStyle = "#1b1b1f"; g.font = "700 17px 'JetBrains Mono', monospace"; g.textAlign = "center";
          for (let i = 0; i * SHEET.px <= L * 10; i++) { const at = (i * SHEET.px) / 10; if (at > L) break; g.fillRect(at - 0.6, 0, i % 10 ? 1 : 2, i % 10 ? (i % 5 ? 6 : 10) : 14); if (i && i % 10 === 0) g.fillText(String(i / 10), at, 30); }
          g.restore();
        }
        tex.update();
      },
      /* it comes apart: loops are the pieces' edges → { pieces: [node], offcut } */
      part(loops) {
        whole.setEnabled(false);
        const half = [SHEET.w / 2, SHEET.d / 2], offcut = cut("offcut", [[-half[0], -half[1]], [half[0], -half[1]], [half[0], half[1]], [-half[0], half[1]]], loops, CARD, n);
        offcut.receiveShadows = true;
        return { offcut, lines: over, pieces: loops.map((l) => { const c = cut("cut", l, [], CARD, n); c.receiveShadows = true; return c; }) };
      },
    };
  }

  /* ── what lies on the card to draw with: clear plastic with a scale printed on it ──
     Each has its outline, the edges a pencil can run along, and a knob to turn it by.
     An edge's `zero` is where its scale begins and `step` how fine it is. */
  const ringOf = (pts, n = 10) => { const c = B.Curve3.CreateCatmullRomSpline(pts.map(([x, z]) => V(x, 0, z)), n, true).getPoints().map((q) => [q.x, q.z]); c.pop(); return c; };
  const straight = (a, b, zero = 0) => { const length = Math.hypot(b[0] - a[0], b[1] - a[1]); return { pts: [a, b], length, zero, step: 0.1 }; };
  const about = (cx, cz, r, n = 28) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cz + Math.sin((i / n) * Math.PI * 2) * r]);
  const SHAPES = {
    ruler() {
      const x = 10.4, z = 1.35;
      return { outline: [[-x, -z], [x, -z], [x, z], [-x, z]], holes: [], edges: [straight([-x, z], [x, z], 0.4), straight([-x, -z], [x, -z], 0.4)], pivot: [0, 0], knob: [9.3, 0], tint: "#e8f3f8" };
    },
    square(leg, up, name) { // the right angle at the bottom left
      const c = [leg / 3, up / 3], P = ([x, z]) => [x - c[0], z - c[1]], s = 0.27, big = [[0, 0], [leg, 0], [0, up]].map(P);
      const hole = [[0.2, 0.2], [0.2 + s * 1.15, 0.2], [0.2, 0.2 + s * 1.15]].map(([a, b]) => P([a * leg, b * up]));
      return { outline: big, holes: [hole], edges: [straight(big[0], big[1]), straight(big[0], big[2]), { ...straight(big[1], big[2]) }], pivot: big[0], knob: P([leg * 0.12, up * 0.12]), tint: name === "45" ? "#ffe3a3" : "#cdeed2", name, corner: big };
    },
    protractor() {
      const r = 5.6, arc = Array.from({ length: 61 }, (_, i) => [Math.cos((i / 60) * Math.PI) * r, Math.sin((i / 60) * Math.PI) * r]), length = Math.PI * r;
      return { outline: [...arc, [-r, -0.5], [r, -0.5]], holes: [], edges: [{ pts: arc, length, zero: 0, step: length / 180, degrees: true }], pivot: [0, 0], knob: [0, r * 0.5], tint: "#dfe7ff" };
    },
    french() {
      const ring = ringOf([[-4.7, -1.1], [-3.5, -2.3], [-1.1, -2.7], [1.8, -2.3], [4.1, -0.9], [4.9, 1.1], [4.1, 2.6], [2.6, 2.6], [1.9, 1.5], [0.9, 0.7], [-0.9, 0.6], [-2.7, 1.3], [-4.3, 0.9]]), closed = [...ring, ring[0]];
      return { outline: ring, holes: [about(3.3, 1, 0.8), about(-3, -0.7, 0.65), about(-0.6, -1.1, 0.5)], edges: [{ pts: closed, length: closed.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - closed[i - 1][0], q[1] - closed[i - 1][1]) : 0), 0), ring: true }], pivot: [-1.8, -0.9], knob: [2, -1.2], tint: "#ffd6e8" };
    },
  };
  const shapeOf = { ruler: SHAPES.ruler, set45: () => SHAPES.square(10.5, 10.5, "45"), set60: () => SHAPES.square(6.4, 11.1, "60"), protractor: SHAPES.protractor, french: SHAPES.french };
  function instrument(id, parent) {
    const s = shapeOf[id](), n = group(id, parent), tall = 0.16, xs = s.outline.map((q) => q[0]), zs = s.outline.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    fit(extrude(B, scene, "plastic", s.outline, s.holes, tall), mat(s.tint, { rough: 0.12, alpha: 0.42 }), n, null);
    const rim = [...s.outline, s.outline[0]].map(([x, z]) => V(x, tall, z));
    tube(rim, 0.035, mat("#8fa3ad", { rough: 0.2, alpha: 0.8 }), n, null, 6);
    for (const h of s.holes) tube([...h, h[0]].map(([x, z]) => V(x, tall, z)), 0.03, mat("#8fa3ad", { rough: 0.2, alpha: 0.8 }), n, null, 6);
    // the scale
    const px = 56, W = Math.ceil((x1 - x0) * px), H = Math.ceil((z1 - z0) * px), tex = new B.DynamicTexture(`scale-${id}`, { width: W, height: H }, scene, true), g = tex.getContext(), X = (x) => (x - x0) * px, Y = (z) => (z1 - z) * px;
    tex.hasAlpha = true;
    tex.anisotropicFilteringLevel = 8;
    g.clearRect(0, 0, W, H);
    g.strokeStyle = g.fillStyle = "#14233a"; g.textAlign = "center"; g.textBaseline = "middle";
    const word = (t, x, z, size, turn = 0) => { g.save(); g.translate(X(x), Y(z)); g.rotate(turn); g.font = `700 ${size}px 'JetBrains Mono', monospace`; g.fillText(t, 0, 0); g.restore(); };
    const tick = (a, b, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); g.stroke(); };
    const mid = [(x0 + x1) / 2, (z0 + z1) / 2];
    s.edges.forEach((e, k) => {
      if (e.degrees) {
        for (let d = 0; d <= 180; d++) { const a = (d * Math.PI) / 180, r = 5.6, deep = d % 10 ? (d % 5 ? 0.25 : 0.42) : 0.6; tick([Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a) * (r - deep), Math.sin(a) * (r - deep)], d % 10 ? 1.3 : 2.4); if (d % 10 === 0) { word(String(d), Math.cos(a) * (r - 0.95), Math.sin(a) * (r - 0.95), 19, Math.PI / 2 - a); word(String(180 - d), Math.cos(a) * (r - 1.5), Math.sin(a) * (r - 1.5), 14, Math.PI / 2 - a); } }
        tick([-5.6, 0], [5.6, 0], 2); tick([0, -0.4], [0, 1.2], 2);
        return;
      }
      if (e.ring || (s.name && k === 2)) return;
      const [a, b] = e.pts, L = e.length, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      let v = [-u[1], u[0]];
      if ((mid[0] - a[0]) * v[0] + (mid[1] - a[1]) * v[1] < 0) v = [-v[0], -v[1]];
      const most = Math.floor((L - e.zero) * 10 - (s.name ? 8 : 3.9));
      for (let i = 0; i <= most; i++) { const at = e.zero + i / 10, q = [a[0] + u[0] * at, a[1] + u[1] * at], deep = i % 10 ? (i % 5 ? 0.26 : 0.4) : 0.55; tick(q, [q[0] + v[0] * deep, q[1] + v[1] * deep], i % 10 ? 1.3 : 2.5); if (i % 10 === 0 && (i || !s.name)) word(String(i / 10), q[0] + v[0] * 0.83, q[1] + v[1] * 0.83, 23, Math.abs(u[1]) > 0.5 ? -Math.PI / 2 : 0); }
    });
    if (id === "ruler") word("PREP  20 cm", 0, 0, 20);
    if (s.name) { const t = s.name === "45" ? ["45°", "45°"] : ["60°", "30°"], [o, p, q] = s.corner; word(t[0], p[0] - (s.name === "45" ? 2.6 : 1.5), p[1] + 1.15, 20); word(t[1], q[0] + (s.name === "45" ? 1.75 : 1.5), q[1] - (s.name === "45" ? 3.1 : 4.1), 20); void o; }
    tex.update();
    const ink = new B.StandardMaterial("scale", scene);
    Object.assign(ink, { diffuseTexture: tex, emissiveColor: B.Color3.White(), disableLighting: true, useAlphaFromDiffuseTexture: true });
    fit(B.MeshBuilder.CreateGround("scale", { width: x1 - x0, height: z1 - z0 }, scene), ink, n, V(mid[0], tall + 0.02, mid[1]));
    // the knob it is turned by
    cyl(0.95, 0.3, V(s.knob[0], tall + 0.15, s.knob[1]), mat("#e8590c", { rough: 0.35 }), n, null, 0.8);
    const r = fit(B.MeshBuilder.CreateTorus("turn", { diameter: 0.52, thickness: 0.08, tessellation: 24, arc: 0.8 }, scene), mat("#ffffff", { rough: 0.4 }), n, V(s.knob[0], tall + 0.32, s.knob[1])); void r;
    n.getChildMeshes().forEach((m) => { m.isPickable = false; });
    return { node: n, ...s };
  }
  /* the steel rule the knife is drawn along */
  function steelRule(parent, L) {
    const n = group("rule", parent);
    box(L + 2, 0.14, 2.2, V(0, 0.07, -1.1), mat("#868d95", { metal: 0.55, rough: 0.55 }), n);
    for (let i = 0; i <= L * 2 + 2; i++) box(0.03, 0.01, i % 2 ? 0.3 : 0.55, V(-L / 2 - 0.5 + i / 2, 0.146, i % 2 ? -0.15 : -0.275), black(), n);
    n.getChildMeshes().forEach((m) => { m.isPickable = false; });
    return n;
  }
  /* the compass, opened r wide with its needle at c (null puts it away) */
  let pair = null;
  function compassSet(c, r, a) {
    if (!c) { pair?.setEnabled(false); return; }
    if (!pair || pair.isDisposed()) {
      pair = group("compass", null);
      pair.legs = [0, 1].map((i) => { const g = group("leg", pair), m = mat("#adb5bd", { metal: 0.85, rough: 0.3 }); cyl(0.34, 5.2, V(0, 3.3, 0), m, g, null, 0.5); if (i) { cyl(0.52, 1.6, V(0, 1, 0), mat("#f2b705", { rough: 0.5 }), g, null, undefined, 6); cyl(0.04, 0.5, V(0, 0.2, 0), black(), g, null, 0.34, 10); } else cyl(0.02, 1, V(0, 0.4, 0), steel(), g, null, 0.2, 10); return g; });
      pair.top = cyl(0.9, 0.6, V(0, 0, 0), mat("#1c6fd1", { rough: 0.35 }), pair);
      cyl(0.4, 1.4, V(0, 0.9, 0), steel(), pair.top);
      pair.getChildMeshes().forEach((m) => { m.isPickable = false; });
    }
    pair.setEnabled(true);
    const y = 0.14 + CARD, L = 6, lean = Math.asin(Math.min(0.95, r / 2 / L)), high = Math.cos(lean) * L, ux = Math.cos(a), uz = Math.sin(a);
    pair.legs.forEach((g, i) => { const s = i ? 1 : -1, from = V(c[0] + (i ? ux * r : 0), y, c[1] + (i ? uz * r : 0)), dir = V(-s * ux * Math.sin(lean), Math.cos(lean), -s * uz * Math.sin(lean)), q = new B.Quaternion(); B.Quaternion.FromUnitVectorsToRef(V(0, 1, 0), dir, q); g.rotationQuaternion = q; g.position = from; });
    pair.top.position = V(c[0] + (ux * r) / 2, y + high, c[1] + (uz * r) / 2);
  }
  /* a shape of the maker's own, standing on its straight side, its thickness along z */
  function fin(pts, parent, meta) {
    const n = group("fin", parent), c = cut("fin", pts, [], CARD, n, meta);
    c.rotation.x = -Math.PI / 2;
    c.position.z = CARD / 2;
    const line = tube([...pts, pts[0]].map(([x, y]) => V(x * 0.8, y * 0.8 + 0.12, -CARD / 2 - 0.01)), 0.045, red(), n, null, 6), line2 = tube([...pts, pts[0]].map(([x, y]) => V(x * 0.8, y * 0.8 + 0.12, CARD / 2 + 0.01)), 0.045, red(), n, null, 6);
    line.isPickable = line2.isPickable = false;
    return n;
  }

  /* ── the pieces ── */
  const flat = (id, parent, meta) => { const n = group(id, parent); cardBox(PIECES[id].w, CARD, PIECES[id].d, V(0, 0, 0), n, meta); return n; };
  /* a net: its middle, and four sides on hinges. Up is the inside. flaps[i].rotation is set by `fold(i, 0..1)` */
  function net(id, parent, metaOf = () => null) {
    const { w, d, h } = PIECES[id], n = group(id, parent), flaps = [];
    cardBox(w, CARD, d, V(0, 0, 0), n, metaOf(-1));
    for (let i = 0; i < 4; i++) {
      const along = i % 2 === 0, hinge = group("hinge", n, along ? V(0, 0, (i ? 1 : -1) * d / 2) : V((i === 1 ? 1 : -1) * w / 2, 0, 0)), s = i === 0 || i === 3 ? -1 : 1;
      const size = along ? [w - 0.06, h] : [h, d - 0.06];
      cardBox(size[0], CARD, size[1], along ? V(0, 0, s * h / 2) : V(s * h / 2, 0, 0), hinge, metaOf(i));
      const crease = box(along ? w : 0.1, 0.03, along ? 0.1 : d, V(0, CARD / 2 + 0.01, 0), mat("#8a5f33", { rough: 0.9 }), n);
      crease.position = hinge.position.add(V(0, CARD / 2 + 0.01, 0));
      crease.isPickable = false;
      // what is drawn on the outside (the underneath, until it is folded)
      if (id === "cab") {
        const y = -CARD / 2 - 0.02, paint = (a, b, at, hex, o) => { const q = box(a, 0.03, b, at, mat(hex, o), hinge); q.isPickable = false; };
        const glass = ["#39566a", { rough: 0.06, metal: 0.35 }], mid = s * h * 0.4;
        if (along) { paint(2.6, 1.7, V(0.2, y, mid - s * 0.1), ...glass); paint(2.9, 0.1, V(0.2, y, s * (h - 1.1)), "#6b4a28"); paint(0.5, 0.14, V(-0.9, y, s * (h - 1.6)), "#3c342b"); }
        else if (i === 1) { paint(1.9, 4.6, V(mid, y, 0), ...glass); for (const z of [-2, 2]) { const l = cyl(0.95, 0.08, V(h - 0.95, y - 0.02, z), mat("#ffe27a", { rough: 0.3, glow: 0.35 }), hinge); l.isPickable = false; } paint(0.5, 2, V(h - 0.95, y, 0), "#3c342b"); }
        else paint(1.4, 2.6, V(mid, y, 0), ...glass);
      }
      flaps.push(hinge);
    }
    return {
      node: n, flaps, count: 4,
      fold(i, k) { const a = k * Math.PI / 2; if (i % 2 === 0) flaps[i].rotation.x = (i ? -1 : 1) * a; else flaps[i].rotation.z = (i === 1 ? 1 : -1) * a; },
    };
  }
  /* four panels in a row, each on a hinge at the edge of the last; folded they close into a
     square tube standing up (its panels stand in the x-y plane, the first facing the near side) */
  function tube4(id, parent, metaOf = () => null) {
    const { w, h } = PIECES[id], n = group(id, parent), hinges = [];
    let on = group("panel", n, V(-w / 2, 0, -w / 2));
    for (let i = 0; i < 4; i++) {
      if (i) { on = group("hinge", on, V(w, 0, 0)); hinges.push(on); }
      const size = w - (i % 2 ? CARD : 0);
      cardBox(size, h, CARD, V(w / 2, 0, 0), on, metaOf(i - 1));
      if (i < 3) { const c = box(0.1, h, 0.03, V(w, 0, -CARD / 2 - 0.01), mat("#8a5f33", { rough: 0.9 }), on); c.isPickable = false; }
      for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { // a lattice, drawn on
        const b = box(0.12, h / 3 + 0.9, 0.02, V(w / 2, (k - 1) * (h / 3), -CARD / 2 - 0.015), mat("#8a5f33", { rough: 0.9 }), on);
        b.rotation.z = s * 0.68; b.isPickable = false;
      }
    }
    return { node: n, count: 3, fold(i, k) { hinges[i].rotation.y = -k * Math.PI / 2; } };
  }
  function wheel(parent, meta, { hole = true, cross = false, r = WHEEL } = {}) { // lying along z, like its axle
    const n = group("wheel", parent), m = B.MeshBuilder.CreateCylinder("wheel", { diameter: r * 2, height: CARD * 2, tessellation: 48, faceUV: [face, edge(30), face] }, scene);
    fit(m, card, n, null, meta);
    m.rotation.x = Math.PI / 2;
    if (hole && r === WHEEL) { // a wide rubber band round the rim, for grip
      const t = cyl(r * 2 + 0.16, 0.44, V(0, 0, 0), mat("#26262b", { rough: 0.85 }), n, meta, undefined, 48); t.rotation.x = Math.PI / 2;
      for (const z of [-0.1, 0.1]) { const e = fit(B.MeshBuilder.CreateTorus("tread", { diameter: r * 2 + 0.17, thickness: 0.045, tessellation: 48 }, scene), black(), n, V(0, 0, z)); e.rotation.x = Math.PI / 2; e.isPickable = false; }
    }
    for (const z of [-1, 1]) {
      const at = z * (CARD + 0.012);
      if (hole) { const c = cyl(0.42, 0.02, V(0, 0, at), black(), n); c.rotation.x = Math.PI / 2; c.isPickable = false; }
      if (cross) for (const [a, b] of [[0.9, 0.09], [0.09, 0.9]]) box(a, b, 0.02, V(0, 0, at), mat("#2b5fa8", { rough: 0.8 }), n, meta);
      const ring = fit(B.MeshBuilder.CreateTorus("ring", { diameter: r * 1.32, thickness: 0.07, tessellation: 36 }, scene), mat("#2b5fa8", { rough: 0.8 }), n, V(0, 0, at));
      ring.rotation.x = Math.PI / 2; ring.isPickable = false;
    }
    return n;
  }
  const straw = (parent, meta, short = false) => {
    const n = group("straw", parent), L = short ? 5.4 : 5.8;
    const path = [V(0, 0, -2.9), V(0, 0, -2.9 + L)];
    tube(path, 0.3, mat("#f8f9fa", { rough: 0.35 }), n, meta, 16);
    for (let k = 0; k < 6; k++) tube([V(0, 0, -2.6 + k * 0.95), V(0, 0, -2.3 + k * 0.95)], 0.307, mat("#e64980", { rough: 0.35 }), n, meta, 16);
    for (const z of [-2.905, -2.895 + L]) { const c = cyl(0.42, 0.01, V(0, 0, z), black(), n); c.rotation.x = Math.PI / 2; c.isPickable = false; }
    return n;
  };
  const skewer = (parent, meta) => { const n = group("axle", parent); const c = cyl(0.34, AXLE.half * 2, V(0, 0, 0), mat("#e3bd84", { rough: 0.7 }), n, meta); c.rotation.x = Math.PI / 2; return n; };

  function gear(teeth, parent, hex, meta) { // in the x-y plane
    const n = group("gear", parent), r = toothR(teeth), m = mat(hex, { rough: 0.4 });
    const at = (a, R_) => [Math.cos(a) * R_, Math.sin(a) * R_], rim = [], w = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) { const a = i * w; rim.push(at(a - w * 0.3, r - 0.09), at(a - w * 0.2, r + 0.02), at(a - w * 0.1, r + 0.1), at(a + w * 0.1, r + 0.1), at(a + w * 0.2, r + 0.02), at(a + w * 0.3, r - 0.09)); }
    const holes = r > 0.7 ? Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2 + 0.4; return about(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, r * 0.2, 16); }) : [];
    const disc = fit(extrude(B, scene, "gear", rim, holes, 0.28), m, n, V(0, 0, 0.14), meta); disc.rotation.x = -Math.PI / 2;
    const hub = cyl(0.5, 0.42, V(0, 0, 0), m, n, meta); hub.rotation.x = Math.PI / 2;
    return n;
  }
  const PAIR = { 8: "#f2b705", 16: "#1c6fd1", 24: "#2f9e44" };
  const gearOf = (teeth, parent, meta) => gear(teeth, parent, PAIR[teeth], meta);

  /* the motor in its bracket; its shaft runs out along +z */
  function motor(parent, meta) {
    const n = group("motor", parent), can = cyl(1.9, 2.7, V(0, 0, 0), steel(), n, meta); can.rotation.x = Math.PI / 2;
    const back = cyl(1.86, 0.5, V(0, 0, -1.5), mat("#f1efe9", { rough: 0.5 }), n, meta); back.rotation.x = Math.PI / 2;
    const nose = cyl(0.7, 0.3, V(0, 0, 1.45), steel(), n, meta); nose.rotation.x = Math.PI / 2;
    for (const a of [0.5, 2.64]) box(0.5, 0.06, 1.1, V(Math.cos(a) * 0.94, -Math.sin(a) * 0.94, 0.3), black(), n, meta).rotation.z = Math.PI / 2 - a; // the slots it cools through
    const band = cyl(1.93, 0.9, V(0, 0, -0.55), mat("#9aa1a9", { metal: 0.9, rough: 0.5 }), n, meta); band.rotation.x = Math.PI / 2;
    const bush = cyl(0.42, 0.2, V(0, 0, 1.66), mat("#e0b550", { metal: 0.9, rough: 0.3 }), n, meta); bush.rotation.x = Math.PI / 2;
    const strap = box(0.5, 0.1, 3.6, V(-0.1, 1.15 - CARD / 2 - 0.06, 0), black(), n, meta);
    void strap;
    for (const z of [-1, 1]) box(1.9, 0.16, 0.5, V(0, 0.94, z * 1.0), black(), n, meta);
    for (const [x, m] of [[-0.4, red()], [0.4, black()]]) { box(0.26, 0.5, 0.06, V(x, -0.15, -1.85), copper(), n, meta); box(0.3, 0.16, 0.12, V(x, 0.12, -1.8), m, n, meta); }
    const shaft = group("shaft", n, V(0, 0, 0));
    const rod = cyl(0.2, 1.3, V(0, 0, 1.9), steel(), shaft, meta); rod.rotation.x = Math.PI / 2;
    return { node: n, shaft };
  }
  let pp3 = null;
  function battery(parent, meta) {
    const n = group("battery", parent);
    const probe = models.slab(1.5, 2.4, 4.5, 0.28, { side: black() }), mids = probe.mids;
    probe.sides.dispose(); probe.cap.dispose();
    pp3 ||= models.painted("pp3", 1536, 640, (g, W, H) => {
      g.fillStyle = "#1b1a1f"; g.fillRect(0, 0, W, H);
      const c = g.createLinearGradient(0, 0, 0, H * 0.34); c.addColorStop(0, "#f0b56a"); c.addColorStop(0.5, "#c9782f"); c.addColorStop(1, "#a85d20");
      g.fillStyle = c; g.fillRect(0, 0, W, H * 0.34); g.fillStyle = "#f4f1ea"; g.fillRect(0, H * 0.34, W, 8);
      g.textAlign = "center"; g.textBaseline = "middle";
      mids.forEach((u, i) => { const wide = i % 2 === 1; g.fillStyle = "#1b1a1f"; g.font = `700 ${wide ? 56 : 40}px 'JetBrains Mono', monospace`; g.fillText(wide ? "ALKALINE" : "PP3", u * W, H * 0.17); g.fillStyle = "#f4f1ea"; g.font = `700 ${wide ? 190 : 110}px 'JetBrains Mono', monospace`; g.fillText("9V", u * W, H * 0.6); if (wide) { g.font = "600 46px 'JetBrains Mono', monospace"; g.fillText("PREP POWER", u * W, H * 0.86); } });
    }, { rough: 0.32, metal: 0.15 });
    const lie = group("cell", n, V(2.25, 0, 0)), body = models.slab(1.5, 2.4, 4.5, 0.28, { side: pp3, top: steel(), bevel: 0.05 });
    lie.rotation.z = Math.PI / 2;
    for (const q of [body.sides, body.cap]) { q.parent = lie; q.metadata = meta; }
    for (const y of [0.1, 4.4]) { const rim = models.slab(1.56, 2.46, 0.16, 0.3, { side: steel(), at: V(0, y - 0.08, 0), bevel: 0.04 }); rim.sides.parent = lie; rim.sides.metadata = meta; rim.cap.parent = lie; rim.cap.metadata = meta; }
    box(0.36, 1.4, 2.3, V(-2.4, 0, 0), black(), n, meta);
    for (const [z, m] of [[-0.5, red()], [0.5, black()]]) { box(0.3, 0.34, 0.4, V(-2.62, -0.1, z), m, n, meta); box(0.22, 0.16, 0.22, V(-2.72, -0.25, z), copper(), n, meta); }
    return n;
  }
  function toggle(parent, meta) {
    const n = group("switch", parent);
    box(1.9, 0.55, 0.9, V(0, 0, 0), mat("#1c6fd1", { rough: 0.4 }), n, meta);
    for (const x of [-0.6, 0.6]) box(0.18, 0.6, 0.3, V(x, -0.5, 0), copper(), n, meta);
    const lever = group("lever", n, V(0, 0, 0.45));
    const stick = cyl(0.22, 0.9, V(0, 0, 0.4), steel(), lever, meta); stick.rotation.x = Math.PI / 2;
    return { node: n, set: (on) => { lever.rotation.y = on ? 0.5 : -0.5; } };
  }
  /* a wire from one tag to another. It bows upward by `sag` (or toward the near side, with
     `out`), or is led through the points in `via` */
  function cord(from, to, hex, parent, meta, sag = 0.9, via = null, out = false) {
    const bow = (n) => (out ? V(0, 0, -Math.abs(n)) : V(0, n, 0)), far = B.Vector3.Distance(from, to);
    const pts = [from, from.add(bow(sag * 0.6)), ...(via || [from.add(to).scale(0.5).add(bow(sag * (1 + far * 0.06)))]), ...(via ? [] : [to.add(bow(sag * 0.6))]), to];
    const path = B.Curve3.CreateCatmullRomSpline(pts, 8, false).getPoints();
    const c = tube(path, 0.13, mat(hex, { rough: 0.32 }), parent, meta, 12);
    for (const [a, b] of [[path[0], path[1]], [path[path.length - 1], path[path.length - 2]]]) { const d = b.subtract(a).normalize(); tube([a.subtract(d.scale(0.12)), a.add(d.scale(0.2))], 0.08, copper(), c, meta, 8); tube([a.add(d.scale(0.12)), a.add(d.scale(0.55))], 0.18, mat("#2b2e34", { rough: 0.6 }), c, meta, 10); }
    if (meta) tube(path.slice(4, -4), 0.42, mat("#ffffff", { alpha: 0.01 }), c, meta, 6).visibility = 0.01; // easier to tap
    return c;
  }
  const WIRES = ["#d62828", "#232126", "#f2b705", "#1c6fd1", "#2f9e44", "#7048e8"];
  /* a loose wire on the table, its two ends bare or not */
  function looseWire(k, parent, bare) {
    const n = group("loose", parent), m = mat(WIRES[k], { rough: 0.4 });
    const path = B.Curve3.CreateCatmullRomSpline([V(-3.4, 0.15, 0), V(-2, 0.15, 0.5), V(0, 0.15, -0.4), V(2, 0.15, 0.5), V(3.4, 0.15, 0)], 10, false).getPoints();
    tube(path, 0.14, m, n);
    [-1, 1].forEach((s, i) => {
      const meta = { end: `${k}:${i}` };
      const tip = cyl(bare[i] ? 0.13 : 0.28, 0.9, V(s * 3.8, 0.15, 0), bare[i] ? copper() : m, n, meta); tip.rotation.z = Math.PI / 2;
      const pad = box(2, 0.6, 2, V(s * 3.9, 0.2, 0), mat("#ffffff", { alpha: 0.01 }), n, meta); pad.visibility = 0.01;
    });
    return n;
  }
  const blob = (at, parent) => { const b = ball(0.62, at, mat("#f3e6c4", { rough: 0.16, alpha: 0.86 }), parent); b.scaling.y = 0.6; b.isPickable = false; return b; };
  /* a ring where something is wanted */
  function ringAt(at, parent, meta, size = 0.9, hex = "#2f9e6e", facing = false) {
    const n = group("ring", parent, at);
    if (facing) n.rotation.x = Math.PI / 2; // on an upright face
    const r = fit(B.MeshBuilder.CreateTorus("ring", { diameter: size, thickness: size * 0.13, tessellation: 24 }, scene), mat(hex, { glow: 0.7 }), n, null, meta);
    void r;
    const pad = cyl(size * 1.5, 0.3, V(0, 0, 0), mat("#ffffff", { alpha: 0.01 }), n, meta); pad.visibility = 0.01;
    return n;
  }
  function screw(parent, meta) {
    const n = group("screw", parent);
    cyl(0.5, 0.16, V(0, 0, 0), steel(), n, meta); box(0.42, 0.05, 0.08, V(0, 0.08, 0), black(), n, meta); cyl(0.2, 0.3, V(0, -0.2, 0), steel(), n, meta, 0.2);
    const pad = cyl(1.3, 0.3, V(0, 0, 0), mat("#ffffff", { alpha: 0.01 }), n, meta); pad.visibility = 0.01;
    return n;
  }
  const block = (k, parent) => { const b = box(1.7, 1.7, 1.7, V(0, 0, 0), mat(["#e8590c", "#f2b705", "#2f9e44", "#1c6fd1", "#d62828", "#7048e8"][k % 6], { rough: 0.6 }), parent); return b; };

  /* ── the crane's ── */
  const yellow = () => mat("#f2b705", { rough: 0.45 }), string = () => mat("#f8f9fa", { rough: 0.7 });
  function spool(parent, meta) { // its axle along z
    const n = group("spool", parent), turn = group("turn", n);
    for (const z of [-0.45, 0.45]) { const f = cyl(1.9, 0.14, V(0, 0, z), red(), turn, meta); f.rotation.x = Math.PI / 2; }
    const core = cyl(SPOOL * 2, 0.8, V(0, 0, 0), string(), turn, meta); core.rotation.x = Math.PI / 2;
    for (const z of [-0.53, 0.53]) box(1.1, 0.16, 0.04, V(0, 0, z), black(), turn, meta); // to see it turn by
    const pad = cyl(2.8, 1.6, V(0, 0, 0), mat("#ffffff", { alpha: 0.01 }), n, meta); pad.rotation.x = Math.PI / 2; pad.visibility = 0.01;
    return { node: n, turn };
  }
  function pulley(parent, at, r, meta) {
    const turn = group("sheave", parent, at), w = cyl(r * 2, 0.3, V(0, 0, 0), yellow(), turn, meta); w.rotation.x = Math.PI / 2;
    for (const z of [-0.17, 0.17]) { const f = cyl(r * 2.3, 0.07, V(0, 0, z), yellow(), turn, meta); f.rotation.x = Math.PI / 2; }
    for (let k = 0; k < 3; k++) { const a = k * 2.1, h = cyl(r * 0.5, 0.44, V(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, 0), black(), turn, meta); h.rotation.x = Math.PI / 2; }
    const pin = cyl(0.24, 0.7, V(0, 0, 0), steel(), turn, meta); pin.rotation.x = Math.PI / 2;
    return turn;
  }
  function trolley(parent, meta) { // rides on top of the arm; its pulley hangs out over the near side
    const n = group("trolley", parent), blue = mat("#1c6fd1", { rough: 0.4 });
    box(1.8, 0.4, 4.9, V(0, 0.3, 0), blue, n, meta);
    for (const z of [-2.35, 2.35]) box(1.8, 1, 0.16, V(0, -0.1, z), blue, n, meta);
    box(0.5, 0.9, 0.3, V(0, 0.75, LINE_Z + 0.45), blue, n, meta);
    box(0.5, 0.3, 0.5, V(0, 0.4, LINE_Z + 0.3), blue, n, meta);
    return { node: n, sheave: pulley(n, V(0, 0.95, LINE_Z), TROLLEY.r, meta) };
  }
  function tray(parent, meta) {
    const n = group("tray", parent), g = mat("#868e96", { rough: 0.5 });
    box(2.2, 0.14, 4, V(0, 0, 0), g, n, meta);
    for (const x of [-1.05, 1.05]) box(0.12, 1.2, 4, V(x, 0.6, 0), g, n, meta);
    for (const z of [-1.95, 1.95]) box(2.2, 1.2, 0.12, V(0, 0.6, z), g, n, meta);
    return n;
  }
  const coin = (parent, k) => { const c = cyl(1.7, 0.3, V(0, 0.22 + Math.floor(k / 2) * 0.32, k % 2 ? 0.95 : -0.95), mat("#d6a93c", { metal: 0.85, rough: 0.3 }), parent, null, undefined, 24); return c; };
  /* the hook, with a pulley of its own or without; y = 0 is where a crate's ring sits */
  function hook(two, parent, meta) {
    const n = group("hook", parent), path = [];
    for (let i = 0; i <= 14; i++) { const a = Math.PI * 0.5 - (i / 14) * Math.PI * 1.35; path.push(V(Math.cos(a) * 0.5, Math.sin(a) * 0.5 + 0.1, 0)); }
    tube([V(0, 1.2, 0), V(0, 0.62, 0), ...path], 0.1, steel(), n, meta);
    box(0.7, 0.7, 0.4, V(0, 1.3, 0), red(), n, meta);
    const sheave = two ? pulley(n, V(0, 2.15, 0), 0.6, meta) : null;
    if (two) for (const z of [-0.3, 0.3]) box(0.4, 1.4, 0.08, V(0, 1.8, z), red(), n, meta);
    const pad = cyl(2.6, 3.4, V(0, 1.2, 0), mat("#ffffff", { alpha: 0.01 }), n, meta); pad.visibility = 0.01;
    return { node: n, sheave, top: two ? 2.15 : 1.65 };
  }
  /* a cardboard crate with a ring to lift it by; y = 0 is its underside */
  function crate(blocks, parent) {
    const n = group("crate", parent), w = CRATE.half * 2, h = CRATE.tall;
    cardBox(w, 0.2, w, V(0, 0.1, 0), n);
    for (const s of [-1, 1]) { cardBox(w, h, 0.2, V(0, h / 2, s * (w / 2 - 0.1)), n); cardBox(0.2, h, w - 0.4, V(s * (w / 2 - 0.1), h / 2, 0), n); }
    for (let k = 0; k < blocks; k++) { const b = block(k, n); b.scaling.setAll(0.86); b.position = V(k < 4 ? (k % 2 ? 0.78 : -0.78) : 0, k < 4 ? 0.95 : 2.2, k < 4 ? (k < 2 ? -0.78 : 0.78) : 0); }
    const top = V(0, CRATE.ring - 0.45, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) tube([V(x * (w / 2 - 0.1), h - 0.1, z * (w / 2 - 0.1)), top], 0.06, string(), n);
    const r = fit(B.MeshBuilder.CreateTorus("ring", { diameter: 0.75, thickness: 0.14, tessellation: 20 }, scene), steel(), n, V(0, CRATE.ring - 0.1, 0)); r.rotation.z = Math.PI / 2;
    return n;
  }
  function platform(parent) {
    const n = group("platform", parent, V(PLATFORM.at[0], 0, PLATFORM.at[1])), w = PLATFORM.half * 2, h = PLATFORM.tall;
    cardBox(w, 0.3, w, V(0, h - 0.15, 0), n);
    for (const x of [-1, 1]) for (const z of [-1, 1]) cardBox(0.8, h - 0.3, 0.8, V(x * (w / 2 - 0.6), (h - 0.3) / 2, z * (w / 2 - 0.6)), n);
    const x = mat("#e8590c", { rough: 0.7 });
    for (const a of [Math.PI / 4, -Math.PI / 4]) { const b = box(w * 0.7, 0.03, 0.4, V(0, h + 0.02, 0), x, n); b.rotation.y = a; }
    n.getChildMeshes().forEach((m) => { m.isPickable = false; });
    return n;
  }
  /* the up-and-down switch: two tags below for the battery, two above for the motor */
  function rocker(parent, meta) {
    const n = group("rocker", parent);
    box(2.2, 1.3, 0.6, V(0, 0, 0), mat("#343a40", { rough: 0.45 }), n, meta);
    for (const x of [-0.6, 0.6]) for (const y of [-0.85, 0.85]) box(0.2, 0.5, 0.1, V(x, y, 0.02), copper(), n, meta);
    for (const [x, y, m] of [[-0.6, -0.5, red()], [0.6, -0.5, black()], [-0.6, 0.5, red()], [0.6, 0.5, black()]]) box(0.26, 0.14, 0.05, V(x, y, -0.32), m, n, meta);
    const lever = group("lever", n, V(0, 0, -0.3)), stick = cyl(0.3, 0.9, V(0, 0, -0.4), steel(), lever, meta); stick.rotation.x = Math.PI / 2;
    return { node: n, set: (way) => { lever.rotation.x = way * 0.55; } };
  }
  function bolt(parent, meta) {
    const n = group("bolt", parent);
    cyl(1.1, 0.4, V(0, 0.1, 0), steel(), n, meta, undefined, 6); cyl(1.6, 0.1, V(0, -0.12, 0), steel(), n, meta);
    const pad = cyl(2.4, 0.6, V(0, 0.1, 0), mat("#ffffff", { alpha: 0.01 }), n, meta); pad.visibility = 0.01;
    return n;
  }

  /* ── the tools: each stands with its working tip at the origin ── */
  let sculpted = null; // the chemistry lab's hand, once it has been fetched
  const HAND = 5.4, BACK = 1;
  const plainHand = (p) => { const g = group("hand", p); const skin = mat("#8d5a3a", { rough: 0.6 }); box(2.3, 2.4, 0.9, V(0, 2.2, 0), skin, g); [[-0.9, 4.1, 1.6], [-0.3, 4.4, 2.1], [0.3, 4.3, 2], [0.9, 4, 1.5]].forEach(([x, y, h]) => cyl(0.52, h, V(x, y, 0), skin, g)); const t = cyl(0.58, 1.7, V(1.5, 2.6, 0), skin, g); t.rotation.z = -0.7; };
  const TOOLS = {
    knife(p) { // a snap-off knife: its blade is a row of slanted pieces
      const g = group("knife", p); g.rotation.z = -0.6; g.rotation.y = 0.5;
      const blade = fit(extrude(B, scene, "blade", [[-0.32, 0.5], [0.32, -0.02], [0.32, 2.6], [-0.32, 2.6]], [], 0.06), steel(), g, V(0, 0, 0.03)); blade.rotation.x = -Math.PI / 2;
      for (let i = 1; i < 4; i++) { const l = box(0.74, 0.03, 0.07, V(0, 0.3 + i * 0.58, 0), mat("#7d858e", { metal: 0.8, rough: 0.4 }), g); l.rotation.z = -0.68; }
      box(0.8, 0.5, 0.42, V(0, 2.2, 0), steel(), g); box(0.92, 5.4, 0.5, V(0, 5, 0), mat("#f2b705", { rough: 0.45 }), g);
      box(0.5, 4.4, 0.54, V(0, 5.2, 0), black(), g); box(0.6, 0.9, 0.7, V(0, 4.2, 0), mat("#e8590c", { rough: 0.4 }), g);
      for (let i = 0; i < 5; i++) box(0.96, 0.08, 0.56, V(0, 2.8 + i * 0.2, 0), black(), g);
    },
    pencil(p) {
      const g = group("pencil", p); g.rotation.z = -0.62; g.rotation.y = 0.5;
      cyl(0.05, 0.35, V(0, 0.17, 0), black(), g, null, 0.2, 12); cyl(0.2, 0.75, V(0, 0.72, 0), mat("#e3bd84", { rough: 0.7 }), g, null, 0.58, 24);
      cyl(0.6, 5.6, V(0, 3.9, 0), mat("#f2b705", { rough: 0.3 }), g, null, undefined, 6); cyl(0.6, 0.5, V(0, 6.95, 0), steel(), g); cyl(0.56, 0.6, V(0, 7.5, 0), mat("#f08ca0", { rough: 0.8 }), g);
    },
    compass(p) {
      const g = group("compass", p);
      for (const s of [-1, 1]) { const l = group("leg", g, V(s * 1.3, 0, 0)); l.rotation.z = s * 0.22; cyl(0.34, 5, V(0, 3.2, 0), steel(), l, null, 0.46); if (s > 0) cyl(0.04, 0.8, V(0, 0.4, 0), mat("#f2b705", { rough: 0.5 }), l, null, 0.5, 8); else cyl(0.02, 0.8, V(0, 0.4, 0), steel(), l, null, 0.2, 8); }
      cyl(0.95, 0.6, V(0, 5.9, 0), mat("#1c6fd1", { rough: 0.35 }), g); cyl(0.4, 1.3, V(0, 6.8, 0), steel(), g);
    },
    eraser(p) { const g = group("eraser", p); g.rotation.z = -0.35; box(1.5, 1.1, 1, V(0, 0.6, 0), mat("#f8f9fa", { rough: 0.85 }), g); box(1.56, 2.2, 1.06, V(0, 2.2, 0), mat("#1c6fd1", { rough: 0.5 }), g); box(1.58, 0.3, 1.08, V(0, 1.6, 0), mat("#f8f9fa", { rough: 0.6 }), g); },
    tape(p) { const g = group("tape", p); box(2.6, 2.6, 1.3, V(1.2, 1.5, 0), mat("#f2b705", { rough: 0.4 }), g); const c = cyl(1.9, 1.34, V(1.2, 1.5, 0), black(), g); c.rotation.x = Math.PI / 2; box(1.6, 0.06, 0.9, V(-0.7, 0.3, 0), mat("#ffe066", { rough: 0.4 }), g); box(0.08, 0.5, 0.95, V(-1.5, 0.2, 0), steel(), g); },
    scissors(p) { const g = group("scissors", p); g.rotation.z = -0.5; for (const s of [-1, 1]) { const a = group("arm", g, V(0, 2.8, s * 0.06)); a.rotation.z = s * 0.14; box(0.42, 3, 0.08, V(0, -1.3, 0), steel(), a); box(0.34, 1.6, 0.14, V(0, 0.9, 0), red(), a); const o = fit(B.MeshBuilder.CreateTorus("o", { diameter: 1.4, thickness: 0.34, tessellation: 24 }, scene), red(), a, V(s * 0.35, 2.3, 0)); o.rotation.x = Math.PI / 2; } const c = cyl(0.4, 0.3, V(0, 2.8, 0), steel(), g); c.rotation.x = Math.PI / 2; },
    punch(p) { const g = group("punch", p); cyl(0.36, 1.2, V(0, 0.6, 0), steel(), g, null, 0.5); cyl(0.9, 2.6, V(0, 2.4, 0), mat("#7048e8", { rough: 0.4 }), g); cyl(1.2, 0.5, V(0, 3.9, 0), black(), g); },
    glue(p) { const g = group("glue", p); g.rotation.z = -0.75; cyl(0.12, 0.9, V(0, 0.45, 0), mat("#e0a64b", { metal: 0.8, rough: 0.3 }), g, null, 0.7); cyl(1.1, 0.5, V(0, 1.1, 0), black(), g); box(1.5, 4, 1.1, V(0, 3.2, 0), mat("#0b7285", { rough: 0.4 }), g); const h = box(1.2, 3.4, 1, V(1.6, 4.4, 0), mat("#0b7285", { rough: 0.4 }), g); h.rotation.z = 1.2; box(0.3, 0.9, 0.5, V(1.1, 3.2, 0), red(), g); cyl(0.55, 1.6, V(0, 5.8, 0), mat("#fff3d6", { rough: 0.2, alpha: 0.85 }), g); },
    screwdriver(p) { const g = group("driver", p); cyl(0.3, 3.4, V(0, 1.7, 0), steel(), g); cyl(1, 2.8, V(0, 4.7, 0), red(), g, null, 0.85); cyl(1.04, 0.3, V(0, 3.5, 0), black(), g); },
    spanner(p) { const g = group("spanner", p); g.rotation.z = -1.1; box(0.8, 5.4, 0.35, V(0, 3.6, 0), steel(), g); for (const s of [-1, 1]) { const j = box(0.45, 1.5, 0.35, V(s * 0.62, 0.35, 0), steel(), g); j.rotation.z = -s * 0.12; } cyl(1.5, 0.36, V(0, 1.2, 0), steel(), g).rotation.x = Math.PI / 2; cyl(1.3, 0.36, V(0, 6.3, 0), steel(), g).rotation.x = Math.PI / 2; },
    strippers(p) { const g = group("strippers", p); g.rotation.z = -0.7; for (const s of [-1, 1]) { const a = group("arm", g, V(0, 1.7, 0)); a.rotation.z = s * 0.16; box(0.5, 1.7, 0.3, V(0, -0.8, s * 0.1), steel(), a); const h = box(0.62, 4.2, 0.6, V(s * 0.35, 2.1, 0), mat("#2f9e44", { rough: 0.4 }), a); h.rotation.z = -s * 0.1; } const c = cyl(0.6, 0.7, V(0, 1.7, 0), steel(), g); c.rotation.x = Math.PI / 2; },
    hand(p) {
      if (!sculpted) return plainHand(p);
      const m = new B.Mesh("hand", scene);
      const data = Object.assign(new B.VertexData(), { positions: sculpted.positions, indices: sculpted.indices, normals: sculpted.normals });
      data.applyToMesh(m);
      fit(m, mat("#8d5a3a", { rough: 0.55 }), p, V(0, 0.15, 0));
      m.scaling.setAll(HAND);
      // reaching in from your side of the table, the back of the hand up
      const x = V(0.42, 0.34, -0.84).normalize(), y = V(0, 1, 0).subtract(x.scale(x.y)).normalize().scale(BACK);
      m.rotationQuaternion = B.Quaternion.RotationQuaternionFromAxis(x, y, B.Vector3.Cross(x, y));
    },
  };
  const tool = (id, parent) => { const n = group(`tool-${id}`, parent); TOOLS[id](n); n.getChildMeshes().forEach((m) => { m.isPickable = false; }); return n; };

  /* ── the test track ── */
  function track(parent) {
    const n = group("track", parent), road = models.painted("road", 512, 512, (g, W, H) => { let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = "#3d3c3a"; g.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { const v = 34 + rnd() * 70; g.fillStyle = `rgba(${v + 2},${v},${v - 3},0.75)`; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2); } }, { rough: 0.95 }), white = mat("#f8f9fa", { rough: 0.8 });
    for (let x = -14; x < TRACK.foot; x += 13) box(Math.min(13, TRACK.foot - x), 0.06, 13, V(x + Math.min(13, TRACK.foot - x) / 2, 0.03, 0), road, n);
    for (let x = -8; x < TRACK.foot - 2; x += 6) box(2.6, 0.02, 0.35, V(x, 0.07, 0), white, n);
    box(0.7, 0.03, 13, V(8.6, 0.075, 0), white, n);
    for (const b of TRACK.bumps) {
      const path = [];
      for (let i = 0; i <= 12; i++) { const x = (i / 12 - 0.5) * TRACK.wide; path.push(V(b + x, 0.06 + TRACK.bump * Math.cos((x / TRACK.wide) * Math.PI) ** 2, 0)); }
      const hump = B.MeshBuilder.CreateRibbon("bump", { pathArray: [path.map((q) => V(q.x, q.y, -6.5)), path.map((q) => V(q.x, q.y, 6.5))], sideOrientation: B.Mesh.DOUBLESIDE }, scene);
      fit(hump, mat("#f2b705", { rough: 0.6 }), n);
    }
    const L = Math.hypot(TRACK.run, rise), ramp = cardBox(L, 0.3, 13, V(TRACK.foot + TRACK.run / 2, rise / 2 - 0.1, 0), n);
    ramp.rotation.z = TRACK.slope;
    const deck = TRACK.end - TRACK.foot - TRACK.run;
    cardBox(deck, 0.3, 13, V(TRACK.foot + TRACK.run + deck / 2, rise - 0.13, 0), n);
    for (const x of [TRACK.foot + TRACK.run + 1, TRACK.end - 1]) for (const z of [-5.6, 5.6]) cardBox(0.9, rise - 0.28, 0.9, V(x, (rise - 0.28) / 2, z), n);
    for (const z of [-5.6, 5.6]) cardBox(0.5, rise * 0.5 - 0.2, 0.5, V(TRACK.foot + TRACK.run * 0.5, rise * 0.25 - 0.1, z), n);
    cyl(0.28, 8, V(TRACK.flag, rise + 4, 5.4), mat("#e3bd84", { rough: 0.7 }), n);
    const flag = models.painted("flag", 160, 96, (g) => { for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) { g.fillStyle = (i + j) % 2 ? "#17161a" : "#ffffff"; g.fillRect(i * 16, j * 16, 16, 16); } }, { rough: 0.8 });
    const f = fit(B.MeshBuilder.CreatePlane("flag", { width: 4.4, height: 2.6, sideOrientation: B.Mesh.DOUBLESIDE }, scene), flag, n, V(TRACK.flag + 2.2, rise + 6.6, 5.4));
    f.metadata = { flag: true };
    n.getChildMeshes().forEach((m) => { m.isPickable = false; });
    return n;
  }

  return { instrument, steelRule, compassSet, fin, useHand: (shape) => { sculpted = shape; }, group, cuttingMat, sheet, flat, net, tube4, wheel, straw, skewer, gear: gearOf, motor, battery, toggle, cord, WIRES, looseWire, blob, ringAt, screw, bolt, block,
    spool, trolley, tray, coin, hook, crate, platform, rocker, tool, track, box, tube, mat, string };
}
