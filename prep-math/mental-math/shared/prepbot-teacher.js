/* ============================================================================
   Shared PrepBot teaching mascot
   ----------------------------------------------------------------------------
   The narrating "teacher" character used by scripted lesson pages (Mental
   Math × 11, Cartesian Art, …): an avatar with blinking eyes + a talking
   mouth, a speech/thinking bubble that types out narration, a silent "beep"
   rhythm or a real spoken voice, idle bounce/slide/spin impulses between
   lines, and a small hover/tap menu (ask the real site chat / voice toggle /
   sleep / poke). Each page owns its OWN lesson content — what to say and
   when, and what its steps actually animate — this module only owns the
   character itself.

   Expects the page's markup to already contain the `.mm-prepbot` structure
   (bubble + avatar-wrap + avatar — see prepbot-teacher.css) and to import
   that stylesheet. `gsap` is set as a plain property (not a constructor
   requirement) so a page can build the DOM-only parts of the bot (icon,
   menu, hover reveal) immediately, before its own async GSAP import
   resolves — exactly mirroring how times-eleven's scene.js used to boot.
   ========================================================================== */

import {
  ICON_ASK, ICON_SLEEP, ICON_WAKE, ICON_WIGGLE,
  ICON_TALK_MODE, ICON_BEEP_MODE, ICON_PREPBOT, MOUTH_SHAPES, ICON_MUTE_MODE } from "./icons.js";
import { sayMaths } from "/utils/speech-maths.js";
import { getVoiceKey } from "/utils/components/voice-avatars.js";

// Same pastel set as --pp-note-bg (components.css) — the bubble cycles
// through these so it reads as "multicoloured" rather than a single card.
const BUBBLE_COLORS = ["#fff3a8", "#e8c8ff", "#c8f0c0", "#bfe3ff", "#ffd7a3", "#b8ece2"];

function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

export class PrepbotTeacher {
  /**
   * @param {object} opts
   * @param {HTMLElement} opts.root - the `.mm-prepbot` container
   * @param {HTMLElement} [opts.boundsEl] - container the idle "slide across" impulse
   *   travels within (defaults to root's offsetParent, else document.body)
   * @param {object} [opts.auth] - Firebase auth, for the premium ElevenLabs voice.
   *   Omit to always use the free Web Speech API / silent beep rhythm.
   * @param {object} [opts.menu] - optional menu button elements: { ask, voice, sleep, poke }.
   *   Omit any of them to skip wiring that button (the page's markup just leaves it out).
   * @param {string[]} [opts.skipKeys] - letters this page already uses for something
   *   else (e.g. ["t"]), which the tutor then leaves alone.
   */
  constructor({ root, boundsEl, auth, menu = {}, skipKeys = [] } = {}) {
    this.skipKeys = skipKeys.map((k) => String(k).toLowerCase());
    this.root = root;
    this.boundsEl = boundsEl || root?.offsetParent || document.body;
    this.auth = auth || null;
    this.gsap = null; // set once the page's own async GSAP import resolves

    this.bubble = root?.querySelector(".mm-prepbot-bubble") || null;
    this.text = this.bubble?.querySelector("p, [data-bot-text]") || null;
    /* THE BUBBLE IS OFF UNLESS IT IS ASKED FOR. PrepBot talks; the written
       copy of what it is saying is a caption, and a caption over the page the
       learner is working on is in the way. T turns it on (and the choice is
       remembered), and `speak` turns it on by itself when there is no voice —
       muted, the words are all there is, and leaving a learner with neither
       would be worse than a bubble in the way.
       It also starts hidden within that: an empty bubble beside the avatar is
       a label with nothing on it. */
    this.quiet = true;
    try { if (localStorage.getItem("prepbot-bubble") === "on") this.quiet = false; } catch { /* private mode */ }
    this.root?.classList.toggle("mm-prepbot--quiet", this.quiet);
    this.bubble?.classList.add("mm-prepbot-bubble--hidden");
    this.avatarWrap = root?.querySelector(".mm-prepbot-avatar-wrap") || null;
    this.avatar = root?.querySelector(".mm-prepbot-avatar") || null;
    if (this.avatar) this.avatar.innerHTML = ICON_PREPBOT;
    this.eyes = this.avatar?.querySelectorAll(".mm-bot-eye") || [];
    this.mouth = this.avatar?.querySelector(".mm-bot-mouth") || null;

    // PrepBot either SPEAKS or is MUTE (the words are still written in the bubble, at a reading pace).
    // Speaking is how it starts; a learner who has muted it stays muted on every page.
    this.voiceMode = "talk"; // 'talk' | 'mute'
    try { if (localStorage.getItem("prepbot-voice") === "mute") this.voiceMode = "mute"; } catch { /* private mode */ }
    this.asleep = false;
    this.isTalking = false;
    this.idleTimer = null;
    this.audioCtx = null;
    this.elevenLabsAvailable = true;
    this.elevenLabsCache = new Map();
    this.lineContext = new Map();   // spoken line -> { prev, next }: what is said either side of it (films)
    window.addEventListener("pp-voice-change", (e) => { this._voiceKey = e.detail?.id || null; });
    this.typeTimer = null;
    this.rhythmTimer = null;
    this.boundaryFallbackTimer = null;
    this.talkSafetyTimer = null;
    this.mouthTimer = null;
    this.audioEl = null;      // the spoken line that is playing now: only ever one
    this.lineToken = 0;       // every line said (and every stop) makes a new one; a voice that is not the latest is dumb
    this.impulse = null;      // the idle bounce / slide / spin that is running now
    this.narrationToken = 0;
    this.narrationDone = Promise.resolve();
    this.currentTalkPromise = Promise.resolve();
    this.currentTalkResolve = null;
    this._autoColorTick = 0;

    const unlock = () => this._unlockAudio();
    document.addEventListener("pointerdown", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });

