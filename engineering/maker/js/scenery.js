/* What the hurdle course and the yard look like: roads, cobbles, sand, a low bridge, a ditch, a
   hill, a barrier, cones. course.js says where everything is; nothing here decides anything. */
import { MAZE, SKY, mazeFloor, tileAt } from "./robotics.js";
import { BUMPS, COBBLES, GATE, DITCH, SAND, KERB, HILL, STOP, FINISH, END, BEGIN, HURDLES, YARD, ground } from "./course.js";

export const DECK = 1.2; // the road stands this high off the table, so that the ditch can be a ditch
export const SHIFT = (END + BEGIN) / 2; // the table's middle is the road's middle

/* T: what things.js makes */
export function createScenery({ B, scene, V, models }, T) {
  const { group, box, cyl, cardBox, mat } = T, HALF = 6.5, kept = new Map();
  const once = (id, make) => { if (!kept.has(id)) kept.set(id, make()); return kept.get(id); };
  const dust = (n) => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const speckled = (id, base, marks, rough = 0.95) => once(id, () => models.painted(id, 512, 512, (g, W, H) => { const r = dust(7); g.fillStyle = base; g.fillRect(0, 0, W, H); marks(g, W, H, r); }, { rough })), tiled = (m) => { m.baseTexture.wrapU = m.baseTexture.wrapV = B.Texture.WRAP_ADDRESSMODE; return m; };
  const road = () => speckled("road", "#3d3c3a", (g, W, H, r) => { for (let i = 0; i < 5200; i++) { const v = 34 + r() * 70; g.fillStyle = `rgba(${v + 2},${v},${v - 3},0.75)`; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); } });
  const sand = () => speckled("sand", "#d9b878", (g, W, H, r) => { for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "120,86,40" : "255,238,196"},${0.2 + r() * 0.4})`; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); } for (let i = 0; i < 26; i++) { g.strokeStyle = "rgba(130,94,46,0.22)"; g.lineWidth = 3; g.beginPath(); const x = r() * W; for (let y = 0; y <= H; y += 16) g.lineTo(x + Math.sin(y / 40 + i) * 7, y); g.stroke(); } });
  const stones = () => speckled("stones", "#5d574f", (g, W, H, r) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) { const v = 128 + r() * 50, y = ((j + (i % 2) / 2) * H) / 9; g.fillStyle = `rgb(${v + 6},${v},${v - 10})`; for (const o of [0, -H]) { g.beginPath(); g.ellipse((i + 0.5) * (W / 4), y + o + H / 18, W / 9, H / 20, 0, 0, 7); g.fill(); } } }, 0.85);
  const slabs = () => speckled("slabs", "#b7b3aa", (g, W, H, r) => { for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "90,86,78" : "236,232,222"},0.35)`; g.fillRect(r() * W, r() * H, 2, 2); } g.strokeStyle = "#7d7970"; g.lineWidth = 7; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo((i * W) / 2, 0); g.lineTo((i * W) / 2, H); g.moveTo(0, (i * H) / 2); g.lineTo(W, (i * H) / 2); g.stroke(); } });
  const stripes = (id, a, b) => once(id, () => models.painted(id, 512, 64, (g, W, H) => { g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b; for (let x = -H; x < W; x += 128) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + 64, H); g.lineTo(x + 64 + H, 0); g.lineTo(x + H, 0); g.fill(); } }, { rough: 0.6 }));
  const words = (text, { w = 512, h = 128, bg = "#fffdf8", ink = "#1d1a16", size = 64 } = {}) => once(`words:${text}`, () => models.painted("words", w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.font = `700 ${size}px 'JetBrains Mono', monospace`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2 + 4, w - 30); }, { rough: 0.8 }));
  const check = () => once("check", () => models.painted("check", 512, 128, (g) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? "#17161a" : "#ffffff"; g.fillRect(i * 32, j * 32, 32, 32); } }, { rough: 0.8 }));
  const white = () => mat("#f8f9fa", { rough: 0.8 });

  /* a strip of something from x0 to x1, following the ground */
  function strip(x0, x1, material, parent, { half = HALF, high = (x) => ground(x, 2), by = 12, step = 0.5, up = 0 } = {}) {
    const n = Math.max(1, Math.ceil((x1 - x0) / step)), sides = [[], []], uv = [];
    for (const [k, z] of [[0, half], [1, -half]]) for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; sides[k].push(V(x, high(x) + up, z)); uv.push(new B.Vector2(x / by, z / by)); }
    const m = B.MeshBuilder.CreateRibbon("strip", { pathArray: sides, uvs: uv, sideOrientation: B.Mesh.FRONTSIDE }, scene);
    m.material = material; m.parent = parent; m.receiveShadows = true;
    return m;
  }
  const flat = (x0, x1, material, parent, o) => strip(x0, x1, material, parent, { step: 999, high: () => 0, ...o });
  const board = (w, h, at, material, parent) => { const m = B.MeshBuilder.CreatePlane("board", { width: w, height: h }, scene); m.material = material; m.parent = parent; m.position = at; return m; };
  const still = (n) => { n.getChildMeshes().forEach((m) => { m.isPickable = false; m.receiveShadows = true; }); return n; };

  /* → { node, open() } */
  function course(parent) {
    const n = group("course", parent, V(-SHIFT, DECK, 0)), tarmac = tiled(road()), h = DITCH.wide / 2, ink = mat("#1b1b1f", { rough: 0.6 }), yellow = mat("#f2b705", { rough: 0.6 });
    // the road itself: thick card, with a gap in it
    for (const [a, b] of [[BEGIN, DITCH.at - h], [DITCH.at + h, END]]) cardBox(b - a, DECK - 0.04, HALF * 2, V((a + b) / 2, -DECK / 2 - 0.02, 0), n);
    flat(DITCH.at - h, DITCH.at + h, mat("#14110e", { rough: 1 }), n, { up: -DECK + 0.06 });
    for (const [a, b] of [[BEGIN, COBBLES.from], [COBBLES.to, DITCH.at - h], [DITCH.at + h, SAND.from], [SAND.to, KERB.from - 1], [KERB.to + 1, HILL.from], [HILL.to, END]]) flat(a, b, tarmac, n);
    strip(COBBLES.from, COBBLES.to, tiled(stones()), n, { by: COBBLES.every * 4, step: COBBLES.every / 6 });
    strip(SAND.from, SAND.to, tiled(sand()), n, { high: (x) => 0.05 + 0.1 * Math.sin(x * 1.7) * Math.sin(x * 0.63) });
    strip(KERB.from - 1, KERB.to + 1, tiled(slabs()), n, { step: 1, by: 7 });
    for (const x of [KERB.from - 0.5, KERB.to + 0.5]) strip(x - 0.5, x + 0.5, yellow, n, { step: 0.5, up: 0.02 });
    for (const b of BUMPS.at) strip(b - BUMPS.wide / 2, b + BUMPS.wide / 2, yellow, n, { step: 0.25, up: 0.02 });
    for (const x of [DITCH.at - h - 0.35, DITCH.at + h + 0.35]) box(0.5, 0.03, HALF * 2, V(x, 0.02, 0), yellow, n);
    // dashes down the middle, all in one piece
    const dashes = [];
    for (const [a, b] of [[14, 24], [42, COBBLES.from], [COBBLES.to + 1, DITCH.at - 3], [DITCH.at + 4, SAND.from], [SAND.to + 1, KERB.from - 3], [KERB.to + 3, HILL.from], [HILL.to + 2, STOP.from - 2], [STOP.to + 3, FINISH - 2]]) for (let x = a; x + 2.6 <= b; x += 6) dashes.push(box(2.6, 0.02, 0.35, V(x + 1.3, 0.02, 0), white(), null));
    if (dashes.length) { const all = B.Mesh.MergeMeshes(dashes, true, true); all.parent = n; }
    box(0.7, 0.03, HALF * 2, V(8.6, 0.02, 0), white(), n);
    // the low bridge
    for (const s of [-1, 1]) cardBox(4, GATE.tall + 1.8, 1.4, V(GATE.at + 2, (GATE.tall + 1.8) / 2, s * (GATE.wide / 2 + 0.7)), n);
    cardBox(4, 1.7, GATE.wide + 2.8, V(GATE.at + 2, GATE.tall + 0.9, 0), n);
    { const b = board(GATE.wide + 2.6, 1.5, V(GATE.at - 0.04, GATE.tall + 0.9, 0), stripes("gate", "#f2b705", "#1b1b1f"), n); b.rotation.y = Math.PI / 2; const t = board(4.6, 1.3, V(GATE.at - 0.08, GATE.tall + 0.9, 0), words(`${GATE.tall} cm`, { w: 512, h: 146, size: 100 }), n); t.rotation.y = Math.PI / 2; }
    // the hill: a road on cardboard
    const L = Math.hypot(HILL.up, HILL.high);
    for (const s of [1, -1]) { const r = cardBox(L, 0.3, HALF * 2, V((s > 0 ? HILL.from : HILL.over) + HILL.up / 2, HILL.high / 2 - 0.17, 0), n); r.rotation.z = s * HILL.slope; }
    cardBox(HILL.deck, 0.3, HALF * 2, V(HILL.top + HILL.deck / 2, HILL.high - 0.17, 0), n);
    strip(HILL.from, HILL.to, tarmac, n, { step: 1, up: 0.02 });
    for (const x of [HILL.from + HILL.up * 0.55, HILL.top + 1, HILL.over - 1, HILL.to - HILL.up * 0.55]) for (const z of [-5.6, 5.6]) { const t = ground(x) - 0.4; cardBox(0.9, t, 0.9, V(x, t / 2, z), n); }
    // the stop box and its barrier
    for (const [x, w, z, d] of [[STOP.from, 0.6, 0, HALF * 2 - 1], [STOP.to - 1.2, 0.6, 0, HALF * 2 - 1], [(STOP.from + STOP.to) / 2 - 0.6, STOP.to - STOP.from - 1.2, HALF - 0.8, 0.4], [(STOP.from + STOP.to) / 2 - 0.6, STOP.to - STOP.from - 1.2, 0.8 - HALF, 0.4]]) box(w, 0.03, d, V(x, 0.02, z), white(), n);
    const post = HALF + 0.9, arm = group("arm", n, V(STOP.to + 0.5, 4.4, post));
    cyl(0.9, 5, V(STOP.to + 0.5, 2.5 - DECK / 2, post), ink, n);
    box(HALF * 2 + 2.6, 0.8, 0.5, V(0, 0, -HALF - 0.9), stripes("barrier", "#f8f9fa", "#d62828"), arm).rotation.y = Math.PI / 2;
    // the finish
    for (const s of [-1, 1]) cyl(0.5, 14, V(FINISH, 7 - DECK / 2, s * (HALF + 0.7)), mat("#e3bd84", { rough: 0.7 }), n);
    { const b = board(HALF * 2 + 1.4, 2.8, V(FINISH, 12.4, 0), check(), n); b.rotation.y = Math.PI / 2; b.metadata = { flag: true }; }
    flat(FINISH - 1, FINISH + 1, check(), n, { by: 8, up: 0.03 });
    // a numbered sign before each hurdle
    const signs = [BUMPS.at[0] - 6, COBBLES.from - 3, GATE.at - 10, DITCH.at - 6, SAND.from - 3, KERB.from - 6, HILL.from - 4, STOP.from - 6, FINISH - 7];
    HURDLES.forEach((q, i) => {
      cyl(0.3, 7.6, V(signs[i], 3.8 - DECK / 2, HALF + 1.3), mat("#e3bd84", { rough: 0.7 }), n);
      board(7.4, 2.3, V(signs[i], 7.2, HALF + 1.1), words(`${i + 1} ${q.name}`, { w: 512, h: 160, size: 54 }), n);
    });
    still(n);
    return { node: n, arm: (a) => { arm.rotation.x = a; } };
  }

  /* → { node, cones: [node…] } */
  function yard(parent) {
    const n = group("yard", parent), b = YARD.bay, line = white();
    const floor = strip(-YARD.x, YARD.x, tiled(road()), n, { half: YARD.z, high: () => 0.06, step: 999 });
    floor.receiveShadows = true;
    for (const s of [-1, 1]) { cardBox(YARD.x * 2 + 2, 2.4, 1, V(0, 1.2, s * (YARD.z + 0.5)), n); cardBox(1, 2.4, YARD.z * 2, V(s * (YARD.x + 0.5), 1.2, 0), n); }
    // a bay to park in, a row of cones to weave through, a ring round the middle
    for (const s of [-1, 1]) box(0.5, 0.03, b.d, V(b.x + (s * b.w) / 2, 0.08, b.z), line, n);
    box(b.w + 0.5, 0.03, 0.5, V(b.x, 0.08, b.z + b.d / 2), line, n);
    { const p = B.MeshBuilder.CreateGround("p", { width: 7, height: 7 }, scene); p.material = words("P", { w: 256, h: 256, bg: "#1864ab", ink: "#ffffff", size: 190 }); p.parent = n; p.position = V(b.x, 0.09, b.z); }
    const dash = [];
    for (let x = -56; x < 56; x += 8) dash.push(box(4, 0.02, 0.4, V(x, 0.08, -22), line, null));
    const all = B.Mesh.MergeMeshes(dash, true, true); all.parent = n;
    const orange = mat("#f76707", { rough: 0.55 });
    const cones = YARD.cones.map(([x, z]) => { const c = group("cone", n, V(x, 0.08, z)); box(2.1, 0.2, 2.1, V(0, 0.1, 0), orange, c); cyl(1.6, 2.9, V(0, 1.6, 0), orange, c, null, 0.35, 18); cyl(1.18, 0.7, V(0, 1.7, 0), line, c, null, 0.86, 18); return c; });
    still(n);
    return { node: n, cones };
  }
  /* the robot's maze: → { node, next(i) } */
  function maze(parent, M = MAZE) {
    const n = group("maze", parent), T_ = MAZE.tile, W = MAZE.cols * T_, D = MAZE.rows * T_, yellow = mat("#f2b705", { rough: 0.6 });
    cardBox(W + 2, 0.5, D + 2, V(0, -0.14, 0), n);
    const tiles = once("tiles", () => models.painted("tiles", 1120, 800, (g, w, h) => { const r = dust(5), u = w / MAZE.cols; for (let i = 0; i < MAZE.cols; i++) for (let j = 0; j < MAZE.rows; j++) { g.fillStyle = (i + j) % 2 ? "#cfc8b8" : "#b9b09c"; g.fillRect(i * u, j * u, u, u); } for (let i = 0; i < 7000; i++) { g.fillStyle = `rgba(90,80,60,${r() * 0.12})`; g.fillRect(r() * w, r() * h, 2, 2); } g.strokeStyle = "#b3aa96"; g.lineWidth = 3; for (let i = 0; i <= MAZE.cols; i++) { g.beginPath(); g.moveTo(i * u, 0); g.lineTo(i * u, h); g.stroke(); } for (let j = 0; j <= MAZE.rows; j++) { g.beginPath(); g.moveTo(0, j * u); g.lineTo(w, j * u); g.stroke(); } }, { rough: 0.75 }));
    { const f = B.MeshBuilder.CreateGround("tiles", { width: W, height: D }, scene); f.material = tiles; f.parent = n; f.position.y = 0.12; }
    for (const s of [-1, 1]) { cardBox(W + 2, 5, 0.6, V(0, 2.5, s * (D / 2 + 0.4)), n); cardBox(0.6, 5, D + 1.4, V(s * (W / 2 + 0.4), 2.5, 0), n); }
    for (const e of M.walls) { const [a, b] = e.split("|").map((q) => tileAt(q.split(",").map(Number))), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; if (a[0] !== b[0]) cardBox(0.6, 5, T_ + 0.6, V(x, 2.6, z), n); else cardBox(T_ + 0.6, 5, 0.6, V(x, 2.6, z), n); }
    const [sx, sz] = tileAt([4.5, 2]), [rx, rz] = tileAt(MAZE.ridge), [dx, dz] = tileAt([5, 3.5]);
    if (!M.seek) {
    const sill = group("sill", n, V(sx, 0.12, sz)), hump = group("hump", n, V(rx, 0.12, rz));
    strip(-1.2, 1.2, yellow, sill, { half: T_ / 2 - 0.4, high: (x) => mazeFloor(sx + x, sz), step: 0.2 });
    strip(-7.8, 7.8, tiled(road()), hump, { half: T_ / 2 - 0.4, high: (x) => mazeFloor(rx + x, rz) + 0.02, step: 0.6 });
    for (const s of [-1, 1]) { const w = (T_ - MAZE.doorWide) / 2; cardBox(w, MAZE.doorTall, 1, V(dx + s * (MAZE.doorWide / 2 + w / 2), MAZE.doorTall / 2, dz), n); }
    cardBox(T_, 1, 1, V(dx, MAZE.doorTall + 0.5, dz), n);
    board(5, 1.4, V(dx, MAZE.doorTall + 1.8, dz - 0.6), words(`${MAZE.doorWide} cm`, { w: 512, h: 144, size: 100 }), n);
    }
    const disc = (i, at) => { const p = B.MeshBuilder.CreateDisc("pad", { radius: 5, tessellation: 40 }, scene); p.material = once(`pad${i}`, () => models.painted(`pad${i}`, 256, 256, (g) => { g.fillStyle = "#1864ab"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#ffffff"; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.stroke(); g.fillStyle = "#ffffff"; g.font = "700 150px 'JetBrains Mono', monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(i + 1), 128, 138); }, { rough: 0.7 })); p.rotation.x = Math.PI / 2; p.scaling.y = -1; p.parent = n; p.position = V(at[0], 0.15, at[1]); };
    M.pads.forEach((q, i) => disc(i, tileAt(q)));
    const ring = B.MeshBuilder.CreateTorus("ring", { diameter: 11.5, thickness: 0.7, tessellation: 40 }, scene); ring.material = mat("#f76707", { rough: 0.4, glow: 0.35 }); ring.parent = n;
    const next = (i) => { const q = M.seek ? (i < 3 ? M.pads[0] : null) : M.pads[i]; ring.setEnabled(!!q); if (q) { const [x, z] = tileAt(q); ring.position = V(x, 0.3, z); } };
    next(0);
    still(n);
    return { node: n, next };
  }
  /* the drone's hoops: → { node, next(stage) } */
  function sky(parent) {
    const n = group("sky", parent), pole = mat("#e3bd84", { rough: 0.7 }), grey = mat("#adb5bd", { rough: 0.45 }), orange = mat("#f76707", { rough: 0.4, glow: 0.35 }), dark = mat("#343a40", { rough: 0.5 });
    const round = (at, r, letter, colour) => { const p = B.MeshBuilder.CreateDisc("pad", { radius: r, tessellation: 48 }, scene); p.material = models.painted("pad", 512, 512, (g) => { g.fillStyle = colour; g.fillRect(0, 0, 512, 512); g.strokeStyle = "#ffffff"; g.lineWidth = 16; g.beginPath(); g.arc(256, 256, 226, 0, 7); g.stroke(); g.fillStyle = "#ffffff"; g.font = "700 270px 'JetBrains Mono', monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(letter, 256, 276); }, { rough: 0.7 }); p.rotation.x = Math.PI / 2; p.scaling.y = -1; p.parent = n; p.position = V(at[0], 0.14, at[1]); return p; };
    round(SKY.start, SKY.padR, "S", "#495057"); round(SKY.pad, SKY.padR, "H", "#1864ab");
    const hoops = SKY.hoops.map(({ at, n: face }, i) => {
      const g = group("hoop", n, V(...at)), t = B.MeshBuilder.CreateTorus("hoop", { diameter: SKY.hoop * 2, thickness: 1.2, tessellation: 48 }, scene);
      t.material = grey; t.parent = g; t.rotation.x = Math.PI / 2;
      if (face === "x") g.rotation.y = Math.PI / 2;
      const low = at[1] - SKY.hoop; if (low > 0.5) cyl(0.9, low, V(0, -SKY.hoop - low / 2, 0), pole, g);
      box(9, 0.5, 5, V(0, -at[1] + 0.3, 0), dark, g);
      for (const s of [-1, 1]) { const b = board(6, 6, V(0, SKY.hoop + 4, s * 0.2), words(String(i + 1), { w: 256, h: 256, size: 190 }), g); if (s > 0) b.rotation.y = Math.PI; }
      return t;
    });
    // the fan that makes the wind
    const fan = group("fan", n, V((SKY.wind.x[0] + SKY.wind.x[1]) / 2, 0, SKY.wind.z - 42));
    cyl(1.6, 20, V(0, 10, 0), dark, fan); cyl(12, 1.2, V(0, 0.6, 0), dark, fan);
    const cage = B.MeshBuilder.CreateTorus("cage", { diameter: 24, thickness: 0.8, tessellation: 40 }, scene); cage.material = grey; cage.parent = fan; cage.position.y = 28; cage.rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) { const b = box(4, 10, 0.3, V(0, 28, 0), mat("#4dabf7", { rough: 0.4 }), fan); b.setPivotPoint(V(0, -5, 0)); b.position = V(0, 33, 0); b.rotation.z = (i * Math.PI) / 2; b.rotation.y = 0.2; }
    const next = (stage) => hoops.forEach((t, i) => { t.material = i === stage - 2 ? orange : grey; });
    next(0);
    still(n);
    return { node: n, next };
  }
  /* a cone goes over, the way it was pushed */
  function knock(c, a, move) {
    const over = V(Math.sin(a), 0, -Math.cos(a)), x = c.position.x, z = c.position.z;
    move(0.5, (t) => { if (c.isDisposed()) return; c.rotationQuaternion = B.Quaternion.RotationAxis(over, -t * 1.75); c.position.x = x + Math.cos(a) * t * 3; c.position.z = z + Math.sin(a) * t * 3; c.position.y = 0.08 + t * 0.9 + Math.sin(t * Math.PI) * 1.2; });
  }
  const castCones = (cones, stage) => cones.forEach((c) => { const l = c.getChildMeshes(); l.forEach((x) => { x.isPickable = true; }); stage.cast(c); l.forEach((x) => { x.isPickable = false; }); });
  return { course, yard, maze, sky, knock, castCones };
}
