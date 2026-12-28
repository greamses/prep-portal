/* ============================================================================
   PrepBoard — turning a model's text into beats, as it streams
   ----------------------------------------------------------------------------
   The model is asked for one JSON object per beat. Models do not always do as
   asked: they wrap the objects in an array or a ```json fence, put two on one
   line, add a sentence of prose first, or ignore the format altogether. So
   this does not split on newlines. It walks the text a character at a time,
   aware of strings and escapes, and every time a top-level { … } closes it
   tries to read it — with one light repair (trailing commas) before giving up
   on that object.

   If no object has appeared after PROSE_AFTER characters, the model is writing
   prose: from then on the text is cut into sentences and each is a speech-only
   beat, so the lesson still talks even when nothing is drawn.

   It stops at the first beat that ASKS or ENDS (anything after an ask is
   wasted — PrepBot is waiting for the learner) and after MAX_BEATS.

   The shape check here is light — known op names, sizes. The board checks
   every field properly before it draws anything.
   ========================================================================== */

/* the same names as prepbot-board/js/protocol/ops.js (scripts/check-whiteboard.mjs compares them) */
const OPS = new Set(["write", "graph", "plot", "point", "arrow", "underline", "circle", "highlight", "shape", "clear", "look", "diagram", "label", "part", "object", "move", "sticky", "bars", "brace", "suggest", "tool", "sketch", "picture", "model", "build", "view", "show", "fix", "erase", "liquid", "lab", "mix"]);
const MAX_BEATS = 18;
const PROSE_AFTER = 400;

function shape(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (Array.isArray(raw.beats)) return null; // a wrapper: its beats are scanned on their own
  const beat = {};
  if (raw.end === true) beat.end = true;
  const ask = typeof raw.ask === "string" ? raw.ask.trim().slice(0, 400) : "";
  const say = typeof raw.say === "string" ? raw.say.trim().slice(0, 400) : "";
  if (ask) beat.ask = ask;
  else if (say) beat.say = say;
  const ops = Array.isArray(raw.do) ? raw.do : [];
  beat.do = ops
    .filter((o) => o && typeof o === "object" && OPS.has(o.op) && JSON.stringify(o).length <= (o.op === "build" ? 4000 : 700))
    .slice(0, 8);
  if (!beat.end && !beat.ask && !beat.say && !beat.do.length) return null;
  return beat;
}

function tryParse(text) {
  try { return JSON.parse(text); } catch (_) {}
  try { return JSON.parse(text.replace(/,\s*([}\]])/g, "$1")); } catch (_) {}
  return undefined;
}

