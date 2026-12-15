/* ============================================================================
   PROMO: BUILD A CARDBOARD TRUCK, on the real Maker Workshop. No voice.
   ----------------------------------------------------------------------------
   *"make a voiceless video on how to make a cardboard truck... use the tools
   and make it step by step yourself. Only use pictures in transitions and
   steps"*

   Every piece is traced, cut and pushed out with the bench's own tools; every
   part is taken from its rail, carried, glued, screwed, punched, folded and
   wired with the bench's own hands. The pictures from the truck's picture map
   (taken live by the page) appear only on the cards between the steps.

   Between steps, while a card covers the screen, the bench is set to exactly
   where the picture map has it after that step (window.__maker, served on
   localhost only), so a part that landed a little off never carries a mistake
   into the next step.
   ========================================================================== */

const STEPS = [
  null, // 0: the chassis, cut in part one
  { title: "Straws under the chassis", sub: "5.5 cm each way from the middle. Glue them on." },
  { title: "Skewers through the straws", sub: "No glue here: the axles have to turn." },
  { title: "Four wheels", sub: "Punch a hole, stretch on a rubber band, push it on." },
  { title: "The big gear", sub: "24 teeth, on the back axle, just inside the wheel." },
  { title: "Motor and small gear", sub: "8 teeth on the motor's shaft. Screw the motor down." },
  { title: "Battery and switch", sub: "Glued to the middle of the chassis." },
  { title: "Wire it up", sub: "Battery + to switch, switch to motor, motor back to −." },
  { title: "Turn it over. The load bed", sub: "Fold up its four sides and glue it on." },
  { title: "The cab", sub: "Fold it, tip it open side down, glue it on." },
  { title: "Drive it", sub: "Turn the key and press the pedal." },
];

