/* Going into a model as into a room. Outside, the graph is seen from far away, without perspective. In a room
   the reader stands at a point of the graph and sees near things large. A model that can be entered says so:
     room: { middle: [x, y, z], reach, stop, door: { yaw, pitch }, solids: [[x, y, z, r]], tint, crowded }
   The reader keeps within `reach` of the middle and out of the solids, comes in through the door, looking the
   way of yaw and pitch, and goes on until `stop` from the middle. yaw and pitch mean what they mean outside:
   the way from what is looked at to the reader. In a `crowded` room each label is looked at from its own side
   (`from`), so that nothing stands between. */
const rad = Math.PI / 180, TAN = Math.tan(34 * rad); // half of what is seen from bottom to top
const ease = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
export const back = (yaw, pitch) => [Math.sin(yaw * rad) * Math.cos(pitch * rad), -Math.cos(yaw * rad) * Math.cos(pitch * rad), Math.sin(pitch * rad)];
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
  let p = [...at];
  for (let n = 0; n < 3; n++) {
    for (const [x, y, z, r] of room.solids || []) {
      const d = [p[0] - x, p[1] - y, p[2] - z], far = Math.hypot(...d);
      if (far < r) p = far < 1e-6 ? [x, y - r, z] : [x, y, z].map((c, k) => c + (d[k] / far) * r);
    }
    const d = p.map((c, k) => c - room.middle[k]), far = Math.hypot(...d);
    if (far > room.reach) p = room.middle.map((c, k) => c + (d[k] / far) * room.reach);
  }
  return p;
}
export const step = (room, pose, d) => ({ ...pose, at: within(room, along(pose.at, back(pose.yaw, pose.pitch), -d)) });
/** Stand `off` from a point, on its inner side or on the side `from` ([yaw, pitch]), and look at it. */
export function facing(room, point, off = 1.25, from) {
  const d = room.middle.map((c, k) => c - point[k]), far = Math.hypot(...d);
  const way = from ? back(...from) : far > 0.3 ? d.map((c) => c / far) : back(room.door.yaw, room.door.pitch);
  const at = within(room, along(point, way, off)), e = at.map((c, k) => c - point[k]), long = Math.hypot(...e) || 1;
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
  return { at: a.at.map((c, i) => c + (b.at[i] - c) * e), yaw: a.yaw + ((((b.yaw - a.yaw) % 360) + 540) % 360 - 180) * e, pitch: a.pitch + (b.pitch - a.pitch) * e };
}
