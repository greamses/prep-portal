import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { language } from "../prep-math/activity/cartesian-art/js/space/math.js";
import { createModel, camera, cutter, fineness, isCut, MOST, point, project, sample } from "../prep-math/activity/cartesian-art/js/space/model.js";
import { lesson, lessons } from "../prep-math/activity/cartesian-art/js/space/lessons.js";
import { rasterizer } from "../prep-math/activity/cartesian-art/js/space/raster.js";
import { pick } from "../prep-math/activity/cartesian-art/js/space/pick.js";
import { facing, roomCamera, route, step, through, trip, wayIn, within } from "../prep-math/activity/cartesian-art/js/space/room.js";
import { between as wallBetween, walls } from "../prep-math/activity/cartesian-art/js/space/sight.js";
import * as forms from "../prep-math/activity/cartesian-art/js/space/forms.js";
import { mp4 } from "../prep-math/activity/cartesian-art/js/space/mp4.js";

const prepare = createModel();
const patch = (model, id) => model.patches.find((p) => p.id === id);
const near = (a, b) => a.forEach((v, i) => assert(Math.abs(v - b[i]) < 1e-8, v + " differs from " + b[i]));

test("cone base, tip, dimensions and shared parameter domains", () => {
  const d = lesson("cone");
  d.vars.r[0] = 1.5;
  d.vars.h[0] = 3;
  const model = prepare(d),
    p = patch(model, "cone");
  assert.deepEqual(p.range, [0, 2 * Math.PI, 0, 1]);
  const at = (u, v) => point(p.matrices[0], ...sample(p, model.vars, u, v));
  near(at(0, 0), [1.5, 0, 0]);
  near(at(Math.PI / 2, 0), [0, 1.5, 0]);
  near(at(Math.PI, 1), [0, 0, 3]);
  d.nodes[0].range = ["0", "pi", "0", "h/6"];
  near(patch(prepare(d), "cone").range, [0, Math.PI, 0, 0.5]);
});

test("all lessons produce finite coordinates and colours at every stage", () => {
  for (const name of Object.keys(lessons)) {
    const doc = lesson(name);
    for (let step = 0; step < doc.steps.length; step++) {
      doc.step = step;
      const model = prepare(doc);
      assert(!model.error, model.error);
      const visible = model.patches.filter((p) => p.visible);
      assert(visible.length);
      for (const p of visible) {
        for (const u of [0, 0.7, Math.PI, Math.PI * 2])
          for (const v of [0, 0.15, 0.5, 0.98, 1]) {
            assert(sample(p, model.vars, u, v).every(Number.isFinite), p.name);
          }
      }
    }
  }
});

test("bounded nested repetition, isolation, and visibility", () => {
  const tree = lesson("tree");
  const model = prepare(tree, "tiers");
  assert.deepEqual(
    model.patches.filter((p) => p.visible).map((p) => p.id),
    ["fan", "twig", "stalk", "spray"],
  );
  assert.equal(patch(model, "fan").matrices.length, 216);
  tree.nodes.find((n) => n.id === "tiers").hidden = true;
  assert(!patch(prepare(tree), "fan").visible);
  const fan = tree.nodes.find((n) => n.id === "fan");
  fan.repeat = MOST.copies + 1;
  assert.equal(prepare(tree).field, "repeat");
  fan.repeat = MOST.copies;
  tree.nodes.find((n) => n.id === "tiers").repeat = 8;
  assert.match(prepare(tree).error, new RegExp(MOST.parts));
});

test("copies from a slider, a colour for each copy, and poses kept while unchanged", () => {
  const doc = lesson("flower");
  for (const [n, copies] of [[256, 256], [700.6, 700], [2000, 2000]]) {
    doc.vars.n[0] = n;
    const model = prepare(doc);
    assert.equal(patch(model, "seed").matrices.length, copies);
    assert(model.parts > copies);
  }
  const before = prepare(doc);
  doc.vars.b[0] += 5; // opens the petals: the seeds have not moved
  const after = prepare(doc);
  assert.equal(patch(after, "seed").matrices, patch(before, "seed").matrices);
  assert.notEqual(patch(after, "petal").matrices, patch(before, "petal").matrices);
  const p = patch(after, "seed");
  assert.notDeepEqual(sample(p, after.vars, 1, 0.5, 0, 0), sample(p, after.vars, 1, 0.5, 0, 1500));
  doc.nodes.find((n) => n.id === "seed").repeat = "0n";
  assert.equal(prepare(doc).field, "repeat");
  doc.nodes.find((n) => n.id === "seed").repeat = "q";
  assert.match(prepare(doc).error, /Unknown variable/);
});

test("a crowd is drawn more simply so that the picture keeps to its triangles", () => {
  const doc = lesson("flower");
  doc.vars.n[0] = 2000;
  const model = prepare(doc),
    fine = fineness(model, 64, 28, 60000);
  const total = model.patches.filter((p) => p.matrices.length >= 4).reduce((sum, p) => sum + p.matrices.length * fine(p) ** 2, 0);
  assert(total <= 60000, total);
  assert.equal(fine(patch(model, "dome")), 64);
});

