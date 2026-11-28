/* ============================================================================
   SIMULTANEOUS EQUATIONS, THREE WAYS — a PrepBot TV lesson
   ----------------------------------------------------------------------------
   *"make a prepTv video on simultaneous equation. Use our algebra moves and
   side rail graph. Be very detailed. Use the three methods. Make sure the math
   is formatted in mathjax"*

   The working is done the way it is done in ALGEBRA MOVES
   (prep-math/activity/algebra-moves): every equation is a yellow card on the
   canvas with its label (E1, E2); a term is TAPPED (it lights up blue), the
   move is a white key beside it (−x, +5, ÷3: the move's own face), and the
   next line is written under it with the move's NAME noted above it in
   italics ("Take x from both sides"), the way a card keeps its working. A
   substitution reaches across from one card to another, and two cards that
   belong together are joined with a wire.

   The graph is the SIDE RAIL's grapher (Cartesian Art's Graph panel, opened
   from the rail on a workbook): its list of equations with their coloured
   dots, red then blue, and the plane beside it. Each line is found by hand
   first (two points) before the grapher draws it.

     Start    a puzzle in words; name the unknowns; why ONE equation is not
              enough (the pairs that fit each, and the one pair in both)
     Part 1   substitution
     Part 2   elimination, adding (the y's are opposites)
     Part 3   the graph: where the lines cross
     Part 4   a second question (pencils and erasers): nothing matches, so
              multiply both, take away, find both prices, check, and see it
              on the graph
     Part 5   which method when

   All the maths is MathJax (./film-math.js `texAt`), laid out by
   ./cbt-films.js `mathRow`.
   ========================================================================== */

import { film } from "./film-kit.js";
import { mathLoad, texAt, texBox } from "./film-math.js";
import { mathRow, svgBox, centred, PAPER, PIC_W } from "./cbt-films.js";

const INK = "#2a2723", GREY = "#6b645b", RED = "#c0453f", BLUE = "#2f6f8f", GREEN = "#2f7d4a";
/* the grapher's own first two colours (cartesian-art graph-panel.js COLORS) */
const PURPLE = "#6b4fa0";
const G_RED = "#c74440", G_BLUE = "#2d70b3";
/* Algebra Moves: the card is a sticky note, a picked term is sky blue */
const NOTE = "#fff3a8", PICK = "#bfe3ff";

const isInstant = (H) => H.show === H.grow;
const key = (s, k) => (s ? s.querySelector(`[data-k="${k}"]`) : null);
const keys = (s, prefix) => [...(s ? s.querySelectorAll(`[data-k^="${prefix}"]`) : [])];
const card = (title, sub) => ({ kind: "card", title, sub, hold: 1.6 });

/* the boards are 200 mm across the 150 mm paper the films are measured on: 80 of the screen's 100 */
const BW = 200, BH = 98, TOP = 13.5;
const board = (inner, id) => svgBox(BW, BH,
  /* the anchor: film-kit places a picture by its first data-mb="bar" rect, so this one sits at the corner */
  `<rect data-mb="bar" x="0" y="0" width="0.01" height="0.01" opacity="0"/>`
  + `<defs><filter id="${id}-sh" x="-10%" y="-10%" width="125%" height="135%"><feDropShadow dx="0.9" dy="1.5" stdDeviation="1" flood-color="#14130f" flood-opacity="0.28"/></filter>`
  + `<marker id="${id}-ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="${GREY}"/></marker></defs>`
  + inner);

