/* The music under the 3D graph's videos, written as Strudel patterns (strudel.cc).

     cd tools/orchestra && npm install && npm run compose

   One cycle is one bar. Everything is written in C major or A minor; the page moves it to another key,
   and picks the piece, the tunes, the players and the way it grows (js/space/orchestra.js).
   What goes to the site is only music/scores.json: [start in bars, length in bars, MIDI note, strength].
   A phrase is 4 bars. A piece has two halves of two phrases, each with two tunes to choose from. */
import { writeFileSync } from "node:fs";
import { chord, n, note } from "@strudel/core";
import { mini } from "@strudel/mini";
import "@strudel/tonal";

const NAMES = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const midi = (x) => typeof x === "number" ? x : 12 * (Number(x.at(-1)) + 1) + NAMES[x[0].toLowerCase()] + (x[1] === "#" ? 1 : x[1] === "b" && x.length > 2 ? -1 : 0);
const tidy = (x) => Number(x.toFixed(4));
/** The notes of a pattern over eight bars. */
const read = (pattern) => pattern.queryArc(0, 8).filter((h) => h.hasOnset())
  .map((h) => [tidy(+h.whole.begin), tidy(+h.whole.end - +h.whole.begin), midi(h.value.note), tidy(h.value.gain ?? 1)])
  .sort((a, b) => a[0] - b[0] || a[2] - b[2]);
const beats = (text) => mini(text).queryArc(0, 1).filter((h) => h.hasOnset()).map((h) => [tidy(+h.whole.begin), 0, h.value]);

/** Eight bars: the chords, the tunes and what moves under them. */
function half(p, { chords, tunes, bass }) {
  const c = mini(`<${chords}>`);
  return {
    chords: read(chord(c).anchor("c5").mode("below").voicing()),
    bass: read(note(mini(`<${bass}>`)).struct(mini(p.walk))),
    moves: p.moves.map((m) => read(n(mini(m.play)).chord(c).anchor(m.around).voicing().gain(mini(m.strength || "1")))),
    tunes: tunes.map((t) => read(note(mini(`<${t}>`)))),
  };
}

