// Checks for PrepBoard's pure modules: node scripts/check-whiteboard.mjs
import assert from "node:assert/strict";
import { cleanOp, cleanBeat, boardSummary, OP_NAMES } from "../prepbot-board/js/protocol/ops.js";
import { createLayout, makeCanvas, wrapWords, splitAtEquals, overlaps, CANVAS } from "../prepbot-board/js/board/layout.js";
import { headingFor, opening, settle, today } from "../prepbot-board/js/opening.js";
import { niceTicks, makeMapper, compileFn, samplePlot, pathOf } from "../prepbot-board/js/board/plot.js";
import { createScheduler } from "../prepbot-board/js/scheduler.js";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import fs from "node:fs";
import { files } from "./board-models.mjs";
import { buildModel, cleanParts, FORMS } from "../prepbot-board/js/board/build3d.js";
import { RECIPES } from "../prepbot-board/js/board/recipes.js";
import { modelFor, useLibrary } from "../prepbot-board/js/board/model3d.js";
import * as LIBRARY from "../prep-math/activity/cartesian-art/js/space/lessons.js";
import { modelInWords, modelNamed } from "../prepbot-board/js/board/model-names.js";
import { createModel } from "../prep-math/activity/cartesian-art/js/space/model.js";
const { buildSystem, buildUserMessage, modelsFor } = require("../server/lib/whiteboard-prompt.js");
const { createScanner, OPS } = require("../server/lib/whiteboard-protocol.js");
import { objectNamed, OBJECT_NAMES } from "../prepbot-board/js/board/objects.js";
import * as chem from "../virtual-lab/chemistry-2d/js/chem.js";
import { facts } from "./board-lab.mjs";
import { labBook, substance, useChem } from "../prepbot-board/js/board/lab.js";
import { benchOf, dropper, fill, GLASS, glassNamed } from "../prepbot-board/js/board/glass3d.js";
import { shapesOf, timeline, mouthAt } from "../utils/components/speech-shapes.js";

let n = 0;
const t = (name, fn) => {
  try { fn(); n++; } catch (e) { console.error("FAIL", name); throw e; }
};

