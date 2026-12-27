/* The orchestra under a video. compose() makes a piece as long as the video, another one for every
   seed: which piece, its key and tempo, which tunes, who plays them, and how it grows until the moment
   the model is whole. perform() plays it into a buffer, faster than it sounds.
   The pieces are Strudel patterns turned into notes (tools/orchestra/compose.mjs); the instruments are
   recordings, one file each (tools/orchestra/pack.py). */
const RATE = 44100, HOME = new URL("../../music/", import.meta.url);

/** The same numbers again for the same seed. */
function dice(seed) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, between: (a, b) => a + (b - a) * next(), whole: (a, b) => a + Math.floor((b - a + 1) * next()), of: (list) => list[Math.floor(list.length * next())], perhaps: (p) => next() < p };
}

// loudness, place from left to right, how much of the hall
const SEATS = {
  violins: [0.8, -0.35, 0.34], violas: [0.62, 0.18, 0.34], cellos: [0.68, 0.38, 0.3], basses: [0.75, 0.48, 0.22],
  spiccato: [0.62, -0.3, 0.26], lowspiccato: [0.62, 0.32, 0.22], pizzicato: [0.62, -0.25, 0.26], lowpizzicato: [0.8, 0.35, 0.22],
  flute: [0.66, -0.12, 0.34], oboe: [0.52, 0.04, 0.32], clarinet: [0.62, 0.14, 0.32], bassoon: [0.62, 0.2, 0.28],
  horns: [0.6, -0.22, 0.48], trumpets: [0.5, 0.26, 0.38], trombones: [0.5, 0.34, 0.36],
  harp: [0.75, -0.48, 0.32], glockenspiel: [0.24, -0.3, 0.4], marimba: [0.7, 0.3, 0.26], timpani: [0.85, 0.08, 0.3], drums: [0.34, 0.12, 0.26],
};
const HELD = new Set(["violins", "violas", "cellos", "basses", "flute", "oboe", "clarinet", "bassoon", "horns", "trumpets", "trombones"]);
const HIGHEST = { violins: 93, flute: 96, oboe: 86, clarinet: 84, trumpets: 82, horns: 74, marimba: 93, bassoon: 70 };

/** How many bars, and how fast, for a piece to arrive at `arrival` exactly. How far off its own tempo: `off`. */
function fit(piece, arrival, d) {
  const speed = (n) => (n * piece.beats * 60) / arrival, fits = [];
  let best = null;
  for (let n = 1; n < 80; n++) {
    const bpm = speed(n), [lo, hi] = piece.bpm, off = bpm < lo ? lo / bpm : bpm > hi ? bpm / hi : 1;
    if (off === 1) fits.push(n);
    if (!best || off < best.off) best = { bars: n, off };
  }
  return fits.length ? { bars: d.of(fits), off: 1 } : best;
}

