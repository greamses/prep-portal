/* What everything on the bench looks like: the table, the breadboard, the PP3
   battery, the controller board and the parts. One board unit is one hole
   spacing (2.54 mm on the real thing). */
import { COLS, METERS, CHIPS, NPN, NMOS, PSU, BREAKER, FGEN, waveAt, tempOfPart, SOLAR } from "./circuit.js";

/* where every hole is */
export const ROWS = {
  bn: -8.2, bp: -7.1, a: -5, b: -4, c: -3, d: -2, e: -1,
  f: 1, g: 2, h: 3, i: 4, j: 5, tp: 7.1, tn: 8.2,
};
export const ORDER = Object.keys(ROWS); // front to back
export const BOARD_W = COLS + 3, BOARD_D = 18.4, TOP = 0.8;
export const xOf = (col) => col - (COLS + 1) / 2;

export const PINS = [["u5v", "5V"], ["u2", "2"], ["u3", "3"], ["u4", "4"], ["u5", "5"], ["ugnd", "GND"]];
const BAT = { x: -23, z: 6.6, w: 5.8, d: 3.8, h: 7.4 };
const PCB = { x: -22.7, z: -3.1, w: 7.6, d: 11.6, h: 0.5 };
export const BAT_Y = BAT.h + 0.9, PIN_Y = 1.7;
export const POSTS = {
  "bat+": { x: BAT.x - 1.4, z: BAT.z }, "bat-": { x: BAT.x + 1.4, z: BAT.z },
  ...Object.fromEntries(PINS.map(([id], i) => [id, { x: -21.2, z: 1.4 - i * 1.8 }])),
};
const unoPosts = Object.fromEntries(PINS.map(([id]) => [id, { ...POSTS[id], y: PIN_Y }]));
/* the 4.5 V pack of three AA cells, and the 3 V coin cell, built round the middle of the table */
const AA = { w: 11.8, d: 10.6, h: 2.2, cell: 3.0, len: 10.2 };
export const AA_Y = 2.75, COIN_Y = 1.45;
/* the logic trainer's panel, in front of its breadboard: four input switches with a
   post each, and four indicator lamps with a post each (the posts take wires) */
export const PANEL = { z: -13.4, top: 0.9, post: 1.95 };
export const TRAINER_SWITCH_X = [-13.2, -9.9, -6.6, -3.3], TRAINER_LAMP_X = [3.3, 6.6, 9.9, 13.2];
const TRAINER_POSTS = Object.fromEntries([
  ...TRAINER_SWITCH_X.map((x, k) => [`ls${k + 1}`, { x, z: PANEL.z + 1.9, y: PANEL.post }]),
  ...TRAINER_LAMP_X.map((x, k) => [`ll${k + 1}`, { x, z: PANEL.z + 1.9, y: PANEL.post }]),
]);
/* the bench power supply: a case, its front (−z) toward you, two binding posts low on it */
export const PSU_BOX = { w: 12, d: 8.4, h: 5.6 };
const PSU_POSTS = { "bat+": { x: 2.6, z: -PSU_BOX.d / 2 - 0.95, y: 1.45 }, "bat-": { x: 4.9, z: -PSU_BOX.d / 2 - 0.95, y: 1.45 } };
/* what can be put on the table more than once: where the first one sits, the room
   it takes, which family it is in, and its posts (where the wires clip on) */

/* ── soldering: a wall socket and three kinds of iron ──────────
   The socket is a two-way extension block lying on the table; its outlets are where a
   plug sits. CABLE_AT is where each iron's mains lead leaves it (its dock, for the
   cordless one). All in the fixture's own space. */
export const SOCKET = { w: 12, d: 5.4, h: 2.4 };
export const OUTLETS = [{ x: -3.3, y: SOCKET.h, z: 0 }, { x: 1.1, y: SOCKET.h, z: 0 }];
export const WALL = { w: 12, h: 7.6, d: 1 }; // a piece of wall at the back of the table, with two outlets: where the mains comes in
/* every kind that has outlets: where a plug goes in (`front`: the outlet faces the room, not the ceiling) */
export const OUTLETS_OF = { socket: OUTLETS, wall: [{ x: -2.1, y: 4, z: -WALL.d / 2 - 0.1, front: true }, { x: 2.1, y: 4, z: -WALL.d / 2 - 0.1, front: true }] };
/* where each one's plug lies while it is in no outlet, until somebody moves it */
export const LOOSE = { station: { x: 12.1, z: 4.65 }, cordless: { x: 3.6, z: 3.45 }, feeder: { x: 10.2, z: 3 }, dryer: { x: 5.4, z: 0.2 }, fan: { x: 5.6, z: 0.2 }, socket: { x: -11.6, z: 1.2 } };
export const CABLE_AT = { // just inside the tool's skin, and the way the lead comes out of it
  socket: { x: -SOCKET.w / 2 + 0.15, y: 1, z: 0, out: [-1, 0, 0] }, station: { x: 8.5, y: 1, z: 2.85, out: [0, 0, 1] }, cordless: { x: 5, y: 0.6, z: 2.35, out: [0, 0, 1] },
  feeder: { x: 4.4, y: 2.7, z: 0, out: [1, 0, 0], far: 4.2 }, dryer: { x: 2.3, y: 0.3, z: 1.36, out: [0.86, 0, 0.51] }, fan: { x: 2.3, y: 0.3, z: 1.36, out: [0.86, 0, 0.51] } };
export const IRONS = ["station", "cordless", "feeder"];
export const MAINS = [...IRONS, "dryer", "fan"]; // the tools that work on the mains
/* what a lead on the table must go round: the solid foot of each thing it runs between */
export const BODY = { socket: [-6, 6, -2.7, 2.7], wall: [-6, 6, -0.6, 0.6], station: [5, 12, -3, 3], cordless: [-6.4, 7, -1.7, 2.5], dryer: [-3.1, 3.1, -3.1, 3.1], fan: [-3.3, 3.3, -3.3, 3.3] };
export const PLUGS = [...MAINS, "socket"]; // everything with a plug of its own: the extension socket has one too
/* The weather: a shower and a hair dryer, each on a stand with a bendy arm. `hx`, `hz`:
   where the head is (the shower) or where the air lands (the dryer), from the stand. */
export const SHOWER_Y = 12; // the face the water comes out of
export const AIR = { reach: 36, u: { x: 0.36, y: 0.78, z: 0.51 }, off: 4.6, y: TOP + 1.6 }; // the dryer leans back along u
/* The clothes line: its cord runs the length of it, the left part under a clear roof. The
   washing hangs on a runner that slides `slide` from out in the open (0) to under the roof (1). */
/* All of it is drawn `k` times this size. */
export const LINE = { k: 1.9, slide: 10.2, y: 7.3, wash: [2.2, 5.5, 8.8], fall: 4.6 };
/* A standing fan: its head stays at the top of the pole and turns to blow toward (hx, hz). */
export const FAN = { y: 11, aim: 8, reach: 46 };
/* how high a head hangs: it is raised over whatever is under it (main.js reach) */
export const headY = (f) => f.hy ?? (f.kind === "shower" ? SHOWER_Y : f.kind === "fan" ? FAN.aim : AIR.y);
export const headOf = (f) => ({ x: f.hx ?? 0, z: f.hz ?? (f.kind === "shower" ? -9 : -8) });
export const FIXTURES = {
  board: { x: 0, z: 0, w: BOARD_W, d: BOARD_D, family: "board", posts: {} },
  strip: { x: 0, z: 0, w: BOARD_W, d: BOARD_D, family: "board", posts: {} },
  perf: { x: 0, z: 0, w: BOARD_W, d: BOARD_D, family: "board", posts: {} },
  pcb: { x: 0, z: 0, w: BOARD_W, d: BOARD_D, family: "board", posts: {} },
  snap: { x: 0, z: 0, w: BOARD_W + 0.6, d: BOARD_D + 0.6, family: "board", posts: {} },
  spring: { x: 0, z: 0, w: BOARD_W + 1.2, d: BOARD_D + 1.2, family: "board", posts: {} },
  logic: { x: 0, z: -4.2, w: BOARD_W + 1.6, d: BOARD_D + 9.6, family: "board", posts: TRAINER_POSTS },
  psu: { x: 0, z: -1.1, w: PSU_BOX.w + 0.4, d: PSU_BOX.d + 2.2, family: "battery", posts: PSU_POSTS },
  fgen: { x: 0, z: -1.1, w: PSU_BOX.w + 0.4, d: PSU_BOX.d + 2.2, family: "battery", posts: PSU_POSTS },
  cells: { x: -0.9, z: 0, w: AA.w + 2.6, d: 4 * 3.25 + 0.9, family: "battery",
    posts: { "bat+": { x: -7.1, z: -2.2, y: AA_Y }, "bat-": { x: -7.1, z: 2.2, y: AA_Y } } },
  battery: { x: BAT.x, z: BAT.z, w: BAT.w + 0.2, d: BAT.d + 0.2, family: "battery",
    posts: { "bat+": { ...POSTS["bat+"], y: BAT_Y }, "bat-": { ...POSTS["bat-"], y: BAT_Y } } },
  aa3: { x: -0.9, z: 0, w: AA.w + 2.6, d: AA.d + 0.3, family: "battery",
    posts: { "bat+": { x: -7.1, z: -2.2, y: AA_Y }, "bat-": { x: -7.1, z: 2.2, y: AA_Y } } },
  coin: { x: 0.3, z: 0, w: 7.6, d: 5.2, family: "battery",
    posts: { "bat+": { x: 2.6, z: -1.3, y: COIN_Y }, "bat-": { x: 2.6, z: 1.3, y: COIN_Y } } },
  uno: { x: PCB.x - 0.3, z: PCB.z, w: PCB.w + 0.6, d: PCB.d, family: "uno", posts: unoPosts },
  esp: { x: PCB.x - 0.3, z: PCB.z, w: PCB.w + 0.6, d: PCB.d, family: "uno", posts: unoPosts },
  socket: { x: -3.7, z: 0.4, w: SOCKET.w + 7.8, d: SOCKET.d + 0.4, family: "tool", posts: {} },
  airer: { x: 0, z: -0.9, w: 47, d: 15, family: "tool", posts: { mp: { x: -19.4, z: -7.3, y: 1.75 }, mn: { x: -17, z: -7.3, y: 1.75 } } },
  fan: { x: 1.2, z: 0, w: 10, d: 7.6, family: "tool", posts: {} },
  wall: { x: 0, z: -0.7, w: WALL.w + 0.4, d: 3.2, family: "tool", posts: {} },
  station: { x: 0, z: 0, w: 25, d: 11, family: "tool", posts: {} },
  cordless: { x: 0, z: 0, w: 15, d: 6.4, family: "tool", posts: {} },
  feeder: { x: 0, z: 0, w: 18, d: 7, family: "tool", posts: {} },
  shower: { x: 0, z: 1.5, w: 6.6, d: 10, family: "tool", posts: {} },
  dryer: { x: 1.5, z: 0, w: 10, d: 6.6, family: "tool", posts: {} },
};

const WIRES = ["#2f9e44", "#1c6fd1", "#f08c00", "#f2c200", "#7b4fc4"];
const LEDS = { red: ["#d11f1f", "#ff1a05"], yellow: ["#d9a400", "#ffb800"], green: ["#128a2e", "#12ff40"], blue: ["#1452c9", "#1e5cff"] };
const BANDS = ["#16130f", "#6b3a17", "#c92a2a", "#e8650c", "#f2c200", "#2b8a3e", "#1c6fd1", "#7b4fc4", "#6f6a62", "#f4f1ea"];
const FONT = "'JetBrains Mono', monospace";