    this._wireMenu(menu);
    this._wireAvatarToggle();
    this._wireKeys(menu);
  }

  /* ── audio ─────────────────────────────────────────────────────────────── */
  _unlockAudio() {
    if (!this.audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.audioCtx = new AC();
    }
    this.audioCtx?.resume?.();
  }

  // A short, chirpy blip — not speech, just a rhythmic "talking" beep in the
  // same spirit as old-school dialogue-box games. Pitch wobbles a little per
  // beep so a run of them doesn't sound like a single held tone.
  _beep() {
    const ctx = this.audioCtx;
    if (!ctx || ctx.state !== "running") return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 480 + Math.random() * 160;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.11);
  }

  /* ── body vs. face: body (squeeze-bounce/slide/spin) only plays between
     lines as one-shot idle impulses; face (eyes+mouth) only plays WHILE
     talking, word by word. ──────────────────────────────────────────────── */
  _stopBody() {
    const { gsap, avatar, root } = this;
    if (!gsap) return;
    this.impulse?.kill();
    this.impulse = null;
    if (this.bubble) gsap.set(this.bubble, { opacity: 1 });
    gsap.killTweensOf(avatar);
    gsap.killTweensOf(root);
    gsap.set(avatar, { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 });
    gsap.set(root, { x: 0 });
  }

  // "Bounce like a fluffy ball": squash in anticipation, stretch into a big
  // jump, squash again on landing, then a couple of smaller settling bounces.
  _squeezeBounce() {
    const { gsap, avatar } = this;
    return gsap
      .timeline()
      .to(avatar, { scaleX: 1.25, scaleY: 0.72, duration: 0.12, ease: "power1.out" })
      .to(avatar, { scaleX: 0.82, scaleY: 1.3, y: -22, duration: 0.18, ease: "power2.out" })
      .to(avatar, { scaleX: 1.12, scaleY: 0.9, y: 0, duration: 0.16, ease: "power1.in" })
      .to(avatar, { scaleX: 0.95, scaleY: 1.08, y: -8, duration: 0.13, ease: "power2.out" })
      .to(avatar, { scaleX: 1, scaleY: 1, y: 0, duration: 0.18, ease: "bounce.out" });
  }

  // Walks the whole avatar+bubble group from its home corner to the other
  // side of its bounding container and back.
  _slideAcross() {
    const { gsap, root, boundsEl } = this;
    const travel = -(boundsEl.clientWidth - root.offsetWidth - 14);
    if (travel >= 0) return gsap.timeline(); // container too narrow to bother
    return gsap
      .timeline()
      .to(root, { x: travel, duration: 1.1, ease: "power1.inOut" })
      .to(root, { x: 0, duration: 1.1, ease: "power1.inOut", delay: 0.5 });
  }

  // A quick cartoon spin-hop, mixed in as a rarer third flavour of impulse.
  _spinHop() {
    const { gsap, avatar } = this;
    return gsap
      .timeline()
      .fromTo(avatar, { rotation: 0 }, { rotation: 360, y: -10, duration: 0.5, ease: "back.out(2)" })
      .to(avatar, { y: 0, duration: 0.25 })
      .set(avatar, { rotation: 0 });
  }

  // The bubble reads oddly floating next to a bouncing/sliding character —
  // fade it out before the impulse plays and back in once it's done.
  _runImpulse(fn) {
    const { gsap, bubble } = this;
    const tl = gsap.timeline();
    if (bubble) tl.to(bubble, { opacity: 0, duration: 0.15 });
    tl.add(fn.call(this));
    if (bubble) tl.to(bubble, { opacity: 1, duration: 0.2 });
    return tl;
  }

  _randomImpulse() {
    const impulses = [this._squeezeBounce, this._squeezeBounce, this._slideAcross, this._spinHop];
    return impulses[Math.floor(Math.random() * impulses.length)];
  }

  // Idle scheduler: waits a random beat, and — only if nobody's talking and
  // PrepBot isn't asleep — fires one random impulse, then schedules the next
  // check. Never loops continuously on its own; each impulse is a one-shot.
  scheduleIdle() {
    if (!this.gsap) return; // no GSAP yet — the page will re-call this once it's loaded
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      if (this._mayFidget()) this.impulse = this._runImpulse(this._randomImpulse());
      this.scheduleIdle();
    }, 1800 + Math.random() * 2200);
  }

  // One impulse at a time, and none while the page is out of sight. A hidden
  // tab still runs its timers but not its animation frames, so impulses would
  // pile up unplayed and all go off together on coming back — leaving the
  // head squashed, flipped or turned on its side.
  _mayFidget() {
    return !this.isTalking && !this.asleep && !document.hidden && !this.impulse?.isActive();
  }

  stopIdle() { clearTimeout(this.idleTimer); }

  /** Fire one random idle impulse on demand (the "poke"/"wiggle" action). */
  poke() {
    if (this.asleep || !this.gsap || !this._mayFidget()) return;
    this.impulse = this._runImpulse(this._randomImpulse());
  }

  /** Toggle sleep: stops idle impulses and closes the eyes (or resumes both). */
  /** Asleep, PrepBot does NOTHING: it says nothing, shows no bubble, makes no move. It only
   *  breathes and snores (a "z z z" over its head, and a soft snore when sound is on). Anything
   *  said to it while it sleeps is simply not said: speak() comes straight back. It wakes when
   *  it is told to (its Sleep key, S) or when it is ASKED for something — A, M, a lesson started. */
  sleep(on) {
    on = Boolean(on);
    if (on === this.asleep) return;
    this.asleep = on;
    this.root?.classList.toggle("mm-prepbot--asleep", on);
    this._syncSleepBtn();
    if (on) {
      this.stop();                               // whatever it was saying, it stops
      this.hide();
      if (this.text) this.text.textContent = "";
      this.avatarWrap?.classList.remove("is-menu-open");
      clearTimeout(this.idleTimer);
      this._stopBody();
      if (this.gsap) {
        this.gsap.killTweensOf(this.avatar);
        this.gsap.killTweensOf(this.root);
        this.gsap.set(this.avatar, { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 });
        this.gsap.set(this.root, { x: 0 });
        if (this.eyes.length) this.gsap.set(this.eyes, { clearProps: "transform" });   // the CSS closes them
      }
      if (this.avatarWrap && !this.zzz) {
        this.zzz = document.createElement("span");
        this.zzz.className = "mm-prepbot-zzz";
        this.zzz.setAttribute("aria-hidden", "true");
        this.zzz.innerHTML = "<i>z</i><i>z</i><i>z</i>";
        this.avatarWrap.appendChild(this.zzz);
      }
      this._snoreTimer = setInterval(() => this._snore(), 3600);
      this._snore();
    } else {
      clearInterval(this._snoreTimer);
      this._snoreTimer = null;
      this.zzz?.remove();
      this.zzz = null;
      if (this.gsap && this.eyes.length) this.gsap.set(this.eyes, { scaleY: 1 });
      this.scheduleIdle();
    }
  }
  wake() { this.sleep(false); }
  _syncSleepBtn() {
    const b = this._sleepBtn;
    if (!b) return;
    b.title = `${this.asleep ? "Wake" : "Sleep"} (S)`;
    b.innerHTML = this.asleep ? ICON_WAKE : ICON_SLEEP;
  }
  /** One snore: a low rattle on the breath in, a faint whistle on the breath out. Quiet, and only if the page has sound. */
  _snore() {
    const ctx = this.audioCtx;
    if (!this.asleep || !ctx || ctx.state !== "running" || document.hidden) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(58, now);
    osc.frequency.linearRampToValueAtTime(74, now + 0.6);
    osc.frequency.linearRampToValueAtTime(52, now + 1.2);
    lp.type = "lowpass";
    lp.frequency.value = 240;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.045, now + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    osc.connect(lp).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.3);
    const wh = ctx.createOscillator(), g2 = ctx.createGain();
    wh.type = "sine";
    wh.frequency.setValueAtTime(620, now + 1.6);
    wh.frequency.exponentialRampToValueAtTime(380, now + 2.5);
    g2.gain.setValueAtTime(0.0001, now + 1.6);
    g2.gain.exponentialRampToValueAtTime(0.012, now + 1.9);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
    wh.connect(g2).connect(ctx.destination);
    wh.start(now + 1.6);
    wh.stop(now + 2.7);
  }

  // A quick blink every few beats, shared by all three "talking" paths.
  _maybeBlink(counter) {
    if (this.gsap && this.eyes.length && counter % 5 === 0) {
      this.gsap.to(this.eyes, { scaleY: 0.15, duration: 0.06, yoyo: true, repeat: 1 });
    }
  }

  /* ── voice ─────────────────────────────────────────────────────────────── */
  // Tries the premium ElevenLabs voice (server-side proxy, login-gated —
  // see server/routes/tts.js) and returns a data: URL, or null on any
  // failure (no auth wired up, not logged in, key unset, network error,
  // etc.) so the caller falls back to the free Web Speech API.
  /* ONE VOICE PER LESSON. Firebase restores a signed-in session a moment
     AFTER the page is up, so `currentUser` is null for the first line or two
     of a film — which used to mean the lesson opened in the browser's voice
     and changed to the premium one partway through, mid-explanation. Waiting
     for auth to settle before deciding is the whole fix; it resolves at once
     on every line after the first. */
  _authReady() {
    if (!this.auth) return Promise.resolve(null);
    if (!this._authWait) {
      this._authWait = (async () => {
        try {
          if (typeof this.auth.authStateReady === "function") await this.auth.authStateReady();
          else if (!this.auth.currentUser && typeof this.auth.onAuthStateChanged === "function") {
            await new Promise((done) => {
              const stop = this.auth.onAuthStateChanged(() => { stop?.(); done(); });
              /* never hang a lesson on an auth that is not coming */
              setTimeout(() => { stop?.(); done(); }, 2500);
            });
          }
        } catch { /* no session to wait for */ }
        return this.auth.currentUser || null;
      })();
    }
    return this._authWait;
  }

  /** A line's key for kept audio: its words and the words either side (cyrb53, hex). */
  keyOf(spoken, bare = false) {
    /* `bare`: a line said the same way in EVERY film (the outro) is keyed by its words alone */
    const ctx = bare ? {} : (this.lineContext?.get(spoken) || {});
    const str = `${ctx.prev || ""}\u0001${spoken}\u0001${ctx.next || ""}`;
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
  }

  async _tryElevenLabs(text, { fresh = false } = {}) {
    /* KEPT AUDIO FIRST: a film the admin kept plays its own recordings, for everybody, signed in or not.
       `fresh` asks for a NEW take of the line (the admin re-recording one they did not like). */
    /* A SHARED LINE (the outro, the "another one?" line) has ONE recording for every film */
    if (!fresh && this.sharedLines?.has(text)) {
      const k = this.keyOf(text, true);
      if (this.sharedKept?.has(k)) return this.sharedKept.get(k);
    }
    if (this.kept?.size && !fresh) {
      const k = this.keyOf(text);
      if (this.kept.has(k)) return this.kept.get(k);
    }
    /* A FILM BEING RENDERED TO A VIDEO FILE (scripts/render-film): the renderer supplies every line
       not kept, in the lesson voice, with the lines either side as context. Absent: nothing changes. */
    if (typeof window !== "undefined" && typeof window.__ppRenderVoice === "function") {
      const c = this.lineContext.get(text) || {};
      try { const u = await window.__ppRenderVoice(text, c.prev || "", c.next || ""); if (u) return u; } catch { /* fall through */ }
    }
    if (!this.elevenLabsAvailable || !this.auth) return null;
    /* the voice the learner chose (Teacher Dansum's own by default): one voice all lesson,
       so it is read once, when the first line is said */
    if (!this._voiceKey) this._voiceKey = getVoiceKey();
    const voiceId = this._voiceKey;
    const ctx = this.lineContext.get(text) || {};
    const memo = `${voiceId}|${ctx.prev || ""}|${text}|${ctx.next || ""}`;
    if (this.elevenLabsCache.has(memo) && !fresh) return this.elevenLabsCache.get(memo);
    const user = await this._authReady();
    if (!user) return null;
    const ask = async () => {
      const token = await user.getIdToken();
      const res = await fetch("/api/tts/elevenlabs", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        /* a lesson line asks for the expressive model: a teacher, not a reader */
        body: JSON.stringify({ text, voiceId, ...(this.lessonVoice ? { from: "lesson", previousText: ctx.prev, nextText: ctx.next } : {}) }),
      });
      if (!res.ok) {
        this.elevenLabsAvailable = false; // persistent server-side verdict for this session
        return null;
      }
      const data = await res.json();
      return data.url || (data.audioContent ? `data:audio/mp3;base64,${data.audioContent}` : null);
    };
    try {
      let url = null;
      try {
        url = await ask();
      } catch {
        /* A DROPPED REQUEST MUST NOT CHANGE THE VOICE. One flaky line used to
           be spoken by the browser while the rest of the lesson was spoken by
           the premium voice, which is far more jarring than a short wait. */
        if (!this.elevenLabsAvailable) return null;
        url = await ask();
      }
      if (url) this.elevenLabsCache.set(memo, url); // never re-fetch this line this session
      /* a line just recorded by the voice service: the TV keeps it (admin), so watching IS saving */
      if (url) try { this.onFresh?.(text, url); } catch { /* the line is still said */ }
      return url;
    } catch {
      return null; // transient twice over — something has to say the line
    }
  }

  // "Talk" mode: actually speak the line aloud. Prefers ElevenLabs (nicer
  // voice); falls back to the browser's built-in Web Speech API (audible
  // this time, unlike the silent timing-only use of it in beep mode).
  async _talkAloud(text, finish, { typeTo, typeOver, alive }) {
    const total = text.length;
    const wordCount = Math.max(1, text.trim().split(/\s+/).length);
    /* WHAT IS WRITTEN AND WHAT IS SAID ARE NOT THE SAME STRING. The bubble
       shows "x²"; no engine can read that, so the voice is given "x squared"
       instead (utils/speech-maths.js). Only the speaking is changed — the
       child still sees the maths written as maths. */
    const spoken = sayMaths(text);
    const dataUrl = await this._tryElevenLabs(spoken);
    if (!alive()) return;      // the learner has moved on while the voice was being fetched: say nothing
    if (dataUrl) {
      let shapeCursor = 0;
      let beatCount = 0;
      const audioEl = new Audio(dataUrl);
      this.audioEl = audioEl;
      audioEl.addEventListener("loadedmetadata", () => {
        if (!alive()) return;
        const stepMs = Math.max(90, (audioEl.duration * 1000) / (wordCount * 2));
        this.mouthTimer = setInterval(() => {
          beatCount += 1;
          shapeCursor = 1 + (shapeCursor % (MOUTH_SHAPES.length - 1));
          this.mouth?.setAttribute("d", MOUTH_SHAPES[shapeCursor]);
          this._maybeBlink(beatCount);
        }, stepMs);
        /* the words are written as far as the voice has got */
        clearInterval(this.typeTimer);
        this.typeTimer = setInterval(() => typeTo(total * (audioEl.currentTime / (audioEl.duration || 1)) + 2), 40);
      });
      const done = () => { if (!alive()) return; clearInterval(this.mouthTimer); finish(); };
      /* the renderer lays this very file on the soundtrack, at the moment it starts */
      if (typeof window !== "undefined" && typeof window.__ppRenderSaid === "function") {
        audioEl.addEventListener("playing", () => { try { window.__ppRenderSaid(dataUrl, Date.now()); } catch { /* not rendering */ } }, { once: true });
      }
      audioEl.addEventListener("ended", done);
      audioEl.addEventListener("error", done);
      audioEl.play().catch(done);
      return;
    }

    if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
      const utter = new SpeechSynthesisUtterance(spoken);
      let shapeCursor = 0;
      let beatCount = 0;
      let gotBoundary = false;
      /* A boundary tells us how far along the SPOKEN line the voice has got,
         and when the spoken line is not the written one those offsets land in
         the wrong place — so the writing goes at a reading pace instead, the
         same as it does for a voice that reports no boundaries at all. */
      const sameWords = spoken === text;
      if (!sameWords) typeOver(wordCount * 380);
      utter.onboundary = (e) => {
        if (!alive()) return;
        gotBoundary = true;
        beatCount += 1;
        shapeCursor = 1 + (shapeCursor % (MOUTH_SHAPES.length - 1));
        this.mouth?.setAttribute("d", MOUTH_SHAPES[shapeCursor]);
        this._maybeBlink(beatCount);
        if (!sameWords) return;
        /* the word being said is written as it is said */
        const end = text.indexOf(" ", (e.charIndex || 0) + 1);
        typeTo(end < 0 ? total : end);
      };
      utter.onend = finish;
      utter.onerror = finish;
      speechSynthesis.speak(utter);
      /* a voice that reports no word boundaries: write at a reading pace instead */
      this.boundaryFallbackTimer = setTimeout(() => { if (alive() && !gotBoundary) typeOver(wordCount * 380); }, 700);
      this.talkSafetyTimer = setTimeout(finish, wordCount * 500 + 1500);
    } else {
      typeOver(wordCount * 300);
      finish();
    }
  }

  // MUTE: nothing is heard. The mouth and the writing are timed by *silently*
  // invoking the Web Speech API (volume 0) and reacting to its per-word
  // boundary events — an estimate of how long the line would take to say,
  // without it actually reading out. Falls back to a fixed ~2-beats/word
  // rhythm if boundary events aren't supported (common on some voices).
  _beepRhythm(text, finish, { typeOver }) {
    const wordCount = Math.max(1, text.trim().split(/\s+/).length);
    const estMs = wordCount * 380 + 300;
    typeOver(estMs - 150);      // the words are written at the pace the beeps "say" them
    const startedAt = Date.now();
    let shapeCursor = 0;
    let beatCount = 0;
    const beat = () => {
      beatCount += 1;
      shapeCursor = 1 + (shapeCursor % (MOUTH_SHAPES.length - 1));
      this.mouth?.setAttribute("d", MOUTH_SHAPES[shapeCursor]);      // (muted: the mouth moves and nothing is heard)
      this._maybeBlink(beatCount);
    };

    // A muted utterance has no audio to actually render, so some browsers
    // race through it and fire onboundary/onend far faster than a real
    // reading pace would — never let that rush the line along. Treat estMs
    // as a floor as well as a ceiling.
    const finishNoEarlierThanEstimate = () => {
      const remaining = estMs - (Date.now() - startedAt);
      if (remaining > 0) this.talkSafetyTimer = setTimeout(finish, remaining);
      else finish();
    };

    let gotBoundary = false;
    if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
      const utter = new SpeechSynthesisUtterance(text);
      utter.volume = 0; // timing only — beeps are the only audible thing
      utter.onboundary = () => { gotBoundary = true; beat(); };
      utter.onend = finishNoEarlierThanEstimate;
      utter.onerror = finishNoEarlierThanEstimate;
      speechSynthesis.speak(utter);
    }

    this.boundaryFallbackTimer = setTimeout(() => {
      if (gotBoundary) return;
      let count = 0;
      const beats = wordCount * 2;
      this.rhythmTimer = setInterval(() => {
        count += 1;
        beat();
        if (count >= beats) {
          clearInterval(this.rhythmTimer);
          finish();
        }
      }, 195);
    }, 350);

    this.talkSafetyTimer = setTimeout(finish, estMs + 500);
  }

  // One clock: the bubble TEXT is written at the pace the line is SAID —
  // as far as the recorded voice has played, word by word as the browser's
  // voice reports them, or evenly over the beeps. The line counts as "done"
  // once the voice has finished (the text is then all there).
  _speakLine(text) {
    this.isTalking = true;
    this._stopBody();
    this._silence();
    const mine = ++this.lineToken;
    const alive = () => mine === this.lineToken;
    this.currentTalkResolve?.();
    this.currentTalkPromise = new Promise((resolve) => { this.currentTalkResolve = resolve; });

    if (this.text) this.text.textContent = "";
    this.mouth?.setAttribute("d", MOUTH_SHAPES[0]);

    const total = text.length;
    let shown = 0;
    let finished = false;
    const finish = () => {
      if (finished || !alive()) return;
      finished = true;
      clearInterval(this.typeTimer);
      clearInterval(this.rhythmTimer);
      clearInterval(this.mouthTimer);
      clearTimeout(this.boundaryFallbackTimer);
      clearTimeout(this.talkSafetyTimer);
      if (this.text) this.text.textContent = text;
      this.mouth?.setAttribute("d", MOUTH_SHAPES[0]);
      this.isTalking = false;
      this.currentTalkResolve?.();
    };
    /** the text is written as far as its n-th character (never taken back) */
    const typeTo = (n) => {
      if (!alive() || finished) return;
      const to = Math.max(shown, Math.min(total, Math.round(n)));
      if (to === shown) return;
      shown = to;
      if (this.text) this.text.textContent = text.slice(0, to);
    };
    /** the rest of the text is written evenly over `ms` */
    const typeOver = (ms) => {
      clearInterval(this.typeTimer);
      const from = shown, t0 = performance.now();
      this.typeTimer = setInterval(() => typeTo(from + (total - from) * Math.min(1, (performance.now() - t0) / Math.max(1, ms))), 30);
    };

    const tools = { typeTo, typeOver, alive };
    if (this.voiceMode === "talk") this._talkAloud(text, finish, tools);
    else this._beepRhythm(text, finish, tools);
  }

  // Every sound and every clock of the line being said is stopped: the
  // recorded voice (an <audio> the browser would otherwise play to its end,
  // over the top of the next one), the browser's own voice, and the timers.
  _silence() {
    clearInterval(this.typeTimer);
    clearInterval(this.rhythmTimer);
    clearInterval(this.mouthTimer);
    clearTimeout(this.boundaryFallbackTimer);
    clearTimeout(this.talkSafetyTimer);
    if (this.audioEl) { try { this.audioEl.pause(); this.audioEl.removeAttribute("src"); this.audioEl.load?.(); } catch { /* already gone */ } this.audioEl = null; }
    if (window.speechSynthesis) speechSynthesis.cancel();
  }

  /** Fetch a line's voice now, so it starts the moment it is needed (no-op when muted or on the browser voice).
      Resolves when the audio is ready, or false. */
  /** A film tells the teacher what is said either side of a line, so it is spoken as part of the talk. */
  setLineContext(text, prev = "", next = "") {
    if (text) this.lineContext.set(sayMaths(text), { prev: prev ? sayMaths(prev) : "", next: next ? sayMaths(next) : "" });
  }

  prepare(text) {
    if (this.voiceMode === "talk" && text && this.kept?.size && this.kept.has(this.keyOf(sayMaths(text)))) return Promise.resolve(true);
    /* nothing to fetch for the browser's own voice: never hold a step up for it */
    if (this.voiceMode !== "talk" || !text || !this.elevenLabsAvailable || !this.auth?.currentUser) return Promise.resolve(false);
    return this._tryElevenLabs(sayMaths(text)).then((u) => !!u).catch(() => false);
  }

  _speakLineAsync(text) {
    this._speakLine(text);
    return this.currentTalkPromise;
  }

  /** Narrate one or more bubbles in sequence: a plain string, or an array of
   *  {text, mode} ("speech" | "thinking"). Resolves once every line has
   *  finished. A fresh call supersedes any still-running sequence, so stale
   *  bubbles stop cleanly (e.g. the learner stepped on before PrepBot
   *  finished). `colorSeed` (optional) pins the per-line bubble colour cycle
   *  to a caller-tracked index (e.g. a lesson step number) instead of the
   *  teacher's own running tally. */
  speak(lines, { colorSeed } = {}) {
    // asleep, nothing is said: whoever is waiting for the line to end is let go at once
    if (this.asleep) { this.narrationToken++; this.narrationDone = Promise.resolve(); return this.narrationDone; }
    const list = Array.isArray(lines) ? lines : [{ text: lines, mode: "speech" }];
    const token = ++this.narrationToken;
    let resolveDone;
    this.narrationDone = new Promise((r) => { resolveDone = r; });
    (async () => {
      for (let j = 0; j < list.length; j++) {
        if (token !== this.narrationToken) break;
        const line = list[j];
        const seed = colorSeed !== undefined ? colorSeed : this._autoColorTick++;
        /* with no voice, the bubble is the only way the line is delivered */
        this.root?.classList.toggle("mm-prepbot--quiet", this.quiet && !this._mustWrite());
        if (this.bubble) {
          this.bubble.style.setProperty("--bubble-bg", BUBBLE_COLORS[(seed + j) % BUBBLE_COLORS.length]);
          this.bubble.classList.toggle("mm-prepbot-bubble--speech", line.mode !== "thinking");
          this.bubble.classList.toggle("mm-prepbot-bubble--thinking", line.mode === "thinking");
        }
        await this._speakLineAsync(line.text);
        if (token !== this.narrationToken) break;
        if (j < list.length - 1) await delay(220);
      }
      resolveDone();
    })();
    return this.narrationDone;
  }

  /** Cancel any in-flight narration immediately (does not resolve the
   *  in-flight speak() promise — start a fresh speak() call instead). */
  stop() {
    this.narrationToken++;
    this.lineToken++;
    this._silence();
    this.mouth?.setAttribute("d", MOUTH_SHAPES[0]);
    this.isTalking = false;
  }

  show() { if (!this.asleep) this.bubble?.classList.remove("mm-prepbot-bubble--hidden"); }
  hide() { this.bubble?.classList.add("mm-prepbot-bubble--hidden"); }

  /* ── ask ───────────────────────────────────────────────────────────────── */
  /** The site's real PrepBot chat, as a SMALL window beside this PrepBot (never
      the big side window). A page that did not load the chat itself gets it
      now, without the chat's own launcher: here PrepBot is the launcher. */
  async openChat() {
    this.wake();                 // it has been asked for something
    if (!window.PrepBot) {
      document.documentElement.classList.add("pb-no-fab");
      try { await import("/utils/prepbot/prepbot.js"); } catch { return; }
    }
    if (!window.PrepBot) return;
    // The chat's answers are said by THIS PrepBot, in the voice it teaches in.
    const page = (window.__prepbotPage = window.__prepbotPage || {});
    if (!page.say) page.say = (text) => this.sayReply(text);
    this.hide();
    window.PrepBot.open({ compact: true, anchor: this.avatarWrap || this.root });
  }

  /** Give this tutor the run of its page: what it knows, and what it can do.
   *    title     how the chat names the page ("the Polygon Angles explorer")
   *    context   () => text: what is on the page right now
   *    intro     a sentence or two for the AI about teaching here
   *    commands  { verb: { use, does, run(args), direct? } }
   *              `use` is how the command is written ("sides <3-12>"), `does`
   *              what it does. `run` carries it out and returns nothing, or a
   *              sentence saying why it could not. `direct: true` lets a
   *              learner's own plain order ("sides 8") run without the AI.
   *  The chat (utils/prepbot) puts the commands in the AI's instructions, takes
   *  the [DO: a; b] line out of its reply and hands it to `act` here. */
  control({ title, context, intro = "", commands = {} } = {}) {
    const verbs = Object.keys(commands).sort((a, b) => b.length - a.length);
    const verbOf = (text) => { const low = text.toLowerCase(); return verbs.find((v) => low === v || low.startsWith(`${v} `)); };
    const page = (window.__prepbotPage = window.__prepbotPage || {});
    if (title) page.title = title;
    if (context) page.context = context;
    Object.defineProperty(page, "actions", {
      configurable: true,
      get: () => `${intro} Commands: ${Object.values(commands).map((c) => `${c.use} (${c.does})`).join(" | ")}.`.trim(),
    });
    page.act = async (list) => {
      const notes = [];
      for (const raw of [].concat(list).slice(0, 16)) {
        const text = String(raw).trim();
        const verb = verbOf(text);
        if (!verb) { notes.push(`I do not know how to "${text}".`); continue; }
        try { const note = await commands[verb].run(text.slice(verb.length).trim()); if (note) notes.push(note); }
        catch { notes.push(`I could not ${text}.`); }
      }
      return notes.join(" ");
    };
    const mine = page.handle;
    page.handle = async (text) => {
      if (mine) { const own = await mine(text); if (own) return own; }
      if (/\?\s*$/.test(text)) return null;
      const plain = String(text).replace(/^\s*(?:please\s+|prepbot,?\s+|can you\s+|could you\s+|now\s+)*/i, "").replace(/[.!]+\s*$/, "").trim();
      const verb = verbOf(plain);
      if (!verb || !commands[verb].direct) return null;
      let note = "no";
      try { note = await commands[verb].run(plain.slice(verb.length).trim()); } catch { /* the AI's, then */ }
      return note ? null : "Done. Tell me what you notice.";
    };
    if (!page.say) page.say = (text) => this.sayReply(text);
    return page;
  }

  /** M: open the small window and listen. What is heard is sent as the question. */
  async listen() {
    await this.openChat();
    window.PrepBot?.listen?.();
  }

  /** Say a chat reply aloud: plain words (no maths markup), and not a whole essay. */
  sayReply(text) {
    let plain = String(text || "")
      .replace(/\\[()[\]]/g, " ").replace(/\$\$?/g, " ").replace(/[*_`#>]+/g, "").replace(/\s+/g, " ").trim();
    if (!plain) return;
    if (plain.length > 360) {
      const cut = plain.slice(0, 360);
      const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
      plain = end > 120 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
    }
    this.speak([{ text: plain, mode: "speech" }]);
  }

  /** T: put the speech bubble away, or bring it back. The voice carries on either way. */
  toggleBubble(force) {
    this.quiet = force !== undefined ? Boolean(force) : !this.quiet;
    this.root?.classList.toggle("mm-prepbot--quiet", this.quiet);
    try { localStorage.setItem("prepbot-bubble", this.quiet ? "off" : "on"); } catch { /* not kept */ }
    if (!this.quiet) this.show();
    /* the TV's subtitle key and a tour's caption bar follow the same choice */
    try { window.dispatchEvent(new CustomEvent("prepbot-bubble", { detail: { on: !this.quiet } })); } catch { /* old browser */ }
  }

  /** Whether the words have to be written: muted, they are all there is. */
  _mustWrite() { return this.voiceMode === "mute"; }

  /** The keys, as a line PrepBot can say when it introduces itself. */
  keysLine() {
    const skip = this.skipKeys || [];
    const parts = [];
    if (!skip.includes("a")) parts.push("A to ask me anything");
    if (!skip.includes("m")) parts.push("M to talk to me");
    if (!skip.includes("t")) parts.push("T to hide or show my words");
    return parts.length ? `Press ${parts.join(", ").replace(/, ([^,]*)$/, parts.length > 1 ? " and $1" : ", $1")}.` : "";
  }

  /* ── menu ──────────────────────────────────────────────────────────────── */
  // Bare-glyph hover menu: "Ask" opens the site's real, AI-backed PrepBot
  // chat (utils/prepbot/prepbot.js) — the bubble/thinking narration above is
  // scripted and free, only this button ever reaches the model. "Voice"
  // toggles beep vs talk. "Sleep" stops idle impulses. "Poke"/"Wiggle" fires
  // one impulse on demand.
  _wireMenu({ ask, voice, sleep, poke } = {}) {
    if (ask) {
      ask.innerHTML = ICON_ASK;
      ask.addEventListener("click", () => this.openChat());
    }
    if (voice) {
      // (the key shows what pressing it switches TO)
      const dress = () => {
        const muted = this.voiceMode === "mute";
        voice.innerHTML = muted ? ICON_TALK_MODE : ICON_MUTE_MODE;
        voice.title = `${muted ? "Speak" : "Mute"} (V)`;
        voice.setAttribute("aria-label", muted ? "PrepBot is muted. Let it speak" : "PrepBot is speaking. Mute it");
        voice.setAttribute("aria-pressed", String(muted));
      };
      dress();
      voice.addEventListener("click", () => {
        this.voiceMode = this.voiceMode === "mute" ? "talk" : "mute";
        try { localStorage.setItem("prepbot-voice", this.voiceMode); } catch { /* private mode */ }
        dress();
        /* the page says the line again in the new voice, if it knows how; else the old one is cut short */
        if (this.onVoiceChange) this.onVoiceChange(); else if (window.speechSynthesis) speechSynthesis.cancel();
      });
    }
    if (sleep) {
      this._sleepBtn = sleep;
      sleep.innerHTML = ICON_SLEEP;
      sleep.addEventListener("click", () => this.sleep(!this.asleep));
    }
    if (poke) {
      poke.innerHTML = ICON_WIGGLE;
      poke.addEventListener("click", () => this.poke());
    }
  }

  /* ── keyboard shortcuts for the menu ──────────────────────────────────────
     A ask · M microphone · T speech bubble on / off · V voice · S sleep / wake ·
     W wiggle. V, S and W press the menu's own button, so a key does exactly
     what a tap does; A, M and T need no button and work on every page. Only while this PrepBot is
     on the screen, never while something is being typed, and never with Ctrl,
     Alt or the Cmd key held (those belong to the browser). */
  _wireKeys({ ask, voice, sleep, poke } = {}) {
    const KEYS = { a: ask, v: voice, s: sleep, w: poke };
    const NAMES = { a: "A", v: "V", s: "S", w: "W" };
    Object.entries(KEYS).forEach(([k, b]) => {
      if (!b) return;
      if (b.title && !/\([A-Z]\)$/.test(b.title)) b.title = `${b.title} (${NAMES[k]})`;
      b.setAttribute("aria-keyshortcuts", NAMES[k]);
    });
    this._onKey = (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
      const k = (e.key || "").toLowerCase();
      const direct = { a: () => this.openChat(), m: () => this.listen(), t: () => { if (!this.asleep) this.toggleBubble(); }, s: this._sleepBtn ? null : () => this.sleep(!this.asleep) }[k];
      const b = KEYS[k];
      if ((!b && !direct) || this.skipKeys.includes(k) || !this.root?.isConnected || !this.root.offsetParent) return;
      const t = e.target;
      if (t?.isContentEditable || t?.closest?.("input, textarea, select, [contenteditable=''], [contenteditable='true']")) return;
      e.preventDefault();
      if (direct) direct(); else b.click();
    };
    document.addEventListener("keydown", this._onKey);
  }

  // Interacting with PrepBot (hover, or tap on touch) reveals its icon menu —
  // hide the speech bubble while that's showing so the two don't fight for
  // the same corner. A tap toggles the menu "pinned" open (works without hover).
  _wireAvatarToggle() {
    const { avatarWrap, avatar } = this;
    if (!avatarWrap || !avatar) return;
    avatarWrap.addEventListener("mouseenter", () => this.hide());
    avatarWrap.addEventListener("mouseleave", () => {
      if (!avatarWrap.classList.contains("is-menu-open")) this.show();
    });
    avatar.addEventListener("click", () => {
      const open = avatarWrap.classList.toggle("is-menu-open");
      if (open) this.hide(); else this.show();
    });
  }

  destroy() {
    clearInterval(this._snoreTimer);
    if (this._onKey) document.removeEventListener("keydown", this._onKey);
    this.stop();
    this.stopIdle();
    this._stopBody();
  }
}
