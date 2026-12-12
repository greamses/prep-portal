// renders each project's reference build, working, to engineering/circuit-bench/img/projects/<id>.jpg
import { chromium } from 'playwright';
import * as C from 'file:///C:/Users/PC/Desktop/prep-portal/engineering/circuit-bench/js/circuit.js';
const only = process.argv[2];
const ON = { switch: { on: true }, button: { on: true }, ldr: { dark: true }, rain: { wet: 2 }, ntc: { temp: 3 }, pot: { turn: 0.1 } };
const br = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
p.setDefaultTimeout(40000);
p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300)));
await p.route(/prepbot\.js|promo-popup|join-popup|premium-guard|login-guard/, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
await p.addInitScript(() => { window.speechSynthesis && (window.speechSynthesis.speak = () => {}); });
await p.goto('http://localhost:8877/engineering/circuit-bench/x.html').catch(() => 0);
for (const pj of C.PROJECTS) {
  if (only && pj.id !== only) continue;
  const parts = pj.parts.map((q) => ({ ...q, ...(ON[q.type] || {}) }));
  if (pj.id === 'stairs') parts.forEach((q) => { if (q.type === 'spdt') q.on = true; });
  const fixtures = (pj.fixtures || [{ id: '', kind: 'board' }, { id: '', kind: 'battery' }]).map((f) => ({ dx: 0, dz: 0, ...f }));
  await p.evaluate(({ parts, fixtures }) => localStorage.setItem('circuit-bench', JSON.stringify({ parts, burnt: [], done: [], nextId: 90, fixtures, nextFx: 2 })), { parts, fixtures });
  await p.goto('http://localhost:8877/engineering/circuit-bench/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(9000);
  await p.click('#run').catch(() => {});
  await p.addStyleTag({ content: '.cb-rail,.cb-actions,.cb-message,.cb-diagram,.cb-back,.pp-about,nav,header,.cb-railtab,.cb-tab,[class*="cb-rail"]{visibility:hidden!important}' });
  // look down on the board and the battery, a little from the front
  await p.evaluate(async (holes) => {
    const { spot } = await import('/engineering/circuit-bench/js/bench.js');
    const xs = holes.map((h) => spot(h).x), zs = holes.map((h) => spot(h).z);
    const x0 = Math.min(-25.5, ...xs), x1 = Math.max(...xs) + 2.5, z0 = Math.min(...zs) - 3, z1 = Math.max(...zs, 8) + 2;
    const sc = BABYLON.Engine.LastCreatedScene, cam = sc.activeCamera;
    cam.targetScreenOffset = new BABYLON.Vector2(0, 0);
    cam.target = new BABYLON.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2 + 0.5);
    cam.alpha = -Math.PI / 2; cam.beta = 0.55;
    cam.radius = Math.max((x1 - x0) * 1.22, (z1 - z0) * 2.05);
  }, parts.flatMap((q) => [q.a, q.b]).filter((h) => h && !h.startsWith('bat')));
  await p.waitForTimeout(2500);
  console.log(pj.id.padEnd(10), (await p.textContent('#message')).slice(0, 90));
  const b = await p.evaluate(() => { const r = document.getElementById('bench').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const w = 1000, h = 600;
  await p.screenshot({ path: `C:/Users/PC/Desktop/prep-portal/engineering/circuit-bench/img/projects/${pj.id}.jpg`, type: 'jpeg', quality: 82, clip: { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, width: w, height: h } });
}
await br.close();