export default async function truck(P, { ready }) {
  const { wait } = P;
  const log = (...a) => console.log("[truck]", ...a);

  /* ── the page, and its own modules (the same instances the page uses) ── */
  await P.load("/engineering/maker/", () => P.win.__maker && P.$("#bench") && P.$('[data-fly="tools"] img')?.src);
  const M = P.win.__maker;
  const imp = (p) => P.win.Function(`return import("${p}")`)();
  const W = await imp("/engineering/maker/js/world.js");
  const { PROJECTS } = await imp("/engineering/maker/js/projects.js");
  const TRUCK = PROJECTS.find((p) => p.id === "truck");
  const bench = P.$("#bench");
  const clone = (x) => JSON.parse(JSON.stringify(x));

  /* ── the pictures, taken before the film starts ── */
  const pics = {};
  const picOf = async () => { await P.until(() => P.$("#picture img") && !P.$("#picture.is-waiting"), 120000, 100); return P.$("#picture img").src; };
  P.$('[data-project="truck"]').click();
  await wait(200);
  pics.map = await picOf();
  P.$('[data-pview="photo"]').click(); await wait(200);
  pics.whole = await picOf();
  P.$('[data-pview="guide"]').click(); await wait(200);
  for (let n = 0; n < TRUCK.steps.length; n++) {
    pics[n] = await picOf();
    const next = P.$('[data-gstep="1"]');
    if (!next || next.disabled) break;
    next.click(); await wait(200);
  }
  P.$("#pback").click(); // back to the shelf of picture maps: the film starts there
  await wait(300);
  log("pictures:", Object.keys(pics).length);

  /* ── where the picture map has everything after step n ── */
  const stand = () => { const w = TRUCK.model(); W.hang(w); return w; };
  function mapAt(n, under) {
    const w = stand(), only = new Set(["chassis", ...TRUCK.steps.slice(0, n + 1).flatMap((s) => s.show)]);
    const items = w.items.filter((t) => only.has(t.id)), ids = new Set(items.map((t) => t.id));
    const joints = w.joints.filter((j) => ids.has(j.a) && ids.has(j.b));
    const solid = items.filter((t) => t.p);
    if (under) W.spin(solid, [0, 2.36, 0], W.about([1, 0, 0], Math.PI));
    W.shift(solid, [0, -W.lowest(solid), 0]);
    return { items, joints };
  }
  const spare = {}; // the pieces cut in part one, kept until they are wanted
  function setBench(n, under, extra = []) {
    const m = mapAt(n, under), s = clone(M.state);
    s.items = [...m.items, ...extra.map(clone)];
    s.joints = m.joints;
    s.n = Math.max(s.n || 0, 900);
    s.project = "truck";
    s.badge = null;
    M.state = s;
  }
  const item = (id) => M.state.items.find((t) => t.id === id);
  const last = (kind) => M.state.items.filter((t) => t.kind === kind).pop();
  const at = (p) => M.onScreen(p); // a place on the table → the frame
  const goal = (m, id) => m.items.find((t) => t.id === id);

  /* ── the hands ── a missing button is noted and passed over: one slip must not stop the film */
  const click = (el, o) => (el ? P.click(el, o) : (log("nothing to click", new Error().stack.split("\n")[2]?.trim()), Promise.resolve()));

  const tool = async (id) => {
    if (id === "hand") return click(P.$('#tray [data-tool="hand"]'), { ms: 500 });
    await click(P.$('[data-fly="tools"]'), { ms: 500, after: 250 });
    await click(P.$(`#toolbox [data-tool="${id}"]`), { ms: 450 });
  };
  const part = async (kind) => {
    if (P.$("#partbox").hidden) await click(P.$('[data-fly="parts"]'), { ms: 500, after: 250 });
    await click(P.$(`#partbox [data-part="${kind}"]`), { ms: 450, sound: "pop" });
    if (!P.$("#partbox").hidden) await click(P.$('[data-fly="parts"]'), { ms: 350, after: 150 });
    return last(kind);
  };
  const key = (id, o) => click(P.$(`#keys #${id}`), o);
  /** carry a thing on the table from where it is to where it goes */
  async function carry(t, to, ms = 1100) { const a = at(t.p), b = at(to); await P.press(a[0], a[1], { on: bench, to: b, dragMs: ms, sound: "pop" }); await wait(450); }
  async function tap(p, sound = "tick") { const a = at(p); await P.press(a[0], a[1], { on: bench, sound }); await wait(380); }
  const sheetAt = (x, z) => M.onScreen([x, 0.06, z]);

  /* the camera: the bench canvas, or a place on it */
  const benchBox = () => P.box(bench);
  const onBench = (p, s = 1.35, ms = 900) => { const [x, y] = at(p); return P.camera({ cx: x, cy: y, s }, ms); };

  /* ═══════════════════════════════ THE FILM ═══════════════════════════════ */
  ready();
  P.show(false);
  const total = 13;
  let stepNo = 0;
  const progress = () => P.progress(stepNo / total);

  /* ── 1. THE TITLE ── */
  {
    const c = P.card(`
      <div class="pm-stripe" style="left:0;top:0;width:58px;height:1080px"></div>
      <img class="pm-pic" src="${pics.whole}" style="right:90px;top:150px;width:900px;height:620px" alt="">
      <p class="pm-kicker" style="position:absolute;left:150px;top:200px;margin:0">Maker Workshop</p>
      <h1 class="pm-big" style="position:absolute;left:150px;top:270px;margin:0;width:900px"><span class="w">Build</span> <span class="w">a</span><br><span class="w">cardboard</span><br><span class="w">truck</span></h1>
      <p class="pm-sub" style="position:absolute;left:150px;top:760px;margin:0;width:820px">Card, straws, skewers, a motor and two gears. It drives.</p>`);
    const words = [...c.querySelectorAll(".w")], pic = c.querySelector("img"), kick = c.querySelector(".pm-kicker"), sub = c.querySelector(".pm-sub"), stripe = c.querySelector(".pm-stripe");
    for (const el of [...words, pic, kick, sub]) el.style.opacity = 0;
    P.sfx("whoosh");
    await P.tween(500, (k) => { stripe.style.transform = `scaleY(${k})`; stripe.style.transformOrigin = "0 0"; }, P.ease.out);
    kick.style.opacity = 1; P.sfx("tick");
    for (const w of words) { P.sfx("pop"); w.style.opacity = 1; await P.tween(260, (k) => { w.style.transform = `translateY(${(1 - k) * 60}px) scale(${0.7 + 0.3 * k})`; }, P.ease.back); }
    pic.style.opacity = 1; P.sfx("whoosh");
    P.tween(6500, (k) => { pic.style.transform = `scale(${1 + 0.08 * k}) rotate(${-1.5 + k * 1.5}deg)`; }, P.ease.lin);
    await P.tween(500, (k) => { pic.style.clipPath = `inset(0 ${(1 - k) * 100}% 0 0)`; }, P.ease.out);
    await wait(300);
    sub.style.opacity = 1; P.sfx("tick");
    await P.tween(400, (k) => { sub.style.transform = `translateY(${(1 - k) * 20}px)`; }, P.ease.out);
    await wait(2200);

    /* what you need, over the picture map pulled apart */
    const needs = ["Card", "2 straws", "2 skewers", "4 rubber bands", "A motor", "Gears: 8 and 24 teeth", "A battery", "A switch", "3 wires"];
    const n2 = P.card(`<img class="pm-pic" src="${pics.map}" style="left:120px;top:150px;width:1060px;height:730px" alt=""><p class="pm-kicker" style="position:absolute;left:1260px;top:150px;margin:0">You need</p>${needs.map((t, i) => `<span class="pm-chip" style="left:1260px;top:${220 + i * 78}px">${t}</span>`).join("")}`);
    const chips = [...n2.querySelectorAll(".pm-chip")], mp = n2.querySelector("img");
    for (const ch of chips) ch.style.opacity = 0;
    n2.style.clipPath = "circle(0% at 50% 50%)";
    P.sfx("whoosh");
    await P.tween(600, (k) => { n2.style.clipPath = `circle(${k * 120}% at 30% 50%)`; }, P.ease.io);
    c.remove();
    P.tween(5200, (k) => { mp.style.transform = `scale(${1.08 - 0.08 * k})`; }, P.ease.lin);
    for (const ch of chips) { ch.style.opacity = 1; P.sfx("tick"); await P.tween(200, (k) => { ch.style.transform = `translateX(${(1 - k) * 80}px)`; }, P.ease.back); }
    await wait(1800);
    await P.wipe(async () => { n2.remove(); });
  }

  /* ── 2. THE PICTURE MAP ON THE BENCH ── */
  stepNo = 1; progress();
  await P.caption("Open the truck's picture map.");
  const card = P.$("#card");
  await P.look(card, { s: 1.6, ms: 800 });
  await click(P.$('[data-project="truck"]'));
  await P.until(() => P.$("#picture img"), 60000);
  await wait(700);
  await P.caption("Each card piece has its own plan.");
  await click(P.$('[data-pview="cards"]'));
  await wait(900);

  /* ── PART ONE: CUT THE PIECES ── */
  async function partCard(kicker, title, pic) {
    await P.wipe(async () => {
      await P.caption("");
      await P.wide(1);
      const c = P.card(`<div class="pm-stripe" style="left:0;bottom:0;width:1920px;height:44px"></div><p class="pm-kicker" style="position:absolute;left:150px;top:330px;margin:0">${kicker}</p><h2 class="pm-big" style="position:absolute;left:150px;top:400px;margin:0;font-size:120px">${title}</h2>${pic ? `<img class="pm-pic" src="${pic}" style="right:120px;top:240px;width:720px;height:496px" alt="">` : ""}`);
      partCard.c = c;
    });
    const c = partCard.c, h = c.querySelector("h2"), img = c.querySelector("img");
    P.sfx("pop");
    P.tween(1800, (k) => { if (img) img.style.transform = `scale(${1 + 0.06 * k})`; }, P.ease.lin);
    await P.tween(450, (k) => { h.style.transform = `translateX(${(1 - k) * -80}px)`; h.style.opacity = k; }, P.ease.back);
    await wait(1300);
    await P.wipe(async () => { c.remove(); });
  }

  /** a piece from its plan: trace it, cut it out, push it out, take it to the table */
  async function cutPiece(name, { words, cutWith = "knife", folds = 0, copies = 0, push = [3, 0] } = {}) {
    const startItems = new Set(M.state.items.map((t) => t.id));
    if (M.state.sheet && (M.state.sheet.gone?.length || M.state.sheet.strokes?.length)) {
      // a clean sheet: the old one has a hole in it
      await P.look(card, { s: 1.25, ms: 500 });
      await click(P.$(`[data-plan="${name}"]`));
      await wait(600);
      await P.wide(600);
      await key("sheet");
      await click(P.$("#stuffbox section [data-stuff='carton']"), { sound: "flip" });
      await wait(500);
    } else {
      await P.look(card, { s: 1.25, ms: 500 });
      await click(P.$(`[data-plan="${name}"]`));
      await wait(600);
      await P.wide(600);
    }
    if (words[0]) await P.caption(words[0]);
    await P.focus(P.$("#keys #carbon"));
    await key("carbon", { sound: "pop" });
    await P.focus(null);
    const sb = benchBox();
    await P.camera({ cx: sb.cx, cy: sb.cy, s: 1.25 }, 700);
    for (let i = 0; i < 4; i++) { P.sfx("draw"); await wait(420); }
    await P.until(() => (M.state.sheet?.strokes?.length || 0) > 0, 8000);
    await wait(900);
    const strokes = clone(M.state.sheet.strokes);
    const outline = strokes.slice(0, strokes.length - folds);
    if (words[1]) await P.caption(words[1]);
    await tool(cutWith);
    for (const s of outline) {
      const pt = s.t === "circle" ? [s.c[0] + s.r, s.c[1]] : [(s.p[0][0] + s.p[1][0]) / 2, (s.p[0][1] + s.p[1][1]) / 2];
      const [x, y] = sheetAt(pt[0], pt[1]);
      const was = M.state.sheet.cuts.length;
      await P.camera({ cx: x, cy: y, s: 1.55 }, 550);
      await P.press(x, y, { on: bench, sound: cutWith === "knife" ? "strike" : "snip" });
      for (let i = 0; i < 3; i++) { await wait(260); P.sfx(cutWith === "knife" ? "strike" : "snip"); }
      await P.until(() => M.state.sheet.cuts.length > was, 7000);
      await wait(250);
    }
    await P.camera({ cx: sb.cx, cy: sb.cy, s: 1.2 }, 600);
    await P.until(() => M.state.sheet.loose.length > 0, 5000);
    if (words[2]) await P.caption(words[2]);
    await tool("hand");
    /* pushing a piece out leaves it chosen: the Copy key is then on screen for it */
    const pieces = clone(M.state.sheet.loose);
    let made = 0;
    for (const o of pieces) {
      const [x, y] = sheetAt(o.x, o.z), [x2, y2] = sheetAt(o.x + push[0], o.z + push[1]);
      await P.press(x, y, { on: bench, to: [x2, y2], dragMs: 700, sound: "flip" });
      await wait(450);
      if (made < copies && P.$("#keys #copy")) {
        if (made === 0 && words[3]) await P.caption(words[3]);
        await P.focus(P.$("#keys #copy"));
        await key("copy", { sound: "pop" });
        await P.focus(null);
        await P.punch();
        made++;
        await wait(400);
      }
    }
    /* let go of the chosen one (a tap on it again), so every cut-out goes to the table */
    if (P.$("#keys #copy")) {
      const q = M.state.sheet.loose[M.state.sheet.loose.length - 1], [x, y] = sheetAt(q.x, q.z);
      await P.press(x, y, { on: bench, sound: "tick" });
      await wait(400);
    }
    await P.wide(600);
    const had = M.state.items.length;
    await P.focus(P.$("#keys #table"));
    for (let i = 0; i < 3 && M.state.items.length === had; i++) {
      await key("table", { sound: i ? null : "whoosh" });
      await P.until(() => M.state.items.length > had, 2500).catch(() => {});
    }
    await P.focus(null);
    await wait(900);
    log(name, "loose left", M.state.sheet?.loose?.length, "items", M.state.items.length);
    return M.state.items.filter((t) => !startItems.has(t.id)).map(clone);
  }

  stepNo = 2; progress();
  await partCard("Part one", "Cut the card", pics.map);
  await P.caption("Start with the chassis: a flat piece, 17 by 6.4 cm.");
  const chassis = await cutPiece("chassis", { words: ["", "Cut along each line with the knife.", "It comes free. Push it out."], folds: 0 });
  spare.chassis = chassis;
  log("chassis", chassis.length);

  stepNo = 3; progress();
  await P.caption("The wheels: rounds with a radius of 1.9 cm.");
  spare.wheels = await cutPiece("wheels", { words: ["", "Round curves are easier with the scissors.", "Push them out.", "You need four. Copy the two you have."], cutWith: "scissors", copies: 2, push: [0, 2.5] });
  log("wheels", spare.wheels.length);

  stepNo = 4; progress();
  await P.caption("The load bed is a net: a box, opened out flat.");
  spare.bed = await cutPiece("bed", { words: ["", "Cut round the outside only. The inside lines are for folding.", "Push it out."], folds: 4, push: [0, 0] });
  await P.caption("The cab is a net too. Same again.");
  spare.cab = await cutPiece("cab", { words: ["", "Round the outside with the knife.", "Push it out and take it to the table."], folds: 4, push: [0, 0] });
  log("bed", spare.bed.length, "cab", spare.cab.length);
  await P.caption("Every piece is cut. Now put it together.", { ms: 1200 });

  /* ── PART TWO: PUT IT TOGETHER ── */
  async function stepCard(n) {
    const s = STEPS[n];
    let c;
    await P.wipe(async () => {
      await P.caption("");
      await P.wide(1);
      c = P.card(`
        <div class="pm-stripe" style="right:0;top:0;width:820px;height:1080px"></div>
        <span class="pm-num" style="left:110px;top:170px">${n + 1}</span>
        <p class="pm-kicker" style="position:absolute;left:130px;top:620px;margin:0">Step ${n + 1} of ${TRUCK.steps.length}</p>
        <h2 class="pm-big" style="position:absolute;left:130px;top:680px;margin:0;width:1000px;font-size:84px;line-height:1.02">${s.title}</h2>
        <p class="pm-sub" style="position:absolute;left:130px;top:${s.title.length > 22 ? 880 : 800}px;margin:0;width:960px;font-size:34px">${s.sub}</p>
        <img class="pm-pic" src="${pics[n] || pics.whole}" style="right:110px;top:250px;width:860px;height:592px" alt="">`);
      await setup[n]?.();
    });
    const num = c.querySelector(".pm-num"), img = c.querySelector("img"), h = c.querySelector("h2"), sub = c.querySelector(".pm-sub");
    P.sfx("pop");
    P.tween(2600, (k) => { img.style.transform = `scale(${1.1 - 0.1 * k})`; }, P.ease.lin);
    await P.tween(420, (k) => { num.style.transform = `scale(${0.4 + 0.6 * k})`; num.style.opacity = k; }, P.ease.back);
    await P.tween(380, (k) => { h.style.opacity = k; h.style.transform = `translateY(${(1 - k) * 40}px)`; }, P.ease.out);
    await P.tween(300, (k) => { sub.style.opacity = k; }, P.ease.out);
    await wait(1500);
    await P.wipe(async () => { c.remove(); });
  }
  /* the bench is set under each card: what the map has after the step before, and the pieces wanted next */
  const park = (list, xs, zs) => list.map((t, i) => ({ ...clone(t), p: [xs[i % xs.length], t.p[1], zs[i % zs.length]], q: [0, 0, 0, 1] }));
  const setup = {
    1: () => setBench(0, true),
    2: () => setBench(1, true),
    3: () => setBench(2, true, park(spare.wheels.slice(0, 4), [-12.5, -12.5, -8, -8], [-7, 7, -9.5, 9.5])),
    4: () => setBench(3, true),
    5: () => setBench(4, true),
    6: () => setBench(5, true),
    7: () => setBench(6, true),
    8: () => setBench(7, true, park(spare.bed.slice(0, 1), [17], [0])),
    9: () => setBench(8, false, park(spare.cab.slice(0, 1), [17], [0])),
    10: () => setBench(9, false),
  };

  async function glueAt(t, local) { const p = W.out(t, local); await tap(p, "pop"); }

  /* step 2: straws */
  stepNo = 5; progress();
  await stepCard(1);
  {
    const m = mapAt(1, true), sb = benchBox();
    await P.camera({ cx: sb.cx, cy: sb.cy, s: 1.15 }, 500);
    await P.caption("Turn the chassis over. Lay a straw across it, 5.5 cm from the middle.");
    for (const id of ["straw0", "straw1"]) { const s = await part("straw"); await carry(s, goal(m, id).p); }
    await P.caption("Two or three blobs of glue along each straw.");
    await tool("glue");
    for (const id of ["straw0", "straw1"]) { const g = goal(m, id); await onBench(g.p, 1.6, 500); for (const z of [-2, 2]) await glueAt(g, [0, 0.28, z]); }
  }

  /* step 3: skewers */
  stepNo = 6; progress();
  await stepCard(2);
  {
    const m = mapAt(2, true);
    await P.wide(500);
    await P.caption("Slide a skewer through each straw. No glue: they must turn.");
    for (const id of ["axle0", "axle1"]) { const s = await part("skewer"); await carry(s, goal(m, id).p, 1300); }
    await P.punch();
  }

  /* step 4: wheels */
  stepNo = 7; progress();
  await stepCard(3);
  {
    const m = mapAt(3, true), wheels = M.state.items.filter((t) => t.kind === "card" && t.id !== "chassis");
    await P.wide(500);
    await P.caption("Punch a hole right in the middle of each round.");
    await tool("punch");
    for (const w of wheels) await tap(w.p, "tick");
    await P.caption("Stretch a rubber band round each one: a tyre.");
    if (P.$("#partbox").hidden) await click(P.$('[data-fly="parts"]'), { ms: 500, after: 250 });
    await click(P.$('#partbox [data-part="band"]'), { ms: 450, sound: "pop" });
    if (!P.$("#partbox").hidden) await click(P.$('[data-fly="parts"]'), { ms: 350, after: 150 });
    for (const w of wheels) await tap(w.p, "snip");
    await P.caption("Push a wheel on to each end of each axle.");
    await tool("hand");
    const ends = ["wheel0", "wheel1", "wheel2", "wheel3"];
    for (let i = 0; i < wheels.length && i < 4; i++) { const now = item(wheels[i].id) || wheels[i]; await carry(now, goal(m, ends[i]).p, 1000); }
  }

  /* step 5: the big gear */
  stepNo = 8; progress();
  await stepCard(4);
  {
    const m = mapAt(4, true);
    await P.caption("The 24-tooth gear goes on the back axle, just inside the wheel.");
    const g = await part("gear24");
    await onBench(goal(m, "big").p, 1.4, 600);
    await carry(g, goal(m, "big").p, 1200);
    await P.punch();
  }

  /* step 6: motor and small gear */
  stepNo = 9; progress();
  await stepCard(5);
  {
    const m = mapAt(5, true);
    await P.wide(500);
    await P.caption("Put the motor beside the back axle, its shaft along it.");
    const mo = await part("motor");
    await carry(mo, goal(m, "motor").p, 1200);
    await P.caption("The 8-tooth gear on the motor's shaft, meeting the big one.");
    const g8 = await part("gear8");
    await onBench(goal(m, "small").p, 1.5, 600);
    await carry(g8, goal(m, "small").p, 1100);
    setBench(5, true);
    await P.caption("Screw the motor down.");
    await tool("screwdriver");
    await tap(goal(m, "motor").p, "strike");
    await wait(1200);
    await P.caption("8 teeth turn 24: the wheels go 3 times slower, with 3 times the push.", { ms: 1600 });
  }

  /* step 7: battery and switch */
  stepNo = 10; progress();
  await stepCard(6);
  {
    const m = mapAt(6, true);
    await P.wide(500);
    await P.caption("The battery and the switch go in the middle.");
    for (const [kind, id] of [["battery", "battery"], ["switch", "switch"]]) { const t = await part(kind); await carry(t, goal(m, id).p, 1100); }
    await P.caption("A blob of glue under each.");
    await tool("glue");
    for (const id of ["battery", "switch"]) await tap(goal(m, id).p, "pop");
  }

  /* step 8: wires */
  stepNo = 11; progress();
  await stepCard(7);
  {
    const m = mapAt(7, true);
    await P.wide(500);
    await P.caption("Three wires. Strip both ends to bare the copper.");
    const wires = [];
    for (let i = 0; i < 3; i++) wires.push((await part("wire")).id);
    await tool("strippers");
    for (const id of wires) for (const e of item(id).ends) await tap(e.p, "snip");
    await P.caption("Battery + to the switch. Switch to the motor's red tag. Motor's black tag to −.");
    await tool("hand");
    const plan = ["w1", "w2", "w3"].map((id) => goal(m, id));
    for (let i = 0; i < 3; i++) {
      for (let k = 0; k < 2; k++) {
        const w = item(wires[i]), from = w.ends[k].p, [tid, term] = plan[i].ends[k].t, host = item(tid), to = W.out(host, M.kinds[host.kind].terms[term][1]);
        const a = at(from), b = at(to);
        await P.press(a[0], a[1], { on: bench, to: b, dragMs: 900, sound: "tick" });
        await wait(350);
      }
    }
    await P.punch();
  }

  /* step 9: turn it over; the load bed */
  stepNo = 12; progress();
  await stepCard(8);
  {
    await P.wide(500);
    await P.caption("Turn the truck over on to its wheels.");
    await tool("hand");
    await tap(item("chassis").p, "tick");
    await P.focus(P.$("#keys #tip"));
    await key("tip", { sound: "whoosh" }); await wait(700);
    await key("tip", { sound: "whoosh" }); await wait(900);
    await P.focus(null);
    const bed = M.state.items.find((t) => t.kind === "card" && t.piece.folds.length);
    await P.caption("Fold up the four sides of the load bed.");
    await tool("folder");
    if (bed) for (let i = 1; i < bed.piece.faces.length; i++) {
      const poly = bed.piece.faces[i].poly, c = poly.reduce((s, q) => [s[0] + q[0] / poly.length, s[1] + q[1] / poly.length], [0, 0]);
      await tap(W.out(item(bed.id), [c[0], 0, c[1]]), "flip");
      await wait(300);
    }
    const m = mapAt(8, false);
    await P.caption("Glue it on, 3.5 cm behind the middle.");
    await tool("hand");
    if (bed) await carry(item(bed.id), goal(m, "bed").p, 1200);
    await tool("glue");
    await tap(goal(m, "bed").p, "pop");
  }

  /* step 10: the cab */
  stepNo = 13; progress();
  await stepCard(9);
  {
    await P.wide(500);
    const cab = M.state.items.find((t) => t.kind === "card" && t.id !== "bed" && t.piece.folds.length);
    await P.caption("Fold the cab's four sides up.");
    await tool("folder");
    if (cab) for (let i = 1; i < cab.piece.faces.length; i++) {
      const poly = cab.piece.faces[i].poly, c = poly.reduce((s, q) => [s[0] + q[0] / poly.length, s[1] + q[1] / poly.length], [0, 0]);
      await tap(W.out(item(cab.id), [c[0], 0, c[1]]), "flip");
      await wait(300);
    }
    await P.caption("Tip it over, open side down.");
    await tool("hand");
    if (cab) { await tap(item(cab.id).p, "tick"); await key("tip", { sound: "whoosh" }); await wait(700); await key("tip", { sound: "whoosh" }); await wait(900); }
    const m = mapAt(9, false);
    await P.caption("Glue it on, 5.5 cm ahead of the middle.");
    if (cab) await carry(item(cab.id), goal(m, "cab").p, 1200);
    await tool("glue");
    await tap(goal(m, "cab").p, "pop");
    await P.punch(0.08);
  }

  /* step 11: drive it */
  await stepCard(10);
  {
    await P.wide(500);
    await P.caption("Press Try it out.");
    await P.focus(P.$("#keys #try"));
    await key("try", { sound: "pop" });
    await P.focus(null);
    await P.until(() => P.$(".mk-ign"), 15000);
    await wait(1500);
    await P.caption("Turn the key.");
    await click(P.$(".mk-ign"), { sound: "tick" });
    await wait(800);
    await P.caption("Hold the pedal down. Over the bumps and up the ramp.");
    P.show(false);
    P.key("ArrowUp", "keydown");
    const t0 = performance.now();
    while (performance.now() - t0 < 16000) {
      await wait(250);
      const msg = P.$("#message")?.textContent || "";
      if (/brake inside the white box/i.test(msg)) { P.key("ArrowUp", "keyup"); await wait(500); P.key("ArrowDown", "keydown"); await wait(1500); P.key("ArrowDown", "keyup"); break; }
    }
    P.key("ArrowUp", "keyup");
    await wait(2500);
  }
  P.progress(1);

  /* ── THE END ── */
  {
    let c;
    await P.wipe(async () => {
      await P.caption("");
      c = P.card(`
        <img class="pm-pic" src="${pics.whole}" style="left:120px;top:190px;width:900px;height:620px" alt="">
        <p class="pm-kicker" style="position:absolute;left:1110px;top:250px;margin:0">Your turn</p>
        <h2 class="pm-big" style="position:absolute;left:1110px;top:320px;margin:0;font-size:96px;width:740px">Build it free</h2>
        <p class="pm-sub" style="position:absolute;left:1110px;top:560px;margin:0;width:740px">prepportal.com.ng<br>/engineering/maker</p>
        <div class="pm-stripe" style="left:1110px;top:700px;width:560px;height:18px"></div>`);
    });
    const img = c.querySelector("img"), h = c.querySelector("h2"), sub = c.querySelector(".pm-sub"), st = c.querySelector(".pm-stripe");
    P.tween(5000, (k) => { img.style.transform = `scale(${1 + 0.07 * k})`; }, P.ease.lin);
    P.sfx("ding");
    await P.tween(500, (k) => { h.style.opacity = k; h.style.transform = `scale(${0.8 + 0.2 * k})`; }, P.ease.back);
    await P.tween(400, (k) => { sub.style.opacity = k; }, P.ease.out);
    await P.tween(500, (k) => { st.style.transform = `scaleX(${k})`; st.style.transformOrigin = "0 50%"; }, P.ease.out);
    await wait(3600);
  }
}
