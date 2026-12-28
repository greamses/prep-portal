// The air hockey table worked out on its own: a puck, two mallets, four walls and two goals. No pictures here, so it can be played thousands of times to test it.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
export function table({ X, Z, gap, pr, mr, clack = () => {}, goal = () => {} }) {
  const p = { x: 0, z: 0, vx: 0, vz: 0 }, a = { x: X - .3, z: 0, vx: 0, vz: 0 }, b = { x: -X + .25, z: 0, vx: 0, vz: 0 }, r = pr + mr, ex = X - pr, ez = Z - pr;
  let rest = 0, still = 0, ax = 0, az = 0, quiet = 0;
  const tap = v => { if (quiet > 0 || v < .05) return; quiet = .07; clack(clamp(v, .1, 1)); }; // one knock at a time, and none for a touch
  const serve = s => { p.x = s * .25; p.z = 0; p.vx = p.vz = 0; still = 0; ax = p.x; az = 0; };
  const move = (m, tx, tz, sp, dt) => { const ox = m.x, oz = m.z, dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz), s = Math.min(d, sp * dt); if (d > 1e-5) { m.x += dx / d * s; m.z += dz / d * s; } m.vx = lerp(m.vx, (m.x - ox) / dt, .6); m.vz = lerp(m.vz, (m.z - oz) / dt, .6); };
  const walls = () => { if (Math.abs(p.z) > ez) { const s = Math.sign(p.z); p.z = s * ez; if (p.vz * s > 0) { tap(Math.abs(p.vz) * .3); p.vz *= -.88; } } if (Math.abs(p.x) > ex && Math.abs(p.z) > gap) { const s = Math.sign(p.x); p.x = s * ex; if (p.vx * s > 0) { tap(Math.abs(p.vx) * .3); p.vx *= -.88; } } };
  const hit = (m, sp) => { const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz) || 1e-4; if (d >= r) return; const nx = dx / d, nz = dz / d, v = (p.vx - m.vx) * nx + (p.vz - m.vz) * nz; p.x = m.x + nx * r; p.z = m.z + nz * r;
    if (v < 0) { p.vx -= 1.9 * v * nx; p.vz -= 1.9 * v * nz; const s = Math.hypot(p.vx, p.vz); if (s > sp) { p.vx *= sp / s; p.vz *= sp / s; } tap(-v * .5); }
    // a puck against a wall does not give: the mallet does
    walls(); const ux = p.x - m.x, uz = p.z - m.z, u = Math.hypot(ux, uz) || 1e-4; if (u < r - 1e-4) { m.x = p.x - ux / u * r; m.z = p.z - uz / u * r; m.vx *= .2; m.vz *= .2; } };
  // the bear: behind the puck it strikes, in front of it it lets go and goes home round the side
  const bear = dt => { const near = p.x < .12, back = p.x < b.x + .03 && p.x < -.05, slow = p.vx > -1.4, chase = near && slow && !back; let tx = -X + .2, tz = clamp(near || p.vx < 0 ? p.z + p.vz * .06 : p.z * .5, -Z + mr, Z - mr);
    if (back) { const s = b.z >= p.z ? 1 : -1; let q = p.z + s * (r + .05); if (Math.abs(q) > Z - mr) q = p.z - s * (r + .05); tz = clamp(q, -Z + mr, Z - mr); tx = Math.abs(b.z - p.z) > r ? Math.max(-X + mr, p.x - .12) : Math.max(b.x, p.x + r + .03); } else if (chase) tx = p.x - .03;
    move(b, tx, tz, chase || back ? 1.55 : 1.15, dt); b.x = clamp(b.x, -X + mr, -mr); };
  const step = (dt, to, sp) => { quiet -= dt; if (to) move(a, to[0], to[1], sp, dt); bear(dt); if (rest > 0) { rest -= dt; return; }
    p.x += p.vx * dt; p.z += p.vz * dt; const f = Math.exp(-dt * .22); p.vx *= f; p.vz *= f; walls(); hit(a, 4.2); hit(b, 3); b.x = clamp(b.x, -X + mr, -mr);
    // the air by the rails nudges a resting puck back into play
    if (Math.hypot(p.vx, p.vz) < .25) { if (Math.abs(p.x) > ex - .05 && Math.abs(p.z) > gap) p.vx -= Math.sign(p.x) * dt * .9; if (Math.abs(p.z) > ez - .05) p.vz -= Math.sign(p.z) * dt * .9; }
    if (Math.abs(p.x) > X + .04) { const mine = p.x < 0; rest = .9; goal(mine); serve(mine ? -1 : 1); return; }
    if (Math.hypot(p.vx, p.vz) < .03 && Math.abs(p.x) < .02) p.vx = .05 * (Math.random() < .5 ? -1 : 1);
    // held in one spot too long, as in the real rules: the bear gives it up, and in the end so does whoever holds it
    if (Math.hypot(p.x - ax, p.z - az) > .16) { ax = p.x; az = p.z; still = 0; } else if ((still += dt) > (p.x < 0 ? 2.5 : 7)) { rest = .5; serve(p.x < 0 ? 1 : -1); } };
  return { p, a, b, serve, step, get still() { return still; } };
}
