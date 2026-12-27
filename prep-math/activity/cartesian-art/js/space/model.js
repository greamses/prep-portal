import { language } from "./math.js";

export const defaults = {
  range: ["0", "2pi", "0", "1"],
  move: "0, 0, 0",
  turn: "0, 0, 0",
  scale: "1, 1, 1",
  repeat: 1,
  rough: 0.65,
  metal: 0,
  alpha: 1,
  glow: 0,
  strands: 1, // the same surface drawn this many times, told apart by i in its equation
  holes: [], // openings in the surface: [middle, radius]
  bump: 0.12, // fine relief on the surface, and
  thin: 0, // how much light comes through it: both are for the Realistic picture
};

export const labelDefaults = {
  text: "", math: "", value: false, coords: false, at: "0, 0, 0", parent: "", stage: 0,
  dx: 0, dy: -34, size: "m", color: "#2d70b3", leader: true, behind: false,
};

/** Is this place, in the part's own measure, in one of its openings? */
export const opened = (p, [x, y, z]) => p.holes.some(([a, b, c, r]) => Math.hypot(x - a, y - b, z - c) < r);

/** What one model may hold. Every copy of a part is drawn in one go, so this can be generous. */
export const MOST = { copies: 8192, parts: 16384, strands: 40000 };

const rad = Math.PI / 180;
const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
  ground = [identity];
export const point = (m, x, y, z) => [0, 4, 8].map((j) => m[j] * x + m[j + 1] * y + m[j + 2] * z + m[j + 3]);

// Affine matrices, in rows. A child's origin is its pivot in the parent's frame.
export function product(a, b) {
  const out = [];
  for (const j of [0, 4, 8])
    for (let k = 0; k < 4; k++)
      out.push(a[j] * b[k] + a[j + 1] * b[k + 4] + a[j + 2] * b[k + 8] + (k === 3 ? a[j + 3] : 0));
  return out;
}
function pose([x, y, z], angles, [a, b, c]) {
  const [s, t, u] = angles.map((v) => Math.sin(v * rad));
  const [p, q, r] = angles.map((v) => Math.cos(v * rad));
  return [
    r * q * a,
    (r * t * s - u * p) * b,
    (r * t * p + u * s) * c,
    x,
    u * q * a,
    (u * t * s + r * p) * b,
    (u * t * p - r * s) * c,
    y,
    -t * a,
    q * s * b,
    q * p * c,
    z,
  ];
}

function check(ok, message) {
  if (!ok) throw new Error(message);
}
export function sample(patch, vars, u, v, t = 0, i = 0) {
  const env = { ...vars, u, v, t, i };
  const xyz = patch.xyz.map((f) => f.run(env));
  [env.x, env.y, env.z] = xyz;
  return [...xyz, ...patch.paint.run(env)];
}

