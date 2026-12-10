/* =========================================================================
   Mechanism: the human heart through one beat (the cardiac cycle).
   Driver variable theta = degrees of one heartbeat (360 = one beat).
   phi 0 = the pacemaker (SA node) fires and the atria start to squeeze.

   Five real phases, in their real order:
     atria squeeze -> all valves shut ("lub") -> ventricles pump -> all valves
     shut ("dub") -> ventricles fill.
   Their lengths come from seconds, not fixed slices: the squeezing part of a
   beat (systole) barely shortens when the heart speeds up, so the filling part
   (diastole) takes almost all the cut. bounds(state) works this out from the
   heart rate every frame, so the blue band shrinks as you exercise.

   Numbers are a typical resting adult's, rounded: 120 ml in a full left
   ventricle, about 70 ml pumped per beat, pressure peaking near 120 mmHg.
   Right side pressures are lower in life; only the left side is plotted.
   ========================================================================= */
import { HUES, clamp01, smooth, D2R } from '../kit.js';

// blood colours (biology's usual convention, kept apart from the four phase hues)
const POOR = '#6d5fd3';   // low in oxygen: violet
const RICH = '#c42a3c';   // rich in oxygen: crimson

const MIN_BPM = 60, MAX_BPM = 170;
const exOf = (s) => clamp01(((s.rate ?? 75) - MIN_BPM) / (MAX_BPM - MIN_BPM));

/* phase start angles from the heart rate (seconds -> degrees) */
function boundsOf(s) {
  const bpm = Math.max(40, s.rate ?? 75);
  const T = 60 / bpm;                       // seconds per beat
  const atria = 0.03 + 0.085 * T;           // atrial squeeze
  const sys = 0.1 + 0.33 * T;               // ventricle squeeze: valves-shut + pumping
  const ivc = 0.13 * sys, ej = 0.87 * sys;
  const ivr = 0.03 + 0.06 * T;              // relaxing with every valve shut
  const deg = 360 / T;
  const b1 = atria * deg, b2 = b1 + ivc * deg, b3 = b2 + ej * deg, b4 = Math.min(354, b3 + ivr * deg);
  return [0, b1, b2, b3, b4];
}
function where(phi, b) {
  for (let k = b.length - 1; k >= 0; k--) {
    if (phi >= b[k]) { const end = k + 1 < b.length ? b[k + 1] : 360; return [k, clamp01((phi - b[k]) / Math.max(1e-6, end - b[k]))]; }
  }
  return [0, 0];
}

/* left ventricle volume (ml) and pressure (mmHg) through the beat */
const EDV = 120;
const esv = (s) => 50 - 20 * exOf(s);                 // harder exercise empties it further
const PRE = EDV - 12;                                  // full before the atria top it up
function volume(phi, s) {
  const [k, u] = where(phi, boundsOf(s)), E = esv(s);
  if (k === 0) return PRE + (EDV - PRE) * smooth(0, 1, u);
  if (k === 1) return EDV;
  if (k === 2) return EDV - (EDV - E) * (1 - (1 - u) ** 2);   // fast at first, then slower
  if (k === 3) return E;
  return E + (PRE - E) * (1 - (1 - u) ** 3);                  // most of the filling comes early
}
function pressure(phi, s) {
  const [k, u] = where(phi, boundsOf(s)), ex = exOf(s);
  const dia = 80, amp = 40 + 25 * ex, end = dia + amp * Math.sin(Math.PI * 0.82);
  if (k === 0) return 4 + 6 * u;
  if (k === 1) return 10 + (dia - 10) * u * u;
  if (k === 2) return dia + amp * Math.sin(Math.PI * u * 0.82);
  if (k === 3) return 4 + (end - 4) * (1 - u) ** 2;
  return 3 + u;
}
/* how full the atria are, 0..1 */
function atriaFill(phi, b) {
  const [k, u] = where(phi, b);
  if (k === 0) return 0.55 * (1 - smooth(0, 1, u));
  if (k === 4) return 1 - 0.45 * (1 - (1 - u) ** 2);
  return clamp01((phi - b[1]) / Math.max(1, b[4] - b[1]));
}
/* valves, 0 shut .. 1 open */
function inletOpen(phi, b) {
  if (phi >= b[4]) return smooth(b[4], b[4] + 8, phi);
  if (phi < b[1]) return 1 - smooth(b[1] - 4, b[1], phi);
  return 0;
}
const outletOpen = (phi, b) => smooth(b[2], b[2] + 5, phi) * (1 - smooth(b[3] - 6, b[3], phi));

