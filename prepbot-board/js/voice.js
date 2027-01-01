/* ============================================================================
   PrepBoard — the voice
   ----------------------------------------------------------------------------
   One sentence at a time. `prepare(text)` starts fetching a sentence's audio
   at once and hands back a CLIP the scheduler can wait on, time the board by,
   and stop the instant the learner cuts in:

     const clip = voice.prepare("A kicked ball does two things at once.");
     await clip.ready;            // true when the audio is loaded (or we know we'll use the browser)
     clip.duration                // seconds — measured, or estimated until it is
     await clip.play();           // resolves when the sentence has been said (or stopped)
     clip.stop();

   ONE VOICE A LESSON. The PrepBot voice (ElevenLabs, through our own server)
   is chosen once Firebase has said who is signed in; a sentence that fails is
   said silently (caption only) rather than in a different voice, and only a
   voice that keeps failing is given up for the browser's own.
   ========================================================================== */

import { sayMaths } from "/utils/speech-maths.js";
import { local } from "./kokoro-local.js";
import { ELEVEN_VOICES } from "/utils/components/voice-avatars.js";

const API_BASE = location.port === "5500" ? "http://127.0.0.1:5000" : "";

/** Roughly how long a sentence takes to say, in seconds. */
export const estimate = (text) => 0.5 + String(text || "").split(/\s+/).filter(Boolean).length * 0.36;

/* The voices the board can speak in (ElevenLabs' Infinity voices; the server
   accepts only these). */
export const VOICES = [
  /* Kokoro: free, our own host (server/routes/tts.js /kokoro) */
  { id: "af_heart", kind: "kokoro", label: "Heart: warm, American" },
  { id: "af_bella", kind: "kokoro", label: "Bella: bright, American" },
  { id: "af_nicole", kind: "kokoro", label: "Nicole: soft, American" },
  { id: "af_sarah", kind: "kokoro", label: "Sarah: clear, American" },
  { id: "am_michael", kind: "kokoro", label: "Michael: calm, American" },
  { id: "am_fenrir", kind: "kokoro", label: "Fenrir: deep, American" },
  { id: "am_puck", kind: "kokoro", label: "Puck: lively, American" },
  { id: "bf_emma", kind: "kokoro", label: "Emma: clear, British" },
  { id: "bf_isabella", kind: "kokoro", label: "Isabella: warm, British" },
  { id: "bm_george", kind: "kokoro", label: "George: steady, British" },
  { id: "bm_fable", kind: "kokoro", label: "Fable: storyteller, British" },
  { id: "bm_lewis", kind: "kokoro", label: "Lewis: deep, British" },
  /* the free voice when there is no Kokoro host: MeloTTS on our Cloudflare worker */
  { id: "melo", kind: "melo", label: "Standard: clear, American" },
  /* "Delayed": Kokoro on a free Hugging Face Space (a shared GPU, so it can wait in a queue) */
  { id: "hf:af_heart", kind: "hf", label: "Heart: warm, American" },
  { id: "hf:af_bella", kind: "hf", label: "Bella: bright, American" },
  { id: "hf:am_michael", kind: "hf", label: "Michael: calm, American" },
  { id: "hf:bf_emma", kind: "hf", label: "Emma: clear, British" },
  { id: "hf:bm_george", kind: "hf", label: "George: steady, British" },
  { id: "hf:bm_fable", kind: "hf", label: "Fable: storyteller, British" },
  /* Kokoro in THIS browser: natural, free, a one-time download (kokoro-local.js) */
  { id: "local:af_heart", kind: "local", label: "Heart: warm, American" },
  { id: "local:af_bella", kind: "local", label: "Bella: bright, American" },
  { id: "local:am_michael", kind: "local", label: "Michael: calm, American" },
  { id: "local:bf_emma", kind: "local", label: "Emma: clear, British" },
  { id: "local:bm_george", kind: "local", label: "George: steady, British" },
  { id: "local:bm_fable", kind: "local", label: "Fable: storyteller, British" },
  /* ElevenLabs: paid, metered — Teacher Dansum's own voice first (the default), then five more,
     each a teacher's face (utils/components/voice-avatars.js) */
  ...ELEVEN_VOICES.map((v) => ({ id: v.id, label: `${v.name}: ${v.note}`, look: v.look })),
];

