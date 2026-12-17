/* What the tools look like. Each is built with its working tip at the origin, standing up along
   y; how it is held (leaning) is LEAN's to say. One unit is a centimetre. */
import { extrude } from "./solid.js";

export const LEAN = { screwdriver: [0, -0.42], folder: [0.3, -0.75] };

/* k: { B, scene, V, mat, group, fit, box, cyl, tube } */
export function createTools(k) {
  const { B, scene, V, mat, group, fit, box, cyl, tube } = k;
  const steel = () => mat("#dfe3e8", { metal: 0.7, rough: 0.22 }), dark = () => mat("#4b4e54", { metal: 0.85, rough: 0.42 }), black = () => mat("#1b1b1f", { rough: 0.45 }), rubber = () => mat("#232427", { rough: 0.78 }), red = () => mat("#d62828", { rough: 0.3 });
  /* a solid turned and carved out of rings: rows of [y, radius, carve]; carve cuts flutes (or a cross, or a hexagon) into the circle */
  const CARVE = {
    flutes: (a) => 0.5 + 0.5 * Math.cos(a * 6), cross: (a) => Math.abs(Math.sin(a * 2)) ** 0.6,
    hex: (a) => 1 - Math.cos(Math.PI / 6) / Math.cos((a % (Math.PI / 3)) - Math.PI / 6),
  };
  function loft(rows, material, parent, kind = "flutes", n = 48) {
    const paths = rows.map(([y, r, c = 0]) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, q = Math.max(0.002, r * (1 - c * CARVE[kind](a))); return V(Math.cos(a) * q, y, Math.sin(a) * q); }));
    return fit(B.MeshBuilder.CreateRibbon("loft", { pathArray: paths, closePath: true, sideOrientation: B.Mesh.DOUBLESIDE }, scene), material, parent, V(0, 0, 0));
  }
  /* a flat shape stood up in the x-y plane, `thick` through */
  function plate(pts, holes, thick, material, parent) { const m = fit(extrude(B, scene, "plate", pts, holes, thick), material, parent, V(0, 0, thick / 2)); m.rotation.x = -Math.PI / 2; return m; }
  const round = (x, y, r, n = 28) => Array.from({ length: n }, (_, i) => { const a = (Math.PI * 2 * i) / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
  const smooth = (pts) => { const c = B.Curve3.CreateCatmullRomSpline(pts.map(([x, y]) => V(x, y, 0)), 6, true).getPoints().map((p) => [p.x, p.y]).filter((p, i, l) => Math.hypot(p[0] - l[(i || l.length) - 1][0], p[1] - l[(i || l.length) - 1][1]) > 0.03); return c; };

  return {
    knife(p) { // a snap-off knife: its blade is a row of slanted pieces
      const g = group("knife", p); g.rotation.z = -0.6; g.rotation.y = 0.5;
      plate([[-0.32, 0.5], [0.32, -0.02], [0.32, 2.6], [-0.32, 2.6]], [], 0.06, steel(), g);
      for (let i = 1; i < 4; i++) { const l = box(0.74, 0.03, 0.07, V(0, 0.3 + i * 0.58, 0), mat("#7d858e", { metal: 0.8, rough: 0.4 }), g); l.rotation.z = -0.68; }
      box(0.8, 0.5, 0.42, V(0, 2.2, 0), steel(), g); box(0.92, 5.4, 0.5, V(0, 5, 0), mat("#f2b705", { rough: 0.45 }), g);
      box(0.5, 4.4, 0.54, V(0, 5.2, 0), black(), g); box(0.6, 0.9, 0.7, V(0, 4.2, 0), mat("#e8590c", { rough: 0.4 }), g);
      for (let i = 0; i < 5; i++) box(0.96, 0.08, 0.56, V(0, 2.8 + i * 0.2, 0), black(), g);
    },
    pencil(p) {
      const g = group("pencil", p); g.rotation.z = -0.62; g.rotation.y = 0.5;
      cyl(0.05, 0.35, V(0, 0.17, 0), black(), g, null, 0.2, 12); cyl(0.2, 0.75, V(0, 0.72, 0), mat("#e3bd84", { rough: 0.7 }), g, null, 0.58, 24);
      cyl(0.6, 5.6, V(0, 3.9, 0), mat("#f2b705", { rough: 0.3 }), g, null, undefined, 6); cyl(0.6, 0.5, V(0, 6.95, 0), steel(), g); cyl(0.56, 0.6, V(0, 7.5, 0), mat("#f08ca0", { rough: 0.8 }), g);
    },
    marker(p) {
      const g = group("marker", p); g.rotation.z = -0.62; g.rotation.y = 0.5;
      cyl(0.14, 0.4, V(0, 0.2, 0), mat("#e8590c", { rough: 0.8 }), g, null, 0.3, 16); cyl(0.42, 0.6, V(0, 0.68, 0), black(), g, null, 0.8, 24);
      cyl(0.95, 4.6, V(0, 3.25, 0), mat("#f8f9fa", { rough: 0.35 }), g); cyl(0.97, 1.9, V(0, 3.4, 0), mat("#e8590c", { rough: 0.4 }), g); cyl(0.95, 0.5, V(0, 5.8, 0), mat("#e8590c", { rough: 0.35 }), g, null, 0.8);
    },
    compass(p) {
      const g = group("compass", p);
      for (const s of [-1, 1]) { const l = group("leg", g, V(s * 1.3, 0, 0)); l.rotation.z = s * 0.22; cyl(0.34, 5, V(0, 3.2, 0), steel(), l, null, 0.46); if (s > 0) cyl(0.04, 0.8, V(0, 0.4, 0), mat("#f2b705", { rough: 0.5 }), l, null, 0.5, 8); else cyl(0.02, 0.8, V(0, 0.4, 0), steel(), l, null, 0.2, 8); }
      cyl(0.95, 0.6, V(0, 5.9, 0), mat("#1c6fd1", { rough: 0.35 }), g); cyl(0.4, 1.3, V(0, 6.8, 0), steel(), g);
    },
    eraser(p) { const g = group("eraser", p); g.rotation.z = -0.35; box(1.5, 1.1, 1, V(0, 0.6, 0), mat("#f8f9fa", { rough: 0.85 }), g); box(1.56, 2.2, 1.06, V(0, 2.2, 0), mat("#1c6fd1", { rough: 0.5 }), g); box(1.58, 0.3, 1.08, V(0, 1.6, 0), mat("#f8f9fa", { rough: 0.6 }), g); },
    tape(p) { // a steel tape: a fat case with a rubber grip, a yellow blade and its hook
      const g = group("tape", p);
      plate(smooth([[0.1, 0.15], [2.5, 0.15], [2.85, 0.6], [2.8, 2], [2, 2.85], [0.8, 2.85], [0, 2], [-0.05, 0.6]]), [], 1.3, mat("#f2b705", { rough: 0.35 }), g); plate(smooth([[0.6, 0.6], [2.2, 0.6], [2.4, 1.6], [1.4, 2.4], [0.4, 1.6]]), [], 1.36, rubber(), g); plate(round(1.4, 1.5, 0.55), [], 1.4, steel(), g);
      box(1.7, 0.05, 0.85, V(-0.75, 0.3, 0), mat("#ffe066", { rough: 0.35 }), g); box(0.07, 0.5, 0.9, V(-1.6, 0.12, 0), steel(), g);
      for (let i = 0; i < 8; i++) box(0.03, 0.055, i % 4 ? 0.25 : 0.5, V(-1.4 + i * 0.18, 0.3, -0.18), black(), g);
    },
    scissors(p) { // two blades crossed on a rivet, and moulded handles
      const g = group("scissors", p); g.rotation.z = -0.5;
      for (const s of [-1, 1]) {
        const a = group("arm", g, V(0, 3.1, s * 0.05)); a.rotation.z = s * 0.13;
        plate([[s * 0.03, -3.2], [s * 0.36, -1.6], [s * 0.42, 0], [s * 0.3, 0.7], [-s * 0.3, 0.7], [-s * 0.22, -0.2], [-s * 0.06, -1.6]], [], 0.08, steel(), a);
        const m = -s * 0.75;
        plate(round(m, 2.35, s > 0 ? 0.95 : 0.85), [round(m, 2.35, s > 0 ? 0.6 : 0.52)], 0.36, red(), a); plate([[-0.34, 0.5], [0.34, 0.5], [m + 0.4, 1.68], [m - 0.4, 1.68]], [], 0.34, red(), a);
      }
      const c = cyl(0.46, 0.28, V(0, 3.1, 0), dark(), g); c.rotation.x = Math.PI / 2; box(0.34, 0.05, 0.3, V(0, 3.1, 0), steel(), g);
    },
    punch(p) { // a wad punch: a hollow steel cutter in a turned wooden handle
      const g = group("punch", p);
      loft([[0, 0.17], [0.25, 0.22], [0.9, 0.24], [1.1, 0.3], [2, 0.3]], steel(), g); cyl(0.26, 0.02, V(0, 0.01, 0), black(), g);
      loft([[1.9, 0.4], [1.95, 0.44], [2.5, 0.44], [2.55, 0.4]], mat("#c9a03a", { metal: 0.9, rough: 0.3 }), g);
      loft([[2.5, 0.4], [2.8, 0.46], [3.4, 0.5], [4.2, 0.62], [5, 0.72], [5.6, 0.7], [6, 0.5], [6.15, 0.02]], mat("#b5793c", { rough: 0.38 }), g);
    },
    glue(p) { // a hot glue gun
      const g = group("glue", p); g.rotation.z = -0.75;
      loft([[0, 0.05], [0.15, 0.09], [0.5, 0.24], [0.7, 0.3], [0.9, 0.3]], mat("#d9a441", { metal: 0.9, rough: 0.28 }), g); loft([[0.85, 0.34], [1, 0.46], [1.55, 0.5], [1.6, 0.4]], mat("#e8590c", { rough: 0.6 }), g);
      plate(smooth([[-0.62, 1.6], [0.62, 1.6], [0.7, 2.7], [1.5, 3.1], [3.6, 3.4], [3.9, 4.3], [3.5, 4.7], [1.2, 4.6], [0.65, 5.2], [0.5, 5.9], [-0.5, 5.9], [-0.7, 4]]), [], 1.05, mat("#0b7285", { rough: 0.42 }), g);
      plate(smooth([[1.6, 3.45], [3.4, 3.65], [3.5, 4.35], [1.6, 4.25]]), [], 1.12, rubber(), g);
      plate(smooth([[0.72, 2.6], [1.2, 2.55], [1.45, 2.95], [1.1, 3.15], [0.7, 3]]), [], 0.5, red(), g);
      cyl(0.6, 1.9, V(0, 6.6, 0), mat("#fff3d6", { rough: 0.15, alpha: 0.85 }), g);
      for (let i = 0; i < 4; i++) box(0.7, 0.07, 1.08, V(0, 2.2 + i * 0.22, 0), black(), g);
    },
    mask(p) { // a roll of masking tape on its cardboard core, the end of it hanging down
      const g = group("mask", p), cream = mat("#e6d19a", { rough: 0.92 });
      plate(round(1.9, 3.3, 2.2, 48), [round(1.9, 3.3, 1.42, 40)], 1.7, cream, g); plate(round(1.9, 3.3, 1.44, 40), [round(1.9, 3.3, 1.28, 40)], 1.74, mat("#a97c50", { rough: 0.9 }), g);
      for (const r of [1.65, 1.9, 2.08]) plate(round(1.9, 3.3, r + 0.02, 48), [round(1.9, 3.3, r, 48)], 1.72, mat("#cdb57a", { rough: 0.95 }), g);
      plate([[0, 0], [0.05, 0], [-0.22, 3.3], [-0.3, 3.3]], [], 1.7, cream, g);
    },
    clear(p) { // cellotape in a hand dispenser with steel teeth
      const g = group("clear", p), film = mat("#f3e9bd", { rough: 0.06, alpha: 0.5 });
      plate(round(2.3, 3.3, 1.75, 48), [round(2.3, 3.3, 1.15, 40)], 1.7, film, g); plate(round(2.3, 3.3, 1.17, 40), [round(2.3, 3.3, 1, 40)], 1.74, mat("#f8f9fa", { rough: 0.5 }), g);
      for (const s of [-1, 1]) { const q = group("cheek", g, V(0, 0, s * 0.98)); plate(smooth([[0.35, 0.7], [1.2, 0.95], [2.6, 1.2], [4.2, 2], [4.5, 3.6], [3.6, 5.1], [2, 5.3], [0.9, 4.4], [0.5, 2.6]]), [round(2.3, 3.3, 0.8, 30)], 0.14, red(), q); }
      plate([[0.3, 0.6], [1.3, 0.85], [1.3, 1], [0.3, 0.78]], [], 2.06, red(), g);
      for (let i = 0; i < 9; i++) box(0.22, 0.05, 0.12, V(0.2, 0.68, -0.8 + i * 0.2), steel(), g);
      plate([[0, 0], [0.04, 0], [0.62, 2.7], [0.55, 2.75]], [], 1.7, film, g);
    },
    meter(p) { // a multimeter's red probe, with the meter itself on its leads behind it
      const g = group("meter", p), probe = group("probe", g); probe.rotation.z = -0.5;
      loft([[0, 0.02], [0.2, 0.07], [1.1, 0.08]], steel(), probe); loft([[1, 0.2], [1.1, 0.32], [1.3, 0.32], [1.4, 0.22], [1.7, 0.26], [4.6, 0.3], [5, 0.16]], red(), probe);
      const body = group("body", g, V(5.2, 2.6, 0.6));
      box(3.4, 5.4, 1, V(0, 0, 0), mat("#f2b705", { rough: 0.6 }), body); box(2.9, 4.9, 0.1, V(0, 0, -0.5), mat("#2b2d31", { rough: 0.6 }), body); box(2.4, 1.3, 0.1, V(0, 1.5, -0.56), mat("#b9c7a4", { rough: 0.3 }), body);
      const knob = cyl(1.5, 0.3, V(0, -0.6, -0.65), black(), body); knob.rotation.x = Math.PI / 2; box(0.12, 0.6, 0.06, V(0, -0.35, -0.83), mat("#f8f9fa"), body);
      for (const [x, m] of [[-0.7, black()], [0.7, red()]]) cyl(0.4, 0.2, V(x, -2.1, -0.58), m, body).rotation.x = Math.PI / 2;
      tube(B.Curve3.CreateCatmullRomSpline([V(2.35, 4.35, 0), V(3, 5.4, 0), V(4.4, 5.6, -0.4), V(5.2, 2, -1.2), V(5.9, 0.5, -0.1)], 10).getPoints(), 0.12, red(), g, null, 10);
    },
    screwdriver(p) { // a cross-head driver: blackened tip, polished shank, a six-sided bolster, and a fluted handle you can see the shank through
      const g = group("driver", p);
      loft([[0, 0.02], [0.03, 0.05, 0.25], [0.16, 0.11, 0.5], [0.36, 0.17, 0.52], [0.5, 0.185, 0.4], [0.66, 0.18, 0], [0.95, 0.18, 0]], dark(), g, "cross", 64);
      loft([[0.95, 0.18], [0.98, 0.17], [4.85, 0.17]], steel(), g, "flutes", 28);
      loft([[4.45, 0.17, 0], [4.5, 0.3, 1], [4.95, 0.3, 1], [5, 0.17, 0]], steel(), g, "hex", 48);
      loft([[4.9, 0.3], [4.95, 0.36], [5.3, 0.36], [5.34, 0.3]], steel(), g); // the ferrule
      cyl(0.3, 2.9, V(0, 6.6, 0), dark(), g); // the tang, inside
      loft([[5.2, 0.34, 0], [5.3, 0.5, 0], [5.48, 0.6, 0], [5.68, 0.58, 0], [5.95, 0.42, 0.02], [6.3, 0.46, 0.08], [6.8, 0.6, 0.17], [7.5, 0.7, 0.2], [8.4, 0.7, 0.2], [8.95, 0.66, 0.14], [9.2, 0.6, 0.02]], mat("#c81e1e", { rough: 0.07, alpha: 0.86 }), g, "flutes", 72);
      loft([[9.14, 0.585], [9.2, 0.62], [9.45, 0.6], [9.7, 0.48], [9.82, 0.26], [9.85, 0.01]], rubber(), g);
      loft([[6.02, 0.435], [6.04, 0.455], [6.16, 0.455], [6.18, 0.435]], mat("#f8f9fa", { rough: 0.4 }), g);
    },
    spanner(p) { // a combination spanner, drop-forged: an open jaw at one end and a ring at the other
      const g = group("spanner", p); g.rotation.z = -1.05;
      const chrome = mat("#dde1e6", { metal: 0.55, rough: 0.32 }), half = Math.asin(0.46 / 1.05), from = -Math.PI / 2 + half, n = 30;
      const outer = Array.from({ length: n + 1 }, (_, i) => { const a = from + ((Math.PI * 2 - half * 2) * i) / n; return [Math.cos(a) * 1.05, Math.sin(a) * 1.05]; });
      const head = [...outer, [-0.46, 0.2], [-0.23, 0.5], [0.23, 0.5], [0.46, 0.2]].map(([x, y]) => [x * Math.cos(0.26) - y * Math.sin(0.26), 0.55 + x * Math.sin(0.26) + y * Math.cos(0.26)]);
      plate(head, [], 0.42, chrome, g);
      plate([[-0.38, 1.35], [0.38, 1.35], [0.3, 2.4], [0.28, 6], [0.36, 6.7], [-0.36, 6.7], [-0.28, 6], [-0.3, 2.4]], [], 0.3, chrome, g); plate([[-0.15, 2.5], [0.15, 2.5], [0.14, 5.9], [-0.14, 5.9]], [], 0.32, mat("#a9b0b8", { metal: 0.5, rough: 0.5 }), g);
      plate(round(0, 7.2, 0.86, 36), [Array.from({ length: 24 }, (_, i) => { const t = (i / 24) * Math.PI * 2, r = i % 2 ? 0.46 : 0.54; return [Math.cos(t) * r, 7.2 + Math.sin(t) * r]; })], 0.5, chrome, g);
    },
    strippers(p) { // notched jaws, a pivot, a spring and dipped handles
      const g = group("strippers", p); g.rotation.z = -0.55;
      for (const s of [-1, 1]) {
        const a = group("arm", g, V(0, 2.3, s * 0.1)); a.rotation.z = s * 0.1;
        plate([[-0.02, -2.3], [0.3, -2.25], [0.6, -1.3], [0.62, 0], [0.4, 0.6], [-0.5, 0.5], [-0.1, -0.4], [-0.02, -0.7], [0.1, -0.8], [-0.02, -0.9], [0.08, -1.15], [-0.02, -1.28], [0.06, -1.5], [-0.02, -1.62]].map(([x, y]) => [x * s, y]), [], 0.2, dark(), a);
        tube(B.Curve3.CreateCatmullRomSpline([V(-s * 0.2, 0.3, 0), V(-s * 0.75, 1.3, 0), V(-s * 0.95, 2.8, 0), V(-s * 0.7, 4.3, 0), V(-s * 0.85, 5, 0)], 8).getPoints(), 0.27, mat(s > 0 ? "#2f9e44" : "#2b8a3e", { rough: 0.38 }), a, null, 14);
      }
      for (const [d, h, m, t] of [[0.62, 0.5, steel(), 28], [0.3, 0.54, dark(), 6]]) cyl(d, h, V(0, 2.3, 0), m, g, null, d, t).rotation.x = Math.PI / 2;
      tube(Array.from({ length: 60 }, (_, i) => V(-0.5 + i / 59, 3.6 + Math.sin(i * 0.9) * 0.14, Math.cos(i * 0.9) * 0.14)), 0.03, steel(), g, null, 6);
    },
    folder(p) { // a bone folder, for pressing a crease
      plate(smooth([[0, 0], [0.42, 0.7], [0.55, 2.4], [0.5, 5.4], [0.3, 6.4], [0, 6.6], [-0.3, 6.4], [-0.5, 5.4], [-0.55, 2.4], [-0.42, 0.7]]), [], 0.22, mat("#efe3c8", { rough: 0.28 }), group("folder", p));
    },
  };
}
