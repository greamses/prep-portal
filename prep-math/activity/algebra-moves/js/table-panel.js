/* ═══════════════════════════════════════════════════════════════════════════
   THE TABLE, ON PAPER

   Opens from the tool bar: the equation being worked becomes a table of values,
   another one can be put beside it, and where two columns agree the row is lit,
   because that x is the answer to both at once. One key puts the points and the
   equation on the Graph tool in matching colours; while the graph is open it
   follows the table. The maths is in table-values.js.
   ═══════════════════════════════════════════════════════════════════════════ */

import { openPanel, needCss } from "/utils/components/workbook/panels.js";
import { UI } from "/utils/components/ui-icons.js";
import * as A from "./ast.js";
import * as R from "./rational.js";
import { plain } from "./layout.js";
import { buildRow, paintRow } from "./render.js";
import { readValue } from "./formulas.js";
import { columnsFor, lettersOf, meetings, steps, textOf } from "./table-values.js";
import { graphOpen, sendToGraph } from "./rail-open.js";

/* the grapher's own line colours, so a column and its curve match */
const INKS = ["#2d70b3", "#c74440", "#388c46", "#6042a6", "#fa7e19", "#1b8a8f"];
const decimals = (n) => String(+n.toFixed(6));
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

/** Maths set by the canvas's own typesetter. */
function maths(node) {
  const root = node.kind === "eq" || node.kind === "expr" ? node : A.expression(node);
  const box = h("span", "am-tab__maths");
  box.setAttribute("aria-label", plain(node));
  try {
    const row = buildRow(root, 17), svg = paintRow(row, { live: false });
    // its own size, whatever it sits in: a button shrinks an svg to an icon
    svg.style.cssText = `width:${svg.getAttribute("width")}px !important;height:${svg.getAttribute("height")}px !important;max-width:none;flex:none`;
    box.appendChild(svg);
  } catch { box.textContent = plain(node); }
  return box;
}

/**
 *   cards()    the cards on the canvas
 *   active()   the one being worked
 *   linked(c)  the cards wired to it
 *   pretty(n)  E_1 → E₁
 *   say(text, tone)
 */