/* the free voices get a face too, one named after each: the same voice the same face wherever it runs */
const BG = ["#f6d6e0", "#dcebcf", "#f8e3c2", "#e2dbf3", "#d3eeea", "#cfe6ef", "#f1dccb"];
const FREE = ["heart", "bella", "nicole", "sarah", "michael", "fenrir", "puck", "emma", "isabella", "george", "fable", "lewis", "melo"];
const freeLook = (id) => { const face = id.replace(/^(hf|local):/, "").replace(/^.._/, ""); return { face, bg: BG[FREE.indexOf(face) % BG.length] }; };
const GROUP = { eleven: "Premium", kokoro: "Free", melo: "Free", local: "Free, made on this device", hf: "Free, may be delayed" };
VOICES.forEach((v) => {
  v.kind = v.kind || "eleven";
  [v.name, v.note = ""] = v.label.split(": ");
  v.look = v.look || freeLook(v.id);
  v.group = GROUP[v.kind];
  v.label = (v.kind === "eleven" ? "Premium · " : v.kind === "local" ? "Natural, on this device · " : v.kind === "hf" ? "Delayed · " : "Free · ") + v.label;
});
const kindOf = (id) => VOICES.find((v) => v.id === id)?.kind || "eleven";

export function createVoice({ auth = null, muted = false, voiceId = VOICES[0].id, onEngine = null, onSpeak = null, onQuiet = null } = {}) {
  let rate = 1; // how fast it talks (0.75 to 2)
  /* whoever is listening (the teacher's face) hears of each sentence as it starts and ends */
  const live = (clip, text) => {
    const play = clip.play.bind(clip);
    clip.text = text;
    clip.length = clip.duration; // at the usual speed: what the lips are timed by
    let from = 0, held = 0;
    const stop = clip.pause.bind(clip);
    clip.pause = (on) => {
      if (on) held ||= performance.now();
      else if (held) { from += performance.now() - held; held = 0; }
      stop(on);
    };
    clip.play = () => {
      from = performance.now();
      clip.time ||= () => (((held || performance.now()) - from) / 1000) * rate;
      onSpeak?.(clip);
      return play().finally(() => onQuiet?.(clip));
    };
    return clip;
  };
  let engine = null; // which free voice the server has: "kokoro" | "melo"
  let kokoroDown = false; // the free host is not set up (503) or keeps failing: ElevenLabs, then the browser
  let mode = muted ? "silent" : null;      // "eleven" | "browser" | "silent"
  let fails = 0;
  let deciding = null;

  async function decide() {
    if (mode) return mode;
    if (deciding) return deciding;
    deciding = (async () => {
      try {
        if (auth?.authStateReady) await Promise.race([auth.authStateReady(), new Promise((r) => setTimeout(r, 2500))]);
      } catch {}
      mode = auth?.currentUser ? "eleven" : ("speechSynthesis" in window ? "browser" : "silent");
      return mode;
    })();
    return deciding;
  }

  async function fetchEleven(text, signal) {
    const user = auth?.currentUser;
    if (!user) throw new Error("signed out");
    const token = await user.getIdToken();
    /* the free voice when it is chosen and up; the paid one otherwise */
    const free = kindOf(voiceId) !== "eleven" && !kokoroDown;
    const res = await fetch(`${API_BASE}/api/tts/${free ? "kokoro" : "elevenlabs"}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(free ? { text, voice: ["kokoro", "hf"].includes(kindOf(voiceId)) ? voiceId : "melo" } : { text, from: "board", marks: true, voiceId: kindOf(voiceId) === "eleven" ? voiceId : undefined }),
      signal,
    });
    if (!res.ok) {
      const e = new Error("tts " + res.status); e.status = res.status; e.free = free;
      if (free && (res.status === 503 || res.status === 403) && kindOf(voiceId) !== "hf") kokoroDown = true;
      throw e;
    }
    const data = await res.json();
    const src = data.url || (data.audioContent ? `data:audio/${data.audioEncoding === "WAV" ? "wav" : "mpeg"};base64,${data.audioContent}` : null);
    return { src, marks: Array.isArray(data.marks) ? data.marks.map((t) => t / 100) : null };
  }

  function silentClip(text) {
    let timer = null, done = null, left = 0, since = 0;
    const run = () => { since = performance.now(); timer = setTimeout(() => done?.(), left); };
    return live({
      kind: "silent",
      duration: estimate(text) / rate,
      ready: Promise.resolve(true),
      play() {
        return new Promise((r) => { done = r; left = this.duration * 1000; run(); });
      },
      pause(on) { clearTimeout(timer); if (on) left -= performance.now() - since; else if (done) run(); },
      stop() { clearTimeout(timer); done?.(); },
    }, sayMaths(text));
  }

  function browserClip(text) {
    const spoken = sayMaths(text);
    let done = null, safety = null;
    const clip = {
      kind: "browser",
      duration: estimate(text) / rate,
      ready: Promise.resolve(true),
      play() {
        return new Promise((resolve) => {
          done = () => { clearTimeout(safety); done = null; resolve(); };
          try {
            const u = new SpeechSynthesisUtterance(spoken);
            u.lang = "en-GB";
            u.rate = rate;
            u.onboundary = (e) => { if (e.name === "word" || !e.name) clip.onword?.(e.charIndex); };
            u.onend = () => done?.();
            u.onerror = () => done?.();
            speechSynthesis.cancel();
            speechSynthesis.speak(u);
          } catch { /* no speech: the timer still moves the lesson on */ }
          safety = setTimeout(() => done?.(), (clip.duration * 1.6 + 1.5) * 1000);
        });
      },
      pause(on) {
        clearTimeout(safety);
        try { if (on) speechSynthesis.pause(); else speechSynthesis.resume(); } catch {}
        if (!on && done) safety = setTimeout(() => done?.(), (clip.duration * 1.6 + 1.5) * 1000);
      },
      stop() { try { speechSynthesis.resume(); speechSynthesis.cancel(); } catch {} done?.(); },
    };
    return live(clip, spoken);
  }

  function elevenClip(text, getSrc = fetchEleven) {
    const ctrl = new AbortController();
    const audio = new Audio();
    audio.preload = "auto";
    let done = null, stopped = false, failed = false, quiet = null;
    const clip = {
      kind: "eleven",
      duration: estimate(text) / rate,
      failed: false,
      ready: null,
      play() {
        if (failed || stopped) { clip.failed = true; quiet = silentClip(text); return quiet.play(); }
        return new Promise((resolve) => {
          done = () => { done = null; resolve(); };
          audio.onended = () => done?.();
          audio.onerror = () => done?.();
          audio.playbackRate = rate;
          audio.play().catch(() => {
            /* autoplay blocked or broken: say it silently, the caption carries it */
            setTimeout(() => done?.(), clip.duration * 1000);
          });
        });
      },
      pause(on) {
        if (quiet) quiet.pause(on);
        else if (on) audio.pause();
        else if (done) audio.play().catch(() => done?.());
      },
      stop() {
        stopped = true;
        quiet?.stop();
        ctrl.abort();
        try { audio.pause(); audio.removeAttribute("src"); audio.load(); } catch {}
        done?.();
      },
    };
    clip.ready = (async () => {
      try {
        const got = await getSrc(sayMaths(text), ctrl.signal), src = got?.src || got;
        if (!src || stopped) throw new Error("no audio");
        audio.src = src;
        await new Promise((res, rej) => {
          audio.onloadedmetadata = res;
          audio.onerror = rej;
          setTimeout(res, 4000);
        });
        if (Number.isFinite(audio.duration) && audio.duration > 0) { clip.length = audio.duration; clip.duration = audio.duration / rate; }
        clip.src = src;
        clip.marks = got.marks || null;
        fails = 0;
        return true;
      } catch (e) {
        if (stopped) return false;
        failed = clip.failed = true;
        /* the free host is missing: the next sentence asks ElevenLabs instead */
        if (e?.free && kokoroDown) return false;
        /* the voice is not ours to use (403), or keeps failing: give it up */
        if (e?.status === 403 || e?.status === 503 || ++fails >= 3) mode = "speechSynthesis" in window ? "browser" : "silent";
        return false;
      }
    })();
    clip.time = () => audio.currentTime;
    return live(clip, sayMaths(text));
  }

  return {
    get mode() { return mode; },
    decide,
    /** Start getting a sentence ready to say. */
    prepare(text) {
      if (mode === "silent" || !text) return silentClip(text);
      /* the voice on this device: once it is loaded it needs no server and no sign-in;
         until then the free online voice speaks (and the download goes on) */
      if (kindOf(voiceId) === "local") {
        if (local.fast) return elevenClip(text, (t) => local.say(t, voiceId.slice(6)));
        local.load().catch(() => {});
      }
      if (mode === "browser") return browserClip(text);
      if (mode === "eleven") {
        const c = elevenClip(text);
        if (kindOf(voiceId) === "hf") c.patience = 25; // "Delayed": wait for the queue rather than go silent
        return c;
      }
      /* not decided yet: decide, then hand over to the chosen kind */
      let inner = null, stopped = false;
      const proxy = {
        kind: "pending",
        duration: estimate(text),
        ready: decide().then(() => {
          if (stopped) return false;
          inner = mode === "eleven" ? elevenClip(text) : mode === "browser" ? browserClip(text) : silentClip(text);
          proxy.kind = inner.kind;
          return inner.ready.then((ok) => { proxy.duration = inner.duration; return ok; });
        }),
        play() { inner ||= silentClip(text); return inner.play(); },
        pause(on) { inner?.pause(on); },
        stop() { stopped = true; inner?.stop(); },
      };
      return proxy;
    },
    mute(on) { mode = on ? "silent" : null; deciding = null; },
    /** Speak in another of the board's voices from the next sentence on. */
    setVoice(id) { if (VOICES.some((v) => v.id === id)) { voiceId = id; if (mode === "browser" && auth?.currentUser) { mode = null; deciding = null; fails = 0; } } },
    get voiceId() { return voiceId; },
    /** How fast it talks, from the next sentence on (a recording changes at once). */
    setRate(r) { rate = Math.max(0.5, Math.min(2, Number(r) || 1)); },
    get rate() { return rate; },
    get engine() { return engine; },
    /** The server says today's PrepBot-voice allowance is used: the browser's voice from now on. */
    useBrowser() {
      /* the free voice has no daily allowance: only the paid one is given up */
      if (kindOf(voiceId) !== "eleven" && !kokoroDown) return;
      if (mode !== "silent") mode = "speechSynthesis" in window ? "browser" : "silent";
    },
    /** Wake the free voice's host as the page opens (it may be asleep). */
    async wake() {
      try {
        if (auth?.authStateReady) await Promise.race([auth.authStateReady(), new Promise((r) => setTimeout(r, 4000))]);
        const user = auth?.currentUser;
        if (!user) return;
        const r = await fetch(`${API_BASE}/api/tts/kokoro/wake`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        const j = await r.json().catch(() => ({}));
        if (j.configured === false) kokoroDown = true;
        engine = j.engine || null;
        onEngine?.(engine, !!j.hf);
      } catch {}
    },
  };
}
