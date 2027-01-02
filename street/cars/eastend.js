// The eastern end of the town: the harbour with its yachts, the plot where your house is built, and the hall of the spelling competition.
// Everything the rest of the street needs to know about them is asked here, so that cars/main.js has one neighbour instead of four.
import { COAST, PLOT, BEE } from './route.js';
import { buildHarbour, PORTWALLS, PORTPOLES, DESK } from './harbour.js';
import { makeYachts, Sail } from './yacht.js';
import { makeEstate, SITE } from './homes.js'; import { makeBee, BEEWALLS } from './bee.js'; import { notify } from '../shared/web.js';
export const EASTWALLS = [...PORTWALLS, ...BEEWALLS], EASTPOLES = [...PORTPOLES];
// X: what the town lends
export function makeEast(X) { const A = { G: null, boats: null, jobs: {} }, { wait, hire, once } = X, d_ = (P, q) => Math.hypot(P.x - q.x, P.z - q.z), MID = { x: 1120, z: 80 };
  const later = (k, f) => { if (A.jobs[k]) return; A.jobs[k] = 1; f().catch(e => { console.error(k, e); }); };
  A.build = () => { const H = A.port = buildHarbour(); A.G = H.G; A.boats = makeYachts(X); A.G.add(A.boats.G); A.home = makeEstate({ ...X, notify: (t, l) => notify('homes', t, l) }); A.G.add(A.home.G); A.bee = makeBee({ ...X, notify: (t, l) => notify('bee', t, l) }); A.G.add(A.bee.G); return A.G; };
  const rel = p => ({ x: p.x, y: p.y, z: p.z });
  A.floor = p => A.home ? A.home.floor(p) ?? A.bee.floor(p) : null; A.keep = p => { if (A.home) { A.home.keep(p); A.bee.keep(p); } }; A.clear = (q, P) => !A.home || A.home.clear(q, P) && A.bee.clear(q); A.hit = (ray, back) => A.home && (A.home.hit(ray, back) || A.bee.hit(ray, back)); A.press = f => { if (f.k === 'homesign') X.HOST.openCo('homes'); else A.bee.press(f); }; void rel;
  A.hour = () => { if (A.home) A.home.hour(); };
  A.sail = s => new Sail({ ...X.deck(), boats: A.boats }, s);
  A.tick = (dt, P, fly) => { if (!A.G) return; const d = d_(P, MID), q = fly && fly.boat ? fly.ship.q : null; A.port.tick(dt, P, q && { ...q, v: fly.v }); A.G.visible = d < 1150 || !!q || P.x > 600; if (d < 480) later('boats', () => A.boats.build(wait)); A.boats.tick(dt, q ? 0 : d); A.home.tick(dt, P, d_(P, { x: SITE.x + 5, z: SITE.z })); A.bee.tick(dt, P, d_(P, BEE)); if (d < 90) later('crew', () => hire('yachtdesk', 'man', null, null, DESK.x, DESK.z + 1.5, 0, { bot: '#1d4f63' }).then(w => { w.z = DESK.z + 1.45; })); if (!fly && P.x > COAST.q - 9 && P.z > 60 && P.z < 125) once('yacht', 'Walk over a gangway to look round a yacht.'); };
  A.steps = P => A.boats && A.boats.steps(P);
  void PLOT; setInterval(() => A.hour(), 2500); return A; }
