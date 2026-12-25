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
};

export const labelDefaults = {
  text: "", math: "", value: false, coords: false, at: "0, 0, 0", parent: "", stage: 0,
  dx: 0, dy: -34, size: "m", color: "#2d70b3", leader: true, behind: false,
};

const rad = Math.PI / 180;
const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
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
  const cache = new Map();
  function cached(k, build) {
    if (!cache.has(k)) {
      if (cache.size >= 256) cache.delete(cache.keys().next().value);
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
        key = next;
      }
      const nodes = new Map(),
        patches = [];
      let total = 0;
      for (const raw of doc.nodes) {
        const n = { ...defaults, ...raw };
        if (doc.step < n.repeatFrom) n.repeat = 1;
        id = n.id;
        field = "repeat";
        const parent = n.parent ? nodes.get(n.parent) : { matrices: [identity], active: true, inside: !isolate };
        check(parent && !nodes.has(id), "Choose an earlier group.");
        check(Number.isInteger(n.repeat) && n.repeat > 0 && n.repeat <= 32, "Use 1 to 32 copies.");
        const count = parent.matrices.length * n.repeat;
        total += count;
        check(total <= 256, "Keep the whole model within 256 parts.");
        const rows = ["move", "turn", "scale"].map((k) => {
          field = k;
          return cached("vector:" + n[k], () => math.vector(n[k]));
        });
        const matrices = [];
        for (let i = 0; i < n.repeat; i++) {
          const [move, turn, scale] = rows.map((fs) => fs.map((f) => f.run({ ...vars, i })));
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
        const active = parent.active && !n.hidden && n.stage <= doc.step && (n.until == null || doc.step <= n.until);
        const inside = parent.inside || id === isolate;
        nodes.set(id, { matrices, active, inside });
        if (n.eq === undefined) continue;
        field = "eq";
        const many = n.strands > 1;
        check(Number.isInteger(n.strands) && n.strands > 0 && n.strands <= 12000, "Use 1 to 12000 strands.");
        const xyz = cached("eq:" + many + n.eq, () => math.surface(n.eq, many));
        field = "range";
        const range = n.range.map((s) => cached("limit:" + s, () => math.bound(s)).run(vars));
        check(
          range.every((v) => Number.isFinite(v) && Math.abs(v) <= 1e4) && range[0] < range[1] && range[2] < range[3],
          "Each range must increase from a finite lower to an upper bound.",
        );
        field = "color";
        const paint = cached("color:" + many + n.color, () => math.colour(n.color, many));
        const deps = [...new Set([...xyz, paint].flatMap((f) => [...f.dependencies]))];
        const patch = { ...n, range, xyz, paint, deps, matrices, visible: active && inside };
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
        return { ...l, at, value, visible };
      });
      return { patches, labels, vars, nodes, look: doc.look, bounds: doc.bounds, set: doc.set, floor: doc.floor || 0, timed: patches.some((p) => p.visible && p.deps.includes("t")) };
    } catch (e) {
      return { error: e.message, id, field };
    }
  };
}

// The projection is shared by the graph paper, Three camera and Canvas rasterizer.
// A lens (degrees from top to bottom) gives perspective; without one, far things are not smaller.
export function camera(view, width, height, lens = 0) {
  const a = view.yaw * rad,
    b = view.pitch * rad;
  const c = Math.cos(a),
    s = Math.sin(a),
    p = Math.cos(b),
    q = Math.sin(b);
  const scale = (Math.min(width, height) * view.zoom) / view.size;
  const away = lens ? Math.max(9, height / scale / (2 * Math.tan((lens * rad) / 2))) : 0;
  return { width, height, scale, away, right: [c, s, 0], up: [-s * q, c * q, p], eye: [s * p, -c * p, q], z: view.z };
}
export function project(cam, x, y, z) {
  const dot = (v) => v[0] * x + v[1] * y + v[2] * (z - cam.z);
  const near = dot(cam.eye);
  const k = cam.scale * (cam.away ? cam.away / Math.max(0.1, cam.away - near) : 1);
  return [cam.width / 2 + k * dot(cam.right), cam.height / 2 - k * dot(cam.up), near];
}
