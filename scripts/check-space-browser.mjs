// Run from the repository root with Playwright available. No account needed; MathJax and the fonts come from the network.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { tmpdir } from "node:os";
const { chromium } = createRequire(import.meta.url)("playwright");
const path = "/prep-math/activity/cartesian-art/";
const root = resolve(".");
const fallback = process.argv.includes("--canvas");
const phone = process.argv.includes("--phone");
const hardware = process.argv.includes("--hardware");
const full = process.argv.includes("--full");
const lifelike = process.argv.includes("--real"); // Real Santa, alone: he takes a while to load
// Chrome's software driver can create a debug.log in its working directory.
process.chdir(tmpdir());
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: [
    ...(fallback
      ? ["--disable-webgl"]
      : hardware
        ? ["--enable-gpu", "--use-angle=d3d11"]
        : ["--enable-unsafe-swiftshader"]),
    "--enable-precise-memory-info",
    "--log-file=" + resolve(tmpdir(), "graph-" + process.pid + ".log"),
  ],
});
try {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1240, height: 810 },
    isMobile: phone,
    hasTouch: phone,
  });
  const errors = [],
    requests = [];
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error" && !msg.text().includes("Failed to load resource")) {
      console.error(msg.text());
      errors.push(msg.text());
    }
  });
  page.on("dialog", async (d) => {
    console.log("dialog", d.message());
    await d.dismiss();
  });
  // Run the actual studio with local files. Omit unrelated site scripts and stub the cloud library.
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url()),
      p = url.pathname;
    requests.push(p);
    const js = (body) => route.fulfill({ contentType: "text/javascript", body });
    if (p.endsWith("/firebase-auth.js")) return js("export const onAuthStateChanged=()=>{};");
    if (p.endsWith("/firebase-firestore.js"))
      return js("export let collection,doc,getDoc,getDocs,addDoc,setDoc,deleteDoc,query,orderBy,serverTimestamp;");
    // the maths typesetter is the site's own; CDN_DIR: gsap from npm, for when jsdelivr does not let this computer in
    if (/jsdelivr/.test(url.host) && /mathjax/.test(p)) errors.push("the maths came from outside: " + url);
    if (process.env.CDN_DIR && /jsdelivr/.test(url.host) && /gsap/.test(p)) return route.fulfill({ path: process.env.CDN_DIR + "/gsap.mjs", contentType: "text/javascript", headers: { "access-control-allow-origin": "*" } });
    if (/jsdelivr|fonts\.(googleapis|gstatic)/.test(url.host)) return route.continue();
    if (url.host !== "studio.test") return route.abort();
    if (p === "/firebase-init.js") return js("export const auth={}, db={};");
    if (p === path) {
      const html = (await readFile(root + path + "index.html", "utf8"))
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, (s) =>
          s.includes("importmap") || s.includes('src="./js/main.js"') ? s : "",
        )
        .replace(
          "</head>",
          '<link rel="stylesheet" href="/utils/components/theme.css"><style>#loader{display:none}</style></head>',
        );
      return route.fulfill({ contentType: "text/html", body: html });
    }
    const file = resolve(root, "." + p);
    if (!file.startsWith(root + sep)) return route.abort();
    try {
      return await route.fulfill({ path: file });
    } catch {
      return route.abort();
    }
  });
  const wait = (ms) => page.waitForTimeout(ms);
  const stage = page.locator(".space-stage");
  const frames = async () => Number(await stage.getAttribute("data-frames"));
  const stats = () => stage.getAttribute("data-info");
  // Type into a drawn field as a learner does: clear it, then key by key.
  async function type(field, text) {
    await field.focus();
    await page.keyboard.press("End");
    for (let k = 0; k < 90 && (await field.inputValue()); k++) await page.keyboard.press("Backspace");
    assert.equal(await field.inputValue(), "");
    await page.keyboard.type(text);
  }
  // A tool on the menu ring, reached as a learner does: the key, its menu, the tool.
  async function ring(tool) {
    const host = page.locator(".pp-ring").filter({ has: page.locator(tool) }), key = host.locator(tool);
    if (!(await host.getAttribute("class")).includes("is-open")) await host.locator(".pp-ring__hub").click();
    const menu = host.locator(".pp-ring__group").nth(await key.evaluate((b) => [...b.closest(".pp-ring__fan").querySelectorAll(".pp-ring__sub")].indexOf(b.parentElement)));
    if ((await menu.getAttribute("aria-expanded")) !== "true") await menu.click();
    await key.click();
  }
  const model = async (name) => {
    await page.click("#space-model");
    const title = await page.locator(`[data-lesson="${name}"] ~ .ca-pg-foot h3`).textContent();
    await page.click(`[data-lesson="${name}"]`);
    await page.waitForFunction((t) => document.querySelector("#space-model b").textContent === t, title);
  };
  const quality = async (want) => {
    while ((await page.locator("#space-quality").getAttribute("data-level")) !== want) await ring("#space-quality");
  };
  const open = async (id, pane) => page.click(`[data-node="${id}"] > [data-act="${pane}"]`);
  async function snapshot(name) {
    await wait(320);
    await page.waitForFunction(() => !document.querySelector(".space-stage.is-learning"), null, { timeout: 30000 });
    assert.equal(await page.locator("#space-status").textContent(), "");
    console.log(name, await stats());
    if (process.env.SPACE_SHOTS)
      await page.screenshot({
        path: resolve(
          process.env.SPACE_SHOTS,
          "graph-" + name + (phone ? "-phone" : "") + (fallback ? "-canvas" : "") + ".png",
        ),
      });
    assert.equal(await page.evaluate(() => document.scrollingElement.scrollLeft), 0, "the page slid sideways");
    assert(await page.locator(".space-dock > .ca-dock-body").evaluate((d) => d.scrollWidth <= d.clientWidth + 1), "horizontal overflow");
  }
  await page.goto("https://studio.test" + path + (full ? "" : "?embed=graph"), { timeout: 60000 }); // the web fonts come from outside, sometimes slowly
  if (full) await ring('.ca-toolrail-btn[data-panel="graph"]');
  await page.locator(".ca-eq-input").first().waitFor({ state: "attached" });
  await page.evaluate(async () => (await import("./js/graph-panel.js")).receiveRows([{ src: "y=x^2" }], "qa"));
  const two = await page.evaluate(() => localStorage.getItem("ca-graph-v1"));
  assert(!requests.some((s) => /\/space\/|three\.(module|core)/.test(s)));
  await page.click("#eq-3d");
  await page.waitForSelector(".space-stage[data-frames]");
  assert.equal(await stage.getAttribute("data-engine"), fallback ? "canvas" : "webgl");
  if (!fallback)
    console.log(
      "WebGL renderer",
      await page.locator(".space-scene").evaluate((canvas) => {
        const gl = canvas.getContext("webgl2"),
          info = gl.getExtension("WEBGL_debug_renderer_info");
        return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      }),
    );
  if (lifelike) {
    // Real Santa: the page stays awake while he loads, the resting picture improves, and he turns
    await page.evaluate(() => {
      window.longest = 0;
      let last = performance.now();
      setInterval(() => {
        const now = performance.now();
        window.longest = Math.max(window.longest, now - last);
        last = now;
      }, 20);
    });
    const before = await frames(), begun = Date.now();
    await model("real");
    await page.waitForFunction((n) => +document.querySelector(".space-stage").dataset.frames > n, before, { timeout: 45000 });
    const first = Date.now() - begun;
    await page.waitForFunction(() => !document.querySelector(".space-stage.is-learning"), null, { timeout: 60000 });
    const longest = await page.evaluate(() => Math.round(window.longest));
    console.log(`Real Santa begins after ${first} ms, whole after ${Date.now() - begun} ms, page away for ${longest} ms at most`);
    if (hardware) assert(longest < 3000, "the page froze while Real Santa loaded");
    if (!fallback) assert.match(await page.locator("#space-parts").textContent(), /114 parts, 139,586 strands/);
    await wait(7000);
    await snapshot("real");
    const rested = await frames();
    await wait(600);
    assert.equal(await frames(), rested, "the resting picture never settled");
    await page.click('[data-step="1"]');
    await wait(5000);
    await open("face", "paint");
    assert.equal(await page.locator('[data-node="face"] .space-body .space-wide').count(), 3, "every blend of the face can be edited");
    await snapshot("real-face");
    assert.equal(await page.locator("#ca-space").getAttribute("data-error"), "");
    assert.deepEqual(errors, []);
    console.log("PASS Real Santa", fallback ? "Canvas" : "WebGL");
    await browser.close();
    process.exit(0);
  }
  await snapshot("cone");
  // on a busy computer the last frame of the first drawing may come late
  let idle = -1;
  for (let n = 0; n < 20 && idle !== (idle = await frames()); n++) await wait(1500);
  await wait(250);
  assert.equal(await frames(), idle, "stationary preview rendered extra frames");
  // Every saved line has to survive being read into a typeset field and written out again.
  const changed = await page.evaluate(async () => {
    const base = "/prep-math/activity/cartesian-art/js/space/";
    const [{ lessons, lesson }, { createModel, sample }, forms, { mountField }] = await Promise.all([
      import(base + "lessons.js"), import(base + "model.js"), import(base + "forms.js"), import(base + "../math-field.js"),
    ]);
    const through = (s) => mountField(document.createElement("span"), { value: s, label: "" }).value;
    const wrong = [];
    for (const name of Object.keys(lessons)) {
      const a = lesson(name), b = lesson(name);
      b.functions = b.functions.split("\n").map(through).join("\n");
      for (const n of b.nodes) {
        for (const k of ["move", "turn", "scale"]) if (n[k]) n[k] = forms.writeVector(forms.readVector(n[k]).map(through));
        if (n.range) n.range = n.range.map(through);
        if (n.eq === undefined) continue;
        const s = forms.readSurface(n.eq);
        n.eq = forms.writeSurface({ ...s, parts: s.parts.map(through) });
        const c = forms.readColour(n.color);
        if (c.mode === "own") wrong.push(name + "/" + n.id + " colour has no pane");
        if (c.parts) c.parts = c.parts.map(through);
        if (c.amount) c.amount = through(c.amount);
        n.color = forms.writeColour(c);
      }
      const [p, q] = [createModel()(a), createModel()(b)];
      if (q.error) { wrong.push(name + "/" + q.id + ": " + q.error); continue; }
      p.patches.forEach((one, i) => {
        const two = q.patches[i];
        const values = (x, m) => [...x.matrices.flat(), ...[0.1, 0.45, 0.9].flatMap((f) =>
          sample(x, m.vars, x.range[0] + f * (x.range[1] - x.range[0]), x.range[2] + f * (x.range[3] - x.range[2]), 0, 5))];
        const v = values(two, q);
        if (values(one, p).some((n, k) => !(Math.abs(n - v[k]) < 1e-6))) wrong.push(name + "/" + one.id + " changed");
      });
    }
    return wrong;
  });
  assert.deepEqual(changed, []);

  const part = (id) => page.locator(`[data-node="${id}"] .space-body .bxm-input`);
  const z = part("cone").nth(2);
  // nothing in the panel is left as a line of syntax
  await page.waitForFunction(() => {
    const typed = [...document.querySelectorAll("#ca-space .bxm-typed, #ca-space .bxm-still")].filter((e) => e.offsetParent);
    return typed.length > 8 && typed.every((e) => e.querySelector("svg"));
  });
  const before = await frames();
  await type(z, "2.4v");
  // the valid edit is drawn, and on a busy computer its last frame may come late
  await page.waitForFunction((n) => +document.querySelector(".space-stage").dataset.frames > n, before, { timeout: 20000 });
  let drawn = -1;
  for (let n = 0; n < 20 && drawn !== (drawn = await frames()); n++) await wait(1500);
  await page.keyboard.type("+");
  await wait(200);
  assert.equal(await frames(), drawn, "invalid edit changed the preview");
  await page.waitForSelector('[data-node="cone"] .space-error:not(:empty)');
  await type(z, "k v");
  await page.click('[data-node="cone"] .space-error [data-act="slider"]');
  assert.equal(await page.locator('[data-param="k"]').count(), 1);
  await type(z, "2.4v");
  await page.click('[data-param="k"] [data-act="drop-slider"]');
  await open("cone", "paint");
  await page.click('[data-mode="hsv"]');
  const hueField = part("cone").first();
  await type(hueField, "180");
  await snapshot("edited");
  if (phone) {
    const session = await page.context().newCDPSession(page);
    const r = await page.locator(".space-scene").boundingBox();
    const pinch = (type, d) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: d
          ? [-1, 1].map((sign, id) => ({ id, x: r.x + r.width / 2 + d * sign, y: r.y + r.height / 2 }))
          : [],
      });
    await pinch("touchStart", 30);
    await pinch("touchMove", 55);
    await pinch("touchEnd");
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("ca-surfaces-v1")).docs.cone.view.zoom > 1.2);
    await ring("#space-home");
  }
  await type(hueField, "60t");
  await ring("#space-time");
  const playing = await frames();
  await page.waitForFunction((n) => +document.querySelector(".space-stage").dataset.frames > n + 2, playing);
  await ring("#space-time");
  await type(hueField, "180");
  await page.click('[data-mode="solid"]');
  await page.click(".space-body .ca-eq-col >> nth=0");
  await page.waitForSelector(".space-wheel canvas");
  await page.click(".space-body .ca-eq-col >> nth=0");
  const solid = await page.evaluate(() => JSON.parse(localStorage.getItem("ca-surfaces-v1")).docs.cone.nodes[0].color);
  await page.click('[data-param="h"] [data-act="run"]');
  await wait(300);
  await page.click('[data-param="h"] [data-act="run"]');
  assert.notEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("ca-surfaces-v1")).docs.cone.vars.h[0]), 2);
  const rotate = async () => {
    // Continuous input in the browser avoids Playwright round trips per frame.
    const sample = await page.evaluate(async () => {
      const stage = document.querySelector(".space-stage");
      const canvas = document.querySelector(".space-scene");
      const tick = () => new Promise((r) => requestAnimationFrame(r));
      const start = await tick();
      const first = +stage.dataset.frames;
      let end = start;
      do {
        canvas.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
        end = await tick();
      } while (end - start < 1200);
      const count = +stage.dataset.frames - first;
      return { count, ms: Math.round((end - start) / count), fps: ((1000 * count) / (end - start)).toFixed(1) };
    });
    assert(sample.count > 0);
    if (hardware) assert(+sample.fps > 12, "turning is too slow: " + sample.fps + " fps");
    await wait(450);
    console.log("rotation", sample, await stats());
  };
  await quality("0");
  await rotate();
  await model("tree");
  await snapshot("tree");
  await quality("0");
  const bounds = await page.locator(".space-scene").boundingBox();
  const x = bounds.x + bounds.width * 0.6,
    y = bounds.y + bounds.height * 0.56;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 20, { steps: 3 });
  await page.mouse.up();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("ca-surfaces-v1")).docs.tree.view.yaw !== 20);
  await rotate();
  await page.click('[data-step="0"]');
  await page.click('[data-act="next"]');
  assert.equal(await page.locator('.space-dots [aria-current="step"]').getAttribute("data-step"), "1");
  await type(part("fan").nth(2), "(1-v)sin(u)");
  await page.click('[data-act="next"]');
  assert.equal(await part("fan").nth(2).inputValue(), "(1-v)sin(u)");
  await page.click("#space-model");
  assert.equal(await page.locator('[data-lesson="santa"]').count(), 0);
  assert.equal(await page.locator("#space-gallery .ca-pg-card").count(), Object.keys((await import("../prep-math/activity/cartesian-art/js/space/lessons.js")).lessons).length);
  // one that is not liked is deleted from under its snowman, and can be brought back
  // search, and the ring that arranges the wall
  const wall = () => page.locator("#space-gallery .ca-pg-card h3").allTextContents();
  const sort = async (menu, item) => {
    await page.click("#space-gallery .pp-ring__hub");
    await page.click(`#space-gallery .pp-ring__group[aria-label="${menu}"]`);
    if (item != null) await page.click(`#space-gallery [data-by="${menu === "Category" ? "category" : "level"}"][data-only="${item}"]`);
    assert.equal(await page.locator("#space-gallery .pp-ring.is-open").count(), 0, "the ring closes");
    return wall();
  };
  await page.fill("#space-gallery .ca-pg-find input", "sea turtle");
  assert.deepEqual(await wall(), ["Sea turtle"]);
  await page.press("#space-gallery .ca-pg-find input", "Escape");
  assert((await sort("Category", "flowers")).includes("Lotus"));
  await page.click('[data-lesson="rose"] ~ .ca-pg-heart');
  assert.deepEqual(await sort("Favourites"), ["Rose"]);
  const az = await sort("A to Z");
  assert.deepEqual(az, [...az].sort((a, b) => a.localeCompare(b)));
  assert((await sort("Difficulty", "easy")).length < az.length);
  assert((await sort("History")).length > 0);
  await page.click("#space-gallery .ca-pg-every");
  assert.equal((await wall()).length, az.length);
  await page.click('[data-id="3d:cone"] .ca-pg-more');
  await page.click('.ca-pg-act[aria-label="Delete"]');
  await page.click('.ca-pg-act[aria-label="Delete"]');
  assert.equal(await page.locator('[data-lesson="cone"]').count(), 0);
  await page.click('#space-gallery [aria-label^="Bring back"]');
  assert.equal(await page.locator('[data-lesson="cone"]').count(), 1);
  await page.keyboard.press("Escape");
  await model("tree");
  await page.locator(".space-dots [data-step]").last().click();
  await ring("#space-home");
  await page.click('[data-node="presents"] [data-act="solo"]');
  assert.equal(await page.locator('[data-node="trunk"]').count(), 0);
  await snapshot("presents");
  await page.click('[data-node="presents"] [data-act="solo"]');
  await page.locator('[data-param="b"] .pp-dial__face').press("End");
  await quality("2");
  await snapshot("high");
  await rotate();
  // hundreds of parts, copies driven by a slider, and the lifelike picture where there is a chip for it
  await model("flower");
  const real = (await page.locator(".space-stage").getAttribute("data-engine")) === "webgl";
  assert.equal(await page.locator("#space-quality").getAttribute("data-level"), real ? "3" : "auto");
  await page.locator('[data-param="n"] .pp-dial__face').press("Home");
  await page.waitForFunction(() => document.querySelector("#space-parts").textContent === "334 parts");
  await page.locator('[data-param="n"] .pp-dial__face').press("End");
  await page.waitForFunction(() => document.querySelector("#space-parts").textContent === "2,078 parts");
  await snapshot("flower");
  await rotate();
  await model("free");
  await quality("1");
  await snapshot("wave");
  await page.click('[data-act="group"]');
  await page.click('[data-act="surface"]');
  const custom = page.locator("[data-node]").last();
  await custom.locator('[data-act="form"]').click();
  await type(custom.locator(".space-body .bxm-input").first(), "sin(x)cos(y)");
  await custom.locator('.space-body [data-act="place"]').click();
  await custom.locator("select").selectOption({ index: 1 });
  const copies = page.locator("[data-node]").last().locator(".space-body .bxm-input").last();
  await type(copies, "9000");
  await page.waitForSelector(".space-error:not(:empty)");
  await type(copies, "2");
  await page.waitForSelector(".space-error:not(:empty)", { state: "detached" }).catch(() => {});
  assert.equal(await page.locator("#ca-space").getAttribute("data-error"), "");
  await page.locator("[data-node]").last().locator('[data-act="hide"]').click();
  await page.click('.ca-eq-foot [data-act="fn"]');
  await page.click('.space-fnrow [data-act="drop-fn"]');
  await page.click('.ca-eq-foot [data-act="keypad"]');
  await page.waitForSelector("#space-keypad .am-key");
  await snapshot("keypad");
  await page.click('.ca-eq-keypad-head [data-act="keypad"]');
  if (phone) {
    await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
    for (const [width, height] of [
      [320, 650],
      [740, 360],
    ]) {
      await page.setViewportSize({ width, height });
      await wait(180);
      assert(
        await page.locator(".space-dock > .ca-dock-body").evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
        "small screen overflow",
      );
      assert(await page.locator(".space-stage").evaluate((d) => d.clientHeight > 100));
    }
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await page.click("#space-close");
  assert.equal(await page.evaluate(() => localStorage.getItem("ca-graph-v1")), two);
  await page.click("#eq-3d");
  await model("cone");
  assert.match(await z.inputValue(), /2\.4v/);
  await page.reload();
  if (full) await page.locator("#eq-3d").waitFor();
  await page.click("#eq-3d");
  assert.match(await z.inputValue(), /2\.4v/);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("ca-surfaces-v1")).docs.cone.nodes[0].color), solid);
  // the key for the full screen shows one icon, in it and out of it
  const icons = () => page.evaluate(() => [...document.querySelectorAll("#space-full svg")].filter((e) => getComputedStyle(e).display !== "none").length);
  assert.equal(await icons(), 1);
  await page.evaluate(() => document.body.classList.add("ca-fs"));
  assert.equal(await icons(), 1, "no icon while the graph fills the screen");
  await page.evaluate(() => document.body.classList.remove("ca-fs"));
  // inside a model the note's arrows lead from room to room, and folding it leaves them in reach
  if (!fallback) {
    await model("heart");
    await wait(1500);
    await page.evaluate(() => document.querySelector("#space-door").click());
    const note = page.locator(".space-about"), title = () => note.locator("h3").textContent(), key = (to) => page.evaluate((n) => document.querySelector(`.space-about [data-to="${n}"]`).click(), to);
    await note.waitFor({ timeout: 30000 });
    await wait(3000);
    const first = await title();
    const next = (await note.locator('[data-to="1"]').getAttribute("aria-label")).replace("On to: ", "");
    await key(1);
    assert.equal(await title(), next);
    assert.notEqual(next, first);
    await snapshot("note");
    const box = await note.boundingBox(), wide = await page.evaluate(() => innerWidth);
    assert(box.x >= 0 && box.x + box.width <= wide, "the note leaves the screen");
    await key(0);
    assert(await note.isVisible());
    assert(!(await note.locator("p").isVisible()), "the note did not fold");
    await key(-1);
    assert.equal(await title(), first);
    await key(0);
    assert(await note.locator("p").isVisible(), "the note did not unfold");
    await page.evaluate(() => document.querySelector("#space-door").click());
    await wait(2500);
    // the name of what the reader is led to stands in the picture, also of a small thing in a crowded cell
    await model("cell");
    await wait(1500);
    await page.evaluate(() => document.querySelector("#space-door").click());
    await note.waitFor({ timeout: 30000 });
    for (let i = 0; i < 40 && await title() !== "Mitochondrion"; i++) await key(1);
    assert.equal(await title(), "Mitochondrion");
    await page.waitForFunction(() => [...document.querySelectorAll(".space-label")].some((e) => e.textContent === "Mitochondrion" && e.offsetParent && getComputedStyle(e).visibility !== "hidden"), null, { timeout: 30000 });
    await page.evaluate(() => document.querySelector("#space-door").click());
    await wait(2500);
  }
  // a film is planned, drawn, and on a computer its first frames are recorded
  await model("plant");
  await wait(2500);
  await page.evaluate(() => document.querySelector("#space-video").click());
  const film = page.locator(".space-video"), said = () => film.locator("[role=status]").textContent();
  await page.waitForSelector(".space-video[data-frames]", { timeout: 60000 });
  await film.locator('button[aria-label="Build it"]').click();
  await page.evaluate(() => delete document.querySelector(".space-video").dataset.frames);
  await page.waitForSelector(".space-video[data-frames]", { timeout: 60000 }).catch(async () => assert.fail("no film: " + (await said())));
  if (!fallback && !phone) {
    await film.locator('[data-do="make"]').click();
    await page.waitForFunction(() => document.querySelector(".space-video progress").value > 0.003, null, { timeout: 90000 }).catch(async () => assert.fail("nothing recorded: " + (await said())));
    await film.locator('[data-do="stop"]').click();
    await wait(500);
  }
  await film.locator('[data-do="close"]').click();
  assert.deepEqual(errors, []);
  console.log("PASS", phone ? "mobile emulation" : "desktop", fallback ? "Canvas" : "WebGL");
} finally {
  await browser.close();
}
