/* What everything on the bench looks like: the table, the breadboard, the PP3
   battery, the controller board and the parts. One board unit is one hole
   spacing (2.54 mm on the real thing). */
import { COLS } from "./circuit.js";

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

const WIRES = ["#2f9e44", "#1c6fd1", "#f08c00", "#f2c200", "#7b4fc4"];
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

  /* flat writing that always faces the child (the LED's + and −) */
  const inks = new Map();
  function label(text, at, size, parent, ink) {
    if (!inks.has(text + ink)) {
      const tex = new B.DynamicTexture("label", { width: 128, height: 128 }, scene, true);
      tex.hasAlpha = true;
      tex.drawText(text, null, 100, `700 110px ${FONT}`, ink, "transparent");
      const m = new B.StandardMaterial("labelMat", scene);
      m.diffuseTexture = tex;
      m.emissiveTexture = tex;
      m.useAlphaFromDiffuseTexture = true;
      m.disableLighting = true;
      inks.set(text + ink, m);
    }
    const plane = B.MeshBuilder.CreatePlane("label", { size }, scene);
    plane.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
    plane.position = at;
    plane.isPickable = false;
    return fit(plane, inks.get(text + ink), null, parent);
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
    const face = painted("face", Math.round(BOARD_W * S), Math.round(BOARD_D * S), (g, W, H) => {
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
    });
    const body = slab(BOARD_W, BOARD_D, TOP, 0.45, { side: mat("#ece7d9", { rough: 0.5 }), top: face });
    body.cap.receiveShadows = true;
    return [body.sides, body.cap];
  }

  /* ── the 9 V battery ───────────────────────────────────────── */
  function battery() {
    const { x, z, w, d, h } = BAT;
    const out = [];
    const probe = slab(w, d, h, 0.55, { side: black() });
    const mids = probe.mids;
    probe.sides.dispose();
    probe.cap.dispose();
    const wrap = painted("wrap", 1536, 640, (g, W, H) => {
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
    }, { rough: 0.32, metal: 0.15 });
    const plate = painted("plate", 580, 380, (g, W, H) => {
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
    }, { metal: 0.55, rough: 0.35 });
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
  function controller() {
    const { x, z, w, d, h } = PCB;
    const out = [];
    const S = 100;
    const silk = painted("pcb", Math.round(w * S), Math.round(d * S), (g, W, H) => {
      const px = (wx) => (wx - x + w / 2) * S;
      const py = (wz) => (z + d / 2 - wz) * S;
      g.fillStyle = "#0b6b78";
      g.fillRect(0, 0, W, H);
      let seed = 11;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      g.strokeStyle = "rgba(120, 205, 205, 0.28)";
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
      for (const [id, text] of PINS) {
        g.font = `700 ${text.length > 2 ? 62 : 100}px ${FONT}`;
        g.fillText(text, px(POSTS[id].x + 0.65), py(POSTS[id].z));
      }
      g.textAlign = "center";
      g.font = `700 62px ${FONT}`;
      g.fillText("PREP UNO", px(-23.6), py(-8.1));
      g.font = `600 34px ${FONT}`;
      g.fillText("RESET", px(-25.1), py(-6.6));
    }, { rough: 0.4 });
    const pcb = slab(w, d, h, 0.35, { side: mat("#09525c"), top: silk, at: V(x, 0, z), bevel: 0.04 });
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
    // the microcontroller and its legs
    out.push(box(1.35, 0.55, 4.6, V(-23.3, h + 0.42, -3), black()), cyl(0.4, 0.02, V(-23.3, h + 0.71, -1), mat("#4a4850")));
    for (let i = 0; i < 12; i++) for (const side of [-1, 1]) {
      out.push(box(0.35, 0.1, 0.14, V(-23.3 + side * 0.82, h + 0.22, -1 - i * 0.37), chrome()));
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

  function wire(p, i, A, Z, parent) {
    const ends = [p.a, p.b];
    const colour = ends.some((e) => e === "bat+" || e === "u5v" || /^[tb]p/.test(e)) ? "#d62828"
      : ends.some((e) => e === "bat-" || e === "ugnd" || /^[tb]n/.test(e)) ? "#232126" : WIRES[i % WIRES.length];
    const H = 1.7;
    for (const [end, at] of [["a", A], ["b", Z]]) {
      const meta = { part: p.id, end };
      const shell = slab(0.8, 0.8, H, 0.14, { side: black(), at: V(at.x, at.y + 0.18, at.z), bevel: 0.1 });
      for (const m of [shell.sides, shell.cap]) { m.parent = parent; m.metadata = meta; }
      box(0.22, 0.4, 0.22, V(at.x, at.y + 0.05, at.z), chrome(), meta, parent);
      box(0.42, 0.34, 0.04, V(at.x, at.y + 1.25, at.z - 0.41), chrome(), meta, parent);
      cyl(0.46, 0.3, V(at.x, at.y + H + 0.3, at.z), mat(colour, { rough: 0.3 }), meta, parent);
    }
    const up = (v, y) => V(v.x, v.y + y, v.z);
    const mid = A.add(Z).scale(0.5);
    const lift = Math.max(A.y, Z.y) + H + 1 + Math.min(2.4, Z.subtract(A).length() * 0.1) + (i % 3) * 0.3;
    const path = B.Curve3.CreateCatmullRomSpline(
      [up(A, H + 0.3), up(A, H + 1), V(mid.x, lift, mid.z), up(Z, H + 1), up(Z, H + 0.3)], 16, false).getPoints();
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

  function led(p, state, A, Z, flat, parent) {
    const meta = { part: p.id };
    const mid = A.add(Z).scale(0.5);
    const foot = TOP + 1.45;
    for (const [end, at, s] of [["a", A, -1], ["b", Z, 1]]) {
      const inX = mid.x + flat.x * 0.26 * s, inZ = mid.z + flat.z * 0.26 * s;
      tube([at, V(at.x, TOP + 0.6, at.z), V(inX, TOP + 1.05, inZ), V(inX, foot + 0.35, inZ)], 0.09, chrome(), { ...meta, end }, parent);
    }
    // what shows through the epoxy: the little cup on one lead and the post on the other
    box(0.36, 0.2, 0.22, V(mid.x + flat.x * 0.14, foot + 0.52, mid.z + flat.z * 0.14), chrome(), meta, parent);
    box(0.14, 0.16, 0.14, V(mid.x - flat.x * 0.26, foot + 0.44, mid.z - flat.z * 0.26), chrome(), meta, parent);
    const glow = state.brightness ? +(0.5 + state.brightness * 1.3).toFixed(2) : 0;
    const epoxy = state.burnt ? mat("#4b3a38", { rough: 0.2, alpha: 0.9 })
      : mat(glow ? "#ff1500" : "#d11f1f", { rough: 0.08, glow, alpha: glow ? 0.88 : 0.68 });
    const dome = [];
    for (let k = 0; k <= 8; k++) dome.push([Math.cos(k * Math.PI / 16) * 0.56, 1 + Math.sin(k * Math.PI / 16) * 0.56]);
    const body = group(V(mid.x, foot, mid.z), parent);
    const shell = lathe([[0, 0], [0.68, 0], [0.68, 0.2], [0.56, 0.2], ...dome], epoxy, meta, body);
    shell.metadata = { ...meta, lit: glow > 0 };
    if (state.brightness) cyl(0.3, 0.24, V(0, 0.72, 0), mat("#ffd9c4", { glow: 1.4 }), { ...meta, lit: true }, body);
    label("+", V(A.x - flat.x * 0.6, TOP + 1.1, A.z - flat.z * 0.6), 0.6, parent, "#b71c1c");
    label("−", V(Z.x + flat.x * 0.6, TOP + 1.1, Z.z + flat.z * 0.6), 0.6, parent, "#17161a");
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
    const shell = slab(1.9, 1.35, 0.95, 0.18, { side: mat("#1f5fbf", { rough: 0.3 }), bevel: 0.08 });
    for (const m of [shell.sides, shell.cap]) { m.parent = base; m.metadata = meta; }
    box(1.7, 0.1, 1.15, V(0, 1, 0), chrome(), meta, base);
    cyl(0.95, 0.24, V(0, 1.16, 0), chrome(), meta, base, 6);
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

  /** One part, with its legs at A and Z (the tops of the two holes). */
  function part(p, i, state, A, Z, parent) {
    const along = Z.subtract(A);
    const flat = V(along.x, 0, along.z).normalize();
    const yaw = Math.atan2(-flat.z, flat.x);
    if (p.type === "wire") wire(p, i, A, Z, parent);
    else if (p.type === "resistor") resistor(p, A, Z, flat, yaw, parent);
    else if (p.type === "led") led(p, state, A, Z, flat, parent);
    else if (p.type === "switch") toggle(p, A, Z, flat, yaw, parent);
  }

  return { mat, box, table, board, battery, controller, part };
}
