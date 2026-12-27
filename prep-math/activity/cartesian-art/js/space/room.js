/* Going into a model as into a room. Outside, the graph is seen from far away, without perspective. In a room
   the reader stands at a point of the graph and sees near things large. A model that can be entered says so:
     room: { middle: [x, y, z], reach, stop, door: { yaw, pitch }, solids: [[x, y, z, r]], tint, crowded }
   The reader keeps within `reach` of the middle and out of the solids, comes in through the door, looking the
   way of yaw and pitch, and goes on until `stop` from the middle. yaw and pitch mean what they mean outside:
   the way from what is looked at to the reader. In a `crowded` room each label is looked at from its own side
   (`from`), so that nothing stands between.
   A box instead of a ball: `box: [middle, half sizes]`. A solid that can be entered as well, as the nucleus of a
   cell, is `inner: { middle, solid, reach, gate, pass, in, out }`: the way in goes from `gate`, outside it, to its
   middle, `pass` wide; `in` and `out` are the labels a reader who pushes at its wall is taken to.
   A model of several rooms gives `ways` instead: [a, b, r], round passages from point a to point b that share
   their ends. The reader keeps within them, and `trip` finds the way from one to another. */
const rad = Math.PI / 180, TAN = Math.tan(34 * rad); // half of what is seen from bottom to top
const ease = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
export const back = (yaw, pitch) => [Math.sin(yaw * rad) * Math.cos(pitch * rad), -Math.cos(yaw * rad) * Math.cos(pitch * rad), Math.sin(pitch * rad)];
/** From one angle to another, the short way round. */
const turn = (x, z, k) => x + (((((z - x) % 360) + 540) % 360) - 180) * k;
const along = (p, way, d) => p.map((c, k) => c + way[k] * d);

