/* ============================================================================
   TOUR: CHICKENS AND COWS — a word problem, on the real Algebra Moves
   ----------------------------------------------------------------------------
   *"do a word problem on simultaneous equation. chickens and cows. algebra moves"*

   A farmer has chickens and cows: 20 animals, 56 legs. How many of each?
   The point of a word problem is the setting up, so most of the talk is
   there: what the letters stand for, one equation from the heads and one
   from the legs. Then Algebra Moves does the solving, by substitution, on
   its own cards, and the answer is checked by putting the legs back
   together on the canvas. 12 chickens, 8 cows.
   ========================================================================== */

import { algebraMoves } from "../tour.js";

export default async function farm(T) {
  const AM = algebraMoves(T);

  await AM.openFromHome("This is Prep Portal. Today, a word problem: chickens and cows. I'll set it up, then solve it on Algebra Moves. Watch where I click.");

  /* ── THE STORY ── */
  await T.question("A farmer has chickens and cows. Altogether there are \\(20\\) animals and \\(56\\) legs. How many chickens, and how many cows?");
  await T.say("Here's the question. A farmer has chickens and cows. Altogether there are twenty animals, and fifty six legs. How many chickens, and how many cows?");
  await T.say("Two numbers we don't know. The number of chickens, and the number of cows. Two unknowns, so we'll need two equations.");
  await T.say("Let's give them letters that remind us what they are. c for chickens. And k for cows, because c is already taken.");

  /* ── THE TWO EQUATIONS ── */
  await T.say("First equation: count the heads. Every animal has one head. Chickens plus cows makes twenty animals. So c plus k equals twenty.");
  await T.sayWhile("The letters are on the ABC tab of the keypad. c, plus, k, equals, twenty.", () => AM.keys(["c", "+", "k", "=", "2", "0"]));
  const e1 = await AM.card(1);
  await AM.follow([e1]);
  await T.say("That's E one, the heads.");
  await T.say("Second equation: count the legs. A chicken has two legs, so c chickens have two c legs. A cow has four legs, so k cows have four k legs. Altogether, fifty six.");
  await AM.openKeypad();
  await T.sayWhile("Two c, plus four k, equals fifty six.", () => AM.keys(["2", "c", "+", "4", "k", "=", "5", "6"]));
  const e2 = await AM.card(2);
  await T.sayWhile("That's E two, the legs. I'll put the cards side by side.", () => AM.follow([e1, e2]));
  await T.say("Here's the trap. Don't write c plus k equals fifty six. Fifty six is the legs, not the animals. Every number in the story has to go with the right thing.");

  /* ── SOLVE: SUBSTITUTION ── */
  await T.say("Now we solve. In E one, it's easy to get c on its own.");
  await T.sayWhile("Tap the k on E one, and take k from both sides. c equals twenty minus k. The chickens are whatever is left when the cows are taken out of twenty.", async () => {
    await AM.tap(e1, "k"); await AM.move(/Take k from both sides/);
  });
  await T.sayWhile("Now tap the c on E two. Algebra Moves reaches across, and puts in twenty minus k in its place.", async () => {
    await AM.tap(e2, "c"); await AM.move(/^Use c/);
  });
  T.log.push({ probe: [AM.live(e2)] });
  await T.sayWhile("Open the bracket. Two times twenty is forty. Two times minus k is minus two k.", () =>
    AM.either(e2, [["(", 0, /Open the brackets|Multiply it out|Expand/], ["2", 0, /Open the brackets|Multiply it out|Expand/]]));
  T.log.push({ probe: [AM.live(e2)] });
  await T.sayWhile("Minus two k and four k are like terms. Tap one k, then the other. Two k.", () => AM.join(e2, "k", 0, "k", 1));
  T.log.push({ probe: [AM.live(e2)] });
  await T.sayWhile("Forty plus two k equals fifty six. Tap the forty, and take it from both sides.", async () => {
    await AM.tap(e2, "40"); await AM.move(/Take 40 from both sides/);
  });
  T.log.push({ probe: [AM.live(e2)] });
  await T.sayWhile("Fifty six take away forty. Sixteen.", () =>
    AM.either(e2, [["56", 0, /Add it to|together|Work out/], ["−", 0, /together|Work out/], ["40", 0, /Add it to|together|Work out/]]));
  T.log.push({ probe: [AM.live(e2)] });
  await T.sayWhile("Two k equals sixteen. Divide both sides by two, and cancel it down.", async () => {
    await AM.tap(e2, "2"); await AM.move(/Divide both sides by 2/);
    await AM.tap(e2, "the fraction bar", 0); await AM.move(/Cancel it down/);
    await AM.either(e2, [["2", 0, /Cancel|Work out/], ["16", 0, /Cancel|Work out/], ["the fraction bar", 0, /Cancel|Work out|decimal/]]);
  });
  T.log.push({ probe: [AM.live(e2)] });
  await T.say("k equals eight. Eight cows.");
  await T.sayWhile("Now the chickens. Back to E one, where c equals twenty minus k. Tap the k, and put in eight.", async () => {
    await AM.tap(e1, "k"); await AM.move(/^Use k/);
  });
  await T.sayWhile("Twenty take away eight is twelve.", () =>
    AM.either(e1, [["20", 0, /Add it to|together|Take it|Work out/], ["−", 0, /together|Work out/], ["8", 0, /Add it to|together|Work out/]]));
  T.log.push({ probe: [AM.live(e1)] });
  await T.say("c equals twelve. Twelve chickens.");

  /* ── CHECK IT, ON THE CANVAS ── */
  await T.say("Always check a word problem against the story, not against your own equations. Twelve chickens and eight cows: that's twenty animals. Good.");
  await AM.openKeypad();
  await T.sayWhile("And the legs. Let Algebra Moves add them up: two times twelve, plus four times eight.", () => AM.keys(["2", "×", "1", "2", "+", "4", "×", "8"]));
  const e3 = await AM.card(3);
  await AM.follow([e1, e2, e3]);
  await T.sayWhile("Work out each part. Twenty four and thirty two.", async () => {
    for (let i = 0; i < 4; i++) {
      const done = /^\s*56\s*$/.test(AM.live(e3));
      if (done) break;
      await AM.either(e3, [["×", 0, /Work out|Multiply|together/], ["2", 0, /Work out|Multiply|together/], ["+", 0, /together|Work out|Add/], ["24", 0, /Add it to|together|Work out/]]).catch(() => {});
    }
  });
  T.log.push({ probe: [AM.live(e3)] });
  await T.say("Fifty six legs. Exactly what the story said. So the farmer has twelve chickens and eight cows.");
  await T.say("That's how every word problem goes. Name the unknowns. Find one equation for each fact in the story. Then let the algebra do the rest.");
  T.question("");
}
