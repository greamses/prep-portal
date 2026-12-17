/* The workshop's few noises, made on the spot: pencil, blade, scissors, a click, a motor. */
let ctx = null, hiss = null, motor = null;
function ready() {
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return null;
  ctx ||= new A();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  if (!hiss) {
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ctx;
}
const KINDS = { pencil: [2600, 0.9, 0.028], knife: [4200, 2.2, 0.05], snip: [3200, 3, 0.11], card: [700, 0.8, 0.07], tape: [2100, 1.2, 0.1] };
/** A rub or a cut that lasts `secs`. */
export function rub(kind, secs) {
  if (!ready()) return;
  const [freq, q, loud] = KINDS[kind], t = ctx.currentTime, src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = hiss; src.loop = true;
  band.type = "bandpass"; band.frequency.value = freq; band.Q.value = q;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(loud, t + 0.02);
  g.gain.setValueAtTime(loud, t + Math.max(0.03, secs - 0.05));
  g.gain.linearRampToValueAtTime(0, t + Math.max(0.06, secs));
  src.connect(band).connect(g).connect(ctx.destination);
  src.start(t, Math.random() * 0.5);
  src.stop(t + secs + 0.05);
}
export function click(freq = 1300) {
  if (!ready()) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = "square"; o.frequency.value = freq;
  g.gain.setValueAtTime(0.03, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + 0.06);
}
/** The motor's hum: how fast it turns (0 is off) and how hard it works, each 0 to 1. */
export function hum(speed, load = 0) {
  if (!speed) { if (motor) { motor.g.gain.setTargetAtTime(0, ctx.currentTime, 0.06); const m = motor; motor = null; setTimeout(() => m.o.stop(), 400); } return; }
  if (!ready()) return;
  if (!motor) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = "sawtooth"; f.type = "lowpass"; f.frequency.value = 900; g.gain.value = 0;
    o.connect(f).connect(g).connect(ctx.destination);
    o.start();
    motor = { o, g };
  }
  motor.o.frequency.setTargetAtTime(60 + speed * 170 * (1 - load * 0.35), ctx.currentTime, 0.08);
  motor.g.gain.setTargetAtTime(0.014 + load * 0.012, ctx.currentTime, 0.05);
}
