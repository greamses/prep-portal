// Which city you are in. Every city has the same avenue, shops, clubs and cabs as Ire City, under its own name and in its own colours.
import * as THREE from 'three';
export const CITY = { key: '', name: 'Ire City' }; const HEAR = [], IRE = /Ire City|IRE CITY|\bIre (?=Expressway|Hills)/;
export const local = s => !CITY.key || typeof s !== 'string' || !IRE.test(s) ? s : s.replace(/Ire City/g, CITY.name).replace(/IRE CITY/g, CITY.name.toUpperCase()).replace(/\bIre (?=Expressway|Hills)/g, CITY.name + ' ');
export const onCity = f => { HEAR.push(f); };
// whatever is written on a sign is written in the name of the city; signs that carry it are painted again when you arrive
let named = false; { const C = CanvasRenderingContext2D.prototype, ft = C.fillText; C.fillText = function (s, ...a) { if (typeof s === 'string' && IRE.test(s)) { named = true; s = local(s); } return ft.call(this, s, ...a); }; }
export const painted = f => { named = false; f(); const was = named; named = false; return was; };
export function arrive(key, name) { if (key === CITY.key) return; CITY.key = key; CITY.name = name; for (const f of HEAR) try { f(key); } catch (e) { console.warn('city', e.message); } }
/* ---------- the colours of a place: its grass, its leaves, the light on its towers ---------- */
export const LOOKS = { '': { land: '#ffffff', leaf: '#ffffff', wall: [1, 1, 1], tall: 1 },
  lagos: { land: '#f2f4c8', leaf: '#e6ffcf', wall: [1.06, 1.02, .94], tall: 1.15 }, abuja: { land: '#cfe8b8', leaf: '#cdeebb', wall: [1.14, 1.14, 1.1], tall: .7 },
  kano: { land: '#ffcf8f', leaf: '#eef0a8', wall: [1.2, .9, .62], tall: .42 }, nairobi: { land: '#ffe29a', leaf: '#f0e8a0', wall: [1.05, .95, .86], tall: .85 }, london: { land: '#a8c2a4', leaf: '#b6d0a2', wall: [.98, .76, .64], tall: .55 } };
// fn: [what, how] for everything out there whose colour follows the city
export function paintWorld(root, key) { const L = LOOKS[key] || LOOKS['']; root.traverse(o => { if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.color) return; const m = o.material, n = o.name; if (n === 'land' || n === 'fields') m.color.set(L.land); else if (o.userData.leaf) m.color.copy(o.userData.leaf).multiply(new THREE.Color(L.leaf)); }); }