t("the server lets through exactly the ops the board knows", () => assert.deepEqual([...OPS].sort(), [...OP_NAMES].sort()));
t("a turn that breaks off is noticed, and carried on without the half beat", () => {
  const sc = createScanner();
  assert.equal(sc.push('{"say":"One.","do":[]}\n{"say":"Two is cut o').length, 1);
  assert.ok(sc.broken);
  sc.again();
  assert.ok(!sc.broken);
  assert.equal(sc.push('{"say":"Two.","do":[]}\n{"ask":"Three?","do":[{"op":"liquid","on":"o1","color":"pink"}]}').at(-1).do.length, 0, "a question gave its answer away");
  assert.ok(sc.stopped);
});
t("a line can be put right, rubbed out, and a liquid can change colour", () => {
  assert.deepEqual(cleanOp({ op: "fix", target: "w3", text: "Acid: colourless" }), { op: "fix", id: "w3", target: "w3", text: "Acid: colourless" });
  assert.equal(cleanOp({ op: "erase", target: "w3" }).target, "w3");
  assert.equal(cleanOp({ op: "liquid", on: "o1", color: "pale pink" }).color, "faint pink");
  assert.equal(cleanOp({ op: "liquid", on: "o1", color: "tartan" }), null);
  assert.equal(cleanOp({ op: "object", name: "conical flask", liquid: "colourless" }).glass[0].liquid, "clear", "glass is never a flat drawing"); 
});
t("every piece of laboratory glass is a formula that holds, full or empty", () => {
  for (const name of [...Object.keys(GLASS).map((k) => [k]), ["conical flask", "burette"], ["test tube", "beaker", "gas jar", "funnel"]]) {
    const { doc, pieces } = benchOf(name);
    for (const level of [0, 0.5, 1]) {
      for (const p of pieces) { fill(doc, p, { level, rgb: [80, 160, 230], a: 0.5, bed: level, bits: 1, gas: "CO2", cloud: 1 }); dropper(doc, p, [9, 9, 9], 0.5); }
      const m = createModel()(doc);
      assert.ok(!m.error, `${name}: ${m.id} ${m.field} ${m.error}`);
    }
  }
  assert.equal(glassNamed("Erlenmeyer flask"), "conical flask"); assert.equal(glassNamed("beakers"), "beaker"); assert.equal(glassNamed("glass of water"), null);
});
t("what is seen in a glass is the Chemistry Bench's answer, never the AI's", () => {
  useChem(chem);
  const run = (holds, add, more) => labBook().work([cleanOp({ op: "lab", id: "L", glass: [{ name: "test tube", holds, made: { level: 1, rgb: [255, 0, 0], a: 1 } }] }), cleanOp({ op: "mix", id: "x", on: "L", add, seen: "It turns purple.", eq: "A -> B", made: { level: 1, rgb: [255, 0, 0], a: 1 }, drop: { rgb: [1, 1, 1] }, ...more })]);
  const [lab, mix, eq] = run(["copper sulphate"], "NaOH");
  assert.ok(lab.glass[0].made.rgb[2] > lab.glass[0].made.rgb[0], "copper sulfate is blue");
  assert.match(mix.seen, /pale blue precipitate/); assert.ok(mix.made.bed > 0); assert.match(eq.text, /Cu\(OH\)_\{2\}/);
  assert.equal(run(["marble chips"], "hydrochloric acid")[1].made.gas, "CO2");
  assert.equal(run(["copper sulfate"], "unicorn tears").length, 1, "what the lab has not got is not mixed");
  const book = labBook(), beats = [[{ op: "lab", id: "L", glass: [{ name: "beaker", holds: ["copper sulfate"] }] }, { op: "mix", id: "x", on: "L", add: "sodium hydroxide" }], [{ op: "liquid", on: "L", color: "red" }, { op: "write", text: "CuSO4(aq) + 2NaOH(aq) -> Cu(OH)2(s) + Na2SO4(aq)" }]].map((b) => book.work(b.map(cleanOp)));
  assert.equal(beats[0].length, 3); assert.equal(beats[1].length, 0, "the AI neither recolours it nor writes its equation again");
  assert.equal(substance("lime water"), null); assert.equal(substance("dilute sulphuric acid"), "h2so4"); assert.equal(substance("conc. sulfuric acid"), "ch2so4");
  // cleaned again on the board, nothing of it is lost
  assert.deepEqual(cleanOp(mix), mix);
  const ti = labBook().work([cleanOp({ op: "lab", id: "T", glass: [{ name: "conical flask", holds: ["hydrochloric acid", "phenolphthalein"] }, { name: "burette", holds: ["sodium hydroxide"] }] }), cleanOp({ op: "mix", id: "x", on: "T" })]);
  assert.match(ti[1].seen, /pink/); assert.ok(ti[1].left.level < 1); assert.match(ti[2].text, /NaCl/);
});
t("the teacher is told what the lab will show", () => {
  assert.equal(fs.readFileSync(new URL("../server/lib/lab-facts.json", import.meta.url), "utf8").replace(/\r/g, ""), facts(), "run node scripts/board-lab.mjs");
  const m = (topic) => buildUserMessage({ topic, learner: topic, grade: 9 });
  assert.match(m("the reaction of copper sulfate and sodium hydroxide"), /copper\(II\) sulfate \+ sodium hydroxide: A pale blue|sodium hydroxide \+ copper\(II\) sulfate: A pale blue/);
  assert.doesNotMatch(m("fractions"), /LAB RESULTS/);
});
t("a burette is a burette: a long tube with a tap, not a flask", () => {
  for (const n of ["burette", "titration apparatus", "pipette"]) assert.ok(OBJECT_NAMES.includes(objectNamed(n).key), n);
  const b = objectNamed("burette");
  assert.ok(b.h > b.w * 3 && b.parts().tap && b.parts().scale);
});
t("the teacher's writing stops above the face and the keys", () => {
  for (const [a, f] of [[1.8, 0.19], [0.5, 0.17]]) { const C = makeCanvas(a, 0.08, f); assert.ok(C.main.y + C.main.h <= C.h * (1 - f) + 1); }
});
t("the lips: closed on m, b and p, round on oo, stretched on ee, timed by the letters", () => {
  const text = "Mummy, food feels big.", marks = [...text].map((_, i) => i * 0.1), line = timeline(text, 2.2, marks);
  assert.ok(mouthAt(line, 0.05).shut);
  const of = (w) => shapesOf(w).reduce((a, s) => (Math.abs(s.r) > Math.abs(a.r) ? s : a), { r: 0 });
  assert.ok(of("food").r > 0.8 && of("feel").r < -0.8);
  assert.ok(line.every((s) => s.t1 > s.t0 && s.t1 <= 2.21));
  assert.ok(mouthAt(line, 9).quiet && mouthAt([], 1).quiet);
});
t("with no letter times, each phrase finds its own stretch of the sound", () => {
  const loud = [...Array(100).fill(0.2), ...Array(60).fill(0), ...Array(40).fill(0.2)];
  const line = timeline("a long first part of the talk here, then this.", 2, null, loud);
  assert.ok(line.every((s) => s.t1 <= 1.01 || s.t0 >= 1.59), "a mouth moved in the silence");
});
t("a quiz never carries the answer, and a clue stays a clue", () => {
  const turn = (learner) => buildUserMessage({ topic: "x", learner, grade: 8, transcript: [{ role: "tutor", text: "x" }], board: [{ id: "w5", kind: "write", text: "Acid: pink" }] });
  assert.match(turn("Quiz me"), /THIS TURN IS A QUIZ/);
  assert.match(turn("Give me a clue for your question"), /THIS TURN IS A CLUE/);
  assert.match(turn("is it pink in acid?"), /w5 "Acid: pink"/);
  assert.doesNotMatch(turn("Quiz me"), /way in for this turn/);
});

