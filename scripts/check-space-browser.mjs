// Run from the repository root with Playwright available. No account or network needed.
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
  const stats = () => page.locator("#space-stats").textContent();
  async function snapshot(name) {
    await wait(320);
    assert.equal(await page.locator("#space-status").textContent(), "");
    console.log(name, await stats());
    if (process.env.SPACE_SHOTS)
      await page.screenshot({
        path: resolve(
          process.env.SPACE_SHOTS,
          "graph-" + name + (phone ? "-phone" : "") + (fallback ? "-canvas" : "") + ".png",
        ),
      });
    assert(await page.locator("#ca-space").evaluate((d) => d.scrollWidth <= d.clientWidth + 1), "horizontal overflow");
  }
  await page.goto("https://studio.test" + path + (full ? "" : "?embed=graph"));
  if (full) await page.click('.ca-toolrail-btn[data-panel="graph"]');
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
  await snapshot("cone");
  const idle = await frames();
  await wait(250);
  assert.equal(await frames(), idle, "stationary preview rendered extra frames");
  const eq = page.locator('[data-node="cone"] [data-field="eq"]');
  const color = page.locator('[data-node="cone"] [data-field="color"]');
  await eq.fill("((cos(u),");
  await page.waitForSelector(".space-error:not(:empty)");
  assert.equal(await frames(), idle, "invalid edit changed the preview");
  await eq.fill("((1-v)cos(u),(1-v)sin(u),2.4v)");
  await color.fill("hsl(180, .8, .5)");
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
    await page.click("#space-home");
  }
  await color.fill("hsv(60t,1,1)");
  await page.click("#space-time");
  const playing = await frames();
  await page.waitForFunction((n) => +document.querySelector(".space-stage").dataset.frames > n + 2, playing);
  await page.click("#space-time");
  await color.fill("hsl(180, .8, .5)");
  await page.click('[data-act="wheel"]');
  await page.waitForSelector(".space-wheel canvas");
  await page.click('[data-act="wheel"]');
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
    await wait(450);
    console.log("rotation", sample, await stats());
  };
  await page.selectOption("#space-quality", "0");
  await rotate();
  await page.click('[data-lesson="tree"]');
  await snapshot("tree");
  await page.selectOption("#space-quality", "0");
  const bounds = await page.locator(".space-scene").boundingBox();
  const x = bounds.x + bounds.width * 0.45,
    y = bounds.y + bounds.height * 0.56;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 20, { steps: 3 });
  await page.mouse.up();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("ca-surfaces-v1")).docs.tree.view.yaw !== 20);
  await rotate();
  await page.selectOption("#space-step", "0");
  await page.click('[data-act="next"]');
  assert.equal(await page.locator("#space-step").inputValue(), "1");
  const branch = page.locator('[data-node="fan"] [data-field="eq"]');
  await branch.fill("(v,(1-v)cos(u),(1-v)sin(u))");
  await page.click('[data-act="next"]');
  assert.equal(await branch.inputValue(), "(v,(1-v)cos(u),(1-v)sin(u))");
  await page.click('[data-lesson="santa"]');
  await snapshot("santa");
  await rotate();
  await page.click("#space-home");
  await page.selectOption("#space-isolate", "head");
  await page.locator('[data-param="a"]').press("End");
  await page.locator('[data-param="c"]').press("End");
  await snapshot("head");
  await page.selectOption("#space-isolate", "");
  await page.selectOption("#space-quality", "2");
  await snapshot("high");
  await rotate();
  await page.click('[data-lesson="free"]');
  await page.selectOption("#space-quality", "1");
  await snapshot("wave");
  await page.click('[data-act="group"]');
  await page.click('[data-act="surface"]');
  const custom = page.locator("[data-node]").last();
  await custom.locator("textarea").fill("z = sin(x)cos(y)");
  await custom.locator(".space-body summary").last().click();
  await custom
    .locator('[data-field="parent"]')
    .selectOption({ label: await page.locator("[data-node]").nth(-2).locator('[data-act="expand"]').innerText() });
  await custom.locator('[data-field="repeat"]').fill("33");
  await page.waitForSelector(".space-error:not(:empty)");
  await custom.locator('[data-field="repeat"]').fill("2");
  assert.equal(await page.locator("#space-status").textContent(), "");
  await custom.locator('input[type="checkbox"]').uncheck();
  if (phone) {
    await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
    for (const [width, height] of [
      [320, 650],
      [740, 360],
    ]) {
      await page.setViewportSize({ width, height });
      await wait(180);
      assert(
        await page.locator("#ca-space").evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
        "small screen overflow",
      );
      assert(await page.locator(".space-stage").evaluate((d) => d.clientHeight > 100));
    }
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await page.click("#space-close");
  assert.equal(await page.evaluate(() => localStorage.getItem("ca-graph-v1")), two);
  await page.click("#eq-3d");
  await page.click('[data-lesson="cone"]');
  assert.match(await eq.inputValue(), /2\.4v/);
  await page.reload();
  await page.click("#eq-3d");
  assert.match(await eq.inputValue(), /2\.4v/);
  assert.equal(await color.inputValue(), "hsl(180, .8, .5)");
  assert.deepEqual(errors, []);
  console.log("PASS", phone ? "mobile emulation" : "desktop", fallback ? "Canvas" : "WebGL");
} finally {
  await browser.close();
}
