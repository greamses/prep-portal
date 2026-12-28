// Patterns for the small things: glasses, caps and hats, jewellery, belts, watches, and some of the shoes and bags.
// Each is a handful of formulas, drawn where the body in question really has its eyes, ears, neck, waist and wrist.
import * as THREE from 'three';
export function extras({ add, grid, tube, flat, brass, shellAt, foot, shoe, lerp, smooth, clamp, TAU, skinOf, LITE }) {
  const lens = {}, glass = (c, o) => lens[c + o] ??= new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: o, roughness: .04, metalness: .35, side: THREE.DoubleSide, depthWrite: false });
  const gold = () => flat('#d8ac57', .2, 1), silver = () => flat('#cfd1d4', .2, 1), pow = (k, e) => Math.sign(k) * Math.abs(k) ** e;
  const metal = c => c[1] === '#gold' ? gold() : c[1] === '#silver' ? silver() : c[1] === '#rose' ? flat('#d39a83', .22, 1) : flat(c[1], .3);
  // where things sit on this body
  const face = B => { const m = B.man; if (B.m && B.m.kid) { const b = B.m.build === 'boy'; return { y: B.Y(.9238), z: b ? .121 : .093, ear: b ? .0845 : .0765, back: b ? .125 : .115, lobe: [.0745, .889, .001] }; } return { y: B.Y(m ? .9425 : .9375), z: (m ? .1185 : .1065) * B.H / (m ? 1.85 : 1.72), ear: m ? .0885 : .0815, back: m ? .132 : .122, lobe: m ? [.0745, .9135, .006] : [.0785, .9062, .001] }; };
  // a loop of small balls or links along a path
  const loop = (G, f, r, mat, n, thick = 5) => { const dir = u => { const p = f(u), q = f(u + 1e-3), t = p.map((k, i) => q[i] - k), l = Math.hypot(...t) || 1; return [p, t.map(k => k / l)]; }, most = [0, 0, 0]; for (let i = 0; i < 24; i++) dir(i / 24)[1].forEach((k, j) => { most[j] = Math.max(most[j], Math.abs(k)); }); const ax = most.indexOf(Math.min(...most)), N = [0, 1, 2].map(j => j === ax ? 1 : 0); return add(G, grid((u, v) => { const [p, T] = dir(u), S = [N[1] * T[2] - N[2] * T[1], N[2] * T[0] - N[0] * T[2], N[0] * T[1] - N[1] * T[0]], sl = Math.hypot(...S) || 1, M = S.map(k => k / sl), W = [T[1] * M[2] - T[2] * M[1], T[2] * M[0] - T[0] * M[2], T[0] * M[1] - T[1] * M[0]], a = v * TAU, R = typeof r === 'function' ? r(u) : r; return p.map((k, i) => k + R * (Math.cos(a) * M[i] + Math.sin(a) * W[i])); }, n, thick, false), mat); };
  const ball = (G, p, r, mat, sy = 1) => add(G, grid((u, v) => { const a = u * TAU, b = v * Math.PI; return [p[0] + r * Math.sin(b) * Math.sin(a), p[1] - r * sy * Math.cos(b), p[2] + r * Math.sin(b) * Math.cos(a)]; }, 14, 9, true), mat);

  /* ---------- glasses ---------- */
  const RIM = {
    round: a => [.0232 * Math.cos(a), .0222 * Math.sin(a)],
    square: a => [.0262 * pow(Math.cos(a), .55), .0192 * pow(Math.sin(a), .55) + .001 * Math.cos(a)],
    cat: a => { const x = Math.cos(a), y = Math.sin(a); return [.0268 * pow(x, .8), .0178 * pow(y, .85) + .0165 * Math.max(0, x) ** 1.5 * Math.max(0, y + .35)]; },
    aviator: a => { const x = Math.cos(a), y = Math.sin(a); return [.0272 * pow(x, .82) * (y < 0 ? 1 - .2 * y * y : 1) + (y < 0 ? .0035 * y * y : 0), y < 0 ? .0262 * pow(y, .9) : .0168 * pow(y, .75)]; } };
  const spectacles = kind => (G, { B, item, ci, shelf }) => {
    const F = face(B), c = item.cols[ci], fine = kind === 'aviator' || kind === 'round', mat = c[1][1] === '#' || /gold|silver|rose/.test(c[1]) ? metal(c) : flat(c[1], .22), r = fine ? .0013 : .0026, cx = kind === 'round' ? .0325 : .0338, g = new THREE.Group(); G.add(g);
    const at = (s, x, y, z = 0) => { const X = cx + x; return [s * X, y - .004, z - X * X * 1.5]; }, W = RIM[kind](0)[0];
    for (const s of [-1, 1]) {
      loop(g, u => at(s, ...RIM[kind](u * TAU)), r, mat, LITE ? 30 : 46, fine ? 6 : 7);
      add(g, grid((u, v) => at(s, ...RIM[kind](u * TAU).map(k => k * (v * .98 + .001)), .0008), 28, 3), glass(c[2] || '#1a1c20', c[2] === '#dfe8ea' ? .16 : .8));
      const h = kind === 'cat' ? .013 : .007, e = at(s, W, h); tube(g, [[e[0] * .985, e[1], e[2]], [e[0] + s * .003, e[1], e[2] - .006], [s * (F.ear - .004), h - .002, -F.back * .55], [s * F.ear, h - .003, -F.back * .92], [s * (F.ear - .002), h - .02, -F.back - .016], [s * (F.ear - .006), h - .036, -F.back - .02]], fine ? .0014 : .0023, mat, 26);
      if (fine) tube(g, [at(s, -W * .9, -.004, -.001), [s * .0075, -.012, -.006]], .0009, mat, 6);
    }
    const b = -RIM[kind](Math.PI)[0]; tube(g, [at(-1, -b, .003), [0, .0045, .0012], at(1, -b, .003)], r * .95, mat, 12); if (kind === 'aviator') tube(g, [at(-1, -.013, .0165), [0, .0135, .001], at(1, -.013, .0165)], .0012, mat, 14);
    if (!shelf) g.position.set(0, F.y, F.z);
  };

  /* ---------- caps and hats: they sit where the others do ---------- */
  const seat = (g, B, shelf, dy = 0, tilt = -.1) => { if (!shelf) { g.position.set(0, B.Y(.955) + dy, .004); g.rotation.x = tilt; g.scale.setScalar(1.16); } };
  const OX = .079, OZ = .0968; // the round of the head
  const cap = (G, { B, M, D, shelf }) => {
    const g = new THREE.Group(); G.add(g);
    add(g, grid((u, v) => { const t = u * TAU, q = v * Math.PI / 2, r = Math.cos(q) ** .62, seam = 1 - .012 * Math.exp(-((((t * 6 / TAU + .5) % 1 - .5) / .05) ** 2)); return [OX * r * seam * Math.sin(t), -.004 + .086 * Math.sin(q) ** .92 * seam, OZ * r * seam * Math.cos(t) - .006 * v, u * 3, v]; }, 60, 18, true), M);
    add(g, grid((u, v) => { const t = u * TAU, r = 1 - .015 * Math.sin(v * Math.PI); return [OX * (r + .008) * Math.sin(t), -.006 + v * .016, OZ * (r + .008) * Math.cos(t)]; }, 48, 2, true), D);
    const bill = (dy, m) => add(g, grid((u, v) => { const t = lerp(-1.02, 1.02, u), w = Math.max(0, 1 - Math.abs(t / 1.02) ** 2.6) ** .6; return [OX * Math.sin(t) * (1 + .1 * v * w), -.001 + dy - .010 * v - .024 * Math.sin(t) ** 2 * v * 1.2, OZ * Math.cos(t) + .074 * v * w, u, v]; }, 30, 10), m);
    bill(.0022, M); bill(-.0012, D); tube(g, Array.from({ length: 13 }, (_, i) => { const u = i / 12, t = lerp(-1.02, 1.02, u), w = Math.max(0, 1 - Math.abs(t / 1.02) ** 2.6) ** .6; return [OX * Math.sin(t) * (1 + .1 * w), -.0105 - .0288 * Math.sin(t) ** 2, OZ * Math.cos(t) + .074 * w]; }), .0019, D, 30);
    ball(g, [0, .083, -.006], .006, D, .5); seat(g, B, shelf, .002, -.06);
  };
  const bucket = (G, { B, M, D, shelf }) => {
    const g = new THREE.Group(); G.add(g);
    add(g, grid((u, v) => { const t = u * TAU; let r, y; if (v < .42) { const k = v / .42; r = lerp(1.44, 1.03, k); y = lerp(-.027, .004, k ** .85) + .003 * Math.sin(3 * t) * (1 - k); } else if (v < .84) { const k = (v - .42) / .42; r = lerp(1.03, .9, k); y = .004 + .07 * k; } else { const k = (v - .84) / .16; r = .9 * Math.sqrt(1 - k * k * .9995); y = .074 + .006 * Math.sin(k * Math.PI / 2); } return [OX * r * Math.sin(t), y, OZ * r * Math.cos(t), u * 3, v]; }, 56, 44, true), M);
    for (const k of [.06, .16, .26]) loop(g, u => { const t = u * TAU, q = k / .42, r = lerp(1.44, 1.03, q) + .004; return [OX * r * Math.sin(t), lerp(-.027, .004, q ** .85) + .003 * Math.sin(3 * t) * (1 - q) + .001, OZ * r * Math.cos(t)]; }, .0008, D, 48, 4);
    seat(g, B, shelf, .01, -.13);
  };
  const beanie = (G, { B, M, D, shelf }) => {
    const g = new THREE.Group(); G.add(g); const rib = t => .0012 * Math.cos(t * 44);
    add(g, grid((u, v) => { const t = u * TAU, q = v * Math.PI / 2, r = Math.cos(q) ** .7, k = rib(t) / OX * (1 - v); return [OX * (r * 1.02 + k) * Math.sin(t), -.012 + .108 * Math.sin(q), OZ * (r * 1.02 + k) * Math.cos(t) - .012 * v * v, u * 3, v]; }, LITE ? 90 : 176, 18, true), M);
    add(g, grid((u, v) => { const t = u * TAU, e = .008 * Math.sin(v * Math.PI) ** .5, k = rib(t) * 1.3; return [(OX * 1.025 + e + k) * Math.sin(t), -.018 + v * .042, (OZ * 1.025 + e + k) * Math.cos(t)]; }, LITE ? 90 : 176, 7, true), M);
    seat(g, B, shelf, -.004, -.12);
  };

  /* ---------- necklaces: they lie on whatever is worn, never inside it ---------- */
  const q0 = new THREE.Vector3(), n0 = new THREE.Vector3();
  const onChest = (B, drop, off) => { const skin = skinOf(B), y = t => lerp(B.nY(.848), B.Y(drop), ((Math.cos(t) + 1) / 2) ** 3), raw = t => { const h = y(t), w = lerp(1.12, 1, smooth(B.Y(.83), B.Y(.8), h)), p = [Math.min(B.rx(h) * w, .043 * B.H) * Math.sin(t) * (.35 + .65 * smooth(B.Y(drop) - .02, B.nY(.83), h) + .25 * Math.sin(t) ** 2), h, B.cz(h) + B.rz(h) * Math.cos(t)]; for (let i = 0; skin && i < 4; i++) { const d = skin(...p, q0, n0); if (d === null) break; for (const [k, c] of ['x', 'y', 'z'].entries()) p[k] += n0[c] * (off - d); } return p; }, N = 48, P = Array.from({ length: N }, (_, i) => raw(i / N * TAU - Math.PI)); const c = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p)), true); return u => c.getPoint(((u % 1) + 1) % 1).toArray(); };
  const flatLoop = (w, h) => u => { const a = u * TAU - Math.PI, k = Math.cos(a); return [w * Math.sin(a) * (k > 0 ? 1 - .45 * k * k : 1), .12 - h * k * .5, 0].map((v, i, p) => i === 2 ? .012 - .27 * (p[1] - .02) : v); }; // on its sloping board
  const chain = (G, { B, item, ci, shelf, layer }) => { const m = metal(item.cols[ci]), f = shelf ? flatLoop(.062, .17) : onChest(B, .742, .0185 + (layer ? .02 : 0)); loop(G, f, u => .0011 + .0007 * Math.abs(Math.sin(u * TAU * 46)), m, LITE ? 180 : 380, 5); const p = f(.5); const z = p[2] + .002; add(G, grid((u, v) => { const a = u * TAU, r = v < .5 ? v * 2 : 1, d = v < .5 ? .0016 : lerp(.0016, -.0012, v * 2 - 1); return [p[0] + .0115 * r * Math.sin(a), p[1] - .013 + .0115 * r * Math.cos(a), z + d]; }, 26, 6, true), m); ball(G, [p[0], p[1] - .013, z + .002], .0042, flat(item.cols[ci][2], .12, .1), 1); };
  const pearls = (G, { B, item, ci, shelf, layer }) => { const f = shelf ? flatLoop(.058, .15) : onChest(B, .79, .0205 + (layer ? .02 : 0)), n = 46, m = flat(item.cols[ci][1], .2, .05); loop(G, f, u => .0009 + .0036 * Math.abs(Math.sin(u * Math.PI * n)) ** .6, m, n * (LITE ? 5 : 8), 7); };
  // earrings hang from the lobes
  const hoops = (G, { B, item, ci, shelf }) => { const m = metal(item.cols[ci]), L = face(B).lobe, R = .0165; for (const s of [-1, 1]) { const c = shelf ? [s * .028, .055, .012 - .27 * .035] : [s * (L[0] + .0035), B.Y(L[1]) - R - .002, L[2] * B.H / 1.72 + .004], w = shelf ? 0 : 1.15; loop(G, u => { const a = u * TAU; return [c[0] + s * R * Math.cos(a) * Math.cos(w) * -1 + (shelf ? 0 : s * .002 * (1 - Math.sin(a))), c[1] + R * Math.sin(a), c[2] + R * Math.cos(a) * Math.sin(w)]; }, .0019, m, 40, 8); ball(G, [c[0], c[1] + R + .001, c[2]], .0032, m); } };
  /* belt: over trousers, skirt or dress, and tucked in under any coat */
  const belt = (G, { B, M, D, shelf }) => {
    if (shelf) { const w = .034; add(G, grid((u, v) => { const a = u * 3.1 * TAU, r = .052 + .0042 * u * 3.1; return [r * Math.sin(a), v * w, r * Math.cos(a), u * 6, v]; }, 150, 3), M); buckle(G, [0, w / 2, .052 + .0042 * 3.1 + .001], 0); return; }
    const o = { ease: B.man ? .0195 : .0135, fy: B.waistY, flare: 0 }, y = v => B.waistY - .013 + v * .035, at = (v, t, k) => shellAt(B, y(v), t, o, k);
    add(G, grid((u, v) => { const t = u * TAU - Math.PI, e = Math.min(1, Math.min(v, 1 - v) * 9); return [...at(clamp(v * 1.1 - .05), t, .003 + .0032 * e).slice(0, 3), u * 8, v]; }, 80, 6, true), M);
    const t0 = .33, p = at(.5, 0, .0075), q = at(.5, .1, .0075); add(G, grid((u, v) => at(.12 + .76 * v, lerp(.05, t0, u), .0086), 8, 3), M); add(G, grid((u, v) => at(-.05 + 1.1 * v, lerp(.23, .27, u), .0102), 3, 3), D); buckle(G, p, Math.atan2(-(q[2] - p[2]), q[0] - p[0]));
  };
  function buckle(G, p, ry) { const g = new THREE.Group(); G.add(g); loop(g, u => { const a = u * TAU; return [.021 * pow(Math.cos(a), .45), .0215 * pow(Math.sin(a), .45), .002]; }, .0026, gold(), 44, 8); tube(g, [[-.02, 0, .003], [0, 0, .0052], [.022, 0, .0045]], .0017, gold(), 8); g.position.set(...p); g.rotation.y = ry; }
  const watch = (G, { B, M, item, ci, shelf }) => {
    const g = new THREE.Group(); G.add(g); const y0 = B.Y(.4855), r = shelf ? .0265 : B.ar(y0) + .0032, m = item.cols[ci][3] === 'silver' ? silver() : gold(), mark = o => (o.userData.arm = 1, o);
    mark(add(g, grid((u, v) => { const t = u * TAU, e = .0022 * Math.sin(v * Math.PI) ** .4; return [(r + e) * Math.sin(t), (v - .5) * .019, (r + e) * 1.08 * Math.cos(t), u * 4, v]; }, 44, 4, true), M));
    const face = (R, x, mat, h = .0006) => mark(add(g, grid((u, v) => { const a = u * TAU, k = Math.min(1, v * 1.4); return [x + (v > .72 ? -h * (v - .72) / .28 : 0), R * k * Math.cos(a), -R * k * Math.sin(a)]; }, 32, 7, true), mat));
    face(.0172, r + .0078, m, .007); face(.0148, r + .0082, flat(item.cols[ci][2], .3)); const hand = (a, l, w) => mark(add(g, grid((u, v) => [r + .0088, v * l * Math.cos(a) + (u - .5) * w * Math.sin(a), -(v * l * Math.sin(a)) + (u - .5) * w * Math.cos(a)], 1, 1), m)); hand(-1.02, .008, .0016); hand(1.05, .012, .0011); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; mark(add(g, grid((u, v) => { const l = .0115 + v * .002, w = (u - .5) * .0009; return [r + .0086, l * Math.cos(a) - w * Math.sin(a), -l * Math.sin(a) - w * Math.cos(a)]; }, 1, 1), m)); }
    if (shelf) { const k = new THREE.Group(); G.add(k); k.add(g); g.rotation.set(0, 0, Math.PI / 2); k.rotation.set(.95, 0, 0); k.position.y = .05; } else g.position.set(B.ax(y0), y0, B.az(y0));
  };

  /* ---------- more shoes ---------- */
  const hightop = (G, c) => { shoe(G, c, .006, { sole: '#f7f5ef', slab: .03, laces: true }); const { B, M, D } = c, white = flat('#ffffff', .8); for (const s of [-1, 1]) { add(G, grid((u, v) => { const y = lerp(.03, .152, v), a = u * TAU, r = B.lr(y) + .009 + .004 * smooth(.9, 1, v); return [s * B.lx(y) + r * Math.sin(a), y, B.lz(y) + r * (1.06 + .14 * (1 - v)) * Math.cos(a), u, y * 3]; }, 26, 10, true), M); for (let i = 0; i < 4; i++) { const y = .083 + i * .018, r = B.lr(y) + .0115; add(G, grid((u, v) => { const a = lerp(-.5, .5, u); return [s * B.lx(y) + r * Math.sin(a), y + (v - .5) * .005 + .008 * Math.abs(a), B.lz(y) + r * (1.06 + .14 * (1 - (y - .03) / .122)) * Math.cos(a)]; }, 8, 1), white); } const y = .098, r = B.lr(y) + .0105, a0 = s * 1.35; add(G, grid((u, v) => { const q = v * .014, b = u * TAU; return [s * B.lx(y) + s * r + s * .0012, y + q * Math.cos(b), B.lz(y) - .004 + q * Math.sin(b)]; }, 20, 2, true), D); } };
  const sandal = (G, c) => { const { B, M, heel } = c; for (const s of [-1, 1]) { foot(G, B, s, heel, .005, flat('#caa078', .6), { slab: .008 }); for (const [a, b] of [[.6, .68], [.72, .82]]) foot(G, B, s, heel, .0055, M, { s0: a, s1: b }); foot(G, B, s, heel, .006, M, { s0: .0, s1: .1, cut: () => .055 }); const y = heel * 0 + .083, r = B.lr(y) + .006; add(G, grid((u, v) => { const t = u * TAU; return [s * B.lx(y) + r * Math.sin(t), y + (v - .5) * .013, B.lz(y) + r * 1.1 * Math.cos(t)]; }, 26, 2, true), M); const h = add(G, new THREE.CylinderGeometry(.026, .02, heel + .006, 16), flat('#7a4d2c', .6)); h.position.set(s * B.lx(0) - .031 * s * .16 - .005 * s, -heel / 2 - .008, B.lz(0) - .03); } };

  /* ---------- more bags ---------- */
  const puff = (g, w, h, d, y, z, m, e = .5) => add(g, grid((u, v) => { const a = u * TAU, b = v * Math.PI, k = Math.sin(b) ** .38; return [w * pow(Math.sin(a), e) * k, y - h * pow(Math.cos(b), .62), z + d * pow(Math.cos(a), e) * k, u * 3, v]; }, 44, 24, true), m);
  const backpack = (G, { B, M, D, shelf, layer }) => {
    const g = new THREE.Group(); G.add(g); puff(g, .135, .2, .072, .2, 0, M); puff(g, .1, .075, .032, .12, -.07, M); add(g, grid((u, v) => { const t = lerp(-1.25, 1.25, u); return [.142 * Math.sin(t), .33 - .05 * v * v, -.078 * Math.cos(t) - .003 - .008 * v]; }, 24, 6), D); for (const s of [-1, 1]) { const b = add(g, new THREE.BoxGeometry(.018, .13, .004), D); b.position.set(s * .06, .225, -.078); const k = add(g, new THREE.BoxGeometry(.024, .018, .006), brass()); k.position.set(s * .06, .2, -.081); } tube(g, [[-.03, .392, .01], [-.025, .425, .01], [.025, .425, .01], [.03, .392, .01]], .0055, D, 14);
    if (shelf) { g.rotation.y = Math.PI; return; }
    const y = B.Y(.6), skin = skinOf(B), zb = B.cz(B.Y(.72)) - B.rz(B.Y(.72)); g.position.set(0, y, Math.min(zb, B.cz(B.Y(.66)) - B.rz(B.Y(.66))) - .072 - layer);
    for (const s of [-1, 1]) { const x = s * B.sw * .56, P = [[x * .62, y + .37, g.position.z + .05], [x * .86, B.Y(.835), -.06], [x, B.Y(.838), 0], [x * 1.02, B.Y(.8), .06], [x * 1.05, B.Y(.75), .09], [x * 1.25, B.Y(.69), .07], [x * 1.6, B.Y(.655), 0], [x * 1.3, y + .05, g.position.z + .07]].map((p, i) => { if (i && i < 7 && skin) for (let k = 0; k < 4; k++) { const d = skin(...p, q0, n0); if (d === null) break; for (const [j, c] of ['x', 'y', 'z'].entries()) p[j] += n0[c] * (.019 + layer - d); } return p; }); const c = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p))); add(G, grid((u, v) => { const p = c.getPoint(v), t = c.getTangent(v), n = new THREE.Vector3(1, 0, 0).addScaledVector(t, -t.x).normalize(), a = u * TAU, w = n.clone().cross(t); return p.addScaledVector(n, .017 * Math.cos(a)).addScaledVector(w, .004 * Math.sin(a)).toArray(); }, 12, 40, true), D); }
  };
  const sling = (G, { B, M, D, shelf, layer }) => { // a drawstring bucket on a long strap
    const g = new THREE.Group(); G.add(g); add(g, grid((u, v) => { const a = u * TAU, w = lerp(.088, .098, Math.sin(v * 2)) * (1 - .16 * smooth(.8, 1, v)) + .005 * Math.cos(a * 9) * smooth(.72, 1, v); return [w * Math.sin(a), v * .2, w * .74 * Math.cos(a), u * 3, v]; }, 60, 16, true), M); const f = add(g, new THREE.CylinderGeometry(.087, .087, .004, 28).scale(1, 1, .74), D); f.position.y = .002; loop(g, u => { const a = u * TAU; return [.0885 * Math.sin(a), .172, .068 * Math.cos(a)]; }, .0028, D, 40, 6); for (const s of [-1, 1]) tube(g, [[s * .008, .172, .068], [s * .014, .15, .076], [s * .012, .118, .077]], .0024, D, 10); for (const s of [-1, 1]) ball(g, [s * .012, .114, .077], .005, brass());
    if (shelf) { tube(g, [[-.088, .18, 0], [-.07, .3, 0], [0, .37, 0], [.07, .3, 0], [.088, .18, 0]], .0045, D, 30); return; }
    const o = { ease: .02 + layer, loose: .6 }, s = -1, p = shellAt(B, B.hipY + .02, s * .62, o, .055); g.position.set(p[0], B.hipY - .13, p[2]); g.rotation.y = s * .5; const at = (y, t, k = .004) => shellAt(B, y, t, o, k).slice(0, 3);
    tube(G, [[p[0] + .06, B.hipY + .05, p[2] + .05], at(B.waistY, s * .7), at(B.chestY - .03, s * .25, .012), at(B.Y(.79), .45), [B.sw * .5, B.Y(.832) + .012 + layer, -.012], at(B.Y(.77), 2.6), at(B.Y(.68), 3.5), at(B.waistY, -2.35), at(B.hipY + .05, -1.6, .012), [p[0] - .05, B.hipY + .05, p[2] - .07]], .0045, D, 90);
  };
  return { round: spectacles('round'), square: spectacles('square'), cateye: spectacles('cat'), aviator: spectacles('aviator'), cap, bucket, beanie, chain, pearls, hoops, belt, watch, hightop, sandal, backpack, sling };
}
// what small things rest on in the shop; the thing itself is drawn in place on it
export function standFor(slot, { add, grid, flat }) {
  const G = new THREE.Group(), pad = flat('#2a2430', .95), slope = (w, h) => { add(G, grid((u, v) => [(u - .5) * w, .004 + v * h, .006 - .27 * v * h], 2, 2), pad); add(G, grid((u, v) => [(.5 - u) * w, .004 + v * h, -.02 - .4 * v * h * (1 - v * .3)], 2, 2), pad); };
  if (slot === 'neck') { slope(.17, .235); return G; }
  if (slot === 'ears') { slope(.11, .1); return G; }
  if (slot === 'wrist') { const c = add(G, new THREE.CylinderGeometry(.024, .024, .06, 22).rotateZ(Math.PI / 2).translate(0, .05, 0), pad); add(G, new THREE.BoxGeometry(.05, .03, .045).translate(0, .015, 0), pad); return G; }
  return null;
}