/* ── ops ─────────────────────────────────────────────────────────────── */
t("unknown op dropped", () => assert.equal(cleanOp({ op: "explode" }), null));
t("write needs words", () => assert.equal(cleanOp({ op: "write" }), null));
t("write math shorthand", () => {
  const o = cleanOp({ op: "write", id: "w1", math: "y = 2x + 1" });
  assert.equal(o.text, "$y = 2x + 1$");
  assert.equal(o.as, "step");
});
t("bad id replaced", () => assert.match(cleanOp({ op: "write", id: "<b>", text: "hi" }).id, /^w\d+$/));
t("graph ranges ordered", () => assert.deepEqual(cleanOp({ op: "graph", x: [10, -2], y: [0, 5] }).x, [-2, 10]));
t("graph default ranges", () => assert.deepEqual(cleanOp({ op: "graph", x: [3, 3] }).x, [-1, 10]));
t("point needs numbers", () => assert.equal(cleanOp({ op: "point", on: "g", x: "a", y: 1 }), null));
t("arrow grid clamped", () => assert.deepEqual(cleanOp({ op: "arrow", from: [-5, 2], to: [14, 3] }).to, [10, 3]));
t("arrow zero length dropped", () => assert.equal(cleanOp({ op: "arrow", from: [1, 1], to: [1, 1] }), null));
t("long text cut", () => assert.ok(cleanOp({ op: "write", text: "x".repeat(500) }).text.length <= 180));
t("beat keeps good ops", () => {
  const b = cleanBeat({ say: "Hello", do: [{ op: "write", text: "Hi" }, { op: "nope" }, null] });
  assert.equal(b.do.length, 1);
  assert.equal(b.say, "Hello");
});
t("ask beat", () => assert.equal(cleanBeat({ ask: "Why?" }).ask, true));
t("empty beat dropped", () => assert.equal(cleanBeat({ say: "", do: [] }), null));
t("end beat", () => assert.equal(cleanBeat({ end: true }).end, true));
t("summary", () => {
  const s = boardSummary([{ op: "write", id: "w1", text: "a", as: "step" }, { op: "graph", id: "g", x: [0, 1], y: [0, 1] }]);
  assert.deepEqual(s[1], { id: "g", kind: "graph", x: [0, 1], y: [0, 1] });
});

