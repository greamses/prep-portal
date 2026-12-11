/* Drawing the Light Bench: the board, the parts, the light, the images.
   Everything is drawn in board centimetres through one view { k, ox, oy }:
   screen x = ox + x k, screen y = oy - y k (the board's y runs up). */
import { BOARD, axes, at, aperture, radiusOf, tip, rayColour, TYPES } from "./optics.js";

const RAD = Math.PI / 180;

/* put the canvas in board units for one part: its middle at 0, u along x, v along y */
function local(ctx, view, p) {
  const { u } = axes(p);
  ctx.setTransform(view.dpr * view.k * u.x, -view.dpr * view.k * u.y, view.dpr * view.k * u.y, view.dpr * view.k * u.x,
    view.dpr * (view.ox + p.x * view.k), view.dpr * (view.oy - p.y * view.k));
  // the y axis of the canvas runs down; flip it so v is up as on the board
  ctx.scale(1, -1);
}
const toScreen = (view, p) => ({ x: view.ox + p.x * view.k, y: view.oy - p.y * view.k });
function plain(ctx, view) { ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); }

/* ── the board ───────────────────────────────────────────────── */
export function board(ctx, view, W, H) {
  plain(ctx, view);
  ctx.fillStyle = "#141a22";
  ctx.fillRect(0, 0, W, H);
  const a = toScreen(view, { x: 0, y: BOARD.h }), b = toScreen(view, { x: BOARD.w, y: 0 });
  const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  g.addColorStop(0, "#232b36");
  g.addColorStop(1, "#1b222c");
  ctx.fillStyle = g;
  ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  // a grid in centimetres, every tenth line stronger, as on an optics board
  for (let x = 0; x <= BOARD.w; x += 2) line(ctx, view, { x, y: 0 }, { x, y: BOARD.h }, x % 10 ? "rgba(255,255,255,0.035)" : "rgba(255,255,255,0.08)");
  for (let y = 0; y <= BOARD.h; y += 2) line(ctx, view, { x: 0, y }, { x: BOARD.w, y }, y % 10 ? "rgba(255,255,255,0.035)" : "rgba(255,255,255,0.08)");
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  if (view.k > 3.2) {
    ctx.fillStyle = "rgba(255,255,255,0.32)";
    ctx.font = "600 10px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    for (let x = 10; x < BOARD.w; x += 10) { const s = toScreen(view, { x, y: 0 }); ctx.fillText(`${x}`, s.x, s.y - 4); }
  }
}
function line(ctx, view, p, q, colour, width = 1, dash = null) {
  const a = toScreen(view, p), b = toScreen(view, q);
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.setLineDash(dash || []);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

/* ── light ───────────────────────────────────────────────────── */
const css = (c, a) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;
const CANDLE = [1, 0.82, 0.42];

export function light(ctx, view, sim, parts, images) {
  plain(ctx, view);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const lamps = new Set(parts.filter((p) => p.type === "lamp").map((p) => p.id));
  const candles = new Set(parts.filter((p) => p.type === "candle").map((p) => p.id));
  for (const path of sim.paths) {
    if (path.pts.length < 2) continue;
    const lamp = lamps.has(path.src), candle = candles.has(path.src);
    const col = candle ? CANDLE : rayColour(path.nm, path.white);
    const I = Math.min(1, path.I);
    const pts = path.pts.map((p) => toScreen(view, p));
    const trace = () => { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); };
    if (lamp) {
      trace();
      ctx.strokeStyle = css([1, 0.95, 0.8], 0.05 * I);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      continue;
    }
    const scale = path.white ? 0.62 : 1;
    trace();
    ctx.strokeStyle = css(col, 0.13 * I * scale);
    ctx.lineWidth = 7;
    ctx.stroke();
    trace();
    ctx.strokeStyle = css(col, 0.95 * I * scale);
    ctx.lineWidth = 1.7;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
  // a virtual image: the light only seems to come from it, so its lines are dashed back to it
  for (const c of parts.filter((p) => p.type === "candle")) {
    const main = images.get(c.id)?.[0];
    if (!main || main.infinite || main.real) continue;
    for (const path of sim.paths.filter((p) => p.src === c.id && p.pts.length > 2)) {
      const from = path.pts[path.pts.length - 2];
      line(ctx, view, from, main.tip, css(CANDLE, 0.5), 1.3, [6, 6]);
    }
  }
}

/* the light where it lands on a screen, as a glow along its face */
export function screenGlow(ctx, view, screen, row) {
  const peak = Math.max(1e-6, ...row.map((c) => Math.max(...c)));
  local(ctx, view, screen);
  ctx.globalCompositeOperation = "lighter";
  const n = row.length, step = screen.len / n;
  for (let i = 0; i < n; i++) {
    const c = row[i], top = Math.max(...c);
    if (top <= 0) continue;
    const w = Math.min(1, 0.25 + top / peak);
    ctx.fillStyle = css(c.map((x) => Math.min(1, x / top)), 0.85 * w);
    ctx.fillRect(0.05, -screen.len / 2 + i * step, 0.55, step + 0.02);
  }
  ctx.globalCompositeOperation = "source-over";
}

/* ── the parts ───────────────────────────────────────────────── */
const METAL = (ctx, y0, y1, dark = "#2c323b", light = "#6b7482") => {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, light);
  g.addColorStop(0.5, dark);
  g.addColorStop(1, light);
  return g;
};
const GLASS = "rgba(150, 205, 255, 0.16)", GLASS_EDGE = "rgba(205, 235, 255, 0.75)";
const glassFill = (mat) => (mat === "water" ? "rgba(90, 160, 255, 0.2)" : mat === "diamond" ? "rgba(235, 245, 255, 0.24)" : mat === "perspex" ? "rgba(190, 225, 255, 0.14)" : GLASS);

