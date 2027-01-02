// Every sound is synthesised; there are no recordings.
import { siren } from '../shared/alarm.js';
import { sound } from '../shared/hud.js';
let A, out, noiseBuf;
export function wake() { if (A) { A.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); out = A.createGain(); sound.tie('fx', out, .5); out.connect(A.destination); noiseBuf = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; hum(); }
const tone = (f, t, d, g, type = 'sine') => { const o = A.createOscillator(), v = A.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .004); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v).connect(out); o.start(t); o.stop(t + d + .05); };
const hiss = (f, q, t, d, g, type = 'bandpass') => { const s = A.createBufferSource(), b = A.createBiquadFilter(), v = A.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + d * .25); v.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(v).connect(out); s.start(t, Math.random()); s.stop(t + d + .05); };
function hum() { const s = A.createBufferSource(), b = A.createBiquadFilter(), v = A.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = 'lowpass'; b.frequency.value = 260; v.gain.value = .028; s.connect(b).connect(v).connect(out); s.start(); }
const on = f => (...a) => { if (A && A.state === 'running') f(A.currentTime, ...a); };
export const clink = on(t => { for (const f of [2150, 3420, 5230]) tone(f * (.97 + Math.random() * .06), t, .16, .035); });
export const cloth = on(t => { hiss(2400, .6, t, .26, .09); hiss(5200, .8, t + .06, .16, .04); });
export const step = on((t, out) => { hiss(out ? 900 : 320, 1, t, .07, .16); tone(out ? 130 : 95, t, .07, .1); });
export const chime = on(t => { [1568, 2093, 2637].forEach((f, i) => { tone(f, t + i * .13, 1.5, .05); tone(f * 2.76, t + i * .13, .5, .012); }); });
// a hall that claps: every clap is a short burst of its own
export const applause = on((t, k = 1, d = 3.4) => { for (let i = 0; i < 70 * k + 20; i++) { const a = Math.random() * d, g = .05 * Math.min(1, a * 3) * Math.min(1, (d - a) * .8) * (.4 + Math.random() * .6); if (g > .002) hiss(900 + Math.random() * 1500, 1.1, t + a, .045, g); } });
// the little bell on the judges' table
export const bell = on((t, k = 1) => { for (const [f, d, g] of [[2093, 2.2, .1], [4186 * 1.01, 1.2, .045], [6350, .6, .02]]) tone(f, t, d, g * k); hiss(5200, 1, t, .03, .05 * k); });
export const beep = on(t => tone(1890, t, .11, .09, 'square'));
export const paid = on(t => { tone(1318, t, .16, .08); tone(1760, t + .15, .3, .08); });
export const print = on(t => { for (let i = 0; i < 22; i++) hiss(3100, 5, t + .4 + i * .06, .04, .09); });
export const paper = on(t => { hiss(4200, .5, t, .2, .1); hiss(6500, .7, t + .1, .2, .06); });
export const alarm = on(() => siren(A, out));