/* ── 3D models ───────────────────────────────────────────────────────── */
t("the list of 3D models is up to date (node scripts/board-models.mjs)", () => {
  for (const [p, text] of Object.entries(files())) assert.equal(fs.readFileSync(new URL("../" + p, import.meta.url), "utf8").replace(/\r/g, ""), text, p);
});
t("a model by its key, its title and other names", () => {
  for (const [said, key] of [["heart", "heart"], ["The human heart", "heart"], ["Digestive system", "gut"], ["plant cell", "plant"], ["Elephant", "elephant"], ["real", "real"], ["solar system", "planets"], ["", null], ["unicorn", null]]) assert.equal(modelNamed(said), key, said);
});
t("a picture of what the library has becomes its model, and nothing else does", () => {
  for (const [said, key] of [["a realistic elephant standing in the savanna", "elephant"], ["a human heart showing its chambers", "heart"], ["a sea lion", null], ["a salt crystal", null], ["an electron shell", null], ["a cross-section of a green leaf", null], ["a battery cell", null]]) assert.equal(modelInWords(said), key, said);
  assert.equal(cleanOp({ op: "picture", prompt: "a big lion" }).op, "model");
  assert.equal(cleanOp({ op: "build", title: "Heart", parts: [{ form: "ball" }] }).name, "heart");
});
t("ops of 3D models are cleaned, and once more without a change", () => {
  assert.equal(cleanOp({ op: "model", name: "dragon" }), null);
  assert.equal(cleanOp({ op: "view", on: "m1", to: "enter" }).to, "inside");
  assert.equal(cleanOp({ op: "view", on: "m1", to: "explode" }), null);
  const once = cleanOp({ op: "build", id: "m1", title: "Bridge", parts: [{ name: "deck", form: "box", size: [6, 1, 0.2], color: "steel" }, { form: "rod", from: [0, 0, 0], to: [1, 0, 2], thick: 0.1, color: "glass" }, { form: "spiral", turns: 99, count: 3, step: [0, 0, 1], twist: 30 }, { form: "ball", count: 5, ring: 2, orbit: { radius: 3 } }, { form: "wobble" }, { form: "sheet", z: "alert('x')" }] });
  assert.equal(once.parts.length, 4);
  const twice = cleanOp(JSON.parse(JSON.stringify(once)));
  assert.deepEqual(twice.parts, once.parts);
});
t("a formula of the teacher's own is tried before it is let in", () => {
  const own = (x, y, z, more) => cleanParts([{ form: "surface", x, y, z, ...more }]).length;
  assert.equal(own("cos(u)sin(pi v)", "sin(u)sin(pi v)", "cos(pi v)"), 1);
  assert.equal(own("cos(u)", "sin(u)", "1/v"), 0, "flies off");
  assert.equal(own("sqrt(-1-u)", "v", "u"), 0, "has no value");
  assert.equal(own("u", "v", "alert(1)"), 0, "an unknown word");
  assert.equal(own("0", "0", "0"), 0, "nothing to see");
  assert.equal(own("u", "v", "sin(u)", { u: ["3", "1"] }), 0, "runs backwards");
});
useLibrary(LIBRARY);
t("a model that is only named waits for its design", () => {
  const op = cleanOp({ op: "build", id: "m1", title: "Nitrogen cycle" });
  assert.deepEqual(op, { op: "build", id: "m1", title: "Nitrogen cycle", parts: [] });
  assert.deepEqual(cleanOp(op), op);
  assert.equal(cleanOp({ op: "build", title: "Photosynthesis" }).parts.length > 9, true, "one that is ready is not designed again");
  const { buildMakerPrompt, readModel } = require("../server/lib/model-maker.js"), brief = buildMakerPrompt("Water cycle");
  for (const f of FORMS) if (f !== "sheet") assert.ok(brief.includes(f), "the brief names " + f);
  const example = brief.slice(brief.lastIndexOf('{"title"')), made = readModel("```json\n" + example + "\n```");
  assert.equal(cleanParts(made.parts).length, made.parts.length, "its own example is sound");
  assert.equal(readModel(example.slice(0, -130)).parts.length, made.parts.length - 1, "cut short, it keeps what was finished");
  assert.equal(readModel("sorry"), null);
  const m = modelFor(cleanOp({ op: "build", title: "Water cycle x", parts: made.parts }), "Then comes the rain.");
  assert.ok(!m.on.whole && m.auto && m.runs);
  assert.equal(m.on.on.size, 9, "the place and the rain, not yet the vapour");
});
t("words switch on the equations of a part, and only those", () => {
  const see = (key, ...show) => { const m = modelFor({ op: "model", name: key, ...(show.length && { show }) }); return m; };
  for (const [key, word, id] of [["heart", "aorta", "aorta"], ["eye", "retina", "retina"], ["lungs", "alveoli", "sac"], ["gut", "stomach", "stomach"], ["ear", "eardrum", "drum"], ["plant", "chloroplasts", "chloro"], ["elephant", "trunk", "trunk"]]) {
    const { doc, on } = see(key, word), m = createModel()({ ...doc, step: doc.steps.length - 1 });
    assert.ok(!m.error, `${key}: ${m.error}`);
    assert.ok(on.on.has(id) && !on.whole, `${key} ${word}: ${[...on.on]}`);
    assert.equal(m.patches.length, on.on.size, "what is off is not worked out");
    on.all();
    assert.ok(on.whole && createModel()({ ...doc, step: doc.steps.length - 1 }).patches.length > m.patches.length);
  }
  const { on } = see("heart", "left ventricle");
  assert.deepEqual([...on.add(["aorta"])], ["aorta"]);
  assert.deepEqual([...on.add(["aorta"])], []);
  assert.deepEqual(on.said("The blood goes up into the aorta, and the heart rests."), ["Aorta"]);
  assert.ok(see("elephant").on.whole, "an animal is there whole");
  assert.ok(!see("heart").on.whole, "an organ starts from outside");
  assert.ok(see("heart", "all").on.whole);
  const leaf = modelFor(cleanOp(cleanOp({ op: "model", name: "photosynthesis", show: ["guard cells", "chloroplasts"] })));
  assert.equal(leaf.on.on.size, 6, "every row of a part, and nothing else");
  assert.equal(leaf.runs, true);
  assert.ok(!modelFor({ op: "model", name: "heart" }, "This is the mitral valve.").on.on.has("muscle"));
  /* every part a lesson is offered can be switched on by its name */
  for (const m of require("../server/lib/board-models.json")) if (!m.ready && see(m.key).on.named) { const { on } = see(m.key); for (const p of m.parts) assert.ok(on.match(p).length || ["Vitreous humour", "Aqueous humour", "Cytoplasm"].includes(p) || p === m.title, `${m.key}: ${p}`); }
});
t("every form of a built model is a model the 3D graph can draw", () => {
  const need = { rod: { from: [0, 0, 0], to: [0, 0, 2] }, tube: { points: [[0, 0, 0], [1, 0, 1], [2, 1, 0], [3, 0, 1]] }, sheet: { z: "sin(x)cos(y)" }, arrow: { from: [0, 0, 0], to: [1, 0, 2] }, stream: { points: [[0, 0, 0], [1, 0, 1], [2, 1, 0]] }, surface: { x: "(1+.3cos(2pi v))cos(u)", y: "(1+.3cos(2pi v))sin(u)", z: ".3sin(2pi v)" } };
  for (const form of FORMS) for (const more of [{}, { count: 6, ring: 2 }, { count: 3, step: [1, 0, 0] }, { turn: [90, 0, 20] }, ...(["sheet", "stream"].includes(form) ? [] : [{ orbit: { radius: 2, tilt: 30 } }])]) {
    const doc = buildModel(cleanParts([{ form, name: "A part", ...need[form], ...more }])), m = createModel()(doc);
    assert.ok(!m.error, `${form} ${JSON.stringify(more)}: ${m.error}`);
    assert.ok(doc.view.size > 0.5 && doc.view.size < 80, form);
  }
});
t("a beat left open does not swallow the lesson, however the stream is cut up", () => {
  const text = [
    '{"say":"One.","do":[{"op":"build","id":"m1","title":"A","parts":[{"form":"ball","at":[0,0,0]}]}', // "]}" forgotten
    '{"say":"A brace { and a \\"quote\\" in it.","do":[]}',
    '{"say":"Three.","do":[{"op":"write","id":"w1","text":"x"}]}',
    '{"say":"Four.","do":[{"op":"build","id":"m2","parts":[{"form":"ball"}',
    '{"end":true}',
  ].join("\n");
  for (let size = 1; size < 40; size++) {
    const s = createScanner(), beats = [];
    for (let i = 0; i < text.length; i += size) beats.push(...s.push(text.slice(i, i + size)));
    beats.push(...s.end());
    assert.deepEqual(beats.map((b) => b.say || "end"), ["One.", 'A brace { and a "quote" in it.', "Three.", "Four.", "end"], `pieces of ${size}`);
    assert.equal(beats[0].do[0].parts.length, 1);
    assert.equal(beats[3].do[0].parts.length, 1);
  }
  const last = createScanner(), out = [...last.push('{"say":"Only.","do":[{"op":"write","id":"w1","text":"x"}]'), ...last.end()];
  assert.equal(out[0].say, "Only.");
  const pretty = createScanner(), all = [...pretty.push('{"beats":[\n{"say":"a","do":[]},\n{"say":"b","do":[]}\n]}'), ...pretty.end()];
  assert.deepEqual(all.map((b) => b.say), ["a", "b"]);
});
t("a rod keeps its width whichever way it runs", () => {
  for (const to of [[2, 0, 0], [0, 2, 0], [0, -2, 0], [0, 0, 2], [1, 1, 1]]) {
    const { eq } = buildModel(cleanParts([{ form: "rod", from: [0, 0, 0], to, thick: 0.4 }])).nodes.find((x) => x.id === "p0");
    const env = { sqrt: Math.sqrt, min: Math.min, sin: Math.sin, cos: Math.cos };
    const H = (a, c) => Math.hypot(a, c) + 1e-4, N = (a, b, c) => Math.hypot(a, b, c) + 1e-4;
    Object.assign(env, { E: (a, b, c, u) => ((a * b * Math.sin(u)) / N(a, b, c) - c * Math.cos(u)) / H(a, c), F: (a, b, c, u) => ((b * c * Math.sin(u)) / N(a, b, c) + a * Math.cos(u)) / H(a, c), G: (a, b, c, u) => (-H(a, c) * Math.sin(u)) / N(a, b, c) });
    const js = eq.slice(1, -1).replace(/(\d)([vA-Zm])/g, "$1*$2").replace(/\)([A-Z])/g, ")*$1");
    const at = new Function("u", "v", ...Object.keys(env), `return [${js}]`);
    for (const u of [0, 1, 2, 4]) {
      const p = at(u, 0.5, ...Object.values(env)), far = Math.hypot(...p.map((c, i) => c - to[i] / 2));
      assert.ok(Math.abs(far - 0.2) < 0.02, `${to}: ${far}`);
    }
  }
});
t("every ready build is whole: no clue is lost, and the 3D graph can draw it", () => {
  for (const [key, { title, parts }] of Object.entries(RECIPES)) {
    const op = cleanOp({ op: "model", name: key });
    assert.equal(op.op, "build", key);
    assert.equal(op.parts.length, parts.length, key);
    assert.deepEqual(cleanOp({ op: "model", name: title }).parts, op.parts, title);
    const m = createModel()(buildModel(op.parts));
    assert.ok(!m.error, `${key}: ${m.error} at ${m.id}`);
    assert.ok(m.labels.length >= 2, key);
  }
});
t("the prompt offers the models that fit the lesson, with their parts", () => {
  const first = (said) => modelsFor(said)[0]?.key;
  for (const [said, key] of [["How does the heart pump blood?", "heart"], ["photosynthesis", "photosynthesis"], ["plant cell", "plant"], ["explain digestion", "gut"], ["why do volcanoes erupt", "volcano"], ["the solar system", "planets"], ["solve 2x + 5 = 17", undefined], ["simultaneous equations", undefined], ["how do we hear", "ear"], ["What is DNA made of?", "dna"], ["how does a suspension bridge stay up", "bridge"], ["the structure of an atom", "atom"], ["Why does the moon change shape?", "moonphases"], ["what is an eclipse", "eclipse"]]) assert.equal(first(said), key, said);
  const msg = buildUserMessage({ topic: "the heart", learner: "go on", grade: 8, board: [{ id: "m1", kind: "model", name: "heart" }] });
  assert.ok(/Tricuspid valve/.test(msg));
  assert.ok(/gut: Digestive system \(walk-in, opens\)/.test(buildSystem({ grade: 8 })));
});