const SENTENCE = /[^.!?]+[.!?]+["')\]]*\s*/g;

/* A model that nests deep (the parts of a 3D build) sometimes forgets the last "]}"
   of a beat. The next beat then looks as if it were inside this one, and the whole
   rest of the lesson would be waited for in vain. So: a line that starts a new beat
   while the last one is still open closes it. */
const NEW_BEAT = /^\{\s*"(?:say|ask|end|do|suggest)"\s*:/, MAYBE = 24; // characters needed to tell
function closed(text) {
  const open = [];
  let inStr = false, esc = false;
  for (const ch of text) {
    if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; }
    else if (ch === '"') inStr = true;
    else if (ch === "{" || ch === "[") open.push(ch === "{" ? "}" : "]");
    else if (ch === "}" || ch === "]") { if (open.pop() !== ch) return null; }
  }
  return inStr ? null : text.trimEnd().replace(/,$/, "") + open.reverse().join("");
}

function createScanner({ maxBeats = MAX_BEATS, proseAfter = PROSE_AFTER, noAsk = false } = {}) {
  let buf = "";          // text not yet consumed
  let pos = 0;           // scan position in buf
  let depth = 0, inStr = false, esc = false, start = -1;
  let found = 0;         // objects read
  let outside = 0;       // characters seen outside any object
  let prose = false;
  let proseBuf = "";
  let rawAll = "";       // everything, while no object has been read (for prose)
  let stopped = false;
  let emitted = 0;
  const stats = { dropped: 0, prose: false };

  function emit(out, beat) {
    if (stopped || !beat) return;
    /* a lecture never waits: a question the model asks anyway is just said */
    if (noAsk && beat.ask) { beat.say = beat.ask; delete beat.ask; }
    /* a question does not show its own answer: the glass keeps its colour until the learner has said */
    if (beat.ask) beat.do = beat.do.filter((o) => o.op !== "liquid");
    out.push(beat);
    emitted++;
    if (beat.ask || beat.end || emitted >= maxBeats) stopped = true;
  }

  function take(out, text) {
    const raw = text ? tryParse(text) : undefined;
    if (raw === undefined) { stats.dropped++; return; }
    found++;
    if (raw && Array.isArray(raw.beats)) raw.beats.forEach((b) => emit(out, shape(b)));
    else {
      const b = shape(raw);
      if (b) emit(out, b); else stats.dropped++;
    }
  }

  function scan(out, final) {
    while (pos < buf.length && !stopped) {
      const ch = buf[pos];
      if (start < 0) {
        if (ch === "{") { start = pos; depth = 1; inStr = false; esc = false; }
        else if (!/\s|[[\],`]/.test(ch)) outside++;
        pos++;
        continue;
      }
      if (inStr) {
        if (esc) esc = false;
        else if (ch === "\\") esc = true;
        else if (ch === '"') inStr = false;
      } else if (ch === '"') inStr = true;
      else if (ch === "{" && /\n\s*$/.test(buf.slice(Math.max(start, pos - 12), pos)) && !/^\{\s*"beats"/.test(buf.slice(start, start + 20))) {
        const next = buf.slice(pos, pos + MAYBE);
        if (next.length < MAYBE && !final && !NEW_BEAT.test(next)) break; // not enough of it yet
        if (NEW_BEAT.test(next)) { take(out, closed(buf.slice(start, pos))); start = -1; continue; } // read again, as a beat of its own
        depth++;
      } else if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) {
          take(out, buf.slice(start, pos + 1));
          start = -1;
        }
      }
      pos++;
    }
    /* keep the buffer small: drop what has been consumed */
    if (start < 0) { buf = buf.slice(pos); pos = 0; }
    else if (start > 0) { buf = buf.slice(start); pos -= start; start = 0; }
  }

  function proseOut(out, final) {
    let m, last = 0;
    SENTENCE.lastIndex = 0;
    while ((m = SENTENCE.exec(proseBuf)) && !stopped) {
      const s = m[0].replace(/[*_#`>]+/g, "").trim();
      if (s) emit(out, { say: s.slice(0, 400), do: [] });
      last = SENTENCE.lastIndex;
    }
    proseBuf = proseBuf.slice(last);
    if (final && proseBuf.trim() && !stopped) emit(out, { say: proseBuf.trim().slice(0, 400), do: [] });
  }

  return {
    /** Feed text; returns the beats it completed. */
    push(text) {
      const out = [];
      if (stopped || !text) return out;
      if (prose) { proseBuf += text; proseOut(out, false); return out; }
      buf += text;
      if (!found) rawAll += text;
      scan(out);
      if (!found && outside > proseAfter) {
        prose = stats.prose = true;
        proseBuf = rawAll.replace(/```(?:json)?/g, "");
        buf = ""; pos = 0; start = -1;
        proseOut(out, false);
      }
      return out;
    },
    /** The stream ended; returns any last beats. */
    end() {
      const out = [];
      if (stopped) return out;
      if (prose) { proseOut(out, true); return out; }
      scan(out, true);
      if (start >= 0 && !stopped) { take(out, closed(buf.slice(start))); start = -1; } // the last beat, left open
      if (!emitted && rawAll.trim()) {
        /* nothing readable at all: say it as prose */
        prose = stats.prose = true;
        proseBuf = rawAll.replace(/```(?:json)?/g, "").replace(/[{}[\]"]/g, " ");
        proseOut(out, true);
      }
      return out;
    },
    /** The writing broke off inside a beat? (Asked before end().) */
    get broken() { return !stopped && !prose && start >= 0; },
    /** Forget the half beat: the writing goes on in a new stream. */
    again() { buf = ""; pos = 0; start = -1; depth = 0; inStr = esc = false; },
    get stopped() { return stopped; },
    get count() { return emitted; },
    stats,
  };
}

module.exports = { createScanner, shape, OPS, MAX_BEATS };
