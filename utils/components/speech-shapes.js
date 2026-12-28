/* ============================================================================
   SPEECH SHAPES — what a mouth does while a sentence is said
   ----------------------------------------------------------------------------
   shapesOf(text)              the mouth shapes of English spelling, in order:
                               [{ at, n, o, r, shut?, lip?, w }]
                                 at, n   the letters it comes from
                                 o       how far the jaw is down, 0 to 1
                                 r       the lips: -1 stretched (ee) … 1 pushed forward (oo)
                                 shut    lips pressed together (m, b, p)
                                 lip     lower lip under the teeth (f, v)
                                 w       how long it lasts beside the others
   timeline(text, seconds, marks, loud)
                               the same with { t0, t1 } in seconds. In order of trust:
                               marks  when each letter is said (ElevenLabs tells us),
                               loud   how loud the sound is, 100 times a second,
                               or the length of the sentence alone.
   mouthAt(line, t)            { o, r, shut, lip, quiet } at a moment: shapes run into
                               one another, as they do in a real mouth
   Pure: no DOM — node-testable (scripts/check-whiteboard.mjs).
   ========================================================================== */

const V = (o, r, w = 1.5) => ({ o, r, w }), C = (o, r, w = 0.7) => ({ o, r, w });
const SHUT = { o: 0, r: 0, w: 0.8, shut: true }, LIP = { o: 0.1, r: 0, w: 0.8, lip: true };
/* spelling → shapes, longest first. A sound that moves (my, now, boy) has two. */
const RULES = [
  ["ough", V(0.6, 0.6)], ["augh", V(0.6, 0.5)], ["tion", C(0.2, 0.6), C(0.15, -0.2)], ["sion", C(0.2, 0.6), C(0.15, -0.2)], ["eigh", V(0.55, -0.5), V(0.25, -0.8, 0.7)],
  ["igh", V(0.8, -0.1), V(0.3, -0.8, 0.8)], ["tch", C(0.2, 0.6)], ["air", V(0.55, -0.4)], ["ear", V(0.35, -0.7)], ["eer", V(0.35, -0.7)], ["our", V(0.6, 0.6)], ["oor", V(0.5, 0.8)],
  ["ee", V(0.28, -1)], ["ea", V(0.3, -0.9)], ["ie", V(0.3, -0.9)], ["oo", V(0.3, 1)], ["ew", V(0.3, 1)], ["ue", V(0.3, 1)], ["ui", V(0.3, 0.9)], ["oa", V(0.55, 0.7), V(0.3, 0.9, 0.6)], ["ou", V(0.8, 0), V(0.35, 0.9, 0.8)], ["ow", V(0.75, 0.2), V(0.35, 0.9, 0.8)],
  ["ai", V(0.55, -0.5), V(0.3, -0.9, 0.6)], ["ay", V(0.55, -0.5), V(0.3, -0.9, 0.7)], ["ei", V(0.5, -0.6)], ["ey", V(0.4, -0.8)], ["oi", V(0.6, 0.7), V(0.3, -0.8, 0.8)], ["oy", V(0.6, 0.7), V(0.3, -0.8, 0.8)], ["au", V(0.65, 0.5)], ["aw", V(0.65, 0.5)],
  ["ar", V(0.95, 0, 1.8)], ["or", V(0.6, 0.7)], ["er", V(0.35, 0.3)], ["ir", V(0.35, 0.3)], ["ur", V(0.35, 0.3)], ["al", V(0.7, 0.3), C(0.35, -0.1)],
  ["th", C(0.22, -0.2)], ["sh", C(0.2, 0.65)], ["ch", C(0.2, 0.6)], ["ph", LIP], ["wh", C(0.18, 1)], ["qu", C(0.25, 0), C(0.18, 1)], ["ck", C(0.3, -0.1)], ["ng", C(0.3, -0.1)], ["mb", SHUT], ["kn", C(0.18, -0.3)], ["wr", C(0.25, 0.6)],
  ["mm", SHUT], ["pp", SHUT], ["bb", SHUT], ["ff", LIP],
  ["a", V(0.8, -0.15)], ["e", V(0.5, -0.4)], ["i", V(0.4, -0.5)], ["o", V(0.7, 0.45)], ["u", V(0.55, 0.05)], ["y", V(0.3, -0.7, 1)],
  ["m", SHUT], ["b", SHUT], ["p", SHUT], ["f", LIP], ["v", LIP], ["w", C(0.18, 1)], ["r", C(0.25, 0.5)], ["l", C(0.35, -0.1)],
  ["t", C(0.16, -0.3)], ["d", C(0.18, -0.3)], ["n", C(0.18, -0.3)], ["s", C(0.12, -0.5)], ["z", C(0.12, -0.5)], ["x", C(0.15, -0.4)], ["c", C(0.28, -0.1)], ["k", C(0.28, -0.1)], ["g", C(0.28, -0.1)], ["q", C(0.28, -0.1)], ["j", C(0.2, 0.6)], ["h", C(0.35, 0, 0.5)],
];
/* the commonest words that are not said as they are spelt */
const ODD = {
  the: [C(0.22, -0.2), V(0.35, 0, 0.8)], a: [V(0.45, 0, 0.8)], one: [C(0.18, 1), V(0.6, 0), C(0.18, -0.3)], two: [C(0.16, -0.2), V(0.3, 1)], to: [C(0.16, -0.2), V(0.25, 0.9, 0.9)], do: [C(0.18, -0.2), V(0.3, 1)], who: [C(0.3, 0.8), V(0.3, 1)], you: [C(0.25, -0.5), V(0.3, 1)],
  of: [V(0.6, 0.3, 0.9), LIP], are: [V(0.9, 0)], was: [C(0.18, 1), V(0.6, 0.2), C(0.12, -0.5)], what: [C(0.18, 1), V(0.65, 0.3), C(0.16, -0.3)], they: [C(0.22, -0.2), V(0.5, -0.5), V(0.3, -0.9, 0.6)], there: [C(0.22, -0.2), V(0.55, -0.4)], their: [C(0.22, -0.2), V(0.55, -0.4)], where: [C(0.18, 1), V(0.55, -0.4)],
  eye: [V(0.8, -0.1), V(0.3, -0.8)], i: [V(0.8, -0.1), V(0.3, -0.8)], my: [SHUT, V(0.8, -0.1), V(0.3, -0.8)], by: [SHUT, V(0.8, -0.1), V(0.3, -0.8)], why: [C(0.18, 1), V(0.8, -0.1), V(0.3, -0.8)], be: [SHUT, V(0.28, -1)], he: [C(0.3, -0.5), V(0.28, -1)], she: [C(0.2, 0.5), V(0.28, -1)], we: [C(0.18, 1), V(0.28, -1)], me: [SHUT, V(0.28, -1)], so: [C(0.12, -0.4), V(0.55, 0.6), V(0.3, 0.9, 0.6)], go: [C(0.28, 0), V(0.55, 0.6), V(0.3, 0.9, 0.6)], no: [C(0.18, -0.2), V(0.55, 0.6), V(0.3, 0.9, 0.6)],
};
const VOWEL = /[aeiouy]/;

