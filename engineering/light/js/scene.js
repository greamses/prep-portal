/* What the Light Bench looks like in 3D: a black optics board on the table,
   the parts standing on it (a metal ray box, acrylic lenses and blocks, silvered
   mirrors, white screens), and the light as bright streaks across the board,
   the way a ray box's light runs along the paper.

   Everything is worked out in the board's own centimetres by optics.js (x along,
   y away from you); here a centimetre is S scene units and the board's middle is
   the scene's middle. A part is modelled in its own frame: x the way it faces
   (u), z along it (v), y up from the board. */
import * as O from "./optics.js";

export const S = 0.2; // scene units in a centimetre
const BT = 0.32; // the board's top, above the table
/* the light runs this high above the board (cm): through the middle of the blocks,
   lenses and mirrors, out of the middle of the ray box's slits */
export const RAYH = 1.3;
const RAD = Math.PI / 180;

/** A part's box in its own frame (u along x, v along y), in centimetres. */
export function extent(p) {
  switch (p.type) {
    case "raybox": return { x0: -3.2, x1: 2.9, y0: -2.2, y1: 2.2 };
    case "laser": return { x0: -4.2, x1: 3.8, y0: -0.8, y1: 0.8 };
    case "lamp": return p.size === "large" ? { x0: -1.3, x1: 1.3, y0: -2.2, y1: 2.2 } : { x0: -1.3, x1: 1.3, y0: -1.3, y1: 1.3 };
    case "candle": return { x0: -0.7, x1: 0.7, y0: -0.3, y1: p.h + 0.4 };
    case "mirror": return { x0: -1.2, x1: 0.3, y0: -p.len / 2, y1: p.len / 2 };
    case "concave": case "convex": { const h = O.aperture(p) / 2; return { x0: -1.4, x1: 1.4, y0: -h, y1: h }; }
    case "converging": case "diverging": { const h = O.aperture(p) / 2; return { x0: -1, x1: 1, y0: -h, y1: h }; }
    case "block": return { x0: -p.w / 2, x1: p.w / 2, y0: -p.h / 2, y1: p.h / 2 };
    case "semi": return { x0: 0, x1: p.r, y0: -p.r, y1: p.r };
    case "prism": { const h = p.s * Math.sqrt(3) / 2; return { x0: -p.s / 2, x1: p.s / 2, y0: -h / 3, y1: (2 * h) / 3 }; }
    case "screen": return { x0: -1.8, x1: 0, y0: -p.len / 2, y1: p.len / 2 };
    case "card": case "pinhole": return { x0: -0.4, x1: 0.4, y0: -p.len / 2, y1: p.len / 2 };
    case "filter": return { x0: -0.5, x1: 0.5, y0: -2.9, y1: 2.9 };
    case "slits": return { x0: -0.4, x1: 0.4, y0: -3, y1: 3 };
    default: return { x0: -1, x1: 1, y0: -1, y1: 1 };
  }
}
/* the turning handle sits off the part's top end */
export function handleAt(p) {
  const e = extent(p);
  return O.at(p, e.y1 + 3, (e.x0 + e.x1) / 2);
}

