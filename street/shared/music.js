// The music of the street. Each tune is written as patterns (tools/tunes.js) and was played once into a loop (tools/music.mjs), so a phone only has to play it back.
import { sound } from './hud.js';
const LEN = { street: 19.591836734693878, boutique: 17.77777777777778, toys: 16, park: 16.55172335600907, waltz: 17.142857142857142 }, PAD = .12;
let A, out; const buses = {};
function wake() {
  if (A) { if (A.state !== 'running') A.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { A = new C({ latencyHint: 'playback' }); } catch { A = new C(); }
  out = A.createGain(); sound.tie('music', out, .56); out.connect(A.destination);
  for (const k in LEN) { const g = A.createGain(), f = A.createBiquadFilter(), pan = A.createStereoPanner ? A.createStereoPanner() : A.createGain(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 18000; g.connect(f).connect(pan).connect(out); buses[k] = { g, f, pan, v: 0, was: -1, src: null, buf: null, ask: 0 }; }
}
// fetched the first time you come near it
async function fetchTune(k, b) { b.ask = 1; try { const r = await fetch(new URL(`../assets/music/${k}.mp3`, import.meta.url)); if (!r.ok) throw 0; const d = await r.arrayBuffer(); b.buf = await new Promise((y, n) => { const p = A.decodeAudioData(d, y, n); if (p && p.catch) p.catch(n); }); } catch { b.ask = 0; b.rest = A.currentTime + 8; } }
function start(k, b) { const s = b.src = A.createBufferSource(); s.buffer = b.buf; s.loop = true; s.loopStart = PAD / 2; s.loopEnd = PAD / 2 + LEN[k]; s.connect(b.g); s.start(A.currentTime + .02, PAD / 2); }
export const music = { wake, quiet: false,
  // where you are: {street: 0..1, ...}; the round's organ also has a side it comes from
  mix(want, dt, pan = 0) {
    if (music.quiet) want = {}; // your own phone is playing
    if (!A || A.state !== 'running') return; const t = A.currentTime;
    for (const k in buses) { const b = buses[k], w = want[k] || 0; if (w > .01 && !b.ask && t > (b.rest || 0)) fetchTune(k, b); if (!b.buf) continue; if (w > .01 && !b.src) start(k, b);
      b.v += (w - b.v) * (1 - Math.exp(-dt * 1.4)); if (w === 0 && b.v < .004) { b.v = 0; if (b.src) { b.g.gain.cancelScheduledValues(t); b.g.gain.value = 0; b.src.stop(); b.src.disconnect(); b.src = null; b.was = 0; } continue; }
      if (Math.abs(b.v - b.was) > .002) { b.was = b.v; b.g.gain.setTargetAtTime(b.v, t, .06); b.f.frequency.setTargetAtTime(b.v < .55 && k !== 'waltz' ? 900 + b.v * 9000 : 18000, t, .1); } if (k === 'waltz' && b.pan.pan) b.pan.pan.setTargetAtTime(pan, t, .08); }
  },
  get muted() { return sound.get('music') === 0; }, get on() { return !!A; }, get context() { return A; }, get playing() { return Object.keys(buses).filter(k => buses[k].src); } };
for (const e of ['pointerdown', 'pointerup', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true });
addEventListener('visibilitychange', () => { if (A) document.hidden ? A.suspend() : A.resume(); });
