/* ============================================================================
   TOUR: A FRUIT SYSTEM OF EQUATIONS — on the real Fruit Sums page
   ----------------------------------------------------------------------------
   *"Do a video on fruits system of equations"*

   Fruit Sums (prep-math/activity/fruit-sums) opened from the menu, on one
   known puzzle (?seed=58&level=starter, so the talk can name its numbers):

       orange + orange + banana          = 18
       orange + orange + orange + banana = 25
       orange + banana + banana          = ?

   The second line is the first line plus ONE more orange, so an orange is
   25 − 18 = 7; then a banana is 18 − 14 = 4; and the last line is 15. Every
   value is typed into the page's own boxes and marked by its own Check. Then
   the same puzzle is turned into letters by the page's own setting: two
   simultaneous equations, solved by elimination without the word ever being
   needed.
   ========================================================================== */

import { algebraMoves } from "../tour.js";

const VALUE = { orange: 7, banana: 4 };

export default async function fruit(T) {
  const AM = algebraMoves(T);
  const $ = (sel) => T.doc.querySelector(sel);
  const $$ = (sel) => [...T.doc.querySelectorAll(sel)];

  await AM.openFromHome("This is Prep Portal. Today, a fruit puzzle. Each fruit stands for a number, and we have to find out which. It's a system of equations, drawn in pictures.",
    { leaf: "Fruit Sums", query: "?seed=58&level=starter", ready: (d) => d.querySelector(".fs-box") && d.querySelector("#fs-check"), cleanUp: false });
  await T.wait(800);

  await T.say("This is Fruit Sums. Every line is a little sum. Each fruit is worth a number, and the same fruit is always worth the same number, everywhere in the puzzle.");

  /* ── THE SETTINGS: the level, fruits or letters, the working boxes ── */
  await T.sayWhile("The gear opens the settings. There are four levels, from Starter up to Hard. We're on Starter, with two fruits.", async () => {
    await T.click(await T.find(() => $("#fs-open-settings")), { after: 800 });
    const lv = await T.find(() => $$("#fs-settings .fs-opt[data-opt='level']").find((b) => b.classList.contains("is-on") || b.getAttribute("aria-checked") === "true"));
    await T.point(lv);
    T.ring(lv);
  });
  const fruitsOpt = await T.find(() => $("#fs-settings .fs-opt[data-opt='letters'][data-val='0']"));
  const lettersOpt = await T.find(() => $("#fs-settings .fs-opt[data-opt='letters'][data-val='1']"));
  const workOpt = await T.find(() => $("#fs-settings .fs-opt[data-opt='work']"));
  await T.sayWhile("You can show the unknowns as fruits, or as letters, the way algebra does. We'll start with fruits.", async () => {
    if (fruitsOpt.getAttribute("aria-checked") !== "true") await T.click(fruitsOpt, { after: 700 });
    else { await T.point(fruitsOpt); T.ring(fruitsOpt); }
  });
  await T.sayWhile("And the working boxes are on: a little box above every fruit, to write down what it's worth.", async () => {
    if (workOpt.getAttribute("aria-pressed") !== "true") await T.click(workOpt, { after: 700 });
    else { await T.point(workOpt); T.ring(workOpt); }
  });
  await T.click(await T.find(() => $("#fs-settings-close")), { after: 800 });

  /* ── READ THE PUZZLE ── */
  const row = (r) => $(`.fs-eq[data-row='${r}']`);
  const boxes = (r) => $$(`.fs-box[data-row='${r}']`);
  const fruitOf = (b) => (/What (\w+) is worth/.exec(b.getAttribute("aria-label") || "") || [])[1];
  await T.sayWhile("Look at the first line. Orange, orange, banana. Together they make eighteen.", async () => { await T.point(row(0)); T.ring(row(0), 3200); });
  await T.sayWhile("Now the second line. Orange, orange, orange, banana. That's twenty five.", async () => { await T.point(row(1)); T.ring(row(1), 3200); });
  await T.say("We don't know a single fruit yet. So how do we start? Put the two lines side by side, and compare them.");
  await T.say("The second line has everything the first line has: two oranges and a banana. Plus one more orange.");
  await T.say("So that one extra orange is the only difference between the lines. And the totals differ by twenty five take away eighteen. That's seven.");
  await T.say("So an orange is worth seven.");

  /* ── FILL THE BOXES ── */
  const fill = async (b, v) => { await T.typeValue(b, String(v), 140); await T.wait(250); };
  await T.sayWhile("Let's write it in. Every orange gets a seven in its box. In the first line, seven and seven.", async () => {
    for (const b of boxes(0).filter((x) => fruitOf(x) === "orange")) await fill(b, VALUE.orange);
  });
  await T.say("Two oranges make fourteen. The first line is eighteen altogether, so the banana is eighteen take away fourteen. Four.");
  await T.sayWhile("A banana is worth four.", async () => {
    for (const b of boxes(0).filter((x) => fruitOf(x) === "banana")) await fill(b, VALUE.banana);
  });
  await T.sayWhile("Now check it against the second line. Seven, seven, seven, and four. Seven and seven is fourteen, and seven more is twenty one, and four more is twenty five. Exactly right.", async () => {
    for (const b of boxes(1)) await fill(b, VALUE[fruitOf(b)]);
  });
  await T.sayWhile("And the last line: orange, banana, banana. Seven, four, and four.", async () => {
    for (const b of boxes("q").length ? boxes("q") : $$(".fs-ask .fs-box:not(#fs-answer)")) await fill(b, VALUE[fruitOf(b)]);
  });
  await T.sayWhile("Seven and four is eleven, and four more is fifteen. So the answer is fifteen.", async () => {
    await fill(await T.find(() => $("#fs-answer")), 15);
  });
  await T.sayWhile("Press check.", async () => { await T.click(await T.find(() => $("#fs-check")), { after: 1200 }); });
  await T.say("Every box gets a tick. Orange is seven, banana is four, and the last line is fifteen.");

  /* ── THE SAME PUZZLE, AS ALGEBRA ── */
  await T.sayWhile("Now here's the clever bit. Open the settings again, and switch the fruits to letters.", async () => {
    await T.click(await T.find(() => $("#fs-open-settings")), { after: 800 });
    await T.click(await T.find(() => $("#fs-settings .fs-opt[data-opt='letters'][data-val='1']")), { after: 900 });
    await T.click(await T.find(() => $("#fs-settings-close")), { after: 900 });
  });
  await T.sayWhile("It's the very same puzzle, written as algebra. The orange is a, and the banana is b.", async () => { await T.point(row(0)); T.ring(row(0), 3000); });
  await T.say("a plus a plus b equals eighteen: two a plus b equals eighteen. And three a plus b equals twenty five. That's a pair of simultaneous equations.");
  await T.say("And what we did with the fruit, taking the first line away from the second so that only one orange was left, is exactly what algebra calls elimination. You've already done it.");
  await T.sayWhile("I'll switch it back to fruit for whoever plays next.", async () => {
    await T.click(await T.find(() => $("#fs-open-settings")), { after: 700 });
    await T.click(await T.find(() => $("#fs-settings .fs-opt[data-opt='letters'][data-val='0']")), { after: 700 });
    await T.click(await T.find(() => $("#fs-settings-close")), { after: 700 });
  });
  await T.say("There are four levels to climb, with three fruits, minus signs, squares and more. Try a puzzle yourself, and see how fast you can solve it.");
}