test("head and elbow pivots, symmetry and smile dependencies", () => {
  const doc = lesson("real"),
    first = prepare(doc);
  const middle = point(patch(first, "face").matrices[0], 0, 0, 0);
  const [left, right] = patch(first, "ear").matrices.map((m) => Math.hypot(...point(m, 0, 0, 0).map((v, i) => v - middle[i])));
  assert(Math.abs(left - right) < 1e-8 && left > 0.1, "ears sit evenly either side of the face");
  doc.vars.a[0] = 55;
  const second = prepare(doc);
  for (const k of ["ear", "hat", "beard", "moustache"])
    assert.notDeepEqual(patch(first, k).matrices, patch(second, k).matrices);
  for (const k of ["coat", "belt", "rmitten", "lmitten", "bag"])
    assert.deepEqual(patch(first, k).matrices, patch(second, k).matrices);
  doc.vars.s[0] = 0;
  const third = prepare(doc);
  const shape = (model, id) => [[0.73, 0.42], [0, 0.35], [0.5, 0.45]].map(([u, v]) => sample(patch(model, id), model.vars, u, v));
  for (const p of second.patches) assert.equal(p.xyz, patch(third, p.id).xyz, "reuse compiled surface");
  for (const k of ["face", "lip"]) assert.notDeepEqual(shape(second, k), shape(third, k));
  for (const k of ["coat", "hat", "bag"]) assert.deepEqual(shape(second, k), shape(third, k));
  doc.vars.b[0] = 110;
  const fourth = prepare(doc);
  for (const k of ["rmitten", "rcuff"]) assert.notDeepEqual(patch(third, k).matrices, patch(fourth, k).matrices);
  for (const k of ["lmitten", "lcuff"]) assert.deepEqual(patch(third, k).matrices, patch(fourth, k).matrices);
  assert.notDeepEqual(shape(third, "rsleeve"), shape(fourth, "rsleeve"));
});

test("height graphs, scoped calls, gradients, colours and time", () => {
  const math = language({ a: 2 }, "f(q) = a q\ng(a) = f(a)");
  near(
    math.surface("z = 2xy + g(x)").map((f) => f.run({ a: 2, u: 3, v: 5 })),
    [3, 5, 36],
  );
  near(math.colour("hsv(120, 1, .5)").run({}), [0, 0.5, 0]);
  near(math.colour("hsl(-120,1,.5)").run({}), [0, 0, 1]);
  near(math.colour("gradient(rgb(255,0,0),#00ff00,t/2)").run({ t: 0.5 }), [0.75, 0.25, 0]);
  const d = lesson("cone");
  d.nodes[0].color = "hsv(25, 0.55, 0.3 + 0.08 sin(60z + 900x + t))";
  assert(prepare(d).timed);
});

test("malformed input identifies the field, recovery reuses valid expressions", () => {
  const d = lesson("cone"),
    original = patch(prepare(d), "cone");
  for (const [field, value] of [
    ["eq", "(u,v,1/0)"],
    ["eq", "(u,v,unknown)"],
    ["color", "mix(1,2)"],
    ["eq", "(1,2)"],
    ["eq", "(u,v,window.alert(1))"],
    ["eq", "(u,v,1);"],
    ["range", ["0", "0", "0", "1"]],
    ["scale", "0,1,1"],
  ]) {
    const invalid = structuredClone(d);
    invalid.nodes[0][field] = value;
    assert.equal(prepare(invalid).field, field, value);
    assert.equal(patch(prepare(d), "cone").xyz, original.xyz);
  }
  assert.throws(() => language({}, "f(v)=g(v)\ng(v)=f(v)"), /itself/);
  assert.throws(() => language({}, "f(v)=v+v").surface("(u,v,f(f(f(f(f(f(f(f(v)))))))))"), /Simplify/);
});

test("fallback raster handles moving cameras and hidden surfaces", () => {
  const doc = lesson("tree"),
    draw = rasterizer();
  const opts = { cam: camera(doc.view, 200, 220), detail: 0, time: 0, drag: false };
  const first = draw({ ...opts, doc });
  assert(first.pixels.filter((v, i) => i % 4 === 3 && v > 0).length > 3000);
  const next = draw({ ...opts, cam: camera({ ...doc.view, yaw: 70 }, 200, 220) });
  assert.notDeepEqual(next.pixels, first.pixels);
  doc.nodes.forEach((n) => (n.hidden = true));
  assert(!draw({ ...opts, doc }).pixels.some(Boolean));
});

test("the lifelike Santa: strands differ, stay finite and spare the fallback", () => {
  const doc = lesson("real"), model = prepare(doc);
  assert(!model.error, model.error);
  assert.equal(doc.view.detail, "3");
  assert.equal(doc.views.length, doc.steps.length);
  for (const p of model.patches)
    for (const i of p.strands > 1 ? [0, 1, Math.min(777, p.strands - 1), p.strands - 1] : [0])
      for (const u of [p.range[0], 0.4, p.range[1]])
        for (const v of [p.range[2], 0.31, p.range[3]]) assert(sample(p, model.vars, u, v, 0, i).every(Number.isFinite), p.name);
  const beard = patch(model, "beard");
  assert.notDeepEqual(sample(beard, model.vars, 0, 0.5, 0, 3), sample(beard, model.vars, 0, 0.5, 0, 900));
  // a part that stands alone has no i, and too many strands are refused
  const wrong = structuredClone(doc);
  wrong.nodes.find((n) => n.id === "face").eq = "(u, v, i)";
  assert.match(prepare(wrong).error, /Unknown variable/);
  const many = structuredClone(doc);
  many.nodes.find((n) => n.id === "beard").strands = MOST.strands + 1;
  assert.match(prepare(many).error, new RegExp(MOST.strands));
  const frame = rasterizer()({ doc, cam: camera(doc.view, 160, 200), detail: 0, time: 0, drag: false });
  assert(frame.pixels.some(Boolean));
});