/** What `project` and the renderer take for a camera, for a reader who stands at pose.at. */
export function roomCamera(pose, view, width, height, free = width) {
  const a = pose.yaw * rad, b = pose.pitch * rad, c = Math.cos(a), s = Math.sin(a), p = Math.cos(b), q = Math.sin(b), fit = Math.min(free, height);
  const [x, y, z] = pose.at;
  return { width, height, fit, scale: fit / view.size, size: view.size, focal: fit / 2 / TAN, right: [c, s, 0], up: [-s * q, c * q, p], eye: [s * p, -c * p, q], x, y, z, middle: view.z, at: pose.at };
}
/** The way in, from 0 (outside, as `view` shows it) to 1 (standing in the room). */
export function wayIn(room, view, k) {
  const { door } = room, turn = ease(k / 0.55), far = view.size / (2 * TAN * view.zoom);
  const yaw = view.yaw + ((((door.yaw - view.yaw) % 360) + 540) % 360 - 180) * turn, pitch = view.pitch + (door.pitch - view.pitch) * turn;
  const from = [view.x || 0, view.y || 0, view.z + (view.rise || 0)], aim = from.map((v, i) => v + (room.middle[i] - v) * turn);
  return { yaw, pitch, at: along(aim, back(yaw, pitch), far + (room.stop - far) * ease((k - 0.25) / 0.75)) };
}
/** The nearest place to `at` where the reader can be. */
export function within(room, at) {
  if (room.ways) return onWays(room.ways, at);
  const { inner } = room, out = outer(room, at);
  if (!inner) return out;
  const core = onWays([[inner.gate, inner.middle, inner.pass], [inner.middle, inner.middle, inner.reach]], at);
  return apart(core, at) <= apart(out, at) ? core : out;
}
function onWays(ways, at) {
    let best = null;
    for (const [a, b, r] of ways) {
      const near = nearest(a, b, at), d = at.map((c, k) => c - near[k]), far = Math.hypot(...d);
      if (far <= r) return [...at];
      if (!best || far - r < best.out) best = { out: far - r, at: near.map((c, k) => c + (d[k] / far) * r) };
    }
    return best.at;
}
function outer(room, at) {
  let p = [...at];
  for (let n = 0; n < 3; n++) {
    for (const [x, y, z, r] of room.solids || []) {
      const d = [p[0] - x, p[1] - y, p[2] - z], far = Math.hypot(...d);
      if (far < r) p = far < 1e-6 ? [x, y - r, z] : [x, y, z].map((c, k) => c + (d[k] / far) * r);
    }
    if (room.box) { const [mid, half] = room.box; p = p.map((c, k) => Math.max(mid[k] - half[k], Math.min(mid[k] + half[k], c))); continue; }
    const d = p.map((c, k) => c - room.middle[k]), far = Math.hypot(...d);
    if (far > room.reach) p = room.middle.map((c, k) => c + (d[k] / far) * room.reach);
  }
  return p;
}
function nearest(a, b, p) {
  const d = b.map((c, k) => c - a[k]), long = d.reduce((s, c) => s + c * c, 0), k = long && Math.max(0, Math.min(1, d.reduce((s, c, i) => s + c * (p[i] - a[i]), 0) / long));
  return along(a, d, k);
}
/** A line from a to b that goes round the solids. */
function clear(room, a, b, deep = 0) {
  for (const [x, y, z, r] of room.solids || []) {
    const mid = [x, y, z], near = nearest(a, b, mid), far = apart(near, mid);
    if (deep > 3 || far > r - 0.03 || apart(near, a) < 0.05 || apart(near, b) < 0.05) continue;
    const d = far > 0.02 ? near.map((c, k) => (c - mid[k]) / far) : [0, -1, 0], p = outer(room, along(mid, d, r * 1.08));
    return [...clear(room, a, p, deep + 1), ...clear(room, p, b, deep + 1).slice(1)];
  }
  return [a, b];
}
const apart = (a, b) => Math.hypot(...a.map((c, k) => c - b[k]));
/** The corners of the shortest way through the passages, or null when no passage joins the two places. */
export function route(room, from, to) {
  if (!room.ways) {
    const { inner } = room;
    if (!inner) return [from, to];
    const deep = (p) => apart(p, inner.middle) < inner.solid - 0.02, a = deep(from), b = deep(to);
    if (a && b) return [from, to];
    const way = inner.gate.map((c, k) => (c - inner.middle[k]) / apart(inner.gate, inner.middle)), porch = along(inner.middle, way, inner.reach * 0.7);
    return [...(a ? [from, porch] : clear(room, from, b ? inner.gate : to)), ...(a ? clear(room, inner.gate, to) : b ? [porch, to] : [])];
  }
  const name = (p) => p.join(), spots = new Map(), roads = room.ways.map(([a, b]) => [a, b]);
  for (const p of [from, to]) {
    // onto the middle of the nearest passage, which it splits in two
    const n = roads.reduce((m, [a, b], k) => { const d = apart(nearest(a, b, p), p); return d < m.d ? { d, k } : m; }, { d: Infinity }).k;
    const [a, b] = roads[n], mid = nearest(a, b, p);
    roads.splice(n, 1, [a, mid], [mid, b]);
    spots.set(p, mid);
  }
  const best = new Map([[name(spots.get(from)), { d: 0, p: [spots.get(from)] }]]), open = [...best.keys()];
  while (open.length) {
    open.sort((a, b) => best.get(b).d - best.get(a).d);
    const here = best.get(open.pop()), last = here.p.at(-1);
    for (const [a, b] of roads) for (const [x, y] of [[a, b], [b, a]]) {
      const d = here.d + apart(x, y);
      if (name(x) !== name(last) || d >= (best.get(name(y))?.d ?? Infinity)) continue;
      best.set(name(y), { d, p: [...here.p, y] });
      open.push(name(y));
    }
  }
  const end = best.get(name(spots.get(to)));
  return end ? [from, ...end.p, to] : null;
}
/** Walking from pose a to pose b with the eyes on the way ahead: how long it is, and the pose from 0 to 1. */
export function trip(room, a, b) {
  let line = route(room, a.at, b.at);
  if (!line) return null;
  if (!room.ways && line.length === 2) return { long: apart(a.at, b.at), pose: (k) => between(a, b, k) };
  for (let n = 0; n < 2; n++) line = [line[0], ...line.slice(1).flatMap((q, i) => [along(line[i], q.map((c, k) => c - line[i][k]), 0.25), along(line[i], q.map((c, k) => c - line[i][k]), 0.75)]), line.at(-1)];
  const at = [0];
  for (let k = 1; k < line.length; k++) at.push(at[k - 1] + apart(line[k], line[k - 1]));
  const long = at.at(-1);
  const place = (d) => { const k = Math.max(1, at.findIndex((x) => x >= Math.min(d, long))), w = at[k] - at[k - 1]; return line[k - 1].map((c, i) => c + (line[k][i] - c) * (w ? Math.min(1, (d - at[k - 1]) / w) : 0)); };
  if (long < 0.5) return { long, walk: true, pose: (k) => ({ ...between(a, b, k), at: within(room, place(ease(k) * long)) }) };
  const N = 80, seen = [];
  let { yaw, pitch } = a;
  for (let n = 0; n <= N; n++) {
    const d = ease(n / N) * long, here = place(d), e = here.map((c, k) => c - place(Math.min(long, d + 0.45))[k]), far = Math.hypot(...e);
    let y = yaw, p = pitch;
    if (far > 0.1) {
      p = Math.max(-75, Math.min(75, Math.asin(e[2] / far) / rad));
      if (Math.hypot(e[0], e[1]) > 0.25 * far) y = Math.atan2(e[0], -e[1]) / rad;
    }
    // the head turns more slowly than the way does, and ends as pose b has it
    const end = ease((n / N - 0.7) / 0.3), lag = 0.12 + 0.88 * end;
    y = turn(y, b.yaw, end); p = turn(p, b.pitch, end);
    yaw = turn(yaw, y, lag); pitch = turn(pitch, p, lag);
    seen.push({ at: within(room, here), yaw, pitch });
  }
  return { long, walk: true, pose: (k) => { const x = Math.max(0, Math.min(1, k)) * N, n = Math.min(N - 1, Math.floor(x)), p = seen[n], q = seen[n + 1], f = x - n; return { at: p.at.map((c, i) => c + (q.at[i] - c) * f), yaw: turn(p.yaw, q.yaw, f), pitch: turn(p.pitch, q.pitch, f) }; } };
}
/** In short steps, so that nobody goes through a wall. */
export function step(room, pose, d) {
  const n = Math.ceil(Math.abs(d) / 0.05) || 1, way = back(pose.yaw, pose.pitch);
  let { at } = pose;
  for (let k = 0; k < n; k++) at = within(room, along(at, way, -d / n));
  return { ...pose, at };
}
/** Stand `off` from a point, on its inner side or on the side `from` ([yaw, pitch]), and look at it. */
export function facing(room, point, off = 1.25, from, stand) {
  const d = room.middle.map((c, k) => c - point[k]), far = Math.hypot(...d);
  const way = from ? back(...from) : far > 0.3 ? d.map((c) => c / far) : back(room.door.yaw, room.door.pitch);
  const at = within(room, stand || along(point, way, off)), e = at.map((c, k) => c - point[k]), long = Math.hypot(...e) || 1;
  return { at, yaw: Math.atan2(e[0], -e[1]) / rad, pitch: Math.max(-85, Math.min(85, Math.asin(e[2] / long) / rad)) };
}
/** The way through a point (x, y) of the picture. */
export function through(cam, x, y) {
  const r = (x - cam.width / 2) / cam.focal, u = (cam.height / 2 - y) / cam.focal, way = [0, 1, 2].map((k) => r * cam.right[k] + u * cam.up[k] - cam.eye[k]), long = Math.hypot(...way);
  return way.map((c) => c / long);
}
/** Between two poses, the short way round. */
export function between(a, b, k) {
  const e = ease(k);
  return { at: a.at.map((c, i) => c + (b.at[i] - c) * e), yaw: turn(a.yaw, b.yaw, e), pitch: turn(a.pitch, b.pitch, e) };
}
