/* The plan of a piece, drawn with its sizes, as it stands on the card beside the bench. */
import { outlinesOf, foldsOf } from "./cut.js";

const INK = "#1d4e89", FOLD = "#c2410c";
const n = (v) => Math.round(v * 1000) / 100; // ten to the centimetre: browsers space very small letters badly
export function planOf(p) {
  const loops = p.free ? [] : outlinesOf(p), pts = loops.flat(), xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...zs), y1 = Math.max(...zs);
  if (p.free) [x0, x1, y0, y1] = [-p.w / 2, p.w / 2, -p.h, 0];
  const size = Math.max(x1 - x0, y1 - y0), f = size * 0.058, pad = f * 2.1, s = [];
  const text = (x, y, t, o = "") => s.push(`<text x="${n(x)}" y="${n(y)}" font-size="${n(f)}" text-anchor="middle" dominant-baseline="middle" font-family="JetBrains Mono, monospace" font-weight="700" fill="${INK}"${o}>${t}</text>`);
  /* a size, written along a line with an arrow at each end */
  const size_ = (a, b, t, off) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], v = [-u[1], u[0]], A = [a[0] + v[0] * off, a[1] + v[1] * off], Z = [b[0] + v[0] * off, b[1] + v[1] * off], h = f * 0.42;
    s.push(`<path d="M${n(A[0])} ${n(A[1])}L${n(Z[0])} ${n(Z[1])}M${n(A[0] + (u[0] + v[0] * 0.5) * h)} ${n(A[1] + (u[1] + v[1] * 0.5) * h)}L${n(A[0])} ${n(A[1])}L${n(A[0] + (u[0] - v[0] * 0.5) * h)} ${n(A[1] + (u[1] - v[1] * 0.5) * h)}M${n(Z[0] - (u[0] - v[0] * 0.5) * h)} ${n(Z[1] - (u[1] - v[1] * 0.5) * h)}L${n(Z[0])} ${n(Z[1])}L${n(Z[0] - (u[0] + v[0] * 0.5) * h)} ${n(Z[1] - (u[1] + v[1] * 0.5) * h)}" fill="none" stroke="${INK}" stroke-width="${n(size * 0.004)}"/>`);
    const m = [(A[0] + Z[0]) / 2 + v[0] * f * 0.72 * Math.sign(off || 1), (A[1] + Z[1]) / 2 + v[1] * f * 0.72 * Math.sign(off || 1)], turn = Math.abs(u[1]) > 0.5 ? ` transform="rotate(-90 ${n(m[0])} ${n(m[1])})"` : "";
    text(...m, t, turn);
  };
  for (const l of loops) s.push(`<path d="M${l.map((q) => q.map(n).join(" ")).join("L")}Z" fill="#ffffff" stroke="${INK}" stroke-width="${n(size * 0.009)}" stroke-linejoin="round"/>`);
  for (const [a, b] of foldsOf(p)) s.push(`<path d="M${a.map(n).join(" ")}L${b.map(n).join(" ")}" stroke="${FOLD}" stroke-width="${n(size * 0.008)}" stroke-dasharray="${n(size * 0.025)} ${n(size * 0.018)}"/>`);
  let words;
  if (p.free) {
    s.push(`<path d="M${n(x0)} ${n(y0)}H${n(x1)}V0H${n(x0)}Z" fill="none" stroke="${INK}" stroke-width="${n(size * 0.006)}" stroke-dasharray="2 1.6"/><path d="M-23 0C-26 -12 -16 -22 -2 -27C12 -32 20 -24 17 -16C15 -9 20 -4 24 0Z" fill="#fff" stroke="${INK}" stroke-width="${n(size * 0.009)}"/>`);
    size_([-p.foot / 2, 0], [p.foot / 2, 0], `${p.foot} or more`, f * 0.7); size_([x1, 0], [x1, y0], `${p.h} at most`, f * 0.7);
    words = `A shape of your own, up to ${p.w} cm long and ${p.h} cm high, with a straight side at least ${p.foot} cm long and a curve somewhere.`;
  } else if (p.two) {
    const c = outlinesOf(p).map((l) => l.reduce((a, q) => [a[0] + q[0] / l.length, a[1] + q[1] / l.length], [0, 0]));
    c.forEach((q) => { s.push(`<path d="M${n(q[0])} ${n(q[1])}h${n(p.r)}" stroke="${INK}" stroke-width="${n(size * 0.005)}"/><circle cx="${n(q[0])}" cy="${n(q[1])}" r="${n(size * 0.008)}" fill="${INK}"/>`); text(q[0], q[1] + p.r * 0.55, `r ${p.r}`); });
    words = p.one ? `A circle with a radius of ${p.r} cm.` : `Two circles, each with a radius of ${p.r} cm.`;
  } else if (p.tube) {
    for (let k = 0; k < 4; k++) size_([(k - 2) * p.w, y1], [(k - 1) * p.w, y1], p.w, f * 0.6);
    size_([x1, y1], [x1, y0], p.h, f * 0.6);
    words = `A rectangle ${p.w * 4} by ${p.h} cm, with three fold lines ${p.w} cm apart.`;
  } else if (p.net) {
    const a = p.w / 2, b = p.d / 2;
    size_([-a, 0], [a, 0], p.w, f * 0.2); size_([a * 0.55, b], [a * 0.55, -b], p.d, f * 0.2);
    size_([-a, y1], [-a, b], p.h, -f * 0.6); size_([a, b], [x1, b], p.h, f * 0.6);
    words = `A middle of ${p.w} by ${p.d} cm, and a side ${p.h} cm deep on each edge. Dashed lines fold.`;
  } else {
    size_([x0, y1], [x1, y1], p.w, f * 0.6); size_([x1, y1], [x1, y0], p.d, f * 0.6);
    words = `A rectangle ${p.w} by ${p.d} cm.`;
  }
  return `<figure class="mk-plan"><svg viewBox="${n(x0 - pad)} ${n(y0 - pad)} ${n(x1 - x0 + pad * 2)} ${n(y1 - y0 + pad * 2)}" role="img" aria-label="${words}">${s.join("")}</svg><figcaption>${words} Sizes are in centimetres.</figcaption></figure>`;
}
