/* ============================================================================
   TOUR: GRAPHING A SIMULTANEOUS EQUATION FROM A TABLE — on Cartesian Art
   ----------------------------------------------------------------------------
   *"now do a tour video on graphing a simultaneous equation using a table in
   cartesian art"*

       y = x + 1        x + y = 7

   Cartesian Art opened from the menu (Activities > Learning Tools), its Graph
   panel opened from its own tool rail, old lines cleared with its own key. A
   table of values for each equation (its Table key: x and y columns, every
   pair a point), worked out aloud, then the equation typed under it so its
   line runs through those very points, in the same colour. The two tables
   share one row, x = 3 and y = 4, and that is where the lines cross: the
   answer is x = 3, y = 4, checked in both equations.
   ========================================================================== */

import { algebraMoves } from "../tour.js";

const LINE_1 = { eq: "y = x + 1", rows: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] };
const LINE_2 = { eq: "x + y = 7", rows: [[0, 7], [1, 6], [2, 5], [3, 4], [4, 3]] };

export default async function graph(T) {
  const AM = algebraMoves(T);
  const $ = (sel) => T.doc.querySelector(sel);
  const $$ = (sel) => [...T.doc.querySelectorAll(sel)];

  await AM.openFromHome("This is Prep Portal. Today we'll solve a pair of simultaneous equations by drawing them: first a table of values for each one, then the graph.",
    { leaf: "Cartesian Art", under: "Learning Tools", ready: (d) => d.querySelector(".ca-toolrail-btn[data-panel='graph']") && d.querySelector("#eq-table"), cleanUp: false });
  await T.wait(800);

  await T.question("Solve together by drawing graphs: \\(y = x + 1\\) and \\(x + y = 7\\)");
  await T.say("Here's our pair. y equals x plus one, and x plus y equals seven. We want the one x and the one y that make both true.");
  await T.say("This is Cartesian Art: a coordinate plane, with x going across and y going up. It has a graph panel for equations, and it has tables.");

  /* ── THE GRAPH PANEL, cleared ── */
  const rail = await T.find(() => $(".ca-toolrail-btn[data-panel='graph']"));
  /* a tool is on the menu ring: the key, then its menu, then the tool */
  const tool = async (b, after) => {
    if (!$("#ca-ring.is-open")) await T.click(await T.find(() => $("#ca-ring .pp-ring__hub")), { after: 400 });
    const menu = b.closest(".pp-ring__sub").previousElementSibling;
    if (menu.getAttribute("aria-expanded") !== "true") await T.click(menu, { after: 400 });
    await T.click(b, { after });
  };
  await T.sayWhile("Open the menu in the corner, then Graph and view, then the graph panel.", async () => {
    /* any other panel left open from before (the steering pad, the paint box) is put away first,
       by its own key, so the graph panel has the screen to itself */
    const steer = $("#ca-steer-toggle");
    if (steer?.getAttribute("aria-pressed") === "true") await tool(steer, 500);
    for (const b of $$(".ca-toolrail-btn.is-active")) if (b !== rail) await tool(b, 400);
    if (!rail.classList.contains("is-active")) await tool(rail, 900);
  });
  if ($$(".ca-eq-input").some((i) => i.value.trim()) || $(".ca-tbl")) {
    await T.sayWhile("I'll clear the old lines first, with the bin.", () => T.click(T.find(() => $("#eq-clear")), { after: 700 }));
  }

  /* ── A TABLE FOR THE FIRST EQUATION ── */
  const cell = (t, i, j) => T.find(() => $$(".ca-tbl")[t]?.querySelector(`.ca-tbl-in[data-i="${i}"][data-j="${j}"]`));
  const fill = async (t, i, j, v) => { await T.typeValue(await cell(t, i, j), String(v), 120); await T.wait(150); };
  await T.sayWhile("Now press the table key. A table of values: x in one column, y in the other. Every pair we fill in becomes a point on the graph.",
    () => T.click(T.find(() => $("#eq-table")), { after: 800 }));
  await T.sayWhile("First, choose some x values. Small whole numbers make it easy: nought, one, two, three, four.", async () => {
    for (let i = 0; i < 5; i++) await fill(0, i, 0, LINE_1.rows[i][0]);
  });
  await T.say("Now work out y for each one, using y equals x plus one. The rule is: add one.");
  await T.sayWhile("When x is nought, y is nought plus one: one. When x is one, y is two. Two gives three.", async () => {
    for (let i = 0; i < 3; i++) await fill(0, i, 1, LINE_1.rows[i][1]);
  });
  await T.sayWhile("Three gives four. And four gives five. Watch the points appear on the grid as we go.", async () => {
    for (let i = 3; i < 5; i++) await fill(0, i, 1, LINE_1.rows[i][1]);
  });
  await T.say("Look: the five points sit in a perfectly straight line. That's because the equation is a straight line.");
  const lineInput = () => $$(".ca-eq-row:not(.ca-eq-row--table) .ca-eq-input").filter((i) => !i.value.trim()).pop();
  await T.sayWhile("Now type the equation itself, under its table: y equals x plus one. It draws in the same colour, straight through our points.", async () => {
    const inp = await T.find(lineInput);
    await T.typeValue(inp, LINE_1.eq, 110);
    inp.blur();
  });
  await T.wait(600);

  /* ── A TABLE FOR THE SECOND EQUATION ── */
  await T.sayWhile("Now the second equation. Press the table key again for a new table.", () => T.click(T.find(() => $("#eq-table")), { after: 800 }));
  await T.sayWhile("The same x values: nought, one, two, three, four.", async () => {
    for (let i = 0; i < 5; i++) await fill(1, i, 0, LINE_2.rows[i][0]);
  });
  await T.say("This time the rule is x plus y equals seven. So y is whatever makes the pair add up to seven: seven take away x.");
  await T.sayWhile("x nought, y seven. x one, y six. x two, y five.", async () => {
    for (let i = 0; i < 3; i++) await fill(1, i, 1, LINE_2.rows[i][1]);
  });
  await T.sayWhile("x three, y four. And x four, y three.", async () => {
    for (let i = 3; i < 5; i++) await fill(1, i, 1, LINE_2.rows[i][1]);
  });
  await T.sayWhile("Type its equation under it: x plus y equals seven.", async () => {
    const inp = await T.find(lineInput);
    await T.typeValue(inp, LINE_2.eq, 110);
    inp.blur();
  });
  await T.wait(600);

  /* ── THE PAIR IN BOTH TABLES, AND THE CROSSING ── */
  await T.say("Now compare the two tables, row by row. We're looking for the same pair in both.");
  await T.sayWhile("In the first table, x three gives y four.", async () => { const c = await cell(0, 3, 1); await T.point(c); T.ring(c.closest("tr"), 3000); });
  await T.sayWhile("And in the second table, x three gives y four as well. Three and four is the pair that both equations agree on.", async () => { const c = await cell(1, 3, 1); await T.point(c); T.ring(c.closest("tr"), 3000); });
  const grid = await new T.win.Function('return import("/prep-math/activity/cartesian-art/js/grid.js")')();
  const svg = Object.values(grid.layers).find((g) => g?.ownerSVGElement)?.ownerSVGElement;
  /* the marker goes to the crossing too */
  const st = await new T.win.Function('return import("/prep-math/activity/cartesian-art/js/state.js")')();
  st.setCursor(3, 4);
  await T.wait(300);
  if (svg) {
    const at = grid.toPx(3, 4);
    const spot = await T.pointAt(svg, at.x, at.y);
    T.ringAt(spot.x, spot.y, 50, 4000);
  }
  await T.say("And on the graph, it's exactly where the two lines cross: the point three, four. The table and the graph tell the same story.");
  await T.say("So x is three, and y is four. Let's check. Three plus one is four, so the first equation works. Three plus four is seven, so the second works too.");
  await T.say("That's the table method. Make a table for each equation, plot the points, draw the lines, and the answer is the pair both tables share: the point where the lines cross.");
  T.question("");
}
