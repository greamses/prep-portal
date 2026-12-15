// Original minor-key score and procedural effects. Keep one context across restarts.
let ctx, bus, noise, beat = 0, next = 0, heartbeat = 0, stride = 0, danger = 0;
let muted = false;
try { muted = localStorage.getItem("maze-muted") === "yes"; } catch {}

function tone(hz, end, duration, level, wave = "sine", delay = 0) {
  if (!ctx || muted || ctx.state !== "running") return;
  const at = ctx.currentTime + delay;
  const env = ctx.createGain();
  let source;
  if (wave === "noise") {
    source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.frequency.setValueAtTime(hz, at);
    filter.frequency.exponentialRampToValueAtTime(end, at + duration);
    source.connect(filter).connect(env);
  } else {
    source = ctx.createOscillator();
    source.type = wave;
    source.frequency.setValueAtTime(hz, at);
    source.frequency.exponentialRampToValueAtTime(end, at + duration);
    source.connect(env);
  }
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(level, at + Math.min(0.14, duration * 0.08));
  env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  env.connect(bus);
  source.start(at);
  source.stop(at + duration);
}

function score() {
  if (!ctx || muted || ctx.state !== "running") return;
  const now = ctx.currentTime;
  if (now >= next) {
    const bass = [73.42, 69.3, 58.27, 55][Math.floor(beat / 4) % 4];
    const note = [293.66, 0, 349.23, 329.63, 277.18, 0, 220, 0,
      233.08, 293.66, 0, 349.23, 329.63, 0, 277.18, 220][beat % 16];
    if (beat % 4 === 0) {
      tone(bass, bass * 0.985, 4.3, 0.15, "triangle");
      tone(bass * 1.5, bass * 1.49, 4, 0.07);
      tone(600, 115, 4, 0.09, "noise");
    }
    if (note) {
      tone(note, note * 0.997, 2.7, 0.038);
      tone(note * 2.01, note * 2, 1.9, 0.012, "sine", 0.15);
    }
    beat++;
    next = now + 0.84 - danger * 0.22;
  }
  if (danger > 0 && now >= heartbeat) {
    tone(95, 38, 0.19, danger * 0.31);
    tone(76, 36, 0.21, danger * 0.23, "sine", 0.17);
    heartbeat = now + 1.03 - danger * 0.56;
  }
}

export function setupAudio() {
  const button = document.querySelector("#maze-audio");
  const label = () => {
    button.setAttribute("aria-pressed", String(!muted));
    button.title = button.ariaLabel = muted ? "Enable sound" : "Mute sound";
  };
  function unlock() {
    if (muted || !window.AudioContext || document.hidden) return;
    if (!ctx) {
      ctx = new AudioContext();
      bus = ctx.createGain();
      bus.gain.value = 0.45;
      bus.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      setInterval(score, 60);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }
  label();
  button.addEventListener("click", () => {
    muted = !muted;
    try { localStorage.setItem("maze-muted", muted ? "yes" : "no"); } catch {}
    if (muted) ctx?.suspend();
    else unlock();
    label();
  });
  window.addEventListener("keydown", unlock);
  window.addEventListener("pointerdown", unlock);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) ctx?.suspend();
    else if (ctx) unlock();
  });
}

export function footfalls(distance, nearest) {
  danger = Math.max(0, 1 - nearest / 10);
  stride += distance;
  if (stride < 1.24) return;
  stride %= 1.24;
  tone(130, 45, 0.14, 0.16);
  tone(1750, 120, 0.15, 0.19, "noise");
}

export function cue(kind) {
  if (kind === "gate") {
    tone(850, 90, 0.95, 0.45, "noise");
    tone(106, 44, 0.94, 0.12, "triangle");
    tone(170, 33, 0.25, 0.35, "triangle", 0.85);
  } else if (kind === "riddle") {
    [440, 659, 622].forEach((f, i) => tone(f, f, 2.2, 0.075, "sine", i * 0.14));
  } else if (kind === "wrong") {
    tone(142, 52, 0.48, 0.14, "triangle");
  } else if (kind === "hunt" || kind === "death") {
    tone(245, 32, 1.8, 0.15, "triangle");
    tone(1700, 70, 1.45, 0.25, "noise");
  } else if (kind === "win") {
    [293.66, 369.99, 440, 587.33].forEach((f, i) => tone(f, f, 2.5, 0.1, "sine", i * 0.2));
  }
}