/* ── layout ──────────────────────────────────────────────────────────── */
t("lines never overlap and turn a page", () => {
  const L = createLayout("landscape");
  const boxes = [];
  let turned = false;
  for (let i = 0; i < 40; i++) {
    let b = L.place("step", { w: 400 + (i % 4) * 200, h: 60 });
    if (b.turn) { turned = true; L.reset(); boxes.length = 0; b = L.place("step", { w: 400, h: 60 }); }
    for (const o of boxes) assert.ok(!overlaps(o, b), "overlap");
    assert.ok(b.x + b.w <= CANVAS.landscape.main.x + CANVAS.landscape.main.w + 0.01, "too wide");
    boxes.push(b);
  }
  assert.ok(turned);
});
t("fit shrinks then asks to break", () => {
  const L = createLayout();
  assert.equal(L.fit(500).scale, 1);
  assert.ok(L.fit(900).scale < 1 && !L.fit(900).tooWide);
  assert.ok(L.fit(3000).tooWide);
});
t("writing sits on the ruled lines", () => {
  for (const aspect of [16 / 9, 1.4, 0.9, 0.46]) {
    const C = makeCanvas(aspect, 0.1), L = createLayout(C), boxes = [];
    for (let i = 0; i < 9; i++) {
      const words = i % 3 !== 2, up = words ? 28 : 40, h = words ? 41 : 70;
      const b = L.place("step", { w: 300, h, up, words, line: 0, lines: 1 });
      if (b.turn) break;
      const base = (b.y + up - C.rule.y) / C.rule.step;
      assert.ok(Math.abs(base - Math.round(base)) < 1e-6, `baseline off the line (${aspect})`);
      for (const o of boxes) assert.ok(o.y + o.h - 9 < b.y, "lines run into each other");
      boxes.push(b);
    }
    assert.ok(boxes.length >= 3, `room for ${boxes.length} lines at ${aspect}`);
    assert.ok(!overlaps(C.main, C.figure), `regions overlap at ${aspect}`);
  }
});
t("a tall board keeps the date and title above the drawing", () => {
  const C = makeCanvas(0.46, 0.08), L = createLayout(C);
  const d = L.place("date", { w: 300, h: 35, up: 25, line: 0, lines: 1 }), t1 = L.place("title", { w: 500, h: 53, up: 37, line: 0, lines: 2 }), t2 = L.place("title", { w: 200, h: 53, up: 37, line: 1, lines: 2 });
  assert.ok(d.y < t1.y && t1.y < t2.y && t2.y + t2.h <= C.figure.y);
  assert.ok(L.place("step", { w: 300, h: 41, up: 28, words: true }).y >= C.main.y);
});
t("every lesson opens with the date and a title", () => {
  const day = new Date(2026, 11, 28);
  const own = { say: "Look.", do: [{ op: "write", id: "w1", as: "title", text: "The heart" }, { op: "write", id: "w2", as: "step", text: "It pumps" }] };
  const [first, rest] = opening(own, { topic: "the heart" }, "check", day);
  assert.deepEqual(first.do.map((o) => o.as || o.op), ["date", "title", "underline"]);
  assert.equal(first.do[0].text, "Monday, 28 December 2026".replace(", ", today(day).includes(",") ? ", " : " "));
  assert.equal(first.do[2].target, "w1");
  assert.deepEqual(rest.do.map((o) => o.id), ["w2"]);
  const lesson = { topic: "can you teach me about the water cycle please?" };
  assert.equal(opening({ say: "Hi.", do: [] }, lesson, "check", day)[0].do[1].text.toLowerCase().includes("water cycle"), true);
  assert.equal(settle(own, lesson).do[0].as, "step"); // ours already stands
  assert.equal(settle({ do: [{ op: "clear" }, own.do[0]] }, lesson).do[1].as, "title"); // a new section has its own
  for (const [said, title] of [["Explain photosynthesis.", "Photosynthesis"], ["How does the heart pump blood?", "How does the heart pump blood?"], ["please", "Please"], ["", "Today's lesson"]]) assert.equal(headingFor({ topic: said }), title);
  assert.equal(headingFor({ topic: "x", materialName: "Chapter 3.pdf" }), "Chapter 3");
  assert.equal(headingFor({ topic: "2x + 5 = 17" }, "homework"), "Homework");
});
t("portrait regions don't overlap", () => assert.ok(!overlaps(CANVAS.portrait.main, CANVAS.portrait.figure)));
t("landscape regions don't overlap", () => assert.ok(!overlaps(CANVAS.landscape.main, CANVAS.landscape.figure)));
t("wrap", () => {
  const lines = wrapWords("the quick brown fox jumps".split(" "), (s) => s.length, 10);
  assert.deepEqual(lines, ["the quick", "brown fox", "jumps"]);
});
t("split at equals", () => {
  assert.deepEqual(splitAtEquals("y = f(a=b) = 3"), ["y", "= f(a=b)", "= 3"]);
  assert.deepEqual(splitAtEquals("x+1"), ["x+1"]);
});