/** A mark that goes: it fades where it stands (on a replay, at once). */
function gone(nodes, H) {
  [nodes].flat().filter(Boolean).forEach((n) => {
    n.style.transition = isInstant(H) ? "" : "opacity .35s";
    n.style.opacity = "0";
  });
}
/** A card's paper grows down to take a new line (the screen is rebuilt on every step, so no undo is needed). */
function growTo(rect, h, H) {
  if (!rect) return;
  const from = Number(rect.getAttribute("height"));
  if (isInstant(H) || typeof requestAnimationFrame !== "function" || Math.abs(from - h) < 0.01) { rect.setAttribute("height", h); return; }
  const t0 = performance.now();
  const tick = (now) => {
    if (!rect.isConnected) return;
    const t = Math.max(0, Math.min(1, (now - t0) / 380));   // a frame's clock can be a moment behind t0
    rect.setAttribute("height", (from + (h - from) * (1 - (1 - t) ** 3)).toFixed(2));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
/** Write marks one after another, from `at` seconds. */
const writeAll = (H, nodes, at = 0, gap = 0.16) => nodes.filter(Boolean).forEach((n, i) => H.write(n, at + i * gap));

/* ═══ AN ALGEBRA MOVES CARD ═════════════════════════════════════════════════
   rows: [{ t: [tokens], note: "TeX", pick: { at: [token indices], face: "TeX" } }]
   A row's tokens are pieces of mathRow (so each is a mark the hand writes), set
   so every row's "=" stands in one column. `pick` belongs to the row whose term
   is tapped: the sky-blue light behind the term and the move's key under it. */
const HEAD = 9, ROW = 13, EM = 6, NOTE_EM = 3.3;
/** A move's name in italics, with its maths (written \( \)) set as maths: no textmacros needed. */
const noteTex = (s) => s.split(/\\\((.*?)\\\)/).map((part, i) => (i % 2 ? part : part ? `\\textit{${part}}` : "")).join("");
const rowTop = (c, r) => c.y + HEAD + r * ROW;
const cardH = (n) => HEAD + n * ROW + 3;

function laidRow(tokens, prefix, eqX, base, em = EM) {
  const pieces = tokens.map((tex, i) => ({ k: `${prefix}t${i}`, tex }));
  const e = tokens.indexOf("=");
  const probe = mathRow(pieces, { cx: 0, y: base, em });
  const cx = e >= 0 ? eqX - probe.at[`${prefix}t${e}`].x : eqX;
  return mathRow(pieces, { cx, y: base, em });
}

function amCard(c) {
  const { id, x, y, w, label, rows, eqAt, tilt = -0.9 } = c;
  const eqX = x + eqAt;
  const pos = {};
  let marks = "", picks = "";
  rows.forEach((row, r) => {
    const top = rowTop(c, r), base = top + 10.5;
    const R = laidRow(row.t, `${id}r${r}`, eqX, base);
    Object.entries(R.at).forEach(([k, a]) => { pos[k] = { x: a.x, w: a.w, y: base }; });
    if (row.note) marks += texAt(`\\textit{${row.note}}`, x + 4, top + 4.4, { em: NOTE_EM, color: GREY, anchor: "start", attrs: `data-mb="num" data-k="${id}r${r}n"` });
    marks += R.svg;
    if (row.pick) {
      const ats = row.pick.at.map((i) => R.at[`${id}r${r}t${i}`]);
      const left = Math.min(...ats.map((a) => a.x - a.w / 2)) - 0.9, right = Math.max(...ats.map((a) => a.x + a.w / 2)) + 0.9;
      picks += `<rect data-mb="mark" data-k="${id}r${r}p" x="${left.toFixed(2)}" y="${(base - EM * 0.86).toFixed(2)}" width="${(right - left).toFixed(2)}" height="${(EM * 1.16).toFixed(2)}" fill="${PICK}"/>`;
      if (row.pick.face) {
        const fw = Math.max(9, texBox(row.pick.face, 4.4).w + 4.4), cxm = (left + right) / 2, ky = base + 2.4;
        picks += `<g data-mb="mark" data-k="${id}r${r}c">`
          + `<rect x="${(cxm - fw / 2).toFixed(2)}" y="${ky}" width="${fw.toFixed(2)}" height="7.6" fill="#ffffff" stroke="rgba(20,19,15,0.22)" stroke-width="0.25" filter="url(#${c.board}-sh)"/>`
          + texAt(row.pick.face, cxm, ky + 5.3, { em: 4.4, color: INK })
          + `</g>`;
      }
      pos[`${id}r${r}pick`] = { x: (left + right) / 2, l: left, r: right, y: base };
    }
  });
  const lw = texBox(label, 4).w + 4;
  const svg = `<g transform="rotate(${tilt} ${x + w / 2} ${y + 20})">`
    + `<rect data-mb="cell" data-k="${id}bg" x="${x}" y="${y}" width="${w}" height="${cardH(1)}" fill="${NOTE}" filter="url(#${c.board}-sh)"/>`
    + `<g data-mb="num" data-k="${id}lab"><rect x="${x + 4}" y="${y + 1.8}" width="${lw.toFixed(2)}" height="5.6" fill="#fffdf6" stroke="rgba(20,19,15,0.18)" stroke-width="0.2"/>`
    + texAt(label, x + 4 + lw / 2, y + 5.9, { em: 4, color: INK }) + `</g>`
    + picks + marks + `</g>`;
  return { svg, pos, c };
}

/* the stages every card has: it arrives; a row is written; a term is tapped */
function amStages(p, cd) {
  const { id, rows } = cd.c;
  const st = {};
  st[`${p}.${id}`] = (s, H) => {
    H.write(key(s, `${id}bg`), 0);
    H.write(key(s, `${id}lab`), 0.3);
    writeAll(H, rows[0].t.map((_, i) => key(s, `${id}r0t${i}`)), 0.6);
  };
  rows.forEach((row, r) => {
    if (r) st[`${p}.${id}.r${r}`] = (s, H) => {
      growTo(key(s, `${id}bg`), cardH(r + 1), H);
      /* the key that was pressed, and the light, go: the move has been made */
      gone([key(s, `${id}r${r - 1}p`), key(s, `${id}r${r - 1}c`)], H);
      H.write(key(s, `${id}r${r}n`), 0.25);
      writeAll(H, row.t.map((_, i) => key(s, `${id}r${r}t${i}`)), 0.6);
    };
    if (row.pick) {
      st[`${p}.${id}.p${r}`] = (s, H) => {
        H.write(key(s, `${id}r${r}p`), 0.1);
        const chip = key(s, `${id}r${r}c`);
        if (chip) { H.write(chip, 0.75); H.sound("pop", 0.75); }
      };
      /* the light only, no key (two terms pointed at together) */
      st[`${p}.${id}.l${r}`] = (s, H) => H.write(key(s, `${id}r${r}p`), 0.1);
    }
  });
  return st;
}

/* ═══ A CARD WORKED IN COLUMNS (adding or taking away two equations) ════════
   cells per row: [sign, x term, op, y term, "=", number]; the terms stand right-aligned in their
   columns so x's are under x's and y's under y's, which is the whole point of writing it this way */
const COLS = [5, 22, 27.5, 39, 45, 58];       // where each column stands, from the card's left edge
const ANCH = ["middle", "end", "middle", "end", "middle", "end"];

function stackCard(c) {
  const { id, x, y, w, label, rows, ruleAfter, strikes = [], tilt = 0.8 } = c;
  let marks = "";
  const at = {};
  rows.forEach((row, r) => {
    const top = rowTop(c, r), base = top + 10.5;
    if (row.note) marks += texAt(`\\textit{${row.note}}`, x + 4, top + 4.4, { em: NOTE_EM, color: GREY, anchor: "start", attrs: `data-mb="num" data-k="${id}r${r}n"` });
    row.cells.forEach((tex, j) => {
      if (!tex) return;
      const cx = x + COLS[j];
      marks += texAt(tex, cx, base, { em: EM, color: row.color || INK, anchor: ANCH[j], attrs: `data-mb="num" data-k="${id}r${r}c${j}"` });
      const bw = texBox(tex, EM).w;
      at[`${r}.${j}`] = { l: ANCH[j] === "end" ? cx - bw : cx - bw / 2, r: ANCH[j] === "end" ? cx : cx + bw / 2, y: base };
    });
  });
  const ry = rowTop(c, ruleAfter) + 13.6;
  marks += `<line data-mb="cut" data-k="${id}rule" x1="${x + 3}" x2="${x + w - 3}" y1="${ry}" y2="${ry}" stroke="${INK}" stroke-width="0.45" stroke-linecap="round"/>`;
  /* the strikes through the letter that goes: each one a pen stroke through its term */
  strikes.forEach(([r, j0, j1], n) => {
    const a = at[`${r}.${j0}`], b = at[`${r}.${j1}`];
    if (!a || !b) return;
    marks += `<line data-mb="cut" data-k="${id}s${n}" x1="${(a.l - 0.6).toFixed(2)}" y1="${(a.y + 0.8).toFixed(2)}" x2="${(b.r + 0.6).toFixed(2)}" y2="${(a.y - EM * 0.72).toFixed(2)}" stroke="${RED}" stroke-width="0.55" stroke-linecap="round"/>`;
  });
  const lw = texBox(label, 4).w + 4;
  const svg = `<g transform="rotate(${tilt} ${x + w / 2} ${y + 20})">`
    + `<rect data-mb="cell" data-k="${id}bg" x="${x}" y="${y}" width="${w}" height="${cardH(1)}" fill="${NOTE}" filter="url(#${c.board}-sh)"/>`
    + `<g data-mb="num" data-k="${id}lab"><rect x="${x + 4}" y="${y + 1.8}" width="${lw.toFixed(2)}" height="5.6" fill="#fffdf6" stroke="rgba(20,19,15,0.18)" stroke-width="0.2"/>`
    + texAt(label, x + 4 + lw / 2, y + 5.9, { em: 4, color: INK }) + `</g>`
    + marks + `</g>`;
  return { svg, c, at };
}

function stackStages(p, sc) {
  const { id, rows, strikes = [] } = sc.c;
  const st = {};
  st[`${p}.${id}`] = (s, H) => { H.write(key(s, `${id}bg`), 0); H.write(key(s, `${id}lab`), 0.3); };
  /* a row whole, or only some of its cells (`.r2:1` the x column; `.r2:4,5` the "= 9") */
  rows.forEach((row, r) => {
    const cells = (list) => (s, H) => {
      growTo(key(s, `${id}bg`), cardH(r + 1) + (r > sc.c.ruleAfter ? 1.5 : 0), H);
      if (!list || list.includes(0) || list.includes(1)) H.write(key(s, `${id}r${r}n`), 0.1);
      writeAll(H, (list || [0, 1, 2, 3, 4, 5]).map((j) => key(s, `${id}r${r}c${j}`)), 0.45, 0.2);
    };
    st[`${p}.${id}.r${r}`] = cells(null);
    st[`${p}.${id}.r${r}:1`] = cells([0, 1]);
    st[`${p}.${id}.r${r}:45`] = cells([4, 5]);
  });
  st[`${p}.${id}.rule`] = (s, H) => H.score(key(s, `${id}rule`), 0.1, 0.5);
  st[`${p}.${id}.strike`] = (s, H) => strikes.forEach((_, n) => H.score(key(s, `${id}s${n}`), 0.2 + n * 0.55));
  return st;
}

/** An arrow from one place to another, drawn as a line is drawn. */
const arrow = (k, b, x1, y1, x2, y2, bend = -8) =>
  `<g data-mb="brace" data-mb-key="${k}"><path d="M${x1.toFixed(2)} ${y1.toFixed(2)} Q${((x1 + x2) / 2).toFixed(2)} ${(Math.min(y1, y2) + bend).toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}" fill="none" stroke="${GREY}" stroke-width="0.5" stroke-dasharray="1.6 1" marker-end="url(#${b}-ar)"/></g>`;
const brace = (s, k) => (s ? s.querySelector(`[data-mb-key="${k}"]`) : null);
const line = (k, tex, x, y, { em = 4.6, color = INK, anchor = "middle" } = {}) => texAt(tex, x, y, { em, color, anchor, attrs: `data-mb="num" data-k="${k}"` });

/* ═══ THE SIDE RAIL'S GRAPHER ═══════════════════════════════════════════════
   The rail (a strip of tool keys, the graph key among them), the Graph panel
   (its list of equations, each with its colour dot), and the plane. A line is
   a·x + b·y = c, drawn edge to edge of the plane. */
function grapher(b, { rows, view, lines, pts, cross }) {
  const [x0, x1, y0, y1] = view;
  const PX = 80, PW = 116, PH = 92, PY = 3;
  const U = Math.min(PW / (x1 - x0), PH / (y1 - y0));
  const left = PX + (PW - U * (x1 - x0)) / 2, top = PY + (PH - U * (y1 - y0)) / 2;
  const X = (v) => left + (v - x0) * U, Y = (v) => top + (y1 - v) * U;
  let o = "";
  /* the rail: five keys, the graph key fourth */
  o += `<rect x="1" y="8" width="10" height="58" fill="#fffdf6" filter="url(#${b}-sh)"/>`;
  [0, 1, 2, 3, 4].forEach((i) => {
    const ky = 11 + i * 11;
    o += `<rect x="2.6" y="${ky}" width="6.8" height="6.8" fill="${["#ffd7a3", "#c8f0c0", "#e6dcf5", "#fff3a8", "#ffd1cf"][i]}"/>`;
  });
  o += `<rect data-mb="mark" data-k="${b}hi" x="1.6" y="43" width="8.8" height="8.8" fill="none" stroke="${G_BLUE}" stroke-width="0.6"/>`;
  /* the graph key's own little picture: axes and two crossing lines */
  o += `<path d="M4 50.4h5.2M4.6 45v6" stroke="${INK}" stroke-width="0.45" fill="none"/><path d="M4.4 45.6l4.8 4.4" stroke="${G_RED}" stroke-width="0.6"/><path d="M4.6 50l4.4-4.6" stroke="${G_BLUE}" stroke-width="0.6"/>`;
  /* the panel */
  const RH = 11, ph = 9 + rows.length * RH + 3;
  o += `<g data-mb="cell" data-k="${b}pn"><rect x="14" y="8" width="62" height="${ph}" fill="#fffdf6" filter="url(#${b}-sh)"/>`
    + `<rect x="14" y="8" width="62" height="7" fill="#f3efe6"/>`
    + `<text x="17" y="12.9" font-family="JetBrains Mono, monospace" font-size="2.7" font-weight="700" letter-spacing="0.5" fill="${GREY}">GRAPH</text>`
    + rows.map((_, i) => `<line x1="16" x2="74" y1="${17 + (i + 1) * RH}" y2="${17 + (i + 1) * RH}" stroke="rgba(20,19,15,0.12)" stroke-width="0.25"/>`).join("") + `</g>`;
  rows.forEach((r, i) => {
    const cy = 17 + i * RH + RH / 2;
    o += `<circle data-mb="num" data-k="${b}d${i}" cx="21" cy="${cy}" r="2.2" fill="${r.color}"/>`;
    o += texAt(r.tex, 26, cy + 1.7, { em: 5, color: INK, anchor: "start", attrs: `data-mb="num" data-k="${b}e${i}"` });
  });
  /* the plane: the grid, then the axes, then the numbers on them (the grapher's own mono figures) */
  let grid = "";
  for (let v = x0; v <= x1; v++) grid += `<line x1="${X(v).toFixed(2)}" x2="${X(v).toFixed(2)}" y1="${Y(y1).toFixed(2)}" y2="${Y(y0).toFixed(2)}" stroke="rgba(20,19,15,${v ? 0.1 : 0})" stroke-width="0.2"/>`;
  for (let v = y0; v <= y1; v++) grid += `<line x1="${X(x0).toFixed(2)}" x2="${X(x1).toFixed(2)}" y1="${Y(v).toFixed(2)}" y2="${Y(v).toFixed(2)}" stroke="rgba(20,19,15,${v ? 0.1 : 0})" stroke-width="0.2"/>`;
  o += `<g data-mb="cell" data-k="${b}pl"><rect x="${X(x0)}" y="${Y(y1)}" width="${U * (x1 - x0)}" height="${U * (y1 - y0)}" fill="#fffdf8"/>${grid}`
    + `<line x1="${X(x0)}" x2="${X(x1)}" y1="${Y(0)}" y2="${Y(0)}" stroke="${INK}" stroke-width="0.4"/>`
    + `<line x1="${X(0)}" x2="${X(0)}" y1="${Y(y1)}" y2="${Y(y0)}" stroke="${INK}" stroke-width="0.4"/>`;
  for (let v = x0; v <= x1; v++) if (v) o += `<text x="${X(v).toFixed(2)}" y="${(Y(0) + 3.2).toFixed(2)}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="2.3" fill="${GREY}">${v < 0 ? "−" + -v : v}</text>`;
  for (let v = y0; v <= y1; v++) if (v) o += `<text x="${(X(0) - 1.2).toFixed(2)}" y="${(Y(v) + 0.8).toFixed(2)}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="2.3" fill="${GREY}">${v < 0 ? "−" + -v : v}</text>`;
  o += `<text x="${(X(0) - 1.2).toFixed(2)}" y="${(Y(0) + 3.2).toFixed(2)}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="2.3" fill="${GREY}">0</text></g>`;
  /* the lines, edge to edge */
  lines.forEach((L, i) => {
    const ends = [];
    const add = (x, y) => { if (x >= x0 - 1e-9 && x <= x1 + 1e-9 && y >= y0 - 1e-9 && y <= y1 + 1e-9 && !ends.some((e) => Math.hypot(e[0] - x, e[1] - y) < 1e-6)) ends.push([x, y]); };
    if (L.b) { add(x0, (L.c - L.a * x0) / L.b); add(x1, (L.c - L.a * x1) / L.b); }
    if (L.a) { add((L.c - L.b * y0) / L.a, y0); add((L.c - L.b * y1) / L.a, y1); }
    ends.sort((p, q) => p[0] - q[0]);
    const [p, q] = [ends[0], ends[ends.length - 1]];
    o += `<g data-mb="brace" data-mb-key="${b}L${i}"><path d="M${X(p[0]).toFixed(2)} ${Y(p[1]).toFixed(2)} L${X(q[0]).toFixed(2)} ${Y(q[1]).toFixed(2)}" stroke="${L.color}" stroke-width="0.75" fill="none" stroke-linecap="round"/></g>`;
  });
  /* the two points of each line worked out by hand, each with its pair written beside it */
  pts.forEach((P, i) => {
    o += `<circle data-mb="num" data-k="${b}p${i}" cx="${X(P.x).toFixed(2)}" cy="${Y(P.y).toFixed(2)}" r="1.25" fill="${P.color}"/>`;
    o += texAt(`(${P.x},\\,${P.y})`, X(P.x) + (P.dx ?? 2), Y(P.y) + (P.dy ?? -1.6), { em: 3.4, color: P.color, anchor: P.anchor || "start", attrs: `data-mb="num" data-k="${b}q${i}"` });
  });
  /* where they cross: the dashed drop to each axis, the point, the pair */
  if (cross) {
    const cx = X(cross.x), cy = Y(cross.y);
    o += `<g data-mb="brace" data-mb-key="${b}gx"><path d="M${cx.toFixed(2)} ${cy.toFixed(2)} V${Y(0).toFixed(2)}" stroke="${GREEN}" stroke-width="0.45" stroke-dasharray="1.2 0.9" fill="none"/></g>`;
    o += `<g data-mb="brace" data-mb-key="${b}gy"><path d="M${cx.toFixed(2)} ${cy.toFixed(2)} H${X(0).toFixed(2)}" stroke="${GREEN}" stroke-width="0.45" stroke-dasharray="1.2 0.9" fill="none"/></g>`;
    o += `<circle data-mb="num" data-k="${b}x" cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="1.9" fill="${GREEN}" stroke="#fff" stroke-width="0.5"/>`;
    o += texAt(cross.tex, cx + 3, cy - 3, { em: 4.6, color: GREEN, anchor: "start", attrs: `data-mb="num" data-k="${b}xl"` });
  }
  return o;
}
function graphStages(p) {
  const b = p;
  return {
    [`${p}.rail`]: (s, H) => { H.write(key(s, `${b}hi`), 0.1); H.write(key(s, `${b}pn`), 0.9); H.write(key(s, `${b}pl`), 1.3); },
    [`${p}.row0`]: (s, H) => { H.write(key(s, `${b}d0`), 0.1); H.write(key(s, `${b}e0`), 0.4); },
    [`${p}.row1`]: (s, H) => { H.write(key(s, `${b}d1`), 0.1); H.write(key(s, `${b}e1`), 0.4); },
    ...Object.fromEntries([0, 1, 2, 3].map((i) => [`${p}.pt${i}`, (s, H) => { H.write(key(s, `${b}p${i}`), 0.2); H.write(key(s, `${b}q${i}`), 0.5); }])),
    [`${p}.L0`]: (s, H) => H.draw(brace(s, `${b}L0`), 0.1),
    [`${p}.L1`]: (s, H) => H.draw(brace(s, `${b}L1`), 0.1),
    /* both lines at once (the grapher draws a typed line straight away) */
    [`${p}.both`]: (s, H) => {
      H.write(key(s, `${b}d0`), 0.1); H.write(key(s, `${b}e0`), 0.3); H.draw(brace(s, `${b}L0`), 0.6);
      H.write(key(s, `${b}d1`), 1.5); H.write(key(s, `${b}e1`), 1.7); H.draw(brace(s, `${b}L1`), 2.0);
    },
    [`${p}.cross`]: (s, H) => { H.write(key(s, `${b}x`), 0.1); H.sound("ding", 0.2); },
    [`${p}.read`]: (s, H) => { H.draw(brace(s, `${b}gx`), 0.2); H.draw(brace(s, `${b}gy`), 1.4); H.write(key(s, `${b}xl`), 2.4); },
  };
}

/* A card is laid out by MathJax, so it is built the first time a picture asks for it (after the
   film's `ready`), never when the film is defined: built early, every figure fell back to plain text. */
function lazy(make, cfg) {
  let v = null;
  const get = () => (v ??= make(cfg));
  return { c: cfg, get svg() { return get().svg; }, get pos() { return get().pos; }, get at() { return get().at; } };
}

export function simEq() {
  const at = centred(BW, TOP);

  /* ── START: the puzzle written as two cards ── */
  const suE1 = lazy(amCard, { board: "su", id: "a", x: 30, y: 34, w: 60, label: "E_{1}", eqAt: 32, rows: [{ t: ["x", "+", "y", "=", "5"] }] });
  const suE2 = lazy(amCard, { board: "su", id: "b", x: 110, y: 34, w: 60, label: "E_{2}", eqAt: 34, tilt: 1, rows: [{ t: ["2x", "-", "y", "=", "4"] }] });
  const su = () => board(
    line("su1", "\\text{the first number} = x", 100, 11, { em: 5.4 })
    + line("su2", "\\text{the second number} = y", 100, 22, { em: 5.4 })
    + suE1.svg + suE2.svg
    /* the wire: these two go together */
    + `<g data-mb="brace" data-mb-key="suw"><path d="M90 47 C96 41 104 41 110 47" fill="none" stroke="${G_BLUE}" stroke-width="0.6" marker-end="url(#su-ar)"/></g>`
    + line("su3", "\\text{both true at the same time, for the same } x \\text{ and } y", 100, 76, { em: 4.4, color: GREEN }), "su");

  /* ── START: the pairs that fit each one ── */
  const P1 = ["(0,\\,5)", "(1,\\,4)", "(2,\\,3)", "(3,\\,2)", "(4,\\,1)", "(5,\\,0)"];
  const P2 = ["(0,\\,-4)", "(1,\\,-2)", "(2,\\,0)", "(3,\\,2)", "(4,\\,4)", "(5,\\,6)"];
  const PX = (i) => 62 + i * 24;
  const pr = () => board(
    line("pr1", "x + y = 5", 6, 22, { em: 5.6, color: G_RED, anchor: "start" })
    + P1.map((t, i) => line(`pa${i}`, t, PX(i), 22, { em: 4.6 })).join("")
    + line("pr2", "2x - y = 4", 6, 46, { em: 5.6, color: G_BLUE, anchor: "start" })
    + P2.map((t, i) => line(`pb${i}`, t, PX(i), 46, { em: 4.6 })).join("")
    + line("pr3", "\\text{many pairs}", PX(5) + 17, 22, { em: 3.4, color: GREY, anchor: "start" })
    + `<g data-mb="brace" data-mb-key="prr"><path d="M${PX(3) - 11} 13 H${PX(3) + 11} V51 H${PX(3) - 11} Z" fill="none" stroke="${GREEN}" stroke-width="0.8"/></g>`
    + line("pr4", "x = 3,\\ \\ y = 2", PX(3), 64, { em: 5.4, color: GREEN }), "pr");

  /* ── PART 1: SUBSTITUTION ── */
  const sbE1 = lazy(amCard, {
    board: "sb", id: "a", x: 6, y: 4, w: 70, label: "E_{1}", eqAt: 30, rows: [
      { t: ["x", "+", "y", "=", "5"], pick: { at: [0], face: "-x" } },
      { t: ["y", "=", "5", "-", "x"], note: "Take \\(x\\) from both sides", pick: { at: [4], face: "3" } },
      { t: ["y", "=", "5", "-", "3"], note: "Put in \\(x = 3\\)", pick: { at: [2, 3, 4], face: "2" } },
      { t: ["y", "=", "2"], note: "Work out \\(5 - 3\\)" },
    ],
  });
  const sbE2 = lazy(amCard, {
    board: "sb", id: "b", x: 104, y: 4, w: 90, label: "E_{2}", eqAt: 52, tilt: 0.8, rows: [
      { t: ["2x", "-", "y", "=", "4"], pick: { at: [2], face: "5 - x" } },
      { t: ["2x", "-", "(5 - x)", "=", "4"], note: "Put in \\(y = 5 - x\\)", pick: { at: [1, 2], face: "-5 + x" } },
      { t: ["2x", "-", "5", "+", "x", "=", "4"], note: "Open the brackets", pick: { at: [3, 4], face: "3x" } },
      { t: ["3x", "-", "5", "=", "4"], note: "Add it to \\(2x\\)", pick: { at: [1, 2], face: "+5" } },
      { t: ["3x", "=", "9"], note: "Add \\(5\\) to both sides", pick: { at: [0], face: "\\div 3" } },
      { t: ["x", "=", "3"], note: "Divide both sides by \\(3\\)" },
    ],
  });
  const sb = () => {
    const from = sbE1.pos.ar1t4, to = sbE2.pos.br0t2;
    const back = sbE2.pos.br5t2, into = sbE1.pos.ar1t4;
    return board(sbE1.svg + sbE2.svg
      + arrow("sbw", "sb", from.x + 3, from.y - 2, to.x - 1, to.y - 5, -10)
      + arrow("sbx", "sb", 101, back.y - 2, 77, into.y - 2, 26)
      + line("sbt", "2x - 5 - x\\ \\ \\text{is wrong: the bracket takes all of } y", 8, 80, { em: 3.8, color: RED, anchor: "start" })
      + line("sbc", "\\text{check in } E_{2}\\!:\\ \\ 2(3) - 2 = 6 - 2 = 4\\ \\checkmark", 8, 80, { em: 3.8, color: GREEN, anchor: "start" }), "sb");
  };

  /* ── PART 2: ELIMINATION, ADDING ── */
  const elE1 = lazy(amCard, {
    board: "el", id: "a", x: 3, y: 4, w: 58, label: "E_{1}", eqAt: 30, rows: [
      { t: ["x", "+", "y", "=", "5"], pick: { at: [2] } },
      { t: ["3", "+", "y", "=", "5"], note: "Put in \\(x = 3\\)", pick: { at: [0, 1], face: "-3" } },
      { t: ["y", "=", "2"], note: "Take \\(3\\) from both sides" },
    ],
  });
  const elE2 = lazy(amCard, { board: "el", id: "b", x: 139, y: 4, w: 58, label: "E_{2}", eqAt: 31, tilt: 1, rows: [{ t: ["2x", "-", "y", "=", "4"], pick: { at: [1, 2] } }] });
  const elS = lazy(stackCard, {
    board: "el", id: "s", x: 69, y: 4, w: 63, label: "E_{1} + E_{2}", ruleAfter: 1, strikes: [[0, 3, 3], [1, 2, 3]], rows: [
      { note: "\\(E_{1}\\)", cells: ["", "x", "+", "y", "=", "5"] },
      { note: "\\(E_{2}\\)", cells: ["+", "2x", "-", "y", "=", "4"] },
      { note: "Add down each column", cells: ["", "3x", "", "", "=", "9"] },
      { note: "Divide both sides by \\(3\\)", cells: ["", "x", "", "", "=", "3"], color: GREEN },
    ],
  });
  const el = () => {
    const xa = elS.at["3.5"], xb = elE1.pos.ar0t0;
    return board(elE1.svg + elE2.svg + elS.svg
      + arrow("elw", "el", 68, xa.y - 2, 62, xb.y + 11, 0)
      + line("elc", "\\text{check in } E_{2}\\!:\\ \\ 2(3) - 2 = 4\\ \\checkmark", 100, 80, { em: 3.8, color: GREEN }), "el");
  };

  /* ── PART 3: THE GRAPH ── */
  const g1 = () => board(grapher("g1", {
    rows: [{ tex: "x + y = 5", color: G_RED }, { tex: "2x - y = 4", color: G_BLUE }],
    view: [-2, 7, -5, 6],
    lines: [{ a: 1, b: 1, c: 5, color: G_RED }, { a: 2, b: -1, c: 4, color: G_BLUE }],
    pts: [{ x: 0, y: 5, color: G_RED, dx: 2, dy: -0.6 }, { x: 5, y: 0, color: G_RED, dy: -2.2 }, { x: 0, y: -4, color: G_BLUE }, { x: 2, y: 0, color: G_BLUE, dx: -1.4, dy: -1.6, anchor: "end" }],
    cross: { x: 3, y: 2, tex: "(3,\\,2)" },
  }), "g1");

  /* ── PART 4: MULTIPLY, THEN ELIMINATE ── */
  const xE1 = lazy(amCard, {
    board: "x2", id: "a", x: 3, y: 4, w: 62, label: "E_{1}", eqAt: 36, rows: [
      { t: ["3x", "+", "2y", "=", "18"], pick: { at: [0, 1, 2, 3, 4], face: "\\times 3" } },
      { t: ["3(4)", "+", "2y", "=", "18"], note: "Put in \\(x = 4\\)", pick: { at: [0], face: "12" } },
      { t: ["12", "+", "2y", "=", "18"], note: "Work out \\(3(4)\\)", pick: { at: [0, 1], face: "-12" } },
      { t: ["2y", "=", "6"], note: "Take \\(12\\) from both sides", pick: { at: [0], face: "\\div 2" } },
      { t: ["y", "=", "3"], note: "Divide both sides by \\(2\\)" },
    ],
  });
  const xE2 = lazy(amCard, {
    board: "x2", id: "b", x: 135, y: 4, w: 62, label: "E_{2}", eqAt: 38, tilt: 1, rows: [
      { t: ["2x", "+", "3y", "=", "17"], pick: { at: [0, 1, 2, 3, 4], face: "\\times 2" } },
      { t: ["2(4)", "+", "3(3)", "=", "17"], note: "Put in \\(x = 4,\\ y = 3\\)" },
      { t: ["8", "+", "9", "=", "17"], note: "Work it out" },
      { t: ["17", "=", "17\\ \\checkmark"], note: "Both sides match" },
    ],
  });
  const xS = lazy(stackCard, {
    board: "x2", id: "s", x: 69, y: 4, w: 62, label: "E_{3}", ruleAfter: 1, strikes: [[0, 3, 3], [1, 3, 3]], rows: [
      { note: "\\(E_{1} \\times 3\\)", cells: ["", "9x", "+", "6y", "=", "54"] },
      { note: "\\(E_{2} \\times 2\\)", cells: ["-", "4x", "+", "6y", "=", "34"] },
      { note: "Take away, column by column", cells: ["", "5x", "", "", "=", "20"] },
      { note: "Divide both sides by \\(5\\)", cells: ["", "x", "", "", "=", "4"], color: GREEN },
    ],
  });
  const x2 = () => {
    const a0 = xE1.pos.ar0pick, s0 = xS.at["0.1"], b0 = xE2.pos.br0pick, s1 = xS.at["1.5"];
    const xa = xS.at["3.5"], xb = xE1.pos.ar0t0;
    return board(xE1.svg + xE2.svg + xS.svg
      + arrow("x2m1", "x2", a0.r + 1, a0.y - 4, s0.l - 2, s0.y - 3, -6)
      + arrow("x2m2", "x2", b0.l - 1, b0.y + 7, s1.r + 2, s1.y - 2, b0.y + 12)
      + arrow("x2w", "x2", 68, xa.y - 2, 66, xb.y + 11, 0)
      + line("x2l", "\\text{the smallest number both 2 and 3 go into is } 6", 100, 76, { em: 3.8, color: PURPLE })
      + line("x2t", "3 \\times 18 = 54\\ \\ \\text{(every term, both sides)}", 100, 86, { em: 3.8, color: RED }), "x2");
  };
  const g2 = () => board(grapher("g2", {
    rows: [{ tex: "3x + 2y = 18", color: G_RED }, { tex: "2x + 3y = 17", color: G_BLUE }],
    view: [-1, 10, -1, 10],
    lines: [{ a: 3, b: 2, c: 18, color: G_RED }, { a: 2, b: 3, c: 17, color: G_BLUE }],
    pts: [],
    cross: { x: 4, y: 3, tex: "(4,\\,3)" },
  }), "g2");

  /* ── PART 5: WHICH METHOD WHEN ── */
  const sm = () => board(
    line("m1", "\\textbf{Substitution}", 8, 18, { em: 6, color: G_RED, anchor: "start" })
    + line("m1b", "\\text{a letter is alone, or easy to get alone:}\\ \\ y = 5 - x", 8, 27, { em: 4.2, anchor: "start" })
    + line("m2", "\\textbf{Elimination}", 8, 46, { em: 6, color: G_BLUE, anchor: "start" })
    + line("m2b", "\\text{the numbers in front of a letter match, or can be made to:}\\ \\ +y,\\ -y", 8, 55, { em: 4.2, anchor: "start" })
    + line("m3", "\\textbf{The graph}", 8, 74, { em: 6, color: GREEN, anchor: "start" })
    + line("m3b", "\\text{to see it and check it: the crossing point}", 8, 83, { em: 4.2, anchor: "start" }), "sm");

  const pics = { su, pr, sb, el, g1, x2, g2, sm };
  const picAt = Object.fromEntries(Object.keys(pics).map((k) => [k, at]));

  const stages = {
    "su.n1": (s, H) => H.write(key(s, "su1"), 0.2),
    "su.n2": (s, H) => H.write(key(s, "su2"), 0.2),
    ...amStages("su", suE1), ...amStages("su", suE2),
    "su.wire": (s, H) => H.draw(brace(s, "suw"), 0.2),
    "su.same": (s, H) => H.write(key(s, "su3"), 0.3),

    "pr.r1": (s, H) => H.write(key(s, "pr1"), 0.1),
    "pr.p1": (s, H) => { writeAll(H, P1.map((_, i) => key(s, `pa${i}`)), 0.4, 0.55); H.write(key(s, "pr3"), 0.4 + 6 * 0.55); },
    "pr.r2": (s, H) => { H.write(key(s, "pr2"), 0.1); writeAll(H, P2.map((_, i) => key(s, `pb${i}`)), 1.2, 0.6); },
    "pr.ring": (s, H) => { H.draw(brace(s, "prr"), 0.2); H.write(key(s, "pr4"), 1.2); H.sound("ding", 1.2); },

    ...amStages("sb", sbE1), ...amStages("sb", sbE2),
    "sb.reach": (s, H) => H.draw(brace(s, "sbw"), 0.3),
    "sb.trap": (s, H) => { H.write(key(s, "sbt"), 0.2); H.sound("warn", 0.2); },
    "sb.notrap": (s, H) => gone([key(s, "sbt"), brace(s, "sbw")], H),
    "sb.back": (s, H) => H.draw(brace(s, "sbx"), 0.2),
    "sb.check": (s, H) => { gone(brace(s, "sbx"), H); H.write(key(s, "sbc"), 0.3); H.sound("ding", 2.5); },

    ...amStages("el", elE1), ...amStages("el", elE2), ...stackStages("el", elS),
    "el.back": (s, H) => H.draw(brace(s, "elw"), 0.2),
    "el.untint": (s, H) => gone([key(s, "br0p"), key(s, "ar0p")], H),
    "el.check": (s, H) => { H.write(key(s, "elc"), 0.3); H.sound("ding", 2.2); },

    ...graphStages("g1"),
    ...graphStages("g2"),

    ...amStages("x2", xE1), ...amStages("x2", xE2), ...stackStages("x2", xS),
    "x2.lcm": (s, H) => H.write(key(s, "x2l"), 0.3),
    "x2.m1": (s, H) => H.draw(brace(s, "x2m1"), 0.1),
    "x2.m2": (s, H) => H.draw(brace(s, "x2m2"), 0.1),
    "x2.trap": (s, H) => { H.write(key(s, "x2t"), 0.2); H.sound("warn", 0.2); },
    "x2.clear": (s, H) => gone([key(s, "x2l"), key(s, "x2t"), brace(s, "x2m1"), brace(s, "x2m2"), key(s, "ar0p"), key(s, "ar0c"), key(s, "br0p"), key(s, "br0c")], H),
    "x2.back": (s, H) => H.draw(brace(s, "x2w"), 0.2),

    "sm.1": (s, H) => { H.write(key(s, "m1"), 0.1); H.write(key(s, "m1b"), 0.9); },
    "sm.2": (s, H) => { H.write(key(s, "m2"), 0.1); H.write(key(s, "m2b"), 0.9); },
    "sm.3": (s, H) => { H.write(key(s, "m3"), 0.1); H.write(key(s, "m3b"), 0.9); },
  };
  /* the x = 3 found on one card lights the card it goes back into (sb.back draws the arrow) */
  const dings = { "sb.b.r5": 1.4, "sb.a.r3": 1.2, "el.s.r3": 1.4, "el.a.r2": 1.2, "x2.s.r3": 1.4, "x2.a.r4": 1.2, "x2.b.r3": 1.2 };
  Object.entries(dings).forEach(([k, t]) => { const f = stages[k]; stages[k] = (s, H) => { f(s, H); H.sound("ding", t); }; });

  return film({
    paperMm: PAPER, picW: PIC_W, ready: mathLoad(),
    asks: [
      { id: "q1", text: "I am thinking of two numbers. They add up to \\(5\\). Twice the first number, take away the second, is \\(4\\). What are the two numbers?" },
      { id: "q2", text: "Solve together: \\(x + y = 5\\) and \\(2x - y = 4\\)." },
      { id: "q3", text: "Three pencils and two erasers cost \\(18\\) prepcoins. Two pencils and three erasers cost \\(17\\) prepcoins. Find the price of one pencil and one eraser." },
      { id: "q4", text: "Three ways to solve simultaneous equations. Which one, when?" },
    ],
    pics, picAt,
    lines: [
      { id: "k0", receipt: true, sub: "Start", text: "Two equations, one pair", y: 50.5 },
      { id: "k1", receipt: true, sub: "Part 1", text: "Substitution", y: 50.5 },
      { id: "k2", receipt: true, sub: "Part 2", text: "Elimination", y: 50.5 },
      { id: "k3", receipt: true, sub: "Part 3", text: "The graph", y: 50.5 },
      { id: "k4", receipt: true, sub: "Part 4", text: "Multiply first", y: 50.5 },
      { id: "k5", receipt: true, sub: "Part 5", text: "Which method when?", y: 50.5 },
    ],
    stages,
    steps: ({ push }) => {
      /* ── START ── */
      push("Here's a little puzzle. I'm thinking of two numbers.", { on: ["q1", "k0"], transition: "iris", pause: 0.5 });
      push("Add them together, and you get five.", { pause: 0.5 });
      push("Double the first number, take away the second one, and you get four. So, what are my two numbers?", { pause: 1.6 });
      push("We don't know either of them yet. So let's give them names. The first number, we'll call it x.",
        { on: ["su"], add: ["su.n1"], cue: { "su.n1": "the first number" }, pause: 0.4 });
      push("And the second number, we'll call it y. Two letters, for two numbers we're hunting.",
        { add: ["su.n2"], cue: { "su.n2": "the second number" }, pause: 0.6 });
      push("Now let's turn each sentence into maths. They add up to five. So x plus y equals five. That's our first equation, on its own card. E one.",
        { add: ["su.a"], cue: { "su.a": "x plus y" }, pause: 0.6 });
      push("Double the first, that's two x. Take away the second, minus y. And it gives four. Two x minus y equals four. Card E two.",
        { add: ["su.b"], cue: { "su.b": "two x minus y" }, pause: 0.6 });
      push("In Algebra Moves, you can join two cards with a wire, like this. It says these two belong together. We call a pair like this a system.",
        { add: ["su.wire"], cue: { "su.wire": "with a wire" }, pause: 0.6 });
      push("And that's what simultaneous means. Both equations are true at the same time, with the same x, and the same y.",
        { add: ["su.same"], cue: { "su.same": "at the same time" }, pause: 1 });

      push("But why do we need two of them? Let's look at the first one, all by itself. x plus y equals five.",
        { on: ["pr"], off: ["su"], add: ["pr.r1"], transition: "fade", pause: 0.5 });
      push("Nought and five, that works. One and four works. Two and three. Three and two. Four and one. Five and nought. There are lots of pairs.",
        { add: ["pr.p1"], cue: { "pr.p1": "nought and five" }, pause: 0.6 });
      push("So one equation on its own can't tell us the answer. It has too many answers.", { pause: 0.8 });
      push("Now the second one. Two x minus y equals four. Nought and minus four works. One and minus two. Two and nought. Three and two. Four and four. Lots of pairs again.",
        { add: ["pr.r2"], pause: 0.6 });
      push("Look down the two lists. Is there a pair that's in both of them? Find it before I do.", { hold: 4, pause: 0.3 });
      push("Three and two. It's the only pair that makes both equations true. So x is three, and y is two.",
        { add: ["pr.ring"], cue: { "pr.ring": "three and two" }, pause: 0.8 });
      push("Listing pairs worked here, because the numbers were small. With bigger numbers, or fractions, you'd be listing all day. So let's learn three proper ways to find that one pair.",
        { pause: 0.6 });
      push("Substitution. Elimination. And the graph. Same puzzle, all three ways, and they'll all give three and two.", { pause: 1 });

      /* ── PART 1: SUBSTITUTION ── */
      push("Method one is substitution. To substitute means to put one thing in place of another, like a substitute coming on in a football match.",
        { on: ["q2", "sb", "k1"], off: ["q1", "pr", "k0"], add: ["sb.a", "sb.b"], transition: card("Part 1", "Substitution"), pause: 0.6 });
      push("Here's the plan. Get one letter on its own, in one equation. Then put what it equals into the other equation.", { pause: 0.8 });
      push("Which letter is easiest to get alone? Look at E one. The y has no number in front of it. So that's the easy one.", { pause: 0.6 });
      push("Tap the x on card E one. Algebra Moves offers us a move: take x from both sides.",
        { add: ["sb.a.p0"], cue: { "sb.a.p0": "tap the x" }, pause: 0.5 });
      push("Why both sides? An equation is a balance. Whatever you do to one side, you do to the other, or it tips over.", { pause: 0.6 });
      push("So now we have y equals five minus x. That's what y is, written in x.",
        { add: ["sb.a.r1"], cue: { "sb.a.r1": "so now" }, pause: 0.8 });
      push("Now the substitution. On card E two, tap the y. Algebra Moves reaches across to E one, and offers five minus x, to go in its place.",
        { add: ["sb.reach", "sb.b.p0"], cue: { "sb.reach": "reaches across", "sb.b.p0": "tap the y" }, pause: 0.5 });
      push("In it goes. Two x, minus, bracket, five minus x, equals four. Watch the bracket. We're taking away all of y, so we take away all of five minus x.",
        { add: ["sb.b.r1"], cue: { "sb.b.r1": "in it goes" }, pause: 0.6 });
      push("This is where a lot of people slip. Without the bracket, you'd write two x minus five minus x. And that's wrong. The bracket keeps the whole of y together.",
        { add: ["sb.trap"], cue: { "sb.trap": "without the bracket" }, pause: 0.8 });
      push("Next, open the brackets. The minus in front multiplies everything inside. Minus times five is minus five. Minus times minus x is plus x.",
        { add: ["sb.notrap", "sb.b.p1"], cue: { "sb.b.p1": "open the brackets" }, pause: 0.5 });
      push("So we get two x, minus five, plus x, equals four. You follow me so far?",
        { add: ["sb.b.r2"], pause: 1 });
      push("Two x and x are like terms. They're both x's. Tap the x, and the move is: add it to two x. Two x plus one x is three x.",
        { add: ["sb.b.p2"], cue: { "sb.b.p2": "tap the x" }, pause: 0.4 });
      push("Three x minus five equals four.", { add: ["sb.b.r3"], pause: 0.6 });
      push("We want the x's alone. Tap the minus five. Add five to both sides. On the left, minus five and plus five cancel. On the right, four plus five is nine.",
        { add: ["sb.b.p3"], cue: { "sb.b.p3": "tap the minus five" }, pause: 0.4 });
      push("That leaves three x equals nine.", { add: ["sb.b.r4"], pause: 0.6 });
      push("In other words, three lots of x make nine. So what's one x?", { pause: 1.6 });
      push("Tap the three, and divide both sides by three. Nine divided by three is three.",
        { add: ["sb.b.p4"], cue: { "sb.b.p4": "tap the three" }, pause: 0.4 });
      push("x equals three. That's half the job done.", { add: ["sb.b.r5"], pause: 0.8 });
      push("Now for y. Go back to card E one, where y equals five minus x. Tap that x, and put in three.",
        { add: ["sb.back", "sb.a.p1"], cue: { "sb.back": "go back", "sb.a.p1": "tap that x" }, pause: 0.4 });
      push("y equals five minus three.", { add: ["sb.a.r2"], pause: 0.5 });
      push("Work it out. Five take away three is two. So y equals two.",
        { add: ["sb.a.p2", "sb.a.r3"], cue: { "sb.a.r3": "so y equals" }, pause: 0.8 });
      push("Always check your answer, in the equation you didn't use last. Two times three is six. Six take away two is four. And four is what E two says. It works.",
        { add: ["sb.check"], cue: { "sb.check": "two times three" }, pause: 0.8 });
      push("So x is three and y is two. My two numbers were three and two.", { pause: 1 });

      /* ── PART 2: ELIMINATION ── */
      push("Method two is elimination. To eliminate means to get rid of. We're going to make one of the letters disappear completely.",
        { on: ["el", "k2"], off: ["sb", "k1"], add: ["el.a", "el.b"], transition: card("Part 2", "Elimination"), pause: 0.6 });
      push("Same two cards. Now look at the y's. E one has plus y. E two has minus y.",
        { add: ["el.a.l0", "el.b.l0"], cue: { "el.a.l0": "look at the y" }, pause: 0.6 });
      push("Plus y and minus y are opposites. Put them together, and they make nought. They cancel each other out.", { pause: 0.8 });
      push("So we add the two equations together. In Algebra Moves, that's the move: combine with another equation. E one plus E two.",
        { add: ["el.s"], cue: { "el.s": "e one plus e two" }, pause: 0.5 });
      push("Write them one under the other. x's under x's, y's under y's, and the equals signs in a line.",
        { add: ["el.s.r0", "el.s.r1"], cue: { "el.s.r1": "y's under y's" }, pause: 0.6 });
      push("Draw a line, and add down each column, the way you add numbers.", { add: ["el.s.rule", "el.untint"], pause: 0.5 });
      push("x plus two x is three x.", { add: ["el.s.r2:1"], pause: 0.5 });
      push("y plus minus y is nought. The y's are gone. That's the elimination.",
        { add: ["el.s.strike"], cue: { "el.s.strike": "the y's are gone" }, pause: 0.8 });
      push("And five plus four is nine. So three x equals nine.", { add: ["el.s.r2:45"], cue: { "el.s.r2:45": "nine" }, pause: 0.6 });
      push("Divide both sides by three, and x equals three. The same as before.", { add: ["el.s.r3"], pause: 0.8 });
      push("Now for y, put three back into card E one. Three plus y equals five.",
        { add: ["el.back", "el.a.r1"], cue: { "el.a.r1": "three plus y" }, pause: 0.5 });
      push("Take three from both sides. y equals two.",
        { add: ["el.a.p1", "el.a.r2"], cue: { "el.a.r2": "y equals two" }, pause: 0.6 });
      push("And check it in E two. Two threes are six, take away two is four. It works again.",
        { add: ["el.check"], cue: { "el.check": "two threes" }, pause: 0.8 });
      push("Same answer, by a different road. One letter disappeared, and what was left was easy to finish.", { pause: 1 });

      /* ── PART 3: THE GRAPH ── */
      push("Method three is the graph. Every equation with an x and a y is a straight line. And every point on that line is a pair that works.",
        { on: ["g1", "k3"], off: ["el", "k2"], transition: card("Part 3", "The graph"), pause: 0.6 });
      push("Open the graph from the side rail. It's this key, here. The graph panel opens, with the grid beside it.",
        { add: ["g1.rail"], cue: { "g1.rail": "this key" }, pause: 0.6 });
      push("Type the first equation. x plus y equals five. It goes in red.", { add: ["g1.row0"], pause: 0.5 });
      push("Before the line appears, let's see where it comes from. Find two points. When x is nought, y must be five. So, nought and five. Up here, on the y axis.",
        { add: ["g1.pt0"], cue: { "g1.pt0": "nought and five" }, pause: 0.6 });
      push("And when y is nought, x is five. Five and nought. Here, on the x axis.",
        { add: ["g1.pt1"], cue: { "g1.pt1": "five and nought" }, pause: 0.6 });
      push("Two points are all a straight line needs. Join them, and there's the red line. Every point on it adds up to five.",
        { add: ["g1.L0"], cue: { "g1.L0": "join them" }, pause: 0.8 });
      push("Now type the second one, in blue. Two x minus y equals four.", { add: ["g1.row1"], pause: 0.5 });
      push("When x is nought, minus y is four, so y is minus four. Down here.",
        { add: ["g1.pt2"], cue: { "g1.pt2": "down here" }, pause: 0.6 });
      push("And when y is nought, two x is four, so x is two. Two and nought.",
        { add: ["g1.pt3"], cue: { "g1.pt3": "two and nought" }, pause: 0.6 });
      push("Join them. There's the blue line.", { add: ["g1.L1"], cue: { "g1.L1": "join them" }, pause: 0.6 });
      push("Now look where the two lines cross. Can you read that point? Have a go.", { hold: 4, pause: 0.3 });
      push("The red line is every pair for E one. The blue line is every pair for E two. The one point that's on both lines is the pair that makes both true.",
        { add: ["g1.cross"], cue: { "g1.cross": "the one point" }, pause: 0.6 });
      push("Go straight down from it to the x axis. Three. Go across to the y axis. Two. So x is three, and y is two.",
        { add: ["g1.read"], cue: { "g1.read": "straight down" }, pause: 0.8 });
      push("Three methods, and one answer every time. When different roads end at the same place, you can trust the answer.", { pause: 1 });

      /* ── PART 4: MULTIPLY, THEN ELIMINATE ── */
      push("Now a harder one. Three pencils and two erasers cost eighteen prepcoins.",
        { on: ["q3", "k4"], off: ["q2", "g1", "k3"], transition: card("Part 4", "Multiply first, then eliminate"), pause: 0.5 });
      push("Two pencils and three erasers cost seventeen prepcoins. How much is one pencil, and how much is one eraser?", { pause: 1.2 });
      push("Let one pencil cost x, and one eraser cost y. Three pencils and two erasers, three x plus two y, equals eighteen. That's E one.",
        { on: ["x2"], add: ["x2.a"], cue: { "x2.a": "three x plus two y" }, pause: 0.5 });
      push("And two pencils and three erasers, two x plus three y, equals seventeen. E two.",
        { add: ["x2.b"], cue: { "x2.b": "two x plus three y" }, pause: 0.6 });
      push("Can we add them, or take them away, to get rid of a letter? Look at the y's. Two y and three y. They don't match. Neither do the x's. Adding them gets rid of nothing.", { pause: 0.8 });
      push("So we make one of them match. Let's go for the y's. What's the smallest number that two and three both go into?", { pause: 1.6 });
      push("Six. Two times three is six, and three times two is six.", { add: ["x2.lcm"], cue: { "x2.lcm": "six" }, pause: 0.6 });
      push("Tap card E one, and multiply both sides by three. Every term gets multiplied. Three x times three is nine x. Two y times three is six y.",
        { add: ["x2.a.p0"], cue: { "x2.a.p0": "tap card" }, pause: 0.4 });
      push("And the eighteen. Three times eighteen is fifty four. Nine x plus six y equals fifty four.",
        { add: ["x2.s", "x2.m1", "x2.s.r0"], cue: { "x2.s.r0": "nine x plus" }, pause: 0.5 });
      push("Here's the trap. People multiply the letters, and forget the number on the other side. Every term, on both sides, or the balance is broken.",
        { add: ["x2.trap"], cue: { "x2.trap": "here's the trap" }, pause: 0.8 });
      push("Now card E two, times two. Two x times two is four x. Three y times two is six y. Seventeen times two is thirty four.",
        { add: ["x2.b.p0"], cue: { "x2.b.p0": "card e two" }, pause: 0.4 });
      push("Four x plus six y equals thirty four. Written under the first one, column by column.",
        { add: ["x2.m2", "x2.s.r1"], cue: { "x2.s.r1": "four x plus" }, pause: 0.6 });
      push("Look: both have six y. Both plus six y. They're the same, not opposites, so adding won't get rid of them. This time we take away.",
        { add: ["x2.clear"], pause: 0.8 });
      push("Draw the line, and take the bottom from the top. Nine x take away four x is five x.",
        { add: ["x2.s.rule", "x2.s.r2:1"], cue: { "x2.s.r2:1": "nine x take away" }, pause: 0.5 });
      push("Six y take away six y is nought. The y's are gone.",
        { add: ["x2.s.strike"], cue: { "x2.s.strike": "is nought" }, pause: 0.6 });
      push("Fifty four take away thirty four is twenty. So five x equals twenty.",
        { add: ["x2.s.r2:45"], cue: { "x2.s.r2:45": "is twenty" }, pause: 0.6 });
      push("Divide both sides by five. x equals four. So one pencil costs four prepcoins.", { add: ["x2.s.r3"], pause: 0.8 });
      push("Now for y. Go back to card E one, the first one, with the small numbers, and put in four for x. Three times four, plus two y, equals eighteen.",
        { add: ["x2.back", "x2.a.r1"], cue: { "x2.a.r1": "three times four" }, pause: 0.5 });
      push("Three times four is twelve. Twelve plus two y equals eighteen.",
        { add: ["x2.a.p1", "x2.a.r2"], cue: { "x2.a.r2": "twelve plus" }, pause: 0.5 });
      push("Take twelve from both sides. Two y equals six.",
        { add: ["x2.a.p2", "x2.a.r3"], cue: { "x2.a.r3": "two y equals" }, pause: 0.5 });
      push("Divide both sides by two. y equals three. So one eraser costs three prepcoins.",
        { add: ["x2.a.p3", "x2.a.r4"], cue: { "x2.a.r4": "y equals three" }, pause: 0.8 });
      push("Check it in card E two. Two pencils at four is eight. Three erasers at three is nine.",
        { add: ["x2.b.r1", "x2.b.r2"], cue: { "x2.b.r2": "is eight" }, pause: 0.5 });
      push("Eight plus nine is seventeen. Exactly what the question said. A pencil is four prepcoins, an eraser is three.",
        { add: ["x2.b.r3"], cue: { "x2.b.r3": "seventeen" }, pause: 1 });
      push("Let's see it on the graph as well. Open the graph on the side rail, and type both equations in.",
        { on: ["g2"], off: ["x2"], add: ["g2.rail", "g2.both"], transition: "fade", pause: 0.8 });
      push("The red line and the blue line cross at four and three. Four for the pencil, three for the eraser.",
        { add: ["g2.cross", "g2.read"], cue: { "g2.cross": "cross at" }, pause: 0.8 });
      push("But here's something to notice. If the answers had been fractions, say four and a third, the crossing would sit between the grid lines, and you couldn't read it exactly.", { pause: 0.6 });
      push("So the graph is great for seeing the answer, and for checking it. But the algebra gives you the exact answer.", { pause: 1 });

      /* ── PART 5: WHICH METHOD WHEN ── */
      push("Which method should you use, then? Substitution, when one letter is already alone, or easy to get alone. Like y equals five minus x.",
        { on: ["q4", "sm", "k5"], off: ["q3", "g2", "k4"], add: ["sm.1"], transition: card("Part 5", "Which method when?"), pause: 0.6 });
      push("Elimination, when the numbers in front of one letter match, or are opposites. And if they don't, multiply until they do.",
        { add: ["sm.2"], pause: 0.6 });
      push("And the graph, to see what's going on, and to check your answer. The answer is always the point where the lines cross.",
        { add: ["sm.3"], pause: 0.8 });
      push("Whichever road you take, the idea is the same. Find the one pair that makes both equations true. Then put it back into both, and check.");
    },
  });
}