export function createModels(scene, B) {
  const V = (x, y, z) => new B.Vector3(x, y, z);
  const rgb = (hex) => B.Color3.FromHexString(hex).toLinearSpace();

  const mats = new Map();
  function mat(hex, { metal = 0, rough = 0.45, glow = 0, alpha = 1 } = {}) {
    const key = [hex, metal, rough, glow, alpha].join("|");
    if (!mats.has(key)) {
      const m = new B.PBRMetallicRoughnessMaterial(key, scene);
      m.baseColor = rgb(hex);
      m.metallic = metal;
      m.roughness = rough;
      if (glow) m.emissiveColor = rgb(hex).scale(glow);
      if (alpha < 1) { m.alpha = alpha; m.transparencyMode = 2; }
      mats.set(key, m);
    }
    return mats.get(key);
  }
  /* Water, drawn simply (there may be hundreds of drops): clear in the middle, bright at
     its edge where it bends the light round. Drops that overlap show as one. */
  const waters = new Map();
  function water(name, body, edge, clear, rim, power = 1) {
    if (waters.has(name)) return waters.get(name);
    const m = new B.StandardMaterial(`water-${name}`, scene);
    m.disableLighting = true;
    m.emissiveColor = B.Color3.White();
    m.alpha = 0.02; // the Fresnel terms below are added to this
    const ef = new B.FresnelParameters(), op = new B.FresnelParameters();
    Object.assign(ef, { leftColor: B.Color3.FromHexString(edge), rightColor: B.Color3.FromHexString(body), power });
    Object.assign(op, { leftColor: new B.Color3(rim, rim, rim), rightColor: new B.Color3(clear, clear, clear), power });
    m.emissiveFresnelParameters = ef;
    m.opacityFresnelParameters = op;
    m.needDepthPrePass = true;
    waters.set(name, m);
    return m;
  }
  const chrome = () => mat("#d9dce1", { metal: 0.9, rough: 0.28 });
  const brass = () => mat("#e0b550", { metal: 0.9, rough: 0.32 });
  const black = () => mat("#17161a", { rough: 0.4 });

  /* something painted on a canvas, as a surface */
  function painted(name, w, h, paint, { metal = 0, rough = 0.55 } = {}) {
    const tex = new B.DynamicTexture(name, { width: w, height: h }, scene, true);
    paint(tex.getContext(), w, h);
    tex.update();
    tex.anisotropicFilteringLevel = 8;
    const m = new B.PBRMetallicRoughnessMaterial(name, scene);
    m.baseTexture = tex;
    m.metallic = metal;
    m.roughness = rough;
    m.backFaceCulling = false;
    return m;
  }

  const fit = (mesh, material, meta, parent) => {
    mesh.material = material;
    mesh.metadata = meta;
    if (parent) mesh.parent = parent;
    return mesh;
  };
  const box = (w, h, d, at, material, meta = null, parent = null) => {
    const m = B.MeshBuilder.CreateBox("box", { width: w, height: h, depth: d }, scene);
    m.position = at;
    return fit(m, material, meta, parent);
  };
  const cyl = (diameter, height, at, material, meta = null, parent = null, tessellation = 28) => {
    const m = B.MeshBuilder.CreateCylinder("cyl", { diameter, height, tessellation }, scene);
    m.position = at;
    return fit(m, material, meta, parent);
  };
  const tube = (path, radius, material, meta, parent) =>
    fit(B.MeshBuilder.CreateTube("tube", { path, radius, tessellation: 12, cap: B.Mesh.CAP_ALL }, scene), material, meta, parent);
  /* a shape turned round the y axis: [[radius, height], …] */
  const lathe = (profile, material, meta, parent) => fit(B.MeshBuilder.CreateLathe("lathe", {
    shape: profile.map(([r, y]) => V(r, y, 0)), tessellation: 28, cap: B.Mesh.NO_CAP, sideOrientation: B.Mesh.DOUBLESIDE,
  }, scene), material, meta, parent);
  const group = (at, parent) => {
    const g = new B.TransformNode("group", scene);
    g.position = at;
    if (parent) g.parent = parent;
    return g;
  };

  /* A block with rounded upright corners and a bevelled top edge, in two meshes:
     its sides (the texture wraps once round them) and its top face. */
  function slab(w, d, h, r, { bevel = 0.12, side, top, at = V(0, 0, 0) }) {
    const ring = (inset) => {
      const out = [];
      const rr = Math.max(0.02, r - inset);
      [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], q) => {
        for (let k = 0; k <= 6; k++) {
          const a = (q + k / 6) * Math.PI / 2;
          out.push({ x: sx * (w / 2 - r) + Math.cos(a) * rr, z: sz * (d / 2 - r) + Math.sin(a) * rr, nx: Math.cos(a), nz: Math.sin(a) });
        }
      });
      out.push({ ...out[0] });
      return out;
    };
    const outer = ring(0), inner = ring(bevel);
    const along = [0];
    for (let i = 1; i < outer.length; i++) along.push(along[i - 1] + Math.hypot(outer[i].x - outer[i - 1].x, outer[i].z - outer[i - 1].z));
    const mesh = (positions, normals, uvs, indices, material) => {
      const m = new B.Mesh("slab", scene);
      Object.assign(new B.VertexData(), { positions, normals, uvs, indices }).applyToMesh(m);
      m.position = at;
      m.material = material;
      return m;
    };
    const P = [], N = [], U = [], I = [];
    const rows = [[outer, 0, 0], [outer, h - bevel, 0], [inner, h, 0.7]];
    rows.forEach(([pts, y, up]) => pts.forEach((p, i) => {
      P.push(p.x, y, p.z);
      const flat = Math.sqrt(1 - up * up);
      N.push(p.nx * flat, up, p.nz * flat);
      U.push(along[i] / along[along.length - 1], y / h);
    }));
    const n = outer.length;
    for (let row = 0; row < rows.length - 1; row++) for (let i = 0; i < n - 1; i++) {
      const a = row * n + i, b = a + 1, c = a + n, e = c + 1;
      I.push(a, c, b, b, c, e);
    }
    const sides = mesh(P, N, U, I, side);
    const TP = [0, h, 0], TN = [0, 1, 0], TU = [0.5, 0.5], TI = [];
    inner.forEach((p, i) => {
      TP.push(p.x, h, p.z);
      TN.push(0, 1, 0);
      TU.push(p.x / w + 0.5, p.z / d + 0.5);
      if (i) TI.push(0, i, i + 1);
    });
    const cap = mesh(TP, TN, TU, TI, top || side);
    side.backFaceCulling = false;
    (top || side).backFaceCulling = false;
    /* where the middle of each flat face sits round the wrap, front (-z) last */
    const mids = [0, 1, 2, 3].map((q) => (along[q * 7 + 6] + along[q * 7 + 7]) / 2 / along[along.length - 1]);
    return { sides, cap, mids };
  }

  /* a surface made once and shared by every copy (a second board, battery, controller) */
  const keptMats = new Map();
  const kept = (name, make) => keptMats.get(name) || keptMats.set(name, make()).get(name);

  /* flat writing that always faces the child (the LED's + and −) */
  const inks = new Map();
  function label(text, at, size, parent, ink, wide = 1) {
    const key = `${text}|${ink}|${wide}`;
    if (!inks.has(key)) {
      const tex = new B.DynamicTexture("label", { width: 128 * wide, height: 128 }, scene, true);
      tex.hasAlpha = true;
      tex.drawText(text, null, 100, `700 ${wide > 1 ? 96 : 110}px ${FONT}`, ink, "transparent");
      // unlit PBR like everything else on the bench: a StandardMaterial here made each
      // new label wait a frame or two to be drawn, so labels blinked while the bench changed
      const m = new B.PBRMaterial("labelMat", scene);
      m.unlit = true;
      m.albedoTexture = tex;
      m.useAlphaFromAlbedoTexture = true;
      m.transparencyMode = 2;
      inks.set(key, m);
    }
    const plane = B.MeshBuilder.CreatePlane("label", { width: size * wide, height: size }, scene);
    plane.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
    plane.position = at;
    plane.isPickable = false;
    return fit(plane, inks.get(key), null, parent);
  }


  /* ── the table ─────────────────────────────────────────────── */
  function table() {
    const wood = painted("wood", 1024, 1024, (g, W, H) => {
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let y = 0; y < H; y += 128) {
        g.fillStyle = ["#b98a58", "#b08150", "#c09260", "#ab7c4c"][(y / 128) % 4];
        g.fillRect(0, y, W, 128);
        for (let i = 0; i < 70; i++) {
          g.strokeStyle = `rgba(92, 58, 28, ${0.05 + rnd() * 0.16})`;
          g.lineWidth = 0.6 + rnd() * 2;
          const at = y + rnd() * 128, wave = rnd() * 7;
          g.beginPath();
          g.moveTo(0, at);
          g.bezierCurveTo(W * 0.33, at + wave, W * 0.66, at - wave, W, at);
          g.stroke();
        }
        g.fillStyle = "rgba(60, 36, 16, 0.4)";
        g.fillRect(0, y, W, 2);
      }
    }, { rough: 0.7 });
    wood.baseTexture.wrapU = wood.baseTexture.wrapV = B.Texture.WRAP_ADDRESSMODE;
    wood.baseTexture.uScale = 6;
    wood.baseTexture.vScale = 8;
    const m = B.MeshBuilder.CreateGround("table", { width: 420, height: 420 }, scene);
    m.position.y = -0.02;
    m.isPickable = false;
    m.receiveShadows = true;
    return fit(m, wood, null, null);
  }

  /* ── the breadboard ────────────────────────────────────────── */
  function board() {
    const S = 44;
    const face = kept("face", () => painted("face", Math.round(BOARD_W * S), Math.round(BOARD_D * S), (g, W, H) => {
      const px = (x) => (x + BOARD_W / 2) * S;
      const py = (z) => (BOARD_D / 2 - z) * S;
      g.fillStyle = "#f3efe4";
      g.fillRect(0, 0, W, H);
      // the channel down the middle, and the seams where the power rails clip on
      const groove = g.createLinearGradient(0, py(0.4), 0, py(-0.4));
      groove.addColorStop(0, "#b9b3a4");
      groove.addColorStop(0.35, "#d8d2c3");
      groove.addColorStop(1, "#fbf8ef");
      g.fillStyle = groove;
      g.fillRect(0, py(0.4), W, 0.8 * S);
      for (const z of [6.05, -6.05]) {
        g.fillStyle = "#bdb7a8";
        g.fillRect(0, py(z), W, 3);
        g.fillStyle = "#fffdf6";
        g.fillRect(0, py(z) + 3, W, 3);
      }
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (const [z, colour, mark] of [[8.85, "#1c63b7", "−"], [6.45, "#c92a2a", "+"], [-6.45, "#c92a2a", "+"], [-8.85, "#1c63b7", "−"]]) {
        g.fillStyle = colour;
        g.fillRect(px(xOf(1) - 0.4), py(z) - 3, (COLS - 0.2) * S, 6);
        g.font = `700 38px ${FONT}`;
        g.fillText(mark, px(xOf(1) - 1.1), py(z));
        g.fillText(mark, px(xOf(COLS) + 1.1), py(z));
      }
      // each hole: a chamfered square mouth, the dark inside, and the metal clip down there
      for (const row of ORDER) for (let c = 1; c <= COLS; c++) {
        const x = px(xOf(c)), y = py(ROWS[row]);
        g.fillStyle = "#cfc9ba";
        g.fillRect(x - 11, y - 11, 22, 22);
        g.fillStyle = "#fffdf6";
        g.fillRect(x - 8, y - 6, 19, 17);
        g.fillStyle = "#2b2925";
        g.fillRect(x - 8, y - 8, 16, 16);
        g.fillStyle = "#77726a";
        g.fillRect(x - 4, y - 2, 8, 4);
      }
      g.fillStyle = "#6f6a60";
      g.font = `600 24px ${FONT}`;
      for (const row of "abcdefghij") {
        g.fillText(row, px(xOf(1) - 1), py(ROWS[row]));
        g.fillText(row, px(xOf(COLS) + 1), py(ROWS[row]));
      }
      for (let c = 1; c <= COLS; c++) {
        if (c !== 1 && c % 5) continue;
        g.fillText(String(c), px(xOf(c)), py(5.8));
        g.fillText(String(c), px(xOf(c)), py(-5.8));
      }
    }));
    const body = slab(BOARD_W, BOARD_D, TOP, 0.45, { side: mat("#ece7d9", { rough: 0.5 }), top: face });
    body.cap.receiveShadows = true;
    return [body.sides, body.cap];
  }

  /* ── stripboard and perfboard ─────────────────────────────────
     Both are a thin sheet of board on four little feet, drilled with the same holes
     as the breadboard. A stripboard is brown paper-phenolic with a copper strip down
     each column (shown on top, so you can see what is joined); a perfboard is green
     glass-fibre with a tinned pad round every hole and nothing joining them. */
  const SHEET = 0.16;
  function solderBoard(kind) {
    const S = 44, strip = kind === "strip";
    const face = kept(`face-${kind}`, () => painted(`face-${kind}`, Math.round(BOARD_W * S), Math.round(BOARD_D * S), (g, W, H) => {
      const px = (x) => (x + BOARD_W / 2) * S;
      const py = (z) => (BOARD_D / 2 - z) * S;
      g.fillStyle = strip ? "#b9894f" : "#2f6b46";
      g.fillRect(0, 0, W, H);
      // the board's own grain: fine fibres in phenolic, a woven mat in glass-fibre
      let seed = strip ? 3 : 11;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 900; i++) {
        g.fillStyle = strip ? `rgba(90, 52, 20, ${rnd() * 0.08})` : `rgba(200, 235, 190, ${rnd() * 0.05})`;
        g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 30, 1 + rnd() * 2);
      }
      const z0 = ROWS.bn - 0.55, z1 = ROWS.tn + 0.55;
      for (let c = 1; c <= COLS; c++) {
        const x = px(xOf(c));
        if (strip) {
          // a copper strip the length of the column, brighter down its middle
          const cu = g.createLinearGradient(x - 0.4 * S, 0, x + 0.4 * S, 0);
          cu.addColorStop(0, "#b8673a");
          cu.addColorStop(0.5, "#e7a26c");
          cu.addColorStop(1, "#b8673a");
          g.fillStyle = cu;
          g.fillRect(x - 0.4 * S, py(z1), 0.8 * S, (z1 - z0) * S);
        }
        for (const row of ORDER) {
          const y = py(ROWS[row]);
          if (!strip) {
            // a tinned pad
            g.fillStyle = "#cfd3d6";
            g.beginPath();
            g.arc(x, y, 0.36 * S, 0, 7);
            g.fill();
            g.fillStyle = "rgba(255,255,255,0.45)";
            g.beginPath();
            g.arc(x - 0.08 * S, y - 0.08 * S, 0.2 * S, 0, 7);
            g.fill();
          }
          g.fillStyle = "#1d1712";
          g.beginPath();
          g.arc(x, y, 0.15 * S, 0, 7);
          g.fill();
        }
      }
      g.fillStyle = strip ? "rgba(60, 34, 14, 0.75)" : "rgba(240, 248, 236, 0.85)";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `600 24px ${FONT}`;
      for (const row of "abcdefghij") {
        g.fillText(row, px(xOf(1) - 1), py(ROWS[row]));
        g.fillText(row, px(xOf(COLS) + 1), py(ROWS[row]));
      }
      for (let c = 1; c <= COLS; c++) {
        if (c !== 1 && c % 5) continue;
        g.fillText(String(c), px(xOf(c)), py(ROWS.bn - 0.95));
      }
    }, { rough: strip ? 0.45 : 0.4, metal: strip ? 0.15 : 0.05 }));
    const out = [];
    const sheet = slab(BOARD_W, BOARD_D, SHEET, 0.12, { side: mat(strip ? "#9c7140" : "#2a5c3d", { rough: 0.6 }), top: face, at: V(0, TOP - SHEET, 0), bevel: 0.03 });
    sheet.cap.receiveShadows = true;
    out.push(sheet.sides, sheet.cap);
    // four nylon stand-offs hold it up off the table, at the height a breadboard's holes are
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      out.push(cyl(0.7, TOP - SHEET, V(sx * (BOARD_W / 2 - 0.7), (TOP - SHEET) / 2, sz * (BOARD_D / 2 - 0.7)), mat("#ece8dc", { rough: 0.5 })));
      out.push(cyl(0.5, 0.06, V(sx * (BOARD_W / 2 - 0.7), TOP + 0.03, sz * (BOARD_D / 2 - 0.7)), chrome()));
    }
    return out;
  }
  /* ── the PCB, the peg board, the spring board and the logic trainer ── */
  /* A printed circuit board: green solder mask over glass-fibre, gold pads, white
     printing. Under the mask lie two inner copper layers: the + rails are one, the
     − rails the other, and the printing says so. */
  function pcbBoard() {
    const S = 44;
    const face = kept("face-pcb", () => painted("face-pcb", Math.round(BOARD_W * S), Math.round(BOARD_D * S), (g, W, H) => {
      const px = (x) => (x + BOARD_W / 2) * S;
      const py = (z) => (BOARD_D / 2 - z) * S;
      g.fillStyle = "#1d6b3c";
      g.fillRect(0, 0, W, H);
      // the planes show faintly through the mask, as a lighter green
      for (const [z0, z1] of [[ROWS.bp - 0.5, ROWS.bp + 0.5], [ROWS.tp - 0.5, ROWS.tp + 0.5], [ROWS.bn - 0.5, ROWS.bn + 0.5], [ROWS.tn - 0.5, ROWS.tn + 0.5]]) {
        g.fillStyle = "#2a8a50";
        g.fillRect(px(xOf(1) - 0.6), py(z1), (COLS + 0.2) * S, (z1 - z0) * S);
      }
      // a few vias and a fine trace pattern near the edges, as boards have
      g.fillStyle = "#e9e5d6";
      g.font = `700 26px ${FONT}`;
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillText("PREP PCB  2-LAYER + 2 PLANES  REV 1.0", px(xOf(1) - 0.6), py(BOARD_D / 2 - 0.45));
      g.textAlign = "center";
      for (const [z, word] of [[ROWS.tp, "VCC"], [ROWS.tn, "GND"], [ROWS.bp, "VCC"], [ROWS.bn, "GND"]]) {
        g.fillText(word, px(xOf(1) - 1.15), py(z));
        g.fillText(word, px(xOf(COLS) + 1.15), py(z));
      }
      for (let c = 1; c <= COLS; c++) for (const row of ORDER) {
        const x = px(xOf(c)), y = py(ROWS[row]);
        const gold = g.createRadialGradient(x - 5, y - 5, 2, x, y, 0.36 * S);
        gold.addColorStop(0, "#f7e3a0");
        gold.addColorStop(1, "#c99a3a");
        g.fillStyle = gold;
        if (/^[tb][pn]$/.test(row)) g.fillRect(x - 0.34 * S, y - 0.34 * S, 0.68 * S, 0.68 * S); // square pads on the planes
        else { g.beginPath(); g.arc(x, y, 0.34 * S, 0, 7); g.fill(); }
        g.fillStyle = "#14110c";
        g.beginPath();
        g.arc(x, y, 0.14 * S, 0, 7);
        g.fill();
      }
      g.strokeStyle = "#e9e5d6";
      g.lineWidth = 3;
      g.strokeRect(px(xOf(1) - 0.7), py(ROWS.tp + 0.75), (COLS + 0.4) * S, (ROWS.tp - ROWS.bp + 1.5) * S);
      g.fillStyle = "#e9e5d6";
      g.font = `600 22px ${FONT}`;
      for (const row of "abcdefghij") g.fillText(row, px(xOf(COLS) + 1.05), py(ROWS[row]));
      for (let c = 1; c <= COLS; c++) if (c === 1 || !(c % 5)) g.fillText(String(c), px(xOf(c)), py(0));
    }, { rough: 0.35, metal: 0.1 }));
    const out = [];
    const sheet = slab(BOARD_W, BOARD_D, SHEET, 0.3, { side: mat("#16542f", { rough: 0.5 }), top: face, at: V(0, TOP - SHEET, 0), bevel: 0.03 });
    sheet.cap.receiveShadows = true;
    out.push(sheet.sides, sheet.cap);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const at = V(sx * (BOARD_W / 2 - 0.7), 0, sz * (BOARD_D / 2 - 0.7));
      out.push(cyl(0.6, TOP - SHEET, V(at.x, (TOP - SHEET) / 2, at.z), mat("#d9b45a", { metal: 0.9, rough: 0.3 }), null, null, 6)); // brass hex stand-offs
      out.push(cyl(0.55, 0.12, V(at.x, TOP + 0.06, at.z), chrome()));
    }
    return out;
  }

  /* A peg board: a moulded plastic base with a round peg at every place a lead can
     clip on. A spring board: hardboard with a coiled brass spring at every place;
     a lead is pushed between the coils, and every lead in one spring is joined. */
  function pegBoard(kind) {
    const spring = kind === "spring", out = [];
    const W = FIXTURES[kind].w, D = FIXTURES[kind].d, base = spring ? TOP - 0.55 : TOP - 0.22;
    const S = 40;
    const face = kept(`face-${kind}`, () => painted(`face-${kind}`, Math.round(W * S), Math.round(D * S), (g, w, h) => {
      g.fillStyle = spring ? "#8a5a33" : "#8f9aa6";
      g.fillRect(0, 0, w, h);
      let seed = spring ? 5 : 9;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 1400; i++) {
        g.fillStyle = spring ? `rgba(50, 28, 12, ${rnd() * 0.12})` : `rgba(40, 50, 60, ${rnd() * 0.06})`;
        g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
      }
      if (!spring) {
        // the base's moulded grid of squares
        g.strokeStyle = "rgba(60, 70, 82, 0.35)";
        g.lineWidth = 2;
        for (let c = 0; c <= COLS; c++) { const x = (xOf(c) + 0.5 + W / 2) * S; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      }
      g.fillStyle = spring ? "rgba(255, 236, 200, 0.75)" : "rgba(235, 240, 245, 0.85)";
      g.font = `700 26px ${FONT}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(spring ? "SPRING TERMINAL KIT BOARD" : "PREP PEG BASE", w / 2, h - 0.32 * S);
    }, { rough: spring ? 0.75 : 0.45 }));
    const body = slab(W, D, base, spring ? 0.15 : 0.5, { side: mat(spring ? "#6e4526" : "#7b8692", { rough: 0.6 }), top: face, bevel: spring ? 0.04 : 0.1 });
    body.cap.receiveShadows = true;
    out.push(body.sides, body.cap);
    // one peg or one spring, copied to every place
    let one;
    if (spring) {
      const coil = [];
      for (let t = 0; t <= 140; t++) { const a = t * 0.42; coil.push(V(Math.cos(a) * 0.24, t * (0.6 / 140), Math.sin(a) * 0.24)); }
      one = tube(coil, 0.045, mat("#d6b25c", { metal: 0.9, rough: 0.3 }));
    } else {
      one = B.MeshBuilder.CreateCylinder("peg", { diameterTop: 0.4, diameterBottom: 0.52, height: 0.22, tessellation: 16 }, scene);
      fit(one, mat("#d7dde3", { rough: 0.3 }), null, null);
    }
    one.position = V(xOf(1), base + (spring ? 0 : 0.11), ROWS[ORDER[0]]);
    out.push(one);
    for (const row of ORDER) for (let c = 1; c <= COLS; c++) {
      if (c === 1 && row === ORDER[0]) continue;
      const copy = one.createInstance(`${kind}-${row}${c}`);
      copy.position = V(xOf(c), one.position.y, ROWS[row]);
      out.push(copy);
    }
    return out;
  }

  /* A logic trainer: a breadboard set in a blue metal case, with its own 5 V on the
     breadboard's rails, and a panel in front: four toggle switches that set inputs
     high or low, and four lamps that show whether a wire is high or low. */
  function trainer(f = {}) {
    const out = [...board()];
    const ins = f.inputs || [false, false, false, false];
    const F = FIXTURES.logic, steel = mat("#2c4f7c", { metal: 0.55, rough: 0.4 });
    // the case: a tray the breadboard sits in, and the sloping panel in front
    out.push(box(F.w, 0.3, F.d, V(0, 0.15, F.z), steel));
    for (const sx of [-1, 1]) out.push(box(0.5, TOP + 0.2, BOARD_D + 0.6, V(sx * (F.w / 2 - 0.25), (TOP + 0.2) / 2, 0), steel));
    out.push(box(F.w, TOP + 0.2, 0.5, V(0, (TOP + 0.2) / 2, BOARD_D / 2 + 0.3), steel));
    const panelD = F.d - BOARD_D - 0.6, pz = -BOARD_D / 2 - panelD / 2 - 0.3;
    const plate = kept("trainer-panel", () => painted("trainer-panel", 1600, Math.round(1600 * panelD / F.w), (g, W, H) => {
      g.fillStyle = "#d8dde3";
      g.fillRect(0, 0, W, H);
      const px = (x) => (x / F.w + 0.5) * W, py = (z) => (0.5 - (z - pz) / panelD) * H;
      g.fillStyle = "#24303c";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `700 40px ${FONT}`;
      g.fillText("LOGIC TRAINER   +5V", px(0), py(pz - panelD / 2 + 0.75));
      g.font = `700 30px ${FONT}`;
      TRAINER_SWITCH_X.forEach((x, k) => {
        g.fillText(`IN ${k + 1}`, px(x), py(PANEL.z - 1.45));
        g.font = `600 22px ${FONT}`;
        g.fillText("1", px(x + 1.05), py(PANEL.z + 0.55));
        g.fillText("0", px(x + 1.05), py(PANEL.z - 0.55));
        g.font = `700 30px ${FONT}`;
      });
      TRAINER_LAMP_X.forEach((x, k) => g.fillText(`OUT ${k + 1}`, px(x), py(PANEL.z - 1.45)));
      g.strokeStyle = "#24303c";
      g.lineWidth = 3;
      g.strokeRect(px(TRAINER_SWITCH_X[0] - 1.6), py(PANEL.z + 2.9), px(TRAINER_SWITCH_X[3] + 1.6) - px(TRAINER_SWITCH_X[0] - 1.6), py(PANEL.z - 2.1) - py(PANEL.z + 2.9));
      g.strokeRect(px(TRAINER_LAMP_X[0] - 1.6), py(PANEL.z + 2.9), px(TRAINER_LAMP_X[3] + 1.6) - px(TRAINER_LAMP_X[0] - 1.6), py(PANEL.z - 2.1) - py(PANEL.z + 2.9));
    }, { metal: 0.3, rough: 0.45 }));
    out.push(box(F.w, PANEL.top - 0.3, panelD, V(0, 0.3 + (PANEL.top - 0.3) / 2, pz), steel));
    const top = B.MeshBuilder.CreateGround("panel", { width: F.w - 0.2, height: panelD - 0.2 }, scene);
    top.position = V(0, PANEL.top + 0.005, pz);
    out.push(fit(top, plate));
    // the switches: a lever up for 1, down for 0
    TRAINER_SWITCH_X.forEach((x, k) => {
      out.push(cyl(0.95, 0.2, V(x, PANEL.top + 0.1, PANEL.z), chrome(), null, null, 6));
      const lever = group(V(x, PANEL.top + 0.2, PANEL.z), null);
      lever.rotation.x = ins[k] ? 0.55 : -0.55;
      out.push(lever);
      const stem = B.MeshBuilder.CreateCylinder("stem", { diameterBottom: 0.24, diameterTop: 0.34, height: 1.2 }, scene);
      stem.position = V(0, 0.6, 0);
      stem.parent = lever;
      stem.material = chrome();
      stem.metadata = { hole: `ls${k + 1}` }; // a tap on the lever is a tap on its post: it flips
      out.push(stem);
    });
    // the lamps: red domes, lit by the bench when their post is high
    TRAINER_LAMP_X.forEach((x) => {
      out.push(cyl(0.95, 0.2, V(x, PANEL.top + 0.1, PANEL.z), black()));
      const dome = B.MeshBuilder.CreateSphere("lamp", { diameter: 0.85, slice: 0.5, segments: 16 }, scene);
      dome.position = V(x, PANEL.top + 0.2, PANEL.z);
      out.push(fit(dome, mat("#7a1414", { rough: 0.25, alpha: 0.92 })));
    });
    // a green power lamp, always on
    const power = B.MeshBuilder.CreateSphere("power", { diameter: 0.5, slice: 0.5, segments: 12 }, scene);
    power.position = V(0, PANEL.top + 0.05, PANEL.z);
    out.push(fit(power, mat("#33ff77", { glow: 1 })));
    // the posts the wires clip on, red for inputs, yellow for the lamps
    for (const [id, at] of Object.entries(TRAINER_POSTS)) {
      out.push(cyl(0.95, 0.35, V(at.x, PANEL.top + 0.17, at.z), mat(id.startsWith("ls") ? "#c92a2a" : "#e0b100", { rough: 0.4 }), { hole: id }));
      out.push(cyl(0.55, at.y - PANEL.top - 0.3, V(at.x, (at.y + PANEL.top + 0.3) / 2, at.z), chrome(), { hole: id }));
      out.push(cyl(0.8, 0.14, V(at.x, at.y - 0.05, at.z), chrome(), { hole: id }));
    }
    return out;
  }

  /* where a stripboard's strip has been cut: the copper drilled away round a hole
     (or across the middle, under a chip), showing the bare board */
  function cutMark(local) {
    const m = /^([a-z]+)(\d+)$/.exec(local), x = xOf(+m[2]);
    const z = m[1] === "m" ? 0 : ROWS[m[1]];
    const pit = cyl(m[1] === "m" ? 0.95 : 0.78, 0.02, V(x, TOP + 0.006, z), mat("#8a5d2e", { rough: 0.8 }));
    const ring = B.MeshBuilder.CreateTorus("cut", { diameter: m[1] === "m" ? 0.95 : 0.78, thickness: 0.06, tessellation: 24 }, scene);
    ring.position = V(x, TOP + 0.012, z);
    ring.material = mat("#f0b27a", { metal: 0.7, rough: 0.3 });
    const out = [pit, ring];
    if (m[1] !== "m") out.push(cyl(0.3, 0.025, V(x, TOP + 0.012, z), mat("#1d1712")));
    return out;
  }

  /* a soldered joint on a perfboard: a bright, flattened bead of solder round the hole */
  /* bright fresh solder: a light, glossy metal with a touch of its own light so it reads on the
     silver pads (emissive only blooms on meshes marked lit, so it does not glow) */
  const solderMat = () => {
    const m = mat("#f7f9fb", { metal: 0.55, rough: 0.1 });
    if (!m.emissiveColor || m.emissiveColor.r === 0) m.emissiveColor = new B.Color3(0.22, 0.24, 0.26);
    return m;
  };
  // the brown ring of burnt flux round a joint: it frames the bead against the board
  const fluxMat = () => mat("#9a6a22", { rough: 0.35, alpha: 0.85 });
  const padAt = (local) => { const m = /^([a-z]+)(\d+)$/.exec(local); return V(xOf(+m[2]), TOP, ROWS[m[1]]); };
  function solderMark(local) {
    const at = padAt(local);
    const flux = cyl(1.12, 0.012, at.add(V(0, 0.008, 0)), fluxMat());
    const bead = B.MeshBuilder.CreateSphere("solder", { diameter: 0.92, segments: 16 }, scene);
    bead.scaling.y = 0.55;
    bead.position = at.add(V(0, 0.1, 0));
    bead.material = solderMat();
    return [flux, bead];
  }
  /* a solder bridge: a ridge of solder run from one pad to the next, joining them */
  function bridgeMark(pair) {
    const [a, b] = pair.split("|").map(padAt), mid = a.add(b).scale(0.5), len = b.subtract(a).length();
    const ridge = B.MeshBuilder.CreateCapsule("bridge", { radius: 0.26, height: len + 0.5, tessellation: 16 }, scene);
    ridge.rotation.z = Math.PI / 2;
    ridge.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
    ridge.scaling.y = 1;
    ridge.scaling.z = 0.6; // flattened onto the board
    ridge.position = mid.add(V(0, 0.09, 0));
    ridge.material = solderMat();
    return [ridge];
  }

  /* ── the 4.5 V pack: three AA cells in a black holder ──────── */
  function terminal(at, plus, out) {
    // a stud to clip a wire on: a coloured collar and a bright screw top
    out.push(
      cyl(1.2, 0.2, V(at.x, at.y - 0.95, at.z), plus ? mat("#c92a2a", { rough: 0.4 }) : black(), { hole: plus ? "bat+" : "bat-" }),
      cyl(0.62, 0.8, V(at.x, at.y - 0.45, at.z), chrome(), { hole: plus ? "bat+" : "bat-" }),
      cyl(0.95, 0.16, V(at.x, at.y - 0.06, at.z), chrome(), { hole: plus ? "bat+" : "bat-" }),
    );
  }
  function aaPack(slots = 3, n = 3) {
    const out = [], { w, h, cell, len } = AA, d = slots === 3 ? AA.d : slots * (cell + 0.25) + 0.9;
    const plastic = mat("#1c1b20", { rough: 0.55 });
    out.push(box(w, 0.5, d, V(0, 0.25, 0), plastic));
    for (const z of [-d / 2 + 0.2, d / 2 - 0.2]) out.push(box(w, h, 0.4, V(0, h / 2, z), plastic));
    for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) out.push(box(0.4, h, d, V(x, h / 2, 0), plastic));
    // round the cell goes across the picture, along it goes down: a gold band at the + end, the writing along its length
    const wrap = kept("aa", () => painted("aa", 512, 512, (g, W, H) => {
      g.fillStyle = "#1f5f3a";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#e0b550";
      g.fillRect(0, 0, W, H * 0.14);
      g.fillStyle = "#f4f1ea";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `700 52px ${FONT}`;
      for (const u of [0.25, 0.75]) {
        g.save();
        g.translate(W * u, H * 0.58);
        g.rotate(Math.PI / 2);
        g.fillText("AA 1.5V", 0, 0);
        g.restore();
      }
    }, { rough: 0.3, metal: 0.2 }));
    Array.from({ length: slots }, (_, i) => i - (slots - 1) / 2).forEach((k, i) => {
      const zc = k * (cell + 0.25), flip = i % 2 ? -1 : 1; // every other cell lies the other way round
      if (i >= n) {
        // an empty slot: its spring at one end and its contact at the other
        const coil = [];
        for (let t = 0; t <= 60; t++) coil.push(V(-flip * (len / 2 - 0.4 + t * 0.008), 0.5 + cell / 2 + Math.sin(t * 0.6) * cell * 0.3, zc + Math.cos(t * 0.6) * cell * 0.3));
        out.push(tube(coil, 0.05, chrome()));
        out.push(box(0.1, cell * 0.8, cell * 0.7, V(flip * (len / 2 + 0.2), 0.5 + cell / 2, zc), chrome()));
        out.push(box(len - 0.4, 0.04, 0.12, V(0, 0.53, zc), mat("#2a292e"))); // the moulded rib along the slot
        return;
      }
      const c = cyl(cell, len, V(0, 0.5 + cell / 2, zc), wrap, null, null, 36);
      c.rotation.z = flip * Math.PI / 2;
      out.push(c);
      const nub = cyl(cell * 0.38, 0.35, V(flip * (len / 2 + 0.15), 0.5 + cell / 2, zc), chrome());
      nub.rotation.z = Math.PI / 2;
      out.push(nub);
      // the spring at the − end of each cell
      const coil = [];
      for (let t = 0; t <= 60; t++) coil.push(V(-flip * (len / 2 + 0.15 + t * 0.006), 0.5 + cell / 2 + Math.sin(t * 0.6) * cell * 0.3, zc + Math.cos(t * 0.6) * cell * 0.3));
      out.push(tube(coil, 0.05, chrome()));
    });
    // the end where the leads come out to two clip-on studs
    out.push(box(2.2, 1.7, 7.4, V(-w / 2 - 1.1, 0.85, 0), plastic));
    for (const [at, plus] of [[FIXTURES.aa3.posts["bat+"], true], [FIXTURES.aa3.posts["bat-"], false]]) terminal(at, plus, out);
    if (slots !== 3) {
      // the holder's own label: how many cells, and so how many volts
      out.push(label(`${n}×1.5V = ${+(1.5 * n).toFixed(1)}V`.replace("×", "x"), V(0, h + 0.05, d / 2 + 0.05), 1.1, null, "#f4f1ea"));
    }
    out.push(label("+", V(-w / 2 - 1.1, AA_Y + 0.5, -3.7), 0.9, null, "#b71c1c"));
    out.push(label("−", V(-w / 2 - 1.1, AA_Y + 0.5, 3.7), 0.9, null, "#17161a"));
    return out;
  }

  /* ── the 3 V coin cell, in a holder on a little board ───────── */
  function coinCell() {
    const out = [];
    const base = slab(7.2, 4.8, 0.35, 0.3, { side: mat("#1f6a3a"), at: V(0.3, 0, 0), bevel: 0.04 });
    out.push(base.sides, base.cap);
    out.push(cyl(4.4, 0.6, V(-1.1, 0.65, 0), black(), null, null, 40));
    const face = kept("coin", () => painted("coin", 256, 256, (g, W, H) => {
      const r = g.createRadialGradient(W * 0.4, H * 0.4, 10, W / 2, H / 2, W / 2);
      r.addColorStop(0, "#f4f5f7");
      r.addColorStop(1, "#a8adb5");
      g.fillStyle = r;
      g.fillRect(0, 0, W, H);
      g.translate(W, H);
      g.rotate(Math.PI); // the disc lies face up: its writing turned to read from the front
      g.fillStyle = "#2b2d33";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `700 70px ${FONT}`;
      g.fillText("+", W / 2, H * 0.27);
      g.font = `700 38px ${FONT}`;
      g.fillText("CR2032", W / 2, H * 0.55);
      g.fillText("3V", W / 2, H * 0.74);
    }, { metal: 0.85, rough: 0.25 }));
    out.push(cyl(3.9, 0.45, V(-1.1, 1.15, 0), chrome(), null, null, 40));
    const top = B.MeshBuilder.CreateDisc("coinTop", { radius: 1.93, tessellation: 40 }, scene);
    top.rotation.x = Math.PI / 2;
    top.position = V(-1.1, 1.38, 0);
    out.push(fit(top, face));
    out.push(box(3.2, 0.12, 1, V(-0.4, 1.42, 0), chrome())); // the spring clip over the + side
    for (const [at, plus] of [[FIXTURES.coin.posts["bat+"], true], [FIXTURES.coin.posts["bat-"], false]]) terminal(at, plus, out);
    return out;
  }

  /* ── the 9 V battery ───────────────────────────────────────── */
  /* ── the bench power supply ─────────────────────────────────
     A grey steel case with a darker front: a two-line display (volts above, amps
     below, drawn by the bench), the VOLTAGE knob, a CV and a CC lamp, and the red
     + and black − binding posts. */
  function powerSupply(f = {}) {
    const { w, d, h } = PSU_BOX, out = [];
    const volts = f.volts ?? 5;
    const shell = slab(w, d, h, 0.35, { side: mat("#c8ccd1", { metal: 0.4, rough: 0.45 }), top: mat("#c8ccd1", { metal: 0.4, rough: 0.45 }), bevel: 0.12 });
    out.push(shell.sides, shell.cap);
    const front = kept("psu-front", () => painted("psu-front", 1200, 560, (g, W, H) => {
      g.fillStyle = "#2b2f36";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#111317";
      g.fillRect(40, 50, 520, 330); // the display's window
      g.fillStyle = "#e6e9ee";
      g.font = `700 40px ${FONT}`;
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillText("PREP  DC POWER SUPPLY", 40, 470);
      g.font = `600 28px ${FONT}`;
      g.fillText(`0–${PSU.steps[PSU.steps.length - 1]} V   ${PSU.limit} A`, 40, 515);
      g.textAlign = "center";
      g.fillText("VOLTAGE", 830, 50);
      g.fillText("CV", 1080, 100);
      g.fillText("CC", 1080, 200);
      g.fillText("+", 735, 430);
      g.fillText("−", 965, 430);
      // the knob's scale
      g.strokeStyle = "#e6e9ee";
      g.lineWidth = 4;
      for (let k = 0; k <= 12; k++) {
        const a = Math.PI * 0.75 + (k / 12) * Math.PI * 1.5;
        g.beginPath();
        g.moveTo(830 + Math.cos(a) * 120, 210 + Math.sin(a) * 120);
        g.lineTo(830 + Math.cos(a) * (k % 3 ? 138 : 150), 210 + Math.sin(a) * (k % 3 ? 138 : 150));
        g.stroke();
      }
    }, { rough: 0.5 }));
    const panel = B.MeshBuilder.CreatePlane("psu-front", { width: w - 0.4, height: h - 0.5 }, scene);
    panel.position = V(0, h / 2, -d / 2 - 0.012);
    out.push(fit(panel, front));
    // the knob, turned to the volts it is set to
    const turn = (PSU.steps.indexOf(volts) < 0 ? 0 : PSU.steps.indexOf(volts)) / (PSU.steps.length - 1);
    const knob = B.MeshBuilder.CreateCylinder("knob", { diameterTop: 1.6, diameterBottom: 1.8, height: 0.9, tessellation: 32 }, scene);
    knob.rotation.x = Math.PI / 2;
    knob.position = V(w / 2 - 0.4 - (1200 - 830) / 1200 * (w - 0.4), h / 2 + (0.5 - 210 / 560) * (h - 0.5), -d / 2 - 0.45);
    out.push(fit(knob, mat("#1b1c20", { rough: 0.4 })));
    const pointer = box(0.14, 0.7, 0.06, V(0, 0, 0), mat("#f4f1ea"));
    const angle = Math.PI * 0.75 + turn * Math.PI * 1.5; // on the picture, clockwise from the left
    pointer.position = knob.position.add(V(Math.cos(angle) * 0.45, -Math.sin(angle) * 0.45, -0.46));
    pointer.rotation.z = -angle - Math.PI / 2;
    out.push(pointer);
    // the binding posts, standing out of the front
    for (const [id, at] of Object.entries(PSU_POSTS)) {
      const plus = id === "bat+";
      for (const [len, dia, z, m] of [[0.5, 1.2, -d / 2 - 0.25, plus ? mat("#c92a2a", { rough: 0.35 }) : black()], [0.6, 0.5, -d / 2 - 0.75, chrome()], [0.3, 1.0, -d / 2 - 1.0, plus ? mat("#c92a2a", { rough: 0.35 }) : black()]]) {
        const c = cyl(dia, len, V(at.x, at.y, z), m, { hole: id });
        c.rotation.x = Math.PI / 2;
        out.push(c);
      }
    }
    // rubber feet
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(box(1, 0.2, 1, V(sx * (w / 2 - 1), -0.08, sz * (d / 2 - 1)), black()));
    return out;
  }
  /* the function generator: the same size case as the supply, its screen drawing the
     wave it is making, three keys to choose the wave (the chosen one lit), its output
     posts. The front is painted for each setting, so a tap repaints it. */
  function funcGen(f = {}) {
    const { w, d, h } = PSU_BOX, out = [];
    const mode = f.mode ?? 0, [wave, hz] = FGEN.modes[mode] || FGEN.modes[0];
    const shell = slab(w, d, h, 0.35, { side: mat("#3b4250", { metal: 0.3, rough: 0.5 }), top: mat("#3b4250", { metal: 0.3, rough: 0.5 }), bevel: 0.12 });
    out.push(shell.sides, shell.cap);
    const icon = (g, kind, x, y, sw, sh) => {
      g.beginPath();
      for (let k = 0; k <= 60; k++) {
        const u = k / 60, v = waveAt(kind, 1, u);
        const px = x + u * sw, py = y - v * sh / 2;
        k ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.stroke();
    };
    const front = kept(`fgen-front-${mode}`, () => painted(`fgen-front-${mode}`, 1200, 560, (g, W, H) => {
      g.fillStyle = "#23272f";
      g.fillRect(0, 0, W, H);
      // the screen: a grid, the wave across it, what it is set to
      g.fillStyle = "#0b1a12";
      g.fillRect(40, 50, 520, 330);
      g.strokeStyle = "rgba(90, 200, 140, 0.18)";
      g.lineWidth = 2;
      for (let k = 1; k < 8; k++) { g.beginPath(); g.moveTo(40 + k * 65, 60); g.lineTo(40 + k * 65, 300); g.stroke(); }
      for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(50, 60 + k * 60); g.lineTo(550, 60 + k * 60); g.stroke(); }
      g.strokeStyle = "#5dff9c";
      g.lineWidth = 5;
      g.beginPath();
      for (let k = 0; k <= 200; k++) {
        const u = k / 200, v = waveAt(wave, 1, u * hz * 2);
        const px = 50 + u * 500, py = 180 - v * 105;
        k ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.stroke();
      g.fillStyle = "#5dff9c";
      g.font = `700 40px ${FONT}`;
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillText(`${hz.toFixed(2)} Hz`, 60, 340);
      g.textAlign = "right";
      g.fillText(`${FGEN.amp} Vp`, 545, 340);
      // the name and the wave keys
      g.fillStyle = "#e6e9ee";
      g.textAlign = "left";
      g.font = `700 36px ${FONT}`;
      g.fillText("PREP  FUNCTION GENERATOR", 40, 470);
      g.font = `600 26px ${FONT}`;
      g.fillText(`0.5–2 Hz   ±${FGEN.amp} V   ${FGEN.ohms} Ω`, 40, 515);
      g.textAlign = "center";
      g.fillText("WAVE", 830, 50);
      ["sine", "square", "triangle"].forEach((kind, i) => {
        const x = 640 + i * 130, on = kind === wave;
        g.fillStyle = on ? "#f2c14e" : "#3a404b";
        g.fillRect(x, 85, 110, 90);
        g.strokeStyle = on ? "#2a2105" : "#c9ced6";
        g.lineWidth = 6;
        icon(g, kind, x + 14, 130, 82, 52);
      });
      g.fillStyle = "#e6e9ee";
      g.fillText("OUTPUT", 850, 330);
      g.fillText("+", 735, 430);
      g.fillText("−", 965, 430);
    }, { rough: 0.5 }));
    const panel = B.MeshBuilder.CreatePlane("fgen-front", { width: w - 0.4, height: h - 0.5 }, scene);
    panel.position = V(0, h / 2, -d / 2 - 0.012);
    out.push(fit(panel, front));
    // the keys stand out of the panel a little
    const x = (px) => -w / 2 + 0.2 + (px / 1200) * (w - 0.4), y = (py) => h - 0.25 - (py / 560) * (h - 0.5);
    ["sine", "square", "triangle"].forEach((kind, i) => {
      const k = box(110 / 1200 * (w - 0.4), 90 / 560 * (h - 0.5), 0.2, V(x(695 + i * 130), y(130), -d / 2 - 0.1), mat(kind === wave ? "#f2c14e" : "#3a404b", kind === wave ? { glow: 0.25 } : { rough: 0.5 }));
      k.visibility = 0.35;
      out.push(k);
    });
    for (const [id, at] of Object.entries(PSU_POSTS)) {
      const plus = id === "bat+";
      for (const [len, dia, z, m] of [[0.5, 1.2, -d / 2 - 0.25, plus ? mat("#c92a2a", { rough: 0.35 }) : black()], [0.6, 0.5, -d / 2 - 0.75, chrome()], [0.3, 1.0, -d / 2 - 1.0, plus ? mat("#c92a2a", { rough: 0.35 }) : black()]]) {
        const c = cyl(dia, len, V(at.x, at.y, z), m, { hole: id });
        c.rotation.x = Math.PI / 2;
        out.push(c);
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(box(1, 0.2, 1, V(sx * (w / 2 - 1), -0.08, sz * (d / 2 - 1)), black()));
    return out;
  }

  /* where the supply's display and lamps sit, for the bench to draw on */
  const psuScreen = () => {
    const { w, d, h } = PSU_BOX, x = (px) => -w / 2 + 0.2 + (px / 1200) * (w - 0.4), y = (py) => h - 0.25 - (py / 560) * (h - 0.5);
    return { volts: V(x(300), y(135), -d / 2 - 0.03), amps: V(x(300), y(295), -d / 2 - 0.03), cv: V(x(1140), y(100), -d / 2 - 0.05), cc: V(x(1140), y(200), -d / 2 - 0.05), width: (500 / 1200) * (w - 0.4) };
  };

  function battery(kind = "battery", f = {}) {
    if (kind === "psu") return powerSupply(f);
    if (kind === "fgen") return funcGen(f);
    if (kind === "aa3") return aaPack();
    if (kind === "cells") return aaPack(4, f.cells ?? 4);
    if (kind === "coin") return coinCell();
    const { x, z, w, d, h } = BAT;
    const out = [];
    const probe = slab(w, d, h, 0.55, { side: black() });
    const mids = probe.mids;
    probe.sides.dispose();
    probe.cap.dispose();
    const wrap = kept("wrap", () => painted("wrap", 1536, 640, (g, W, H) => {
      g.fillStyle = "#1b1a1f";
      g.fillRect(0, 0, W, H);
      const copper = g.createLinearGradient(0, 0, 0, H * 0.34);
      copper.addColorStop(0, "#f0b56a");
      copper.addColorStop(0.5, "#c9782f");
      copper.addColorStop(1, "#a85d20");
      g.fillStyle = copper;
      g.fillRect(0, 0, W, H * 0.34);
      g.fillStyle = "#f4f1ea";
      g.fillRect(0, H * 0.34, W, 8);
      g.textAlign = "center";
      g.textBaseline = "middle";
      mids.forEach((u, i) => {
        const wide = i % 2 === 0; // the broad faces carry the whole label
        const cx = u * W;
        g.fillStyle = "#1b1a1f";
        g.font = `700 ${wide ? 58 : 44}px ${FONT}`;
        g.fillText(wide ? "ALKALINE" : "PP3", cx, H * 0.17);
        g.fillStyle = "#f4f1ea";
        g.font = `700 ${wide ? 200 : 130}px ${FONT}`;
        g.fillText("9V", cx, H * 0.6);
        g.font = `600 ${wide ? 48 : 36}px ${FONT}`;
        g.fillText(wide ? "PREP POWER" : "6LR61", cx, H * 0.86);
      });
    }, { rough: 0.32, metal: 0.15 }));
    const plate = kept("plate", () => painted("plate", 580, 380, (g, W, H) => {
      g.fillStyle = "#c8ccd2";
      g.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 3) {
        g.fillStyle = y % 2 ? "rgba(255,255,255,0.25)" : "rgba(90,95,105,0.12)";
        g.fillRect(0, y, W, 1);
      }
      g.fillStyle = "#1b1a1f";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `700 110px ${FONT}`;
      g.fillText("+", W / 2 - 140, H - 62);
      g.fillText("−", W / 2 + 140, H - 62);
    }, { metal: 0.55, rough: 0.35 }));
    const body = slab(w, d, h, 0.55, { side: wrap, top: plate, at: V(x, 0, z), bevel: 0.06 });
    out.push(body.sides, body.cap);
    // the crimped steel rims the wrapper is rolled under
    for (const y of [0, h - 0.28]) {
      const rim = slab(w + 0.16, d + 0.16, 0.28, 0.62, { side: chrome(), at: V(x, y, z), bevel: 0.1 });
      out.push(rim.sides);
      if (y === 0) out.push(rim.cap); else rim.cap.dispose();
    }
    // the two snap terminals: a small round stud, and a wider six-sided socket
    const plus = POSTS["bat+"], minus = POSTS["bat-"];
    out.push(
      cyl(1.35, 0.18, V(plus.x, h + 0.09, plus.z), mat("#c92a2a", { rough: 0.4 }), { hole: "bat+" }),
      cyl(0.8, 0.6, V(plus.x, h + 0.45, plus.z), chrome(), { hole: "bat+" }),
      cyl(1, 0.2, V(plus.x, h + 0.82, plus.z), chrome(), { hole: "bat+" }),
      cyl(1.85, 0.18, V(minus.x, h + 0.09, minus.z), black(), { hole: "bat-" }),
      cyl(1.55, 0.7, V(minus.x, h + 0.5, minus.z), chrome(), { hole: "bat-" }, null, 6),
      cyl(0.9, 0.72, V(minus.x, h + 0.52, minus.z), mat("#3a3d44", { metal: 0.8, rough: 0.4 }), { hole: "bat-" }),
    );
    return out;
  }

  /* ── the controller board ──────────────────────────────────── */
  function controller(kind = "uno") {
    const { x, z, w, d, h } = PCB;
    const esp = kind === "esp";
    const out = [];
    const S = 100;
    const silk = kept(`pcb-${kind}`, () => painted(`pcb-${kind}`, Math.round(w * S), Math.round(d * S), (g, W, H) => {
      const px = (wx) => (wx - x + w / 2) * S;
      const py = (wz) => (z + d / 2 - wz) * S;
      g.fillStyle = esp ? "#1b1d22" : "#0b6b78";
      g.fillRect(0, 0, W, H);
      let seed = 11;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      g.strokeStyle = esp ? "rgba(214, 178, 92, 0.22)" : "rgba(120, 205, 205, 0.28)";
      g.lineWidth = 5;
      for (let i = 0; i < 46; i++) {
        let tx = rnd() * W, ty = rnd() * H;
        g.beginPath();
        g.moveTo(tx, ty);
        g.lineTo(tx += (rnd() - 0.5) * 220, ty);
        g.lineTo(tx += 40, ty += 40);
        g.lineTo(tx, ty + (rnd() - 0.5) * 260);
        g.stroke();
      }
      for (const [hx, hy] of [[30, 30], [W - 30, H - 30], [30, H - 30]]) {
        g.fillStyle = "#e0b550";
        g.beginPath();
        g.arc(hx, hy, 22, 0, 7);
        g.fill();
        g.fillStyle = "#17161a";
        g.beginPath();
        g.arc(hx, hy, 11, 0, 7);
        g.fill();
      }
      g.fillStyle = "#f4f8f8";
      g.textBaseline = "middle";
      // printed on the breadboard side of the header, where the header does not hide them
      g.textAlign = "left";
      for (const [id, name] of PINS) {
        const text = esp && id === "u5v" ? "3V3" : name;
        g.font = `700 ${text.length > 2 ? 62 : 100}px ${FONT}`;
        g.fillText(text, px(POSTS[id].x + 0.65), py(POSTS[id].z));
      }
      g.textAlign = "center";
      g.font = `700 62px ${FONT}`;
      g.fillText(esp ? "PREP 32" : "PREP UNO", px(-23.6), py(-8.1));
      if (esp) { g.font = `600 34px ${FONT}`; g.fillText("3.3 V LOGIC", px(-23.6), py(1.6)); }
      g.font = `600 34px ${FONT}`;
      g.fillText("RESET", px(-25.1), py(-6.6));
    }, { rough: 0.4 }));
    const pcb = slab(w, d, h, 0.35, { side: mat(esp ? "#111317" : "#09525c"), top: silk, at: V(x, 0, z), bevel: 0.04 });
    pcb.cap.receiveShadows = true;
    out.push(pcb.sides, pcb.cap);

    const on = (px, pz, height) => V(px, h + height / 2, pz);
    // the USB socket and the power jack, hanging over the far edge
    out.push(
      box(2.6, 1.7, 2.2, on(-25.6, 1, 1.7), chrome()),
      box(0.12, 1, 1.5, V(-26.92, h + 0.9, 1), black()),
      box(2.2, 1.5, 1.8, on(-25.6, -7, 1.5), black()),
      cyl(1.1, 0.14, V(-26.72, h + 0.85, -7), mat("#3a3d44", { metal: 0.8 })),
    );
    out[out.length - 1].rotation.z = Math.PI / 2;
    if (esp) {
      // a radio module under its metal can, with its antenna track beyond
      out.push(box(3.4, 0.16, 5.4, on(-23.5, -3.6, 0.16), mat("#2a2d33", { rough: 0.5 })));
      out.push(box(3, 0.5, 3.8, on(-23.5, -3, 0.66), mat("#c9ccd2", { metal: 0.85, rough: 0.3 })));
      for (let k = 0; k < 4; k++) out.push(box(0.12, 0.02, 1.1, V(-24.6 + k * 0.7, h + 0.33, -5.6), brass()));
    } else {
      // the microcontroller and its legs
      out.push(box(1.35, 0.55, 4.6, V(-23.3, h + 0.42, -3), black()), cyl(0.4, 0.02, V(-23.3, h + 0.71, -1), mat("#4a4850")));
      for (let i = 0; i < 12; i++) for (const side of [-1, 1]) {
        out.push(box(0.35, 0.1, 0.14, V(-23.3 + side * 0.82, h + 0.22, -1 - i * 0.37), chrome()));
      }
    }
    // crystal, capacitors, reset button
    out.push(box(0.7, 0.45, 1.5, on(-24.8, -2.4, 0.45), chrome()));
    for (const pz of [-4.7, -5.7]) out.push(cyl(0.85, 1.1, on(-25, pz, 1.1), chrome()), cyl(0.86, 0.12, V(-25, h + 1.12, pz), black()));
    out.push(box(1, 0.4, 1, on(-25.1, -0.9, 0.4), chrome()), cyl(0.55, 0.35, V(-25.1, h + 0.55, -0.9), mat("#c92a2a", { rough: 0.35 })));
    out.push(box(0.35, 0.18, 0.55, on(-24.4, -6.4, 0.18), mat("#2b8a3e", { glow: 0.7 })));
    // the header strip: one socket for each pin
    for (const [id] of PINS) {
      const p = POSTS[id], tall = PIN_Y - h;
      out.push(
        box(1.05, tall, 1.76, on(p.x, p.z, tall), black(), { hole: id }),
        box(0.46, 0.04, 0.46, V(p.x, PIN_Y + 0.01, p.z), brass(), { hole: id }),
        box(0.26, 0.05, 0.26, V(p.x, PIN_Y + 0.03, p.z), mat("#05050a", { rough: 1 }), { hole: id }),
      );
    }
    return out;
  }

  /* ── the parts ─────────────────────────────────────────────── */
  /* a bare leg: up out of its hole, round a bend, in to the body */
  function leg(from, to, flat, meta, parent) {
    const knee = V(from.x, to.y, from.z), bend = 0.32;
    const path = [from, V(from.x, to.y - bend, from.z),
      V(from.x + flat.x * bend * 0.3, to.y - bend * 0.3, from.z + flat.z * bend * 0.3),
      V(knee.x + flat.x * bend, to.y, knee.z + flat.z * bend), to];
    tube(path, 0.1, chrome(), meta, parent);
  }

  /* A curve through points however unevenly they are spaced (centripetal Catmull-Rom). The
     even kind swings out sideways where a short piece meets a long one, so that a wire
     would miss the plug it ends in. */
  function smooth(pts, n) {
    const P = [pts[0].scale(2).subtract(pts[1]), ...pts, pts[pts.length - 1].scale(2).subtract(pts[pts.length - 2])], out = [];
    const gap = (a, b) => Math.max(0.03, Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)));
    for (let i = 1; i < P.length - 2; i++) {
      const [a, b, c, d] = [P[i - 1], P[i], P[i + 1], P[i + 2]], t1 = gap(a, b), t2 = t1 + gap(b, c), t3 = t2 + gap(c, d);
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const t = t1 + ((t2 - t1) * k) / n;
        const at = (q) => {
          const A1 = (a[q] * (t1 - t) + b[q] * t) / t1, A2 = (b[q] * (t2 - t) + c[q] * (t - t1)) / (t2 - t1), A3 = (c[q] * (t3 - t) + d[q] * (t - t2)) / (t3 - t2);
          const B1 = (A1 * (t2 - t) + A2 * t) / t2, B2 = (A2 * (t3 - t) + A3 * (t - t1)) / (t3 - t1);
          return (B1 * (t2 - t) + B2 * (t - t1)) / (t2 - t1);
        };
        out.push(V(at("x"), at("y"), at("z")));
      }
    }
    return out;
  }
  const PLUG_H = 1.7; // a jumper wire's black end, standing in its hole
  /* the way a wire goes: straight up out of one end, over, and down into the other.
     `lift` raises it further, `bow` swings it out to one side: the bench tries a few
     until one passes clear of everything (bench.js routeWire) */
  function wirePath(i, A, Z, lift = 0, bow = 0, under = [false, false]) {
    const up = (v, y) => V(v.x, v.y + y, v.z), mid = A.add(Z).scale(0.5);
    const len = Math.hypot(Z.x - A.x, Z.z - A.z) || 1, side = V(-(Z.z - A.z) / len, 0, (Z.x - A.x) / len).scale(bow);
    const top = Math.max(A.y, Z.y) + PLUG_H + 1 + Math.min(2.4, Z.subtract(A).length() * 0.1) + (i % 3) * 0.3 + lift;
    const high = (t) => V(A.x + (Z.x - A.x) * t + side.x * 0.8, top - 0.12 * lift, A.z + (Z.z - A.z) * t + side.z * 0.8);
    // a plug with another stacked on it: its wire comes out of the side, as a stacking plug's does
    const out = (v, w, s, low) => {
      if (!low) return [up(v, PLUG_H + 0.1), up(v, PLUG_H + 0.75), up(v, PLUG_H + 1.2)]; // from inside the plug, straight up out of its boot
      const a = Math.atan2(w.z - v.z, w.x - v.x) + s * bow * 0.35, go = (r, y) => V(v.x + Math.cos(a) * r, v.y + y, v.z + Math.sin(a) * r);
      return [go(0.2, 1), go(1.1, 1.05), go(1.9, 1.9)];
    };
    const pts = lift > 1.5 || bow ? [high(0.22), V(mid.x + side.x, top, mid.z + side.z), high(0.78)] : [V(mid.x, top, mid.z)];
    return smooth([...out(A, Z, 1, under[0]), ...pts, ...out(Z, A, -1, under[1]).reverse()], 12);
  }

  function wire(p, i, A, Z, parent, path = wirePath(i, A, Z)) {
    const ends = [p.a, p.b].map((h) => h.slice(h.indexOf("/") + 1)); // whichever board or battery it is on
    const colour = ends.some((e) => e === "bat+" || e === "u5v" || /^[tb]p/.test(e)) ? "#d62828"
      : ends.some((e) => e === "bat-" || e === "ugnd" || /^[tb]n/.test(e)) ? "#232126" : WIRES[i % WIRES.length];
    const H = PLUG_H;
    for (const [end, at] of [["a", A], ["b", Z]]) {
      const meta = { part: p.id, end };
      const shell = slab(0.8, 0.8, H, 0.14, { side: black(), at: V(at.x, at.y + 0.18, at.z), bevel: 0.1 });
      for (const m of [shell.sides, shell.cap]) { m.parent = parent; m.metadata = meta; }
      box(0.22, 0.4, 0.22, V(at.x, at.y + 0.05, at.z), chrome(), meta, parent);
      box(0.42, 0.34, 0.04, V(at.x, at.y + 1.25, at.z - 0.41), chrome(), meta, parent);
      if (Math.hypot((end === "a" ? path[0] : path[path.length - 1]).x - at.x, (end === "a" ? path[0] : path[path.length - 1]).z - at.z) < 0.1) { // the plug's neck, narrowing on to the wire
        const neck = B.MeshBuilder.CreateCylinder("neck", { diameterBottom: 0.66, diameterTop: 0.5, height: 0.5, tessellation: 20 }, scene);
        neck.position = V(at.x, at.y + H + 0.4, at.z);
        fit(neck, black(), meta, parent);
      }
    }
    tube(path, 0.21, mat(colour, { rough: 0.3 }), { part: p.id }, parent);
  }

  function resistor(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const along = V(Z.x - A.x, 0, Z.z - A.z).length();
    const half = Math.min(1.25, Math.max(0.55, along * 0.32));
    const y = TOP + 0.95;
    for (const [end, at, s] of [["a", A, 1], ["b", Z, -1]]) {
      leg(at, V(mid.x - flat.x * half * s * 0.95, y, mid.z - flat.z * half * s * 0.95), V(flat.x * s, 0, flat.z * s), { ...meta, end }, parent);
    }
    // the dog-bone body: fat caps, a slimmer middle
    const shape = [[0, 0.1], [0.04, 0.28], [0.12, 0.42], [0.22, 0.44], [0.3, 0.36], [0.5, 0.345], [0.7, 0.36], [0.78, 0.44], [0.88, 0.42], [0.96, 0.28], [1, 0.1]];
    const radius = (t) => {
      const i = shape.findIndex(([u]) => u >= t);
      if (i <= 0) return shape[0][1];
      const [u0, r0] = shape[i - 1], [u1, r1] = shape[i];
      return r0 + (r1 - r0) * (t - u0) / (u1 - u0);
    };
    const body = group(V(mid.x, y, mid.z), parent);
    body.rotation.y = yaw;
    const turned = (profile, material) => { lathe(profile, material, meta, body).rotation.z = -Math.PI / 2; };
    turned(shape.map(([t, r]) => [r, (t - 0.5) * half * 2]), mat("#d8b98a", { rough: 0.35 }));
    const digits = String(p.ohms);
    const bands = [+digits[0], +digits[1] || 0, digits.length - 2].map((n) => mat(BANDS[n], { rough: 0.35 }));
    bands.push(mat("#d4a62a", { metal: 0.85, rough: 0.3 }));
    [0.17, 0.33, 0.47, 0.76].forEach((start, k) => {
      turned([0, 0.25, 0.5, 0.75, 1].map((f) => {
        const t = start + f * 0.085;
        return [radius(t) + 0.014, (t - 0.5) * half * 2];
      }), bands[k]);
    });
  }

  /* the light you see round something bright: a soft round patch added on top of
     the picture, facing the camera, or lying on the board */
  const soft = new Map();
  function patch(colour, strength, size, at, parent, flatOnBoard) {
    const level = Math.max(1, Math.round(strength * 10));
    const key = `${colour}|${level}`;
    if (!soft.has(key)) {
      const tex = new B.DynamicTexture("soft", { width: 128, height: 128 }, scene, true);
      const g = tex.getContext();
      const c = B.Color3.FromHexString(colour);
      const ink = (a) => `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${a})`;
      const fade = g.createRadialGradient(64, 64, 2, 64, 64, 64);
      fade.addColorStop(0, ink(0.95));
      fade.addColorStop(0.18, ink(0.55));
      fade.addColorStop(0.5, ink(0.16));
      fade.addColorStop(1, ink(0));
      g.fillStyle = fade;
      g.fillRect(0, 0, 128, 128);
      tex.hasAlpha = true;
      tex.update();
      const m = new B.StandardMaterial(`soft${key}`, scene);
      m.emissiveTexture = tex;
      m.opacityTexture = tex;
      m.disableLighting = true;
      m.alphaMode = B.Engine.ALPHA_ADD;
      m.alpha = level / 10;
      m.disableDepthWrite = true;
      m.backFaceCulling = false;
      soft.set(key, m);
    }
    const plane = B.MeshBuilder.CreatePlane("patch", { size }, scene);
    plane.position = at;
    plane.isPickable = false;
    if (flatOnBoard) plane.rotation.x = Math.PI / 2;
    else plane.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
    return fit(plane, soft.get(key), null, parent);
  }
  /* everything a lit thing throws off; the bench reads `shine` and lights the scene */
  function shine(colour, power, at, parent) {
    patch(colour, 0.5 + power * 0.5, 2.2 + power * 2.4, at, parent);
    patch(colour, 0.25 + power * 0.55, 7 + power * 7, V(at.x, TOP + 0.04, at.z), parent, true);
    group(at, parent).metadata = { shine: { colour, power } };
  }

  /* legs straight up from the holes and in under the part, `gap` apart */
  function stems(p, A, Z, flat, gap, top, parent) {
    const mid = A.add(Z).scale(0.5);
    for (const [end, at, s] of [["a", A, -1], ["b", Z, 1]]) {
      const x = mid.x + flat.x * gap * s, z = mid.z + flat.z * gap * s;
      tube([at, V(at.x, TOP + 0.35, at.z), V(x, top - 0.25, z), V(x, top, z)], 0.09, chrome(), { part: p.id, end }, parent);
    }
  }
  const marks = (A, Z, flat, parent) => {
    label("+", V(A.x - flat.x * 0.6, TOP + 1.1, A.z - flat.z * 0.6), 0.6, parent, "#b71c1c");
    label("−", V(Z.x + flat.x * 0.6, TOP + 1.1, Z.z + flat.z * 0.6), 0.6, parent, "#17161a");
  };

  function led(p, state, A, Z, flat, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const foot = TOP + 1.45;
    stems(p, A, Z, flat, 0.26, foot + 0.35, parent);
    // what shows through the epoxy: the little cup on one lead and the post on the other
    box(0.36, 0.2, 0.22, V(mid.x + flat.x * 0.14, foot + 0.52, mid.z + flat.z * 0.14), chrome(), meta, parent);
    box(0.14, 0.16, 0.14, V(mid.x - flat.x * 0.26, foot + 0.44, mid.z - flat.z * 0.26), chrome(), meta, parent);
    const [off, on] = LEDS[p.colour] || LEDS.red;
    const power = state.brightness || 0;
    const epoxy = state.burnt ? mat("#4b3a38", { rough: 0.2, alpha: 0.9 })
      : power ? mat(on, { rough: 0.15, glow: +(0.4 + power * 1.1).toFixed(1), alpha: 0.85 })
        : mat(off, { rough: 0.08, alpha: 0.68 });
    const dome = [];
    for (let k = 0; k <= 8; k++) dome.push([Math.cos(k * Math.PI / 16) * 0.56, 1 + Math.sin(k * Math.PI / 16) * 0.56]);
    const body = group(V(mid.x, foot, mid.z), parent);
    lathe([[0, 0], [0.68, 0], [0.68, 0.2], [0.56, 0.2], ...dome], epoxy, { ...meta, lit: power > 0 }, body);
    if (power) {
      // the chip itself, nearly white at the heart of the colour
      const chip = B.MeshBuilder.CreateSphere("chip", { diameter: 0.34 + power * 0.14 }, scene);
      chip.position = V(0, 0.75, 0);
      fit(chip, mat("#fff4e6", { glow: 1.6 }), meta, body);
      shine(on, power, V(mid.x, foot + 0.85, mid.z), parent);
    }
    marks(A, Z, flat, parent);
  }

  /* a 5 mm LED with a milky (diffused) dome, lit in whatever colour it is given:
     a bi-colour LED (red one way, green the other), an RGB LED (its three mixed) */
  function milkyDome(meta, mid, foot, onHex, power, burnt, parent, strength = 1) {
    const epoxy = burnt ? mat("#4b3a38", { rough: 0.2, alpha: 0.9 })
      : power ? mat(onHex, { rough: 0.3, glow: +((0.4 + power * 1.1) * strength).toFixed(1), alpha: 0.92 })
        : mat("#ece7de", { rough: 0.35, alpha: 0.88 });
    const dome = [];
    for (let k = 0; k <= 8; k++) dome.push([Math.cos(k * Math.PI / 16) * 0.56, 1 + Math.sin(k * Math.PI / 16) * 0.56]);
    const body = group(V(mid.x, foot, mid.z), parent);
    lathe([[0, 0], [0.68, 0], [0.68, 0.2], [0.56, 0.2], ...dome], epoxy, { ...meta, lit: power > 0 }, body);
    if (power) shine(onHex, power * strength, V(mid.x, foot + 0.85, mid.z), parent);
    return body;
  }
  const hexOf = (r, g, b) => `#${[r, g, b].map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, "0")).join("")}`;

  function bicolorLed(p, state, A, Z, flat, parent) {
    const mid = A.add(Z).scale(0.5), foot = TOP + 1.45;
    stems(p, A, Z, flat, 0.26, foot + 0.35, parent);
    const r = state.inner?.r || 0, g = state.inner?.g || 0;
    milkyDome({ part: p.id }, mid, foot, r >= g ? LEDS.red[1] : LEDS.green[1], Math.max(r, g), state.burnt, parent);
  }

  /* an RGB LED: four legs in a row, the common one longest, under one milky dome */
  function rgbLed(p, state, legs, flat, parent) {
    const meta = { part: p.id };
    const mid = legs[1].at.add(legs[2].at).scale(0.5), foot = TOP + 1.75;
    legs.forEach((l, i) => {
      const x = mid.x + flat.x * (i - 1.5) * 0.22, z = mid.z + flat.z * (i - 1.5) * 0.22;
      tube([l.at, V(l.at.x, TOP + 0.35, l.at.z), V(x, foot - 0.25, z), V(x, foot + 0.3, z)], 0.08, chrome(), { ...meta, end: i === 0 ? "a" : i === 3 ? "b" : undefined }, parent);
    });
    const { r = 0, g = 0, b = 0 } = state.inner || {}, top = Math.max(r, g, b);
    // mixed light is paler the more colours are in it: kept softer so the dome still shows
    const mixed = [r, g, b].filter((x) => x > 0).length;
    milkyDome(meta, mid, foot, top ? hexOf(r / top, g / top * 0.9, b / top) : "#ffffff", top, state.burnt, parent, mixed > 1 ? 0.45 : 0.8);
    label(p.type === "rgbca" ? "CA" : "CC", V(mid.x, foot + 1.95, mid.z), 0.45, parent, "#3d3a35", 2);
  }

  /* a 7-segment display across the gap: a grey face with the figure 8 in segments,
     each lit red when current goes through it, and its decimal point */
  function sevenSeg(p, state, legs, parent) {
    const meta = { part: p.id };
    const cx = legs.reduce((t, l) => t + l.at.x, 0) / legs.length, cz = legs.reduce((t, l) => t + l.at.z, 0) / legs.length;
    const w = 4.9, d = 7.2, h = 1.0, y0 = TOP + 0.45;
    const shell = slab(w, d, h, 0.05, { side: mat("#e9e8e4", { rough: 0.5 }), top: mat("#232226", { rough: 0.9 }), at: V(cx, y0, cz), bevel: 0.04 });
    for (const m of [shell.sides, shell.cap]) fit(m, m.material, meta, parent);
    for (const l of legs) box(0.22, 0.62, 0.07, V(l.at.x, y0 - 0.04, l.at.z), chrome(), meta, parent);
    const W = 2.3, H = 4.2, t = 0.42, y = y0 + h + 0.02, slant = 0.18;
    const seg = (key, x, z, len, across) => {
      const on = state.inner?.[key] || 0;
      const m = box(across ? len : t, 0.05, across ? t : len, V(cx + x + slant * z / (H / 2), y, cz + z), on ? mat("#ff2a10", { glow: +(0.5 + on).toFixed(1) }) : mat("#5b4f4f", { rough: 0.7 }), { ...meta, lit: on > 0 }, parent);
      return m;
    };
    seg("a", 0, H / 2, W - t, true);
    seg("g", 0, 0, W - t, true);
    seg("d", 0, -H / 2, W - t, true);
    seg("f", -W / 2, H / 4, H / 2 - t, false);
    seg("b", W / 2, H / 4, H / 2 - t, false);
    seg("e", -W / 2, -H / 4, H / 2 - t, false);
    seg("c", W / 2, -H / 4, H / 2 - t, false);
    const dp = state.inner?.dp || 0;
    cyl(0.45, 0.05, V(cx + W / 2 + 0.7, y, cz - H / 2), dp ? mat("#ff2a10", { glow: +(0.5 + dp).toFixed(1) }) : mat("#5b4f4f", { rough: 0.7 }), { ...meta, lit: dp > 0 }, parent);
    const lit = Object.values(state.inner || {}).reduce((m, x) => Math.max(m, x), 0);
    if (lit) shine(LEDS.red[1], lit * 0.7, V(cx, y + 0.6, cz), parent);
  }

  /* a 5×7 dot matrix across the gap: 35 round LEDs on a black face, rows R1 (back) to
     R7 (front), columns C1 (left) to C5 (right) */
  function dotMatrix(p, state, legs, parent) {
    const meta = { part: p.id };
    const cx = legs.reduce((t, l) => t + l.at.x, 0) / legs.length, cz = legs.reduce((t, l) => t + l.at.z, 0) / legs.length;
    const w = 6.9, d = 9.4, h = 1.1, y0 = TOP + 0.45;
    const shell = slab(w, d, h, 0.05, { side: mat("#e9e8e4", { rough: 0.5 }), top: mat("#151417", { rough: 0.9 }), at: V(cx, y0, cz), bevel: 0.04 });
    for (const m of [shell.sides, shell.cap]) fit(m, m.material, meta, parent);
    for (const l of legs) box(0.22, 0.62, 0.07, V(l.at.x, y0 - 0.04, l.at.z), chrome(), meta, parent);
    const off = mat("#5b4f4f", { rough: 0.7 });
    let most = 0;
    for (let r = 1; r <= 7; r++) for (let c = 1; c <= 5; c++) {
      const on = state.inner?.[`${r},${c}`] || 0;
      most = Math.max(most, on);
      cyl(0.82, 0.06, V(cx + (c - 3) * 1.25, y0 + h + 0.02, cz + (4 - r) * 1.2), on ? mat("#ff2a10", { glow: +(0.5 + on).toFixed(1) }) : off, { ...meta, lit: on > 0 }, parent, 16);
    }
    if (most) shine(LEDS.red[1], most * 0.7, V(cx, y0 + h + 0.6, cz), parent);
  }

  /* a 9 g hobby servo standing on its three-pin lead: the blue case, the mounting tabs,
     the white arm (horn) on its splined shaft turned to the angle it was last sent */
  function servoModel(p, state, legs, flat, yaw, parent) {
    const meta = { part: p.id };
    const [A, M, Bp] = legs.map((l) => l.at);
    const y = TOP + 1.6;
    // the brown, red and orange wires of its lead, out of the case's foot
    [["#5a3a22", A, "a"], ["#c92a2a", M, undefined], ["#f08a1c", Bp, "b"]].forEach(([colour, at, end], i) => {
      tube([at, V(at.x, TOP + 0.5, at.z), V(M.x + flat.x * (i - 1) * 0.22, y, M.z + flat.z * (i - 1) * 0.22)], 0.12, mat(colour, { rough: 0.5 }), { ...meta, end }, parent);
    });
    const body = group(V(M.x, y, M.z), parent);
    body.rotation.y = yaw;
    const blue = mat("#2c5fbe", { rough: 0.35, alpha: 0.92 });
    const print = kept("servo", () => painted("servo", 1024, 256, (g, W, H) => {
      g.fillStyle = "#2c5fbe";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#e9eef8";
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (const u of [0.125, 0.625]) {
        g.font = `700 52px ${FONT}`;
        g.fillText("PREP SERVO", W * u, H * 0.42);
        g.font = `600 30px ${FONT}`;
        g.fillText("9 g   4.8–6 V", W * u, H * 0.72);
      }
    }, { rough: 0.35 }));
    const shell = slab(4.6, 2.4, 4.2, 0.15, { side: print, top: blue, bevel: 0.06 });
    for (const m of [shell.sides, shell.cap]) { m.parent = body; m.metadata = meta; }
    box(6.4, 0.25, 2.4, V(0, 3.0, 0), blue, meta, body); // the mounting tabs
    cyl(1.9, 0.6, V(-1.15, 4.5, 0), blue, meta, body); // the raised boss over the gears
    cyl(0.5, 0.5, V(-1.15, 5.0, 0), mat("#f2f0ea", { rough: 0.4 }), meta, body); // the splined shaft
    // the arm: a long single horn from the shaft, turned to its angle
    const horn = group(V(-1.15, 5.3, 0), body);
    horn.rotation.y = ((p.angle ?? 90) - 90) * Math.PI / 180;
    const white = mat("#f4f2ec", { rough: 0.4 });
    cyl(0.95, 0.22, V(0, 0, 0), white, meta, horn);
    box(0.6, 0.2, 3.0, V(0, 0, 1.4), white, meta, horn);
    for (let k = 0; k < 4; k++) cyl(0.12, 0.24, V(0, 0.02, 0.9 + k * 0.6), mat("#c9c6bd"), meta, horn);
    if (state.burnt) label("burnt", V(M.x, y + 6.2, M.z), 0.6, parent, "#c92a2a", 3);
  }

  /* a piezo speaker: a brass disc with its white crystal and silver face, standing on
     its red and black leads */
  function piezoDisc(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const y = TOP + 2.3;
    for (const [end, at, s, colour] of [["a", A, -1, "#c92a2a"], ["b", Z, 1, "#17161a"]]) {
      const x = mid.x + flat.x * 0.5 * s, z = mid.z + flat.z * 0.5 * s;
      tube([at, V(at.x, TOP + 0.4, at.z), V(x, y - 1.4, z)], 0.09, mat(colour, { rough: 0.5 }), { ...meta, end }, parent);
    }
    const body = group(V(mid.x, y, mid.z), parent);
    body.rotation.y = yaw;
    const disc = group(V(0, 0, 0), body);
    disc.rotation.x = -Math.PI / 2 + 0.35; // up on edge, leaning back a little
    cyl(3.4, 0.08, V(0, 0, 0), mat("#d8a84a", { metal: 0.85, rough: 0.3 }), meta, disc);
    // the crystal and its silvered face, toward you (local +y faces the front)
    cyl(2.4, 0.08, V(0, 0.06, 0), mat("#efece4", { rough: 0.6 }), meta, disc);
    cyl(2.1, 0.06, V(0, 0.11, 0), mat("#cfd3d8", { metal: 0.8, rough: 0.35 }), meta, disc);
    // the solder blobs where its leads are soldered on
    box(0.3, 0.2, 0.3, V(0, 0.16, -0.5), mat("#b9bcc2", { metal: 0.8, rough: 0.3 }), meta, disc);
    box(0.3, 0.2, 0.3, V(0, 0.08, -1.4), mat("#b9bcc2", { metal: 0.8, rough: 0.3 }), meta, disc);
  }

  /* an open-frame solenoid lying on its two leads: the steel frame, the coil wound in
     copper and wrapped in tape, the plunger with its spring, in when pulled */
  function solenoidModel(p, state, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const y = TOP + 1.2;
    for (const [end, at, s] of [["a", A, -1], ["b", Z, 1]]) {
      const x = mid.x + flat.x * 0.5 * s, z = mid.z + flat.z * 0.5 * s;
      tube([at, V(at.x, TOP + 0.35, at.z), V(x, y, z)], 0.08, mat(s < 0 ? "#c92a2a" : "#17161a", { rough: 0.5 }), { ...meta, end }, parent);
    }
    const body = group(V(mid.x, y + 1.0, mid.z), parent);
    body.rotation.y = yaw;
    const steel = mat("#b5b9bf", { metal: 0.85, rough: 0.35 });
    box(3.0, 0.18, 2.0, V(0, -0.95, 0), steel, meta, body); // the frame's base
    for (const sx of [-1, 1]) box(0.18, 2.0, 2.0, V(sx * 1.45, 0, 0), steel, meta, body); // its ends
    const coil = cyl(1.7, 2.6, V(0, 0, 0), mat("#b4612c", { metal: 0.6, rough: 0.35 }), meta, body);
    coil.rotation.z = Math.PI / 2;
    const tape = cyl(1.74, 1.6, V(0, 0, 0), mat("#e8c547", { rough: 0.6 }), meta, body);
    tape.rotation.z = Math.PI / 2;
    // the plunger: in when the coil pulls, out (its spring pushes it) when not
    const out = state.pulled ? 0 : 0.9;
    const rod = cyl(0.62, 2.6, V(0.6 + out, 0, 0), steel, meta, body);
    rod.rotation.z = Math.PI / 2;
    const head = cyl(1.0, 0.25, V(1.95 + out, 0, 0), steel, meta, body);
    head.rotation.z = Math.PI / 2;
    const spring = [];
    for (let k = 0; k <= 48; k++) {
      const t = k / 48, a = t * Math.PI * 12;
      spring.push(V(1.55 + t * (0.3 + out), Math.cos(a) * 0.42, Math.sin(a) * 0.42));
    }
    tube(spring, 0.04, steel, meta, body);
  }

  /* a 5 V relay across the gap: a blue sealed cube with its maker's print */
  function relayModel(p, state, legs, parent) {
    const meta = { part: p.id };
    const cx = legs.reduce((t, l) => t + l.at.x, 0) / legs.length, cz = legs.reduce((t, l) => t + l.at.z, 0) / legs.length;
    const y0 = TOP + 0.3;
    const side = kept("relay-side", () => painted("relay-side", 1024, 256, (g, W, H) => {
      g.fillStyle = "#1d4fb0";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#eef2fb";
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (const u of [0.125, 0.625]) {
        g.font = `700 25px ${FONT}`;
        g.fillText("SRD-05VDC-SL-C", W * u, H * 0.32);
        g.font = `600 24px ${FONT}`;
        g.fillText("10A 250VAC", W * u, H * 0.58);
        g.fillText("10A 30VDC", W * u, H * 0.8);
      }
    }, { rough: 0.4 }));
    const shell = slab(3.8, 3.9, 3.0, 0.12, { side, top: mat("#1d4fb0", { rough: 0.4 }), at: V(cx, y0, cz), bevel: 0.05 });
    for (const m of [shell.sides, shell.cap]) fit(m, m.material, meta, parent);
    for (const l of legs) box(0.22, 0.5, 0.1, V(l.at.x, y0 - 0.05, l.at.z), chrome(), meta, parent);
    label(state.on ? "NO" : "NC", V(cx, y0 + 3.9, cz), 0.6, parent, state.on ? "#2b8a3e" : "#3d3a35", 2);
  }

  /* an optocoupler: a four-legged white DIP with its type printed on and a dot by leg 1 */
  function optoModel(p, legs, parent) {
    const meta = { part: p.id };
    const cx = legs.reduce((t, l) => t + l.at.x, 0) / legs.length, cz = legs.reduce((t, l) => t + l.at.z, 0) / legs.length;
    const h = 0.7, y0 = TOP + 0.45, depth = 1.3;
    const face = kept("opto", () => painted("opto", 256, 192, (g, W, H) => {
      g.fillStyle = "#eeece6";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#2a2a2e";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `700 54px ${FONT}`;
      g.fillText("PC817", W / 2, H * 0.45);
      g.beginPath();
      g.arc(28, H - 28, 12, 0, Math.PI * 2);
      g.fill();
    }, { rough: 0.5 }));
    const body = slab(1.9, depth, h, 0.06, { side: mat("#eeece6", { rough: 0.55 }), top: face, at: V(cx, y0, cz), bevel: 0.05 });
    for (const m of [body.sides, body.cap]) fit(m, m.material, meta, parent);
    for (const l of legs) {
      const s = Math.sign(l.at.z - cz) || 1, edge = cz + s * depth / 2;
      box(0.32, 0.07, Math.abs(l.at.z - edge) + 0.05, V(l.at.x, y0 + 0.28, (edge + l.at.z) / 2), chrome(), meta, parent);
      box(0.22, 0.62, 0.07, V(l.at.x, y0 - 0.04, l.at.z), chrome(), meta, parent);
    }
  }

  /* a ceramic disc capacitor: an orange-brown blob on two legs, 104 printed on it */
  function ceramicCap(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5), y = TOP + 1.9;
    stems(p, A, Z, flat, 0.3, y - 0.7, parent);
    const body = group(V(mid.x, y, mid.z), parent);
    body.rotation.y = yaw;
    const disc = group(V(0, 0, 0), body);
    disc.rotation.x = Math.PI / 2; // stands on edge, its face toward you
    const face = kept("ccap", () => painted("ccap", 256, 256, (g, W, H) => {
      g.translate(W, 0);
      g.scale(-1, 1); // the cylinder's cap reads its texture mirrored
      g.fillStyle = "#c8742c";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#3a2410";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `800 96px ${FONT}`;
      g.translate(W / 2, H / 2);
      g.rotate(-Math.PI / 2); // upright as the disc stands
      g.fillText("104", 0, 0);
    }, { rough: 0.45 }));
    const m = cyl(1.6, 0.42, V(0, 0, 0), face, meta, disc);
    m.rotation.y = Math.PI / 2;
  }

  /* an electrolytic capacitor: a can in a dark blue sleeve, the − stripe down one side,
     its top scored with a cross so it vents instead of exploding (and vented if it burst) */
  function electrolytic(p, state, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5), y = TOP + 0.5;
    stems(p, A, Z, flat, 0.35, y, parent);
    const body = group(V(mid.x, y, mid.z), parent);
    body.rotation.y = yaw;
    const sleeve = kept("ecap", () => painted("ecap", 512, 256, (g, W, H) => {
      g.translate(W, 0);
      g.scale(-1, 1); // round the can the texture runs mirrored
      g.fillStyle = "#1d2a5c";
      g.fillRect(0, 0, W, H);
      // the stripe with its − signs: a quarter of the way round, toward the − leg
      g.fillStyle = "#c9cfdc";
      g.fillRect(W * 0.18, 0, W * 0.14, H);
      g.fillStyle = "#1d2a5c";
      g.font = `800 52px ${FONT}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (const v of [0.22, 0.5, 0.78]) g.fillText("−", W * 0.25, H * v);
      g.fillStyle = "#e7ebf3";
      g.font = `700 40px ${FONT}`;
      g.save();
      g.translate(W * 0.66, H / 2);
      g.fillText("1000µF", 0, -26);
      g.fillText("16V", 0, 26);
      g.restore();
    }, { rough: 0.35 }));
    const can = cyl(2.2, 3.4, V(0, 1.7, 0), sleeve, meta, body);
    can.rotation.y = Math.PI; // the stripe faces the − leg
    const top = cyl(2.05, 0.06, V(0, 3.42, 0), mat("#c3c8cf", { metal: 0.85, rough: 0.3 }), meta, body);
    if (state.burnt) {
      // the top has split along its score and bulged; a bit of brown has leaked out
      top.scaling.y = 6;
      top.material = mat("#8b6b3d", { rough: 0.7 });
      label("burst", V(mid.x, y + 4.6, mid.z), 0.6, parent, "#c92a2a", 2);
    } else {
      box(1.6, 0.05, 0.08, V(0, 3.46, 0), mat("#7e848c"), meta, body);
      box(0.08, 0.05, 1.6, V(0, 3.46, 0), mat("#7e848c"), meta, body);
    }
  }

  /* a coil: copper wire wound on a dark ferrite drum, standing on its two ends */
  function coilModel(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5), y = TOP + 1.2;
    stems(p, A, Z, flat, 0.55, y, parent);
    const body = group(V(mid.x, y, mid.z), parent);
    body.rotation.y = yaw;
    const ferrite = mat("#2d2b2a", { rough: 0.6 });
    cyl(2.6, 0.35, V(0, 0.18, 0), ferrite, meta, body);
    cyl(2.6, 0.35, V(0, 2.62, 0), ferrite, meta, body);
    cyl(1.2, 2.2, V(0, 1.4, 0), ferrite, meta, body);
    // the winding, turn on turn
    const copper = mat("#c06a2b", { metal: 0.75, rough: 0.3 });
    const turns = [];
    for (let k = 0; k <= 220; k++) {
      const t = k / 220, a = t * Math.PI * 2 * 18;
      turns.push(V(Math.cos(a) * 1.0, 0.45 + t * 1.9, Math.sin(a) * 1.0));
    }
    tube(turns, 0.09, copper, meta, body);
  }

  /* a small mains-style transformer across the gap: a stack of iron sheets (the
     laminations) round a bobbin of two windings, its two primary legs at the front
     and two secondary legs at the back */
  function transformer(p, legs, parent) {
    const meta = { part: p.id };
    const cx = legs.reduce((t, l) => t + l.at.x, 0) / legs.length, cz = legs.reduce((t, l) => t + l.at.z, 0) / legs.length;
    const y0 = TOP + 0.35;
    const across = legs[0].at.subtract(legs[1].at).length() > 0.1 ? legs[1].at.subtract(legs[0].at).normalize() : V(1, 0, 0);
    const yaw = Math.atan2(-across.z, across.x);
    const body = group(V(cx, y0, cz), parent);
    body.rotation.y = yaw;
    // the bobbin and its tape-wrapped windings
    box(3.2, 0.3, 3.0, V(0, 0.15, 0), mat("#202024", { rough: 0.5 }), meta, body);
    const tape = cyl(2.5, 2.4, V(0, 2.0, 0), mat(p.type === "xup" ? "#d9b13c" : "#3c7fd9", { rough: 0.55 }), meta, body);
    tape.rotation.z = Math.PI / 2;
    // the laminated iron core: an E and an I, seen as layered grey plates
    const iron = mat("#6f747b", { metal: 0.7, rough: 0.45 });
    for (let k = 0; k < 6; k++) {
      const z = -1.5 + k * 0.6;
      box(0.28, 3.4, 0.55, V(-1.6, 2.0, z), iron, meta, body);
      box(0.28, 3.4, 0.55, V(1.6, 2.0, z), iron, meta, body);
    }
    box(3.5, 0.3, 3.3, V(0, 3.75, 0), iron, meta, body);
    for (const l of legs) box(0.12, 0.6, 0.12, V(l.at.x, TOP + 0.1, l.at.z), chrome(), meta, parent);
    label(p.type === "xup" ? "1 : 2" : "2 : 1", V(cx, y0 + 4.6, cz), 0.6, parent, "#3d3a35", 2);
  }

  /* a zener: a small orange glass diode with a black band at its cathode */
  function zenerModel(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const y = TOP + 0.9;
    for (const [end, at, s] of [["a", A, 1], ["b", Z, -1]]) {
      leg(at, V(mid.x - flat.x * 0.75 * s, y, mid.z - flat.z * 0.75 * s), V(flat.x * s, 0, flat.z * s), { ...meta, end }, parent);
    }
    const body = group(V(mid.x, y, mid.z), parent);
    body.rotation.y = yaw;
    cyl(0.7, 1.5, V(0, 0, 0), mat("#e0752a", { rough: 0.15, alpha: 0.85 }), meta, body).rotation.z = Math.PI / 2;
    cyl(0.74, 0.25, V(0.48, 0, 0), mat("#1b1b1d", { rough: 0.4 }), meta, body).rotation.z = Math.PI / 2;
  }

  /* a kit oscilloscope: a small blue board standing behind its three leads, its
     screen leaning back toward you (the bench paints the trace on it), four buttons
     and the black, yellow and blue clip leads down into the holes */
  function scopeModel(p, legs, flat, yaw, parent) {
    const meta = { part: p.id };
    const [G, C1, C2] = legs.map((l) => l.at);
    const back = V(-flat.z, 0, flat.x); // away from the viewer, across the row
    const at = C1.add(back.scale(4.2)).add(V(0, TOP + 4.2, 0)); // standing behind its leads
    [["#1b1b1f", G, "a"], ["#f2c230", C1, undefined], ["#2f7fd8", C2, "b"]].forEach(([colour, h, end], i) => {
      const foot = at.add(flat.scale((i - 1) * 0.8)).add(V(0, -3.4, 0)).add(back.scale(-0.6));
      tube([h, V(h.x, TOP + 0.6, h.z), foot.add(back.scale(-1)).add(V(0, 0.4, 0)), foot], 0.11, mat(colour, { rough: 0.5 }), { ...meta, end }, parent);
    });
    const body = group(at, parent);
    body.rotation.y = yaw;
    body.scaling = V(1.35, 1.35, 1.35);
    const tilt = group(V(0, 0, 0), body);
    tilt.rotation.x = 0.3; // leaning back, its face up toward you
    box(6.4, 4.4, 0.18, V(0, 0, 0.1), mat("#1e4f9c", { rough: 0.5 }), meta, tilt); // the board
    box(4.6, 3.1, 0.2, V(-0.6, 0.25, -0.05), mat("#111", { rough: 0.3 }), meta, tilt); // the screen's bezel
    const screen = B.MeshBuilder.CreatePlane("scopescreen", { width: 4.3, height: 2.7 }, scene);
    screen.position = V(-0.6, 0.25, -0.16);
    fit(screen, mat("#06150f"), { ...meta, scope: p.id }, tilt);
    for (let k = 0; k < 4; k++) {
      box(0.5, 0.5, 0.25, V(2.45, 1.3 - k * 0.75, -0.05), mat("#2b2b2e"), meta, tilt);
      cyl(0.32, 0.22, V(2.45, 1.3 - k * 0.75, -0.2), mat("#d9d9dc", { rough: 0.4 }), meta, tilt).rotation.x = Math.PI / 2;
    }
    // its legs on the bench
    for (const sx of [-2.8, 2.8]) box(0.3, 2.6, 0.3, V(sx, -1.9, 1.0), mat("#c9c9cc", { metal: 0.6 }), meta, body);
    label(p.mode === "logic" ? "LOGIC" : "SCOPE", at.add(V(0, 3.9, 0)), 0.6, parent, "#3d3a35", 3);
  }

  /* a logic probe: a pen-shaped body lying beside its leads, a steel tip lead into the
     hole it tests, red and black power clips, and its three lamps */
  function probeModel(p, state, legs, flat, yaw, parent) {
    const meta = { part: p.id };
    const [N, P, T] = legs.map((l) => l.at);
    const back = V(-flat.z, 0, flat.x);
    const mid = P.add(back.scale(-2.2)).add(V(0, TOP + 0.9, 0));
    [["#17161a", N, "a", -1], ["#c92a2a", P, undefined, 0], ["#b9bcc2", T, "b", 1]].forEach(([colour, h, end, i]) => {
      const foot = mid.add(flat.scale(i * 0.9)).add(V(0, -0.2, 0));
      tube([h, V(h.x, TOP + 0.6, h.z), foot.add(back.scale(0.6)).add(V(0, 0.5, 0)), foot], i === 1 ? 0.06 : 0.09, mat(colour, { rough: 0.45, metal: i === 1 ? 0.8 : 0 }), { ...meta, end }, parent);
    });
    const body = group(mid, parent);
    body.rotation.y = yaw;
    const pen = cyl(1.0, 6.5, V(0, 0, 0), mat("#d8d4c8", { rough: 0.5 }), meta, body);
    pen.rotation.z = Math.PI / 2;
    const nose = cyl(0.5, 1.2, V(3.8, 0, 0), mat("#2b2b2e", { rough: 0.4 }), meta, body);
    nose.rotation.z = Math.PI / 2;
    const lamps = [["high", "#ff3b30"], ["low", "#2fd158"], ["pulse", "#ffcc00"]];
    lamps.forEach(([k, colour], i) => {
      const on = k === "pulse" ? state.pulse : state.level === k;
      const lamp = cyl(0.36, 0.2, V(-1.4 + i * 1.0, 0.5, 0), on ? mat(colour, { glow: 2.5 }) : mat(colour, { rough: 0.3, alpha: 0.55 }), meta, body);
      lamp.isPickable = true;
    });
    label({ high: "HIGH", low: "LOW", float: "—", off: "" }[state.level || "off"], mid.add(V(0, 1.6, 0)), 0.55, parent, state.level === "high" ? "#c92a2a" : "#2b8a3e", 2);
  }

  /* a filament bulb: glass over a coiled wire, on a screw base */
  function lamp(p, state, A, Z, flat, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const power = state.brightness || 0;
    const foot = TOP + 0.55;
    stems(p, A, Z, flat, 0.5, foot + 0.1, parent);
    const body = group(V(mid.x, foot, mid.z), parent);
    body.scaling = V(1.3, 1.3, 1.3);
    lathe([[0, 0], [0.82, 0], [0.82, 0.38], [0.6, 0.45]], mat("#1c1b20", { rough: 0.35 }), meta, body);
    const thread = [];
    for (let k = 0; k <= 8; k++) thread.push([k % 2 ? 0.55 : 0.48, 0.45 + k * 0.09]);
    lathe(thread, brass(), meta, body);
    cyl(0.16, 0.55, V(0, 1.45, 0), mat("#d8e4e8", { rough: 0.1, alpha: 0.6 }), meta, body);
    const hot = power ? mat("#ffb347", { glow: +(1 + power * 2).toFixed(1) }) : mat("#5b564f", { metal: 0.8, rough: 0.4 });
    for (const s of [-1, 1]) tube([V(s * 0.1, 1.15, 0), V(s * 0.32, 2.15, 0)], 0.025, chrome(), meta, body);
    const coil = [];
    for (let k = 0; k <= 60; k++) coil.push(V(-0.32 + k * 0.0107, 2.15 + Math.sin(k * 1.25) * 0.08, Math.cos(k * 1.25) * 0.08));
    tube(coil, 0.028, hot, { ...meta, lit: power > 0 }, body);
    lathe([[0.46, 1.17], [0.55, 1.45], [0.86, 1.85], [0.95, 2.3], [0.84, 2.75], [0.52, 3.05], [0, 3.16]],
      power ? mat("#ffd27a", { rough: 0.02, glow: +(0.3 + power * 0.9).toFixed(1), alpha: 0.5 }) : mat("#cfe6f2", { rough: 0.02, alpha: 0.42 }), meta, body);
    if (power) shine("#ffb454", power, V(mid.x, foot + 2.8, mid.z), parent);
  }

  function buzzer(p, A, Z, flat, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    stems(p, A, Z, flat, 0.5, TOP + 0.5, parent);
    const body = group(V(mid.x, TOP + 0.4, mid.z), parent);
    lathe([[0, 0], [1.15, 0], [1.15, 1], [1.05, 1.1], [0.34, 1.1], [0.28, 0.85], [0, 0.85]], mat("#18171c", { rough: 0.45 }), meta, body);
    cyl(0.5, 0.04, V(0, 0.88, 0), brass(), meta, body);
    marks(A, Z, flat, parent);
  }

  /* a small DC motor lying along its legs, with a fan on the shaft */
  function motor(p, state, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const y = TOP + 1.9; // high enough for its fan to clear the board
    stems(p, A, Z, flat, 0.7, y - 0.6, parent);
    const body = group(V(mid.x, y, mid.z), parent);
    body.rotation.y = yaw;
    const along = (diameter, length, x, material, into = body) => {
      const m = cyl(diameter, length, V(x, 0, 0), material, meta, into);
      m.rotation.z = Math.PI / 2;
      return m;
    };
    along(1.55, 1.9, -0.1, chrome());
    along(1.6, 0.5, -0.3, mat("#8d9299", { metal: 0.9, rough: 0.5 }));
    along(1.45, 0.35, -1.2, mat("#e8e4da", { rough: 0.4 }));
    along(0.55, 0.25, 0.97, brass());
    along(0.16, 0.8, 1.4, chrome());
    box(1.8, 0.25, 1.1, V(-0.1, -0.78, 0), mat("#1c1b20"), meta, body);
    const rotor = group(V(1.75, 0, 0), body);
    rotor.metadata = { rotor: p.id };
    along(0.5, 0.36, 0, mat("#e8650c", { rough: 0.35 }), rotor);
    for (let k = 0; k < 3; k++) {
      const arm = group(V(0, 0, 0), rotor);
      arm.rotation.x = (k * Math.PI * 2) / 3;
      const blade = B.MeshBuilder.CreateSphere("blade", { diameterX: 0.12, diameterY: 1.5, diameterZ: 0.6 }, scene);
      blade.position = V(0, 0.9, 0);
      blade.rotation.y = 0.5;
      fit(blade, mat("#ff8a1f", { rough: 0.35 }), meta, arm);
    }
  }

  /* a push button: a square tact switch with a round cap */
  function button(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    stems(p, A, Z, flat, 0.65, TOP + 0.5, parent);
    const body = group(V(mid.x, TOP + 0.4, mid.z), parent);
    body.rotation.y = yaw;
    box(1.7, 0.6, 1.7, V(0, 0.3, 0), black(), meta, body);
    box(1.7, 0.12, 1.7, V(0, 0.66, 0), chrome(), meta, body);
    for (const x of [-0.62, 0.62]) for (const z of [-0.62, 0.62]) cyl(0.2, 0.08, V(x, 0.74, z), black(), meta, body);
    cyl(0.95, 0.6, V(0, p.on ? 0.85 : 1.06, 0), mat("#d62828", { rough: 0.3 }), meta, body);
  }

  /* a diode: a black barrel with a silver band at the end the current leaves by */
  function diode(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const y = TOP + 0.9;
    for (const [end, at, s] of [["a", A, 1], ["b", Z, -1]]) {
      leg(at, V(mid.x - flat.x * 0.85 * s, y, mid.z - flat.z * 0.85 * s), V(flat.x * s, 0, flat.z * s), { ...meta, end }, parent);
    }
    const body = group(V(mid.x, y, mid.z), parent);
    body.rotation.y = yaw;
    cyl(0.8, 1.75, V(0, 0, 0), mat("#17161a", { rough: 0.3 }), meta, body).rotation.z = Math.PI / 2;
    cyl(0.83, 0.28, V(0.48, 0, 0), chrome(), meta, body).rotation.z = Math.PI / 2;
  }

  /* a dimmer: a potentiometer, its pointer turning with the resistance */
  function knob(p, A, Z, flat, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    stems(p, A, Z, flat, 0.6, TOP + 0.6, parent);
    const body = group(V(mid.x, TOP + 0.5, mid.z), parent);
    box(1.9, 0.75, 1.9, V(0, 0.37, 0), mat("#1f5fbf", { rough: 0.35 }), meta, body);
    cyl(0.9, 0.2, V(0, 0.85, 0), chrome(), meta, body);
    const dial = group(V(0, 0.95, 0), body);
    dial.rotation.y = -2.2 + Math.max(0, [100, 1000, 4700, 10000].indexOf(p.ohms)) * 1.47;
    cyl(1.4, 0.75, V(0, 0.37, 0), mat("#ece9e2", { rough: 0.4 }), meta, dial);
    box(0.16, 0.06, 0.62, V(0, 0.77, 0.38), mat("#d62828"), meta, dial);
  }

  /* a light sensor: its snaking track, under a black cap when covered */
  let track = null;
  function sensor(p, A, Z, flat, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    stems(p, A, Z, flat, 0.3, TOP + 1.25, parent);
    track ||= painted("ldr", 256, 256, (g) => {
      g.fillStyle = "#f1d9a8";
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = "#b5391f";
      g.lineWidth = 15;
      g.beginPath();
      g.moveTo(40, 40);
      for (let i = 0; i < 6; i++) {
        const y = 48 + i * 32;
        g.lineTo(i % 2 ? 40 : 216, y);
        g.lineTo(i % 2 ? 40 : 216, y + 32);
      }
      g.stroke();
    }, { rough: 0.25 });
    const body = group(V(mid.x, TOP + 1.2, mid.z), parent);
    cyl(1.35, 0.3, V(0, 0.15, 0), mat("#d8b98a", { rough: 0.35 }), meta, body);
    const face = B.MeshBuilder.CreateDisc("ldrFace", { radius: 0.62, tessellation: 32 }, scene);
    face.position = V(0, 0.31, 0);
    face.rotation.x = Math.PI / 2;
    fit(face, track, meta, body);
    if (p.dark) lathe([[0.85, 0], [0.85, 0.75], [0.7, 0.9], [0, 0.9]], mat("#131217", { rough: 0.7, alpha: 0.9 }), meta, body);
  }

  /* a toggle switch: the lever leans toward the second leg when it is on */
  function toggle(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const y = TOP + 0.55;
    for (const [end, at, s] of [["a", A, -1], ["b", Z, 1]]) {
      const x = mid.x + flat.x * 0.62 * s, z = mid.z + flat.z * 0.62 * s;
      tube([at, V(at.x, TOP + 0.35, at.z), V(x, y, z)], 0.11, chrome(), { ...meta, end }, parent);
    }
    const base = group(V(mid.x, y, mid.z), parent);
    base.rotation.y = yaw;
    const shell = slab(1.9, 0.98, 0.95, 0.18, { side: mat("#1f5fbf", { rough: 0.3 }), bevel: 0.08 });
    for (const m of [shell.sides, shell.cap]) { m.parent = base; m.metadata = meta; }
    box(1.7, 0.1, 0.9, V(0, 1, 0), chrome(), meta, base);
    cyl(0.9, 0.24, V(0, 1.16, 0), chrome(), meta, base, 6);
    cyl(0.6, 0.45, V(0, 1.4, 0), chrome(), meta, base);
    const lever = group(V(0, 1.5, 0), base);
    lever.rotation.z = p.on ? -0.5 : 0.5;
    const stem = B.MeshBuilder.CreateCylinder("stem", { diameterBottom: 0.26, diameterTop: 0.38, height: 1.25 }, scene);
    stem.position = V(0, 0.62, 0);
    fit(stem, chrome(), meta, lever);
    const tip = B.MeshBuilder.CreateSphere("tip", { diameter: 0.44 }, scene);
    tip.position = V(0, 1.27, 0);
    fit(tip, chrome(), meta, lever);
  }

  /* a miniature toggle with three pins in a row (A, COM, B): the lever leans toward
     the side that is NOT joined, as on a real one */
  function spdtToggle(p, legs, flat, yaw, parent) {
    const meta = { part: p.id };
    const [A, M, Bp] = legs.map((l) => l.at);
    const y = TOP + 0.55;
    for (const [end, at] of [["a", A], [null, M], ["b", Bp]]) tube([at, V(at.x, y, at.z)], 0.1, chrome(), end ? { ...meta, end } : meta, parent);
    const base = group(V(M.x, y, M.z), parent);
    base.rotation.y = yaw;
    const shell = slab(2.6, 0.98, 0.95, 0.15, { side: mat("#202024", { rough: 0.35 }), bevel: 0.06 });
    for (const m of [shell.sides, shell.cap]) { m.parent = base; m.metadata = meta; }
    box(2.4, 0.1, 0.9, V(0, 1, 0), chrome(), meta, base);
    cyl(0.9, 0.24, V(0, 1.16, 0), chrome(), meta, base, 6);
    cyl(0.6, 0.45, V(0, 1.4, 0), chrome(), meta, base);
    const lever = group(V(0, 1.5, 0), base);
    lever.rotation.z = p.on ? 0.5 : -0.5;
    const stem = B.MeshBuilder.CreateCylinder("stem", { diameterBottom: 0.26, diameterTop: 0.38, height: 1.25 }, scene);
    stem.position = V(0, 0.62, 0);
    fit(stem, chrome(), meta, lever);
    const tip = B.MeshBuilder.CreateSphere("tip", { diameter: 0.44 }, scene);
    tip.position = V(0, 1.27, 0);
    fit(tip, chrome(), meta, lever);
    legs.forEach((l) => label(l.pin === "COM" ? "C" : l.pin, V(l.at.x, TOP + 0.3, l.at.z - 0.85), 0.5, parent, "#3a3d44"));
  }
  /* a slide switch: a black body in a steel frame, its little knob pushed to one end */
  function slideSwitch(p, legs, flat, yaw, parent) {
    const meta = { part: p.id };
    const [A, M, Bp] = legs.map((l) => l.at);
    const y = TOP + 0.35;
    for (const [end, at] of [["a", A], [null, M], ["b", Bp]]) tube([at, V(at.x, y + 0.1, at.z)], 0.07, chrome(), end ? { ...meta, end } : meta, parent);
    const base = group(V(M.x, y, M.z), parent);
    base.rotation.y = yaw;
    box(2.7, 0.75, 1.0, V(0, 0.38, 0), mat("#1d1c21", { rough: 0.5 }), meta, base);
    box(2.8, 0.08, 1.1, V(0, 0.79, 0), chrome(), meta, base);
    box(1.6, 0.02, 0.4, V(0, 0.84, 0), mat("#0e0d10"), meta, base); // the slot
    const knob = box(0.55, 0.55, 0.36, V(p.on ? 0.48 : -0.48, 1.08, 0), mat("#2a292f", { rough: 0.45 }), meta, base);
    for (let k = -1; k <= 1; k++) box(0.04, 0.05, 0.38, V(knob.position.x + k * 0.14, 1.37, 0), mat("#3d3c44"), meta, base); // its ridges
  }
  /* a DPDT toggle across the gap: one pole's three pins in row e, the other's in row f */
  function dpdtToggle(p, legs, parent) {
    const meta = { part: p.id };
    const front = legs.slice(0, 3).map((l) => l.at), back = legs.slice(3).map((l) => l.at);
    const mid = front[1].add(back[1]).scale(0.5), y = TOP + 0.6;
    legs.forEach((l, i) => tube([l.at, V(l.at.x, y, l.at.z)], 0.09, chrome(), i === 0 ? { ...meta, end: "a" } : meta, parent));
    const base = group(V(mid.x, y, mid.z), parent);
    const shell = slab(3.0, 2.6, 1.3, 0.2, { side: mat("#202024", { rough: 0.35 }), bevel: 0.08 });
    for (const m of [shell.sides, shell.cap]) { m.parent = base; m.metadata = meta; }
    box(2.8, 0.1, 2.4, V(0, 1.35, 0), chrome(), meta, base);
    cyl(1.1, 0.26, V(0, 1.52, 0), chrome(), meta, base, 6);
    cyl(0.7, 0.5, V(0, 1.78, 0), chrome(), meta, base);
    const lever = group(V(0, 1.9, 0), base);
    lever.rotation.z = p.on ? 0.5 : -0.5;
    const stem = B.MeshBuilder.CreateCylinder("stem", { diameterBottom: 0.3, diameterTop: 0.44, height: 1.4 }, scene);
    stem.position = V(0, 0.7, 0);
    fit(stem, chrome(), meta, lever);
    const tip = B.MeshBuilder.CreateSphere("tip", { diameter: 0.5 }, scene);
    tip.position = V(0, 1.42, 0);
    fit(tip, chrome(), meta, lever);
  }
  /* a push-to-reset thermal circuit breaker: a black body with its rating, and a white
     button that pops up, showing a red band, when it trips */
  function breaker(p, state, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const y = TOP + 0.5;
    for (const [end, at, s] of [["a", A, -1], ["b", Z, 1]]) {
      const x = mid.x + flat.x * 0.7 * s, z = mid.z + flat.z * 0.7 * s;
      tube([at, V(at.x, TOP + 0.3, at.z), V(x, y, z)], 0.09, chrome(), { ...meta, end }, parent);
    }
    const body = group(V(mid.x, y, mid.z), parent);
    body.rotation.y = yaw;
    // the print wraps round all four sides: written once on each
    const print = kept("breaker", () => painted("breaker", 1024, 256, (g, W, H) => {
      g.fillStyle = "#1c1b20";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#e6e4ea";
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (const u of [0.125, 0.375, 0.625, 0.875]) {
        g.font = `700 50px ${FONT}`;
        g.fillText(BREAKER.name, W * u, H * 0.4);
        g.font = `600 30px ${FONT}`;
        g.fillText("RESET", W * u, H * 0.72);
      }
    }));
    const shell = slab(2.0, 1.5, 1.5, 0.18, { side: print, top: black(), bevel: 0.08 });
    for (const m of [shell.sides, shell.cap]) { m.parent = body; m.metadata = meta; }
    cyl(1.1, 0.35, V(0, 1.62, 0), chrome(), meta, body, 6); // the threaded neck and its nut
    const up = state.burnt ? 0.55 : 0;
    if (state.burnt) cyl(0.72, 0.3, V(0, 1.95, 0), mat("#d62828", { rough: 0.4 }), meta, body); // the red band, showing it has tripped
    cyl(0.7, 0.5, V(0, 2.0 + up, 0), mat("#f1efe9", { rough: 0.35 }), meta, body);
  }

  /* a small solar panel up on its two leads, tilted to the sky: blue cells with silver
     fingers and bus bars in an aluminium frame; a card over it when covered, a grey
     shade when under cloud */
  function solarPanel(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const y = TOP + 2.2;
    for (const [end, at, s] of [["a", A, -1], ["b", Z, 1]]) {
      const x = mid.x + flat.x * 1.6 * s, z = mid.z + flat.z * 1.6 * s;
      tube([at, V(at.x, TOP + 0.4, at.z), V(x, y - 0.2, z)], 0.1, s < 0 ? mat("#c92a2a") : black(), { ...meta, end }, parent);
    }
    const body = group(V(mid.x, y, mid.z), parent);
    body.rotation.y = yaw;
    body.rotation.z = 0;
    const tilt = group(V(0, 0, 0), body);
    tilt.rotation.x = -0.28;
    const cells = kept("solar", () => painted("solar", 768, 512, (g, W, H) => {
      g.fillStyle = "#e9ecef";
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
        const x = 24 + i * 184, yy = 24 + j * 236, cw = 172, ch = 224;
        const grad = g.createLinearGradient(x, yy, x + cw, yy + ch);
        grad.addColorStop(0, "#1d3a7a");
        grad.addColorStop(1, "#14275a");
        g.fillStyle = grad;
        g.fillRect(x, yy, cw, ch);
        g.strokeStyle = "rgba(205, 214, 230, 0.55)";
        g.lineWidth = 1.5;
        for (let k = 1; k < 22; k++) { g.beginPath(); g.moveTo(x, yy + k * ch / 22); g.lineTo(x + cw, yy + k * ch / 22); g.stroke(); }
        g.strokeStyle = "#d9dee8";
        g.lineWidth = 6;
        for (const u of [0.33, 0.67]) { g.beginPath(); g.moveTo(x + cw * u, yy); g.lineTo(x + cw * u, yy + ch); g.stroke(); }
      }
    }, { rough: 0.18, metal: 0.2 }));
    const W = 6, D = 4;
    const face = box(W, 0.18, D, V(0, 0, 0), mat("#c8ccd2", { metal: 0.7, rough: 0.35 }), meta, tilt);
    const top = B.MeshBuilder.CreatePlane("solar-face", { width: W - 0.25, height: D - 0.25 }, scene);
    top.rotation.x = Math.PI / 2;
    top.position = V(0, 0.1, 0);
    fit(top, cells, meta, tilt);
    // a clear glass sheet over the cells
    box(W - 0.2, 0.04, D - 0.2, V(0, 0.13, 0), mat("#dfe9f5", { rough: 0.05, alpha: 0.18 }), meta, tilt);
    box(W * 0.3, 0.3, D * 0.25, V(0, -0.24, D * 0.2), black(), meta, tilt); // the junction box under it
    const level = p.light ?? 0;
    if (level === 2) box(W + 0.4, 0.08, D + 0.4, V(0, 0.42, 0), mat("#2b2a30", { rough: 0.8 }), meta, tilt);
    if (level === 1) box(W + 0.2, 0.04, D + 0.2, V(0, 0.9, 0), mat("#8c96a3", { rough: 0.9, alpha: 0.45 }), null, tilt);
  }

  /* a thermistor: an NTC as a black epoxy bead, a PTC as an orange ceramic disc; its
     temperature written over it, blue when cold, red when hot */
  function thermistor(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const ntc = p.type === "ntc";
    const y = TOP + (ntc ? 1.6 : 1.9);
    stems(p, A, Z, flat, ntc ? 0.18 : 0.35, y, parent);
    const body = group(V(mid.x, y, mid.z), parent);
    body.rotation.y = yaw;
    if (ntc) {
      // the bead, its two fine leads running up into it, and a band of clear lacquer
      lathe([[0, -0.05], [0.3, 0.02], [0.42, 0.3], [0.42, 0.55], [0.3, 0.82], [0, 0.9]], mat("#1a1a1e", { rough: 0.18 }), meta, body);
      cyl(0.5, 0.25, V(0, -0.1, 0), mat("#d8c9a0", { rough: 0.2, alpha: 0.7 }), meta, body);
    } else {
      const disc = cyl(1.5, 0.38, V(0, 0.75, 0), mat("#d9822b", { rough: 0.45 }), meta, body);
      disc.rotation.x = Math.PI / 2;
      
    }
    const c = Math.round(tempOfPart(p));
    const ink = c <= 0 ? "#1c6dd0" : c < 30 ? "#3d3a35" : c < 50 ? "#c46a12" : "#c92a2a";
    label(`${c} °C`, V(mid.x, y + 2.2, mid.z), 0.8, parent, ink, 3.2);
  }

  /* a rain sensor's plate: two copper combs (nickel plated) laced together on a
     board, up on its leads; drops of water on it when wet */
  function rainPlate(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const y = TOP + 1.6;
    for (const [end, at, s] of [["a", A, -1], ["b", Z, 1]]) {
      const x = mid.x + flat.x * 1.0 * s, z = mid.z + flat.z * 1.0 * s;
      tube([at, V(at.x, TOP + 0.3, at.z), V(x, y - 0.15, z)], 0.09, chrome(), { ...meta, end }, parent);
    }
    const body = group(V(mid.x, y, mid.z), parent);
    body.rotation.y = yaw;
    const combs = kept("rain", () => painted("rain", 640, 512, (g, W, H) => {
      g.fillStyle = "#1b2a6b";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#cfd4da";
      // two combs: the spines left and right, the fingers interlaced
      g.fillRect(24, 24, 22, H - 48);
      g.fillRect(W - 46, 24, 22, H - 48);
      for (let k = 0; k < 11; k++) {
        const yy = 40 + k * 40;
        if (k % 2) g.fillRect(24, yy, W - 100, 14);
        else g.fillRect(76, yy, W - 100, 14);
      }
    }, { rough: 0.3, metal: 0.5 }));
    const W = 5, D = 4;
    box(W, 0.16, D, V(0, 0, 0), mat("#1b2a6b", { rough: 0.5 }), meta, body);
    const top = B.MeshBuilder.CreatePlane("rain-face", { width: W - 0.1, height: D - 0.1 }, scene);
    top.rotation.x = Math.PI / 2;
    top.position = V(0, 0.09, 0);
    fit(top, combs, meta, body);
    /* beads of water, and the film they run into: all there from the start, sized by
       setWet as it rains and dries, so that the plate is never drawn afresh */
    const first = B.MeshBuilder.CreateSphere("drop", { diameter: 1, segments: 8 }, scene);
    fit(first, water("bead", "#bcd3e2", "#ffffff", 0.1, 0.95, 0.6), { ...meta, drop: 0 }, body);
    for (let k = 1; k < BEADS; k++) {
      const bead = first.createInstance("drop");
      bead.parent = body;
      bead.metadata = { ...meta, drop: k };
    }
    const film = box(W - 0.3, 0.05, D - 0.3, V(0, 0.12, 0), mat("#cfe8ff", { rough: 0.01, alpha: 0.3 }), { ...meta, drop: "film" }, body);
    film.name = "drop";
    setWet(body.getChildMeshes(), p.wet ?? 0);
  }
  const BEADS = 46;
  /* how big each bead on a plate is when it is this wet (0 to 2): they come one after
     another, grow, and when it is soaked stand in one film of water */
  function setWet(meshes, wet) {
    for (const m of meshes) {
      const k = m.metadata?.drop;
      if (k == null) continue;
      if (k === "film") { m.setEnabled(wet > 1.45); m.scaling.x = m.scaling.z = Math.min(1, 0.55 + (wet - 1.45) * 0.9); continue; }
      const come = (k / BEADS) * 1.5, grown = Math.max(0, Math.min(1, (wet - come) / 0.45));
      const r = grown * (0.3 + ((k * 7) % 11) * 0.055);
      m.setEnabled(r > 0.05);
      m.scaling.copyFromFloats(r * (1 + ((k * 5) % 4) * 0.12), r * 0.5, r);
      m.position.copyFromFloats((((k * 0.75488 + 0.5) % 1) - 0.5) * 4.3, 0.1 + r * 0.1, (((k * 0.56984 + 0.5) % 1) - 0.5) * 3.3);
    }
  }

  /* ── meters ─────────────────────────────────────────────────── */
  const SWING = 0.85; // radians each side of the middle of the scale
  const FACE = { w: 3.1, h: 1.7 }; // the printed scale, on the sloping front
  const ARC = { y: 0.95, r: 0.74 }; // the needle's pivot (down from the top) and reach, as parts of the face's height

  /* the printed scale of a moving-coil meter: a mirror strip under the marks so
     the needle is read straight on, fine marks, the numbers, what it measures */
  const faces = new Map();
  function meterFace(kind) {
    if (faces.has(kind)) return faces.get(kind);
    const { full, from, unit, steps, name, note } = METERS[kind];
    const m = painted(`face-${kind}`, 1024, Math.round(1024 * FACE.h / FACE.w), (g, w, h) => {
      g.fillStyle = "#f7f3e8";
      g.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h * ARC.y, r = h * ARC.r;
      const at = (k) => -Math.PI / 2 - SWING + (2 * SWING * k) / steps;
      // the mirror: a silvery band just inside the marks
      const band = g.createLinearGradient(0, cy - r, 0, cy - r * 0.8);
      band.addColorStop(0, "#e9edf2");
      band.addColorStop(0.5, "#aab2bd");
      band.addColorStop(1, "#dfe4ea");
      g.fillStyle = band;
      g.beginPath();
      g.arc(cx, cy, r * 0.93, at(0), at(steps));
      g.arc(cx, cy, r * 0.86, at(steps), at(0), true);
      g.fill();
      g.strokeStyle = "#17161a";
      g.fillStyle = "#17161a";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx, cy, r, at(0), at(steps));
      g.stroke();
      g.textAlign = "center";
      g.font = `600 ${Math.round(h * 0.075)}px Arial, Helvetica, sans-serif`;
      for (let k = 0; k <= steps; k++) {
        const a = at(k), big = k % 10 === 0, mid = k % 5 === 0;
        const len = big ? 0.13 : mid ? 0.09 : 0.055;
        g.lineWidth = big ? 4 : mid ? 3 : 2;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        g.lineTo(cx + Math.cos(a) * r * (1 + len), cy + Math.sin(a) * r * (1 + len));
        g.stroke();
        if (big) {
          const v = from + ((full - from) * k) / steps;
          g.fillText(String(+v.toFixed(2)), cx + Math.cos(a) * r * 1.27, cy + Math.sin(a) * r * 1.27 + h * 0.025);
        }
      }
      // what it measures, and the small print a real one carries
      g.fillStyle = kind === "voltmeter" ? "#1c5fb8" : kind === "ammeter" ? "#b3261e" : "#2b7a3b";
      g.font = `800 ${Math.round(h * 0.15)}px Arial, Helvetica, sans-serif`;
      g.fillText(kind === "galvanometer" ? "G" : unit, cx, cy - r * 0.42);
      g.fillStyle = "#3a3936";
      g.font = `600 ${Math.round(h * 0.05)}px Arial, Helvetica, sans-serif`;
      g.fillText(name, cx, cy - r * 0.2);
      g.textAlign = "left";
      g.fillText(note, w * 0.05, h * 0.93);
      g.textAlign = "right";
      g.fillText("CLASS 2.5  ⊓", w * 0.95, h * 0.93);
    }, { rough: 0.55 });
    faces.set(kind, m);
    return m;
  }

  /* a solid with this side view ([z, y] going round), `w` across */
  function prism(profile, w, material, meta, parent) {
    const pos = [], nor = [], idx = [];
    const n = profile.length;
    const cz = profile.reduce((t, [z]) => t + z, 0) / n, cy = profile.reduce((t, [, y]) => t + y, 0) / n;
    for (const sx of [-1, 1]) {
      const base = pos.length / 3;
      profile.forEach(([z, y]) => { pos.push(sx * w / 2, y, z); nor.push(sx, 0, 0); });
      for (let k = 2; k < n; k++) idx.push(base, base + k - 1, base + k);
    }
    for (let k = 0; k < n; k++) {
      const [z0, y0] = profile[k], [z1, y1] = profile[(k + 1) % n];
      let nz = y1 - y0, ny = -(z1 - z0);
      const len = Math.hypot(nz, ny);
      nz /= len; ny /= len;
      if (nz * ((z0 + z1) / 2 - cz) + ny * ((y0 + y1) / 2 - cy) < 0) { nz = -nz; ny = -ny; }
      const base = pos.length / 3;
      for (const [z, y] of [[z0, y0], [z1, y1]]) for (const sx of [-1, 1]) { pos.push(sx * w / 2, y, z); nor.push(0, ny, nz); }
      idx.push(base, base + 1, base + 3, base, base + 3, base + 2);
    }
    const mesh = new B.Mesh("case", scene);
    Object.assign(new B.VertexData(), { positions: pos, normals: nor, indices: idx }).applyToMesh(mesh);
    const material2 = material;
    material2.backFaceCulling = false;
    return fit(mesh, material2, meta, parent);
  }

  /* a binding post: an insulated collar in its colour, a knurled nut, a brass screw */
  function post(at, colour, meta, parent) {
    cyl(0.5, 0.26, V(at.x, at.y + 0.13, at.z), mat(colour, { rough: 0.3 }), meta, parent);
    cyl(0.42, 0.24, V(at.x, at.y + 0.38, at.z), mat(colour, { rough: 0.3 }), meta, parent, 14);
    cyl(0.16, 0.3, V(at.x, at.y + 0.6, at.z), brass(), meta, parent);
    cyl(0.3, 0.06, V(at.x, at.y + 0.5, at.z), brass(), meta, parent);
  }

  /* a school moving-coil meter: a moulded case with a sloping front, the scale
     under a window, the needle on its pivot, a zero screw, two binding posts on
     the ledge, and test leads down to the board. The bench swings the needle. */
  function meter(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const W = 3.6;
    const body = group(V(mid.x, TOP + 0.12, mid.z), parent);
    body.rotation.y = yaw;
    const LEDGE = { z: -1.35, y: 0.62, back: -0.85 }, TOPZ = 0.5, H = 2.25, BACK = 1.35;
    const bakelite = mat("#2b2d32", { rough: 0.42 });
    prism([[LEDGE.z, 0], [BACK, 0], [BACK, H], [TOPZ, H], [LEDGE.back, LEDGE.y], [LEDGE.z, LEDGE.y]], W, bakelite, meta, body);
    for (const x of [-1.5, 1.5]) for (const z of [-1.1, 1.1]) cyl(0.32, 0.12, V(x, -0.06, z), black(), meta, body);
    // the sloping front: its middle, which way it leans, how long it is
    const dz = TOPZ - LEDGE.back, dy = H - LEDGE.y, slope = Math.hypot(dz, dy), lean = Math.asin(dz / slope);
    const front = group(V(0, (H + LEDGE.y) / 2, (TOPZ + LEDGE.back) / 2), body);
    front.rotation.x = lean;
    const y0 = 0.14; // the window sits a little above the middle; the zero screw goes under it
    const face = B.MeshBuilder.CreatePlane("face", { width: FACE.w, height: FACE.h }, scene);
    face.position = V(0, y0, -0.012);
    fit(face, meterFace(p.type), meta, front);
    // the black cover over the bottom of the scale, where the coil and pivot are
    box(FACE.w, 0.34, 0.05, V(0, y0 - FACE.h / 2 + 0.17, -0.04), mat("#141418", { rough: 0.5 }), meta, front);
    // the window's frame and its glass
    const rim = mat("#1b1c20", { rough: 0.3 });
    box(FACE.w + 0.2, 0.1, 0.12, V(0, y0 + FACE.h / 2 + 0.05, -0.05), rim, meta, front);
    box(FACE.w + 0.2, 0.1, 0.12, V(0, y0 - FACE.h / 2 - 0.05, -0.05), rim, meta, front);
    for (const x of [-1, 1]) box(0.1, FACE.h + 0.2, 0.12, V(x * (FACE.w / 2 + 0.05), y0, -0.05), rim, meta, front);
    const glass = B.MeshBuilder.CreatePlane("glass", { width: FACE.w, height: FACE.h }, scene);
    glass.position = V(0, y0, -0.1);
    fit(glass, mat("#dfeef5", { rough: 0.03, alpha: 0.16, metal: 0.1 }), meta, front);
    // the needle: a knife edge with a counterweight, turned by the bench
    const pivot = group(V(0, y0 + FACE.h / 2 - FACE.h * ARC.y, -0.05), front);
    pivot.metadata = { needle: p.id, swing: SWING };
    const reach = FACE.h * ARC.r;
    box(0.03, reach * 0.72, 0.012, V(0, reach * 0.36 + 0.1, 0), mat("#16151a"), meta, pivot);
    const tip = B.MeshBuilder.CreateCylinder("tip", { diameterTop: 0, diameterBottom: 0.03, height: reach * 0.3, tessellation: 4 }, scene);
    tip.position = V(0, reach * 0.87, 0);
    fit(tip, mat("#b3261e"), meta, pivot);
    box(0.09, 0.12, 0.03, V(0, -0.02, 0), mat("#16151a"), meta, pivot); // its counterweight, behind the cover
    // the zero-adjust screw, under the window
    const screw = cyl(0.26, 0.08, V(0, y0 - FACE.h / 2 - 0.25, -0.04), mat("#1f2024", { rough: 0.4 }), meta, front);
    screw.rotation.x = Math.PI / 2;
    box(0.2, 0.03, 0.03, V(0, y0 - FACE.h / 2 - 0.25, -0.09), mat("#55575d"), meta, front).rotation.z = 0.6;
    // the binding posts on the ledge: + red, − black
    const posts = [["a", -1.25, "#c62828"], ["b", 1.25, "#202024"]];
    for (const [, x, colour] of posts) post(V(x, LEDGE.y, (LEDGE.z + LEDGE.back) / 2), colour, meta, body);
    label("+", V(-1.25, LEDGE.y + 1.05, LEDGE.z + 0.05), 0.45, body, "#b71c1c");
    label("−", V(1.25, LEDGE.y + 1.05, LEDGE.z + 0.05), 0.45, body, "#17161a");
    // the test leads: from each post round and down into its hole
    const turn = B.Matrix.RotationY(yaw);
    for (const [end, x, colour] of posts) {
      const top = B.Vector3.TransformCoordinates(V(x, LEDGE.y + 0.55, (LEDGE.z + LEDGE.back) / 2), turn).add(V(mid.x, TOP + 0.12, mid.z));
      const out = B.Vector3.TransformCoordinates(V(x * 1.25, LEDGE.y + 0.9, LEDGE.z - 0.6), turn).add(V(mid.x, TOP + 0.12, mid.z));
      const hole = end === "a" ? A : Z;
      const path = B.Curve3.CreateCatmullRomSpline([top, V(top.x, top.y + 0.25, top.z), out, V(hole.x, TOP + 1.0, hole.z), V(hole.x, TOP + 0.3, hole.z)], 10, false).getPoints();
      tube(path, 0.075, mat(colour, { rough: 0.35 }), { ...meta, end }, parent);
      cyl(0.22, 0.5, V(hole.x, TOP + 0.3, hole.z), mat(colour, { rough: 0.3 }), { ...meta, end }, parent);
      box(0.1, 0.4, 0.1, V(hole.x, TOP - 0.05, hole.z), chrome(), { ...meta, end }, parent);
    }
  }

  /* ── the digital multimeter ─────────────────────────────────── */
  const DMM_BODY = { w: 3.3, len: 5.9, thick: 0.95, lean: 0.55 }; // lean: how far back from upright it rests, radians
  const DIAL = { V: -0.8, mA: 0, ohm: 0.8 }; // where the selector points for each mode, clockwise from straight up
  const DIAL_AT = 0.6, LCD_AT = 0.185, SOCK_AT = 0.885; // down the face, as parts of its length

  /* seven-segment figures, the way an LCD makes them */
  const SEGS = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg", "-": "g", O: "abcdef", L: "def" };
  function figure(g, x, y, W, H, lit, dot) {
    const T = W * 0.19, mid = y + H / 2;
    const bar = (x0, y0, x1, y1) => {
      const flat = y0 === y1, h = T / 2;
      g.beginPath();
      if (flat) { g.moveTo(x0 + 2, y0); g.lineTo(x0 + h + 2, y0 - h); g.lineTo(x1 - h - 2, y0 - h); g.lineTo(x1 - 2, y0); g.lineTo(x1 - h - 2, y0 + h); g.lineTo(x0 + h + 2, y0 + h); }
      else { g.moveTo(x0, y0 + 2); g.lineTo(x0 + h, y0 + h + 2); g.lineTo(x0 + h, y1 - h - 2); g.lineTo(x0, y1 - 2); g.lineTo(x0 - h, y1 - h - 2); g.lineTo(x0 - h, y0 + h + 2); }
      g.closePath();
      g.fill();
    };
    const where = { a: [x, y, x + W, y], b: [x + W, y, x + W, mid], c: [x + W, mid, x + W, y + H], d: [x, y + H, x + W, y + H], e: [x, mid, x, y + H], f: [x, y, x, mid], g: [x, mid, x + W, mid] };
    for (const [k, at] of Object.entries(where)) {
      g.fillStyle = lit.includes(k) ? "#151a12" : "rgba(30, 40, 20, 0.07)";
      bar(...at);
    }
    g.fillStyle = dot ? "#151a12" : "rgba(30, 40, 20, 0.07)";
    g.fillRect(x + W + T * 0.55, y + H - T * 0.45, T, T);
  }
  /* the window: four figures, the unit, and DC and AUTO lit while it is on */
  const lcds = new Map();
  function lcd(digits, unit) {
    const key = `${digits}|${unit}`;
    if (lcds.has(key)) return lcds.get(key);
    const m = painted(`lcd-${key}`, 512, 200, (g, w, h) => {
      const glass = g.createLinearGradient(0, 0, 0, h);
      glass.addColorStop(0, "#c9d3ba");
      glass.addColorStop(1, "#aebb9d");
      g.fillStyle = glass;
      g.fillRect(0, 0, w, h);
      // the figures: right to left, a point belongs to the figure before it
      const cells = [];
      for (const ch of digits) {
        if (ch === "." && cells.length) cells[cells.length - 1].dot = true;
        else cells.push({ ch, dot: false });
      }
      const sign = cells[0]?.ch === "-" ? cells.shift() : null;
      while (cells.length < 4) digits === "OL" ? (cells.length % 2 ? cells.push({ ch: " " }) : cells.unshift({ ch: " " })) : cells.unshift({ ch: " " });
      g.save();
      g.transform(1, 0, -0.1, 1, 12, 0); // the slight lean LCD figures have
      cells.slice(-4).forEach((c, i) => figure(g, 92 + i * 76, 44, 50, 112, SEGS[c.ch] || "", c.dot && i < 3));
      g.fillStyle = sign ? "#151a12" : "rgba(30, 40, 20, 0.07)";
      g.fillRect(40, 96, 34, 11);
      g.restore();
      g.fillStyle = digits ? "#151a12" : "rgba(30, 40, 20, 0.07)";
      g.font = `700 22px Arial, Helvetica, sans-serif`;
      g.fillText("DC", 22, 34);
      g.fillText("AUTO", 70, 34);
      g.font = `700 44px Arial, Helvetica, sans-serif`;
      g.textAlign = "right";
      g.fillText(unit, w - 22, 150);
    }, { rough: 0.25 });
    m.emissiveColor = new B.Color3(0.05, 0.06, 0.04);
    lcds.set(key, m);
    return m;
  }

  /* the front of the meter, printed: the yellow rubber holster round a dark case,
     the window's bezel, the name, the selector's ring and what each position
     measures, and the sockets for the leads */
  const dmmFace = () => kept("dmm-face", () => painted("dmm-face", 512, Math.round(512 * DMM_BODY.len / DMM_BODY.w), (g, w, h) => {
    g.fillStyle = "#f0b40c";
    g.fillRect(0, 0, w, h);
    const panel = g.createLinearGradient(0, 0, 0, h);
    panel.addColorStop(0, "#34363b");
    panel.addColorStop(1, "#26282c");
    g.fillStyle = panel;
    g.fillRect(w * 0.08, h * 0.035, w * 0.84, h * 0.93);
    g.fillStyle = "#141518";
    g.fillRect(w * 0.12, h * (LCD_AT - 0.105), w * 0.76, h * 0.21);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#f0b40c";
    g.font = `800 ${Math.round(h * 0.034)}px Arial, Helvetica, sans-serif`;
    g.fillText("PREP", w * 0.36, h * 0.335);
    g.fillStyle = "#e8e6e1";
    g.font = `600 ${Math.round(h * 0.022)}px Arial, Helvetica, sans-serif`;
    g.fillText("DMM 6000", w * 0.64, h * 0.335);
    // the selector's ring, and what each position measures
    const cx = w / 2, cy = h * DIAL_AT, r = w * 0.21;
    g.fillStyle = "#1b1c1f";
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#e8e6e1";
    g.lineWidth = 4;
    const at = (a, k) => [cx + Math.sin(a) * r * k, cy - Math.cos(a) * r * k];
    for (const a of Object.values(DIAL)) {
      g.beginPath();
      g.moveTo(...at(a, 1.08));
      g.lineTo(...at(a, 1.22));
      g.stroke();
    }
    g.fillStyle = "#e8e6e1";
    g.font = `800 ${Math.round(h * 0.036)}px Arial, Helvetica, sans-serif`;
    const [vx, vy] = at(DIAL.V, 1.55);
    g.fillText("V", vx - 10, vy);
    g.fillRect(vx + 6, vy - 9, 22, 4); // the DC sign: a line over dashes
    for (let k = 0; k < 3; k++) g.fillRect(vx + 6 + k * 8, vy - 1, 5, 3);
    g.fillText("mA", ...at(DIAL.mA, 1.5));
    g.fillText("Ω", ...at(DIAL.ohm, 1.5));
    // the sockets' names, and the small print
    g.font = `700 ${Math.round(h * 0.02)}px Arial, Helvetica, sans-serif`;
    g.fillText("COM", w * 0.7, h * (SOCK_AT - 0.055));
    g.fillStyle = "#ff6b5e";
    g.fillText("VΩmA", w * 0.3, h * (SOCK_AT - 0.055));
    g.fillStyle = "#9a9892";
    g.font = `600 ${Math.round(h * 0.016)}px Arial, Helvetica, sans-serif`;
    g.fillText("CAT II 600V", w * 0.5, h * 0.94);
  }, { rough: 0.62 }));

  /* A digital multimeter leaning back on its stand behind the two holes, its
     leads plugged into COM and VΩmA and down into the board. Tapping it turns the
     selector; the bench writes the figures in its window. */
  function dmm(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const { w, len, thick, lean } = DMM_BODY;
    const mid = A.add(Z).scale(0.5);
    const at0 = V(mid.x, TOP + 0.1, mid.z), back = 0.55;
    const body = group(at0, parent);
    body.rotation.y = yaw;
    const tilt = group(V(0, 0, back), body);
    tilt.rotation.x = -(Math.PI / 2 - lean);
    const face = slab(w, len, thick, 0.45, { side: mat("#e8a90a", { rough: 0.75 }), top: dmmFace(), at: V(0, 0, len / 2), bevel: 0.14 });
    fit(face.sides, face.sides.material, meta, tilt);
    fit(face.cap, face.cap.material, meta, tilt);
    const onFace = (u, v, up = 0) => V((u - 0.5) * w, thick + up, (1 - v) * len);
    // the window
    const win = B.MeshBuilder.CreatePlane("lcd", { width: w * 0.68, height: len * 0.17 }, scene);
    win.rotation.x = Math.PI / 2;
    win.position = onFace(0.5, LCD_AT, 0.012);
    fit(win, lcd("", ""), { ...meta, lcd: p.id }, tilt);
    // the selector: a ribbed knob with a white line, turned to the mode
    const knob = group(onFace(0.5, DIAL_AT, 0.02), tilt);
    knob.rotation.y = DIAL[p.mode || "V"];
    cyl(w * 0.36, 0.26, V(0, 0.13, 0), mat("#202125", { rough: 0.5 }), meta, knob, 20);
    box(0.24, 0.2, w * 0.38, V(0, 0.34, 0), mat("#2c2d32", { rough: 0.45 }), meta, knob);
    box(0.07, 0.03, 0.4, V(0, 0.45, w * 0.13), mat("#f4f2ec"), meta, knob);
    // the sockets, and the leads' plugs in them
    const M = B.Matrix.RotationX(tilt.rotation.x).multiply(B.Matrix.Translation(0, 0, back))
      .multiply(B.Matrix.RotationY(yaw)).multiply(B.Matrix.Translation(at0.x, at0.y, at0.z));
    for (const [end, u, colour] of [["b", 0.7, "#202024"], ["a", 0.3, "#c62828"]]) { // red on the + leg's side, so the leads do not cross
      cyl(0.5, 0.1, onFace(u, SOCK_AT, 0.05), mat(colour, { rough: 0.35 }), meta, tilt);
      cyl(0.32, 0.55, onFace(u, SOCK_AT, 0.3), mat(colour, { rough: 0.3 }), meta, tilt);
      const top = B.Vector3.TransformCoordinates(onFace(u, SOCK_AT, 0.55), M);
      const out = B.Vector3.TransformCoordinates(onFace(u, SOCK_AT + 0.08, 1.3), M);
      const hole = end === "a" ? A : Z;
      const path = B.Curve3.CreateCatmullRomSpline([top, out, V((out.x + hole.x) / 2, TOP + 1.3, (out.z + hole.z) / 2), V(hole.x, TOP + 0.9, hole.z), V(hole.x, TOP + 0.3, hole.z)], 10, false).getPoints();
      tube(path, 0.075, mat(colour, { rough: 0.35 }), { ...meta, end }, parent);
      cyl(0.22, 0.5, V(hole.x, TOP + 0.3, hole.z), mat(colour, { rough: 0.3 }), { ...meta, end }, parent);
      box(0.1, 0.4, 0.1, V(hole.x, TOP - 0.05, hole.z), chrome(), { ...meta, end }, parent);
    }
    // the bail it leans on: a bent wire from behind the top down to the board
    const rise = len * 0.72;
    for (const x of [-w * 0.36, w * 0.36]) {
      tube([V(x, Math.cos(lean) * rise - 0.15, back + Math.sin(lean) * rise + 0.25), V(x, -0.08, back + Math.sin(lean) * rise + 1.5)], 0.06, chrome(), meta, body);
    }
  }

  /* a potentiometer: three legs in a row, the middle one the wiper, and a knob
     whose pointer shows how far round the wiper is */
  function pot(p, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    for (const [end, at] of [["a", A], [null, mid], ["b", Z]]) {
      tube([at, V(at.x, TOP + 0.9, at.z)], 0.09, chrome(), end ? { ...meta, end } : meta, parent);
    }
    const body = group(V(mid.x, TOP + 0.85, mid.z), parent);
    body.rotation.y = yaw;
    const can = B.MeshBuilder.CreateCylinder("pot", { diameter: 2.2, height: 0.7, tessellation: 40 }, scene);
    can.position = V(0, 0.35, 0);
    fit(can, mat("#8d939b", { metal: 0.85, rough: 0.35 }), meta, body);
    cyl(2.3, 0.08, V(0, 0.04, 0), mat("#1f5fbf", { rough: 0.4 }), meta, body);
    cyl(0.7, 0.3, V(0, 0.85, 0), brass(), meta, body);
    const dial = group(V(0, 1.0, 0), body);
    dial.rotation.y = -2.4 + (p.turn ?? 0.5) * 4.8;
    const knurl = B.MeshBuilder.CreateCylinder("knob", { diameterTop: 1.1, diameterBottom: 1.25, height: 0.8, tessellation: 18 }, scene);
    knurl.position = V(0, 0.4, 0);
    fit(knurl, mat("#1c1b20", { rough: 0.45 }), meta, dial);
    box(0.14, 0.05, 0.5, V(0, 0.82, 0.3), mat("#f4f1ea"), meta, dial);
    // its scale, round the knob
    for (let k = 0; k <= 10; k++) {
      const a = -2.4 + k * 0.48;
      box(0.05, 0.02, k % 5 ? 0.14 : 0.24, V(Math.sin(a) * 0.95, 0.72, Math.cos(a) * 0.95), mat("#f4f1ea"), meta, body).rotation.y = a;
    }
  }

  /* a glass fuse in clips: a thin wire inside, melted and blackened once blown */
  function fuse(p, state, A, Z, flat, yaw, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const y = TOP + 1.05;
    for (const [end, at, s] of [["a", A, -1], ["b", Z, 1]]) {
      const x = mid.x + flat.x * 1.05 * s, z = mid.z + flat.z * 1.05 * s;
      tube([at, V(at.x, TOP + 0.35, at.z), V(x, y - 0.45, z)], 0.09, chrome(), { ...meta, end }, parent);
    }
    const body = group(V(mid.x, y, mid.z), parent);
    body.rotation.y = yaw;
    const along = (d, l, x, material) => { const m = cyl(d, l, V(x, 0, 0), material, meta, body); m.rotation.z = Math.PI / 2; return m; };
    for (const x of [-1.05, 1.05]) {
      along(0.62, 0.5, x, chrome());
      box(0.5, 0.5, 0.12, V(x, -0.32, 0.26), chrome(), meta, body);
      box(0.5, 0.5, 0.12, V(x, -0.32, -0.26), chrome(), meta, body);
    }
    along(0.55, 1.65, 0, mat(state.burnt ? "#6d6660" : "#e8f2f6", { rough: 0.03, alpha: state.burnt ? 0.7 : 0.35 }));
    if (state.burnt) {
      along(0.03, 0.5, -0.5, mat("#b5b8bd", { metal: 0.9, rough: 0.3 }));
      along(0.03, 0.4, 0.55, mat("#b5b8bd", { metal: 0.9, rough: 0.3 }));
      along(0.5, 0.3, 0.05, mat("#2a2622", { rough: 0.9, alpha: 0.6 })); // the soot where it melted
    } else {
      const zig = [];
      for (let k = 0; k <= 16; k++) zig.push(V(-0.8 + k * 0.1, Math.sin(k * 1.6) * 0.03, 0));
      tube(zig, 0.018, mat("#b5b8bd", { metal: 0.9, rough: 0.3 }), meta, body);
    }
  }

  /* an NPN transistor: a black half-round TO-92 body on three legs, C B E */
  function transistor(p, state, legs, flat, yaw, parent) {
    const meta = { part: p.id };
    const [C, Bm, E] = legs.map((l) => l.at);
    const y0 = TOP + 1.25;
    for (const [end, at] of [["a", C], [null, Bm], ["b", E]]) {
      const top = V(Bm.x + (at.x - Bm.x) * 0.38, y0, Bm.z + (at.z - Bm.z) * 0.38);
      tube([at, V(at.x, TOP + 0.45, at.z), top], 0.08, chrome(), end ? { ...meta, end } : meta, parent);
    }
    const body = group(V(Bm.x, y0, Bm.z), parent);
    body.rotation.y = yaw;
    const can = B.MeshBuilder.CreateCylinder("to92", { diameter: 1.9, height: 1.9, tessellation: 36, arc: 0.5, enclose: true }, scene);
    can.position = V(0, 0.95, 0);
    can.rotation.y = Math.PI; // the flat face, with its writing, toward the front
    fit(can, state.burnt ? mat("#4a3328", { rough: 0.8 }) : mat("#1d1c21", { rough: 0.45 }), meta, body);
    const [name, kind] = { npn: [NPN.name, "NPN"], pnp: ["BC327", "PNP"], nmos: [NMOS.name, "N-FET"] }[p.type];
    const print = kept(`to92-${p.type}`, () => painted(`to92-${p.type}`, 256, 128, (g, W, H) => {
      g.fillStyle = "#1d1c21";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#cfcdd6";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `700 44px ${FONT}`;
      g.fillText(name, W / 2, H * 0.36);
      g.font = `600 30px ${FONT}`;
      g.fillText(kind, W / 2, H * 0.74);
    }));
    const face = B.MeshBuilder.CreatePlane("to92face", { width: 1.7, height: 0.85 }, scene);
    face.position = V(0, 1.15, -0.012);
    fit(face, print, meta, body);
    legs.forEach((l) => label(l.pin, V(l.at.x, TOP + 0.35, l.at.z - 0.85), 0.55, parent, "#3a3d44"));
  }

  /* the top of a chip: its number in the middle, the notch and the dot at pin 1, and
     each leg's name beside it (front legs along the bottom edge, back ones the top) */
  const chipFace = (spec, n, burnt) => kept(`chip-${spec.name}-${burnt ? 1 : 0}`, () => painted(`chip-${spec.name}`, n * 110, 200, (g, W, H) => {
    g.fillStyle = "#222127";
    g.fillRect(0, 0, W, H);
    g.fillStyle = "#121115";
    g.beginPath();
    g.arc(0, H / 2, 26, -Math.PI / 2, Math.PI / 2);
    g.fill();
    g.beginPath();
    g.arc(34, H - 52, 10, 0, 7);
    g.fill();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#dcdae3";
    g.font = `700 ${spec.name.length > 7 ? 40 : 46}px ${FONT}`;
    g.fillText(spec.name, W / 2, H / 2);
    g.font = `700 26px ${FONT}`;
    g.fillStyle = "#b8b5c2";
    spec.front.forEach((pin, i) => g.fillText(pin, (i + 0.5) * W / n, H - 18));
    spec.back.forEach((pin, i) => g.fillText(pin, (i + 0.5) * W / n, 20));
    if (burnt) {
      const scorch = g.createRadialGradient(W * 0.55, H / 2, 4, W * 0.55, H / 2, H * 0.6);
      scorch.addColorStop(0, "rgba(70, 40, 20, 0.95)");
      scorch.addColorStop(1, "rgba(70, 40, 20, 0)");
      g.fillStyle = scorch;
      g.fillRect(0, 0, W, H);
    }
  }, { rough: 0.6 }));

  /* a chip in its black plastic case, straddling the gap, its legs bent down into the holes */
  function chip(p, state, legs, parent) {
    const meta = { part: p.id };
    const spec = CHIPS[p.chip] || CHIPS.and, n = spec.front.length;
    if (p.chip === "nano") return nano(p, spec, legs, parent);
    const cx = legs.reduce((t, l) => t + l.at.x, 0) / legs.length, cz = legs.reduce((t, l) => t + l.at.z, 0) / legs.length;
    const h = 0.7, y0 = TOP + 0.45, depth = 1.3;
    const body = slab(n - 0.12, depth, h, 0.06, { side: mat("#1b1a1f", { rough: 0.6 }), top: chipFace(spec, n, state.burnt), at: V(cx, y0, cz), bevel: 0.05 });
    for (const m of [body.sides, body.cap]) fit(m, m.material, meta, parent);
    for (const l of legs) {
      const s = Math.sign(l.at.z - cz) || 1, edge = cz + s * depth / 2;
      box(0.32, 0.07, Math.abs(l.at.z - edge) + 0.05, V(l.at.x, y0 + 0.28, (edge + l.at.z) / 2), chrome(), meta, parent);
      box(0.22, 0.62, 0.07, V(l.at.x, y0 - 0.04, l.at.z), chrome(), meta, parent);
    }
  }

  /* a Nano board on its two rows of header pins */
  function nano(p, spec, legs, parent) {
    const meta = { part: p.id };
    const n = spec.front.length;
    const cx = legs.reduce((t, l) => t + l.at.x, 0) / legs.length, cz = legs.reduce((t, l) => t + l.at.z, 0) / legs.length;
    const front = legs[0].at.z, back = legs[legs.length - 1].at.z;
    for (const z of [front, back]) box(n - 0.1, 0.8, 0.8, V(cx, TOP + 0.4, z), black(), meta, parent);
    for (const l of legs) box(0.2, 0.4, 0.2, V(l.at.x, TOP + 1.05, l.at.z), brass(), meta, parent);
    const S = 110, w = n + 1.4, d = Math.abs(back - front) + 1.6;
    const silk = kept("nano", () => painted("nano", Math.round(w * S), Math.round(d * S), (g, W, H) => {
      g.fillStyle = "#1f5fa8";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#f4f8f8";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `700 30px ${FONT}`;
      spec.front.forEach((pin, i) => g.fillText(pin, (i + 1.2) * S, H - 26));
      spec.back.forEach((pin, i) => g.fillText(pin, (i + 1.2) * S, 26));
      g.font = `700 40px ${FONT}`;
      g.fillText("PREP NANO", W * 0.62, H / 2);
    }, { rough: 0.4 }));
    const pcb = slab(w, d, 0.18, 0.15, { side: mat("#174a85"), top: silk, at: V(cx + 0.2, TOP + 1.1, cz), bevel: 0.02 });
    for (const m of [pcb.sides, pcb.cap]) fit(m, m.material, meta, parent);
    const top = TOP + 1.28;
    box(1.6, 0.6, 1.5, V(cx - w / 2 + 0.6, top + 0.3, cz), chrome(), meta, parent); // its USB socket
    const ic = box(1.25, 0.2, 1.25, V(cx + 0.6, top + 0.1, cz), black(), meta, parent);
    ic.rotation.y = Math.PI / 4;
    box(0.6, 0.3, 0.3, V(cx - 0.9, top + 0.15, cz + 0.35), chrome(), meta, parent);
    box(0.4, 0.25, 0.4, V(cx + 2.1, top + 0.12, cz - 0.45), mat("#d9dce1"), meta, parent);
    // the power light is on whenever its USB lead is in
    const led = box(0.3, 0.14, 0.2, V(cx + 2.1, top + 0.07, cz + 0.45), mat("#4dff88", { glow: 1 }), null, parent);
    led.metadata = { part: p.id, lit: true };
  }

  /** One part, with its legs at A and Z (the tops of the two holes); legs: every leg, { pin, at }. */
  function part(p, i, state, A, Z, parent, legs = [], path = undefined) {
    const along = Z.subtract(A);
    const flat = V(along.x, 0, along.z).normalize();
    const yaw = Math.atan2(-flat.z, flat.x);
    if (p.type === "wire") wire(p, i, A, Z, parent, path);
    else if (p.type === "resistor") resistor(p, A, Z, flat, yaw, parent);
    else if (p.type === "led") led(p, state, A, Z, flat, parent);
    else if (p.type === "switch") toggle(p, A, Z, flat, yaw, parent);
    else if (p.type === "lamp") lamp(p, state, A, Z, flat, parent);
    else if (p.type === "buzzer") buzzer(p, A, Z, flat, parent);
    else if (p.type === "motor") motor(p, state, A, Z, flat, yaw, parent);
    else if (p.type === "button") button(p, A, Z, flat, yaw, parent);
    else if (p.type === "diode") diode(p, A, Z, flat, yaw, parent);
    else if (p.type === "knob") knob(p, A, Z, flat, parent);
    else if (p.type === "ldr") sensor(p, A, Z, flat, parent);
    else if (p.type in METERS) meter(p, A, Z, flat, yaw, parent);
    else if (p.type === "pot") pot(p, A, Z, flat, yaw, parent);
    else if (p.type === "fuse") fuse(p, state, A, Z, flat, yaw, parent);
    else if (p.type === "dmm") dmm(p, A, Z, flat, yaw, parent);
    else if (p.type === "npn" || p.type === "pnp" || p.type === "nmos") transistor(p, state, legs, flat, yaw, parent);
    else if (p.type === "spdt") spdtToggle(p, legs, flat, yaw, parent);
    else if (p.type === "slide") slideSwitch(p, legs, flat, yaw, parent);
    else if (p.type === "dpdt") dpdtToggle(p, legs, parent);
    else if (p.type === "breaker") breaker(p, state, A, Z, flat, yaw, parent);
    else if (p.type === "chip") chip(p, state, legs, parent);
    else if (p.type === "solar") solarPanel(p, A, Z, flat, yaw, parent);
    else if (p.type === "bicolor") bicolorLed(p, state, A, Z, flat, parent);
    else if (p.type === "servo") servoModel(p, state, legs, flat, yaw, parent);
    else if (p.type === "scope") scopeModel(p, legs, flat, yaw, parent);
    else if (p.type === "probe") probeModel(p, state, legs, flat, yaw, parent);
    else if (p.type === "ccap") ceramicCap(p, A, Z, flat, yaw, parent);
    else if (p.type === "ecap") electrolytic(p, state, A, Z, flat, yaw, parent);
    else if (p.type === "coil") coilModel(p, A, Z, flat, yaw, parent);
    else if (p.type === "xup" || p.type === "xdown") transformer(p, legs, parent);
    else if (p.type === "zener") zenerModel(p, A, Z, flat, yaw, parent);
    else if (p.type === "piezo") piezoDisc(p, A, Z, flat, yaw, parent);
    else if (p.type === "solenoid") solenoidModel(p, state, A, Z, flat, yaw, parent);
    else if (p.type === "relay") relayModel(p, state, legs, parent);
    else if (p.type === "opto") optoModel(p, legs, parent);
    else if (p.type === "rgbcc" || p.type === "rgbca") rgbLed(p, state, legs, flat, parent);
    else if (p.type === "seg7") sevenSeg(p, state, legs, parent);
    else if (p.type === "matrix") dotMatrix(p, state, legs, parent);
    else if (p.type === "ntc" || p.type === "ptc") thermistor(p, A, Z, flat, yaw, parent);
    else if (p.type === "rain") rainPlate(p, A, Z, flat, yaw, parent);
  }

  /* every kind of board, by its kind */
  function anyBoard(kind, f) {
    return kind === "board" ? board() : kind === "pcb" ? pcbBoard() : kind === "snap" || kind === "spring" ? pegBoard(kind)
      : kind === "logic" ? trainer(f) : solderBoard(kind);
  }

  /* ── soldering ─────────────────────────────────────────────── */
  const LAMP = { off: "#3b1512", heating: "#ff3b2f", ready: "#39ff6a", flat: "#3b1512" };
  const ironLamp = (state, at, dia = 0.42) => {
    const lit = state === "heating" || state === "ready";
    return cyl(dia, 0.16, at, mat(LAMP[state] || LAMP.off, lit ? { glow: 1.3 } : { rough: 0.4 }), lit ? { lit: true } : null);
  };
  const solderGrey = () => mat("#c3c8cf", { metal: 0.85, rough: 0.25 });
  const toUnit = (v) => v.scale(1 / v.length());
  /* turn a node so its +y points along u */
  const aim = (node, u) => {
    node.rotationQuaternion = new B.Quaternion();
    B.Quaternion.FromUnitVectorsToRef(V(0, 1, 0), toUnit(u), node.rotationQuaternion);
    return node;
  };

  /* An iron, tip at the node's origin, its length up +y. Real proportions, a little
     shortened like everything on the bench. state lights its lamp; the cordless one has
     a button (act "switch") and the feeder its own reel of solder on top. */
  function pen(kind, state = "off") {
    const g = new B.TransformNode(`pen-${kind}`, scene), out = [];
    const ring = (dia, y0, y1, m, meta) => { const c = cyl(dia, y1 - y0, V(0, (y0 + y1) / 2, 0), m, meta, g, 20); out.push(c); return c; };
    const copper = mat("#c8793c", { metal: 0.8, rough: 0.35 }), steel = chrome();
    // the tip: a copper cone, tinned bright at its point
    const tip = B.MeshBuilder.CreateCylinder("tip", { diameterTop: 0.34, diameterBottom: 0.04, height: 0.9, tessellation: 16 }, scene);
    tip.position = V(0, 0.45, 0);
    out.push(fit(tip, copper, null, g));
    out.push(fit(B.MeshBuilder.CreateSphere("tin", { diameter: 0.12, segments: 8 }, scene), solderGrey(), null, g));
    if (kind === "cordless") {
      ring(0.36, 0.9, 3.4, steel);
      ring(0.55, 3.4, 3.8, black());
      ring(0.95, 3.8, 6.2, mat("#26292e", { rough: 0.8 }));
      for (let y = 4.1; y < 6; y += 0.45) ring(1.0, y, y + 0.12, black());
      ring(1.35, 6.2, 11, mat("#e8590c", { rough: 0.45 })); // the battery in the handle
      ring(1.4, 11, 11.5, black());
      const button = box(0.55, 0.9, 0.3, V(0, 7.2, -0.7), black(), { act: "switch" }, g);
      out.push(button, ironLamp(state, V(0, 8.3, -0.66), 0.32));
      out[out.length - 1].rotation.x = Math.PI / 2;
      out[out.length - 1].parent = g;
      return { node: g, meshes: out, length: 11.5 };
    }
    ring(0.34, 0.9, 4.4, steel);
    ring(0.6, 4.4, 5.0, black()); // the nut that holds the tip
    if (kind === "feeder") {
      ring(1.25, 5.0, 10.5, mat("#3c4048", { rough: 0.55 }));
      ring(1.0, 10.5, 12, black());
      // its own reel of solder on top of the handle, and the tube that feeds it to the tip
      const reel = new B.TransformNode("reel", scene);
      reel.parent = g;
      reel.position = V(0, 8.4, -1.9);
      reel.rotation.x = Math.PI / 2;
      for (const [dia, h, y, m] of [[3.2, 0.18, -0.55, mat("#1c6fd1", { rough: 0.4 })], [2.8, 0.9, 0, solderGrey()], [3.2, 0.18, 0.55, mat("#1c6fd1", { rough: 0.4 })], [0.7, 1.4, 0, black()]]) {
        out.push(cyl(dia, h, V(0, y, 0), m, null, reel, 24));
      }
      out.push(tube([V(0, 7.1, -1.6), V(0, 5.5, -1.0), V(0, 3, -0.55), V(0, 0.9, -0.3)], 0.13, mat("#d9dce1", { metal: 0.6, rough: 0.3 }), null, g));
      out.push(tube([V(0, 0.9, -0.3), V(0, 0.35, -0.12)], 0.05, solderGrey(), null, g)); // solder showing at the nozzle
      out.push(box(0.5, 1.4, 0.7, V(0, 7, 0.9), black(), null, g)); // the trigger that feeds it
      out.push(ironLamp(state, V(0, 9.8, -0.62), 0.32));
      out[out.length - 1].rotation.x = Math.PI / 2;
      out[out.length - 1].parent = g;
      return { node: g, meshes: out, length: 12 };
    }
    // the station's iron: a foam grip, a slim handle, a rubber end where the lead goes in
    ring(0.95, 5.0, 8.4, mat("#1c6fd1", { rough: 0.85 }));
    for (let y = 5.3; y < 8.2; y += 0.5) ring(1.0, y, y + 0.1, mat("#155aa8", { rough: 0.8 }));
    ring(0.78, 8.4, 11.4, mat("#3c4048", { rough: 0.5 }));
    const end = B.MeshBuilder.CreateCylinder("relief", { diameterTop: 0.3, diameterBottom: 0.7, height: 1.1, tessellation: 16 }, scene);
    end.position = V(0, 11.95, 0);
    out.push(fit(end, black(), null, g));
    return { node: g, meshes: out, length: 12.5 };
  }

  /* A 13 amp plug, as it really is: a flat rounded body in two halves, three square pins (the
     long earth pin, and two with sleeves), a fuse's little door between them, and a ribbed
     boot where the cord leaves by the side. In its own space the pins point down and the cord
     leaves toward -z. how: "up" (in the extension, or carried), "front" (in the wall: turned
     so the pins go back and the cord hangs down), "lying" (loose on the table, on its back
     with its pins in the air; `yaw` turns the cord toward its tool).
     → { node, meshes, end, out }: where the cord starts, inside the boot, and which way it goes */
  function plug(at, how = "up", white = false, yaw = 0) {
    const node = group(at, null), meshes = [];
    const skin = white ? mat("#f3f1ec", { rough: 0.38 }) : mat("#1b1b1f", { rough: 0.38 });
    const seam = white ? mat("#c9c5bb", { rough: 0.7 }) : mat("#08080a", { rough: 0.8 }), sleeve = mat("#121214", { rough: 0.5 });
    const brassy = mat("#d8b45a", { metal: 0.9, rough: 0.28 });
    const put = (mesh) => { mesh.parent = node; meshes.push(mesh); return mesh; };
    for (const [w, d, h, y, r, bevel] of [[2.5, 2.6, 0.55, 0.02, 0.5, 0.04], [2.42, 2.52, 0.06, 0.55, 0.48, 0.01], [2.5, 2.6, 0.7, 0.6, 0.5, 0.22]]) {
      const s = slab(w, d, h, r, { side: h === 0.06 ? seam : skin, top: skin, bevel, at: V(0, y, 0) });
      put(s.sides); put(s.cap);
    }
    put(box(1.1, 0.05, 0.14, V(0, 1.3, 0.4), seam)); // the finger grip moulded in its back
    put(box(1.1, 0.05, 0.14, V(0, 1.3, 0.08), seam));
    // the boot: ribbed rubber, narrowing on to the cord
    const boot = B.MeshBuilder.CreateTube("boot", { path: Array.from({ length: 13 }, (_, i) => V(0, 0.6, -1.12 - i * 0.09)), radiusFunction: (i) => 0.44 - i * 0.014 + (i % 2) * 0.035, tessellation: 16, cap: B.Mesh.CAP_ALL }, scene);
    put(fit(boot, skin));
    if (how !== "front") {
      const down = how === "up" ? -0.9 : -1; // seated in an outlet, they are out of sight inside it
      put(box(0.3, 1.1, 0.8, V(0, down / 2 - 0.05, 0.72), brassy));
      for (const sx of [-0.62, 0.62]) { put(box(0.62, 0.42, 0.3, V(sx, -0.19, -0.5), sleeve)); put(box(0.6, 0.5, 0.28, V(sx, -0.63, -0.5), brassy)); }
      const under = put(box(2.3, 0.04, 2.4, V(0, 0.02, 0), skin));
      void under;
      put(box(0.5, 0.06, 0.75, V(0, 0, -0.35), mat("#b3372c", { rough: 0.5 }))); // the fuse's door
    }
    if (how === "front") node.rotation.x = -Math.PI / 2;
    if (how === "lying") { node.position = at.add(V(0, 1.31, 0)); node.rotation = V(Math.PI, yaw, 0); }
    node.computeWorldMatrix(true);
    const w = node.getWorldMatrix();
    return { node, meshes, end: B.Vector3.TransformCoordinates(V(0, 0.6, -1.95), w), out: B.Vector3.TransformNormal(V(0, 0, -1), w) };
  }
  /* the rubber ring a lead comes out of a tool through */
  function grommet(at, out, white) {
    const path = Array.from({ length: 9 }, (_, i) => at.add(out.scale(i * 0.1)));
    return fit(B.MeshBuilder.CreateTube("boot", { path, radiusFunction: (i) => 0.34 - i * 0.012 + (i % 2) * 0.03, tessellation: 14, cap: B.Mesh.CAP_ALL }, scene), white ? mat("#e4e1d8", { rough: 0.6 }) : mat("#0e0e10", { rough: 0.6 }));
  }
  const CORD = 0.19;
  const cordSkin = (white) => (white ? mat("#eceae3", { rough: 0.42 }) : mat("#1d1d21", { rough: 0.42 }));
  /* a round cord through these points, bending gently, never under the table */
  function cord(pts, white) {
    const path = smooth(pts, 8);
    for (const p of path) p.y = Math.max(CORD + 0.02, p.y);
    return tube(path, CORD, cordSkin(white));
  }
  /* A lead from a tool to its plug: it starts inside the tool's grommet and ends inside the
     plug's boot, leaves both straight, drops to the table and follows `way` along it. */
  const landing = (end, out, far) => V(end.x + out.x * far, CORD + 0.02, end.z + out.z * far);
  function lead(a, b, way, white) {
    const low = CORD + 0.02, A = landing(a.end, a.out, a.far || 1.9), Z = landing(b.end, b.out, b.out.y < -0.5 ? 0 : 1.7);
    if (b.out.y < -0.5) Z.z -= 1.5; // hanging from the wall, it curls forward on to the table
    const far = (w, p) => Math.hypot(w.x - p.x, w.z - p.z) > 1.4;
    const mid = way.filter((w) => far(w, A) && far(w, Z)).filter((w, i, l) => w.over || i % 3 === 1 || i === l.length - 1);
    return cord([a.end, a.end.add(a.out.scale(0.9)), A, ...mid.map((w) => V(w.x, w.over ? low + CORD * 2.1 : low, w.z)), Z, b.end.add(b.out.scale(b.out.y < -0.5 ? Math.max(0.3, b.end.y - 1.1) : 0.7)), b.end], white);
  }
  const leadSpots = (a, b) => { const A = landing(a.end, a.out, a.far || 1.9), Z = landing(b.end, b.out, b.out.y < -0.5 ? 0 : 1.7); if (b.out.y < -0.5) Z.z -= 1.5; return [A, Z]; };
  /* the lead of a plug being carried: it hangs between the tool and the hand */
  function slack(a, b, white) {
    const A = landing(a.end, a.out, a.far || 1.9), mid = A.add(b.end).scale(0.5);
    return cord([a.end, a.end.add(a.out.scale(0.9)), A, V(mid.x, Math.max(0.2, b.end.y * 0.3), mid.z), b.end.add(b.out.scale(0.8)), b.end], white);
  }
  /* a length of solder wire, from where it is held to the joint */
  const solderWire = (from, to) => tube([from, from.add(to).scale(0.5).add(V(0, 0.25, 0)), to], 0.08, solderGrey());

  function socketBlock(f = {}) {
    const { w, d, h } = SOCKET, out = [], white = mat("#f1efe9", { rough: 0.5 });
    const shell = slab(w, d, h, 0.5, { side: white, top: white, bevel: 0.15 });
    out.push(shell.sides, shell.cap);
    for (const o of OUTLETS) {
      out.push(box(3.8, 0.08, 3.8, V(o.x, h + 0.04, 0), mat("#faf9f5", { rough: 0.4 })));
      // the three slots of a square-pin outlet: earth at the back, live and neutral in front
      out.push(box(0.34, 0.1, 0.86, V(o.x, h + 0.06, 0.72), black()));
      for (const sx of [-0.62, 0.62]) out.push(box(0.68, 0.1, 0.34, V(o.x + sx, h + 0.06, -0.5), black()));
    }
    // the switch for the block
    const on = !!f.on, lit = on && !!f.live; // pressed is one thing, lit another: the lamp in it needs the mains
    const rocker = box(1.3, 0.5, 2.0, V(w / 2 - 1.5, h + 0.2, 0), mat(lit ? "#ff3b2f" : "#7a1712", lit ? { glow: 0.9 } : { rough: 0.4 }), lit ? { lit: true, act: "switch" } : { act: "switch" });
    rocker.rotation.x = on ? -0.22 : 0.22;
    out.push(rocker);
    return out;
  }

  /* ── the clothes line ── */
  /* one thing hung out to dry: a thin cloth with folds in it, its shape and pattern painted
     on and cut out. Its own material each time, so that each can darken as it gets wet. */
  const WASH = {
    shirt(g) { // an ankara shirt
      const p = new Path2D("M78 22 Q128 58 178 22 L206 32 L250 104 L210 128 L196 104 L196 246 L60 246 L60 104 L46 128 L6 104 L50 32 Z");
      g.save(); g.clip(p);
      g.fillStyle = "#0b5fa5"; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
        const cx = x * 52 + (y % 2) * 26, cy = y * 48 + 10;
        for (const [r, col] of [[22, "#f59f00"], [15, "#fff3bf"], [9, "#d9480f"], [3.5, "#1b1b1f"]]) { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
      }
      g.restore();
      g.strokeStyle = "#f59f00"; g.lineWidth = 7; g.stroke(new Path2D("M78 22 Q128 58 178 22"));
      g.lineWidth = 4; g.stroke(new Path2D("M128 42 V120"));
    },
    towel(g) {
      g.fillStyle = "#e6f4f1"; g.fillRect(34, 8, 188, 232);
      g.fillStyle = "#0c8599"; for (const y of [150, 168, 186, 204]) g.fillRect(34, y, 188, 9);
      g.fillStyle = "#99d5dd"; g.fillRect(34, 8, 188, 14);
      g.strokeStyle = "#e6f4f1"; g.lineWidth = 3; for (let x = 38; x < 222; x += 8) { g.beginPath(); g.moveTo(x, 238); g.lineTo(x, 252); g.stroke(); }
    },
    dress(g) {
      const p = new Path2D("M88 18 L104 18 Q128 60 152 18 L168 18 L182 78 L172 108 L228 240 Q128 262 28 240 L84 108 L74 78 Z");
      g.save(); g.clip(p);
      g.fillStyle = "#e64980"; g.fillRect(0, 0, 256, 256);
      g.fillStyle = "#fff0f6"; for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { g.beginPath(); g.arc(x * 24 + (y % 2) * 12, y * 22 + 6, 4.4, 0, 7); g.fill(); }
      g.fillStyle = "#a61e4d"; g.fillRect(70, 98, 116, 13);
      g.restore();
    },
  };
  function cloth(kind, parent) {
    const tex = new B.DynamicTexture(`wash-${kind}`, { width: 256, height: 256 }, scene, true), g = tex.getContext();
    g.clearRect(0, 0, 256, 256);
    WASH[kind](g);
    // the folds' shade
    g.globalCompositeOperation = "source-atop";
    for (const [x, w, a] of [[70, 26, 0.16], [118, 18, 0.1], [160, 30, 0.17], [205, 16, 0.1]]) { const s = g.createLinearGradient(x - w, 0, x + w, 0); s.addColorStop(0, "rgba(0,0,30,0)"); s.addColorStop(0.5, `rgba(0,0,30,${a})`); s.addColorStop(1, "rgba(0,0,30,0)"); g.fillStyle = s; g.fillRect(x - w, 40, 2 * w, 216); }
    g.globalCompositeOperation = "source-over";
    tex.hasAlpha = true;
    tex.update();
    const skin = new B.PBRMetallicRoughnessMaterial(`wash-${kind}`, scene);
    Object.assign(skin, { baseTexture: tex, metallic: 0, roughness: 0.9, transparencyMode: B.Material.MATERIAL_ALPHATEST, alphaCutOff: 0.5, backFaceCulling: false, doubleSided: true });
    const N = 14, w = 3.2, h = 4.3, positions = [], indices = [], uvs = [], normals = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const u = i / N, v = j / N;
      positions.push((u - 0.5) * w, -v * h, Math.sin(u * 13 + v * 1.5) * 0.17 * v + Math.sin(u * 5 + 1) * 0.1 * v);
      uvs.push(u, 1 - v);
      if (i < N && j < N) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; indices.push(a, b, c, b, d, c); }
    }
    B.VertexData.ComputeNormals(positions, indices, normals);
    const sheet = new B.Mesh("cloth", scene);
    Object.assign(new B.VertexData(), { positions, indices, uvs, normals }).applyToMesh(sheet, true);
    sheet.still = { positions: positions.slice(), indices, n: N, h }; // how it hangs when nothing blows
    return fit(sheet, skin, null, parent);
  }
  /* The wind in a cloth. lean: how far it is blown out to the front or back; gust: how much it
     flaps; t: the time. Its top edge is pegged, and each row below moves more than the last. */
  function flutter(sheet, lean, gust, t) {
    const { positions: P, indices, n, h } = sheet.still, out = new Float32Array(P.length), normals = [];
    for (let i = 0; i < P.length; i += 3) {
      const v = -P[i + 1] / h, u = (i / 3) % (n + 1) / n, free = v ** 1.4;
      const wave = Math.sin(u * 7 - t * 10 + v * 5) * 0.34 + Math.sin(u * 12 + t * 16 - v * 3) * 0.16;
      out[i] = P[i] + gust * free * 0.16 * Math.sin(t * 8 + v * 6);
      out[i + 1] = P[i + 1] + Math.min(1.3, Math.abs(lean)) * free * v * 0.7; // blown out, it also lifts
      out[i + 2] = P[i + 2] * (1 - 0.5 * Math.min(1, gust)) + lean * free * 2.1 + gust * free * wave;
    }
    B.VertexData.ComputeNormals(out, indices, normals);
    sheet.updateVerticesData(B.VertexBuffer.PositionKind, out);
    sheet.updateVerticesData(B.VertexBuffer.NormalKind, normals);
  }
  function airer(f = {}) {
    const out = [], wood = mat("#a9744a", { rough: 0.7 }), steel = chrome(), grey = mat("#3b4046", { rough: 0.5 }), { y } = LINE;
    // the shelter: four posts and a clear ribbed roof, higher at the back so that rain runs off the front
    for (const x of [-11.6, 0.9]) for (const [z, h] of [[-2.5, 8.5], [2.5, 9.5]]) out.push(box(0.45, h, 0.45, V(x, h / 2, z), wood));
    for (const [z, h] of [[-2.5, 8.6], [2.5, 9.6]]) out.push(box(13, 0.4, 0.4, V(-5.35, h, z), wood));
    const ribs = []; // along x, the sheet goes up and down
    for (let i = 0; i <= 84; i++) ribs.push(V(-12.1 + (i / 84) * 13.5, 0.11 * Math.sin(i * 0.95), 0));
    const at = (z, yy) => ribs.map((p) => V(p.x, p.y + yy, z));
    const sheet = B.MeshBuilder.CreateRibbon("roof", { pathArray: [at(-3.3, 8.66), at(3.3, 9.98)], sideOrientation: B.Mesh.DOUBLESIDE }, scene);
    out.push(fit(sheet, mat("#cfe8f2", { rough: 0.15, alpha: 0.3 })));
    // a planked wall at the back, with a window in it, and a half wall at the motor's end
    const plank = (n) => mat(["#c08a58", "#b98252", "#c79264"][n % 3], { rough: 0.8 });
    for (let r = 0; r < 11; r++) {
      const y0 = 0.6 + r * 0.8, pane = r >= 5 && r <= 8;
      if (!pane) out.push(box(12.5, 0.74, 0.16, V(-5.35, y0, 2.62), plank(r)));
      else for (const [x, w] of [[-9.6, 4], [-1.1, 4]]) out.push(box(w, 0.74, 0.16, V(x, y0, 2.62), plank(r)));
      if (r < 5) out.push(box(0.16, 0.74, 5, V(-11.72, y0, 0), plank(r + 1)));
    }
    out.push(box(4.6, 3.3, 0.05, V(-5.35, 5.8, 2.62), mat("#bfe3f2", { rough: 0.1, alpha: 0.35 })), box(0.16, 3.4, 0.22, V(-5.35, 5.8, 2.6), wood), box(4.7, 0.16, 0.22, V(-5.35, 5.8, 2.6), wood));
    // the far pole, its pulley, and a foot under each end
    out.push(box(0.5, 8.2, 0.5, V(11.4, 4.1, 0), wood), box(1.2, 0.35, 4.6, V(11.4, 0.18, 0), wood));
    for (const x of [-11.6, 0.9]) out.push(box(0.6, 0.35, 6, V(x, 0.18, 0), wood));
    const wheel = cyl(1.1, 0.25, V(11.4, y - 0.3, -0.42), grey);
    wheel.rotation.x = Math.PI / 2;
    out.push(wheel);
    // the winch: a geared motor and a drum the cord winds on
    out.push(box(0.5, 1.6, 2.2, V(-11.35, y - 0.4, 0), grey));
    const can = cyl(1.5, 1.5, V(-10.7, y - 0.35, 1.1), steel);
    can.rotation.x = Math.PI / 2;
    out.push(can);
    const drum = new B.TransformNode("drum", scene);
    drum.position = V(-10.7, y - 0.3, -0.1);
    drum.metadata = { drum: true };
    out.push(drum);
    for (const [d, w, z, m] of [[1.3, 0.12, -0.35, mat("#e8590c", { rough: 0.45 })], [0.75, 0.6, 0, mat("#f1efe9", { rough: 0.7 })], [1.3, 0.12, 0.35, mat("#e8590c", { rough: 0.45 })]]) cyl(d, w, V(0, 0, z), m, null, drum).rotation.x = Math.PI / 2;
    box(0.9, 0.16, 0.06, V(0, 0, -0.44), black(), null, drum); // a mark, to see it turn by
    // the cord: along the top, and back underneath
    const string = mat("#f4f1ea", { rough: 0.8 });
    out.push(tube([V(-10.7, y + 0.1, -0.1), V(11.4, y + 0.1, -0.1)], 0.06, string), tube([V(-10.7, y - 0.7, 0.5), V(11.4, y - 0.7, 0.5)], 0.05, string));
    // its two terminals, at the front, and their wires up to the motor
    const ends = []; // these stay the size of the plugs that go on them
    ends.push(box(4.6, 1, 1.7, V(-18.2, 0.5, -7.3), grey));
    for (const [id, p] of Object.entries(FIXTURES.airer.posts)) {
      const red = id === "mp", m = red ? mat("#c92a2a", { rough: 0.4 }) : black();
      ends.push(cyl(1.15, 0.2, V(p.x, 1.1, p.z), m, { hole: id }), cyl(0.6, p.y - 1.1, V(p.x, (p.y + 1.1) / 2, p.z), steel, { hole: id }), cyl(0.85, 0.16, V(p.x, p.y - 0.05, p.z), steel, { hole: id }));
      const z = red ? -4.2 : -3.8, x = red ? -21.5 : -21.1, K = LINE.k;
      ends.push(tube(smooth([V(p.x, 0.6, -6.6), V(p.x - 0.4, 0.4, -6), V(x, 0.8, z), V(x, 7.6, z), V(x, (y - 0.5) * K, -1.9), V(-11 * K, (y - 0.4) * K, 1.5)], 8), 0.13, red ? mat("#d62828", { rough: 0.35 }) : black()));
    }
    // the weight that pulls the washing out again: it rises as the cord is wound in
    const weight = new B.TransformNode("weight", scene);
    weight.metadata = { weight: true };
    out.push(weight);
    cyl(1.1, 1.5, V(12, 1.6, -0.42), mat("#495057", { metal: 0.6, rough: 0.45 }), null, weight);
    cyl(0.12, 0.5, V(12, 2.5, -0.42), steel, null, weight);
    // the washing, on its runner
    const wash = new B.TransformNode("wash", scene);
    wash.metadata = { wash: true };
    out.push(wash);
    tube([V(LINE.wash[0] - 1.2, y + 0.1, -0.1), V(LINE.wash[2] + 1.2, y + 0.1, -0.1)], 0.1, mat("#ced4da", { rough: 0.4 }), null, wash);
    ["shirt", "towel", "dress"].forEach((kind, k) => {
      const g = new B.TransformNode("hung", scene);
      g.parent = wash;
      g.position = V(LINE.wash[k], y, -0.1);
      g.metadata = { hung: k };
      if (kind === "towel") for (const x of [-1, 1]) box(0.2, 0.7, 0.35, V(x, -0.05, 0), mat("#f59f00", { rough: 0.6 }), null, g);
      else {
        tube(smooth([V(0.28, 0.02, 0), V(0.2, 0.3, 0), V(-0.1, 0.32, 0), V(-0.2, 0.1, 0), V(0, -0.15, 0), V(0, -0.4, 0)], 5), 0.06, steel, null, g);
        tube([V(-1, -0.95, 0), V(0, -0.4, 0), V(1, -0.95, 0), V(-1, -0.95, 0)], 0.07, mat(k ? "#7048e8" : "#2f9e44", { rough: 0.5 }), null, g);
      }
      cloth(kind, g).position = V(0, kind === "towel" ? -0.1 : -0.35, 0);
    });
    // the rest is one big thing: twice a person's reach beside the breadboard
    const house = new B.TransformNode("house", scene);
    for (const q of out) if (!q.parent) q.parent = house;
    house.scaling.setAll(LINE.k);
    house.metadata = { house: true };
    return [house, ...ends];
  }
  /* a piece of wall with a double outlet: the house's own supply, always live */
  function wall() {
    const { w, h, d } = WALL, out = [], white = mat("#faf9f5", { rough: 0.35 });
    out.push(box(w, h, d, V(0, h / 2, 0), mat("#cfd8cf", { rough: 0.9 })));
    out.push(box(w, 1, 0.16, V(0, 0.5, -d / 2 - 0.08), mat("#f1efe9", { rough: 0.6 }))); // the skirting board
    out.push(box(8.6, 4.3, 0.1, V(0, 4, -d / 2 - 0.05), white));
    for (const o of OUTLETS_OF.wall) {
      const z = o.z - 0.02;
      out.push(box(0.34, 0.86, 0.06, V(o.x, o.y + 0.72, z), black()));
      for (const sx of [-0.62, 0.62]) out.push(box(0.68, 0.34, 0.06, V(o.x + sx, o.y - 0.5, z), black()));
    }
    for (const sx of [-3.9, 3.9]) out.push(box(0.22, 0.22, 0.06, V(sx, 4, -d / 2 - 0.12), chrome())); // the screws
    return out;
  }

  function station(f = {}) {
    const out = [], state = f.state || "off";
    // the control box, on the right
    const slate = mat("#2d3e50", { rough: 0.5 });
    const shell = slab(7, 6, 4.4, 0.35, { side: slate, top: slate, at: V(8.5, 0, 0) });
    out.push(shell.sides, shell.cap);
    const front = kept("station-front", () => painted("station-front", 700, 440, (g, W, H) => {
      g.fillStyle = "#24313f"; g.fillRect(0, 0, W, H);
      g.fillStyle = "#e6e9ee"; g.textAlign = "left"; g.textBaseline = "middle";
      g.font = `700 34px ${FONT}`; g.fillText("PREP SOLDERING STATION", 28, 44);
      g.font = `600 24px ${FONT}`; g.fillText("230 V ~  48 W", 28, 400);
      g.textAlign = "center"; g.fillText("°C", 250, 128);
      g.fillText("HEAT", 545, 150); g.fillText("POWER", 545, 330);
      g.strokeStyle = "#e6e9ee"; g.lineWidth = 3;
      for (let k = 0; k <= 10; k++) {
        const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5;
        g.beginPath(); g.moveTo(250 + Math.cos(a) * 92, 250 + Math.sin(a) * 92); g.lineTo(250 + Math.cos(a) * (k % 5 ? 104 : 114), 250 + Math.sin(a) * (k % 5 ? 104 : 114)); g.stroke();
      }
      g.font = `600 20px ${FONT}`; g.fillText("200", 150, 350); g.fillText("480", 350, 350);
    }, { rough: 0.5 }));
    const panel = B.MeshBuilder.CreatePlane("station-front", { width: 6.6, height: 4.1 }, scene);
    panel.position = V(8.5, 2.2, -3.012);
    out.push(fit(panel, front));
    const knob = cyl(1.7, 0.8, V(8.5 - 3.3 + 250 / 700 * 6.6, 2.2 + (0.5 - 250 / 440) * 4.1, -3.4), black());
    knob.rotation.x = Math.PI / 2;
    out.push(knob);
    const lit = ironLamp(state, V(8.5 - 3.3 + 545 / 700 * 6.6, 2.2 + (0.5 - 200 / 440) * 4.1, -3.08), 0.55);
    lit.rotation.x = Math.PI / 2;
    out.push(lit);
    out.push(box(0.9, 0.6, 0.3, V(8.5 - 3.3 + 545 / 700 * 6.6, 2.2 + (0.5 - 370 / 440) * 4.1, -3.1), mat("#c92a2a", { rough: 0.4 })));
    // the holder: a heavy base, a coiled spring the hot iron rests in, a damp sponge
    out.push(cyl(5.6, 0.8, V(0, 0.4, 0.5), mat("#1f2125", { metal: 0.3, rough: 0.5 })));
    const A = V(1.4, 1.5, 0.6), u = toUnit(V(-4, 1.9, -0.6));
    const coil = [];
    for (let i = 0; i <= 120; i++) {
      const t = i / 120, a = t * Math.PI * 2 * 9, r = 0.62 + t * 0.35;
      const side = toUnit(V(0, 0, 1)), up = toUnit(B.Vector3.Cross(u, side));
      coil.push(A.add(u.scale(t * 5)).add(side.scale(Math.cos(a) * r)).add(up.scale(Math.sin(a) * r)));
    }
    out.push(tube(coil, 0.07, chrome()));
    out.push(tube([V(0.6, 0.8, 0.5), A.add(u.scale(2.5)).add(V(0, -0.9, 0))], 0.14, chrome())); // the arm the spring is on
    out.push(box(4.4, 0.5, 3.2, V(-6, 0.25, 2.7), mat("#1f2125", { rough: 0.5 })));
    out.push(box(3.8, 0.7, 2.6, V(-6, 0.7, 2.7), mat("#e8c547", { rough: 0.95 })));
    // the reel of solder wire, on its own little stand, a loose end hanging off
    for (const sx of [-1.3, 1.3]) out.push(box(0.25, 2.6, 1.4, V(-9.8 + sx, 1.3, 3), mat("#1f2125", { rough: 0.5 })));
    const spool = new B.TransformNode("spool", scene);
    spool.position = V(-9.8, 2.1, 3);
    spool.rotation.z = Math.PI / 2;
    out.push(spool);
    for (const [dia, h, y, m] of [[3.2, 0.2, -0.95, mat("#c92a2a", { rough: 0.45 })], [2.7, 1.7, 0, solderGrey()], [3.2, 0.2, 0.95, mat("#c92a2a", { rough: 0.45 })]]) out.push(cyl(dia, h, V(0, y, 0), m, null, spool, 28));
    out.push(tube([V(-9.8, 0.75, 1.75), V(-9.6, 0.15, 0.4), V(-8.5, 0.1, -0.6), V(-7.4, 0.1, -0.9)], 0.08, solderGrey()));
    // the iron, resting tip-first in its spring, unless it is in the hand
    if (!f.inHand) {
      const iron = pen("station", state);
      iron.node.position = A.subtract(u.scale(0.5));
      aim(iron.node, u);
      out.push(iron.node, ...iron.meshes);
      const back = iron.node.position.add(u.scale(iron.length));
      const tail = back.add(u.scale(1.6));
      out.push(cord([back.subtract(u.scale(0.3)), back.add(u.scale(0.6)), V(tail.x - 0.5, tail.y - 1.2, tail.z - 0.6), V(tail.x, 0.2, tail.z - 2.2), V(-6.5, 0.2, -4.2), V(0, 0.2, -4.4), V(3, 0.2, -3.2), V(4.2, 0.95, -2), V(5.15, 1.2, -1.8)]), grommet(V(5.05, 1.2, -1.8), V(-1, 0, 0), false));
    } else {
      out.push(cord([V(5.15, 1.2, -1.8), V(4.2, 0.95, -2), V(3, 0.2, -3.2), V(0, 0.2, -5.3)]), grommet(V(5.05, 1.2, -1.8), V(-1, 0, 0), false)); // the lead, off toward the hand
    }
    return out;
  }

  function cordless(f = {}) {
    const out = [], state = f.state || "off", charge = f.charge ?? 100;
    const grey = mat("#3c4048", { rough: 0.5 });
    const dock = slab(13.4, 4.2, 1.2, 0.4, { side: grey, top: grey, at: V(0.3, 0, 0.4) });
    out.push(dock.sides, dock.cap);
    for (const x of [-4.2, 4.6]) out.push(box(0.8, 0.9, 2.2, V(x, 1.6, 0), black()));
    // four lamps on the dock: how full the battery is
    for (let k = 0; k < 4; k++) {
      const on = charge > k * 25;
      out.push(box(0.7, 0.12, 0.35, V(-2.2 + k * 0.95, 1.26, -1.35), mat(on ? "#39ff6a" : "#163a1f", on ? { glow: 0.9 } : { rough: 0.4 }), on ? { lit: true } : null));
    }
    if (f.charging) out.push(box(0.5, 0.12, 0.35, V(2.2, 1.26, -1.35), mat("#ffb800", { glow: 1 }), { lit: true }));
    // a little pen of solder wire beside it
    const tubeOf = cyl(0.7, 4.2, V(-1, 0.35, -2.75), mat("#9fd3f0", { rough: 0.2, alpha: 0.6 }));
    tubeOf.rotation.z = Math.PI / 2;
    out.push(tubeOf, tube([V(-3.1, 0.35, -2.75), V(-4.3, 0.3, -2.9)], 0.07, solderGrey()));
    if (!f.inHand) {
      const iron = pen("cordless", state);
      iron.node.position = V(-5.6, 1.9 + 0.2, 0);
      iron.node.rotation.z = -Math.PI / 2;
      out.push(iron.node, ...iron.meshes);
    }
    return out;
  }

  function feeder(f = {}) {
    const out = [], state = f.state || "off";
    out.push(box(15, 0.5, 4.6, V(0, 0.25, 0), mat("#1f2125", { rough: 0.5 })));
    for (const x of [-3.6, 4.4]) {
      out.push(tube([V(x, 0.5, -1), V(x, 2, -1), V(x, 2, 1), V(x, 0.5, 1)], 0.12, chrome()));
    }
    if (!f.inHand) {
      const iron = pen("feeder", state);
      iron.node.position = V(-7.4, 2.7, 0);
      iron.node.rotation.z = -Math.PI / 2;
      iron.node.rotation.x = -Math.PI / 2; // its reel stands up
      out.push(iron.node, ...iron.meshes);
    }
    const c = CABLE_AT.feeder;
    return out;
  }
  /* ── weather: a shower and a hair dryer ─────────────────────── */
  /* a heavy round foot and a short post; a ribbed steel arm bends from it to the head */
  function stand(out, post) {
    const foot = [[0, 0], [3.1, 0], [3.1, 0.45], [2.8, 0.7], [0.9, 0.85], [0, 0.85]];
    out.push(lathe(foot, mat("#2b2e34", { metal: 0.35, rough: 0.45 }), null));
    out.push(cyl(1.15, post, V(0, 0.85 + post / 2, 0), chrome()));
  }
  function arm(from, to, down, out) {
    const high = Math.max(from.y + 4, to.y + 2.4);
    const path = B.Curve3.CreateCatmullRomSpline([from, V(from.x, from.y + 2.2, from.z), V(from.x + (to.x - from.x) * 0.22, high, from.z + (to.z - from.z) * 0.22),
      V(from.x + (to.x - from.x) * 0.72, high, from.z + (to.z - from.z) * 0.72), to.add(down.scale(1.5)), to], 34, false).getPoints();
    out.push(fit(B.MeshBuilder.CreateTube("arm", { path, radiusFunction: (i) => 0.34 + (i % 2) * 0.07, tessellation: 12, cap: B.Mesh.CAP_ALL }, scene), mat("#b9bec6", { metal: 0.9, rough: 0.3 }), null));
    return path;
  }
  function shower(f = {}) {
    const out = [], flow = f.flow || 0, h = headOf({ ...f, kind: "shower" });
    stand(out, 3.4);
    // the tap on the post: a brass body and a lever that turns further round the more it is open
    const body = cyl(1.5, 2.2, V(0, 2.7, -0.5), brass());
    body.rotation.x = Math.PI / 2;
    out.push(body, cyl(0.9, 0.5, V(0, 2.7, -1.8), brass()));
    out[out.length - 1].rotation.x = Math.PI / 2;
    const lever = box(0.5, 2.6, 0.35, V(0, 0.95, 0), mat("#1c6fd1", { rough: 0.35 }));
    const turn = group(V(0, 2.7, -2.15), null);
    turn.rotation.z = -flow * 0.52;
    lever.parent = turn;
    out.push(turn, lever);
    const hub = cyl(1.0, 0.45, V(0, 2.7, -2.15), brass());
    hub.rotation.x = Math.PI / 2;
    out.push(hub);
    // its hose, away to the water tap off the table
    out.push(tube([V(0, 1.2, 0.5), V(0, 0.75, 2.6), V(0.2, 0.32, 3.8), V(0.1, 0.32, 5.6)], 0.3, mat("#2f7ec2", { rough: 0.5 })));
    const end = cyl(0.95, 0.9, V(0.1, 0.48, 6.0), brass());
    end.rotation.x = Math.PI / 2;
    out.push(end);
    // the head: a chrome bell, its face full of little holes
    const at = V(h.x, headY({ ...f, kind: "shower" }), h.z), head = { act: "head" };
    arm(V(0, 4.2, 0), at.add(V(0, 1.7, 0)), V(0, 1, 0), out);
    const bell = group(at, null);
    out.push(bell);
    lathe([[0, 1.8], [0.5, 1.8], [0.55, 1.3], [0.9, 1.0], [2.15, 0.55], [2.35, 0.3], [2.35, 0.05], [2.2, 0]], chrome(), head, bell);
    cyl(4.4, 0.08, V(0, 0.02, 0), mat("#4a4f57", { rough: 0.5 }), head, bell);
    for (const [n, r] of [[1, 0], [6, 0.7], [12, 1.35], [18, 1.95]]) for (let k = 0; k < n; k++) cyl(0.16, 0.12, V(Math.cos((k / n) * 6.283) * r, -0.05, Math.sin((k / n) * 6.283) * r), mat("#c9ced6", { rough: 0.6 }), head, bell, 6);
    return out;
  }
  function dryer(f = {}) {
    const out = [], h = headOf({ ...f, kind: "dryer" }), on = f.live ? f.air || 0 : 0, u = toUnit(V(AIR.u.x, AIR.u.y, AIR.u.z));
    stand(out, 2.4);
    const tip = V(h.x, headY({ ...f, kind: "dryer" }), h.z).add(u.scale(AIR.off)), gun = group(tip, null), head = { act: "head" };
    aim(gun, u);
    out.push(gun);
    const shell = mat("#0b7285", { rough: 0.3 }), dark = black();
    const ring = (d0, d1, y0, y1, m, meta = head) => {
      const c = B.MeshBuilder.CreateCylinder("barrel", { diameterBottom: d0, diameterTop: d1, height: y1 - y0, tessellation: 32 }, scene);
      c.position = V(0, (y0 + y1) / 2, 0);
      return fit(c, m, meta, gun);
    };
    ring(1.9, 2.3, 0, 1.5, dark); // the nozzle
    ring(1.5, 1.5, -0.03, 0.02, on === 2 ? mat("#ff6a1f", { glow: 1.3 }) : mat("#3a2420", { rough: 0.8 }), on === 2 ? { ...head, lit: true } : head); // the hot wires inside
    ring(2.6, 3.1, 1.5, 2.4, shell);
    ring(3.1, 3.1, 2.4, 5.4, shell);
    ring(3.2, 3.2, 3.7, 3.9, chrome());
    ring(3.1, 2.3, 5.4, 6.2, dark); // where it draws the air in
    for (let k = 0; k < 4; k++) ring(2.2 - k * 0.5, 2.2 - k * 0.5, 6.2, 6.24 + k * 0.015, k % 2 ? dark : mat("#8d939b", { metal: 0.8, rough: 0.4 }));
    // the handle, square to the barrel, with its switch: off, cool, hot
    const grip = group(V(0, 4.2, 0), gun);
    grip.rotation.y = Math.PI / 2;
    const bar = box(1.3, 1.5, 4.2, V(0, 0, 3.2), shell, head, grip);
    void bar;
    box(1.34, 1.1, 1.2, V(0, 0, 4.9), dark, head, grip);
    box(0.7, 0.2, 1.5, V(0, 0.8, 2.9), dark, head, grip);
    box(0.5, 0.25, 0.5, V(0, 0.95, 2.45 + (f.air || 0) * 0.42), mat(["#e8e4da", "#4dabf7", "#ff5c33"][f.air || 0], { rough: 0.35, glow: on ? 0.6 : 0 }), on ? { ...head, lit: true } : head, grip);
    gun.computeWorldMatrix(true);
    grip.computeWorldMatrix(true);
    const end = B.Vector3.TransformCoordinates(V(0, 0, 5.5), grip.getWorldMatrix()), away = toUnit(end.subtract(B.Vector3.TransformCoordinates(V(0, 0, 0), grip.getWorldMatrix())));
    const path = arm(V(0, 3.2, 0), end, away, out);
    // its flex, clipped along the arm and into the foot
    const flex = path.filter((_, i) => i % 5 === 0).map((v, i, l) => v.add(V(Math.cos(i * 0.9), 0, Math.sin(i * 0.9)).scale(i === l.length - 1 ? 0.1 : 0.5)));
    out.push(tube(B.Curve3.CreateCatmullRomSpline([V(0.95, 0.55, 0), V(0.78, 1.5, 0), ...flex], 4, false).getPoints(), 0.15, cordSkin(false)));
    return out;
  }
  /* a standing fan: a round foot, a pole, and a caged head that turns to face where it blows */
  function fan(f = {}) {
    const out = [], h = headOf({ ...f, kind: "fan" }), on = f.live ? f.air || 0 : 0, head = { act: "head" }, white = mat("#f1f3f5", { rough: 0.35 }), dark = black();
    out.push(lathe([[0, 0], [3.3, 0], [3.3, 0.4], [2.9, 0.75], [0.9, 0.95], [0, 0.95]], white, null));
    out.push(cyl(0.9, FAN.y - 2.4, V(0, 0.9 + (FAN.y - 2.4) / 2, 0), chrome()), cyl(1.3, 1.2, V(0, 5.2, 0), white));
    out.push(cyl(0.62, 2, V(0, FAN.y - 1, 0), white));
    const aimAt = V(h.x, headY({ ...f, kind: "fan" }) - FAN.y, h.z), flat = Math.hypot(aimAt.x, aimAt.z) || 1;
    const turn = group(V(0, FAN.y, 0), null);
    turn.rotation.y = Math.atan2(aimAt.x, aimAt.z);
    turn.rotation.x = Math.max(-0.5, Math.min(0.5, -Math.atan2(aimAt.y, flat)));
    out.push(turn);
    // blowing along its own +z: the motor behind, the blades, and the cage round them
    const can = cyl(2, 2.4, V(0, 0, -1.6), white, head, turn); can.rotation.x = Math.PI / 2;
    const cap = cyl(1.2, 0.5, V(0, 0, -3), dark, head, turn); cap.rotation.x = Math.PI / 2;
    const blades = group(V(0, 0, 0.1), turn);
    blades.metadata = { fan: on };
    const hub = cyl(1.2, 0.8, V(0, 0, 0), mat("#1c7ed6", { rough: 0.35 }), head, blades); hub.rotation.x = Math.PI / 2;
    for (let k = 0; k < 4; k++) {
      const arm2 = group(V(0, 0, 0), blades); arm2.rotation.z = (k / 4) * Math.PI * 2;
      const blade = B.MeshBuilder.CreateSphere("blade", { diameterX: 1.7, diameterY: 2.5, diameterZ: 0.12, segments: 12 }, scene);
      blade.position = V(0.25, 1.6, 0); blade.rotation.y = 0.5;
      fit(blade, mat("#4dabf7", { rough: 0.25, alpha: 0.78 }), head, arm2);
    }
    for (const [d, z] of [[6.4, 0.55], [6.8, 0.05], [6.4, -0.5], [4.4, 0.85], [2.2, 1], [4.4, -0.8]]) {
      const r = fit(B.MeshBuilder.CreateTorus("cage", { diameter: d, thickness: d > 6.5 ? 0.2 : 0.09, tessellation: 40 }, scene), chrome(), head, turn);
      r.position = V(0, 0, z); r.rotation.x = Math.PI / 2;
    }
    for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, at = (r, z) => V(Math.cos(a) * r, Math.sin(a) * r, z); tube([at(0.5, 1.02), at(2.2, 0.85), at(3.2, 0.55), at(3.4, 0.05), at(3.2, -0.5), at(1, -0.9)], 0.035, chrome(), head, turn); }
    const plate = cyl(1.3, 0.12, V(0, 0, 1.06), white, head, turn); plate.rotation.x = Math.PI / 2;
    // its speeds, on the pole: the one it is at is lit
    for (let k = 0; k < 3; k++) { const b = cyl(0.42, 0.16, V((k - 1) * 0.42, 5.2, -0.72), mat(on === k + 1 ? "#39ff6a" : "#495057", on === k + 1 ? { glow: 1 } : { rough: 0.4 }), on === k + 1 ? { lit: true } : null); b.rotation.x = Math.PI / 2; out.push(b); }
    const pad = fit(B.MeshBuilder.CreateCylinder("patch", { diameter: 6.8, height: 1.6, tessellation: 24 }, scene), mat("#ffffff", { alpha: 0.01 }), head, turn); pad.rotation.x = Math.PI / 2; pad.visibility = 0.01;
    return out;
  }
  /* ── leads: a part stood away from the board, on two wires with a clip at one end and a plug
     at the other ── */
  function leadEnd(id, end, hole, foot, path, parent) {
    const meta = { part: id, end }, colour = end === "a" ? "#d62828" : "#232126", H = PLUG_H, at = hole;
    const shell = slab(0.8, 0.8, H, 0.14, { side: black(), at: V(at.x, at.y + 0.18, at.z), bevel: 0.1 });
    for (const q of [shell.sides, shell.cap]) { q.parent = parent; q.metadata = meta; }
    box(0.22, 0.4, 0.22, V(at.x, at.y + 0.05, at.z), chrome(), meta, parent);
    const neck = B.MeshBuilder.CreateCylinder("neck", { diameterBottom: 0.66, diameterTop: 0.5, height: 0.5, tessellation: 20 }, scene);
    neck.position = V(at.x, at.y + H + 0.4, at.z);
    fit(neck, black(), meta, parent);
    // the clip: two jaws biting the leg, and a soft coloured cover
    const own = { part: id };
    for (const s of [-1, 1]) { const jaw = box(0.14, 0.8, 0.3, V(foot.x + s * 0.12, foot.y + 0.42, foot.z), chrome(), own, parent); jaw.rotation.z = s * 0.12; }
    const cover = cyl(0.62, 1.1, V(foot.x, foot.y + 1.3, foot.z), mat(colour, { rough: 0.5 }), own, parent, 14);
    cover.scaling.z = 0.7;
    tube(path, 0.17, mat(colour, { rough: 0.35 }), own, parent);
  }
  const tool = (kind, f) => ({ airer, fan, socket: socketBlock, wall, station, cordless, feeder, shower, dryer })[kind](f);

  return { flutter, leadEnd, psuScreen, mat, box, table, tool, pen, plug, grommet, slack, lead, leadSpots, solderWire, aim, board, anyBoard, solderBoard, cutMark, solderMark, bridgeMark, battery, controller, part, wirePath, setWet, water, lcd, painted, slab };
}
