/* What the robot's and the drone's parts look like: geared motor, caster, the two control boards,
   the drone motor and its propellers. Each stands as world.js says. */
export function createGadgets({ B, scene, V, models }, T) {
  const { group, box, cyl, ball, tube, mat } = T, HALF = Math.PI / 2;
  const steel = () => mat("#cfd3d9", { metal: 0.9, rough: 0.28 }), black = () => mat("#1b1b1f", { rough: 0.45 }), gold = () => mat("#e0b550", { metal: 0.9, rough: 0.3 });
  const along = (d, h, at, m, parent, meta, d2) => { const c = cyl(d, h, at, m, parent, meta, d2); c.rotation.x = HALF; return c; }; // lying along z
  const kept = new Map(), once = (id, make) => { if (!kept.has(id)) kept.set(id, make()); return kept.get(id); };

  /* the yellow gearbox with its little motor behind, as robot kits have */
  function geared(parent, meta) {
    const n = group("geared", parent), yellow = mat("#f4c20d", { rough: 0.42 }), grey = mat("#b9bec4", { metal: 0.85, rough: 0.35 });
    box(3.5, 1.8, 1.7, V(-0.85, 0, 0.05), yellow, n, meta); box(3.1, 1.5, 0.3, V(-0.95, 0, 0.95), yellow, n, meta); // the two halves of its case
    box(3.52, 1.82, 0.05, V(-0.85, 0, 0.15), mat("#b98f00", { rough: 0.6 }), n, meta);
    for (const [x, y] of [[-2.35, 0.68], [0.6, 0.68], [-2.35, -0.68], [0.6, -0.68]]) along(0.26, 0.1, V(x, y, 0.94), steel(), n, meta);
    const can = cyl(1.5, 1.5, V(1.65, 0, 0), grey, n, meta); can.rotation.z = HALF;
    const end = cyl(1.42, 0.28, V(2.46, 0, 0), mat("#f1efe9", { rough: 0.5 }), n, meta); end.rotation.z = HALF;
    box(0.5, 1.86, 1.5, V(1.2, 0, 0), mat("#e9ecef", { rough: 0.35 }), n, meta); // the clear strap that holds the motor in
    for (const [z, m] of [[-0.45, mat("#d62828", { rough: 0.4 })], [0.45, black()]]) { box(0.36, 0.08, 0.3, V(2.7, 0.15, z), mat("#c8793a", { metal: 0.9, rough: 0.3 }), n, meta); box(0.14, 0.3, 0.34, V(2.58, 0.15, z), m, n, meta); }
    along(0.62, 0.16, V(-1.7, 0, 1.14), mat("#c79a00", { rough: 0.6 }), n, meta);
    along(0.4, 1.12, V(-1.7, 0, 1.64), mat("#f8f9fa", { rough: 0.4 }), n, meta); // a white shaft
    return n;
  }
  function caster(parent, meta) {
    const n = group("caster", parent);
    box(1.8, 0.2, 1.8, V(0, -1.85, 0), steel(), n, meta);
    for (const s of [-1, 1]) cyl(0.3, 0.1, V(s * 0.62, -1.72, 0), gold(), n, meta, 0.3, 6);
    cyl(0.5, 2, V(0, -0.8, 0), steel(), n, meta);
    cyl(1.2, 1, V(0, 0.65, 0), mat("#3b3f45", { metal: 0.6, rough: 0.4 }), n, meta, 1.36);
    ball(1.26, V(0, 1.32, 0), steel(), n, meta);
    return n;
  }
  /* a circuit board with its print on it */
  function board(id, w, d, colour, paint, parent, meta) {
    const n = group(id, parent), print = once(id, () => models.painted(id, 512, Math.round((512 * d) / w), (g, W, H) => {
      g.fillStyle = colour; g.fillRect(0, 0, W, H);
      g.strokeStyle = "rgba(255,255,255,0.16)"; g.lineWidth = 5;
      for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(40 + i * 52, 30); g.lineTo(40 + i * 52, 120 + (i % 3) * 60); g.lineTo(90 + i * 46, 190 + (i % 3) * 60); g.lineTo(90 + i * 46, H - 30); g.stroke(); }
      g.fillStyle = "#ffffff"; g.strokeStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle";
      paint(g, W, H);
    }, { rough: 0.4 }));
    box(w, 0.18, d, V(0, -0.03, 0), mat(colour, { rough: 0.5 }), n, meta);
    const top = B.MeshBuilder.CreateGround("print", { width: w, height: d }, scene); top.material = print; top.parent = n; top.position = V(0, 0.065, 0); top.metadata = meta;
    const post = (x, z, m) => { cyl(0.3, 0.24, V(x, 0.18, z), mat(m, { rough: 0.4 }), n, meta); cyl(0.17, 0.28, V(x, 0.18, z), gold(), n, meta); };
    return { n, post };
  }
  const arrow = (g, x, y, l) => { g.lineWidth = 16; g.beginPath(); g.moveTo(x - l, y); g.lineTo(x + l, y); g.moveTo(x + l - 34, y - 34); g.lineTo(x + l, y); g.lineTo(x + l - 34, y + 34); g.stroke(); };
  function driver(parent, meta) { // (the print's top edge is the far side, +z: the robot's left)
    const { n, post } = board("robotboard", 3.2, 3.8, "#16325c", (g, W, H) => { g.font = "700 46px 'JetBrains Mono', monospace"; g.fillText("LEFT", W * 0.3, 60); g.fillText("RIGHT", W * 0.3, H - 60); g.font = "700 60px 'JetBrains Mono', monospace"; g.fillText("+", W * 0.53, 110); g.fillText("−", W * 0.84, 110); g.fillText("+", W * 0.53, H - 110); g.fillText("−", W * 0.84, H - 110); g.fillText("+", W * 0.2, H * 0.37); g.fillText("−", W * 0.2, H * 0.63); arrow(g, W * 0.8, H / 2, 60); }, parent, meta);
    box(1.15, 0.3, 1.15, V(0, 0.2, 0), black(), n, meta);
    for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) box(0.09, 0.06, 0.2, V(i * 0.22, 0.1, s * 0.66), steel(), n, meta);
    for (const z of [-1.6, 1.6]) { post(0.1, z, "#d62828"); post(1.1, z, "#343a40"); }
    post(-1.35, 0.5, "#d62828"); post(-1.35, -0.5, "#343a40"); post(1.35, 0.75, "#f8f9fa"); // and pin 6, for a sensor
    return n;
  }
  /* a distance sensor: it sends out a click it cannot hear, and times the echo off a wall. It stands
     on its edge, its two eyes forward (+x), its three pins at the back */
  function eye(parent, meta) {
    const n = group("eye", parent), blue = mat("#1c6fd1", { rough: 0.45 }), mesh = mat("#2b2d31", { rough: 0.8 });
    box(0.16, 2, 4.4, V(0, 0, 0), blue, n, meta);
    for (const z of [-1.2, 1.2]) {
      const can = cyl(1.5, 0.9, V(0.5, 0, z), steel(), n, meta); can.rotation.z = HALF;
      const face = cyl(1.2, 0.05, V(0.96, 0, z), mesh, n, meta); face.rotation.z = HALF;
    }
    box(0.5, 0.36, 0.7, V(0.2, -0.6, 0), mat("#c0c4ca", { metal: 0.8, rough: 0.3 }), n, meta); // its crystal
    for (const [z, m] of [[0.6, "#d62828"], [0, "#f8f9fa"], [-0.6, "#343a40"]]) { box(0.36, 0.08, 0.08, V(-0.2, 0.7, z), gold(), n, meta); box(0.16, 0.26, 0.26, V(-0.36, 0.7, z), mat(m, { rough: 0.4 }), n, meta); }
    return n;
  }
  function pilot(parent, meta) {
    const { n, post } = board("flightboard", 2.6, 2.6, "#1f6f43", (g, W, H) => { g.font = "700 84px 'JetBrains Mono', monospace"; g.fillText("A", W * 0.7, 88); g.fillText("B", W * 0.7, H - 88); g.fillText("C", W * 0.3, H - 88); g.fillText("D", W * 0.3, 88); g.font = "700 64px 'JetBrains Mono', monospace"; g.fillText("+", W * 0.2, H * 0.36); g.fillText("−", W * 0.2, H * 0.64); arrow(g, W * 0.8, H / 2, 56); }, parent, meta);
    const chip = box(0.75, 0.22, 0.75, V(0, 0.17, 0), black(), n, meta); chip.rotation.y = Math.PI / 4;
    box(0.12, 0.12, 0.12, V(0.55, 0.13, 0), mat("#69db7c", { glow: 0.6 }), n, meta);
    for (const [x, z] of [[0.95, 1.05], [0.95, -1.05], [-0.95, -1.05], [-0.95, 1.05]]) post(x, z, "#f8f9fa");
    post(-1.1, 0.35, "#d62828"); post(-1.1, -0.35, "#343a40");
    return n;
  }
  function mini(parent, meta) {
    const n = group("mini", parent);
    along(0.92, 1.7, V(0, 0, 0.02), steel(), n, meta);
    along(1, 0.26, V(0, 0, -0.87), black(), n, meta);
    along(0.94, 0.14, V(0, 0, 0.93), mat("#9aa1a9", { metal: 0.9, rough: 0.4 }), n, meta);
    along(0.34, 0.12, V(0, 0, 1.04), gold(), n, meta);
    along(0.12, 0.75, V(0, 0, 1.37), steel(), n, meta);
    box(0.5, 0.34, 0.3, V(0, 0.5, -0.72), mat("#f8f9fa", { rough: 0.4 }), n, meta); // its plug
    return n;
  }
  /* two blades, twisted: the two kinds are each other in a mirror */
  function prop(hand, parent, meta) {
    const n = group("prop", parent), m = mat(hand > 0 ? "#f76707" : "#26262b", { rough: 0.35 });
    along(0.62, 0.36, V(0, 0, 0), m, n, meta, 0.5);
    along(0.16, 0.38, V(0, 0, 0.01), black(), n, meta);
    for (const s of [0, Math.PI]) {
      const edges = [[], []];
      for (let i = 0; i <= 12; i++) {
        const f = i / 12, r = 0.2 + f * 2.9, wide = (0.16 + 0.5 * Math.sin(Math.min(1, f * 1.15 + 0.12) * Math.PI) ** 0.7) * (i === 12 ? 0.35 : 1), twist = (0.75 - f * 0.5) * hand;
        for (const [k, u] of [[0, -wide], [1, wide]]) { const x = r, y = u * Math.cos(twist), z = u * Math.sin(twist); edges[k].push(V(x * Math.cos(s) - y * Math.sin(s), x * Math.sin(s) + y * Math.cos(s), z)); }
      }
      const b = B.MeshBuilder.CreateRibbon("blade", { pathArray: edges, sideOrientation: B.Mesh.DOUBLESIDE }, scene);
      b.material = m; b.parent = n; b.metadata = meta;
    }
    return n;
  }
  void tube;
  const MAKE = { geared, caster, driver, eye, pilot, mini, prop: (p, m) => prop(1, p, m), prop2: (p, m) => prop(-1, p, m) };
  return (kind, parent, meta) => (MAKE[kind] ? { node: MAKE[kind](parent, meta) } : null);
}