/** marks: what happens in the picture: [{ from, typed: [a, b], done }], in seconds. */
export function compose(scores, { seed, seconds, arrival, marks = [], not = "", music = true, effects = true }) {
  const d = dice(seed);
  const all = scores.filter((p) => p.title !== not).map((piece) => ({ piece, ...fit(piece, arrival, d) }));
  const good = all.filter((x) => x.off < 1.06);
  const { piece, bars } = good.length ? d.of(good) : all.sort((a, b) => a.off - b.off)[0];
  const bar = arrival / bars, beat = bar / piece.beats, key = d.whole(-4, 4);
  const events = [], tonic = piece.minor ? 9 : 0;
  let kind = "music"; // or "effect", or "both": what is left when the other is turned off
  const play = (by, midi, at, long, force, how) => {
    while (by === "glockenspiel" && midi < 79) midi += 12; // it has nothing lower
    if (at < seconds && force > 0.02) events.push({ kind, by, midi, at: Math.max(0, at + d.between(-0.006, 0.006)), long: Math.min(long, seconds - at), force: force * d.between(0.93, 1.04), ...how });
  };
  const low = (midi) => 41 + (((midi - 41) % 12) + 12) % 12; // where the kettledrums live
  const drum = (name, at, force, midi = 60) => play("drums", midi, at, 9, force, { name });
  const sing = (by, midi, at, long, force) => {
    while (midi > (HIGHEST[by] || 200)) midi -= 12;
    play(by, midi, at, long, force);
  };
  const kettle = (midi, at, force) => play("timpani", low(midi), at, 3, force);

  // the plan: phrases of four bars, an opening for what is left over, one bar that leans on the end
  const body = bars - 1, opening = body % 4, count = Math.floor(body / 4), plan = [];
  const lift = count >= 4 && d.perhaps(0.55) ? count - d.whole(1, 2) : 99;
  const tune = { A: d.whole(0, 1), B: d.whole(0, 1) }, move = { A: d.whole(0, 1), B: d.whole(0, 1) };
  for (let k = 0; k < opening; k++) plan.push({ half: "A", at: count ? 0 : k, level: count ? 0.3 : 0.6, tune: count ? -1 : tune.A, move: move.A, shift: key, solo: 0 });
  for (let p = 0; p < count; p++) {
    const half = p % 4 < 2 ? "A" : "B", again = p >= 4;
    // it grows, with a breath at the start of each middle part
    const level = Math.min(1, 0.4 + 0.6 * ((p + 1) / count) ** 1.1 - (half === "B" && p % 4 === 2 && p < count - 1 ? 0.12 : 0));
    const who = d.whole(0, 9);
    for (let k = 0; k < 4; k++) plan.push({ half, at: 4 * (p % 2) + k, level, tune: again ? 1 - tune[half] : tune[half], move: again ? 1 - move[half] : move[half], shift: key + (p >= lift ? 2 : 0), solo: who, last: k === 3 });
  }
  const end = key + (lift < 99 ? 2 : 0), lowBy = d.of(["lowpizzicato", "bassoon"]);
  const slice = (notes, k) => notes.filter((n) => n[0] >= k - 1e-6 && n[0] < k + 1 - 1e-6);

  for (const [n, b] of plan.entries()) {
    const music = piece[b.half], from = n * bar, L = b.level, S = b.shift;
    const each = (notes, use) => slice(notes, b.at).forEach(([at, long, midi, force], i) => use(from + (at - b.at) * bar, long * bar, midi + S, force, i));
    const chord = slice(music.chords, b.at);
    chord.forEach(([, , midi], i) => {
      const deep = i < chord.length / 2;
      play(deep ? "cellos" : "violas", midi + S, from, bar * 1.02, 0.26 + 0.3 * L);
      if (L > 0.62 && !deep) play("violins", midi + S + 12, from, bar * 1.02, 0.16 + 0.2 * L);
      if (L > 0.72) play("horns", midi + S, from, bar * 0.98, 0.18 + 0.3 * L);
    });
    each(music.bass, (at, long, midi, force) => {
      if (L < 0.5) sing(lowBy, midi + 12, at, Math.min(long, bar * 0.9), 0.6);
      else {
        play("basses", midi, at, Math.max(long, beat * 0.9), 0.4 + 0.4 * L);
        play(L > 0.8 ? "cellos" : "lowpizzicato", midi + 12, at, Math.max(long, beat * 0.9), 0.35 + 0.35 * L);
        if (L > 0.86) play("trombones", midi + 12, at, Math.max(long, beat) * 0.9, 0.5);
      }
    });
    const main = music.moves[b.move], by = piece.moves[b.move];
    each(main, (at, long, midi, force) => play(by[b.solo % by.length], midi, at, Math.max(long, 0.5), force * (0.34 + 0.36 * L)));
    if (L > 0.7) each(music.moves[1 - b.move], (at, long, midi, force) => play(piece.moves[1 - b.move][0], midi, at, Math.max(long, 0.5), force * 0.36 * L));
    if (b.tune >= 0) each(music.tunes[b.tune], (at, long, midi, _, i) => {
      const force = (i % 2 ? 0.92 : 1) * (0.5 + 0.42 * L), held = long * 0.96;
      if (L < 0.62) sing(piece.solo[b.solo % piece.solo.length], midi, at, held, force * 1.05);
      else {
        for (const who of L < 0.8 ? [piece.full[0], piece.solo[b.solo % piece.solo.length]] : piece.full) sing(who, midi, at, held, force);
        if (L > 0.8) { sing("flute", midi + 12, at, held, force * 0.6); if (long >= beat * 0.9) play("glockenspiel", midi + 12, at, 2, 0.4); }
      }
    });
    if (L >= 0.5 || n >= 2) for (const [name, hits] of Object.entries(piece.drums)) {
      if (L < 0.6 && name === "snare") continue;
      for (const [at, , force] of hits) {
        const f = Number(force) * (0.35 + 0.65 * L), when = from + at * bar;
        if (name === "timpani") { if (L > 0.55) kettle(slice(music.bass, b.at)[0][2] + S, when, f); }
        else drum(name === "shaker" && at % 0.25 ? "shaker2" : name, when, f);
      }
    }
    // into a louder phrase, on the wings of a cymbal
    if (b.last && plan[n + 1]?.level > L + 0.1) drum("swell", from + bar, 0.34);
    if (n && plan[n - 1].last && L > 0.75 && L > plan[n - 1].level + 0.05) { drum("crash", from, 0.42); kettle(tonic + S, from, 0.8); }
  }

  // the bar that leans on the end
  const lean = arrival - bar, T = tonic + end, five = piece.minor ? [4, 8, 11, 14] : [7, 11, 14, 17];
  five.forEach((x, i) => { play(i < 2 ? "cellos" : "violas", 48 + x + end, lean, bar, 0.6); if (i) play("horns", 48 + x + end, lean, bar * 0.97, 0.45); });
  play("basses", 36 + five[0] + end - (five[0] > 5 ? 12 : 0), lean, bar, 0.8);
  const run = piece.minor ? [64, 68, 71, 74, 76, 80, 83, 86] : [67, 69, 71, 74, 77, 79, 81, 83];
  const steps = bar > 2.4 ? 8 : piece.beats * (beat > 0.5 ? 2 : 1);
  for (let k = 0; k < steps; k++) {
    const at = lean + (k * bar) / steps, midi = run[Math.floor((k * 8) / steps)] + end, force = 0.5 + (0.4 * k) / steps;
    sing("violins", midi, at, bar / steps, force);
    sing(steps > 4 ? "flute" : "trumpets", midi, at, bar / steps, force * 0.8);
  }
  drum("roll", Math.max(0, arrival - Math.min(bar, 2.2)), 0.5, low(five[0] + end));
  kind = "both";
  drum("swell", arrival, 0.55);
  kind = "music";

  // the model is whole
  const third = piece.minor && d.perhaps(0.4) ? 3 : 4, ring = Math.min(seconds - arrival, 3.6), root = 48 + ((T % 12) + 12) % 12;
  const down = root > 55 ? root - 12 : root;
  for (const [by, notes, force] of [
    ["basses", [-12], 0.95], ["cellos", [0, 7], 0.8], ["violas", [12, 12 + third], 0.7], ["violins", [19, 24, 24 + third], 0.8],
    ["horns", [7, 12, 12 + third], 0.65], ["trumpets", [19, 24], 0.7], ["trombones", [0, 7], 0.6], ["flute", [36], 0.5], ["glockenspiel", [36, 48], 0.6],
  ]) for (const x of notes) sing(by, down + x, arrival, ring, force);
  kettle(T, arrival, 1);
  kind = "both";
  drum("crash", arrival, 0.7);
  [0, 7, 12, 12 + third, 19, 24, 24 + third, 31, 36].forEach((x, i) => play("harp", down + x, arrival + 0.1 + i * Math.min(0.09, ring / 14), 2.8, 0.55));
  kind = "music";
  if (ring > 3) { kettle(T + 7, arrival + 2 * beat, 0.35); kettle(T, arrival + 3 * beat, 0.4); drum("triangle", arrival + 2 * beat, 0.4); }

  // the sounds of the drawing itself
  const under = (at) => {
    const n = Math.min(plan.length - 1, Math.floor(at / bar)), b = plan[n];
    return !b || at >= lean ? five.map((x) => 60 + x + end) : slice(piece[b.half].chords, b.at).map((c) => c[2] + b.shift);
  };
  kind = "effect";
  for (const m of marks) {
    const notes = under(m.from);
    if (m.from > 0.2) for (let k = 0; k < 6; k++) play("harp", notes[k % notes.length] + 12 * (1 + Math.floor(k / notes.length)), m.from + k * 0.055, 2, 0.3 + 0.03 * k);
    if (m.done) {
      const at = Math.ceil(m.done / (beat / 2) - 0.01) * (beat / 2), top = under(at);
      if (at < lean) { play("glockenspiel", top.at(-1) + 24, at, 2, 0.5); play("glockenspiel", top[Math.floor(top.length / 2)] + 24, at + 0.09, 2, 0.35); }
    }
  }
  return { title: piece.title, seconds, beat, bars, bpm: 60 / beat, d,
    events: events.filter((e) => e.kind === "both" || (e.kind === "music" ? music : effects)), pens: effects ? marks.map((m) => m.typed).filter(Boolean) : [] };
}