export function part(ctx, view, p, opts = {}) {
  local(ctx, view, p);
  const px = 1 / view.k; // one screen pixel, in centimetres
  ctx.lineJoin = "round";
  switch (p.type) {
    case "raybox": {
      ctx.fillStyle = METAL(ctx, -2.2, 2.2);
      ctx.fillRect(-3.2, -2.2, 6, 4.4);
      ctx.fillStyle = "#14181e";
      ctx.fillRect(2.5, -2.2, 0.35, 4.4);
      ctx.fillStyle = "#fff6d8";
      const n = p.rays, gap = 1.3;
      for (let k = 0; k < n; k++) ctx.fillRect(2.55, (k - (n - 1) / 2) * gap - 0.12, 0.3, 0.24);
      ctx.fillStyle = "#3a3f48";
      ctx.fillRect(-4.2, -0.3, 1, 0.6); // its lead
      break;
    }
    case "laser": {
      ctx.fillStyle = METAL(ctx, -0.8, 0.8, "#1f2329", "#7d8794");
      ctx.beginPath(); ctx.roundRect?.(-4.2, -0.8, 8, 1.6, 0.8) ?? ctx.rect(-4.2, -0.8, 8, 1.6); ctx.fill();
      const c = rayColour(p.nm);
      ctx.fillStyle = css(c, 1);
      ctx.beginPath(); ctx.arc(3.8, 0, 0.35, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = "#c62828";
      ctx.fillRect(-1.2, 0.55, 1.1, 0.28); // its button
      break;
    }
    case "lamp": {
      const big = p.size === "large";
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, big ? 4 : 2.6);
      glow.addColorStop(0, "rgba(255, 244, 200, 0.95)");
      glow.addColorStop(0.45, "rgba(255, 214, 120, 0.4)");
      glow.addColorStop(1, "rgba(255, 200, 90, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, big ? 4 : 2.6, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = "#fff8e2";
      if (big) { ctx.beginPath(); ctx.ellipse(0, 0, 0.9, 1.75, 0, 0, 2 * Math.PI); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(0, 0, 0.55, 0, 2 * Math.PI); ctx.fill(); }
      break;
    }
    case "candle": {
      // the object of a ray diagram: a candle standing up along v, its foot on the board's line
      ctx.fillStyle = "#8a6d4a";
      ctx.fillRect(-0.7, -0.25, 1.4, 0.35);
      const w = 0.32;
      ctx.fillStyle = "#f3ead6";
      ctx.fillRect(-w, 0, 2 * w, p.h - 0.7);
      ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = px;
      ctx.strokeRect(-w, 0, 2 * w, p.h - 0.7);
      flame(ctx, p.h);
      break;
    }
    case "mirror": silvered(ctx, px, () => { ctx.moveTo(0, -p.len / 2); ctx.lineTo(0, p.len / 2); }, p.len, (s) => ({ x: -0.6, y: s })); break;
    case "concave": case "convex": {
      const R = radiusOf(p), half = aperture(p) / 2, cave = p.type === "concave";
      const sagAt = (s) => (cave ? 1 : -1) * (R - Math.sqrt(R * R - s * s));
      silvered(ctx, px, () => { for (let s = -half; s <= half + 1e-9; s += half / 20) ctx.lineTo(sagAt(s), s); }, half * 2, (s) => ({ x: sagAt(s) - 0.6, y: s }));
      break;
    }
    case "converging": case "diverging": {
      const half = aperture(p) / 2, conv = p.type === "converging";
      const mid = conv ? 0.9 : 0.25, edge = conv ? 0.15 : 0.9;
      ctx.beginPath();
      ctx.moveTo(-edge, half);
      ctx.quadraticCurveTo(-mid * 2 + edge, 0, -edge, -half);
      ctx.lineTo(edge, -half);
      ctx.quadraticCurveTo(mid * 2 - edge, 0, edge, half);
      ctx.closePath();
      ctx.fillStyle = GLASS; ctx.fill();
      ctx.strokeStyle = GLASS_EDGE; ctx.lineWidth = 1.4 * px; ctx.stroke();
      break;
    }
    case "block":
      glassShape(ctx, px, p.mat, () => ctx.rect(-p.w / 2, -p.h / 2, p.w, p.h));
      break;
    case "semi":
      glassShape(ctx, px, p.mat, () => { ctx.moveTo(0, -p.r); ctx.arc(0, 0, p.r, -Math.PI / 2, Math.PI / 2); ctx.closePath(); });
      break;
    case "prism": {
      const h = p.s * Math.sqrt(3) / 2;
      glassShape(ctx, px, p.mat, () => { ctx.moveTo(0, (2 * h) / 3); ctx.lineTo(p.s / 2, -h / 3); ctx.lineTo(-p.s / 2, -h / 3); ctx.closePath(); });
      break;
    }
    case "screen": {
      ctx.fillStyle = "#f6f3ea";
      ctx.fillRect(-0.55, -p.len / 2, 0.55, p.len);
      ctx.fillStyle = "#575e69";
      ctx.fillRect(-1.6, -1.4, 1.05, 2.8); // its stand
      break;
    }
    case "card":
      ctx.fillStyle = "#0b0d10";
      ctx.fillRect(-0.3, -p.len / 2, 0.6, p.len);
      ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = px; ctx.strokeRect(-0.3, -p.len / 2, 0.6, p.len);
      break;
    case "pinhole": {
      const g = p.hole / 2;
      ctx.fillStyle = "#3b2f25";
      ctx.fillRect(-0.3, -p.len / 2, 0.6, p.len / 2 - g);
      ctx.fillRect(-0.3, g, 0.6, p.len / 2 - g);
      ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.lineWidth = px;
      ctx.strokeRect(-0.3, -p.len / 2, 0.6, p.len / 2 - g); ctx.strokeRect(-0.3, g, 0.6, p.len / 2 - g);
      break;
    }
    case "filter": {
      const c = { red: "rgba(255,60,60,0.75)", green: "rgba(60,220,90,0.75)", blue: "rgba(70,120,255,0.8)" }[p.colour];
      ctx.fillStyle = c;
      ctx.fillRect(-0.25, -2.5, 0.5, 5);
      ctx.fillStyle = "#2c323b";
      ctx.fillRect(-0.45, -2.9, 0.9, 0.4); ctx.fillRect(-0.45, 2.5, 0.9, 0.4);
      break;
    }
    case "slits": {
      ctx.fillStyle = METAL(ctx, -3, 3, "#4b525c", "#8b94a1");
      ctx.fillRect(-0.25, -3, 0.5, 6);
      ctx.fillStyle = "#0b0d10";
      const n = p.kind === "single" ? 1 : p.kind === "double" ? 2 : 7;
      for (let k = 0; k < n; k++) ctx.fillRect(-0.26, (k - (n - 1) / 2) * 0.16 - 0.03, 0.52, 0.06);
      break;
    }
    default: break;
  }
  if (opts.selected) {
    const e = extent(p);
    ctx.setLineDash([4 * px, 3 * px]);
    ctx.strokeStyle = "rgba(255, 216, 77, 0.9)";
    ctx.lineWidth = 1.5 * px;
    ctx.strokeRect(e.x0 - 0.6, e.y0 - 0.6, e.x1 - e.x0 + 1.2, e.y1 - e.y0 + 1.2);
    ctx.setLineDash([]);
  }
}
function flame(ctx, h) {
  const g = ctx.createRadialGradient(0, h - 0.35, 0, 0, h - 0.35, 1.5);
  g.addColorStop(0, "rgba(255, 238, 170, 0.9)");
  g.addColorStop(1, "rgba(255, 170, 60, 0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, h - 0.35, 1.5, 0, 2 * Math.PI); ctx.fill();
  ctx.fillStyle = "#ffb43c";
  ctx.beginPath();
  ctx.moveTo(0, h + 0.35);
  ctx.bezierCurveTo(0.42, h - 0.1, 0.32, h - 0.75, 0, h - 0.8);
  ctx.bezierCurveTo(-0.32, h - 0.75, -0.42, h - 0.1, 0, h + 0.35);
  ctx.fill();
  ctx.fillStyle = "#fff3c4";
  ctx.beginPath(); ctx.ellipse(0, h - 0.45, 0.13, 0.26, 0, 0, 2 * Math.PI); ctx.fill();
}
/* a mirror: a bright silvered face, and its painted back hatched */
function silvered(ctx, px, shape, len, back) {
  ctx.beginPath(); shape();
  ctx.strokeStyle = "#5c636e"; ctx.lineWidth = 0.55; ctx.lineCap = "butt"; ctx.stroke();
  ctx.beginPath(); shape();
  ctx.strokeStyle = "#e9f1fb"; ctx.lineWidth = 0.22; ctx.stroke();
  ctx.strokeStyle = "rgba(200, 210, 225, 0.55)"; ctx.lineWidth = 1.2 * px;
  for (let s = -len / 2 + 0.4; s < len / 2; s += 0.8) {
    const b = back(s);
    ctx.beginPath(); ctx.moveTo(b.x + 0.3, b.y); ctx.lineTo(b.x - 0.25, b.y - 0.5); ctx.stroke();
  }
}
function glassShape(ctx, px, mat, shape) {
  ctx.beginPath(); shape();
  ctx.fillStyle = glassFill(mat); ctx.fill();
  ctx.strokeStyle = GLASS_EDGE; ctx.lineWidth = 1.4 * px; ctx.stroke();
}

/** A part's box in its own frame (u along x, v along y), for picking it up. */
export function extent(p) {
  switch (p.type) {
    case "raybox": return { x0: -3.2, x1: 2.9, y0: -2.2, y1: 2.2 };
    case "laser": return { x0: -4.2, x1: 3.8, y0: -0.8, y1: 0.8 };
    case "lamp": return p.size === "large" ? { x0: -1, x1: 1, y0: -1.9, y1: 1.9 } : { x0: -0.8, x1: 0.8, y0: -0.8, y1: 0.8 };
    case "candle": return { x0: -0.7, x1: 0.7, y0: -0.3, y1: p.h + 0.4 };
    case "mirror": return { x0: -0.7, x1: 0.3, y0: -p.len / 2, y1: p.len / 2 };
    case "concave": case "convex": { const h = aperture(p) / 2; return { x0: -1.4, x1: 1.4, y0: -h, y1: h }; }
    case "converging": case "diverging": { const h = aperture(p) / 2; return { x0: -1, x1: 1, y0: -h, y1: h }; }
    case "block": return { x0: -p.w / 2, x1: p.w / 2, y0: -p.h / 2, y1: p.h / 2 };
    case "semi": return { x0: 0, x1: p.r, y0: -p.r, y1: p.r };
    case "prism": { const h = p.s * Math.sqrt(3) / 2; return { x0: -p.s / 2, x1: p.s / 2, y0: -h / 3, y1: (2 * h) / 3 }; }
    case "screen": return { x0: -1.6, x1: 0, y0: -p.len / 2, y1: p.len / 2 };
    case "card": return { x0: -0.4, x1: 0.4, y0: -p.len / 2, y1: p.len / 2 };
    case "pinhole": return { x0: -0.4, x1: 0.4, y0: -p.len / 2, y1: p.len / 2 };
    case "filter": return { x0: -0.5, x1: 0.5, y0: -2.9, y1: 2.9 };
    case "slits": return { x0: -0.4, x1: 0.4, y0: -3, y1: 3 };
    default: return { x0: -1, x1: 1, y0: -1, y1: 1 };
  }
}

/* ── marks: axes, foci, normals, angles, images ──────────────── */
export function marks(ctx, view, parts, sel) {
  plain(ctx, view);
  ctx.font = "700 11px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const p of parts) {
    if (!["concave", "convex", "converging", "diverging"].includes(p.type)) continue;
    const { u } = axes(p), lens = p.type === "converging" || p.type === "diverging";
    const reach = Math.max(4 * p.f, 30);
    const bright = sel === p ? 0.4 : 0.16;
    line(ctx, view, { x: p.x - u.x * (lens ? reach : 0), y: p.y - u.y * (lens ? reach : 0) }, { x: p.x + u.x * reach, y: p.y + u.y * reach }, `rgba(255,255,255,${bright})`, 1, [5, 5]);
    const dots = lens ? [[p.f, "F"], [-p.f, "F"], [2 * p.f, "2F"], [-2 * p.f, "2F"]]
      : [[p.type === "concave" ? p.f : -p.f, "F"], [p.type === "concave" ? 2 * p.f : -2 * p.f, "C"]];
    for (const [t, name] of dots) {
      const s = toScreen(view, at(p, 0, t));
      ctx.fillStyle = `rgba(255, 216, 77, ${sel === p ? 1 : 0.7})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = `rgba(255, 236, 170, ${sel === p ? 1 : 0.65})`;
      ctx.fillText(name, s.x, s.y + 13);
    }
  }
}

/** The normal and the angles where a ray meets a surface. */
export function angles(ctx, view, events) {
  plain(ctx, view);
  ctx.font = "700 12px 'JetBrains Mono', monospace";
  ctx.textBaseline = "middle";
  for (const e of events) {
    if (!e.normal || e.i === undefined) continue;
    const n = e.normal, p = e.p, len = 4.5;
    line(ctx, view, { x: p.x - n.x * len, y: p.y - n.y * len }, { x: p.x + n.x * len, y: p.y + n.y * len }, "rgba(255,255,255,0.6)", 1.2, [4, 4]);
    const s = toScreen(view, p), r = 34;
    const incoming = Math.atan2(e.din.y, -e.din.x) , normalUp = Math.atan2(-n.y, n.x); // screen angles (y down)
    void incoming;
    arc(ctx, s, r, Math.atan2(e.din.y, -e.din.x) + Math.PI, normalUp, "rgba(255, 216, 77, 0.9)", `i ${e.i.toFixed(1)}°`);
    const outN = e.kind === "refract" ? Math.atan2(n.y, -n.x) : normalUp;
    arc(ctx, s, r + 14, Math.atan2(-e.dout.y, e.dout.x), outN, "rgba(124, 196, 245, 0.95)", `${e.kind === "refract" ? "r" : "r"} ${e.r.toFixed(1)}°`);
  }
}
/* an angle between two screen directions, with its size written beside it */
function arc(ctx, c, r, a1, a2, colour, words) {
  let d = a2 - a1;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r, a1, a1 + d, d < 0);
  ctx.stroke();
  const mid = a1 + d / 2;
  const tx = c.x + Math.cos(mid) * (r + 20), ty = c.y + Math.sin(mid) * (r + 20);
  ctx.font = "700 12px 'JetBrains Mono', monospace";
  const w = ctx.measureText(words).width + 10;
  ctx.fillStyle = "rgba(14, 18, 24, 0.82)";
  ctx.fillRect(tx - w / 2, ty - 9, w, 18);
  ctx.fillStyle = colour;
  ctx.textAlign = "center";
  ctx.fillText(words, tx, ty);
}

/** A candle's image: drawn like the candle, solid if real, a dashed ghost if virtual. */
export function image(ctx, view, c, img, main) {
  if (img.infinite) return;
  const f = toScreen(view, img.foot), t = toScreen(view, img.tip);
  const len = Math.hypot(t.x - f.x, t.y - f.y);
  if (len < 2 || len > 2000) return;
  plain(ctx, view);
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(Math.atan2(t.y - f.y, t.x - f.x) + Math.PI / 2);
  const k = len / c.h; // screen pixels per centimetre of candle
  ctx.scale(k, -k);
  ctx.globalAlpha = img.real ? (main ? 0.92 : 0.6) : (main ? 0.62 : 0.4);
  if (!img.real) ctx.setLineDash([0.35, 0.3]);
  const w = 0.32;
  ctx.strokeStyle = "#f3ead6";
  ctx.lineWidth = 0.1;
  if (img.real) { ctx.fillStyle = "rgba(243, 234, 214, 0.85)"; ctx.fillRect(-w, 0, 2 * w, c.h - 0.7); }
  ctx.strokeRect(-w, 0, 2 * w, c.h - 0.7);
  ctx.setLineDash([]);
  flame(ctx, c.h);
  ctx.restore();
  ctx.globalAlpha = 1;
  plain(ctx, view);
  ctx.font = "700 11px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = img.real ? "rgba(255, 236, 170, 0.95)" : "rgba(255, 236, 170, 0.7)";
  ctx.fillText(img.real ? "real image" : "virtual image", f.x, f.y + 16);
}

/** The rotate handle of the part that is picked out. */
export function handle(ctx, view, p) {
  const at2 = handleAt(p), s = toScreen(view, at2), c = toScreen(view, p);
  plain(ctx, view);
  ctx.strokeStyle = "rgba(255, 216, 77, 0.7)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(s.x, s.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#ffd84d";
  ctx.beginPath(); ctx.arc(s.x, s.y, 11, 0, 2 * Math.PI); ctx.fill();
  ctx.strokeStyle = "#14130f"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(s.x, s.y, 5.5, -2.4, 1.6); ctx.stroke();
  ctx.fillStyle = "#14130f";
  ctx.beginPath(); ctx.moveTo(s.x + 6.5, s.y + 4); ctx.lineTo(s.x + 0.5, s.y + 4.5); ctx.lineTo(s.x + 4, s.y - 1); ctx.fill();
  ctx.font = "700 11px 'JetBrains Mono', monospace";
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255, 236, 170, 0.95)";
  ctx.fillText(`${Math.round(((p.a % 360) + 360) % 360)}°`, s.x + 16, s.y + 4);
}
/* the handle sits off the part's top end */
export function handleAt(p) {
  const e = extent(p);
  return at(p, e.y1 + 3, (e.x0 + e.x1) / 2);
}

/** Draw a part alone on a small square, for its key in the tray. */
export function icon(type, size = 112) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const ctx = cv.getContext("2d");
  const p = { id: "icon", type, x: 0, y: 0, a: 0, ...TYPES[type] };
  if (type === "mirror") p.len = 10;
  if (type === "screen") p.len = 12;
  if (type === "card") p.len = 5;
  if (type === "pinhole") p.len = 10, p.hole = 1;
  if (type === "concave" || type === "convex") p.f = 9;
  const e = extent(p);
  const span = Math.max(e.x1 - e.x0, e.y1 - e.y0) + 2.4;
  const k = size / span;
  const view = { k, ox: size / 2 - ((e.x0 + e.x1) / 2) * k, oy: size / 2 + ((e.y0 + e.y1) / 2) * k, dpr: 1 };
  ctx.fillStyle = "#1b222c";
  ctx.fillRect(0, 0, size, size);
  part(ctx, view, p);
  return cv.toDataURL();
}
void RAD;
