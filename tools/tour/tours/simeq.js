/* ============================================================================
   TOUR: SIMULTANEOUS EQUATIONS, ON THE REAL ALGEBRA MOVES
   ----------------------------------------------------------------------------
   From the home page: the menu, Activities, Algebra Moves. The two equations
   typed on its own keypad, then solved on its own cards — by elimination
   (combine the two cards), stepped back, by substitution (one card reaches
   into the other) — and then the side rail's Graph, where the two lines
   cross. What the page writes is what the page writes: PrepBot only taps.
   It plays inside PrepBot's TV (../tour.js tourStep): the set's own title and
   practise cards open and close it.
   ========================================================================== */

import { algebraMoves } from "../tour.js";

export default async function simeq(T) {
  const AM = algebraMoves(T);

  /* ── OPEN THE PAGE ── */
  await T.open("/", (d) => d.querySelector(".nav-main-label"));
  await T.say("This is Prep Portal. I'm going to solve a pair of simultaneous equations, using the real tools on the site. Watch where I click, so you can do it too.");
  await T.wait(1200);   // the home page settles (it can scroll itself as it loads)
  T.win.scrollTo(0, 0);
  const activities = await T.find(() => [...T.doc.querySelectorAll(".nav-main-label")].find((n) => n.textContent.trim() === "Activities"));
  /* the menu is open when its item says so (nav-builder.js puts "open" on the <li>); a closed
     menu keeps its links laid out, only unseen, so a link's box says nothing */
  const isOpen = () => !!activities.closest("li")?.classList.contains("open");
  const leaf = () => [...(activities.closest("li")?.querySelectorAll("a.nav-leaf") || [])].find((a) => a.textContent.trim().startsWith("Algebra Moves"));
  await T.sayWhile("Up in the menu, open Activities.", async () => {
    /* a press that lands while the page is still settling can miss: press again, as anyone would */
    for (let i = 0; i < 3 && !isOpen(); i++) { await T.click(activities, { after: 900 }); }
  });
  const link = await T.find(() => isOpen() && leaf());
  await T.point(link);
  T.ring(link);
  await T.say("Under Prep-Math Activities, there's Algebra Moves. That's the one we want.");
  await T.click(link, { after: 200, follow: false });
  await T.go(link.href, (d) => d.querySelector(".am-key") && d.querySelector(".am-line"));
  await T.wait(1800);   // cards saved from before can arrive a moment after the page

  if (AM.leftovers()) {
    await T.sayWhile("First, a clean canvas. Anything left open from before gets closed.", () => AM.clear());
  }
  await T.say("This is Algebra Moves. You type an equation, tap a term, and pick the move you want to make. It writes the next line for you. And it only offers moves that are allowed, so every line it writes is correct.");

  /* ── SET THE QUESTION ── */
  await T.question("Solve together: \\(x + y = 5\\) and \\(2x - y = 4\\)");
  await T.say("Here's our question. x plus y equals five, and two x minus y equals four. Find x and y.");
  await T.sayWhile("First, set the question. The keypad is already open. x, plus, y, equals, five. Then put it on the canvas.",
    () => AM.keys(["x", "+", "y", "=", "5"]));
  const e1 = await AM.card(1);
  await AM.arrange([e1]);
  await T.say("There's our first card. Algebra Moves names it E one.");
  await AM.openKeypad();
  await T.sayWhile("Now the second one. Two, x, minus, y, equals, four.", () => AM.keys(["2", "x", "−", "y", "=", "4"]));
  const e2 = await AM.card(2);
  await T.sayWhile("And that's E two. I'll line the two cards up side by side, so we can read them together.", () => AM.follow([e1, e2]));

  /* ── METHOD 1: ELIMINATION ── */
  await T.sayWhile("I'll tuck the side rail away for now, to give the cards more room. We'll need it later.", () => AM.rail(false));
  await T.say("Method one is elimination. Look at the y's. E one has plus y, and E two has minus y. If we add the two equations, the y's cancel out.");
  await T.sayWhile("So tap the equals sign on E one, and choose: do something to both sides, or combine with another equation.", async () => {
    await AM.tap(e1, "=");
    await AM.move(/combine with another equation/);
  });
  const line = await T.find(() => T.doc.querySelector(".am-line"));
  await T.sayWhile("It starts the line with E one for us. We type plus E two, and press enter.", async () => {
    await T.typeKeys(line, "+E_2", 260);
    await T.enter(line);
  });
  const e3 = await AM.card(3);
  await AM.follow([e1, e2, e3]);
  const live = (c) => T.log.push({ probe: [AM.live(c)] });
  await T.say("A new card, E three. It's E one and E two added together, side by side: x plus y plus two x minus y, equals five plus four.");
  await T.sayWhile("Now tidy it up. Tap the y, then tap the minus y. Plus y and minus y make nought.", () => AM.join(e3, "y", 0, "y", 1));
  await T.sayWhile("Adding nought changes nothing, so tap the nought and rub it out. The y's are gone. That's the elimination.", async () => { await AM.tap(e3, "0"); await AM.move(/Rub out the 0/); });
  live(e3);
  await T.sayWhile("x and two x are like terms. Tap the x, then the two x. That's three x.", () => AM.join(e3, "x", 0, "x", 1));
  live(e3);
  await T.sayWhile("And five plus four. Tap the five, and add it to four. Nine.", async () => { await AM.tap(e3, "5"); await AM.move(/Add it to 4|together/); });
  live(e3);
  await T.sayWhile("Three x equals nine. Tap the three, and divide both sides by three.", async () => { await AM.tap(e3, "3"); await AM.move(/Divide both sides by 3/); });
  await T.sayWhile("Three x over three: tap the fraction bar and cancel it down. That leaves x.", async () => { await AM.tap(e3, "the fraction bar", 0); await AM.move(/Cancel it down/); });
  live(e3);
  await T.sayWhile("And nine over three. Cancel that down too. Three.", () => AM.either(e3, [["3", 0, /Cancel|Work out/], ["9", 0, /Cancel|Work out/], ["the fraction bar", 0, /Cancel|Work out|decimal/]]));
  live(e3);
  await T.say("x equals three.");
  await T.sayWhile("Now for y. Go back to E one, and tap the x. Algebra Moves offers to put in x equals three, from E three.", async () => { await AM.tap(e1, "x"); await AM.move(/^Use x/); });
  live(e1);
  await T.sayWhile("Three plus y equals five. Tap the three, and take three from both sides.", async () => { await AM.tap(e1, "3"); await AM.move(/Take 3 from both sides/); });
  live(e1);
  await T.sayWhile("Five take away three. Tap the five, and work it out.", () => AM.either(e1, [["5", 0, /Add it to|together|Take it|Work out/], ["−", 0, /together|Work out/], ["3", 0, /Add it to|together|Work out/]]));
  live(e1);
  await T.say("y equals two. So x is three, and y is two. That's elimination: one letter disappeared, and the rest was easy.");

  /* ── METHOD 2: SUBSTITUTION, on the same two cards stepped back ── */
  await T.say("Now let's solve the same question another way. Method two, substitution.");
  const back = () => T.find(() => e1.querySelector('[data-act="back"]'));
  await T.sayWhile("Every card keeps its working, so I can step E one back to the start. Back, back, back.", async () => {
    for (let i = 0; i < 3; i++) await T.click(back(), { after: 500 });
  });
  live(e1);
  await T.sayWhile("And I'll take E three off the canvas. We don't need it this time.", () => T.click(T.find(() => e3.querySelector('[data-act="close"]')), { after: 700 }));
  await AM.follow([e1, e2]);
  await T.say("Substitution means: get one letter on its own, then put what it equals into the other equation.");
  await T.sayWhile("On E one, tap the x, and take x from both sides. Now y equals five minus x.", async () => { await AM.tap(e1, "x"); await AM.move(/Take x from both sides/); });
  live(e1);
  await T.sayWhile("Here's the substitution. On E two, tap the y. Algebra Moves reaches across to E one, and offers five minus x, to go in its place.", async () => {
    await AM.tap(e2, "y");
    await AM.move(/^Use y/);
  });
  live(e2);
  await T.say("See the bracket? We're taking away all of y, so we take away all of five minus x. The bracket keeps it together.");
  await T.sayWhile("Tap the bracket, and open it. Minus five, plus x.", async () => { await AM.tap(e2, "("); await AM.move(/Open the brackets/); });
  live(e2);
  await T.sayWhile("Two x and x are like terms. Tap the x, then the two x. Three x.", () => AM.join(e2, "x", 1, "x", 0));
  live(e2);
  await T.sayWhile("Tap the minus five, and add five to both sides.", async () => { await AM.tap(e2, "5"); await AM.move(/Add 5 to both sides/); });
  await T.sayWhile("Four plus five. Tap the four, add it to five. Nine.", async () => { await AM.tap(e2, "4"); await AM.move(/Add it to 5|together/); });
  live(e2);
  await T.sayWhile("Three x equals nine. Divide both sides by three, and cancel it down.", async () => {
    await AM.tap(e2, "3"); await AM.move(/Divide both sides by 3/);
    await AM.tap(e2, "the fraction bar", 0); await AM.move(/Cancel it down/);
    await AM.either(e2, [["3", 0, /Cancel|Work out/], ["9", 0, /Cancel|Work out/], ["the fraction bar", 0, /Cancel|Work out|decimal/]]);
  });
  live(e2);
  await T.sayWhile("x equals three, again. Now back to E one: tap the x, and put in three.", async () => { await AM.tap(e1, "x"); await AM.move(/^Use x/); });
  await T.sayWhile("Five take away three is two.", () => AM.either(e1, [["5", 0, /Add it to|together|Take it|Work out/], ["−", 0, /together|Work out/], ["3", 0, /Add it to|together|Work out/]]));
  live(e1);
  await T.say("y equals two. The same answer, by a different road.");

  /* ── METHOD 3: THE GRAPH, from the side rail ── */
  await T.say("Method three is the graph. Every equation with an x and a y is a straight line, and the answer is where the two lines cross.");
  T.question("");   // the Graph panel opens where the question hangs
  await T.sayWhile("The graph lives on the side rail. Bring the rail back, and tap the graph.", async () => {
    await AM.rail(true);
    await T.click(await AM.tool("Graph"), { after: 600 });
  });
  const gframe = await T.find(() => T.doc.querySelector("iframe[src*='cartesian-art']"));
  const gdoc = () => gframe.contentDocument;
  await T.find(() => gdoc()?.querySelector(".ca-eq-input"), 45000);
  T.unveil();
  await T.wait(600);
  /* the grapher remembers its last lines: clear them, the way a learner would */
  for (let i = 0; i < 8; i++) {
    const rows = [...gdoc().querySelectorAll(".ca-eq-row")];
    const full = rows.find((r) => r.querySelector(".ca-eq-input")?.value.trim());
    if (!full) break;
    if (i === 0) T.caption("Clearing the old lines first.");
    await T.click(full.querySelector(".ca-eq-del"), { after: 300 });
  }
  const input = (n) => [...gdoc().querySelectorAll(".ca-eq-input")][n];
  await T.sayWhile("Type the first equation. x plus y equals five.", async () => {
    await T.typeValue(input(0), "x + y = 5");
    await T.enter(input(0));
  });
  await T.sayWhile("And the second. Two x minus y equals four.", async () => {
    await T.typeValue(await T.find(() => input(1)), "2x - y = 4");
    input(1).blur();
  });
  await T.wait(800);
  /* where they cross, by the grapher's own measure */
  const grid = await new gframe.contentWindow.Function('return import("/prep-math/activity/cartesian-art/js/grid.js")')();
  const svg = Object.values(grid.layers).find((g) => g?.ownerSVGElement)?.ownerSVGElement;
  if (svg) {
    const at = grid.toPx(3, 2);
    const spot = await T.pointAt(svg, at.x, at.y);
    T.ringAt(spot.x, spot.y);
  }
  await T.say("Two straight lines. Look where they cross. Right here.");
  await T.say("Go down from that point to the x axis: three. Across to the y axis: two. So x is three and y is two, the same answer the cards gave us.");
  await T.say("Three methods, one answer. Elimination, substitution, and the graph, all on Algebra Moves.");
  await T.sayWhile("I'll close the graph, so the canvas is clean for next time.", () => AM.closePanels());

  T.question("");
}
