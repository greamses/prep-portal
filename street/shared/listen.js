// Your own voice, written down by the browser. Phones stop listening after the first short pause, often after one word,
// so it is started again and the pieces are joined, until you have been quiet for a moment. Nothing is recorded here.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition, QUIET = 1700, EMPTY = 9000, LONG = 30000, DROID = /android/i.test(navigator.userAgent);
export const canListen = !!SR;
const flat = s => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();
// Android gives "I", "I want", "I want a" as three finished pieces: the longer one takes the place of the shorter
export const join = L => { const out = []; for (const s of L.map(s => s.trim()).filter(Boolean)) { const a = out.length ? flat(out[out.length - 1]) : null, b = flat(s); if (a !== null && (b + ' ').startsWith(a + ' ')) out[out.length - 1] = s; else if (a === null || a !== b) out.push(s); } return out.join(' '); };
// text(words so far), done(all the words, or ''), fail(what is wrong)
export function listen({ text = () => {}, done, fail = () => {} }) {
  let r = null, over = false, kept = '', now = '', timer = 0, tries = 0; const t0 = performance.now(), all = () => join([kept, now]);
  const finish = send => { if (over) return; over = true; clearTimeout(timer); const q = r; r = null; try { q && q.abort(); } catch {} done(send ? all() : ''); };
  const wait = ms => { clearTimeout(timer); timer = setTimeout(() => finish(true), Math.max(0, Math.min(ms, LONG - (performance.now() - t0)))); };
  const start = () => { if (over) return; const q = r = new SR(); q.lang = navigator.language || 'en-NG'; q.interimResults = true; q.maxAlternatives = 1; q.continuous = !DROID;
    q.onresult = e => { if (over || q !== r) return; now = join([...e.results].map(a => a[0].transcript)); tries = 0; text(all()); wait(QUIET); };
    q.onspeechstart = () => { if (!over && q === r && !all()) wait(EMPTY); };
    q.onerror = e => { if (over || q !== r) return; if (/not-allowed|service|audio|language/.test(e.error)) { fail(e.error); finish(true); } };
    q.onend = () => { if (over || q !== r) return; kept = all(); now = ''; if (++tries > 12) return finish(true); setTimeout(start, 60); };
    try { q.start(); } catch { setTimeout(finish, 0, true); } };
  wait(EMPTY); start(); return { stop: () => finish(true), abort: () => finish(false) };
}