let shelf = null;
const files = new Map();
export function library() {
  shelf ||= Promise.all(["scores.json", "index.json"].map(async (name) => {
    const r = await fetch(new URL(name, HOME));
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    return r.json();
  })).then(([scores, index]) => ({ scores, index })).catch((e) => { shelf = null; throw e; });
  return shelf;
}
/** The recording of one instrument, kept as it came; it is unpacked only while it plays. */
async function tape(name) {
  if (!files.has(name)) files.set(name, fetch(new URL(name + ".mp3", HOME)).then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer(); }).catch((e) => { files.delete(name); throw e; }));
  return (await files.get(name)).slice(0);
}

/** One side of a hall, laid over `x`: eight echoes that feed themselves, each darker as it goes, then
    four that smear them together (after Schroeder and Moorer). `wide` sets the two sides apart. */
async function hall(send, x, wide, rest) {
  const size = send.length, sum = new Float32Array(size), before = Math.round(0.018 * RATE);
  for (const long of [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116]) {
    const line = new Float32Array(Math.round(long * 1.32) + wide);
    let at = 0, dark = 0;
    for (let n = before; n < size; n++) {
      const v = line[at];
      dark = v * 0.68 + dark * 0.32;
      line[at] = send[n - before] + dark * 0.85;
      sum[n] += v;
      if (++at === line.length) at = 0;
    }
    await rest();
  }
  for (const long of [225, 556, 441, 341]) {
    const line = new Float32Array(long + wide);
    let at = 0;
    for (let n = 0; n < size; n++) {
      const v = line[at], into = sum[n];
      line[at] = into + v * 0.5;
      sum[n] = v - into;
      if (++at === line.length) at = 0;
    }
  }
  for (let n = 0; n < size; n++) x[n] += sum[n] * 0.085;
  await rest();
}