function word(w, at) {
  const out = [], put = (list, i, n) => list.forEach((s, k) => out.push({ ...s, at: at + i + (n * k) / list.length, n: n / list.length }));
  if (ODD[w]) { ODD[w].forEach((s, k, a) => out.push({ ...s, at: at + (w.length * k) / a.length, n: w.length / a.length })); return out; }
  for (let i = 0; i < w.length;) {
    // "make", "time", "home": the last e is silent and the vowel says its name
    const long = /^[aiou][^aeiouywxr]e(s|d)?$/.test(w.slice(i));
    if (long) put({ a: [V(0.55, -0.5), V(0.3, -0.9, 0.6)], i: [V(0.8, -0.1), V(0.3, -0.8, 0.8)], o: [V(0.55, 0.6), V(0.3, 0.9, 0.7)], u: [V(0.3, 1)] }[w[i]], i, 1), i++;
    else if (w[i] === "e" && i === w.length - 1 && out.length && VOWEL.test(w.slice(0, i))) { out[out.length - 1].n += 1; i++; }
    else {
      const rule = RULES.find(([s]) => w.startsWith(s, i));
      if (rule) put(rule.slice(1), i, rule[0].length);
      i += rule ? rule[0].length : 1;
    }
  }
  return out;
}

export function shapesOf(text) {
  const out = [], s = String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const re = /[a-z]+(?:'[a-z]+)?|[.,;:!?…–—]+/g;
  for (let m; (m = re.exec(s));) {
    if (/[a-z]/.test(m[0])) out.push(...word(m[0].replace("'", ""), m.index), { gap: true, at: m.index + m[0].length, n: 0, o: 0.08, r: 0, w: 0.15 });
    else out.push({ quiet: true, at: m.index, n: m[0].length, o: 0, r: 0, w: /[.!?…]/.test(m[0]) ? 4 : 2 });
  }
  // the silence after the last word is not part of the sentence
  while (out.length && (out[out.length - 1].quiet || out[out.length - 1].gap)) out.pop();
  return out;
}

/* The sound's own pauses, matched to the commas and full stops: each phrase is then laid
   over the stretch of sound it belongs to. null when the sound says nothing useful. */
function phrases(list, loud) {
  const top = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.95)] || 0, on = [...loud].map((v) => v > top * 0.04);
  const first = on.indexOf(true), last = on.lastIndexOf(true);
  if (!(top > 0) || last - first < 10) return null;
  const gaps = [];
  for (let i = first, from = -1; i <= last; i++) { if (!on[i]) { if (from < 0) from = i; } else { if (from >= 0 && i - from >= 9) gaps.push([from, i]); from = -1; } }
  const said = [[]];
  for (const s of list) if (s.quiet) said.push([]); else said[said.length - 1].push(s);
  const W = said.map((p) => p.reduce((a, s) => a + s.w, 0)), all = W.reduce((a, b) => a + b, 0) || 1;
  const quiet = gaps.reduce((a, g) => a + g[1] - g[0], 0), per = all / Math.max(1, last - first - quiet);
  /* best[i][j]: the cheapest way to have said i phrases by gap j. A comma may be run over (joining two), at a small price */
  const ends = [...gaps.map((g) => g[0]), last + 1], starts = [first, ...gaps.map((g) => g[1])];
  const soundIn = (a, b) => { let n = 0; for (let g = a; g <= b; g++) n += ends[g] - starts[g]; return n * per; };
  const n = said.length, m = ends.length, best = Array.from({ length: n + 1 }, () => Array(m + 1).fill(null));
  best[0][0] = { c: 0 };
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) for (let a = Math.max(0, i - 4); a < i; a++) for (let b = 0; b < j; b++) {
    const was = best[a][b];
    if (!was) continue;
    const w = W.slice(a, i).reduce((x, y) => x + y, 0), off = soundIn(b, j - 1) - w, inner = gaps.slice(b, j - 1).reduce((x, g) => x + g[1] - g[0], 0);
    const c = was.c + (off * off) / (w + 2) + (i - a - 1) * 1.2 + inner * 0.15;
    if (!best[i][j] || c < best[i][j].c) best[i][j] = { c, a, b };
  }
  if (!best[n][m]) return null;
  const out = [];
  for (let i = n, j = m; i > 0;) {
    const { a, b } = best[i][j], part = said.slice(a, i).flat(), w = part.reduce((x, s) => x + s.w, 0) || 1, steps = [];
    for (let g = b; g < j; g++) for (let t = starts[g]; t < ends[g]; t++) steps.push(t);
    let sum = 0;
    const when = (k) => (steps[Math.min(steps.length - 1, Math.floor(k * steps.length))] + (k >= 1 ? 1 : 0)) / 100;
    out.unshift(...part.map((s) => { const t0 = when(sum / w); sum += s.w; return { ...s, t0, t1: Math.max(t0 + 0.01, when(sum / w)) }; }));
    i = a; j = b;
  }
  return out;
}

