// Every sound is worked out here; there are no recordings.
import { siren } from '../shared/alarm.js';
import { sound } from '../shared/hud.js';
let A, out, noiseBuf;
export function wake() { if (A) { A.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); out = A.createDynamicsCompressor(); const v = A.createGain(); sound.tie('fx', v, .55); out.connect(v).connect(A.destination); noiseBuf = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
const tone = (f, t, d, g, type = 'sine', to) => { const o = A.createOscillator(), v = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .004); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v).connect(out); o.start(t); o.stop(t + d + .05); };
const hiss = (f, q, t, d, g, type = 'bandpass') => { const s = A.createBufferSource(), b = A.createBiquadFilter(), v = A.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + Math.min(.02, d * .25)); v.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(v).connect(out); s.start(t, Math.random()); s.stop(t + d + .05); };
const on = f => (...a) => { if (A && A.state === 'running') f(A.currentTime, ...a); };
export const step = on((t, o) => { hiss(o ? 900 : 320, 1, t, .07, .14); tone(o ? 130 : 95, t, .07, .09); });
export const chime = on(t => { [1568, 2093, 2637].forEach((f, i) => { tone(f, t + i * .13, 1.5, .05); tone(f * 2.76, t + i * .13, .5, .012); }); });
export const beep = on(t => tone(1890, t, .1, .06, 'square'));
export const note = on((t, f, g = 1) => { tone(f, t, 1.1, .2 * g); tone(f * 3.93, t, .28, .06 * g); tone(f * 9.2, t, .07, .03 * g); hiss(3800, .8, t, .02, .08 * g); });
export const drum = on((t, g = 1) => { tone(168, t, .42, .5 * g, 'sine', 92); tone(262, t, .2, .16 * g, 'triangle', 150); hiss(900, .6, t, .05, .22 * g); });
export const whistle = on(t => { for (const s of [0, .28]) for (const f of [784, 988, 1175]) tone(f, t + s, s ? .6 : .2, .05, 'triangle'); hiss(3000, .7, t, .5, .03); });
export const chuff = on((t, g) => hiss(520, .8, t, .13, .11 * g));
export const click = on((t, g = 1) => { hiss(5200, 3, t, .015, .1 * g); tone(1400, t, .02, .03 * g, 'square'); });
export const paper = on(t => { hiss(4200, .5, t, .16, .08); hiss(6500, .7, t + .07, .14, .05); });
export const paid = on(t => { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, t + i * .09, .35, .07)); });
export const HIT = {
  soft: on((t, g) => { tone(150, t, .12, .2 * g, 'sine', 90); hiss(400, .7, t, .07, .1 * g); }), thud: on((t, g) => { tone(120, t, .16, .4 * g, 'sine', 62); hiss(700, .6, t, .05, .16 * g); }),
  wood: on((t, g) => { const k = .92 + Math.random() * .16; tone(780 * k, t, .06, .2 * g); tone(1730 * k, t, .035, .1 * g); hiss(2600, 1, t, .02, .13 * g); }), tin: on((t, g) => { for (const f of [910, 1530, 2480, 3900]) tone(f * (.97 + .06 * Math.random()), t, .16, .05 * g); hiss(3400, 1, t, .04, .13 * g); }),
  squeak: on((t, g) => { tone(1150, t, .11, .11 * g, 'triangle', 1750); tone(1500, t + .12, .14, .08 * g, 'triangle', 900); }), drum: on((t, g) => { tone(210, t, .22, .3 * g, 'sine', 140); hiss(1100, .7, t, .04, .1 * g); }) };
export const alarm = on(() => siren(A, out));
// the card is refused
export const refused = on(t => { tone(233, t, .16, .08, 'square'); tone(196, t + .2, .3, .08, 'square'); });
