// What belongs to you all along the street: the play money on your card, how loud things are, and the picture that is drawn while a place gets ready.
import * as THREE from 'three';
const $ = s => document.getElementById(s), keep = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('tamarind-' + k)); localStorage.setItem('tamarind-' + k, JSON.stringify(v)); } catch {} return null; }, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const naira = n => '\u20a6' + Math.round(n).toLocaleString('en');

/* ---------- the card: play money, one card for the whole street ---------- */
const START = 250000; let sum = keep('card'); if (!Number.isFinite(sum) || sum < 0) sum = START; let shown = sum, timer = 0;
const paint = () => { const e = $('sum'); if (!e) return; e.textContent = naira(shown); $('purse').style.setProperty('--w', e.scrollWidth + 'px'); };
const count = () => { cancelAnimationFrame(timer); const d = sum - shown; shown = Math.abs(d) < 40 ? sum : shown + d * .16; paint(); if (shown !== sum) timer = requestAnimationFrame(count); };
// the banknote in the corner: a touch slides it out to show all you have, another slides it back. It also comes out by itself when you pay or win
let byHand = false; const note = on => { const e = $('purse'); paint(); e.classList.toggle('on', on); e.setAttribute('aria-expanded', on); };
let hide = 0; { const e = $('purse'); if (e) e.addEventListener('click', () => { byHand = !e.classList.contains('on'); clearTimeout(hide); note(byHand); }); }
 const peek = (s = 4000) => { const e = $('purse'); if (!e) return; note(true); clearTimeout(hide); hide = setTimeout(() => note(byHand), s); };
const pop = (n) => { const e = $('change'); if (!e) return; peek(); e.textContent = (n > 0 ? '+' : '\u2212') + naira(Math.abs(n)); e.className = n > 0 ? 'up' : 'down'; void e.offsetWidth; e.classList.add('go'); };
export const card = { get sum() { return sum; }, can: n => sum >= n, start: START,
  pay(n) { if (sum < n) { peek(); const e = $('purse'); if (e) { e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); } return false; } sum -= n; keep('card', sum); pop(-n); count(); return true; },
  win(n) { if (!(n > 0)) return; sum += n; keep('card', sum); pop(n); count(); } };
// what things in the park cost, and what winning brings. The hoop, the cans and the kite are free, so there is always a way to earn
export const PRICE = { round: 1000, wheel: 1500, dodge: 2000, coast: 3000, hockey: 1000, claw: 1000, race: 2000 }, PRIZE = { hockey: 15000, hoop: 1000, star: 200, race: [30000, 20000, 10000, 5000] };
export const short = n => 'That costs ' + naira(n) + '. Win some first: the basketball hoop and Sky Kite are free.';

/* ---------- how loud: music and effects apart ---------- */
const vol = Object.assign({ music: .7, fx: .7 }, keep('sound') || {}), nodes = { music: [], fx: [] }, level = k => (clamp(vol[k]) / .7) ** 1.6;
export const sound = { get: k => vol[k],
  // a gain that follows one of the two sliders
  tie(k, node, base) { nodes[k].push([node, base]); node.gain.value = base * level(k); return node; },
  set(k, v) { vol[k] = clamp(v); for (const [n, b] of nodes[k]) n.gain.setTargetAtTime(b * level(k), n.context.currentTime, .04); keep('sound', vol); } };