const pieces = [
  {
    title: "Carnival waltz", beats: 3, bpm: [150, 178], walk: "x ~ ~", solo: ["clarinet", "flute", "oboe"], full: ["violins", "trumpets"],
    moves: [
      { by: ["pizzicato", "marimba"], play: "~ [0,1,2] [0,1,2]", around: "c5", strength: "0 .8 .65" },
      { by: ["harp"], play: "0 1 2 3 2 1", around: "g4", strength: "1 .7 .7 .8 .7 .7" },
    ],
    drums: { tap: "~ .5 .4", triangle: "~ .5 ~", ride: "~ ~ .3" },
    A: { chords: "C C G7 G7 G7 G7 C C", bass: "c2 g2 g2 d2 g2 b1 c2 g2", tunes: [
      "[e5@2 g5] [c6@2 g5] [f5@2 g5] b5 [g5@2 f5] [b5@2 d6] [c6 g5 e5] c5",
      "[g4 c5 e5] g5 [f5 d5 b4] g4 [b4 d5 f5] [b5@2 g5] [e5@2 d5] c5"] },
    B: { chords: "F F C C D7 D7 G G7", bass: "f2 c2 c2 g2 d2 a2 g2 g2", tunes: [
      "[a5@2 f5] [c6@2 a5] [g5@2 e5] c6 [f#5@2 a5] [d6@2 c6] [b5@2 g5] [d5 f5 g5]",
      "[c6 a5 f5] [a5@2 c6] [e5 g5 c6] [e6@2 c6] [d6 c6 a5] [f#5@2 a5] [g5 b5 d6] [f5@2 g5]"] },
  },
  {
    title: "Morning light", beats: 4, bpm: [84, 98], walk: "x", solo: ["flute", "oboe", "clarinet"], full: ["violins", "horns"],
    moves: [
      { by: ["harp"], play: "0 1 2 3 4 3 2 1", around: "c5", strength: "1 .7 .7 .75 .9 .7 .7 .7" },
      { by: ["pizzicato", "harp"], play: "0 2 1 2 3 2 1 2", around: "g5", strength: ".9 .6 .6 .6 .8 .6 .6 .6" },
    ],
    drums: { triangle: ".4 ~ ~ ~", ride: "~ ~ .3 ~" },
    A: { chords: "C Em F G Am F C G", bass: "c2 b1 a1 g1 a1 f1 g1 g1", tunes: [
      "[e5@3 g5] [b5@2 g5@2] [a5@3 c6] [b5@2 d5@2] [c6@2 b5 a5] [a5@2 g5 f5] [e5@2 g5@2] d5",
      "[g5@2 e5@2] [g5@2 b5@2] [c6@3 a5] g5 [e5@2 a5@2] [c6@2 a5@2] [g5@3 e5] [d5@2 g5@2]"] },
    B: { chords: "F G Em Am Dm7 G C G", bass: "f1 g1 e1 a1 d2 g1 c2 b1", tunes: [
      "[c6@2 a5@2] [b5@2 d6@2] [g5@3 b5] [c6@2 e5@2] [f5@2 a5@2] [b5@2 g5@2] c6 [b5@2 g5@2]",
      "[a5@3 c6] [d6@2 b5@2] [e6@2 b5@2] [c6@3 a5] [a5@2 f5@2] [d5@2 b5@2] [g5@2 e5@2] [d5@2 g5@2]"] },
  },
  {
    title: "Grand parade", beats: 4, bpm: [110, 126], walk: "x ~ x ~", solo: ["trumpets", "clarinet", "horns"], full: ["violins", "trumpets"],
    moves: [
      { by: ["spiccato"], play: "~ [0,1,2] ~ [0,1,2]", around: "c5", strength: "0 .8 0 .7" },
      { by: ["spiccato", "pizzicato"], play: "0 1 2 1 0 1 2 1", around: "g5", strength: "1 .6 .7 .6 .9 .6 .7 .6" },
    ],
    drums: { snare: ".7 ~ [.45 .45] .5 .7 [~ .4] .5 [.4 .45]", timpani: ".7 ~ ~ ~ .5 ~ ~ ~" },
    A: { chords: "C C F C Am D7 G G", bass: "c2 c2 f1 c2 a1 d2 g1 g1", tunes: [
      "[c5@3 d5 e5@2 g5@2] [e5 c5] [a5@3 g5 f5@2 a5@2] g5 [a5@3 b5 c6@2 a5@2] [f#5 d5] [g5@3 a5 b5@2 d6@2] g5",
      "[e5 g5 c6@2] [g5 e5] [f5 a5 c6@2] [g5@3 e5] [c6 a5 e5@2] [d5 f#5 a5@2] [b5 d6] g5"] },
    B: { chords: "F C G C F C D7 G7", bass: "f1 c2 g1 c2 f1 e1 d2 g1", tunes: [
      "[c6@2 a5 f5] [g5 e5] [d5 g5 b5 d6] c6 [a5@2 c6 a5] [g5 c5] [f#5 a5 d6 c6] [b5 f5]",
      "[a5@3 a5 c6@4] [g5@3 g5 e5@4] [b5@3 b5 d6@4] [e6 c6] [c6@3 a5 f5@4] [e5 g5] [a5@3 a5 f#5@4] [g5 b5]"] },
  },
  {
    title: "Lagos morning", beats: 4, bpm: [106, 120], walk: "x ~ ~ x ~ ~ x ~", solo: ["flute", "clarinet", "marimba"], full: ["trumpets", "violins"],
    moves: [
      { by: ["marimba"], play: "0 2 1 3 2 1 3 2", around: "c5", strength: "1 .7 .7 .9 .7 .7 .9 .7" },
      { by: ["pizzicato", "marimba"], play: "3 ~ 1 2 ~ 3 1 ~", around: "g5", strength: ".9 0 .7 .8 0 .9 .7 0" },
    ],
    drums: { bell: ".6 ~ ~ .5 ~ ~ .6 ~ ~ ~ .5 ~ .6 ~ ~ ~", shaker: ".6 .3 .5 .3 .6 .3 .5 .3", tap: "~ ~ .5 ~ ~ ~ .5 [~ .3]" },
    A: { chords: "C F G C C F G C", bass: "c2 f1 g1 c2 c2 f1 g1 c2", tunes: [
      "[e5 g5 ~ g5 ~ e5 g5 ~] [a5 ~ a5 c6 ~ a5 f5 ~] [b5 ~ g5 b5 ~ d6 b5 ~] [c6 ~ g5 e5 ~ c5 ~ ~] [g5 e5 ~ g5 ~ c6 g5 ~] [a5 c6 ~ a5 ~ f5 a5 ~] [g5 b5 ~ d6 ~ b5 g5 ~] [e5 ~ d5 c5@2 ~ ~ ~]",
      "[c5 e5 g5 ~ e5 g5 ~ c6] [~ a5 ~ f5 a5 ~ c6 ~] [~ d6 ~ b5 g5 ~ b5 ~] [c6 ~ ~ g5 ~ e5 c5 ~] [c5 e5 g5 ~ e5 g5 ~ e6] [~ c6 ~ a5 f5 ~ a5 ~] [~ b5 ~ d6 b5 ~ g5 ~] [c6@2 ~ g5 c6@2 ~ ~]"] },
    B: { chords: "Am F C G F G C C", bass: "a1 f1 c2 g1 f1 g1 c2 c2", tunes: [
      "[a5 ~ e5 a5 ~ c6 ~ a5] [a5 ~ f5 a5 ~ c6 ~ ~] [g5 ~ e5 g5 ~ c6 ~ g5] [d5 ~ g5 b5@2 ~ ~ ~] [c6 ~ a5 f5 ~ a5 ~ c6] [d6 ~ b5 g5 ~ b5 ~ d6] [e6 ~ c6 g5 ~ e5 ~ g5] [c6@2 ~ ~ ~ ~ ~ ~]",
      "[c6@3 a5@3 e5@2] [f5@3 a5@3 c6@2] [e6@3 c6@3 g5@2] [b5@3 g5@3 d5@2] [a5@3 c6@3 a5@2] [b5@3 d6@3 b5@2] [c6 ~ g5 c6 ~ e6 ~ c6] [g5@2 ~ ~ ~ ~ ~ ~]"] },
  },
  {
    title: "The quest", minor: true, beats: 4, bpm: [122, 140], walk: "x ~ ~ ~ x ~ x ~", solo: ["horns", "clarinet", "oboe"], full: ["violins", "horns"],
    moves: [
      { by: ["spiccato"], play: "0 0 1 0 2 0 1 0", around: "e5", strength: "1 .55 .75 .55 .9 .55 .75 .55" },
      { by: ["lowspiccato"], play: "0 0 0 1 0 0 2 1", around: "a3", strength: "1 .6 .6 .8 .9 .6 .8 .7" },
    ],
    drums: { timpani: ".8 ~ ~ ~ .5 ~ .45 .5", tap: "~ ~ .4 ~ ~ ~ .4 .3" },
    A: { chords: "Am F C G Am F Dm E", bass: "a1 f1 c2 g1 a1 f1 d2 e1", tunes: [
      "[a4@3 c5] [c5 a4] [g4@2 c5 e5] d5 [e5@3 c5] [f5 a5] [f5@2 e5 d5] e5",
      "[e5 a5] [c6 a5] [g5@3 e5] [d5 b5] [c6@2 b5 a5] [a5 f5] [d5 f5] g#5"] },
    B: { chords: "F G Am Am F G E E", bass: "f1 g1 a1 a1 f1 g1 e1 e1", tunes: [
      "[a5 c6] [b5 d6] [c6@3 b5] a5 [c6 a5] [b5 g5] [g#5 b5] e5",
      "[f5@2 a5 c6] [d6@2 b5 g5] [e6@3 d6] c6 [a5@2 c6 a5] [g5@2 b5 d6] [e6 b5] g#5"] },
  },
  {
    title: "Night garden", beats: 4, bpm: [66, 76], walk: "x", solo: ["clarinet", "oboe", "flute"], full: ["violins", "flute"],
    moves: [
      { by: ["harp"], play: "0 2 1 3 2 4 3 2", around: "e5", strength: ".9 .6 .6 .7 .7 .8 .7 .6" },
      { by: ["glockenspiel", "harp"], play: "3 ~ 2 ~ 1 ~ 2 ~", around: "g5", strength: ".8 0 .6 0 .6 0 .6 0" },
    ],
    drums: { triangle: ".35 ~ ~ ~" },
    A: { chords: "C^7 Am7 F^7 G Em Am Dm7 G", bass: "c2 a1 f1 g1 e1 a1 d2 g1", tunes: [
      "[e5 g5] [e5@3 c5] [a5@2 g5 e5] d5 [g5 b5] [c6 a5] [f5 a5] g5",
      "[g5@3 b5] [c6 e5] [c6 a5] [b5@3 g5] [b5 e5] [a5 c6] [d6@2 c6 a5] [b5 g5]"] },
    B: { chords: "F^7 Em Dm C F^7 Em Dm G", bass: "f1 e1 d2 c2 f1 e1 d2 g1", tunes: [
      "[a5 c6] [b5 g5] [a5 f5] e5 [c6 a5] [g5 e5] [f5 a5] [g5 d5]",
      "[c6@3 a5] [g5@3 b5] [a5 d6] [c6 g5] [a5@2 c6 e6] [d6 b5] [a5 f5] [g5 b5]"] },
  },
];