/** Play a composed piece into a stereo buffer. Null when `stale()` says it is no longer wanted.
    The notes are laid down here, one by one: an audio graph keeps every note awake for the whole piece
    and took minutes over what this does in seconds. The hall and the levelling are worked out here for the same reason. */
export async function perform(piece, stale = () => false) {
  const { index } = await library(), { d } = piece;
  const size = Math.ceil(piece.seconds * RATE), ctx = new OfflineAudioContext(2, 1, RATE);
  // left and right as played, left and right as sent to the hall
  const dry = ctx.createBuffer(2, size, RATE), L = dry.getChannelData(0), R = dry.getChannelData(1);
  const FL = new Float32Array(size), FR = new Float32Array(size);
  let rested = performance.now();
  const breathe = async () => { if (performance.now() - rested > 24) { await new Promise((r) => setTimeout(r)); rested = performance.now(); } };

  for (const name of new Set(piece.events.map((e) => e.by))) { // one tape open at a time
    const x = (await ctx.decodeAudioData(await tape(name))).getChannelData(0), notes = index[name];
    let click = 0; // each player puts its own small silence before an MP3: the click says how much
    while (click < 0.4 * RATE && Math.abs(x[click]) < 0.4) click++;
    const late = click < 0.4 * RATE ? click / RATE - 0.1 : 0.025;
    const [seat, side, hallward] = SEATS[name], angle = ((side + 1) * Math.PI) / 4, left = seat * Math.cos(angle), right = seat * Math.sin(angle);
    for (const e of piece.events) {
      if (e.by !== name) continue;
      const rec = e.name ? notes.find((n) => n.name === e.name) : notes.reduce((a, b) => (Math.abs(b.midi - e.midi) < Math.abs(a.midi - e.midi) ? b : a));
      const speed = rec.midi ? 2 ** ((e.midi - rec.midi) / 12) : 1;
      // it starts early by the time it takes to speak, so that it is heard on the beat
      const at = e.at - Math.min(rec.lead, e.name === "swell" || e.name === "roll" ? 9 : 0.14) / speed, skip = at < 0 ? -at * speed : 0;
      const first = Math.max(0, Math.round(at * RATE)), held = HELD.has(name), off = (held ? 0.16 : 0.03) * RATE;
      const whole = ((rec.long - skip) / speed) * RATE, stop = held ? Math.min(whole, (e.at + e.long) * RATE - first) : whole;
      const many = Math.min(size - first, Math.floor(Math.min(whole, stop + off))), loud = e.force ** 1.4;
      let from = (rec.at + late + skip) * RATE;
      for (let n = 0; n < many; n++, from += speed) {
        const k = from | 0, part = from - k;
        let v = (x[k] + (x[k + 1] - x[k]) * part) * loud;
        if (n < 300 && skip) v *= n / 300;
        if (n > stop) v *= 1 - (n - stop) / off;
        const l = v * left, r = v * right, to = first + n;
        L[to] += l; R[to] += r; FL[to] += l * hallward; FR[to] += r * hallward;
      }
      await breathe();
    }
    if (stale()) return null;
  }
  // a pencil, for as long as an equation is being written: short strokes of noise, neither low nor sharp
  for (const [a, b] of piece.pens) for (let t = a; t < b; t += d.between(0.09, 0.2)) {
    const first = Math.round(t * RATE), many = Math.min(size - first, Math.round(d.between(0.04, 0.09) * RATE)), loud = d.between(0.05, 0.12);
    let one = 0, two = 0;
    for (let n = 0; n < many; n++) {
      const v = Math.random() * 2 - 1;
      one += 0.45 * (v - one);
      two += 0.2 * (one - two);
      const stroke = (one - two) * loud * Math.sin((Math.PI * n) / many);
      L[first + n] += stroke; R[first + n] += stroke * 0.8;
    }
  }

  await hall(FL, L, 0, breathe);
  await hall(FR, R, 23, breathe);
  if (stale()) return null;
  // the loudest places are held back a little, so that the quiet ones can be heard on a phone
  let near = 0;
  const down = 1 - Math.exp(-1 / (0.012 * RATE)), up = 1 - Math.exp(-1 / (0.28 * RATE));
  for (let n = 0; n < size; n++) {
    const v = Math.max(Math.abs(L[n]), Math.abs(R[n]));
    near += (v - near) * (v > near ? down : up);
    if (near > 0.22) { const g = (near / 0.22) ** -0.55; L[n] *= g; R[n] *= g; }
  }
  await breathe();
  // as loud as it may be, and gone at the very end
  const sides = [L, R];
  let top = 0;
  for (const x of sides) for (let n = 0; n < x.length; n++) top = Math.max(top, Math.abs(x[n]));
  const fade = Math.min(0.5, piece.seconds * 0.1) * RATE;
  for (const x of sides) for (let n = 0; n < x.length; n++) x[n] *= (0.89 / (top || 1)) * Math.min(1, (x.length - n) / fade);
  return dry;
}

/** The sound as AAC, for the file. Null where the browser cannot make it. */
export async function squeeze(sound) {
  const config = { codec: "mp4a.40.2", sampleRate: RATE, numberOfChannels: 2, bitrate: 160000 };
  if (!window.AudioEncoder || !(await AudioEncoder.isConfigSupported(config).catch(() => null))?.supported) return null;
  const frames = [];
  let about, failed;
  const encoder = new AudioEncoder({
    output(chunk, more) {
      about ||= more?.decoderConfig;
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      frames.push({ data });
    },
    error: (e) => { failed = e; },
  });
  encoder.configure(config);
  for (let n = 0; n < sound.length; n += RATE) {
    const many = Math.min(RATE, sound.length - n), data = new Float32Array(2 * many);
    for (const c of [0, 1]) data.set(sound.getChannelData(c).subarray(n, n + many), c * many);
    const piece = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: many, numberOfChannels: 2, timestamp: Math.round((n * 1e6) / RATE), data });
    encoder.encode(piece);
    piece.close();
  }
  await encoder.flush().catch((e) => { failed ||= e; });
  encoder.close();
  if (failed || !about?.description) { console.error(failed || "no description of the sound"); return null; }
  return { frames, config: about, rate: RATE };
}