export function createModel() {
  let key, math;
  const cache = new Map(),
    posed = new Map(); // part id → its last set of poses, kept while nothing they use changes
  function cached(k, build) {
    if (!cache.has(k)) {
      if (cache.size >= 2048) cache.delete(cache.keys().next().value);
      cache.set(k, build());
    }
    return cache.get(k);
  }
  // No partial updates. An invalid edit leaves the last valid scene on screen.
  return function prepare(doc, isolate = "") {
    const vars = Object.fromEntries(Object.entries(doc.vars).map(([k, v]) => [k, v[0]]));
    let id = "functions",
      field = "functions";
    try {
      const next = JSON.stringify([Object.keys(vars), doc.functions]);
      if (key !== next) {
        math = language(vars, doc.functions);
        cache.clear();
        posed.clear();
        key = next;
      }
      const nodes = new Map(),
        patches = [];
      let total = 0;
      for (const raw of doc.nodes) {
        const n = { ...defaults, ...raw };
        const counted = n.strands > 1 || n.repeat !== 1; // its equation may ask which copy it is
        if (doc.step < n.repeatFrom) n.repeat = 1;
        id = n.id;
        field = "repeat";
        const parent = n.parent ? nodes.get(n.parent) : { matrices: ground, active: true, inside: !isolate };
        check(parent && !nodes.has(id), "Choose an earlier group.");
        // a number, or a formula of the sliders: the model then grows and thins as one is moved
        if (typeof n.repeat === "string") {
          const text = n.repeat;
          n.repeat = Math.floor(cached("limit:" + text, () => math.bound(text)).run(vars) + 1e-9);
        }
        check(Number.isInteger(n.repeat) && n.repeat > 0 && n.repeat <= MOST.copies, `Use 1 to ${MOST.copies} copies.`);
        const count = parent.matrices.length * n.repeat;
        total += count;
        check(total <= MOST.parts, `Keep the whole model within ${MOST.parts} parts.`);
        const rows = ["move", "turn", "scale"].map((k) => {
          field = k;
          return cached("vector:" + n[k], () => math.vector(n[k]));
        });
        const uses = new Set(rows.flat().flatMap((f) => [...f.dependencies]));
        const recipe = JSON.stringify([n.move, n.turn, n.scale, n.repeat, [...uses].map((k) => vars[k])]);
        const old = posed.get(id);
        const same = old?.recipe === recipe && old.parent === parent.matrices;
        const matrices = same ? old.matrices : [];
        const env = { ...vars };
        for (let i = 0; i < n.repeat && !same; i++) {
          env.i = i;
          const [move, turn, scale] = rows.map((fs) => fs.map((f) => f.run(env)));
          field = "scale";
          check(
            scale.every((v) => Math.abs(v) >= 0.0001),
            "Use a nonzero scale on each axis.",
          );
          const local = pose(move, turn, scale);
          for (const m of parent.matrices) {
            const matrix = product(m, local);
            check(
              matrix.every((v) => Number.isFinite(v) && Math.abs(v) < 1e5),
              "Check the translation, angles or scale.",
            );
            matrices.push(matrix);
          }
        }
        posed.set(id, { recipe, parent: parent.matrices, matrices });
        const active = parent.active && !n.hidden && n.stage <= doc.step && (n.until == null || doc.step <= n.until);
        const inside = parent.inside || id === isolate;
        nodes.set(id, { matrices, active, inside, copies: n.repeat });
        if (n.eq === undefined) continue;
        field = "eq";
        check(Number.isInteger(n.strands) && n.strands > 0 && n.strands <= MOST.strands, `Use 1 to ${MOST.strands} strands.`);
        const xyz = cached("eq:" + counted + n.eq, () => math.surface(n.eq, counted));
        field = "range";
        const range = n.range.map((s) => cached("limit:" + s, () => math.bound(s)).run(vars));
        check(
          range.every((v) => Number.isFinite(v) && Math.abs(v) <= 1e4) && range[0] < range[1] && range[2] < range[3],
          "Each range must increase from a finite lower to an upper bound.",
        );
        field = "color";
        const paint = cached("color:" + n.color, () => math.colour(n.color));
        const deps = [...new Set([...xyz, paint].flatMap((f) => [...f.dependencies]))];
        // openings: balls of [middle, radius] in which nothing of the part is drawn
        field = "eq";
        check(n.holes.length <= 12, "Use up to 12 openings.");
        const holes = n.holes.map(([p, r]) => [...cached("vector:" + p, () => math.vector(p)), cached("limit:" + r, () => math.bound(r))].map((f) => f.run({ ...vars, i: 0 })));
        const patch = { ...n, holes, range, xyz, paint, deps, matrices, copies: n.repeat, visible: active && inside };
        // Check centre, corners and edge midpoints before replacing a valid mesh.
        // This catches common domain mistakes without sampling a whole grid here.
        for (const u of [range[0], range[1], (range[0] + range[1]) / 2]) {
          for (const v of [range[2], range[3], (range[2] + range[3]) / 2]) {
            const values = sample(patch, vars, u, v);
            field = "eq";
            check(values.slice(0, 3).every(Number.isFinite), "Surface undefined within this range.");
            field = "color";
            check(values.slice(3).every(Number.isFinite), "Colour undefined within this range.");
            patch.rgb = values.slice(3);
          }
        }
        patch.swatch =
          "#" +
          patch.rgb
            .map((v) =>
              Math.round(v * 255)
                .toString(16)
                .padStart(2, "0"),
            )
            .join("");
        patches.push(patch);
      }
      const labels = (doc.labels || []).map((raw) => {
        const l = { ...labelDefaults, ...raw };
        id = l.id;
        field = "at";
        const host = nodes.get(l.parent);
        const local = cached("vector:" + l.at, () => math.vector(l.at)).map((f) => f.run({ ...vars, i: 0 }));
        const at = point(host ? host.matrices[0] : identity, ...local);
        check(at.every((v) => Number.isFinite(v) && Math.abs(v) < 1e5), "This point is not a place on the graph.");
        field = "math";
        const value = l.value && l.math ? cached("limit:" + l.math, () => math.bound(l.math)).run(vars) : null;
        check(value === null || Number.isFinite(value), "This has no value to show.");
        const visible = !l.hidden && l.stage <= doc.step && (host ? host.active && host.inside : !isolate);
        // where the reader stands to look at it, in a model that can be entered
        const place = (text) => text && point(host ? host.matrices[0] : identity, ...cached("vector:" + text, () => math.vector(text)).map((f) => f.run({ ...vars, i: 0 }))); // `look`: where the eyes go, when that is not the point itself
        return { ...l, at, stand: place(l.stand), look: place(l.look), value, visible };
      });
      const parts = patches.reduce((sum, p) => sum + (p.visible ? p.matrices.length : 0), 0);
      const strands = patches.reduce((sum, p) => sum + (p.visible && p.strands > 1 ? p.strands * p.matrices.length : 0), 0);
      return { cut: isCut(doc), patches, parts, strands, labels, vars, nodes, timed: patches.some((p) => p.visible && p.deps.includes("t")) };
    } catch (e) {
      return { error: e.message, id, field };
    }
  };
}

