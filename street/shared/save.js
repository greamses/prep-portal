// Where you left off. One button keeps the place you stand in, what you wear, your car and the hour; the way in offers to carry on from there.
// Money, clothes, cars, tickets, the robot and the phone are kept all the time anyway, so only these are written here.
import { keep } from './hud.js';
import { SITES } from './sites.js';
const $ = id => document.getElementById(id), rest = ms => new Promise(r => setTimeout(r, ms)), round = v => Math.round(v * 1000) / 1000;
export function startSave(HOST, asks) {
  const test = () => window[HOST.now + 'Test'], say = s => { const h = $('how'); h.textContent = s; h.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => h.classList.remove('on'), 4200); };
  const clock = h => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h % 1 * 60)).padStart(2, '0');
  HOST.save = () => { const B = HOST.shops[HOST.now], T = test(); if (!B || !T || !T.me || !HOST.you) return null; const e = T.cam ? T.cam.matrixWorld.elements : null, p = T.me.position, s = { v: 1, who: HOST.you, now: HOST.now, site: HOST.site || null, x: round(p.x), y: round(p.y), z: round(p.z), level: round(T.level || 0), yaw: e ? round(Math.atan2(e[8], e[10])) : 0, h: round(HOST.hours.h), t: Date.now() };
    if (B.spot) Object.assign(s, B.spot()); s.wear = HOST.closet ? Object.values(HOST.closet.figure.wear).filter(Boolean).map(w => [w.id, w.ci]) : []; if (HOST.closet) { HOST.closet.open(); HOST.closet.keep_(); }
    s.name = HOST.now === 'home' ? 'Home' : HOST.map && HOST.map.here ? HOST.map.here() : 'Legal\u00e9 Biz'; keep('spot', s); return s; };
  // the picture at the door stays up until you stand where you stood
  HOST.resume = async show => { const s = keep('spot'); if (!s || s.v !== 1) return false; HOST.back = true; try { HOST.hours.h = s.h; dress(s.wear); const end = Date.now() + 150000; let k = .62; const wait = async ok => { while (!ok()) { if (Date.now() > end) throw new Error('took too long'); k += (.97 - k) * .012; await show(k, 'Taking you back'); await rest(200); } };
      const to = s.now, shop = HOST.shops; if (to !== 'boutique' && asks[to]) asks[to](); if (to !== 'boutique') await wait(() => shop[to] && shop[to].ready); if (to === 'cars' && shop.cars.land) await shop.cars.land(s, wait);
      const a = shop[HOST.now].give(); a.focus = null; HOST.site = s.site && SITES[s.site] ? s.site : null; if (to !== 'cars') a.at.set(s.x, 0, s.z); else a.at.copy(shop.cars.stand(s)); Object.assign(a, { yaw: s.yaw, pitch: -.06, want: 0, fy: s.yaw }); HOST.now = to; shop[to].take(a); const T = test(); if (s.level && 'level' in T) T.level = s.level; if (to === 'cars' && s.y) T.me.position.y = s.y; await rest(300); return true; }
    catch (e) { console.warn('resume', e.message); return false; } finally { HOST.back = false; } };
  const dress = L => { const C = HOST.closet; if (!C || !L) return; const w = C.figure.wear, on = Object.values(w).filter(Boolean), miss = L.filter(([id, ci]) => C.open().some(o => o.id === id && o.ci === ci) && !on.some(o => o.id === id && o.ci === ci)); if (!miss.length) return; C.suit(miss.map(([id, ci]) => ({ id, ci })), 'rail_'); for (const o of C.open()) if (o.at === 'rail_') delete o.at; C.keep_(); };
  const b = $('save'); if (b) b.addEventListener('click', () => { const s = HOST.save(); if (!s) return; b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 1500); say('Saved. Next time you carry on from here.'); dispatchEvent(new CustomEvent('saved', { detail: s })); });
  HOST.spotAt = s => s.name + ' \u00b7 ' + clock(s.h);
}