test("every model holds at both ends of every dial, and the gallery counts its steps rightly", () => {
  const wall = readFileSync(new URL("../prep-math/activity/cartesian-art/js/space/editor.js", import.meta.url), "utf8");
  for (const name of Object.keys(lessons)) {
    for (const [k, [, low, high]] of Object.entries(lesson(name).vars))
      for (const end of [low, high]) {
        const doc = lesson(name);
        doc.vars[k][0] = end;
        const model = prepare(doc);
        assert(!model.error, `${name}, ${k} = ${end}: ${model.error} (${model.id})`);
        for (const p of model.patches)
          for (const a of [0, 0.31, 0.5, 0.77, 1])
            for (const b of [0, 0.31, 0.5, 0.77, 1]) {
              const at = sample(p, model.vars, p.range[0] + (p.range[1] - p.range[0]) * a, p.range[2] + (p.range[3] - p.range[2]) * b);
              assert(at.every(Number.isFinite), `${name}, ${p.id}, ${k} = ${end}`);
            }
      }
    const steps = lesson(name).steps.length;
    if (steps > 1) assert(wall.includes(`"${steps} steps"`) && new RegExp(`\\["${name}", "\\w+", "${steps} steps"\\]`).test(wall), name);
  }
});

test("every model is on one shelf of the gallery, and the shelves name only models", async () => {
  const { CATEGORIES, categoryOf, OTHER_WORDS } = await import("../prep-math/activity/cartesian-art/js/space/shelves.js");
  const placed = Object.values(CATEGORIES).flatMap((c) => c.has);
  assert.equal(new Set(placed).size, placed.length);
  for (const k of [...placed, ...Object.keys(OTHER_WORDS)]) assert(lessons[k], k);
  for (const k of Object.keys(lessons)) assert(CATEGORIES[categoryOf(k)], k);
});

test("the organs have the sizes that are measured in people", () => {
  // cm to a unit, then for each part: across, front to back, tall, each [least, most] in cm.
  // From: thecommonvein.net (heart), PMC10361447 and PMC2813848 (kidney), tsda.org (airways), PMC7788733 (valves),
  // eyewiki.org "Eye in Numbers", PMC4347057 (lens), wikipedia "Large intestine", bdsstudy.com (first lower molar).
  // The height of a lung, the outer ear, the stomach, the liver and the gullet are usual textbook figures, not looked up.
  const any = [0, 99], people = {
    heart: [2.9, { muscle: [[7, 9], [5, 7], [8, 11]], aorta: [any, any, [10, 16]], svc: [[1.6, 2.4], any, any] }],
    lungs: [10, { lung: [[12, 16], [11, 18], [23, 28]], windpipe: [[2, 2.7], [2, 2.7], [10, 15]] }],
    kidney: [2.8, { cortex: [[4.5, 7.6], [3, 5], [10, 12]] }],
    eye: [0.6, { sclera: [any, [2.3, 2.5], [2.3, 2.5]], cornea: [any, [1.1, 1.25], [1.1, 1.25]], lens: [[0.34, 0.46], [0.85, 0.97], [0.85, 0.97]] }],
    tooth: [0.49, { enamel: [[1, 1.15], [0.95, 1.1], [0.6, 0.8]], root: [any, any, [1.2, 1.5]] }],
    ear: [2.3, { pinna: [any, [3, 4], [5, 7]], canal: [[2.3, 3.1], any, any], drum: [any, [0.8, 1], [0.8, 1]] }],
    gut: [13, { gullet: [any, any, [18, 27]], stomach: [any, any, [14, 26]], liver: [[15, 23], any, any] }],
  };
  for (const [name, [cm, parts]] of Object.entries(people)) {
    const model = prepare(lesson(name));
    for (const [id, want] of Object.entries(parts)) {
      const p = model.patches.find((x) => x.id === id), low = [9, 9, 9], high = [-9, -9, -9];
      for (let i = 0; i <= 24; i++) for (let j = 0; j <= 40; j++)
        point(p.matrices[0], ...sample(p, model.vars, p.range[0] + ((p.range[1] - p.range[0]) * i) / 24, p.range[2] + ((p.range[3] - p.range[2]) * j) / 40, 0, 0).slice(0, 3)).forEach((x, k) => { low[k] = Math.min(low[k], x); high[k] = Math.max(high[k], x); });
      want.forEach(([least, most], k) => { const is = (high[k] - low[k]) * cm; assert(is >= least && is <= most, `${name}, ${id}, ${"xyz"[k]}: ${is.toFixed(2)} cm`); });
    }
  }
});