/* ── plot ────────────────────────────────────────────────────────────── */
t("nice ticks", () => {
  assert.deepEqual(niceTicks(0, 10), [0, 2, 4, 6, 8, 10]);
  assert.deepEqual(niceTicks(-1, 1, 4), [-1, -0.5, 0, 0.5, 1]);
});
t("compile forms", () => {
  assert.equal(compileFn("y = 2x + 1")(3), 7);
  assert.equal(compileFn("f(x) = x^2")(4), 16);
  assert.equal(compileFn("x^2 - 3")(2), 1);
  assert.throws(() => compileFn("y = = 2"));
});
t("mapper", () => {
  const m = makeMapper({ x: [0, 10], y: [0, 5] }, { x: 100, y: 100, w: 500, h: 250 });
  assert.equal(m.toX(0), 100);
  assert.equal(m.toX(10), 600);
  assert.equal(m.toY(0), 350);
  assert.equal(m.toY(5), 100);
});
t("sample smooth curve is one line", () => {
  const m = makeMapper({ x: [-3, 3], y: [-1, 9] }, { x: 0, y: 0, w: 600, h: 600 });
  const lines = samplePlot(compileFn("x^2"), m);
  assert.equal(lines.length, 1);
  assert.ok(lines[0].length > 40);
  assert.ok(pathOf(lines).startsWith("M"));
});
t("sample breaks at a jump (1/x)", () => {
  const m = makeMapper({ x: [-4, 4], y: [-4, 4] }, { x: 0, y: 0, w: 600, h: 600 });
  assert.ok(samplePlot(compileFn("1/x"), m).length >= 2);
});
t("sample tan breaks", () => {
  const m = makeMapper({ x: [-6, 6], y: [-5, 5] }, { x: 0, y: 0, w: 600, h: 600 });
  assert.ok(samplePlot(compileFn("tan(x)"), m).length >= 3);
});
t("sample sub-range", () => {
  const m = makeMapper({ x: [0, 10], y: [0, 10] }, { x: 0, y: 0, w: 500, h: 500 });
  const l = samplePlot(compileFn("x"), m, [2, 4]);
  assert.ok(Math.abs(l[0][0][0] - 100) < 1e-6);
});

