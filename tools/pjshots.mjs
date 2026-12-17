// Renders the Circuit Bench project pictures from each project's reference build:
//   img/projects/<id>.jpg        the whole build, switched on and working
//   img/projects/<id>/<n>.jpg    the build after step n of buildSteps(), the new part lit up
// Usage (python -m http.server 8877 running at the repo root; playwright installed):
//   node tools/pjshots.mjs [projectId ...] [--steps-only] [--resume=<minutes>]
// --resume skips every picture already made in the last so many minutes (a slow computer may time out part way)
import { chromium } from 'playwright';
import fs from 'fs';
import * as C from '../engineering/circuit-bench/js/circuit.js';
import { ARDUINO } from '../engineering/circuit-bench/js/arduino.js';

const OUT = new URL('../engineering/circuit-bench/img/projects/', import.meta.url);
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const resume = +(process.argv.find((a) => a.startsWith('--resume='))?.split('=')[1] || 0);
const fresh = (file) => resume && fs.existsSync(file) && fs.statSync(file).size > 30000 && Date.now() - fs.statSync(file).mtimeMs < resume * 60000;
const stepsOnly = process.argv.includes('--steps-only');
// where a project works the other way round from ON: the door alarm sounds with the door open, the sunrise alarm in the light
const SHOW = { dooralarm: { S: { on: false } }, sunrise: { L: { dark: false } },
  plant: { S: { wet: 0 } }, cutout: { P: { temp: 1 } } };
/* a weather project is tried with the shower and the hair dryer: where they stand, hung over
   the part each is for, and (in the working picture) how far open and how hot */
const WEATHER = { plant: { flow: 0, air: 2 }, cutout: { flow: 0, air: 1 } };
const ROW = { a: -5, b: -4, c: -3, d: -2, e: -1 };
function toolsOf(pj, on) {
  const over = (types) => { const q = pj.parts.find((x) => types.includes(x.type)), at = (h) => ({ x: +h.slice(1) - 15.5, z: ROW[h[0]] }); return q && { x: (at(q.a).x + at(q.b).x) / 2, z: at(q.a).z }; };
  const plate = over(['rain']), therm = over(['ntc', 'ptc']), half = (v) => Math.round(v * 2) / 2, now = WEATHER[pj.id] || { flow: 2, air: therm ? 2 : 0 };
  const put = (id, kind, dx, dz, to) => ({ id, kind, dx, dz, hx: half(to.x - dx), hz: half(to.z - dz) });
  const side = pj.stand ? -12 : plate && plate.x > 0 ? 6 : -3, out = [];
  if (pj.tools.includes('shower')) out.push({ ...put('7', 'shower', side, 14.5, plate), flow: on ? now.flow : 0 });
  if (pj.tools.includes('dryer')) {
    const to = therm || plate; // it leans back, so both heads fit over the plate, as on the bench
    out.push({ ...put('8', 'dryer', side > 0 ? -6 : 6, 15, to), air: on ? now.air : 0, plugged: on, ...(on ? { at: '9|1' } : {}) },
      { id: '9', kind: 'socket', dx: side > 0 ? -18 : -13, dz: 15, on, plugged: on, ...(on ? { at: '10|0' } : {}) }, { id: '10', kind: 'wall', dx: side > 0 ? -27 : -22, dz: 22 });
  }
  return out;
}
const ON = { switch: { on: true }, button: { on: true }, ldr: { dark: true }, rain: { wet: 2 }, ntc: { temp: 3 }, pot: { turn: 0.1 } };

const br = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
p.setDefaultTimeout(40000);
p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300)));
await p.route(/prepbot\.js|tutor-popup|join-popup|premium-guard|login-guard/, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
await p.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {}; });
// the page's own parts can be changed from here, so the steps of one build need no reload
const MAIN = new URL('../engineering/circuit-bench/js/main.js', import.meta.url);
await p.route(/circuit-bench\/js\/main\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: `${fs.readFileSync(MAIN, 'utf8')}\nwindow.__parts = (list) => { parts = list; update({ quiet: true }); };` }));
await p.goto('http://localhost:8877/engineering/circuit-bench/x.html').catch(() => 0);
let table = ''; // the fixtures on the page as it stands, if it can be used again