test("every shape and colour can be opened in its card and written out again", () => {
  for (const name of Object.keys(lessons)) for (const n of lesson(name).nodes) {
    if (n.eq === undefined) continue;
    const where = `${name}, ${n.id}: `;
    assert.notEqual(forms.readColour(n.color).mode, "own", where + "its colour has no card");
    assert.doesNotThrow(() => forms.writeColour(forms.readColour(n.color)), where + "a colour may mix only hex colours or other mixes");
    assert.doesNotThrow(() => forms.writeSurface(forms.readSurface(n.eq)), where + "shape");
  }
});

test("every model is light enough to load on a small laptop, and has its picture", () => {
  for (const name of Object.keys(lessons)) {
    // each different formula is a program that the graphics chip has to build
    const kinds = new Set(prepare(lesson(name)).patches.map((p) => JSON.stringify([p.xyz.map((f) => f.code), p.paint.dependencies.size ? p.paint.code : "", p.stuff])));
    assert(kinds.size <= 80, `${name} has ${kinds.size} different formulas; repeat parts instead`);
    assert(readFileSync(new URL(`../prep-math/activity/cartesian-art/img/${name}.webp`, import.meta.url)).length < 160e3, name + " picture");
  }
});

test("the pocket watch: whole at every moment, geared as its teeth say, and steered by its sliders", () => {
  const doc = lesson("watch"), model = prepare(doc);
  assert(!model.error, model.error);
  assert(model.timed, "run time has something to run");
  assert.equal(doc.views.length, doc.steps.length);
  for (const p of model.patches)
    for (const t of [0, 0.4, 61.3])
      for (const u of [p.range[0], 0.4, p.range[1]])
        for (const v of [p.range[2], 0.31, p.range[3]]) assert(sample(p, model.vars, u, v, t, 1).every(Number.isFinite), p.name);
  // a turning rim stays round, and each pinion goes six times as fast as the wheel that drives it
  const turned = (id, t) => { const [x, y] = sample(patch(model, id), model.vars, 0, 0.5, t); return Math.atan2(y, x); };
  const pace = (id) => turned(id, 5) - turned(id, 0);
  for (const id of ["barrelteeth", "centrerim", "balancerim"]) {
    const size = (u, t) => Math.hypot(...sample(patch(model, id), model.vars, u, 0.5, t).slice(0, 2));
    assert(Math.abs(size(0.3, 0.2) - size(1.9, 0.2)) < 1e-9, id + " stays round");
  }
  assert(Math.abs(pace("thirdrim") / pace("centrerim") + 6) < 0.05);
  assert(Math.abs(pace("escapespoke") / pace("thirdrim") + 6) < 0.05);
  const open = prepare({ ...doc, vars: { ...doc.vars, b: [0, 0, 130, 1] } });
  assert.notDeepEqual(patch(open, "lidrim").matrices, patch(model, "lidrim").matrices);
});

test("the peacock: b spreads the train across the front, then lays it behind the bird", () => {
  const doc = lesson("peacock"), at = (b) => prepare({ ...doc, vars: { ...doc.vars, b: [b, 0, 1, 0.01] } });
  assert.equal(doc.views.length, doc.steps.length);
  const reach = (b) => {
    const model = at(b);
    assert(!model.error, model.error);
    for (const p of model.patches)
      for (const i of [0, 7, 74])
        for (const u of [p.range[0], 0.4, p.range[1]])
          for (const v of [p.range[2], 0.31, p.range[3]]) assert(sample(p, model.vars, u, v, 0, i).every(Number.isFinite), p.name);
    const spots = patch(model, "eye").matrices.map((m) => point(m, 0, 0, 0));
    const most = (k) => Math.max(...spots.map((s) => s[k])), least = (k) => Math.min(...spots.map((s) => s[k]));
    return { count: spots.length, wide: most(0) - least(0), high: most(2), low: least(2), back: most(1) };
  };
  const open = reach(1), shut = reach(0);
  assert.equal(open.count, 248);
  assert(open.wide > 7 && open.high > 5 && open.back < 2, JSON.stringify(open));
  assert(shut.wide < 1.5 && shut.high < 2.5 && shut.back > 4 && shut.low > 0, JSON.stringify(shut));
});

test("the jellyfish: its bell squeezes as time runs, and the sea closes round it from every side", () => {
  const doc = lesson("jellyfish"), model = prepare(doc);
  assert(!model.error, model.error);
  assert(model.timed, "run time has something to run");
  assert.equal(doc.views.length, doc.steps.length);
  for (const p of model.patches)
    for (const t of [0, 0.4, 61.3])
      for (const i of [0, 7])
        for (const u of [p.range[0], 0.4, p.range[1]])
          for (const v of [p.range[2], 0.31, p.range[3]]) assert(sample(p, model.vars, u, v, t, i).every(Number.isFinite), p.name);
  const wide = (m, t) => Math.hypot(...sample(patch(m, "under"), m.vars, 0.3, 1, t).slice(0, 2));
  assert(wide(model, 1.55) < 0.85 * wide(model, 0));
  const at = (vars) => prepare({ ...doc, vars: { ...doc.vars, ...vars } });
  assert(wide(at({ b: [1, 0, 1, 0.01] }), 0) < 0.8 * wide(prepare(doc), 0));
  const tint = (m) => sample(patch(m, "under"), m.vars, 0.3, 0.5, 0).slice(3);
  assert.notDeepEqual(tint(at({ h: [200, 0, 360, 1] })), tint(prepare(doc)));
  // water is drawn only where it is seen from inside, so it never stands in front
  const draw = rasterizer();
  for (const yaw of [0, 110, 230]) {
    const only = { ...doc, nodes: doc.nodes.filter((n) => n.id === "sea") };
    const shot = (d) => draw({ doc: d, cam: camera({ ...doc.view, yaw }, 60, 60), detail: 0, time: 0, drag: false }).pixels;
    const sea = Uint8ClampedArray.from(shot(only)), all = shot(doc);
    assert(sea[4 * (30 * 60 + 30) + 3] === 255, "the sea fills the middle");
    assert(all.some((v, k) => Math.abs(v - sea[k]) > 60), "the jellyfish shows against it");
  }
});