/* ── server scanner ──────────────────────────────────────────────────── */
const feed = (chunks, opts) => { const sc = createScanner(opts); const out = []; for (const c of chunks) out.push(...sc.push(c)); out.push(...sc.end()); return { out, sc }; };
t("scanner: lines split mid-object", () => {
  const { out } = feed(['{"say":"One.","do":[{"op":"write","te', 'xt":"a"}]}\n{"say":"Tw', 'o."}\n']);
  assert.deepEqual(out.map((b) => b.say), ["One.", "Two."]);
  assert.equal(out[0].do[0].op, "write");
});
t("scanner: fences, prose before, two per line", () => {
  const { out } = feed(['Sure! ```json\n{"say":"A"}{"say":"B"}\n```']);
  assert.deepEqual(out.map((b) => b.say), ["A", "B"]);
});
t("scanner: braces inside strings", () => {
  const { out } = feed(['{"say":"Set {x}","do":[{"op":"write","text":"$f(x) = {x<0: -x, x}$"}]}']);
  assert.equal(out.length, 1);
  assert.equal(out[0].do[0].text, "$f(x) = {x<0: -x, x}$");
});
t("scanner: trailing comma repaired", () => {
  const { out } = feed(['{"say":"Hi","do":[{"op":"clear"},],}']);
  assert.equal(out.length, 1);
});
t("scanner: unknown ops dropped server side", () => {
  const { out } = feed(['{"say":"Hi","do":[{"op":"hack"},{"op":"write","text":"a"}]}']);
  assert.equal(out[0].do.length, 1);
});
t("scanner: stops at ask", () => {
  const { out, sc } = feed(['{"say":"A"}\n{"ask":"Why?"}\n{"say":"never"}']);
  assert.deepEqual(out.map((b) => b.ask || b.say), ["A", "Why?"]);
  assert.ok(sc.stopped);
});
t("scanner: wrapper array of beats", () => {
  const { out } = feed(['{"beats":[{"say":"A"},{"say":"B"}]}']);
  assert.deepEqual(out.map((b) => b.say), ["A", "B"]);
});
t("scanner: plain prose falls back to sentences", () => {
  const text = "A kicked ball moves forward at a steady speed. ".repeat(9) + "Gravity pulls it down.";
  const { out, sc } = feed([text.slice(0, 200), text.slice(200)]);
  assert.ok(sc.stats.prose);
  assert.ok(out.length >= 9);
  assert.equal(out[out.length - 1].say, "Gravity pulls it down.");
});
t("scanner: max beats", () => {
  const { out } = feed([Array.from({ length: 30 }, (_, i) => `{"say":"b${i}"}`).join("\n")]);
  assert.equal(out.length, 18);
});