const C = { atria: HUES.ochre, shut: HUES.grey, pump: HUES.red, fill: HUES.blue };

export default {
  id: 'heart',
  meta: {
    pageTitle: 'How the Heart Pumps | Prep Portal',
    fig: 'Fig. 04',
    caption: 'Human heart · four chambers · four valves · cutaway',
    title: 'How the <em>heart</em> pumps blood',
    lede: 'Two pumps side by side, beating together. Four one-way valves keep the blood moving forward, and the sound of them snapping shut is the lub-dub you hear.',
    titleBlock: { title: 'Human heart', dwg: 'BIO-HRT-004', scale: 'NTS' },
    alt: 'Interactive 3D cutaway of the human heart pumping through one heartbeat',
    layout: 'sheet',
  },
  cycle: 360,
  start: 250,
  phases: [
    { name: 'Atria squeeze', nick: 'kick', list: 'Atria', short: 'ATRIA', key: 'Atria squeeze', color: C.atria,
      text: 'The pacemaker in the right atrium fires and both atria squeeze. The ventricles below are already mostly full, so this last push only tops them up, by about a tenth. The inlet valves are still open and the outlet valves shut.' },
    { name: 'Valves snap shut', nick: 'lub', list: 'Lub', short: 'LUB', key: 'Shut: lub', color: C.shut,
      text: 'The ventricles start to squeeze. Blood pushes back up and slams the tricuspid and mitral valves shut: that is the "lub". The outlet valves are still shut too, so for a moment the blood has nowhere to go and the pressure shoots up.' },
    { name: 'Ventricles pump', nick: 'push', list: 'Pump', short: 'PUMP', key: 'Pumped out', color: C.pump,
      text: 'Once the ventricles out-push the arteries, the pulmonary and aortic valves are forced open and blood rushes out. The right side sends it to the lungs to pick up oxygen; the left side sends it round the whole body. About 70 ml leaves each side.' },
    { name: 'Outlets snap shut', nick: 'dub', list: 'Dub', short: 'DUB', key: 'Shut: dub', color: C.shut,
      text: 'The ventricles relax and their pressure drops below the arteries. Blood starts to slip back, fills the little cups of the aortic and pulmonary valves and snaps them shut: the "dub". All four valves are shut while the pressure falls.' },
    { name: 'Ventricles fill', nick: 'fill', list: 'Fill', short: 'FILL', key: 'Filling', color: C.fill,
      text: 'Once the ventricles are softer than the atria, the inlet valves fall open and blood pours down. Most of the filling happens now, with no squeeze at all. Speed the heart up and this is the part that gets cut short.' },
  ],
  bounds: boundsOf,
  instances: { count: 1, label: 'Heart', short: 'Heart', offset: [0] },
  driver: {
    inputLabel: 'Exercise',
    inputHint: 'From sitting still to running hard. The heart beats faster and empties itself further each beat.',
    input: 0.14,
    target: (x) => MIN_BPM + (MAX_BPM - MIN_BPM) * x,
    inputFormat: (x) => `${Math.round(MIN_BPM + (MAX_BPM - MIN_BPM) * x)} beats/min`,
    inertia: 1.2,
    degPerSec: (bpm) => (bpm / 60) * 360,
  },
  speeds: [8, 4, 1],
  speed: 4,
  gauge: { max: 200, red: 170, minor: 5, major: 20, label: 'HEART · BPM', unit: 'bpm', value: (s) => s.rate, readout: (v) => Math.round(v) },
  plot: { label: 'Left ventricle: pressure vs volume', x: (phi, s) => (volume(phi, s) - 40) / 100, y: (phi, s) => pressure(phi, s),
    yUnit: 'mmHg', xTicks: ['40 ml', 'volume', '140 ml'], yMin: 130 },
  chart: {
    label: 'Heartbeat chart',
    note: 'Speed the heart up with Exercise and watch the blue filling band shrink: the squeezing hardly gets shorter.',
    markers: [{ at: 0, kind: 'spark' }, { at: (s) => boundsOf(s)[1], kind: 'tick' }, { at: (s) => boundsOf(s)[3], kind: 'tick' }],
  },
  layers: [{ key: 'wall', label: 'Heart wall', on: true }, { key: 'flow', label: 'Blood flow', on: true }],
  view: { target: [0.15, 0.45, 0], dir: [0.16, 0.58, 1], radius: 2.95, radiusCompact: 3.1, radiusFigure: 3.1, minDist: 5, maxDist: 30,
    box: [[-1.9, -2.1, -1.4], [2.3, 3.1, 1.1]] },
  compactCallouts: [1, 2, 3, 4, 11],

  build(kit, { state }) {
    const { THREE, part, ghost, ghostRings, toon, lineMat, ghostLine, stream, flash, scene } = kit;
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const root = new THREE.Group();
    scene.add(root);

    const tint = (hex, opacity) => toon(hex, { transparent: true, opacity, depthWrite: false, polygonOffset: false });
    const poorMat = tint(POOR, 0.26), richMat = tint(RICH, 0.24);
    const poorTube = tint(POOR, 0.2), richTube = tint(RICH, 0.18);
    const leafMat = toon('#dde3ec', { side: THREE.DoubleSide });
    const ringMat = new THREE.LineBasicMaterial({ color: 0x161b26, transparent: true, opacity: 0.4 });

    /* an ellipsoid chamber: translucent blood + three thin ink loops so the shape reads */
    function loops(rx, ry, rz, yOff = 0) {
      const g = new THREE.Group(), N = 56;
      const ring = (f) => { const pts = []; for (let k = 0; k <= N; k++) pts.push(f(k / N * Math.PI * 2)); return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat); };
      g.add(ring((a) => V3(Math.cos(a) * rx, yOff, Math.sin(a) * rz)));
      g.add(ring((a) => V3(Math.cos(a) * rx, yOff + Math.sin(a) * ry, 0)));
      g.add(ring((a) => V3(0, yOff + Math.sin(a) * ry, Math.cos(a) * rz)));
      return g;
    }
    function chamber(r, mat, hang = 0) {
      const g = new THREE.Group();
      const yOff = -hang * r[1];
      g.add(part(new THREE.SphereGeometry(1, 40, 28).scale(r[0], r[1], r[2]).translate(0, yOff, 0), mat, { edges: false, outline: false }));
      g.add(loops(r[0], r[1], r[2], yOff));
      return g;
    }

    /* ---------- the four chambers ---------- */
    const RA = chamber([0.58, 0.55, 0.5], poorMat); RA.position.set(-1.05, 0.85, 0.15); root.add(RA);
    const LA = chamber([0.55, 0.45, 0.48], richMat); LA.position.set(0.9, 1.05, -0.45); root.add(LA);
    // ventricles hang from their base (where the valves are), so they shrink up towards it
    const RV = chamber([0.62, 0.95, 0.5], poorMat, 0.85); RV.position.set(-0.55, 0.15, 0.35); RV.rotation.z = 0.25; root.add(RV);
    const LV = chamber([0.62, 1.2, 0.62], richMat, 0.85); LV.position.set(0.55, 0.2, -0.1); LV.rotation.z = 0.4; root.add(LV);

    /* ---------- the wall: septum + the outline of the whole heart (hidden lines) ---------- */
    const wall = new THREE.Group();
    root.add(wall);
    const septum = ghost(new THREE.BoxGeometry(0.08, 1.45, 0.95));
    septum.position.set(0.14, -0.5, 0.12); septum.rotation.z = 0.33;
    wall.add(septum);
    {
      const N = 72, cx = 0.15, cy = -0.15, rx = 1.85, ry = 1.75, rz = 1.15, tilt = 0.32;
      const rot = (p) => { const c = Math.cos(tilt), s = Math.sin(tilt); return V3(cx + p.x * c - p.y * s, cy + p.x * s + p.y * c, p.z); };
      const add = (f) => { const pts = []; for (let k = 0; k <= N; k++) pts.push(rot(f(k / N * Math.PI * 2))); const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ghostLine); l.computeLineDistances(); wall.add(l); };
      add((a) => V3(Math.cos(a) * rx, Math.sin(a) * ry, 0));
      add((a) => V3(0, Math.sin(a) * ry, Math.cos(a) * rz));
      add((a) => V3(Math.cos(a) * rx, -0.6, Math.sin(a) * rz * 0.95));
    }

    /* ---------- vessels ---------- */
    const vessel = (pts, r, mat, rings = 5) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      root.add(part(new THREE.TubeGeometry(curve, 64, r, 18), mat, { edges: false, outline: false }));
      root.add(ghostRings(curve, r, rings));
      return curve;
    };
    const svc = vessel([V3(-1.2, 3.0, 0.05), V3(-1.15, 2.0, 0.1), V3(-1.1, 1.3, 0.15)], 0.2, poorTube, 4);
    const ivc = vessel([V3(-1.15, -2.05, -0.45), V3(-1.15, -0.6, -0.45), V3(-1.1, 0.4, -0.05)], 0.2, poorTube, 4);
    const aortaPts = [V3(0.05, 0.42, 0.05), V3(-0.15, 1.2, 0.12), V3(-0.2, 2.1, 0.0), V3(0.2, 2.72, -0.45), V3(0.95, 2.5, -1.0), V3(1.25, 1.5, -1.2), V3(1.25, 0, -1.2), V3(1.2, -1.95, -1.15)];
    const aorta = vessel(aortaPts, 0.21, richTube, 8);
    const trunkPts = [V3(0.2, 0.62, 0.6), V3(0.4, 1.3, 0.55), V3(0.55, 1.85, 0.1)];
    const paL = vessel([...trunkPts, V3(1.2, 2.0, -0.2), V3(1.95, 1.95, -0.3)], 0.19, poorTube, 6);
    const paRPts = [V3(0.55, 1.85, 0.1), V3(0.0, 1.9, -0.45), V3(-0.9, 1.92, -0.6), V3(-1.75, 1.85, -0.6)];
    const paR = vessel(paRPts, 0.16, poorTube, 4);
    const conus = vessel([V3(-0.3, 0.05, 0.45), V3(-0.05, 0.35, 0.55), V3(0.2, 0.62, 0.6)], 0.17, poorTube, 2);   // RV outflow
    const pvA = vessel([V3(2.15, 1.3, -0.7), V3(1.6, 1.15, -0.55), V3(1.3, 1.1, -0.5)], 0.1, richTube, 3);
    const pvB = vessel([V3(2.15, 0.85, -0.6), V3(1.6, 0.9, -0.5), V3(1.3, 0.95, -0.45)], 0.1, richTube, 3);
    const pvC = vessel([V3(-1.0, 1.35, -1.25), V3(-0.2, 1.2, -1.0), V3(0.5, 1.1, -0.75)], 0.1, richTube, 3);
    const pvD = vessel([V3(-1.0, 0.95, -1.2), V3(-0.2, 1.0, -0.95), V3(0.5, 1.0, -0.7)], 0.1, richTube, 3);

    /* ---------- the four valves: a ring and leaflets hinged at the ring ----------
       local -Y is the way blood goes through; leaflets fold that way to open */
    function valve(pos, dir, r, cusps) {
      const g = new THREE.Group();
      g.position.copy(pos);
      g.quaternion.setFromUnitVectors(V3(0, -1, 0), dir.clone().normalize());
      root.add(g);
      g.add(kit.inkRing(r, 0, lineMat, 40));
      const leaves = [];
      for (let k = 0; k < cusps; k++) {
        const a0 = k / cusps * Math.PI * 2 + 0.04, a1 = (k + 1) / cusps * Math.PI * 2 - 0.04, am = (a0 + a1) / 2;
        const m = V3(r * Math.cos(am), 0, r * Math.sin(am));
        const t = V3(-Math.sin(am), 0, Math.cos(am)), n = V3(-Math.cos(am), 0, -Math.sin(am));
        const hinge = new THREE.Group();
        hinge.position.copy(m);
        hinge.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, V3(0, 1, 0), n));
        g.add(hinge);
        const local = (p) => { const d = p.clone().sub(m); return V3(d.dot(t), 0, d.dot(n)); };
        const pts = [local(V3(0, 0, 0))];
        for (let j = 0; j <= 8; j++) { const a = a0 + (a1 - a0) * j / 8; pts.push(local(V3(r * Math.cos(a), 0, r * Math.sin(a)))); }
        const pos2 = [];
        for (let j = 1; j < pts.length - 1; j++) pos2.push(...pts[0].toArray(), ...pts[j].toArray(), ...pts[j + 1].toArray());
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos2, 3));
        geo.computeVertexNormals();
        const leaf = part(geo, leafMat, { edges: 1, outline: false });
        hinge.add(leaf);
        leaves.push(leaf);
      }
      return { g, set(open) { for (const l of leaves) l.rotation.x = open * 72 * D2R; } };
    }
    const tricuspid = valve(V3(-0.75, 0.3, 0.3), V3(0.3, -1, 0.1), 0.3, 3);
    const mitral = valve(V3(0.66, 0.47, -0.25), V3(-0.12, -1, 0.12), 0.28, 2);
    const pulmonary = valve(V3(0.2, 0.62, 0.6), V3(0.25, 1, -0.05), 0.19, 3);
    const aortic = valve(V3(0.05, 0.42, 0.05), V3(-0.22, 1, 0.08), 0.2, 3);

    /* ---------- electrics: the pacemaker (SA node) and the AV node ---------- */
    const SA = V3(-0.82, 1.32, 0.42), AV = V3(-0.12, 0.3, 0.32);
    const saDot = part(new THREE.SphereGeometry(0.06, 16, 12), toon('#f6c64a'), { edges: false }); saDot.position.copy(SA); root.add(saDot);
    const avDot = part(new THREE.SphereGeometry(0.05, 16, 12), toon('#f6c64a'), { edges: false }); avDot.position.copy(AV); root.add(avDot);
    const saFlash = flash(); saFlash.position.copy(SA); root.add(saFlash);
    const avFlash = flash(); avFlash.position.copy(AV); root.add(avFlash);

    /* ---------- blood flow ---------- */
    const flow = new THREE.Group();
    root.add(flow);
    const cPoor = new THREE.Color(POOR), cRich = new THREE.Color(RICH);
    const S = (pts, col, count) => stream(pts, col, { parent: flow, count, size: 7 });
    const venous = [
      S([...svc.getPoints(8), V3(-1.05, 0.85, 0.15)], cPoor, 16),
      S([...ivc.getPoints(10), V3(-1.05, 0.85, 0.15)], cPoor, 18),
      S([...pvA.getPoints(6), V3(0.9, 1.05, -0.45)], cRich, 8),
      S([...pvB.getPoints(6), V3(0.9, 1.05, -0.45)], cRich, 8),
      S([...pvC.getPoints(8), V3(0.9, 1.05, -0.45)], cRich, 10),
      S([...pvD.getPoints(8), V3(0.9, 1.05, -0.45)], cRich, 10),
    ];
    const inlet = [
      S([V3(-1.1, 0.95, 0.2), V3(-0.9, 0.55, 0.25), V3(-0.75, 0.3, 0.3), V3(-0.55, -0.2, 0.38), V3(-0.4, -0.75, 0.4)], cPoor, 22),
      S([V3(0.9, 1.0, -0.45), V3(0.72, 0.65, -0.32), V3(0.66, 0.47, -0.25), V3(0.72, -0.2, -0.15), V3(0.85, -0.95, -0.1)], cRich, 22),
    ];
    const outlet = [
      S([V3(-0.35, -0.65, 0.42), V3(-0.3, 0.05, 0.45), ...conus.getPoints(6).slice(1), ...paL.getPoints(24).slice(1)], cPoor, 34),
      S([V3(-0.35, -0.65, 0.42), V3(-0.3, 0.05, 0.45), ...conus.getPoints(6).slice(1), ...trunkPts.slice(1), ...paR.getPoints(16).slice(1)], cPoor, 30),
      S([V3(0.8, -0.85, -0.05), V3(0.35, -0.1, 0.0), ...aorta.getPoints(40)], cRich, 52),
    ];
    let inFlow = 0, outFlow = 0;

    /* ---------- pose: everything from the beat angle ---------- */
    let lastTheta = state.theta;
    function pose(theta, dt, s) {
      const dTheta = theta - lastTheta;
      lastTheta = theta;
      const step = Math.abs(dTheta) < 180 ? Math.max(0, dTheta) : 0;
      const phi = s.phi[0];
      const b = boundsOf(s);

      // ventricles: size from the left ventricle's volume (both sides pump the same amount)
      const v = volume(phi, s);
      const kv = 0.68 + 0.32 * clamp01((v - 40) / 80);
      RV.scale.set(kv, 0.78 + 0.22 * kv, kv);
      LV.scale.set(kv, 0.78 + 0.22 * kv, kv);
      const ka = 0.8 + 0.24 * atriaFill(phi, b);
      RA.scale.setScalar(ka);
      LA.scale.setScalar(ka);

      const io = inletOpen(phi, b), oo = outletOpen(phi, b);
      tricuspid.set(io); mitral.set(io);
      pulmonary.set(oo); aortic.set(oo);

      // the pacemaker fires at the start of the beat; the AV node passes it on at the end of the atrial squeeze
      const pulse = (c, w) => { const d = Math.abs(phi - c); return d < w ? 1 - d / w : 0; };
      const sa = Math.max(pulse(0, 14), pulse(360, 14));
      saFlash.scale.setScalar(0.001 + 0.55 * sa);
      avFlash.scale.setScalar(0.001 + 0.45 * pulse(b[1] - 6, 12));

      // blood moves only as the beat moves forward (never with wall time)
      inFlow += (io - inFlow) * Math.min(1, dt * 10);
      outFlow += (oo - outFlow) * Math.min(1, dt * 10);
      for (const st of venous) st.advance(step * 0.0022);
      for (const st of inlet) { st.advance(step * 0.006 * io); st.mat.opacity = 0.95 * inFlow; }
      for (const st of outlet) { st.advance(step * 0.0075 * oo); st.mat.opacity = 0.95 * outFlow; }
    }

    const shut = 'shut', open = { text: 'open', cls: 'on' };
    return {
      root,
      pose,
      setLayer(key, on) {
        if (key === 'wall') wall.visible = on;
        if (key === 'flow') flow.visible = on;
      },
      callouts: [
        { n: 1, name: 'Right atrium', at: (v) => RA.localToWorld(v.set(-0.45, 0.25, 0.2)) },
        { n: 2, name: 'Left atrium', at: (v) => LA.localToWorld(v.set(0.4, 0.25, 0.2)) },
        { n: 3, name: 'Right ventricle', at: (v) => RV.localToWorld(v.set(-0.45, -0.9, 0.25)) },
        { n: 4, name: 'Left ventricle', at: (v) => LV.localToWorld(v.set(0.4, -1.3, 0.3)) },
        { n: 5, name: 'Tricuspid valve', at: (v) => tricuspid.g.localToWorld(v.set(-0.3, 0, 0)) },
        { n: 6, name: 'Mitral valve', at: (v) => mitral.g.localToWorld(v.set(0.28, 0, 0)) },
        { n: 7, name: 'Pulmonary valve', at: (v) => pulmonary.g.localToWorld(v.set(0.19, 0, 0)) },
        { n: 8, name: 'Aortic valve', at: (v) => aortic.g.localToWorld(v.set(-0.2, 0, 0)) },
        { n: 9, name: 'Vena cava (from the body)', at: (v) => svc.getPointAt(0.25, v) },
        { n: 10, name: 'Pulmonary artery (to the lungs)', at: (v) => paL.getPointAt(0.85, v) },
        { n: 11, name: 'Aorta (to the body)', at: (v) => aorta.getPointAt(0.3, v) },
        { n: 12, name: 'Pulmonary veins (from the lungs)', at: (v) => pvA.getPointAt(0.3, v) },
        { n: 13, name: 'SA node (pacemaker)', at: (v) => v.copy(SA) },
        { n: 14, name: 'Septum', at: (v) => septum.localToWorld(v.set(0, -0.35, 0.45)) },
      ],
      readouts: [
        { label: 'Inlet valves', value: ({ phi, s }) => (inletOpen(phi, boundsOf(s)) > 0.5 ? open : shut) },
        { label: 'Outlet valves', value: ({ phi, s }) => (outletOpen(phi, boundsOf(s)) > 0.5 ? open : shut) },
        { label: 'Left ventricle', value: ({ phi, s }) => { const p = pressure(phi, s); return { text: `${Math.round(volume(phi, s))} ml · ${Math.round(p)} mmHg`, cls: p > 90 ? 'hot' : '' }; } },
        { label: 'Heart sound', value: ({ phi, s }) => { const b = boundsOf(s); if (phi >= b[1] - 2 && phi < b[1] + 22) return { text: 'lub', cls: 'on' }; if (phi >= b[3] && phi < b[3] + 22) return { text: 'dub', cls: 'on' }; return 'quiet'; } },
        { label: 'Pumped each minute', value: ({ s }) => `${((s.rate ?? 75) * (EDV - esv(s)) / 1000).toFixed(1)} litres` },
      ],
    };
  },
};