test("a repeated part may ask in its equation which copy it is", () => {
  const doc = { ...lesson("cone"), step: 0, functions: "", labels: [], view: { size: 8, z: 0, yaw: 0, pitch: 0, zoom: 1 } };
  const dot = (more) => ({ id: "dot", name: "Dot", stage: 0, range: ["0", "2pi", "0", "1"], color: "hsv(120i, 1, 1)", ...more });
  const by = (n) => rasterizer()({ doc: { ...doc, nodes: [dot(n)] }, cam: camera(doc.view, 80, 80), detail: 0, time: 0, drag: false }).pixels;
  const ball = (at) => `(${at}cos(u)sin(pi v), sin(u)sin(pi v), -cos(pi v))`;
  // the same three balls, placed by the equation and placed by moving
  const asked = by({ repeat: 3, eq: ball("2.5i - 2.5 + ") }), moved = by({ repeat: 3, eq: ball(""), move: "2.5i - 2.5, 0, 0" });
  const apart = asked.reduce((n, v, k) => n + (Math.abs(v - moved[k]) > 3), 0);
  assert(asked.some((v) => v), "they are drawn");
  assert(apart < asked.length * 0.002, apart + " values differ");
  assert.match(prepare({ ...doc, nodes: [dot({ eq: ball("i + ") })] }).error, /Unknown variable/);
});
test("a video file points at its own frames", async () => {
  const frames = [[1, 2, 3], [4, 5], [6]].map((d, i) => ({ data: Uint8Array.from(d), key: !i }));
  const clip = mp4({ frames, config: { description: Uint8Array.of(1, 100, 0, 40) }, width: 1080, height: 1920, fps: 30 });
  const file = Buffer.from(await clip.arrayBuffer());
  let at = 0;
  const top = [];
  while (at < file.length) { top.push(file.toString("latin1", at + 4, at + 8)); at += file.readUInt32BE(at); }
  assert.equal(at, file.length);
  assert.deepEqual(top, ["ftyp", "moov", "mdat"]);
  const inside = (name) => file.indexOf(name, 0, "latin1") + 8; // past the name and the flags
  assert.deepEqual([...file.subarray(file.readUInt32BE(inside("stco") + 4)).subarray(0, 6)], [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([0, 1, 2].map((k) => file.readUInt32BE(inside("stsz") + 8 + 4 * k)), [3, 2, 1]);
  assert.equal(file.readUInt32BE(inside("stts") + 8), 1000);
});

test("a function over a number keeps its bracket: W(v)/2 is never W times v/2", async () => {
  const { createEditor } = await import("../prep-math/activity/algebra-moves/js/editor.js");
  const kinds = (text, calls) => {
    const e = createEditor({ relations: true, calls });
    e.setText(text);
    return e.root.items.map((n) => n.kind || n.c).join(" ");
  };
  assert.equal(kinds("W(v)/2", true), "frac");
  assert.equal(kinds("max(0,cos(u))/(1+v)", true), "frac");
  assert.equal(kinds("(a+b)/(c)", true), "frac");
  assert.equal(kinds("sin(G(p,q))/G(p,q)", true), "frac");
  assert.equal(kinds("x(a)/(b)", false), "x frac"); // Algebra Moves, as it was
  assert.equal(kinds("a/G(b)", false), "frac br");
  // a power after a bracket under the line belongs to the whole bracket
  const e = createEditor({ relations: true });
  e.setText("1/(x+1)^2");
  const once = e.serialize().text;
  assert.match(once, /\(\(x\+1\)\^\(2\)\)$/);
  e.setText(once);
  assert.equal(e.serialize().text, once);
});

test("the music fits the video, whatever the dice say", async () => {
  const { compose } = await import("../prep-math/activity/cartesian-art/js/space/orchestra.js");
  const home = new URL("../prep-math/activity/cartesian-art/music/", import.meta.url), open = (name) => JSON.parse(readFileSync(new URL(name, home), "utf8"));
  const scores = open("scores.json"), index = open("index.json"), titles = new Set();
  for (const [seconds, arrival] of [[3, 1.8], [10, 7.5], [20, 15.5], [60, 55.5]]) for (let seed = 1; seed <= 40; seed++) {
    const piece = compose(scores, { seed, seconds, arrival, marks: [{ from: 0, typed: [0.1, 1], done: 1.2 }] });
    titles.add(piece.title);
    assert.ok(Math.abs(piece.bars * piece.beat * scores.find((p) => p.title === piece.title).beats - arrival) < 1e-6, "it arrives when the model is whole");
    for (const e of piece.events) {
      assert.ok(e.at >= 0 && e.at < seconds && e.long > 0 && e.at + e.long <= seconds + 0.02, `${piece.title} ${seed}: ${e.by} at ${e.at}`);
      const near = e.name ? index.drums.find((n) => n.name === e.name) : index[e.by].reduce((a, b) => (Math.abs(b.midi - e.midi) < Math.abs(a.midi - e.midi) ? b : a));
      assert.ok(near, `${e.by} ${e.name}`);
      assert.ok(!near.midi || Math.abs(near.midi - e.midi) < 12.5, `${piece.title}: ${e.by} cannot play ${e.midi}`);
    }
  }
  assert.equal(titles.size, scores.length);
});

test("pictures and sound lie in the video file where its index says", async () => {
  const frames = Array.from({ length: 45 }, (_, i) => ({ data: Uint8Array.of(i, i), key: !i }));
  const sound = { frames: Array.from({ length: 65 }, (_, i) => ({ data: Uint8Array.of(100 + i) })), config: { description: Uint8Array.of(18, 16) }, rate: 44100 };
  const file = Buffer.from(await mp4({ frames, sound, config: { description: Uint8Array.of(1, 100, 0, 40) }, width: 8, height: 8, fps: 30 }).arrayBuffer());
  let from = 0;
  for (const [size, first] of [[2, 0], [1, 100]]) {
    const at = (name) => { from = file.indexOf(name, from, "latin1") + 8; return from; };
    const c = at("stsc"), runs = Array.from({ length: file.readUInt32BE(c) }, (_, i) => file.readUInt32BE(c + 8 + 12 * i));
    const o = at("stco"), starts = runs.map((_, i) => file.readUInt32BE(o + 4 + 4 * i));
    const read = runs.flatMap((n, i) => Array.from({ length: n }, (_, k) => file[starts[i] + k * size]));
    assert.deepEqual(read, Array.from({ length: size === 2 ? 45 : 65 }, (_, i) => first + i));
  }
});

test("a view may look away from the middle, and one saved before that is the same view", () => {
  const old = camera({ size: 6, z: 1.5, yaw: 30, pitch: 20, zoom: 2 }, 800, 600);
  near(project(old, 0, 0, 1.5), [400, 300, 0]);
  const moved = camera({ size: 6, z: 1.5, yaw: 30, pitch: 20, zoom: 2, x: 1, y: -2, rise: 0.5 }, 800, 600);
  near(project(moved, 1, -2, 2), [400, 300, 0]); // the place looked at is the middle of the picture
  assert.equal(moved.middle, old.middle); // and the light stays with the model
});

test("the part under the pointer is found where it is touched, on every model", () => {
  for (const name of Object.keys(lessons)) {
    const doc = lesson(name);
    doc.step = doc.steps.length - 1;
    const model = prepare(doc), cam = camera(doc.view, 900, 700);
    assert.equal(pick(model, cam, -5000, -5000), null, name);
    let hits = 0;
    for (const p of model.patches.filter((q) => q.visible && q.strands === 1 && q.alpha === 1).slice(0, 4)) {
      // aim at a point known to be on a part; something else may stand in front of it
      const [x, y] = project(cam, ...point(p.matrices[0], ...sample(p, model.vars, p.range[0] + 0.37 * (p.range[1] - p.range[0]), p.range[2] + 0.44 * (p.range[3] - p.range[2]))));
      const hit = pick(model, cam, x, y);
      if (!hit) continue;
      hits++;
      const [px, py, depth] = project(cam, ...hit.at);
      assert(Math.hypot(px - x, py - y) < 0.01 && Math.abs(depth - hit.depth) < 1e-6, name);
      assert(patch(model, hit.id).visible);
    }
    assert(hits, name + ": nothing found");
  }
});

test("a cross section is off until it is switched on, and what it shows explains itself", () => {
  assert.equal(cutter(lesson("cone")), undefined);
  for (const name of ["heart", "eye", "cell", "plant", "tooth", "kidney", "lungs", "ear", "gut", "volcano", "earth"]) {
    const doc = lesson(name), k = cutter(doc), shut = prepare(doc);
    assert(k === "c" && !isCut(doc) && !shut.cut, name);
    assert.equal(doc.views.length, doc.steps.length, name);
    assert(shut.labels.some((l) => l.room) && shut.labels.some((l) => !l.room), name);
    doc.vars[k][0] = doc.vars[k][2];
    const model = prepare(doc), first = (doc.nodes.find((n) => /D\(/.test(n.eq || "")) || doc.nodes[1]).id, front = (m) => {
      const p = patch(m, first); // how near to the reader the first part that is cut comes, all the way round it
      return Math.min(...Array.from({ length: 25 }, (_, k) => point(p.matrices[0], ...sample(p, m.vars, p.range[0] + ((p.range[1] - p.range[0]) * k) / 24, 0.5))[1]));
    };
    assert(!model.error && model.cut, model.error);
    if (name !== "eye") assert(front(shut) < -0.3 && front(model) > -0.3 && front(model) < 0.3, name + " is cut");
    for (const m of [shut, model]) for (const l of m.labels) assert(l.about && l.at.every(Number.isFinite) && Math.hypot(l.at[0], l.at[1], l.at[2] - doc.view.z) < 4, name + " " + l.text);
  }
  const old = lesson("eye"); // saved before the switch was there
  delete old.cut; old.follow = { c: {} };
  assert.equal(cutter(old), "c");
});

test("a model fits the free part of the picture beside a wide panel", () => {
  const view = lesson("eye").view;
  assert.equal(camera(view, 1200, 700).scale, camera(view, 1200, 700, 900).scale);
  assert.equal(camera(view, 1200, 700, 350).scale * view.size, 350);
});

test("a model can be entered: the way in starts at the outside view, and the reader keeps within the walls", () => {
  for (const name of ["heart", "kidney", "lungs", "ear", "gut", "eye", "cell", "plant"]) {
    const doc = lesson(name), { room, view } = doc, model = prepare(doc), open = (p) => Math.hypot(...within(room, p).map((c, k) => c - p[k])) < 1e-3;
    // at the start the picture is as large as it was, and the same way up
    const was = camera(view, 800, 600), first = roomCamera(wayIn(room, view, 0), view, 800, 600);
    near(first.eye, was.eye);
    near(project(first, 0, 0, view.z).slice(0, 2), [400, 300]);
    const p = [was.right[0] * 0.2, was.right[1] * 0.2, view.z];
    assert(Math.abs(project(first, ...p)[0] - project(was, ...p)[0]) < 0.01, name);
    const end = wayIn(room, view, 1);
    assert(open(end.at), name + " stops inside");
    let pose = end;
    for (let k = 0; k < 60; k++) { pose = step(room, { ...pose, yaw: k * 47, pitch: 30 * Math.sin(k) }, 0.4); assert(open(pose.at), name); }
    // the whole tour: every label is in the middle of the picture at the end of its walk, and no wall is crossed
    const inner = model.labels.filter((l) => l.room && l.room !== "cut");
    assert(inner.length >= 7, name);
    pose = end;
    for (const l of inner) {
      const to = facing(room, l.at, l.off, room.crowded && l.from, l.stand), way = trip(room, pose, to);
      const [x, y, depth] = project(roomCamera(to, view, 800, 600), ...l.at);
      assert(open(to.at) && Math.abs(x - 400) < 2 && Math.abs(y - 300) < 60 && depth < 0, name + " " + l.text);
      if (way?.walk) for (let k = 0; k <= 400; k++) {
        const at = way.pose(k / 400).at;
        assert(Math.hypot(...within(room, at).map((c, n) => c - at[n])) < 0.08, name + " on the way to " + l.text + " at " + k);
      } else if (!way) assert.equal(name, "heart");
      pose = to;
    }
  }
});

test("the nucleus is a room of its own, reached by its pore only", () => {
  for (const name of ["cell", "plant"]) {
    const { room } = lesson(name), { inner } = room, far = (p) => Math.hypot(...p.map((c, k) => c - inner.middle[k]));
    const way = trip(room, { at: inner.gate, yaw: 0, pitch: 0 }, { at: inner.middle, yaw: 0, pitch: 0 });
    assert(way.walk && far(way.pose(1).at) < 1e-6, name);
    // walking at the wall from outside, away from the pore, stops at the wall; from inside too
    const back = { at: within(room, inner.middle.map((c, k) => c + (inner.solid + 0.1) * [0.6, -0.8, 0][k])), yaw: 0, pitch: 0 };
    let p = { ...back, ...facing(room, inner.middle, 0, null, back.at) };
    for (let k = 0; k < 9; k++) p = step(room, p, 0.4);
    assert(far(p.at) > inner.solid - 0.01, name);
    p = { at: inner.middle, yaw: 0, pitch: 0 };
    for (let k = 0; k < 9; k++) p = step(room, p, 0.4);
    assert(far(p.at) < inner.reach + 0.01, name);
  }
});

test("every stop of a walk can be reached from the one before it, and names are not used twice", () => {
  for (const name of ["heart", "kidney", "lungs", "ear", "gut"]) {
    const doc = lesson(name), labels = prepare(doc).labels, stops = labels.filter((l) => l.stand);
    assert.equal(new Set(labels.map((l) => l.id)).size, labels.length, name);
    // the heart has two ways, which meet only outside it
    if (name !== "heart") for (let k = 1; k < stops.length; k++) assert(route(doc.room, stops[k - 1].stand, stops[k].stand), `${name}: ${stops[k].id}`);
    assert(!labels.some((l) => /\$/.test(l.about || "")), name + ": the cards do not set maths");
  }
});

test("a kidney is one way from the artery to the ureter, through the filter", () => {
  const { room } = lesson("kidney"), all = prepare(lesson("kidney")).labels.filter((l) => l.stand), at = (id) => all.find((l) => l.id === id).stand;
  const line = route(room, at("linart"), at("lout"));
  for (const id of ["lknot", "lduct", "lbasin"]) assert(line.some((p) => Math.hypot(...p.map((c, k) => c - at(id)[k])) < 0.35), id);
});

test("in a heart the blood's way goes through every valve, and only the lungs join the two sides", () => {
  const { room } = lesson("heart"), at = Object.fromEntries(prepare(lesson("heart")).labels.map((l) => [l.id, l.stand || l.at]));
  const by = (a, b, valve) => { const v = prepare(lesson("heart")).labels.find((l) => l.id === valve).look; return route(room, at[a], at[b]).some((p) => Math.hypot(...p.map((c, k) => c - v[k])) < 0.02); };
  assert(by("lra", "lrv", "ltri") && by("lrv", "lpa", "lpul") && by("lla", "llv", "lmit") && by("llv", "laorta", "laor"));
  assert.equal(route(room, at.lrv, at.llv), null);
  assert.equal(route(room, at.lpa, at.lla), null);
});

test("every name in the body and the cells lies on its own part, and a reader inside can see it from where they are put", () => {
  for (const name of ["heart", "lungs", "gut", "ear", "kidney", "eye", "cell", "plant", "tooth"]) {
    const doc = lesson(name), open = lesson(name), whole = prepare(doc);
    open.vars.c[0] = open.vars.c[2];
    const cut = prepare(open), rows = doc.room ? walls(whole) : [];
    for (const l of whole.labels.filter((l) => l.about)) {
      if (!l.of) { assert.equal(l.leader, false, `${name}: ${l.text} points, but names no part`); continue; }
      const state = l.room === "cut" || (l.room === true && !doc.room) ? "cut" : "shut", at = (state === "cut" ? cut : whole).labels.find((k) => k.id === l.id).at;
      const far = distance(state === "cut" ? cut : whole, l.of, at);
      // in a crowded room a name may stand in the middle of a small thing
      assert(far < (doc.room?.crowded ? 0.22 : 0.08), `${name}: ${l.text} is ${far.toFixed(2)} from ${l.of}`);
      if (!doc.room || !l.room || l.room === "cut") continue;
      const pose = facing(doc.room, l.look || l.at, l.off, doc.room.crowded && l.from, l.stand), [x, y] = project(roomCamera(pose, doc.view, 880, 684), ...l.at);
      assert.equal(wallBetween(rows, pose.at, l.at, 0.05, doc.room.crowded && l.of), null, `${name}: ${l.text} cannot be seen`);
      assert(Math.abs(x - 440) < 370 && y > 42 && y < 470, `${name}: ${l.text} is out of the picture or under the note`);
    }
  }
  /** How far a place is from a part: a loose net over all its copies, then finer ones round the best four spots. */
  function distance(model, id, at) {
    const p = patch(model, id);
    assert(p, "no part called " + id);
    const crowd = p.matrices.length > 30, I = crowd ? 6 : 24, J = crowd ? 6 : Math.min(160, Math.max(24, (p.fine?.[1] || 0) / 2 | 0)), each = p.copies > 1 && p.matrices.length >= p.copies, [u0, u1, v0, v1] = p.range;
    const far = (c, u, v) => {
      const q = sample(p, model.vars, u0 + (u1 - u0) * u, v0 + (v1 - v0) * v, 0, each ? Math.floor(c / (p.matrices.length / p.copies)) : c), w = point(p.matrices[c], q[0], q[1], q[2]);
      return Math.hypot(w[0] - at[0], w[1] - at[1], w[2] - at[2]);
    };
    const best = [];
    p.matrices.forEach((_, c) => { for (let i = 0; i <= I; i++) for (let j = 0; j <= J; j++) {
      const d = far(c, i / I, j / J);
      if (best.length < 4 || d < best[3][0]) { best.push([d, c, i / I, j / J]); best.sort((a, b) => a[0] - b[0]); best.length = Math.min(4, best.length); }
    } });
    for (let k = 1; k <= 5; k++) for (const b of best) {
      const [, c, u, v] = b;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        const x = Math.max(0, Math.min(1, u + i / I / 2 ** k)), y = Math.max(0, Math.min(1, v + j / J / 2 ** k)), d = far(c, x, y);
        if (d < b[0]) b.splice(0, 4, d, c, x, y);
      }
    }
    return Math.min(...best.map((b) => b[0]));
  }
});

test("the reader can look all the way round, over the top as well", () => {
  const view = lesson("eye").view;
  for (const pitch of [0, 95, 180, 265, 700]) {
    const c = roomCamera({ at: [0, 0, 0], yaw: 30, pitch }, view, 800, 600), dot = (a, b) => a.reduce((s, x, k) => s + x * b[k], 0);
    assert(Math.abs(dot(c.eye, c.up)) < 1e-9 && Math.abs(dot(c.right, c.up)) < 1e-9 && Math.abs(Math.hypot(...c.eye) - 1) < 1e-9);
  }
  const cam = roomCamera({ at: [0, 0, 0], yaw: 0, pitch: 0 }, lesson("eye").view, 800, 600);
  near(through(cam, 400, 300), [0, 1, 0]);
  assert(project(cam, 0, -1, 0)[2] > 1e5, "what is behind the reader is nowhere");
  near(within({ middle: [0, 0, 0], reach: 1 }, [2, 0, 0]), [1, 0, 0]);
});
