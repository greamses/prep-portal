#!/usr/bin/env node
/* ============================================================================
   A MUSIC BED, MADE HERE: an upbeat loop for the promo films, written sample
   by sample, so there is nothing to download and nobody else's licence.
   ----------------------------------------------------------------------------
     node scripts/render-film/music.mjs --seconds 180 --out out/music.wav [--bpm 112]

   I–V–vi–IV in C (C, G, Am, F), four bars a turn. Kick, clap, hats, a plucked
   bass, soft chords and a sixteenth-note arpeggio. Four bars of chords and
   arpeggio to start, the drums after, and a fade at the end.
   ========================================================================== */
import fs from "node:fs";

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const SECS = Number(arg("seconds", 180)), OUT = arg("out", "music.wav"), BPM = Number(arg("bpm", 112));
const SR = 44100, N = Math.ceil(SECS * SR), L = new Float32Array(N), R = new Float32Array(N);
const beat = 60 / BPM, bar = beat * 4;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;

/* the chords, as MIDI notes: root for the bass, three for the pad, tones for the arpeggio */
const CH = [
  { root: 36, pad: [60, 64, 67], arp: [60, 64, 67, 72] },      // C
  { root: 43, pad: [59, 62, 67], arp: [59, 62, 67, 71] },      // G
  { root: 45, pad: [57, 60, 64], arp: [57, 60, 64, 69] },      // Am
  { root: 41, pad: [57, 60, 65], arp: [57, 60, 65, 69] },      // F
];

function add(t0, dur, pan, fn) {
  const a = Math.floor(t0 * SR), b = Math.min(N, Math.floor((t0 + dur) * SR));
  const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  for (let i = Math.max(0, a); i < b; i++) { const v = fn((i - a) / SR); L[i] += v * gl; R[i] += v * gr; }
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));

function kick(t0) { let ph = 0; add(t0, 0.35, 0, (t) => { const f = 45 + 95 * Math.exp(-t * 28); ph += (2 * Math.PI * f) / SR; return Math.sin(ph) * env(t, 0.002, 0.11) * 0.9; }); }
function clap(t0) { let y = 0; add(t0, 0.25, 0, (t) => { const n = rnd(); y = 0.6 * y + 0.4 * n; const burst = t < 0.03 ? (Math.floor(t * 300) % 3 === 0 ? 1 : 0.4) : 1; return (n - y) * env(t, 0.001, 0.07) * 0.35 * burst; }); }
function hat(t0, open = false, pan = 0.3) { let y = 0; add(t0, open ? 0.2 : 0.06, pan, (t) => { const n = rnd(); const h = n - y; y = n; return h * env(t, 0.001, open ? 0.06 : 0.018) * 0.16; }); }
function bass(t0, m, dur) { let ph = 0, y = 0; const f = hz(m); add(t0, dur, 0, (t) => { ph = (ph + f / SR) % 1; const saw = 2 * ph - 1; const cut = 0.08 + 0.25 * Math.exp(-t * 14); y += cut * (saw - y); return y * env(t, 0.004, 0.22) * 0.42; }); }
function pad(t0, notes, dur, vol = 0.07) {
  for (const [i, m] of notes.entries()) for (const det of [-0.12, 0.12]) {
    const f = hz(m + det); let ph = Math.random();
    add(t0, dur + 0.4, i === 1 ? 0 : (i ? 0.45 : -0.45) * Math.sign(det), (t) => { ph += f / SR; const s = Math.sin(2 * Math.PI * ph) + 0.25 * Math.sin(4 * Math.PI * ph); const e = Math.min(1, t / 0.35) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.4) : 1); return s * e * vol; });
  }
}
function pluck(t0, m, pan, vol = 0.12) { const f = hz(m); let ph = 0; add(t0, 0.5, pan, (t) => { ph += f / SR; const tri = 1 - 4 * Math.abs((ph % 1) - 0.5); return tri * env(t, 0.003, 0.14) * vol; }); }

const bars = Math.ceil(SECS / bar);
for (let b = 0; b < bars; b++) {
  const t = b * bar, c = CH[b % 4], intro = b < 4, last = b >= bars - 2;
  pad(t, c.pad, bar, intro ? 0.08 : 0.06);
  for (let s = 0; s < 16; s++) { // the arpeggio, up and down, a little louder on the beat
    const seq = [0, 1, 2, 3, 2, 1, 2, 3][s % 8] + (s >= 8 ? 0 : 0);
    pluck(t + (s * beat) / 4, c.arp[seq] + (b % 8 >= 4 && s % 4 === 3 ? 12 : 0), s % 2 ? 0.35 : -0.35, s % 4 === 0 ? 0.13 : 0.09);
  }
  if (intro || last) continue;
  for (let q = 0; q < 4; q++) {
    kick(t + q * beat);
    if (q % 2) clap(t + q * beat);
    hat(t + q * beat + beat / 2, q === 3, 0.3);
    hat(t + q * beat, false, -0.3);
    bass(t + q * beat, c.root + (q === 3 && b % 2 ? 7 : 0), beat * 0.45);
    bass(t + q * beat + beat / 2, c.root + 12, beat * 0.4);
  }
  if (b % 4 === 3) for (let k = 0; k < 4; k++) clap(t + 3 * beat + (k * beat) / 4); // a fill into the next turn
}

/* fade in and out, a gentle limiter, 16-bit stereo */
const fadeIn = 1.5 * SR, fadeOut = 4 * SR;
let peak = 0;
for (let i = 0; i < N; i++) { const g = Math.min(1, i / fadeIn, (N - i) / fadeOut); L[i] *= g; R[i] *= g; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const norm = peak > 0 ? 0.89 / peak : 1;
const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVE", 8); buf.write("fmt ", 12); buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
const sat = (v) => Math.tanh(v * 1.2) / Math.tanh(1.2);
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(sat(L[i] * norm) * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(sat(R[i] * norm) * 32767), 46 + i * 4); }
fs.writeFileSync(OUT, buf);
console.log(`music: ${SECS} s at ${BPM} bpm → ${OUT}`);