/* ── scheduler (async) ───────────────────────────────────────────────── */
const tick = () => new Promise((r) => setTimeout(r, 2));
function rig(opts = {}) {
  const log = [];
  const stops = [];
  const voice = { prepare: (text) => { log.push("prep:" + text); let done; return {
    duration: 0.01, ready: opts.slowReady ? new Promise(() => {}) : Promise.resolve(true),
    play: () => new Promise((r) => { done = r; setTimeout(r, 5); }), stop: () => { stops.push(text); done?.(); } }; } };
  const board = { play: (b) => { log.push("draw:" + b.say); return new Promise((r) => setTimeout(r, 5)); }, finishNow: () => log.push("finish") };
  const ev = [];
  const sch = createScheduler({ board, voice, clock: { sleep: () => tick() },
    onBeat: (b) => ev.push("beat:" + b.say), onAsk: (b) => ev.push("ask:" + b.say), onIdle: () => ev.push("idle"), onEnd: () => ev.push("end") });
  return { sch, log, ev, stops };
}
const until = async (f, ms = 2000) => { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > ms) throw new Error("timeout"); await tick(); } };

await (async () => {
  const { sch, ev } = rig();
  sch.begin();
  sch.push({ say: "one", do: [] }); sch.push({ say: "two", do: [] }); sch.done();
  await until(() => ev.includes("idle"));
  assert.deepEqual(ev, ["beat:one", "beat:two", "idle"]); n++;
})();
await (async () => {
  const { sch, ev } = rig();
  sch.begin();
  sch.push({ say: "q", ask: true, do: [] }); sch.push({ say: "after", do: [] }); sch.done();
  await until(() => ev.includes("ask:q"));
  await new Promise((r) => setTimeout(r, 40));
  assert.ok(!ev.includes("beat:after"), "beats after an ask are not said"); n++;
})();
await (async () => { // the question is over before the stream is: it still waits for the learner
  const { sch, ev } = rig();
  sch.begin();
  sch.push({ say: "q", ask: true, do: [] });
  await until(() => ev.includes("ask:q"));
  sch.push({ say: "late", do: [] }); sch.done();
  await new Promise((r) => setTimeout(r, 40));
  assert.deepEqual(ev, ["beat:q", "ask:q"], "a question waits, whenever the stream closes"); n++;
})();
{
  const w = (text) => cleanOp({ op: "write", text }).text;
  assert.equal(w("Too high by about 0.05 cm^3"), "Too high by about 0.05 cm³");
  assert.equal(w("Volume used = $24.50 - 0.00 = 24.50 cm^3$"), "Volume used = $24.50 - 0.00 = 24.50$ cm³");
  assert.equal(w("Area $= 12\\text{ m}^2$"), "Area $= 12\\text{ m}^2$");
  assert.equal(w(w("Final reading is $24.50 cm^3$")), "Final reading is $24.50$ cm³");
  assert.equal(w("$y = 5m^3$"), "$y = 5m^3$", "algebra is left alone"); n++;
}
await (async () => {
  const { sch, ev, stops, log } = rig();
  sch.begin();
  sch.push({ say: "a", do: [] }); sch.push({ say: "b", do: [] }); sch.push({ say: "c", do: [] });
  await until(() => ev.includes("beat:b"));
  const rec = sch.interrupt();
  assert.deepEqual(rec.spoken.map((b) => b.say), ["a"]);
  assert.equal(rec.partial.say, "b");
  assert.ok(stops.includes("b") && log.includes("finish"));
  await new Promise((r) => setTimeout(r, 40));
  assert.ok(!ev.includes("beat:c"), "nothing after an interrupt"); n++;
  sch.push({ say: "stale", do: [] }, 1);
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(!ev.includes("beat:stale")); n++;
})();
await (async () => {
  const { sch, ev } = rig({ slowReady: true });
  sch.begin(); sch.push({ say: "slow", do: [] }); sch.done();
  await until(() => ev.includes("idle"));
  assert.ok(ev.includes("beat:slow"), "a slow voice does not stall the lesson"); n++;
})();

console.log(`check-whiteboard: ${n} checks passed`);
/* ── model quirks ── */
{
  const a = cleanOp({ op: "write", text: "2x + 5 - 5 = 17 - 5" });
  assert.equal(a.text, "$2x + 5 - 5 = 17 - 5$");
  const b = cleanOp({ op: "write", text: "Goal: isolate x" });
  assert.equal(b.text, "Goal: isolate x");
  const c = cleanOp({ op: "write", text: "sin(theta) = 0.5" });
  assert.equal(c.text, "$sin(theta) = 0.5$");
  assert.equal(cleanBeat({ say: "It falls due to $g$." }).say, "It falls due to g.");
  console.log("check-whiteboard: model-quirk checks passed");
}
