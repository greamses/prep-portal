import test from "node:test";
import assert from "node:assert/strict";
import { language } from "../prep-math/activity/cartesian-art/js/space/math.js";
import { createModel, camera, point, sample } from "../prep-math/activity/cartesian-art/js/space/model.js";
import { lesson, lessons } from "../prep-math/activity/cartesian-art/js/space/lessons.js";
import { rasterizer } from "../prep-math/activity/cartesian-art/js/space/raster.js";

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
    ["fan"],
  );
  assert.equal(patch(model, "fan").matrices.length, 60);
  tree.nodes.find((n) => n.id === "tiers").hidden = true;
  assert(!patch(prepare(tree), "fan").visible);
  tree.nodes.find((n) => n.id === "fan").repeat = 33;
  assert.equal(prepare(tree).field, "repeat");
  tree.nodes.find((n) => n.id === "fan").repeat = 32;
  tree.nodes.find((n) => n.id === "tiers").repeat = 8;
  assert.match(prepare(tree).error, /256/);
});

test("head and shoulder pivots, symmetry and curl dependencies", () => {
  const doc = lesson("santa"),
    first = prepare(doc);
  const [left, right] = patch(first, "ear").matrices.map((m) => point(m, 0, 0, 0));
  near(left, [-right[0], right[1], right[2]]);
  doc.vars.a[0] = 55;
  const second = prepare(doc);
  for (const k of ["ear", "hat", "lock", "chin"])
    assert.notDeepEqual(patch(first, k).matrices, patch(second, k).matrices);
  for (const k of ["coat", "belt", "mitten", "bag"])
    assert.deepEqual(patch(first, k).matrices, patch(second, k).matrices);
  doc.vars.c[0] = 0.14;
  const third = prepare(doc);
  for (const p of second.patches) {
    const next = patch(third, p.id);
    assert.equal(p.xyz, next.xyz, "reuse compiled surface");
    const before = sample(p, second.vars, 0.73, 0.42),
      after = sample(next, third.vars, 0.73, 0.42);
    if (p.id === "lock") {
      assert.notDeepEqual(before, after);
      assert.equal(p.matrices.length, 11);
    } else assert.deepEqual(before, after);
  }
  doc.vars.b[0] = 0;
  const fourth = prepare(doc);
  for (const k of ["mitten", "cuff", "sleeve"]) {
    const a = patch(third, k).matrices,
      b = patch(fourth, k).matrices;
    assert.deepEqual(a[0], b[0]);
    assert.notDeepEqual(a[1], b[1]);
  }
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
  assert.equal(model.look, "studio");
  assert.equal(doc.views.length, doc.steps.length);
  for (const p of model.patches)
    for (const i of p.strands > 1 ? [0, 1, Math.min(777, p.strands - 1), p.strands - 1] : [0])
      for (const u of [p.range[0], 0.4, p.range[1]])
        for (const v of [p.range[2], 0.31, p.range[3]]) assert(sample(p, model.vars, u, v, 0, i).every(Number.isFinite), p.name);
  const beard = patch(model, "beard");
  assert.notDeepEqual(sample(beard, model.vars, 0, 0.5, 0, 3), sample(beard, model.vars, 0, 0.5, 0, 900));
  // a part that is not made of strands has no i, and too many strands are refused
  const wrong = structuredClone(doc);
  wrong.nodes.find((n) => n.id === "face").eq = "(u, v, i)";
  assert.match(prepare(wrong).error, /Unknown variable/);
  const many = structuredClone(doc);
  many.nodes.find((n) => n.id === "beard").strands = 50000;
  assert.match(prepare(many).error, /12000/);
  const frame = rasterizer()({ doc, cam: camera(doc.view, 160, 200), detail: 0, time: 0, drag: false });
  assert(frame.pixels.some(Boolean));
});