const outs = new WeakMap(); export const fxOut = C => { let g = outs.get(C); if (!g) { g = C.createGain(); g.connect(C.destination); sound.tie('fx', g, 1); outs.set(C, g); } return g; };
{ const b = $('tune'), p = $('sets'); if (b && p) { const show = on => { p.hidden = !on; b.setAttribute('aria-pressed', on); }; b.addEventListener('click', () => show(p.hidden)); $('shop').addEventListener('pointerdown', () => { show(false); ring(false); }, true); addEventListener('keydown', e => { if (e.key === 'Escape') { show(false); ring(false); } }); const M = $('menu'), five = ['tune', 'self', 'full', 'vr', 'mode'].map($); const ring = on => { if (on) { const L = five.filter(b => !b.hidden); L.forEach((b, i) => { const a = Math.PI / 2 * i / (L.length - 1), r = 146; b.style.setProperty('--x', -Math.cos(a) * r + 'px'); b.style.setProperty('--y', Math.sin(a) * r + 'px'); b.style.setProperty('--w', i * .035 + 's'); }); show(false); } document.body.classList.toggle('menu', on); M.setAttribute('aria-expanded', on); M.setAttribute('aria-label', on ? 'Close the menu' : 'Menu'); }; M.addEventListener('click', () => ring(!document.body.classList.contains('menu'))); for (const b of [...five, $('pack')]) b.addEventListener('click', () => ring(false)); for (const k of ['music', 'fx']) { const r = $('v-' + k); r.value = vol[k] * 100; const mark = () => { r.style.setProperty('--v', r.value + '%'); r.parentElement.classList.toggle('off', +r.value === 0); }; mark(); r.addEventListener('input', () => { sound.set(k, r.value / 100); mark(); }); } } paint(); }

/* ---------- the drawing: shown while a place is not ready yet ---------- */
let why = null; const PLACE = { 'the park': ['girl', 'The park', 'Tamarind'], 'the toy shop': ['boy', 'Kite & Drum', 'Toys'], 'the race track': ['man', 'The race', 'Tamarind'] }; export const wait = name => { if (name === why) return; why = name; const d = $('draw'); if (!d) return; if (name) { const [at, big, neon] = PLACE[name] || ['man', 'Tamarind', 'Close']; if (window.scene) window.scene(at, d.dataset.you || 'woman', big, neon); $('step').textContent = 'Opening ' + name; d.classList.add('again'); } else d.classList.remove('again'); }; export const waiting = () => why;

/* ---------- the shop door: it stays shut, and rings, while something is not paid for ---------- */
export class Gate {
  constructor(scene, line, y, z, w, cx = 0, here = () => true) { this.cx = cx; this.here = here; this.line = line; this.in = this.shut = false; this.on = 0; this.t = 0; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, '#ffb0a0'); g.addColorStop(.25, '#ff2a1ac0'); g.addColorStop(1, '#ff000000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); this.dim = new THREE.MeshStandardMaterial({ color: '#7a1410', roughness: .3 }); const glow = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); this.lamps = [-1, 1].map(s => { const o = new THREE.Mesh(new THREE.SphereGeometry(.055, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI), this.dim); o.position.set(cx + s * w, y, z); scene.add(o); const q = new THREE.Sprite(glow); q.scale.setScalar(.62); q.position.set(cx + s * w, y - .04, z); q.visible = false; scene.add(q); return q; }); }
  // P: you. unpaid: is something with you that is not paid for. reach: how far ahead of you your trolley is
  run(dt, P, unpaid, reach, ring, tell) { if (P.z < this.line + .1) this.in = this.here(P); else if (P.z > this.line + 1) this.in = false; this.shut = this.in && !!unpaid; const near = this.shut && P.z > this.line - .6 - reach && Math.abs(P.x - this.cx) < 1.6; if (near && !this.near) { this.on = 4; this.t = 9; tell(); } this.near = near || this.near && this.shut && P.z > this.line - 1.3 - reach; if (!this.shut) this.on = 0; if (this.on > 0) { this.on -= dt; if ((this.t += dt) > .36) { this.t = 0; this.k = !this.k; ring(this.k); } } const d = $('alarm'); if (d && this.lit !== this.on > 0) { this.lit = this.on > 0; d.classList.toggle('on', this.lit); } this.lamps.forEach((l, i) => { l.visible = this.on > 0 && (this.k ? 1 : 0) === i; }); }
  hold(p) { if (this.shut && p.z > this.line && p.z < this.line + 1.3) p.z = this.line; }
}
