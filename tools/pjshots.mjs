// Renders the Circuit Bench project pictures from each project's reference build:
//   img/projects/<id>.jpg        the whole build, switched on and working
//   img/projects/<id>/<n>.jpg    the build after step n of buildSteps(), the new part lit up
// Usage (python -m http.server 8877 running at the repo root; playwright installed):
//   node tools/pjshots.mjs [projectId] [--steps-only]
import { chromium } from 'playwright';
import fs from 'fs';
import * as C from '../engineering/circuit-bench/js/circuit.js';

const OUT = new URL('../engineering/circuit-bench/img/projects/', import.meta.url);
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const stepsOnly = process.argv.includes('--steps-only');
// where a project works the other way round from ON: the door alarm sounds with the door open, the sunrise alarm in the light
const SHOW = { dooralarm: { S: { on: false } }, sunrise: { L: { dark: false } } };
const ON = { switch: { on: true }, button: { on: true }, ldr: { dark: true }, rain: { wet: 2 }, ntc: { temp: 3 }, pot: { turn: 0.1 } };

const br = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
p.setDefaultTimeout(40000);
p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300)));
await p.route(/prepbot\.js|promo-popup|join-popup|premium-guard|login-guard/, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
await p.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {}; });
await p.goto('http://localhost:8877/engineering/circuit-bench/x.html').catch(() => 0);

async function shoot(file, parts, fixtures, frame, { run = false, glow = null } = {}) {
  await p.evaluate(({ parts, fixtures }) => localStorage.setItem('circuit-bench', JSON.stringify({ parts, burnt: [], done: [], nextId: 90, fixtures, nextFx: 2 })), { parts, fixtures });
  await p.goto('http://localhost:8877/engineering/circuit-bench/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(7500);
  await p.waitForFunction(() => !!window.BABYLON?.Engine?.LastCreatedScene?.activeCamera, null, { timeout: 60000 }); // a slow load
  if (run) await p.click('#run').catch(() => {});
  await p.addStyleTag({ content: '[class*="cb-rail"],.cb-actions,.cb-message,.cb-diagram,.cb-back,.pp-about,nav,header,.cb-coder{visibility:hidden!important}' });
  // look down on the board and the battery, a little from the front; the same frame for every step
  await p.evaluate(async ({ holes, glow }) => {
    const { spot } = await import('/engineering/circuit-bench/js/bench.js');
    const xs = holes.map((h) => spot(h).x), zs = holes.map((h) => spot(h).z);
    const x0 = Math.min(-25.5, ...xs), x1 = Math.max(...xs) + 2.5, z0 = Math.min(...zs) - 3, z1 = Math.max(...zs, 8) + 2;
    const sc = BABYLON.Engine.LastCreatedScene, cam = sc.activeCamera;
    cam.targetScreenOffset = new BABYLON.Vector2(0, 0);
    cam.target = new BABYLON.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2 + 0.5);
    cam.alpha = -Math.PI / 2; cam.beta = 0.55;
    cam.radius = Math.max((x1 - x0) * 1.22, (z1 - z0) * 2.05);
    // the part this step adds, outlined in bright yellow (its own colours still show: a red wire stays red)
    if (glow) for (const m of sc.meshes) if (m.metadata?.part === glow && m.isEnabled()) { m.outlineColor = new BABYLON.Color3(1, 0.85, 0); m.outlineWidth = 0.12; m.renderOutline = true; }
  }, { holes: frame, glow });
  await p.waitForTimeout(run ? 2500 : 1200);
  const b = await p.evaluate(() => { const r = document.getElementById('bench').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await p.screenshot({ path: file, type: 'jpeg', quality: run ? 82 : 74, clip: { x: b.x + (b.w - 1000) / 2, y: b.y + (b.h - 600) / 2, width: 1000, height: 600 } });
  return run ? (await p.textContent('#message')).slice(0, 80) : '';
}

for (const pj of C.PROJECTS) {
  if (only.length && !only.includes(pj.id)) continue;
  const frame = pj.parts.flatMap((q) => [q.a, q.b]).filter((h) => h && !h.startsWith('bat'));
  const fixturesOf = ({ joints = false, bridges = false } = {}) => (pj.fixtures || [{ id: '', kind: 'board' }, { id: '', kind: 'battery' }])
    .map((f) => ({ dx: 0, dz: 0, ...f, ...(f.kind === 'perf' ? { joints: joints ? f.joints : [], bridges: bridges ? f.bridges : [] } : {}) }));
  const whole = new URL(`${pj.id}.jpg`, OUT);
  if (!stepsOnly) {
    const working = pj.parts.map((q) => ({ ...q, ...(ON[q.type] || {}) }));
    if (pj.id === 'stairs') working.forEach((q) => { if (q.type === 'spdt') q.on = true; });
    for (const [id, ch] of Object.entries(SHOW[pj.id] || {})) Object.assign(working.find((q) => q.id === id), ch);
    console.log(pj.id.padEnd(10), await shoot(whole.pathname.slice(1), working, fixturesOf({ joints: true, bridges: true }), frame, { run: true }));
  }
  const dir = new URL(`${pj.id}/`, OUT);
  fs.mkdirSync(dir, { recursive: true });
  const steps = C.buildSteps(pj);
  for (const [i, st] of steps.entries()) {
    const file = new URL(`${i + 1}.jpg`, dir).pathname.slice(1);
    if (st.kind === 'try') { fs.copyFileSync(whole, file); continue; }
    if (st.kind === 'iron') { fs.copyFileSync(new URL(`${i}.jpg`, dir), file); continue; } // nothing new on the board yet
    await shoot(file, pj.parts.filter((q) => st.show.includes(q.id)), fixturesOf(st), frame, { glow: st.add || null });
  }
  console.log(pj.id.padEnd(10), steps.length, 'steps');
}
await br.close();