export function timeline(text, seconds, marks = null, loud = null) {
  const list = shapesOf(text);
  if (!list.length || !(seconds > 0)) return [];
  if (marks?.length === String(text).length) {
    // marks[i] = when letter i begins; a shape lasts until the next one begins
    const when = (x) => { const i = Math.min(marks.length - 1, Math.floor(x)), b = marks[i + 1] ?? seconds; return marks[i] + (b - marks[i]) * (Math.min(x, marks.length) - i); };
    const line = list.filter((s) => !s.gap).map((s) => ({ ...s, t0: when(s.at), t1: when(s.at + s.n) }));
    return line.filter((s) => s.t1 > s.t0);
  }
  const total = list.reduce((a, s) => a + s.w, 0);
  const heard = loud?.length ? phrases(list, loud) : null;
  if (heard) return heard;
  let t = 0.06; const k = Math.max(0.01, seconds - 0.16) / total;
  return list.map((s) => ({ ...s, t0: t, t1: (t += s.w * k) }));
}

const ease = (k) => k * k * (3 - 2 * k);
export function mouthAt(line, t) {
  const REST = { o: 0, r: 0, quiet: true };
  if (!line.length || t < line[0].t0 - 0.12 || t > line[line.length - 1].t1 + 0.16) return REST;
  let i = 0, j = line.length - 1; // the last shape whose middle has passed
  const mid = (s) => (s.t0 + s.t1) / 2;
  if (t < mid(line[0])) i = -1;
  else while (i < j) { const m = (i + j + 1) >> 1; if (mid(line[m]) <= t) i = m; else j = m - 1; }
  const a = line[i], b = line[i + 1], ta = a ? mid(a) : line[0].t0 - 0.12, tb = b ? mid(b) : a.t1 + 0.16;
  // lips that must meet do meet, however fast the talk is
  for (const s of [a, b]) if (s && (s.shut || s.lip) && Math.abs(t - mid(s)) < Math.max(0.028, (s.t1 - s.t0) * 0.42)) return { o: 0, r: 0, shut: !!s.shut, lip: !!s.lip, quiet: false };
  // a pause: the mouth closes soon after the word and opens just before the next
  const long = tb - ta;
  let k = Math.min(1, Math.max(0, (t - ta) / (long || 1)));
  if (long > 0.34) k = t - ta < 0.16 ? 0.5 * ease((t - ta) / 0.16) : tb - t < 0.16 ? 1 - 0.5 * ease((tb - t) / 0.16) : 0.5;
  const A = a || { o: 0, r: 0 }, B = b || { o: 0, r: 0 }, half = long > 0.34;
  if (half) return k < 0.5 ? { o: A.o * (1 - 2 * k), r: A.r * (1 - 2 * k), quiet: k > 0.45 } : { o: B.o * (2 * k - 1), r: B.r * (2 * k - 1), quiet: k < 0.55 };
  k = ease(k);
  return { o: A.o + (B.o - A.o) * k, r: A.r + (B.r - A.r) * k, quiet: false };
}
