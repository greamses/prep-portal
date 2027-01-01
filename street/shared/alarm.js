// The siren over a shop door: a horn that sweeps up and down, sharp and nasal, with the room answering it. It goes on for as long as it is asked for.
let on = null;
export function siren(A, out) {
  const t = A.currentTime; if (!on || on.end < t || on.A !== A) {
    const m = A.createGain(), horn = A.createBiquadFilter(), ring = A.createBiquadFilter(), low = A.createBiquadFilter(), hard = A.createWaveShaper(), lfo = A.createOscillator(), deep = A.createGain(), L = [];
    hard.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.6)); low.type = 'highpass'; low.frequency.value = 650; horn.type = 'peaking'; horn.frequency.value = 2700; horn.Q.value = 1.6; horn.gain.value = 11; ring.type = 'lowpass'; ring.frequency.value = 6200;
    lfo.type = 'triangle'; lfo.frequency.value = 2.9; deep.gain.value = 620; lfo.connect(deep); L.push(lfo); // up and down almost three times a second
    for (const [type, k, g] of [['sawtooth', 1, .5], ['square', 1.006, .34], ['sawtooth', 1.5, .16]]) { const o = A.createOscillator(), v = A.createGain(), d = A.createGain(); o.type = type; o.frequency.value = 1330 * k; d.gain.value = k; deep.connect(d).connect(o.frequency); v.gain.value = g; o.connect(v).connect(hard); L.push(o); }
    m.gain.value = 0; hard.connect(low).connect(horn).connect(ring).connect(m); m.connect(out);
    for (const [s, g] of [[.031, .3], [.067, .22], [.113, .14], [.19, .08]]) { const d = A.createDelay(.3), v = A.createGain(); d.delayTime.value = s; v.gain.value = g; m.connect(d).connect(v).connect(out); }
    for (const o of L) o.start(t); on = { A, m, L, end: 0 }; L[0].onended = () => m.disconnect();
  }
  const g = on.m.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.2, t, .012); g.setTargetAtTime(0, t + .42, .05); on.end = t + .75; for (const o of on.L) o.stop(on.end);
}
