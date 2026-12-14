/* What everything in the Maker Workshop looks like: the cutting mat, cardboard, the truck's
   pieces and parts, the tools, the test track. One unit is a centimetre. */
import { CARD } from "./cut.js";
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
    g.fillStyle = "#c9995f"; g.fillRect(0, 0, W, H);
    for (let y = 0; y < 384; y += 9) { g.fillStyle = `rgba(120,78,36,${0.05 + rnd() * 0.06})`; g.fillRect(0, y, W, 3); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? "90,56,24" : "255,236,200"},${rnd() * 0.16})`; g.fillRect(rnd() * W, rnd() * 384, 1 + rnd() * 5, 1); }
    g.fillStyle = "#a9794a"; g.fillRect(0, 384, W, 128);
    g.strokeStyle = "#dfb783"; g.lineWidth = 13; g.beginPath();
    for (let x = 0; x <= W; x += 4) g.lineTo(x, 448 + Math.sin((x / W) * Math.PI * 2 * 24) * 40);
    g.stroke();
    g.fillStyle = "#b98a55"; g.fillRect(0, 384, W, 14); g.fillRect(0, 498, W, 14);
  }, { rough: 0.92 });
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
  const SHEET = { w: 21, d: 17.4, px: 48 };
  function sheet(parent) {
    const n = group("sheet", parent, V(0, 0.14, 0));
    cardBox(SHEET.w, CARD, SHEET.d, V(0, CARD / 2, 0), n, { sheet: true });
    const tex = new B.DynamicTexture("lines", { width: SHEET.w * SHEET.px, height: SHEET.d * SHEET.px }, scene, true);
    tex.hasAlpha = true;
    const m = new B.StandardMaterial("lines", scene);
    Object.assign(m, { diffuseTexture: tex, emissiveColor: B.Color3.White(), disableLighting: true, useAlphaFromDiffuseTexture: true });
    const over = B.MeshBuilder.CreateGround("lines", { width: SHEET.w, height: SHEET.d }, scene);
    fit(over, m, n, V(0, CARD + 0.02, 0));
    over.isPickable = false;
    const X = (x) => (x + SHEET.w / 2) * SHEET.px, Y = (z) => (SHEET.d / 2 - z) * SHEET.px;
    return {
      node: n,
      /* lines: what cutLine made; fold: [from, to] pairs */
      draw(lines, fold) {
        const g = tex.getContext();
        g.clearRect(0, 0, SHEET.w * SHEET.px, SHEET.d * SHEET.px);
        g.lineCap = "round"; g.lineJoin = "round";
        g.strokeStyle = "#2b5fa8"; g.lineWidth = 4; g.setLineDash([16, 14]);
        for (const [a, b] of fold) { g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); g.stroke(); }
        g.setLineDash([]);
        for (const l of lines) {
          const run = (want, style, width) => {
            g.strokeStyle = style; g.lineWidth = width; g.beginPath();
            l.at.forEach((p, i) => { const q = l.at[(i + 1) % l.at.length]; if (!!(l.cut[i] && l.cut[(i + 1) % l.at.length]) === want) { g.moveTo(X(p[0]), Y(p[1])); g.lineTo(X(q[0]), Y(q[1])); } });
            g.stroke();
          };
          run(false, "#3c342b", 5);
          run(true, "#f4dcb6", 12);
          run(true, "#2a1a0c", 6);
        }
        tex.update();
      },
    };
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
        const glass = ["#9fd8f0", { rough: 0.12 }], mid = s * h * 0.4;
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
    const disc = cyl((r - 0.07) * 2, 0.28, V(0, 0, 0), m, n, meta, undefined, 40); disc.rotation.x = Math.PI / 2;
    for (let k = 0; k < teeth; k++) { const a = (k / teeth) * Math.PI * 2, t = box(0.2, 0.15, 0.27, V(Math.cos(a) * (r + 0.01), Math.sin(a) * (r + 0.01), 0), m, n, meta); t.rotation.z = a; }
    const hub = cyl(0.5, 0.42, V(0, 0, 0), m, n, meta); hub.rotation.x = Math.PI / 2;
    if (r > 0.7) for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4, h = cyl(r * 0.36, 0.3, V(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, 0), mat("#20242a", { rough: 0.8 }), n, meta); h.rotation.x = Math.PI / 2; }
    return n;
  }
  const PAIR = { 8: "#f2b705", 16: "#1c6fd1", 24: "#2f9e44" };
  const gearOf = (teeth, parent, meta) => gear(teeth, parent, PAIR[teeth], meta);

  /* the motor in its bracket; its shaft runs out along +z */
  function motor(parent, meta) {
    const n = group("motor", parent), can = cyl(1.9, 2.7, V(0, 0, 0), steel(), n, meta); can.rotation.x = Math.PI / 2;
    const back = cyl(1.86, 0.5, V(0, 0, -1.5), mat("#f1efe9", { rough: 0.5 }), n, meta); back.rotation.x = Math.PI / 2;
    const nose = cyl(0.7, 0.3, V(0, 0, 1.45), steel(), n, meta); nose.rotation.x = Math.PI / 2;
    const strap = box(0.5, 0.1, 3.6, V(-0.1, 1.15 - CARD / 2 - 0.06, 0), black(), n, meta);
    void strap;
    for (const z of [-1, 1]) box(1.9, 0.16, 0.5, V(0, 0.94, z * 1.0), black(), n, meta);
    for (const [x, m] of [[-0.4, red()], [0.4, black()]]) { box(0.26, 0.5, 0.06, V(x, -0.15, -1.85), copper(), n, meta); box(0.3, 0.16, 0.12, V(x, 0.12, -1.8), m, n, meta); }
    const shaft = group("shaft", n, V(0, 0, 0));
    const rod = cyl(0.2, 1.3, V(0, 0, 1.9), steel(), shaft, meta); rod.rotation.x = Math.PI / 2;
    return { node: n, shaft };
  }
  function battery(parent, meta) {
    const n = group("battery", parent);
    box(4.5, 1.5, 2.4, V(0, 0, 0), mat("#d9822b", { metal: 0.35, rough: 0.35 }), n, meta);
    box(1.6, 1.52, 2.42, V(-1.1, 0, 0), black(), n, meta);
    const word = models.painted("pp3", 256, 128, (g) => { g.fillStyle = "#d9822b"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#fff"; g.font = "800 86px 'JetBrains Mono', monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("9V", 128, 66); }, { rough: 0.35 });
    const label = fit(B.MeshBuilder.CreateGround("label", { width: 2.2, height: 1.1 }, scene), word, n, V(0.9, -0.76, 0), meta); label.rotation.x = Math.PI;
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
    const c = tube(path, 0.1, mat(hex, { rough: 0.4 }), parent, meta, 8);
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
    knife(p) { const g = group("knife", p); g.rotation.z = -0.6; g.rotation.y = 0.5; const b = box(0.5, 1.5, 0.06, V(0, 0.8, 0), steel(), g); b.rotation.z = 0.12; box(0.7, 5.6, 0.45, V(0, 4.2, 0), mat("#f2b705", { rough: 0.4 }), g); box(0.74, 1.2, 0.5, V(0, 5.4, 0), black(), g); box(0.3, 0.6, 0.6, V(0, 3.2, 0), black(), g); },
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
    const n = group("track", parent), road = mat("#495057", { rough: 0.9 }), white = mat("#f8f9fa", { rough: 0.8 });
    box(TRACK.foot + 14, 0.06, 13, V((TRACK.foot - 14) / 2, 0.03, 0), road, n);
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

  return { useHand: (shape) => { sculpted = shape; }, group, cuttingMat, sheet, flat, net, tube4, wheel, straw, skewer, gear: gearOf, motor, battery, toggle, cord, WIRES, looseWire, blob, ringAt, screw, bolt, block,
    spool, trolley, tray, coin, hook, crate, platform, rocker, tool, track, box, tube, mat, string };
}