async function shoot(file, ...rest) {
  if (fresh(file)) return 'made already';
  for (let tries = 1; ; tries++) {
    try { return await take(file, ...rest); } catch (e) { table = ''; if (tries === 4) throw e; console.log('again:', e.message.split('\n')[0]); }
  }
}
async function take(file, parts, fixtures, frame, { run = false, glow = null, tall = false, program = [] } = {}) {
  const same = !run && table === JSON.stringify(fixtures);
  table = '';
  if (same) {
    await p.evaluate((list) => {
      for (const m of window.BABYLON.Engine.LastCreatedScene.meshes) m.renderOutline = false;
      window.__parts(list);
      window.__from = 0;
    }, parts);
  } else await p.evaluate(({ parts, fixtures, program }) => localStorage.setItem('circuit-bench', JSON.stringify({ program, parts, burnt: [], done: [], nextId: 90, fixtures, nextFx: 20, weather: true })), { parts, fixtures, program });
  if (!same) await p.goto('http://localhost:8877/engineering/circuit-bench/', { waitUntil: 'domcontentloaded' });
  // ready: every texture and shader in, and a few pictures drawn since
  await p.waitForFunction(() => {
    const sc = window.BABYLON?.Engine?.LastCreatedScene;
    if (!sc?.activeCamera || !sc.meshes.length || !sc.isReady()) { window.__from = 0; return false; }
    window.__from ||= sc.getFrameId();
    return sc.getFrameId() > window.__from + 12;
  }, null, { timeout: 60000 });
  if (run) await p.click('#run').catch(() => {});
  if (!same) await p.addStyleTag({ content: '[class*="cb-rail"],.cb-actions,.cb-message,.cb-diagram,.cb-back,.pp-about,nav,header,.cb-coder{visibility:hidden!important}' });
  // look down on the board and the battery, a little from the front; the same frame for every step
  await p.evaluate(async ({ holes, glow, tall, uno }) => {
    const { spot } = await import('/engineering/circuit-bench/js/bench.js');
    const xs = holes.map((h) => spot(h).x), zs = holes.map((h) => spot(h).z);
    const x0 = Math.min(uno ? -27 : -25.5, ...xs), x1 = Math.max(...xs) + 2.5, z0 = Math.min(...zs) - 3, z1 = Math.max(...zs, 8) + (tall === true ? 17 : tall || 2);
    const sc = BABYLON.Engine.LastCreatedScene, cam = sc.activeCamera;
    cam.targetScreenOffset = new BABYLON.Vector2(0, 0);
    cam.target = new BABYLON.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2 + 0.5);
    cam.alpha = -Math.PI / 2; cam.beta = 0.55;
    cam.radius = Math.max((x1 - x0) * 1.22, (z1 - z0) * 2.05);
    // the part this step adds, outlined in bright yellow (its own colours still show: a red wire stays red)
    if (glow) for (const m of sc.meshes) if (m.metadata?.part === glow && m.isEnabled()) { m.outlineColor = new BABYLON.Color3(1, 0.85, 0); m.outlineWidth = 0.12; m.renderOutline = true; }
  }, { holes: frame, glow, tall, uno: fixtures.some((f) => f.kind === 'uno') });
  await p.waitForTimeout(run ? (tall ? 6000 : 2500) : 1200);
  const b = await p.evaluate(() => { const r = document.getElementById('bench').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  // a slow computer may not have drawn the scene yet: a bare picture is a tiny file, so wait and take it again
  for (let look = 1; ; look++) {
    await p.screenshot({ path: file, type: 'jpeg', quality: run ? 82 : 74, clip: { x: b.x + (b.w - 1000) / 2, y: b.y + (b.h - 600) / 2, width: 1000, height: 600 } });
    if (fs.statSync(file).size > 30000) break;
    fs.unlinkSync(file);
    if (look === 12) throw new Error('nothing drawn');
    await p.waitForTimeout(2500);
  }
  if (!run) table = JSON.stringify(fixtures);
  return run ? (await p.textContent('#message')).slice(0, 80) : '';
}

for (const pj of [...C.PROJECTS, ...ARDUINO]) {
  if (only.length && !only.includes(pj.id)) continue;
  const frame = pj.parts.flatMap((q) => [q.a, q.b]).filter((h) => h && !h.startsWith('bat'));
  const fixturesOf = ({ joints = false, bridges = false } = {}) => (pj.fixtures || [{ id: '', kind: 'board' }, { id: '', kind: pj.uno ? 'uno' : 'battery' }])
    .map((f) => ({ dx: 0, dz: 0, ...f, ...(f.kind === 'perf' ? { joints: joints ? f.joints : [], bridges: bridges ? f.bridges : [] } : {}) }));
  const whole = new URL(`${pj.id}.jpg`, OUT);
  if (!stepsOnly) {
    const working = pj.parts.map((q) => ({ ...q, ...(ON[q.type] || {}) }));
    if (pj.id === 'stairs') working.forEach((q) => { if (q.type === 'spdt') q.on = true; });
    for (const [id, ch] of Object.entries(SHOW[pj.id] || {})) Object.assign(working.find((q) => q.id === id), ch);
    console.log(pj.id.padEnd(10), await shoot(whole.pathname.slice(1), working, [...fixturesOf({ joints: true, bridges: true }), ...(pj.tools ? toolsOf(pj, true) : [])], frame, { run: true, tall: pj.stand ? 12 : !!pj.tools, program: pj.shot || pj.code || [] }));
  }
  const dir = new URL(`${pj.id}/`, OUT);
  fs.mkdirSync(dir, { recursive: true });
  const steps = C.buildSteps(pj);
  for (const [i, st] of steps.entries()) {
    const file = new URL(`${i + 1}.jpg`, dir).pathname.slice(1);
    if (st.kind === 'try') { fs.copyFileSync(whole, file); continue; }
    if (st.kind === 'iron' || st.kind === 'code') { fs.copyFileSync(new URL(`${i}.jpg`, dir), file); continue; } // nothing new on the board yet
    await shoot(file, pj.parts.filter((q) => st.show.includes(q.id)), [...fixturesOf(st), ...(st.kind === 'tools' ? toolsOf(pj, false) : [])], frame, { glow: st.add || null, tall: pj.stand ? 12 : st.kind === 'tools' });
  }
  console.log(pj.id.padEnd(10), steps.length, 'steps');
}
await br.close();