export function createScene(stage) {
  const { B, scene, V, models } = stage;
  const toV = (pt, up = 0) => V((pt.x - O.BOARD.w / 2) * S, BT + up, (pt.y - O.BOARD.h / 2) * S);
  const glow = new B.GlowLayer("glow", scene, { mainTextureSamples: 2, blurKernelSize: 24 });
  glow.intensity = 0.5;
  const outline = new B.HighlightLayer("picked", scene);
  outline.innerGlow = false;

  /* ── materials ── */
  const mat = models.mat;
  const own = new Map();
  /* clear glass: almost no colour of its own, but the room shines off it, and
     more so the more slantwise it is seen, as real glass does */
  function glass(key, hex, alpha, ior = 1.5) {
    if (own.has(key)) return own.get(key);
    const m = new B.PBRMaterial(key, scene);
    m.albedoColor = B.Color3.FromHexString(hex);
    m.metallic = 0;
    m.roughness = 0.03;
    m.alpha = alpha;
    m.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHABLEND;
    m.useRadianceOverAlpha = true;
    m.useSpecularOverAlpha = true;
    m.indexOfRefraction = ior;
    m.environmentIntensity = 1.6;
    m.backFaceCulling = false;
    m.twoSidedLighting = true;
    m.separateCullingPass = true;
    own.set(key, m);
    return m;
  }
  /* each kind: its tint, how see-through, its index, and the colour its polished edges show */
  const GLASS = {
    water: ["#8cc8ff", 0.26, 1.33, [0.55, 0.78, 1]], perspex: ["#eaf4ff", 0.24, 1.49, [0.85, 0.92, 1]],
    glass: ["#bfe8d8", 0.28, 1.52, [0.5, 0.92, 0.74]], diamond: ["#ffffff", 0.34, 2.42, [1, 1, 1]],
  };
  const glassOf = (name) => glass(`glass-${name}`, ...(GLASS[name] || GLASS.glass).slice(0, 3));
  /* the edges of a polished block catch the light: drawn as fine bright lines */
  function edged(mesh, name) {
    const [r, g, b] = (GLASS[name] || GLASS.perspex)[3];
    mesh.enableEdgesRendering(0.97, true);
    mesh.edgesWidth = 3.2;
    mesh.edgesColor = new B.Color4(r, g, b, 0.85);
    return mesh;
  }
  const lit = (hex, k = 1) => mat(hex, { glow: k, rough: 0.4 });

  /* ── the board ── */
  function board() {
    const W = O.BOARD.w, H = O.BOARD.h, px = 8;
    const tex = new B.DynamicTexture("optics-board", { width: W * px, height: H * px }, scene, true);
    const g = tex.getContext();
    g.fillStyle = "#15181d";
    g.fillRect(0, 0, W * px, H * px);
    for (let x = 0; x <= W; x += 1) {
      g.fillStyle = x % 10 ? "rgba(255,255,255,0.035)" : "rgba(255,255,255,0.09)";
      g.fillRect(x * px, 0, 1, H * px);
    }
    for (let y = 0; y <= H; y += 1) {
      g.fillStyle = y % 10 ? "rgba(255,255,255,0.035)" : "rgba(255,255,255,0.09)";
      g.fillRect(0, y * px, W * px, 1);
    }
    g.fillStyle = "rgba(255,255,255,0.32)";
    g.font = "600 22px 'JetBrains Mono', monospace";
    g.textAlign = "center";
    for (let x = 10; x < W; x += 10) g.fillText(String(x), x * px, H * px - 10);
    tex.update();
    tex.anisotropicFilteringLevel = 8;
    const face = new B.PBRMetallicRoughnessMaterial("board-face", scene);
    face.baseTexture = tex;
    face.metallic = 0;
    face.roughness = 0.85;
    const top = B.MeshBuilder.CreateGround("board-top", { width: W * S, height: H * S }, scene);
    top.position.y = BT + 0.002;
    top.material = face;
    top.receiveShadows = true;
    top.isPickable = false;
    const body = B.MeshBuilder.CreateBox("board", { width: W * S + 0.4, height: BT, depth: H * S + 0.4 }, scene);
    body.position.y = BT / 2;
    body.material = mat("#2a2e35", { rough: 0.7 });
    body.isPickable = false;
    body.receiveShadows = true;
  }
  board();

  /* ── building blocks, in a part's own centimetres ── */
  const put = (mesh, at, material, meta, parent) => {
    mesh.position = at;
    mesh.material = material;
    mesh.metadata = meta;
    mesh.parent = parent;
    return mesh;
  };
  const box = (x0, x1, y0, y1, z0, z1, material, meta, parent) => put(
    B.MeshBuilder.CreateBox("b", { width: x1 - x0, height: y1 - y0, depth: z1 - z0 }, scene),
    V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), material, meta, parent);
  const cyl = (d, h, at, material, meta, parent, tess = 32) => put(
    B.MeshBuilder.CreateCylinder("c", { diameter: d, height: h, tessellation: tess }, scene), at, material, meta, parent);
  /* a flat outline in (x, z), stood up from y0 to y1: a fan from its middle, so it may be any star shape */
  function extrude(outline, y0, y1, material, meta, parent) {
    const pos = [], idx = [];
    const cx = outline.reduce((n, p) => n + p[0], 0) / outline.length, cz = outline.reduce((n, p) => n + p[1], 0) / outline.length;
    const n = outline.length;
    for (const y of [y0, y1]) {
      const c = pos.length / 3;
      pos.push(cx, y, cz);
      for (const [x, z] of outline) pos.push(x, y, z);
      for (let i = 0; i < n; i++) idx.push(c, c + 1 + i, c + 1 + ((i + 1) % n));
    }
    // the sides: outward normals, shared across a gentle bend (a lens's curve) and not across a corner
    let area = 0;
    for (let i = 0; i < n; i++) { const [x1, z1] = outline[i], [x2, z2] = outline[(i + 1) % n]; area += x1 * z2 - x2 * z1; }
    const side = outline.map(([x1, z1], i) => {
      const [x2, z2] = outline[(i + 1) % n], l = Math.hypot(x2 - x1, z2 - z1) || 1;
      return area > 0 ? [(z2 - z1) / l, -(x2 - x1) / l] : [-(z2 - z1) / l, (x2 - x1) / l];
    });
    const at = (i, e) => { // the normal at corner i, for the side e it belongs to
      const a = side[(i - 1 + n) % n], b = side[i % n];
      if (a[0] * b[0] + a[1] * b[1] < 0.9) return side[e];
      const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
    };
    const normals = [];
    for (let k = 0; k < 2 * (n + 1); k++) normals.push(0, k < n + 1 ? -1 : 1, 0);
    for (let i = 0; i < n; i++) {
      const [x1, z1] = outline[i], [x2, z2] = outline[(i + 1) % n], c = pos.length / 3;
      pos.push(x1, y0, z1, x2, y0, z2, x2, y1, z2, x1, y1, z1);
      idx.push(c, c + 1, c + 2, c, c + 2, c + 3);
      const na = at(i, i), nb = at(i + 1, i);
      normals.push(na[0], 0, na[1], nb[0], 0, nb[1], nb[0], 0, nb[1], na[0], 0, na[1]);
    }
    const mesh = new B.Mesh("shape", scene);
    Object.assign(new B.VertexData(), { positions: pos, indices: idx, normals }).applyToMesh(mesh);
    return put(mesh, V(0, 0, 0), material, meta, parent);
  }
  /* a band along a curve (x, z) points, `thick` back from it */
  function band(curve, thick, y0, y1, material, meta, parent) {
    const pos = [], idx = [];
    const quad = (a, b, c, d) => { const k = pos.length / 3; pos.push(...a, ...b, ...c, ...d); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    for (let i = 0; i + 1 < curve.length; i++) {
      const [ax, az] = curve[i], [bx, bz] = curve[i + 1];
      quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]); // the face
      quad([ax - thick, y0, az], [bx - thick, y0, bz], [bx - thick, y1, bz], [ax - thick, y1, az]); // the back
      quad([ax, y1, az], [bx, y1, bz], [bx - thick, y1, bz], [ax - thick, y1, az]); // the top edge
    }
    const normals = [];
    B.VertexData.ComputeNormals(pos, idx, normals);
    const mesh = new B.Mesh("band", scene);
    Object.assign(new B.VertexData(), { positions: pos, indices: idx, normals }).applyToMesh(mesh);
    return put(mesh, V(0, 0, 0), material, meta, parent);
  }

  const chrome = () => mat("#eef3f8", { metal: 1, rough: 0.05 });
  const steel = () => mat("#9aa1ab", { metal: 0.85, rough: 0.35 });
  const dark = () => mat("#2b2f36", { metal: 0.6, rough: 0.45 });
  const black = () => mat("#101216", { rough: 0.6 });

  /** Model one part, in its own centimetres, under `parent`. */
  function model(p, parent, meta) {
    switch (p.type) {
      case "raybox": {
        box(-3.2, 2.5, 0, 3.2, -2.2, 2.2, dark(), meta, parent);
        box(2.5, 2.85, 0, 3.2, -2.2, 2.2, black(), meta, parent);
        for (let k = 0; k < 4; k++) box(-2.6 + k * 1.1, -2.1 + k * 1.1, 3.2, 3.26, -1.6, 1.6, black(), meta, parent); // its vents
        const tint = O.COLOURS[p.colour] ? O.rgbOf(O.COLOURS[p.colour]) : [1, 0.95, 0.82];
        const shine = mat(B.Color3.FromArray(tint).toHexString(), { glow: 1.2, rough: 0.3 });
        for (let k = 0; k < p.rays; k++) box(2.85, 2.95, RAYH - 0.6, RAYH + 0.6, (k - (p.rays - 1) / 2) * 1.3 - 0.12, (k - (p.rays - 1) / 2) * 1.3 + 0.12, shine, meta, parent);
        const lead = B.MeshBuilder.CreateTube("lead", { path: [V(-3.2, 1, 0), V(-4.6, 0.9, 0.3), V(-6, 0.25, 1.4), V(-8, 0.2, 1.8)], radius: 0.22, tessellation: 10 }, scene);
        put(lead, V(0, 0, 0), black(), meta, parent);
        break;
      }
      case "laser": {
        box(-2.6, 1.6, 0, 0.55, -0.9, 0.9, black(), meta, parent);
        cyl(1.6, 8, V(-0.2, RAYH, 0), dark(), meta, parent).rotation.z = Math.PI / 2;
        cyl(1.7, 0.6, V(3.5, RAYH, 0), steel(), meta, parent).rotation.z = Math.PI / 2;
        const c = O.rgbOf(p.nm);
        cyl(0.5, 0.06, V(3.83, RAYH, 0), mat(B.Color3.FromArray(c).toHexString(), { glow: 1.5 }), meta, parent).rotation.z = Math.PI / 2;
        box(-1.2, -0.2, 2.05, 2.25, -0.25, 0.25, mat("#c62828", { rough: 0.35 }), meta, parent);
        break;
      }
      case "lamp": {
        const big = p.size === "large";
        cyl(2.6, 0.4, V(0, 0.2, 0), dark(), meta, parent);
        cyl(0.35, 2.2, V(0, 1.4, 0), steel(), meta, parent);
        const bulb = B.MeshBuilder.CreateSphere("bulb", { diameter: 1.6, segments: 20 }, scene);
        put(bulb, V(0, 3.1, 0), lit("#fff1c8", 1.3), meta, parent);
        if (big) bulb.scaling.z = 2.4;
        break;
      }
      case "candle": {
        // the object: a lit arrow on a dark slide, lying on the board along v
        box(-0.7, 0.7, 0, 0.15, -0.3, p.h + 0.4, black(), meta, parent);
        const amber = lit("#ffb43c", 1.4);
        box(-0.15, 0.15, 0.15, 0.24, 0, Math.max(0.1, p.h - 0.85), amber, meta, parent);
        extrude([[-0.6, p.h - 0.9], [0, p.h], [0.6, p.h - 0.9]], 0.15, 0.24, amber, meta, parent);
        break;
      }
      case "mirror": {
        // the glass, edge on, with its silvering behind and a grey painted back
        box(-0.22, 0, 0, 3.5, -p.len / 2, p.len / 2, glass("mirror-glass", "#cfe8de", 0.35), meta, parent);
        box(-0.34, -0.22, 0, 3.5, -p.len / 2, p.len / 2, mat("#5b626c", { rough: 0.6 }), meta, parent);
        // what it shows: the bench itself, turned about the mirror's face
        const rt = new B.MirrorTexture("mirror", 512, scene, true);
        rt.renderListPredicate = (m) => m.isEnabled() && m.isVisible && !m.isDescendantOf(parent);
        rt.level = 0.95;
        const face = new B.StandardMaterial("mirror-face", scene);
        face.diffuseColor = new B.Color3(0.04, 0.05, 0.05);
        face.specularColor = new B.Color3(0.7, 0.7, 0.7);
        face.specularPower = 256;
        face.reflectionTexture = rt;
        const plane = B.MeshBuilder.CreatePlane("mirror", { width: p.len, height: 3.4 }, scene);
        put(plane, V(0.004, 1.75, 0), face, meta, parent).rotation.y = -Math.PI / 2;
        // two black plastic feet clip it upright
        for (const z of [-p.len * 0.35, p.len * 0.35]) box(-1.3, 0.6, 0, 0.7, z - 0.45, z + 0.45, black(), meta, parent);
        parent.metadata = { mirror: rt, face };
        break;
      }
      case "concave": case "convex": {
        const R = O.radiusOf(p), half = O.aperture(p) / 2, cave = p.type === "concave";
        const curve = [];
        for (let k = 0; k <= 40; k++) { const s = -half + (2 * half * k) / 40; curve.push([(cave ? 1 : -1) * (R - Math.sqrt(R * R - s * s)), s]); }
        band(curve, 0.45, 0, 3.5, chrome(), meta, parent);
        box(-1.4 + (cave ? 0 : -0.4), -0.4, 0, 0.6, -0.5, 0.5, dark(), meta, parent);
        break;
      }
      case "converging": case "diverging": {
        const half = O.aperture(p) / 2, conv = p.type === "converging";
        const mid = conv ? 0.9 : 0.25, edge = conv ? 0.15 : 0.9;
        const outline = [];
        for (let k = 0; k <= 24; k++) { const s = -half + (2 * half * k) / 24; outline.push([edge + (mid - edge) * (1 - (s / half) ** 2), s]); }
        for (let k = 24; k >= 0; k--) { const s = -half + (2 * half * k) / 24; outline.push([-(edge + (mid - edge) * (1 - (s / half) ** 2)), s]); }
        edged(extrude(outline, 0, 2.6, glassOf("perspex"), meta, parent), "perspex");
        break;
      }
      case "block":
        edged(extrude([[-p.w / 2, -p.h / 2], [p.w / 2, -p.h / 2], [p.w / 2, p.h / 2], [-p.w / 2, p.h / 2]], 0, 2, glassOf(p.mat), meta, parent), p.mat);
        break;
      case "semi": {
        const outline = [];
        for (let k = 0; k <= 32; k++) { const a = -Math.PI / 2 + (Math.PI * k) / 32; outline.push([Math.cos(a) * p.r, Math.sin(a) * p.r]); }
        edged(extrude(outline, 0, 2, glassOf(p.mat), meta, parent), p.mat);
        break;
      }
      case "prism": {
        const h = p.s * Math.sqrt(3) / 2;
        edged(extrude([[0, (2 * h) / 3], [p.s / 2, -h / 3], [-p.s / 2, -h / 3]], 0, 2.4, glassOf(p.mat), meta, parent), p.mat);
        break;
      }
      case "screen": {
        box(-0.25, 0, 0, 9, -p.len / 2, p.len / 2, mat("#f4f1e8", { rough: 0.85 }), meta, parent);
        box(-1.8, -0.25, 0, 0.6, -1.6, 1.6, dark(), meta, parent);
        break;
      }
      case "card":
        box(-0.3, 0.3, 0, 6, -p.len / 2, p.len / 2, black(), meta, parent);
        break;
      case "pinhole": {
        const g = p.hole / 2, brown = mat("#6b4f3a", { rough: 0.8 });
        box(-0.3, 0.3, 0, 7, -p.len / 2, -g, brown, meta, parent);
        box(-0.3, 0.3, 0, 7, g, p.len / 2, brown, meta, parent);
        box(-0.3, 0.3, 0, 0.6, -g, g, brown, meta, parent);
        box(-0.3, 0.3, 1.6, 7, -g, g, brown, meta, parent);
        break;
      }
      case "filter": {
        const c = { red: "#ff3c3c", green: "#3cdc5a", blue: "#4678ff" }[p.colour];
        put(B.MeshBuilder.CreateBox("pane", { width: 0.2, height: 4, depth: 5 }, scene), V(0, 2.4, 0), mat(c, { alpha: 0.55, glow: 0.35, rough: 0.1 }), meta, parent);
        box(-0.35, 0.35, 0, 0.4, -2.9, 2.9, dark(), meta, parent);
        box(-0.35, 0.35, 4.4, 4.7, -2.9, 2.9, dark(), meta, parent);
        for (const z of [-2.75, 2.75]) box(-0.35, 0.35, 0.4, 4.4, z - 0.15, z + 0.15, dark(), meta, parent);
        break;
      }
      case "slits": {
        box(-0.15, 0.15, 0, 4.5, -3, 3, steel(), meta, parent);
        const n = p.kind === "single" ? 1 : p.kind === "double" ? 2 : 9;
        for (let k = 0; k < n; k++) box(-0.17, 0.17, 0.4, 4.1, (k - (n - 1) / 2) * 0.2 - 0.03, (k - (n - 1) / 2) * 0.2 + 0.03, black(), meta, parent);
        box(-0.9, 0.9, 0, 0.5, -1.2, 1.2, dark(), meta, parent);
        break;
      }
      default: break;
    }
  }

  /* ── the parts on the board: made again only when what they look like changes ── */
  const nodes = new Map(); // id → { node, look }
  const lookOf = (p) => JSON.stringify(Object.entries(p).filter(([k]) => !["x", "y", "a", "id"].includes(k)));
  function place(node, p) {
    node.position = toV(p);
    node.rotation.y = -p.a * RAD;
    const rt = node.metadata?.mirror;
    if (rt) rt.mirrorPlane = B.Plane.FromPositionAndNormal(toV(p), V(-Math.cos(p.a * RAD), 0, -Math.sin(p.a * RAD)));
  }
  const drop = (node) => {
    node.metadata?.mirror?.dispose();
    node.metadata?.face?.dispose();
    node.dispose(false, false);
  };
  function sync(parts, sel) {
    const seen = new Set();
    outline.removeAllMeshes();
    for (const p of parts) {
      seen.add(p.id);
      let have = nodes.get(p.id);
      const look = lookOf(p);
      if (have && have.look !== look) { drop(have.node); have = null; }
      if (!have) {
        const node = new B.TransformNode(`part-${p.id}`, scene);
        node.scaling = V(S, S, S);
        model(p, node, { part: p.id });
        stage.cast(node);
        have = { node, look };
        nodes.set(p.id, have);
      }
      place(have.node, p);
      if (p === sel) for (const m of have.node.getChildMeshes()) outline.addMesh(m, new B.Color3(1, 0.85, 0.3));
    }
    for (const [id, have] of nodes) if (!seen.has(id)) { drop(have.node); nodes.delete(id); }
  }

  /* ── flat marks on the board: rays, dashes, arcs, dots, arrows ── */
  function sheet() {
    const pos = [], col = [], idx = [];
    const vert = (x, y, z, c) => { pos.push(x, y, z); col.push(...c); return pos.length / 3 - 1; };
    const lift = (pt, up) => [(pt.x - O.BOARD.w / 2) * S, BT + up, (pt.y - O.BOARD.h / 2) * S];
    const api = {
      /* a strip `w` centimetres wide along board points, `up` above the board */
      strip(pts, w, c, up = 0.012) {
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
          if (l < 1e-6) continue;
          const nx = -dy / l * w / 2, ny = dx / l * w / 2;
          const p0 = lift({ x: a.x + nx, y: a.y + ny }, up), p1 = lift({ x: a.x - nx, y: a.y - ny }, up);
          const p2 = lift({ x: b.x - nx, y: b.y - ny }, up), p3 = lift({ x: b.x + nx, y: b.y + ny }, up);
          const k = vert(...p0, c);
          vert(...p1, c); vert(...p2, c); vert(...p3, c);
          idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
      },
      dash(a, b, w, c, on = 1, off = 0.8) {
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
        for (let t = 0; t < l; t += on + off) {
          const t2 = Math.min(l, t + on);
          api.strip([{ x: a.x + dx * t / l, y: a.y + dy * t / l }, { x: a.x + dx * t2 / l, y: a.y + dy * t2 / l }], w, c);
        }
      },
      disc(c0, r, c, up = 0.014) {
        const k = vert(...lift(c0, up), c);
        for (let i = 0; i <= 20; i++) { const t = (i / 20) * 2 * Math.PI; vert(...lift({ x: c0.x + Math.cos(t) * r, y: c0.y + Math.sin(t) * r }, up), c); }
        for (let i = 0; i < 20; i++) idx.push(k, k + 1 + i, k + 2 + i);
      },
      /* a bright thread of light `up` above the board, seen from above and from the side */
      thread(pts, w, c, up) {
        api.strip(pts, w, c, up);
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = lift(pts[i], up - w * S / 2), b = lift(pts[i + 1], up - w * S / 2);
          const k = vert(...a, c);
          vert(...b, c); vert(b[0], b[1] + w * S, b[2], c); vert(a[0], a[1] + w * S, a[2], c);
          idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
      },
      /* the thin sheet of light a slit lets out, from the board up to the thread: faint, and fading upward */
      wall(pts, up, low, high) {
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = lift(pts[i], 0.006), b = lift(pts[i + 1], 0.006);
          const k = vert(...a, low);
          vert(...b, low); vert(b[0], b[1] + up, b[2], high); vert(a[0], a[1] + up, a[2], high);
          idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
      },
      tri(a, b, d, c, up = 0.014) {
        const k = vert(...lift(a, up), c);
        vert(...lift(b, up), c); vert(...lift(d, up), c);
        idx.push(k, k + 1, k + 2);
      },
      mesh(name, add = true) {
        if (!idx.length) return null;
        const m = new B.Mesh(name, scene);
        Object.assign(new B.VertexData(), { positions: pos, colors: col, indices: idx }).applyToMesh(m);
        m.hasVertexAlpha = true;
        m.isPickable = false;
        m.material = add ? addMat : blendMat;
        return m;
      },
    };
    return api;
  }
  const flatMat = (name, mode) => {
    const m = new B.StandardMaterial(name, scene);
    m.disableLighting = true;
    m.emissiveColor = new B.Color3(1, 1, 1);
    m.diffuseColor = new B.Color3(0, 0, 0);
    m.specularColor = new B.Color3(0, 0, 0);
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    m.alphaMode = mode;
    return m;
  };
  const addMat = flatMat("light-add", B.Engine.ALPHA_ADD);
  const blendMat = flatMat("marks", B.Engine.ALPHA_COMBINE);

  /* keep a streak on the board: cut a path where it leaves the board */
  function clip(a, b) {
    let t0 = 0, t1 = 1;
    const dx = b.x - a.x, dy = b.y - a.y;
    for (const [p, q] of [[-dx, a.x], [dx, O.BOARD.w - a.x], [-dy, a.y], [dy, O.BOARD.h - a.y]]) {
      if (Math.abs(p) < 1e-12) { if (q < 0) return null; continue; }
      const r = q / p;
      if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    }
    return t0 < t1 ? [{ x: a.x + dx * t0, y: a.y + dy * t0 }, { x: a.x + dx * t1, y: a.y + dy * t1 }] : null;
  }
  const WARM = [1, 0.78, 0.38];

  let rays = [];
  function light(sim, parts, images) {
    rays.forEach((m) => m.dispose());
    rays = [];
    const core = sheet(), haze = sheet(), air = sheet();
    const lamps = new Set(parts.filter((p) => p.type === "lamp").map((p) => p.id));
    const objects = new Set(parts.filter((p) => p.type === "candle").map((p) => p.id));
    for (const path of sim.paths) {
      if (path.pts.length < 2) continue;
      const I = Math.min(1, path.I);
      const segs = [];
      for (let i = 0; i + 1 < path.pts.length; i++) { const s = clip(path.pts[i], path.pts[i + 1]); if (s) segs.push(s); }
      if (lamps.has(path.src)) {
        for (const s of segs) core.strip(s, 0.3, [1, 0.93, 0.75, 0.035 * I]);
        continue;
      }
      const c = objects.has(path.src) ? WARM : O.rayColour(path.nm, path.white);
      const k = path.white ? 0.85 : 1;
      const flat = objects.has(path.src); // the lit arrow's light is traced on the board only
      for (const s of segs) {
        core.strip(s, 0.22, [c[0], c[1], c[2], (flat ? 0.75 : 0.5) * I * k]);
        haze.strip(s, 1.1, [c[0], c[1], c[2], 0.06 * I * k], 0.008);
        if (flat) continue;
        air.thread(s, 0.16, [c[0], c[1], c[2], 0.95 * I * k], RAYH * S);
        air.wall(s, RAYH * S, [c[0], c[1], c[2], 0.16 * I * k], [c[0], c[1], c[2], 0.03 * I * k]);
      }
    }
    // a virtual image: the light only seems to come from it, so dashes run back to it
    for (const c of parts.filter((p) => p.type === "candle")) {
      const main = images.get(c.id)?.[0];
      if (!main || main.infinite || main.real) continue;
      for (const path of sim.paths.filter((p) => p.src === c.id && p.pts.length > 2)) {
        const s = clip(path.pts[path.pts.length - 2], main.tip);
        if (s) haze.dash(s[0], s[1], 0.25, [WARM[0], WARM[1], WARM[2], 0.5]);
      }
    }
    rays = [core.mesh("rays"), haze.mesh("ray-haze"), air.mesh("ray-air")].filter(Boolean);
    rays.forEach((m) => glow.addExcludedMesh(m));
  }

  /* ── written labels that face you ── */
  const tagMats = new Map();
  function tagMat(text, colour) {
    const key = `${text}|${colour}`;
    if (!tagMats.has(key)) {
      const w = Math.max(96, 26 * text.length + 28), tex = new B.DynamicTexture("tag", { width: w, height: 64 }, scene, true);
      const g = tex.getContext();
      g.fillStyle = "rgba(14, 18, 24, 0.86)";
      g.fillRect(0, 0, w, 64);
      g.font = "700 40px 'JetBrains Mono', monospace";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = colour;
      g.fillText(text, w / 2, 34);
      tex.update();
      const m = new B.StandardMaterial("tagMat", scene);
      m.emissiveTexture = tex;
      m.disableLighting = true;
      tagMats.set(key, { m, ratio: w / 64 });
    }
    return tagMats.get(key);
  }
  function tag(text, pt, colour, list, size = 0.5) {
    const { m, ratio } = tagMat(text, colour);
    size *= 1.05; // the camera sits close in on the parts now
    const plane = B.MeshBuilder.CreatePlane("tag", { width: size * ratio, height: size }, scene);
    plane.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
    plane.position = toV(pt, 0.9);
    plane.isPickable = false;
    plane.renderingGroupId = 1;
    plane.material = m;
    list.push(plane);
  }

  /* the axes and foci of lenses and curved mirrors, the angles, the images */
  let marked = [];
  function marks(parts, sel, events, images) {
    marked.forEach((m) => m.dispose());
    marked = [];
    const s = sheet();
    for (const p of parts) {
      if (!["concave", "convex", "converging", "diverging"].includes(p.type)) continue;
      const { u } = O.axes(p), lens = p.type === "converging" || p.type === "diverging";
      const reach = Math.max(4 * p.f, 30), a = sel === p ? 0.45 : 0.22;
      const seg = clip({ x: p.x - u.x * (lens ? reach : 0), y: p.y - u.y * (lens ? reach : 0) }, { x: p.x + u.x * reach, y: p.y + u.y * reach });
      if (seg) s.dash(seg[0], seg[1], 0.18, [1, 1, 1, a], 1.2, 1);
      const dots = lens ? [[p.f, "F"], [-p.f, "F"], [2 * p.f, "2F"], [-2 * p.f, "2F"]]
        : [[p.type === "concave" ? p.f : -p.f, "F"], [p.type === "concave" ? 2 * p.f : -2 * p.f, "C"]];
      for (const [t, name] of dots) {
        const at = O.at(p, 0, t);
        if (at.x < 0 || at.y < 0 || at.x > O.BOARD.w || at.y > O.BOARD.h) continue;
        s.disc(at, 0.55, [1, 0.85, 0.3, sel === p ? 1 : 0.75]);
        tag(name, at, "#ffe28a", marked, 0.42);
      }
    }
    for (const e of events) {
      if (!e.normal || e.i === undefined) continue;
      const n = e.normal, p = e.p, len = 5;
      s.dash({ x: p.x - n.x * len, y: p.y - n.y * len }, { x: p.x + n.x * len, y: p.y + n.y * len }, 0.16, [1, 1, 1, 0.75], 0.6, 0.45);
      const back = { x: -e.din.x, y: -e.din.y };
      const nIn = back.x * n.x + back.y * n.y >= 0 ? n : { x: -n.x, y: -n.y };
      const nOut = e.kind === "refract" ? { x: -nIn.x, y: -nIn.y } : nIn;
      arc(s, p, 3.2, back, nIn, [1, 0.85, 0.3, 0.95], `i ${e.i.toFixed(1)}°`, "#ffd84d");
      arc(s, p, 4.2, e.dout, nOut, [0.49, 0.77, 0.96, 0.95], `r ${e.r.toFixed(1)}°`, "#7cc4f5");
    }
    for (const [cid, list] of images) {
      const c = parts.find((p) => p.id === cid);
      list.forEach((img, i) => { if (c) arrowImage(s, c, img, i === 0); });
    }
    const m = s.mesh("marks", false);
    if (m) { glow.addExcludedMesh(m); marked.push(m); }
  }
  function arc(s, c, r, d1, d2, colour, words, css) {
    const a1 = Math.atan2(d1.y, d1.x);
    let d = Math.atan2(d2.y, d2.x) - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const pts = [];
    for (let k = 0; k <= 16; k++) { const t = a1 + (d * k) / 16; pts.push({ x: c.x + Math.cos(t) * r, y: c.y + Math.sin(t) * r }); }
    s.strip(pts, 0.22, colour, 0.016);
    const mid = a1 + d / 2;
    tag(words, { x: c.x + Math.cos(mid) * (r + 3.2), y: c.y + Math.sin(mid) * (r + 3.2) }, css, marked, 0.46);
  }
  /* an image of the arrow: solid if real, a dashed ghost if virtual */
  function arrowImage(s, c, img, main) {
    if (img.infinite) return;
    const f = img.foot, t = img.tip, dx = t.x - f.x, dy = t.y - f.y, l = Math.hypot(dx, dy);
    if (l < 0.3 || l > 400) return;
    const a = img.real ? (main ? 0.9 : 0.55) : (main ? 0.55 : 0.35);
    const col = [1, 0.72, 0.25, a], ux = dx / l, uy = dy / l;
    const neck = { x: t.x - ux * Math.min(0.9, l * 0.4), y: t.y - uy * Math.min(0.9, l * 0.4) };
    if (img.real) s.strip([f, neck], 0.3, col, 0.02);
    else s.dash(f, neck, 0.3, col, 0.35, 0.3);
    s.tri({ x: neck.x - uy * 0.6, y: neck.y + ux * 0.6 }, t, { x: neck.x + uy * 0.6, y: neck.y - ux * 0.6 }, col, 0.02);
    if (main) tag(img.real ? "real image" : "virtual image", { x: f.x - ux * 2, y: f.y - uy * 2 }, "#ffe0a0", marked, 0.44);
  }

  /* ── the light where it lands on a screen, painted on its face ── */
  const glows = new Map(); // screen id → { plane, tex }
  function screens(parts, rows) {
    for (const [id, g] of glows) if (!parts.some((p) => p.id === id && p.type === "screen")) { g.plane.dispose(); g.tex.dispose(); glows.delete(id); }
    for (const p of parts.filter((q) => q.type === "screen")) {
      let g = glows.get(p.id);
      if (g && g.len !== p.len) { g.plane.dispose(); g.tex.dispose(); g = null; }
      if (!g) {
        const tex = new B.DynamicTexture("screen-light", { width: 512, height: 96 }, scene, true);
        tex.hasAlpha = true;
        const m = new B.StandardMaterial("screen-light", scene);
        m.disableLighting = true;
        m.emissiveTexture = tex;
        m.opacityTexture = tex;
        m.alphaMode = B.Engine.ALPHA_ADD;
        const plane = B.MeshBuilder.CreatePlane("screen-light", { width: p.len, height: 9 }, scene);
        plane.material = m;
        plane.isPickable = false;
        plane.parent = nodes.get(p.id)?.node;
        plane.position = V(0.03, 4.5, 0);
        plane.rotation.y = -Math.PI / 2;
        g = { plane, tex, len: p.len };
        glows.set(p.id, g);
      }
      if (g.plane.parent !== nodes.get(p.id)?.node) g.plane.parent = nodes.get(p.id)?.node;
      const row = rows.get(p.id) || [], ctx = g.tex.getContext(), W = 512, H = 96;
      ctx.clearRect(0, 0, W, H);
      const n = row.length;
      for (let i = 0; i < n; i++) {
        const c = row[i], top = Math.max(...c);
        if (top <= 0.01) continue;
        // brightest low down, where the light runs along the board
        const grad = ctx.createLinearGradient(0, H, 0, 0);
        const rgb = c.map((x) => Math.round(255 * Math.min(1, x / top))).join(",");
        const k = Math.min(1, 0.3 + top);
        grad.addColorStop(0, `rgba(${rgb},${0.95 * k})`);
        grad.addColorStop(0.35, `rgba(${rgb},${0.55 * k})`);
        grad.addColorStop(1, `rgba(${rgb},${0.12 * k})`);
        ctx.fillStyle = grad;
        ctx.fillRect(W - ((i + 1) / n) * W, 0, W / n + 1, H);
      }
      g.tex.update();
    }
  }

  /* ── the handle that turns the picked-out part ── */
  let handle = null;
  function turner(sel) {
    handle?.dispose(false, false);
    handle = null;
    if (!sel) return;
    handle = new B.TransformNode("turner", scene);
    const at = handleAt(sel), meta = { turn: sel.id };
    const knob = B.MeshBuilder.CreateSphere("knob", { diameter: 0.55, segments: 16 }, scene);
    put(knob, toV(at, 0.45), lit("#ffd84d", 0.6), meta, handle);
    const ring = B.MeshBuilder.CreateTorus("ring", { diameter: 0.95, thickness: 0.08, tessellation: 28 }, scene);
    put(ring, toV(at, 0.45), lit("#ffd84d", 0.4), meta, handle);
    const stalk = B.MeshBuilder.CreateTube("stalk", { path: [toV(sel, 0.45), toV(at, 0.45)], radius: 0.035, tessellation: 6 }, scene);
    put(stalk, V(0, 0, 0), lit("#ffd84d", 0.3), null, handle).isPickable = false;
    const list = [];
    tag(`${Math.round(((sel.a % 360) + 360) % 360)}°`, { x: at.x + 2.6, y: at.y }, "#ffe28a", list, 0.44);
    list.forEach((m) => { m.parent = handle; });
  }

  return {
    toV,
    /** where the finger points on the board, in its centimetres */
    pointAt(e) {
      const p = stage.onPlane(e, V(0, 1, 0), V(0, BT, 0));
      return p && { x: p.x / S + O.BOARD.w / 2, y: p.z / S + O.BOARD.h / 2 };
    },
    sync, light, marks, screens, turner,
    /** a part on its own, for its key on the rail */
    sample(p, parent) {
      const node = new B.TransformNode("sample", scene);
      node.parent = parent;
      node.scaling = V(S, S, S);
      node.rotation.y = -p.a * RAD;
      model(p, node, null);
      return node;
    },
  };
}