export function createTablePanel({ cards, active, linked, pretty, say }) {
  let panel = null, body = null;
  let picked = [];                                  // cards in the table, first one sets the letters
  let swap = false;
  let range = { from: "-3", to: "3", by: "1" };
  let held = {};                                    // letter → what was typed
  let typed = null;                                 // x values typed by hand, or null for the range
  let onGraph = false, timer = 0;

  const lineOf = (card) => {
    let eq = card.first;
    if (card.given) for (const [k, v] of Object.entries(card.given)) { const s = columnsGiven(eq, k, v); eq = s; }
    return eq;
  };
  const columnsGiven = (eq, k, v) => {
    const ids = [];
    A.walk(eq, (n) => { if (n.kind === "var" && n.name === k) ids.push(n.id); });
    return ids.reduce((e, id) => A.replace(e, id, A.numberNode(v)), eq);
  };
  const heldValues = (names) => Object.fromEntries(names.held.map((k) => [k, readValue(held[k] ?? "1") || R.rat(1n)]));
  /** The table's letters: the first equation's that needs two, so that x = 2y + 1 and 3x = 9 share an x. */
  const names = () => {
    const lines = picked.map(lineOf);
    return lettersOf(lines.find((l) => A.varsIn(l).length > 1) || lines[0], { swap });
  };
  const build = (card, n) => columnsFor(lineOf(card), n, heldValues(n));

  function open() {
    const all = cards();
    if (!all.length) return say("Put an equation on the canvas first: press +.", "no");
    const start = all.includes(active()) ? active() : all[all.length - 1];
    if (!panel) {
      needCss("/utils/components/workbook.css");
      panel = openPanel({ title: "Table of values", size: { w: 440, h: 600 }, onClose: () => { panel = null; body = null; onGraph = false; } });
      body = panel.body;
      body.classList.add("wb-panel__body--bare", "wb-panel__body--scroll", "am-tab");
    } else panel.raise?.();
    if (!picked.includes(start)) {
      swap = false; typed = null; held = {};
      picked = [start];
      // the equations wired to it come too, when they fit the same table
      for (const c of linked(start)) if (!build(c, names()).error) picked.push(c);
    }
    draw();
  }

  function rows() {
    if (typed) return { xs: typed };
    const read = ["from", "to", "by"].map((k) => readValue(range[k]));
    const bad = ["from", "to", "by"].find((k, i) => !read[i]);
    return bad ? { error: "Type numbers: where x starts, where it stops, and the step." } : steps(...read);
  }

  function draw() {
    if (!body) return;
    picked = cards().filter((c) => picked.includes(c));
    if (!picked.length) { const next = active() && cards().includes(active()) ? active() : cards()[cards().length - 1]; if (next) picked = [next]; }
    const keep = document.activeElement?.dataset?.f;
    body.textContent = "";
    if (!picked.length) return body.append(h("p", "am-tab__say", "Put an equation on the canvas and it can be tabulated here."));
    const n = names();

    /* which equations: a note each, in the order they are on the canvas */
    const pick = h("div", "am-tab__pick");
    pick.setAttribute("role", "group");
    pick.setAttribute("aria-label", "Equations in the table");
    for (const c of cards()) {
      if (c.equation.kind !== "eq" && c.equation.kind !== "expr") continue;
      const on = picked.includes(c);
      if (!on && build(c, n).error && build(c, lettersOf(lineOf(c))).error) continue;      // nothing it could ever show
      const b = h("button", "pp-sticky pp-note-btn am-tab__card");
      b.type = "button";
      b.append(h("b", "", pretty(c.name)), maths(c.first));
      b.setAttribute("aria-pressed", String(on));
      b.addEventListener("click", () => {
        if (on && picked.length > 1) picked = picked.filter((k) => k !== c);
        else if (!on && build(c, n).error) { picked = [c]; swap = false; typed = null; held = {}; }   // other letters: a table of its own
        else if (!on) picked.push(c);
        draw();
      });
      pick.append(b);
    }
    body.append(pick);

    /* the range, the letters held still, and which letter goes in */
    const set = h("div", "am-tab__set");
    const field = (key, label, value, write) => {
      const l = h("label", "am-tab__field");
      const i = h("input");
      i.type = "text"; i.inputMode = "text"; i.value = value; i.dataset.f = key; i.autocomplete = "off"; i.spellcheck = false;
      i.setAttribute("aria-label", label[1]);
      i.addEventListener("change", () => { write(i.value.trim()); draw(); });
      i.addEventListener("keydown", (e) => { if (e.key === "Enter") i.blur(); });
      const name = h("span"); name.append(...label[0]);
      l.append(name, i);
      return l;
    };
    const it = (t) => h("i", "", t);
    set.append(
      field("from", [[it(n.in), " from"], `${n.in} starts at`], range.from, (v) => { range.from = v; typed = null; }),
      field("to", [["to"], `${n.in} stops at`], range.to, (v) => { range.to = v; typed = null; }),
      field("by", [["step"], "Step"], range.by, (v) => { range.by = v; typed = null; }),
    );
    for (const k of n.held) set.append(field(`held-${k}`, [[it(k), " ="], `${k} is held at`], held[k] ?? "1", (v) => { held[k] = readValue(v) ? v : "1"; }));
    const keys = h("span", "am-tab__keys");
    if (picked.some((c) => A.varsIn(lineOf(c)).length > 1)) {
      const s = h("button", "pp-plain am-tab__icon");
      s.type = "button"; s.innerHTML = UI.swap(18);
      s.dataset.tip = `Put in ${n.out} and work out ${n.in}`; s.setAttribute("aria-label", s.dataset.tip);
      s.addEventListener("click", () => { swap = !swap; draw(); });
      keys.append(s);
    }
    const g = h("button", "pp-plain am-tab__icon am-tab__graph");
    g.type = "button"; g.innerHTML = UI.plot(22);
    g.dataset.tip = "Show it on the graph"; g.setAttribute("aria-label", g.dataset.tip);
    g.addEventListener("click", () => graph(true));
    keys.append(g);
    set.append(keys);
    body.append(set);

    /* the columns */
    const cols = [], said = [];
    for (const c of picked) {
      const made = build(c, n);
      if (made.error) { said.push(`${pretty(c.name)}: ${made.error}`); continue; }
      for (const k of made.columns) {
        // 2x + 3 = 11 beside y = 11 would be the same line twice
        if (!cols.some((o) => o.graph === k.graph)) cols.push({ ...k, ink: INKS[cols.length % INKS.length] });
      }
    }
    const made = rows();
    if (made.error) said.push(made.error);
    if (cols.length && made.xs) {
      const xs = made.xs, cells = xs.map((x) => cols.map((k) => k.at(x)));
      const meet = meetings(xs, cells);
      const scroll = h("div", "am-tab__scroll");
      const table = h("table", "am-tab__table");
      const top = h("tr");
      const first = h("th"); first.scope = "col"; first.append(it(n.in)); top.append(first);
      for (const k of cols) {
        const th = h("th"); th.scope = "col"; th.style.setProperty("--ink-of", k.ink);
        if (k.side || cols.length > 1) th.append(maths(k.label)); else th.append(it(n.out));
        top.append(th);
      }
      const head = h("thead"); head.append(top);
      const tb = h("tbody");
      xs.forEach((x, i) => {
        const tr = h("tr", meet.rows.includes(i) ? "is-met" : "");
        const td = h("td"), inp = h("input");
        inp.type = "text"; inp.value = textOf({ exact: true, r: x }); inp.dataset.f = `x${i}`; inp.autocomplete = "off";
        inp.setAttribute("aria-label", `${n.in}, row ${i + 1}`);
        inp.addEventListener("change", () => {
          const v = readValue(inp.value.replace(/−/g, "-"));
          typed = v ? xs.map((o, j) => (j === i ? v : o)) : inp.value.trim() ? xs : xs.filter((_, j) => j !== i);
          if (!typed.length) typed = null;
          draw();
        });
        inp.addEventListener("keydown", (e) => { if (e.key === "Enter") inp.blur(); });
        td.append(inp); tr.append(td);
        cells[i].forEach((v) => { const c = h("td", v && v.length ? "" : "is-none", v && v.length ? v.map(textOf).join(", ") : "—"); if (!v || !v.length) c.setAttribute("aria-label", "no value"); tr.append(c); });
        tb.append(tr);
      });
      table.append(head, tb); scroll.append(table); body.append(scroll);
      if (meet.rows.length) {
        const at = meet.rows.map((i) => textOf({ exact: true, r: xs[i] }));
        said.push(`The columns agree when ${n.in} = ${at.join(" and ")}, so that is where the lines meet.`);
      } else if (meet.between.length) {
        const [a, b] = meet.between[0].map((r) => textOf({ exact: true, r }));
        said.push(`They cross between ${n.in} = ${a} and ${n.in} = ${b}. Try a smaller step.`);
      }
      if (cells.some((r) => r.some((v) => !v || !v.length))) said.push("— means there is no value there.");
      current = { xs, cells, cols };
    } else current = null;
    if (n.held.length && cols.length) said.push(`The graph has two axes, so ${n.held.join(" and ")} ${n.held.length > 1 ? "are" : "is"} held still: this is one slice.`);
    for (const t of said) { const p = h("p", "am-tab__say", t); p.setAttribute("role", "status"); body.append(p); }
    if (keep) body.querySelector(`[data-f="${keep}"]`)?.focus({ preventScroll: true });
    if (onGraph) { clearTimeout(timer); timer = setTimeout(() => graph(false), 250); }
  }
  let current = null;

  /** The table and its equations, as rows the Graph tool keeps. */
  async function graph(pressed) {
    if (!current) return pressed && say("There is no table to draw yet.", "no");
    if (!pressed && !graphOpen()) { onGraph = false; return; }
    const { xs, cells, cols } = current;
    const list = cols.flatMap((k, j) => [
      { src: k.graph, color: k.ink },
      { src: "", color: k.ink, table: cells.flatMap((r, i) => (r[j] || []).map((v) => [decimals(R.toNumber(xs[i])), decimals(v.n)])) },
    ]);
    const ok = await sendToGraph(list, { open: pressed });
    if (pressed) say(ok ? "On the graph: each column is a line in its own colour, with its points on it." : "The graph did not open. Try again in a moment.", ok ? "ok" : "no");
    onGraph = ok;
  }

  return { open, refresh: () => { if (panel) draw(); }, get isOpen() { return !!panel; } };
}