// The projection is shared by the graph paper, Three camera and Canvas rasterizer.
/* `z` is the middle of the model. x, y and rise say how far from there the reader looks: all 0 until
   something is zoomed in on, so a view saved before they existed is the same view. `free` is the width that
   nothing covers: the model fits into it. */
export function camera(view, width, height, free = width) {
  const a = view.yaw * rad,
    b = view.pitch * rad;
  const c = Math.cos(a),
    s = Math.sin(a),
    p = Math.cos(b),
    q = Math.sin(b);
  const fit = Math.min(free, height), scale = (fit * view.zoom) / view.size;
  return { width, height, fit, scale, size: view.size, right: [c, s, 0], up: [-s * q, c * q, p], eye: [s * p, -c * p, q], x: view.x || 0, y: view.y || 0, z: view.z + (view.rise || 0), middle: view.z };
}
/** The slider that cuts a model open, or undefined. (`follow` is how models saved before December 27 name it.) */
export const cutter = (doc) => [doc?.cut, ...Object.keys(doc?.follow || {})].find((k) => k && doc.vars[k]);
/** Is its cross section on? */
export function isCut(doc) {
  const k = cutter(doc);
  return !!k && doc.vars[k][0] > doc.vars[k][1] + 0.02 * (doc.vars[k][2] - doc.vars[k][1]);
}
export function project(cam, x, y, z) {
  const dot = (v) => v[0] * (x - cam.x) + v[1] * (y - cam.y) + v[2] * (z - cam.z);
  if (cam.at) {
    // seen from inside (room.js): near things are large, and what lies behind the reader is nowhere
    const far = -dot(cam.eye);
    return far < 0.02 ? [-1e6, -1e6, 1e6] : [cam.width / 2 + (cam.focal * dot(cam.right)) / far, cam.height / 2 - (cam.focal * dot(cam.up)) / far, -far];
  }
  return [cam.width / 2 + cam.scale * dot(cam.right), cam.height / 2 - cam.scale * dot(cam.up), dot(cam.eye)];
}

/** How finely to draw each part so that the whole picture stays within a number of triangles.
    A part that stands alone keeps its smooth outline; a part of a crowd gives some up. */
export function fineness(model, alone, crowd, triangles) {
  const many = model.patches.reduce((sum, p) => sum + (p.visible && p.strands === 1 && !p.fine && p.matrices.length >= 4 ? p.matrices.length : 0), 0);
  const share = Math.max(4, 2 * Math.floor(Math.sqrt(triangles / Math.max(1, many)) / 2));
  return (p) => (p.matrices.length >= 4 ? Math.min(crowd, share) : alone);
}