const out = pieces.map((p) => ({
  title: p.title, beats: p.beats, bpm: p.bpm, minor: !!p.minor, solo: p.solo, full: p.full,
  moves: p.moves.map((m) => m.by),
  drums: Object.fromEntries(Object.entries(p.drums).map(([k, v]) => [k, beats(v)])),
  A: half(p, p.A), B: half(p, p.B),
}));
const file = new URL("../../prep-math/activity/cartesian-art/music/scores.json", import.meta.url);
writeFileSync(file, JSON.stringify(out));

// a tune may lean on a note outside the chord, but not for long and not on the first beat
for (const p of out) for (const h of ["A", "B"]) {
  const wrong = [];
  for (const [t, tune] of p[h].tunes.entries()) for (const [at, long, m] of tune) {
    const under = p[h].chords.filter((c) => c[0] === Math.floor(at)).map((c) => c[2] % 12);
    if (!under.includes(m % 12) && (long >= 0.5 || at % 1 === 0)) wrong.push(`tune ${t} bar ${Math.floor(at) + 1} ${m}`);
  }
  const all = (k) => [...new Set(k.map((x) => x[2]))].sort((a, b) => a - b);
  console.log(p.title, h, "chords", all(p[h].chords)[0], "to", all(p[h].chords).at(-1), "moves", p[h].moves.map((m) => `${all(m)[0]}-${all(m).at(-1)}`).join(" "), wrong.length ? "outside: " + wrong.join("; ") : "");
}
