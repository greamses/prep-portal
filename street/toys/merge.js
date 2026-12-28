// Joins coloured parts into one shape. aMat holds roughness, metal, how much the toy's own colour shows, and glow.
import * as THREE from 'three';
export function mergeParts(parts, CELLS, PIC) {
  const P = [], N = [], U = [], C = [], M = [], L = [], I = [], c = new THREE.Color();
  for (const [g, col, o = {}] of parts) {
    const p = g.attributes.position, m = g.attributes.normal, u = g.attributes.uv, base = P.length / 3; c.set(col); const pic = o.pic === undefined ? PIC.white : typeof o.pic === 'number' ? o.pic : PIC[o.pic], cx = pic % CELLS, cy = CELLS - 1 - (pic / CELLS | 0);
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(m.getX(i), m.getY(i), m.getZ(i)); if (o.pic === undefined) U.push((cx + .5) / CELLS, (cy + .5) / CELLS); else U.push((cx + .02 + .96 * u.getX(i)) / CELLS, (cy + .02 + .96 * u.getY(i)) / CELLS); C.push(c.r, c.g, c.b); M.push(o.rough ?? .5, o.metal || 0, o.tint || 0, o.glow || 0); L.push(o.cell || 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) I.push(base + i);
  }
  const g = new THREE.BufferGeometry(), f = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); f('position', P, 3); f('normal', N, 3); f('uv', U, 2); f('color', C, 3); f('aMat', M, 4); f('aCell', L, 1); g.setIndex(I); return g;
}
