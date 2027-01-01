// Which city you are in. Every city has the same avenue, shops, clubs and cabs as Ire City, under its own name and in its own colours.
import * as THREE from 'three';
export const CITY = { key: '', name: 'Ire City' }; const HEAR = [], IRE = /Ire City|IRE CITY|\bIre (?=Expressway|Hills)/;
// what people pay with there: how many naira one of theirs is worth
export const CASH = { '': { code: 'NGN', sign: '\u20a6', rate: 1, name: 'naira' }, nairobi: { code: 'KES', sign: 'KSh\u00a0', rate: 12, name: 'shillings' }, london: { code: 'GBP', sign: '\u00a3', rate: 2000, name: 'pounds' } };
export const cash = () => CASH[CITY.key] || CASH[''], units = (u, c) => c.sign + (c.rate > 100 && Math.abs(u) < 1000 ? u.toFixed(2).replace('.00', '') : Math.round(u).toLocaleString('en')), priced = (n, c = cash()) => units(n / c.rate, c);
// naira that stay naira wherever you are (the small mark after the sign keeps them from being changed below)
export const ngn = n => '\u20a6\u2060' + Math.round(n).toLocaleString('en');
const TAG = /\u20a6 ?(\d[\d,]*(?:\.\d+)?)( million| thousand)?/g, tags = s => cash().rate === 1 ? s : s.replace(TAG, (_, n, m) => priced(+n.replace(/,/g, '') * (m === ' million' ? 1e6 : m ? 1e3 : 1)));
export const local = s => !CITY.key || typeof s !== 'string' ? s : names(tags(s)); const names = s => !IRE.test(s) ? s : s.replace(/Ire City/g, CITY.name).replace(/IRE CITY/g, CITY.name.toUpperCase()).replace(/\bIre (?=Expressway|Hills)/g, CITY.name + ' ');
export const onCity = f => { HEAR.push(f); };
// whatever is written on a sign is written in the name of the city; signs that carry it are painted again when you arrive
let named = false; { const C = CanvasRenderingContext2D.prototype, ft = C.fillText; C.fillText = function (s, ...a) { if (typeof s === 'string' && (IRE.test(s) || /\u20a6\d/.test(s))) { named = true; s = local(s); } return ft.call(this, s, ...a); }; }
export const painted = f => { named = false; f(); const was = named; named = false; return was; };
export function arrive(key, name) { if (key === CITY.key) return; CITY.key = key; CITY.name = name; for (const f of HEAR) try { f(key); } catch (e) { console.warn('city', e.message); } }
/* ---------- the colours of a place: its grass, its leaves, the light on its towers ---------- */
export const LOOKS = { '': { land: '#ffffff', leaf: '#ffffff', wall: [1, 1, 1], tall: 1 },
  lagos: { land: '#f2f4c8', leaf: '#e6ffcf', wall: [1.06, 1.02, .94], tall: 1.15 }, abuja: { land: '#cfe8b8', leaf: '#cdeebb', wall: [1.14, 1.14, 1.1], tall: .7 },
  kano: { land: '#ffcf8f', leaf: '#eef0a8', wall: [1.2, .9, .62], tall: .42 }, nairobi: { land: '#ffe29a', leaf: '#f0e8a0', wall: [1.05, .95, .86], tall: .85 }, london: { land: '#a8c2a4', leaf: '#b6d0a2', wall: [.98, .76, .64], tall: .55 } };
// fn: [what, how] for everything out there whose colour follows the city
export function paintWorld(root, key) { const L = LOOKS[key] || LOOKS['']; root.traverse(o => { if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.color) return; const m = o.material, n = o.name; if (n === 'land' || n === 'fields') m.color.set(L.land); else if (o.userData.leaf) m.color.copy(o.userData.leaf).multiply(new THREE.Color(L.leaf)); }); }
