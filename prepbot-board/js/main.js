/* PrepBoard — the page.
   A lesson is a run of TURNS. In each, beats stream in and the scheduler has
   them said and drawn together; the learner can cut in at any moment by
   tapping the board, typing, or the mic, and their words start the next turn.
   ?fixture=projectile plays a demo turn from a file (no AI). */

import { createBoard } from "./board/board.js";
import { makeCanvas } from "./board/layout.js";
import { ensureModels, modelLayer } from "./board/model3d.js";
import { labBook, loadChem, needsChem } from "./board/lab.js";
import { HANDS, setHand } from "./board/render.js";
import { cleanBeat } from "./protocol/ops.js";
import { createVoice, VOICES } from "./voice.js";
import { voicePicker, voiceOf, DEFAULT_VOICE } from "/utils/components/voice-avatars.js";
import { isAdminUser } from "/utils/features.js";
import { local } from "./kokoro-local.js";
import { createToolDriver, TOOL_NAMES } from "./tools.js";
import { mountTools, TOOL_IDS } from "/utils/components/workbook/toolbar.js";
import { createScheduler } from "./scheduler.js";
import { opening, settle } from "./opening.js";
import { ICONS, speedIcon } from "./icons.js";
import { boardKeeper } from "./keep.js";
import { talkingFace } from "/utils/components/talking-face.js";
import { radialMenu } from "/utils/components/radial-menu.js";
import { liveTurn } from "./turn.js";
import { createListener } from "/utils/prepbot/listen.js";
import { loadMath } from "/utils/components/workbook/mathify.js";
import { heroPaint } from "/utils/components/nav-icons.js";

try {
  const t = localStorage.getItem("pp-theme");
  if (t) document.documentElement.setAttribute("data-theme", t);
} catch {}

const $ = (id) => document.getElementById(id);
/* A KEY MEANT FOR A TOOL is left to it: typing a figure into a bar model or a
   calculator must not raise PrepBoard's hand, and the arrows on a bar model
   move a bar, not the board. (A tool that has taken a key says so with
   preventDefault.) */
const inTool = (e) => e.defaultPrevented
  || !!e.target?.closest?.(".wb-panel, .wb-tools, .wb-tools__fly, .pp-tool-access, textarea, select, [contenteditable='true'], input:not(#pb-input)");
const svg = $("pb-board");
const caption = $("pb-caption");
const status = $("pb-status");
const input = $("pb-input");
const params = new URLSearchParams(location.search);

const paint = document.querySelector(".pb-paint");
if (paint) paint.innerHTML = heroPaint();

document.querySelectorAll("[data-ico]").forEach((n) => { n.innerHTML = ICONS[n.dataset.ico] || ""; });
import("/utils/components/tooltip.js").then((m) => m.mountTooltips()).catch(() => {});

/* PrepBot's words are heard, not printed: the sentence goes to a hidden live
   region (screen readers), and the board's own notes to the small status line */
const showSay = (text, note = true) => {
  if (note) status.textContent = text || "";
  else caption.textContent = text || "";
};

async function ready() {
  status.textContent = "Getting the board ready…";
  const [gsapMod, , fb] = await Promise.all([
    import("https://cdn.jsdelivr.net/npm/gsap@3.12.5/+esm"),
    loadMath(),
    import("/firebase-init.js").catch(() => null),
    document.fonts.load('400 19px "JetBrains Mono"').catch(() => {}),
  ]);
  status.textContent = "";
  return { gsap: gsapMod.gsap || gsapMod.default, auth: fb?.auth || null };
}

/* ── the hand the board writes in ───────────────────────────────────────── */
const HAND_KEY = "pb-hand";
const loadedHands = new Set();
async function loadHand(key) {
  const h = HANDS[key] || HANDS.print;
  if (!loadedHands.has(h.family)) {
    /* the stylesheet has to ARRIVE before the font can be asked for: until it
       has, fonts.load() finds no such face, resolves at once, and the words get
       measured in a fallback (gaps between words, the wrong hand) */
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${h.css}&display=swap`;
    const arrived = new Promise((r) => { link.onload = r; link.onerror = r; setTimeout(r, 5000); });
    document.head.appendChild(link);
    await arrived;
    loadedHands.add(h.family);
  }
  await Promise.all([
    document.fonts.load(`${h.text} 36px "${h.family}"`),
    document.fonts.load(`${h.title} 46px "${h.family}"`),
  ]).catch(() => {});
  return h;
}
let handKey = "print"; // plain letters, for a young reader anywhere; the joined hands are a choice
try { handKey = HANDS[localStorage.getItem(HAND_KEY)] ? localStorage.getItem(HAND_KEY) : "print"; } catch {}

(async () => {
  const { gsap, auth } = await ready();
  await loadHand(handKey);
  setHand(handKey);

  /* ── the board, shaped like the space it is shown in ─────────────────────
     The paper fills the whole of its frame (the page, a rail panel, a phone).
     When the frame changes shape, or the hand changes, the board is built
     again and this page is drawn back on at once — a board is just its ops. */
  const wrap = $("pb-boardwrap");
  const aspectNow = () => {
    const r = wrap.getBoundingClientRect();
    return r.width > 40 && r.height > 40 ? r.width / r.height : 16 / 9;
  };
  let current = null;
  let builtAspect = 0;
  let onTap = () => {};   // set once the learner's side is wired, below
  let onMore = () => {};
  /* pictures: the site's image generator draws it, then Gemini (looking at
     the picture) says where each part to be labelled is, as 0–1 spots */
  const pictureService = {
    async make(prompt, labels) {
      const user = auth?.currentUser;
      if (!user) throw new Error("signed out");
      const token = await user.getIdToken();
      const base = location.port === "5500" ? "http://127.0.0.1:5000" : "";
      const styled = `A clear, colourful school textbook illustration of ${prompt}. Simple flat shapes, bold outlines, plain white background. No text, no letters, no labels, no numbers, no words anywhere.`;
      const res = await fetch(`${base}/api/ai/image`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt: styled, feature: "whiteboard" }),
      });
      if (!res.ok) throw new Error("image " + res.status);
      const data = await res.json();
      if (!data.image) throw new Error("no image");
      const src = `data:image/jpeg;base64,${data.image}`;
      const size = await new Promise((r) => { const im = new Image(); im.onload = () => r({ w: im.naturalWidth || 1024, h: im.naturalHeight || 1024 }); im.onerror = () => r({ w: 1024, h: 1024 }); im.src = src; });
      let spots = {};
      if (labels.length) {
        try {
          const lr = await fetch(`${base}/api/whiteboard/locate`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ image: data.image, parts: labels, about: prompt }),
          });
          if (lr.ok) spots = (await lr.json()).spots || {};
        } catch {}
      }
      return { src, ...size, spots };
    },
  };
  /* 3D models of what the library does not have: designed on the server, kept for this visit */
  const designs = new Map();
  const designer = (title) => {
    if (!designs.has(title)) designs.set(title, (async () => {
      const token = await auth?.currentUser?.getIdToken();
      if (!token) throw new Error("signed out");
      const res = await fetch(`${location.port === "5500" ? "http://127.0.0.1:5000" : ""}/api/whiteboard/model`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ title }) });
      if (!res.ok) throw new Error("model " + res.status);
      return res.json();
    })().catch((e) => { designs.delete(title); throw e; }));
    return designs.get(title);
  };
  const models = modelLayer(document.querySelector(".pb-stage")); // the 3D viewer, one for the whole canvas
  /* how much of the top of the board the menu's round key takes: a drawing starts below it */
  const coverNow = () => 68 / (wrap.clientHeight || 1);
  /* and how much of the bottom the teacher and the keys take: the writing stops above them */
  const footNow = () => (innerWidth <= 640 ? 132 : 136) / (wrap.clientHeight || 1);
  let builtCover = 0;
  function build(replay = []) {
    builtAspect = aspectNow();
    builtCover = coverNow();
    current = createBoard(svg, { gsap, canvas: makeCanvas(builtAspect, builtCover, footNow()), onTap: (e) => onTap(e), onMore: (idea) => onMore(idea), picture: pictureService, designer, models });
    if (replay.length) current.restore(replay);
    window.__pbBoard = current;
  }
  /* the site's tools, on a rail of their own (hidden until the Tools key or PrepBot puts one up) */
  /* THE TOOLS RAIL, in every teaching mode: a few tools on to start with, the rest
     in the rail's settings. PrepBot can still open any of them (toolRail.open). */
  const toolRail = mountTools(document.body, { tools: ["calculator", "graph", "gm", "column", "longdiv", "barmodel", "note"], at: "left" });
  /* WHILE PREPBOT TEACHES the rail is out of the way (its tab brings it back); a new board puts it back */
  let railAway = false;
  if (innerWidth <= 640) toolRail.slide(true, false); // on a phone it would lie over the writing: its tab brings it
  const hideRail = () => { if (!railShut()) { railAway = true; toolRail.slide(true, false); } };
  const showRail = () => { if (railAway) { railAway = false; if (railShut()) toolRail.slide(false, false); } };
  const railShut = () => toolRail.el.classList.contains("is-shut");
  let tools = null; // the driver, made once the voice exists (below)
  let toolsAuto = false; // the rail was brought out by PrepBot (not the learner), so it goes away again
  const board = {
    /* a beat that puts up a TOOL: drawn and said first, then the tool is used (a sum worked on it) */
    pause: (on) => current.pause(on),
    play: async (beat, s) => {
      const t0 = Date.now();
      await current.play(beat, s);
      const uses = (beat?.do || []).filter((o) => o.op === "tool");
      if (!uses.length || !s || !tools) return;
      /* the rail comes out for the tool, and goes back when PrepBot puts the tool away */
      if (railShut()) { toolsAuto = true; toolRail.slide(false, false); }
      await new Promise((r) => setTimeout(r, Math.max(0, s * 1000 - (Date.now() - t0) + 150)));
      for (const op of uses) await tools.use(op);
    },
    finishNow: () => current.finishNow(),
    summary: () => current.summary(),
    pages: () => current.pages(),
    reset: () => current.reset(),
  };
  const redraw = () => {
    current.finishNow();
    build(current.pages());
  };
  build();
  let resizeT = null;
  const fit = new ResizeObserver(() => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      const a = aspectNow();
      if (Math.abs(a - builtAspect) / builtAspect > 0.06 || Math.abs(coverNow() - builtCover) > 0.03) redraw();
    }, 220);
  });
  fit.observe(wrap);

  /* the handwritings: the site's own dropdown over a real <select>, opened by its key in the ring */
  const picker = $("pb-hand");
  picker.innerHTML = Object.entries(HANDS).map(([k, h]) => `<option value="${k}">${h.label}</option>`).join("");
  picker.value = handKey;
  const { enhanceSelect } = await import("/utils/components/pp-select.js");
  const fontSel = enhanceSelect(picker);
  const handTrigger = fontSel?.querySelector(".pp-select-trigger");
  if (handTrigger) handTrigger.tabIndex = -1;
  // after this press has finished: a press anywhere shuts an open list
  $("pb-handkey").addEventListener("click", () => setTimeout(() => handTrigger?.click(), 0));
  picker.addEventListener("change", async () => {
    handKey = picker.value;
    try { localStorage.setItem(HAND_KEY, handKey); } catch {}
    await loadHand(handKey);
    setHand(handKey);
    redraw();
  });
  /* the voice PrepBoard speaks in: a face in the ring */
  const VOICE_KEY = "pb-voice3"; // a new key: everyone starts on the default
  const ALICE = DEFAULT_VOICE;
  let voiceKey = ALICE;
  let voicePick = null;
  const isAdmin = () => isAdminUser({ email: auth?.currentUser?.email });
  const isPremium = (id) => VOICES.find((v) => v.id === id)?.kind === "eleven";
  const premiumFirst = (list) => [...list.filter((v) => v.kind === "eleven"), ...list.filter((v) => v.kind !== "eleven")];
  try { let v = localStorage.getItem(VOICE_KEY); v = voiceOf(v)?.id || v; if (VOICES.some((x) => x.id === v)) voiceKey = v; } catch {}
  const lookOf = () => VOICES.find((v) => v.id === voiceKey) || VOICES[0];
  const seat = $("pb-teacher"), teacher = talkingFace(lookOf().look);
  seat.append(teacher.el);
  const showTeacher = () => { const v = lookOf(); teacher.set(v.look); seat.dataset.tip = `${v.name} is your teacher. Press to choose another`; };
  showTeacher();
  const voice = createVoice({
    auth, muted: params.get("mute") === "1", voiceId: voiceKey,
    /* the teacher's lips follow the sentence */
    onSpeak: (clip) => {
      teacher.speak({ text: clip.text, seconds: clip.length, marks: clip.marks, src: clip.src, time: clip.time });
      clip.onword = (at) => teacher.heard(at);
      seat.classList.add("is-talking");
    },
    onQuiet: () => { teacher.quiet(); seat.classList.remove("is-talking"); },
    /* Kokoro's twelve voices only when its host is up; otherwise the one standard free voice */
    onEngine: (engine, hf) => {
      const keep = (v) => v.kind === "eleven" || (v.kind === "local" && local.supported) || (v.kind === "hf" && hf) || v.kind === (engine === "kokoro" ? "kokoro" : "melo");
      if (!VOICES.some((v) => v.id === voiceKey && keep(v))) {
        voiceKey = ALICE;
        voice.setVoice(voiceKey);
      }
      voicePick?.setVoices(premiumFirst(VOICES.filter(keep)));
      voicePick?.set(voiceKey);
      showTeacher();
    },
  });
  /* the voices as faces (utils/components/voice-avatars.js): the names only in the tooltips */
  voicePick = voicePicker({
    voices: premiumFirst(VOICES.filter((v) => v.kind === "eleven" || v.kind === "melo")),
    value: voiceKey,
    label: "The voice PrepBoard speaks in",
    onPick: (id) => {
      voiceKey = id;
      /* the admin's board always opens in an ElevenLabs voice: a free one is for this visit only */
      if (!isAdmin() || isPremium(id)) try { localStorage.setItem(VOICE_KEY, voiceKey); } catch {}
      voice.setVoice(voiceKey);
      showTeacher();
      if (voiceKey.startsWith("local:")) getLocalVoice();
    },
  });

  /* ── the menu ────────────────────────────────────────────────────────── */
  if (params.get("embed") === "1") $("pb-back").hidden = true; // in a panel: its own close is the way out
  const ring = radialMenu($("pb-ring"), {
    label: "Menu",
    groups: [
      { label: "Board", icon: ICONS.g_board, items: ["pb-back", "pb-new", "pb-boards", "pb-upload", "pb-toolsbtn"].map($) },
      { label: "How PrepBot teaches", icon: ICONS.g_teach, items: [...document.querySelectorAll(".pb-style__btn")] },
      { label: "Look around", icon: ICONS.g_view, items: ["pb-prev", "pb-next", "pb-overview", "pb-keys"].map($) },
      { label: "Voice and handwriting", icon: ICONS.g_voice, items: [voicePick.key, $("pb-speed"), $("pb-words"), $("pb-handkey")] },
    ],
  });
  voicePick.key.addEventListener("click", () => ring.close()); // its faces have opened over the ring
  /* a free voice kept from before does not count for the admin (known once Firebase has said who is here,
     which the first sentence waits for too) */
  const whoIsHere = Promise.resolve(auth?.authStateReady?.()).catch(() => {}).then(() => {
    if (!isAdmin() || isPremium(voiceKey)) return;
    voiceKey = ALICE;
    voice.setVoice(voiceKey);
    voicePick.set(voiceKey);
    showTeacher();
  });
  seat.addEventListener("click", () => setTimeout(() => voicePick.open(), 0));
  /* how fast it talks: each press is the next speed, kept for next time */
  const SPEEDS = [0.75, 1, 1.25, 1.5, 2], speedKey = $("pb-speed");
  function setSpeed(r) {
    voice.setRate(r);
    speedKey.innerHTML = speedIcon(r);
    speedKey.dataset.tip = `Speed: ${r === 1 ? "usual" : `${r} times`}`;
    speedKey.setAttribute("aria-label", speedKey.dataset.tip);
    try { localStorage.setItem("pb-speed", r); } catch {}
  }
  { let r = 1; try { r = Number(localStorage.getItem("pb-speed")); } catch {} setSpeed(SPEEDS.includes(r) ? r : 1); }
  speedKey.addEventListener("click", () => setSpeed(SPEEDS[(SPEEDS.indexOf(voice.rate) + 1) % SPEEDS.length]));
  if (params.get("mute") !== "1") setTimeout(() => voice.wake(), 400);
  /* PrepBot working a sum on a tool talks in the lesson's voice, a sentence at a time */
  tools = createToolDriver({
    api: toolRail,
    onIdle: () => { if (toolsAuto) { toolsAuto = false; toolRail.slide(true, false); } },
    speak: async (text) => {
      console.debug("[tool]", text);
      showSay(text, false);
      const clip = voice.prepare(text);
      await Promise.race([clip.ready, new Promise((r) => setTimeout(r, (clip.patience || 3) * 1000))]);
      await clip.play();
    },
  });
  /* the natural voice on this device: downloaded once (about 90 MB), then from the browser's cache */
  function getLocalVoice() {
    if (!local.supported) return;
    const first = !local.downloaded;
    if (first) showSay("Getting the natural voice ready on this device (a download of 90 to 330 MB, only once)…", true);
    local.load((pct) => {
      if (!first) return;
      if (pct < 100) status.textContent = `Downloading the natural voice: ${pct}%`;
    }).then(() => {
      if (local.fast) { if (first) showSay("The natural voice is ready. It works on this device from now on.", true); }
      else showSay("This device is too slow to make the natural voice in time, so the free online voice will speak. It may work on a newer computer.", true);
    }).catch(() => showSay("The natural voice could not be downloaded. The free online voice will speak instead.", true));
  }
  whoIsHere.then(() => { if (voiceKey.startsWith("local:") && params.get("mute") !== "1") getLocalVoice(); });
  let openMicForLesson = () => {}, heardSaid = () => {}, stillAt = 0; // stillAt: when PrepBot last stopped talking
  const lesson = { topic: "", grade: Math.min(12, Math.max(1, Number(params.get("grade")) || 8)), transcript: [] }; // transcript: [{ role: "tutor"|"learner", text }]
  let streamCtrl = null;

  /* PrepBot has stopped talking: the board is kept, and only NOW are there things to press */
  let nextPills = null;
  const labs = labBook();
  function rested(state) {
    stillAt = Date.now();
    document.body.dataset.state = state;
    teacher.look("you");
    keepBoard();
    if (style === "lecture" && state === "idle" && !lesson.ended) return; // it goes straight on
    if (state === "asking") setPills(["I'm lost", "Give me a clue", ...(nextPills || [])].slice(0, 5));
    else setPills(lesson.ended ? ["Sum it up", "Quiz me", ...(nextPills || [])].slice(0, 5) : ["More detail", ...(nextPills || defaultPills())].slice(0, 6));
  }
  /* boards kept on this device (keep.js) */
  const keeper = boardKeeper(() => auth?.currentUser?.uid || "");
  function keepBoard() {
    if (params.get("fixture") || !lesson.topic) return;
    lesson.id ||= Date.now().toString(36);
    const { spoken } = scheduler.record(), now = spoken.map((b) => b.say || "").join(" ");
    try { keeper.save({ id: lesson.id, topic: lesson.topic, pages: board.pages(), transcript: lesson.recorded || !now ? lesson.transcript : [...lesson.transcript, { role: "tutor", text: now }] }); } catch (e) { console.warn("[board] not kept", e); }
  }

  const scheduler = createScheduler({
    board,
    voice,
    onBeat: (beat) => {
      /* a teacher looks at the board to draw, and at you to ask */
      teacher.look(beat.ask || !(beat.do || []).some((o) => o.op !== "suggest") ? "you" : "board"); heardSaid(beat.say || beat.ask); showSay(beat.say, false); if (status.textContent && !lesson.hold) status.textContent = ""; },
    onAsk: () => { rested("asking"); showSay("Your turn: answer with the mic, or type it."); },
    /* a lecture carries on by itself; checking in waits for the learner */
    onIdle: () => { rested("idle"); if (style === "lecture") carryOn(); },
    onEnd: () => { lesson.ended = true; rested("idle"); showSay("That's the lesson. Ask anything you want to go over again."); },
  });

  /* what was said, into the lesson's transcript (only what the learner heard) */
  function keepRecord() {
    if (lesson.recorded) return;
    lesson.recorded = true;
    const { spoken, partial } = scheduler.record();
    const said = spoken.map((b) => b.say).join(" ");
    const cut = partial?.say ? ` [cut in during: "${partial.say}"]` : "";
    if (said || cut) lesson.transcript.push({ role: "tutor", text: (said + cut).trim() });
  }

  /** The learner cut in (tap, typing, mic). Stops everything at once. */
  function cutIn() {
    tools?.stop();
    if (!scheduler.busy && document.body.dataset.state !== "talking") return;
    streamCtrl?.abort();
    streamCtrl = null;
    thinking(false);
    const rec = scheduler.interrupt();
    const said = rec.spoken.map((b) => b.say).join(" ");
    const cut = rec.partial?.say ? ` [cut in during: "${rec.partial.say}"]` : "";
    if (!lesson.recorded && (said || cut)) lesson.transcript.push({ role: "tutor", text: (said + cut).trim() });
    lesson.recorded = true;
    document.body.dataset.state = "listening";
    lesson.hold = true;
    teacher.look("you");
    showSay(style === "lecture" ? "Paused. Talk or type, or tap the board to carry on." : "Go on, I'm listening.");
  }

  /** One turn: beats from `source` (an async iterator of raw beat objects). */
  /* PrepBot is thinking: from the moment the learner sends until the first
     sentence arrives — the pencil hovers where it will write, the status line
     says so with moving dots, and the send key turns over. Nothing is silent. */
  const sendBtn = $("pb-send");
  function thinking(on, label = "PrepBot is thinking") {
    document.body.classList.toggle("is-thinking", on);
    sendBtn.classList.toggle("is-busy", on);
    sendBtn.setAttribute("aria-busy", String(on));
    if (on) {
      teacher.look("board");
      status.innerHTML = `${label}<span class="pb-dots" aria-hidden="true"><i></i><i></i><i></i></span>`;
      current.think?.(true);
    } else {
      if (status.querySelector(".pb-dots")) status.textContent = "";
      current.think?.(false);
    }
  }

  /* A CLEAN BOARD opens as an exercise book does: the date, then the title underlined, then the lesson */
  const opened = (beat) => (board.pages().flat().length ? [settle(beat, lesson)] : opening(beat, lesson, style));

  async function runTurn(source, { label, on = false } = {}) {
    if (!on) hideRail();
    const turn = scheduler.begin();
    lesson.recorded = false;
    document.body.dataset.state = "talking";
    showPause();
    setPills([]);
    nextPills = null;
    thinking(true, label);
    let first = true;
    try {
      for await (const raw of source) {
        if (turn !== scheduler.turn) return;
        const beat = cleanBeat(raw);
        const sug = beat?.do?.find((o) => o.op === "suggest");
        if (sug) nextPills = sug.pills; // shown when it has finished talking
        if (beat) {
          if (beat.do) { if (needsChem(beat.do)) await loadChem().catch(() => null); if (turn !== scheduler.turn) return; try { beat.do = labs.work(beat.do); } catch (e) { console.warn("[board] lab", e); } } // what happens in a glass is the lab's answer
          ensureModels(beat.do); // a 3D model starts loading while the sentence before it is said
          /* the equation is written when the learner has seen it happen, not before */
          const eq = beat.ask ? [] : beat.do.filter((o) => o.op === "write" && beat.do.some((m) => m.op === "mix" && o.id === m.id + "eq"));
          if (eq.length) beat.do = beat.do.filter((o) => !eq.includes(o));
          for (const b of first ? opened(beat) : [settle(beat, lesson)]) scheduler.push(b, turn);
          if (eq.length) scheduler.push({ say: "", do: eq }, turn);
          if (first) { first = false; thinking(false); }
        }
      }
    } catch (e) {
      if (e?.name !== "AbortError") { console.warn("[board] turn failed", e); thinking(false); document.body.dataset.state = "idle"; showSay("Sorry, I lost my place. Ask me again?"); }
    } finally {
      if (first && turn === scheduler.turn) thinking(false);
      scheduler.done(turn);
    }
  }

  /* demo: a fixture file, streamed a line at a time as the AI would */
  async function* fixtureBeats(name) {
    const res = await fetch(`/prepbot-board/fixtures/${encodeURIComponent(name)}.ndjson`);
    if (!res.ok) return;
    for (const line of (await res.text()).split("\n")) {
      if (!line.trim()) continue;
      try { yield JSON.parse(line); } catch { /* skip a bad line */ }
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  /* the live turn: beats streamed from /api/whiteboard/turn */
  function liveBeats(text, { continuing = false } = {}) {
    streamCtrl = new AbortController();
    const body = {
      grade: lesson.grade,
      style,
      topic: lesson.topic,
      learner: text,
      // the learner's own words go in `learner` (a continuation has none in the transcript)
      transcript: continuing ? lesson.transcript.slice() : lesson.transcript.slice(0, -1),
      board: board.summary(),
      ...(lesson.material ? { material: lesson.material, materialName: lesson.materialName } : {}),
    };
    return liveTurn({
      auth,
      body,
      signal: streamCtrl.signal,
      onStart: (evt) => { if (evt.voice === false) voice.useBrowser(); },
      onLimited: (evt) => showSay(evt.text, true),
      onRefused: (info) => {
        if (info.reason === "signed-out") showSay("Sign in to talk to PrepBot on the board.", true);
        else if (info.premiumRequired) showSay("PrepBoard is part of Prep Portal Premium.", true);
        else showSay("PrepBoard isn't open to you yet.", true);
      },
    });
  }

  /* ── the learner's side ─────────────────────────────────────────────── */
  /* a TAP on the board cuts in (a drag only looks around the canvas) */
  onTap = () => {
    if (!scheduler.busy && lesson.hold && style === "lecture" && form.hidden && lesson.topic && !lesson.ended) {
      lesson.hold = false; status.textContent = ""; lesson.run = 0; carryOn(); return;
    }
    cutIn();
  };
  input.addEventListener("keydown", (e) => { if (e.key.length === 1 && scheduler.busy) cutIn(); });
  /** The learner said something (typed or spoken): the next turn. */
  function ask(text) {
    text = String(text || "").trim();
    if (!text) return;
    if (scheduler.busy) cutIn();
    else keepRecord();
    if (!lesson.topic && text !== HINT) lesson.topic = text;
    lesson.transcript.push({ role: "learner", text });
    openMicForLesson();
    lesson.hold = false;
    lesson.ended = false;
    lesson.run = 0;
    setRaise(false);
    status.textContent = "";
    runTurn(liveBeats(text), { label: text === HINT ? "Finding you a hint" : style === "homework" && lesson.transcript.length > 1 ? "PrepBot is checking your step" : "PrepBot is thinking" });
  }

  /* ── two ways to teach ──────────────────────────────────────────────────
     Checks in: PrepBot asks and waits. Lecture: PrepBot teaches turn after
     turn until the topic is done; a raised hand (or the mic, or typing)
     pauses it, and once the question is answered it carries on. */
  const STYLE_KEY = "pb-style";
  let style = "check";
  try { const st = localStorage.getItem(STYLE_KEY); if (st === "lecture" || st === "homework") style = st; } catch {}
  const HINT = "[hint please]";
  const PLACEHOLDER = {
    check: "Ask anything, or cut in while PrepBot talks…",
    lecture: "Ask anything…",
    homework: "Type your homework problem, then each step you try…",
  };
  const styleBtns = [...document.querySelectorAll(".pb-style__btn")];
  const showStyle = () => {
    styleBtns.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.style === style)));
    input.placeholder = PLACEHOLDER[style] || PLACEHOLDER.check;
  };
  showStyle();
  styleBtns.forEach((b) => b.addEventListener("click", () => {
    style = b.dataset.style;
    try { localStorage.setItem(STYLE_KEY, style); } catch {}
    showStyle();
    document.body.dataset.style = style;
  }));
  document.body.dataset.style = style;

  const MAX_RUN = 10; // a lecture goes on for at most this many turns by itself
  function carryOn() {
    if (style !== "lecture" || lesson.hold || lesson.ended || !lesson.topic || params.get("fixture")) return;
    if ((lesson.run = (lesson.run || 0) + 1) > MAX_RUN) { showSay("Let's stop there. Ask anything to go on."); return; }
    keepRecord();
    runTurn(liveBeats("[continue the lesson]", { continuing: true }), { on: true });
  }

  /* homework: the hint key — "I'm stuck on this step" */
  $("pb-hint").addEventListener("click", () => {
    if (!lesson.topic) { showSay("Type your homework problem first, then ask for a hint."); input.focus({ preventScroll: true }); return; }
    ask(HINT);
  });

  /* THE RAISED HAND. The mic is always there to talk; raising a hand is how
     you TYPE: it stops PrepBot and opens the typing box. Lowered again, the
     box shuts and (in a lecture) PrepBot carries on. */
  const raise = $("pb-raise");
  const form = $("pb-ask");
  function setRaise(up) {
    raise.innerHTML = ICONS[up && style === "lecture" ? "play" : "keys"];
    raise.dataset.tip = up ? (style === "lecture" ? "Carry on with the lesson" : "Close the typing box") : "Type your question";
    raise.setAttribute("aria-label", up ? "Close the typing box" : "Type your question");
    raise.classList.toggle("is-up", up);
    raise.setAttribute("aria-pressed", String(up));
    form.hidden = !up;
    if (up) setTimeout(() => input.focus({ preventScroll: true }), 30);
    else input.blur();
  }
  function handUp() {
    cutIn();
    lesson.hold = true;
    setRaise(true);
    showSay(style === "lecture" ? "Type your question, or press the green key to carry on." : "Type your question.");
  }
  raise.addEventListener("click", () => {
    if (lesson.hold || !form.hidden) {
      lesson.hold = false;
      setRaise(false);
      status.textContent = "";
      if (style === "lecture" && lesson.topic && !lesson.ended) { lesson.run = 0; carryOn(); }
      return;
    }
    handUp();
  });
  /* starting to type anywhere is a raised hand too */
  document.addEventListener("keydown", (e) => {
    if (inTool(e)) return;
    if (e.target === input || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === " ") return;
    if ("+=-_0".includes(e.key) && form.hidden) return; // the canvas's own keys: zoom, and back to PrepBot
    if (form.hidden) { handUp(); input.value = e.key; e.preventDefault(); }
  });
  /* pause where it is, and skip to the next sentence */
  const pauseKey = $("pb-pause");
  function showPause() {
    const off = scheduler.paused;
    pauseKey.innerHTML = ICONS[off ? "play" : "pause"];
    pauseKey.dataset.tip = off ? "Carry on (Alt+P)" : "Pause (Alt+P)";
    pauseKey.setAttribute("aria-label", off ? "Carry on" : "Pause");
    teacher.hold(off);
  }
  pauseKey.addEventListener("click", () => { scheduler.pause(!scheduler.paused); showPause(); showSay(scheduler.paused ? "Paused." : ""); });
  $("pb-skip").addEventListener("click", () => { scheduler.skip(); showPause(); });

  $("pb-ask").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    input.value = "";
    ask(text);
  });

  /* ── the open mic ──────────────────────────────────────────────────────
     Once the lesson starts the mic stays ON, like talking to a teacher in the
     room: speak at any time and PrepBot stops at once; after a second of
     silence what you said is sent and PrepBot answers. Tap the mic to turn it
     off (and on again). With it off, hold the mic (or Space) to talk once.
     PrepBot's own voice comes back through the mic on a laptop's speakers, so
     words that are mostly what PrepBot has just said are not taken as yours. */
  const mic = $("pb-mic");
  const MIC_KEY = "pb-mic-off";
  let micOpen = false;                    // listening all the time
  let micOff = false;                     // the learner turned it off
  try { micOff = localStorage.getItem(MIC_KEY) === "1"; } catch {}
  let restartTimer = null, failures = 0;
  let pushToTalk = false;                 // one held utterance while the open mic is off
  const said = [];                        // PrepBot's last few sentences, to know its echo
  const words = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
  /* PrepBot's own voice coming back through the mic. Judged on the words that
     carry meaning only, and only on four or more of them: a short answer
     ("in the chloroplast") naturally reuses the question's words, and was
     being thrown away as an echo — which is why the mic seemed deaf. */
  const SMALL = new Set("a an the and or but so to of in on at for with is are was were be it its this that these those i you we he she they my your our their me him her us them do does did not no yes".split(" "));
  function isEcho(text) {
    const heard = words(text).filter((w) => !SMALL.has(w));
    if (heard.length < 4) return false;
    const pool = new Set(said.flatMap(words));
    if (!pool.size) return false;
    const hits = heard.filter((w) => pool.has(w)).length;
    return hits / heard.length >= 0.75;
  }
  /* while PrepBot is still TALKING, anything that is mostly its own words is its echo
     (strict: this decides whether to stop it mid-sentence) */
  function isEchoNow(text) {
    const heard = words(text);
    if (!heard.length) return true;
    const pool = new Set(said.flatMap(words));
    if (!pool.size) return false;
    return heard.filter((w) => pool.has(w)).length / heard.length >= 0.6;
  }
  const speaking = () => scheduler.busy || document.body.dataset.state === "talking";
  /* PrepBot is talking, or only just stopped (its echo is still arriving) */
  const echoing = () => speaking() || Date.now() - stillAt < 1500;
  /* what the learner said after PrepBot's echo, without the echo in front of it */
  function ownWords(text) {
    const pool = new Set(said.flatMap(words));
    const w = String(text || "").trim().split(/\s+/);
    let i = 0;
    while (i < w.length - 1 && pool.has(words(w[i])[0])) i++;
    return i >= 3 ? w.slice(i).join(" ") : text;
  }
  const ear = createListener({
    quietMs: 1000,
    /* say WHY nothing was heard, instead of a silent mic */
    onError: (code) => {
      const WHY = {
        "no-speech": "I didn't hear anything. Check the right microphone is chosen, and speak a little closer.",
        "audio-capture": "No microphone was found. Plug one in or choose it in your computer's sound settings.",
        network: "Talking needs the internet for this browser's speech service. Check the connection, or type instead.",
        "service-not-allowed": "This browser won't let pages listen. Chrome or Edge work best; or type instead.",
        "language-not-supported": "Switching the listening language to standard English.",
      };
      if (WHY[code] && (code !== "no-speech" || pushToTalk)) showSay(WHY[code], true);
    },
    onText: (t) => {
      if (speaking() && isEchoNow(t)) return;
      status.textContent = `“${t}”`;
      teacher.listen(true);
      /* the learner is talking: PrepBot stops at once (two words, so a cough does not) */
      if (speaking() && words(t).length >= 2) cutIn();
    },
    onState: (st) => {
      mic.classList.toggle("is-on", st === "listening");
      mic.setAttribute("aria-pressed", String(micOpen || st === "listening"));
      if (st === "denied") { setOpen(false, false); showSay("I can't hear you: the microphone is blocked. Click the lock icon by the address, allow the microphone, then try again.", true); }
      else if (st === "error") failures++;
      else if (st === "idle" && micOpen) {
        /* the browser stops listening by itself now and then: start again */
        clearTimeout(restartTimer);
        restartTimer = setTimeout(() => { if (micOpen && !ear.listening) ear.start(); }, failures > 3 ? 3000 : 250);
      }
    },
    onFinal: (t) => {
      teacher.listen(false);
      const was = pushToTalk;
      pushToTalk = false;
      if (t && !(speaking() ? isEchoNow(t) : echoing() && isEcho(t))) { failures = 0; ask(ownWords(t)); return; }
      if (was) showSay("I didn't catch that. Hold the mic and try again, or type.", true);
    },
  });
  function showMic() {
    mic.classList.toggle("is-open", micOpen);
    mic.dataset.tip = micOpen ? "The mic is on: just talk. Tap to turn it off" : "Tap to turn the mic on, or hold it to talk once";
    mic.setAttribute("aria-label", micOpen ? "Turn the mic off" : "Turn the mic on");
    mic.setAttribute("aria-pressed", String(micOpen));
  }
  function setOpen(on, byLearner = true) {
    micOpen = on && ear.supported;
    if (byLearner) { micOff = !on; try { localStorage.setItem(MIC_KEY, micOff ? "1" : "0"); } catch {} }
    clearTimeout(restartTimer);
    if (micOpen) { failures = 0; if (!ear.listening) ear.start(); }
    else ear.cancel();
    showMic();
  }
  /* the lesson has started: the mic opens by itself, unless it was turned off */
  /* the mic stays OFF until the learner turns it on (a tap) */
  openMicForLesson = () => {};
  heardSaid = (t) => { if (t) { said.push(t); if (said.length > 3) said.shift(); } };
  if (!ear.supported) {
    mic.disabled = true;
    mic.dataset.tip = "Talking isn't available in this browser: type instead";
  } else showMic();

  let downAt = 0, held = false;
  const HOLD_MS = 350;
  function micDown() {
    if (!ear.supported) return;
    if (micOpen) { held = false; setOpen(false); showSay("Mic off. Tap it to talk again.", true); return; }
    cutIn();
    downAt = Date.now();
    held = true;
    pushToTalk = true;
    ear.start();
  }
  function micUp() {
    if (!held) return;
    held = false;
    if (Date.now() - downAt >= HOLD_MS) { ear.stop(); return; } // held: letting go sends
    /* a quick tap: the mic stays on from now on */
    pushToTalk = false;
    setOpen(true);
    showSay("The mic is on. Just talk, and pause when you're done.", true);
  }
  mic.addEventListener("pointerdown", (e) => { e.preventDefault(); micDown(); });
  mic.addEventListener("pointerup", micUp);
  mic.addEventListener("pointerleave", micUp);
  mic.addEventListener("click", (e) => e.preventDefault());
  /* Space, held, when not typing: talk once (with the mic off) */
  document.addEventListener("keydown", (e) => {
    if (inTool(e)) return;
    if (e.code !== "Space" || e.repeat || e.target === input || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (micOpen) return;
    micDown();
  });
  document.addEventListener("keyup", (e) => {
    if (e.code !== "Space" || e.target === input) return;
    e.preventDefault();
    if (!held) return;
    held = false;
    ear.stop();
  });
  /* ── another way, or more on one idea ────────────────────────────────────
     Pills under the board: the ways PrepBot could explain it again (it says
     which fit the topic at the end of each turn). And every section of the
     board is one idea, with an "Explain more" key of its own. */
  const pillsBox = $("pb-pills");
  const MATHS = /\d|equation|fraction|ratio|percent|algebra|area|angle|sum|divide|multipl|solve|graph|shape|number/i;
  const ASK_FOR = {
    "simpler": "Explain that again more simply, please.",
    "quiz me": "Quiz me: ask me one question to check I understood. Do not tell me the answer.",
    "go on from here": "Go on with the lesson from here, please.",
    "more detail": "Tell me more about that, in more detail, please.",
    "i'm lost": "I'm lost. Go back to the part before this and explain it more simply, please.",
    "give me a clue": "Give me a clue for your question, but not the answer.",
    "sum it up": "Sum it all up in a few plain sentences, please.",
    "step by step": "Go through it again step by step, slower.",
    "worked example": "Show me a worked example of it.",
    "real-life example": "Give me a real-life example of it.",
    "analogy": "Explain it with an analogy.",
  };
  function setPills(list) {
    list = [...new Map(list.map((t) => [String(t).trim().toLowerCase(), t])).values()]; // the same choice is never there twice
    const pills = (list || []).slice(0, 6);
    pillsBox.innerHTML = pills.map((p) => `<button type="button" class="pp-pill pb-pill">${p.replace(/[<>&"]/g, "")}</button>`).join("");
    pillsBox.hidden = !pills.length;
    pillsBox.scrollLeft = 0;
  }
  /* a blank board: things to try, a different few each time, and the last board to go on with */
  const TRY = ["How does the heart pump blood?", "Why does the Moon change shape?", "How do I add fractions?", "Teach me photosynthesis", "How is a titration done?", "What makes a rainbow?", "Solve 3x + 5 = 20 with me", "How does a volcano erupt?", "What is a metaphor?", "Why do we have seasons?", "How do I find the area of a circle?", "How does electricity flow?"];
  const GO_ON = "Go on with: ";
  function starters() {
    if (lesson.topic || scheduler.busy) return;
    const last = keeper.list()[0], few = TRY.map((t) => [Math.random(), t]).sort((a, b) => a[0] - b[0]).slice(0, innerWidth <= 640 ? 3 : 4).map((x) => x[1]);
    setPills([...(last ? [GO_ON + last.topic.slice(0, 40)] : []), ...few]);
    form.hidden = false;
    showSay("Ask PrepBot anything: type it, tap the mic and talk, or try one of these.");
  }
  const defaultPills = () => (MATHS.test(lesson.topic || "") ? ["Bar model", "Number line", "Step by step", "Worked example", "Simpler"] : ["Diagram", "Real-life example", "Analogy", "Step by step", "Simpler", "Quiz me"]);
  pillsBox.addEventListener("click", (e) => {
    const b = e.target.closest(".pb-pill");
    if (!b) return;
    const label = b.textContent.trim();
    if (label.startsWith(GO_ON)) { openKept(keeper.list()[0]); return; }
    if (!lesson.topic) { ask(label); return; }
    ask(ASK_FOR[label.toLowerCase()] || `Explain it again using a ${label.toLowerCase()}, please.`);
  });
  onMore = (idea) => {
    const what = idea.title ? ` ("${idea.title}")` : "";
    ask(`Explain part ${idea.n}${what} more, in more detail and in a different way.`);
  };

  /* ── the learner's own document ─────────────────────────────────────────
     A PDF (its text read here, in the browser) or a photo of a page (read by
     the server's vision model, as are PDF pages that are only scans). The
     text goes with every turn and PrepBoard teaches from it. */
  const fileIn = $("pb-file");
  const docChip = $("pb-doc");
  const showDoc = () => {
    docChip.hidden = !lesson.material;
    $("pb-doc-name").textContent = lesson.materialName || "";
  };
  const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  async function pdfLib() {
    if (!window.pdfjsLib) await loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    return window.pdfjsLib;
  }
  const toJpeg = (canvas) => canvas.toDataURL("image/jpeg", 0.72);
  function imageJpeg(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(toJpeg(c));
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("not an image")); };
      im.src = url;
    });
  }
  async function readPictures(images) {
    const user = auth?.currentUser;
    if (!user) throw new Error("signed out");
    const r = await fetch("/api/whiteboard/read", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify({ images }),
    });
    if (!r.ok) throw new Error("read " + r.status);
    return (await r.json()).text || "";
  }
  async function readPdf(file) {
    const lib = await pdfLib();
    const pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
    let text = "";
    for (let i = 1; i <= Math.min(pdf.numPages, 15) && text.length < 9000; i++) {
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      text += tc.items.map((it) => it.str + (it.hasEOL ? "\n" : " ")).join("") + "\n\n";
    }
    if (text.replace(/\s+/g, "").length >= 80) return text;
    /* only pictures of pages: let the vision model read the first three */
    const images = [];
    for (let i = 1; i <= Math.min(pdf.numPages, 3); i++) {
      const page = await pdf.getPage(i);
      const vp = page.getViewport({ scale: Math.min(2, 1400 / page.getViewport({ scale: 1 }).width) });
      const c = document.createElement("canvas");
      c.width = vp.width; c.height = vp.height;
      await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
      images.push(toJpeg(c));
    }
    return readPictures(images);
  }
  $("pb-upload").addEventListener("click", () => fileIn.click());
  /* the tools rail: hidden until wanted (PrepBot putting a tool up shows it too) */
  const toolsBtn = $("pb-toolsbtn");
  /* the ring's Tools key slides the rail away and back (as the rail's own tab does) */
  const syncTools = () => toolsBtn.setAttribute("aria-pressed", String(!railShut()));
  toolsBtn.addEventListener("click", () => { railAway = false; toolRail.slide(!railShut()); syncTools(); });
  new MutationObserver(syncTools).observe(toolRail.el, { attributes: true, attributeFilter: ["class"] });
  syncTools();
  fileIn.addEventListener("change", async () => {
    const file = fileIn.files?.[0];
    fileIn.value = "";
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) { showSay("That file is too big. Try one under 25 MB, or a photo of the page.", true); return; }
    if (scheduler.busy) cutIn();
    thinking(true, `Reading ${file.name}`);
    try {
      const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
      const text = isPdf ? await readPdf(file) : await readPictures([await imageJpeg(file)]);
      thinking(false);
      if (!text.trim()) { showSay("I couldn't find any words in that file. Try a clearer photo or another PDF.", true); return; }
      lesson.material = text.slice(0, 9000);
      lesson.materialName = file.name.slice(0, 80);
      showDoc();
      ask(style === "homework"
        ? `I've uploaded "${lesson.materialName}". Help me work through it.`
        : `I've uploaded "${lesson.materialName}". Can you teach me what's in it?`);
    } catch (e) {
      console.warn("[board] upload", e);
      thinking(false);
      showSay(String(e?.message || "").includes("signed out") ? "Sign in to upload a document." : "Sorry, I couldn't read that file. Try another one, or a photo of the page.", true);
    }
  });
  $("pb-doc-x").addEventListener("click", () => { lesson.material = ""; lesson.materialName = ""; showDoc(); showSay("Okay, I've put the document away.", true); });

  $("pb-new").addEventListener("click", () => {
    keepBoard();
    lesson.id = "";
    lesson.material = ""; lesson.materialName = ""; showDoc(); setPills([]); tools?.closeAll();
    if (scheduler.busy) scheduler.interrupt();
    board.reset();
    labs.again();
    showRail();
    lesson.topic = "";
    lesson.transcript = [];
    lesson.recorded = true; // the old lesson's words do not follow it onto the new board
    lesson.hold = false;
    lesson.ended = false;
    lesson.run = 0;
    setRaise(false);
    showSay("");
    document.body.dataset.state = "idle";
    starters();
  });

  /* a kept board, drawn back as it was, with what was said: the lesson can go on */
  function openKept(b) {
    if (!b) return;
    $("pb-new").click();
    setPills([]);
    lesson.id = b.id; lesson.topic = b.topic; lesson.transcript = (b.transcript || []).slice();
    build(b.pages);
    const old = (b.pages || []).flat();
    if (needsChem(old)) loadChem().then(() => labs.again(old)).catch(() => null); else labs.again();
    form.hidden = true;
    setPills(["Go on from here", "Sum it up", "Quiz me", "Simpler"]);
    showSay("Here is your board. Ask to go on, or type a question.");
  }

  /* the whole canvas at once, or back to where PrepBot is working */
  const seeAll = $("pb-overview");
  const showSeeAll = () => {
    const all = current.following;
    seeAll.innerHTML = ICONS[all ? "overview" : "follow"];
    seeAll.dataset.tip = all ? "See the whole canvas" : "Back to where PrepBot is working";
    seeAll.setAttribute("aria-label", seeAll.dataset.tip);
  };
  $("pb-prev").addEventListener("click", () => { current.step(-1); showSeeAll(); });
  $("pb-next").addEventListener("click", () => { current.step(1); showSeeAll(); });
  document.addEventListener("keydown", (e) => {
    if (inTool(e)) return;
    if (e.target === input || e.ctrlKey || e.metaKey || e.altKey) return;
    /* THE CANVAS ITSELF: Shift + arrows slide the view, + − closer and further,
       0 back to where PrepBot is working, Home / End the first / last section */
    const PAN = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] };
    if (e.shiftKey && PAN[e.key]) { current.pan(...PAN[e.key]); showSeeAll(); e.preventDefault(); return; }
    if (e.key === "+" || e.key === "=") { current.zoom(0.8); showSeeAll(); e.preventDefault(); return; }
    if (e.key === "-" || e.key === "_") { current.zoom(1.25); showSeeAll(); e.preventDefault(); return; }
    if (e.key === "0") { current.follow(); showSeeAll(); e.preventDefault(); return; }
    if (e.key === "Home" || e.key === "End") { current.edge(e.key === "End"); showSeeAll(); e.preventDefault(); return; }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "PageUp") { current.step(-1); showSeeAll(); e.preventDefault(); }
    else if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "PageDown") { current.step(1); showSeeAll(); e.preventDefault(); }
  });
  seeAll.addEventListener("click", () => {
    if (current.following) current.overview(); else current.follow();
    showSeeAll();
  });
  svg.addEventListener("pointerup", () => setTimeout(showSeeAll, 0));
  svg.addEventListener("wheel", () => setTimeout(showSeeAll, 0), { passive: true });
  setInterval(showSeeAll, 1500);

  /* ── keyboard shortcuts ────────────────────────────────────────────────
     Plain letters belong to typing (any letter raises the hand and starts
     the question), so the shortcuts are Alt + a letter; Space (hold) talks,
     the arrows move between sections, ? lists them all and Esc steps back. */
  const click = (id) => () => $(id)?.click();
  const SHORTCUTS = [
    { keys: "Space (hold)", what: "Talk while held, let go to send" },
    { code: "KeyM", keys: "Alt+M", what: "Mic on or off", run: () => { if (!ear.supported) return; setOpen(!micOpen); showSay(micOpen ? "The mic is on. Just talk, and pause when you're done." : "Mic off.", true); } },
    { code: "KeyH", keys: "Alt+H", what: "Type a question, or close the typing box", run: click("pb-raise") },
    { code: "KeyP", keys: "Alt+P", what: "Pause, or carry on", run: () => { if (document.body.dataset.state === "talking") pauseKey.click(); } },
    { code: "KeyS", keys: "Alt+S", what: "On to the next sentence", run: click("pb-skip") },
    { code: "KeyY", keys: "Alt+Y", what: "My boards", run: click("pb-boards") },
    { code: "KeyR", keys: "Alt+R", what: "Read what PrepBot said", run: click("pb-words") },
    { code: "KeyK", keys: "Alt+K", what: "A hint (homework)", run: () => { if (style === "homework") $("pb-hint").click(); } },
    { code: "Digit1", keys: "Alt+1", what: "Teaching: checks in", run: () => document.querySelector('.pb-style__btn[data-style="check"]')?.click() },
    { code: "Digit2", keys: "Alt+2", what: "Teaching: lecture", run: () => document.querySelector('.pb-style__btn[data-style="lecture"]')?.click() },
    { code: "Digit3", keys: "Alt+3", what: "Teaching: homework", run: () => document.querySelector('.pb-style__btn[data-style="homework"]')?.click() },
    { code: "KeyU", keys: "Alt+U", what: "Upload a PDF or a photo", run: click("pb-upload") },
    { code: "KeyN", keys: "Alt+N", what: "New board", run: click("pb-new") },
    { code: "KeyO", keys: "Alt+O", what: "Whole canvas / back to PrepBot", run: click("pb-overview") },
    { keys: "← →", what: "The section before / after" },
    { keys: "Shift + arrows", what: "Slide the canvas" },
    { keys: "+ −", what: "Closer / further" },
    { keys: "0", what: "Back to where PrepBot is working" },
    { keys: "Home / End", what: "The first / last section" },
    { code: "KeyW", keys: "Alt+W", what: "Choose the handwriting", run: () => handTrigger?.click() },
    { code: "KeyV", keys: "Alt+V", what: "Choose the voice", run: () => voicePick?.open() },
    { code: "KeyT", keys: "Alt+T", what: "Hide or show the tools", run: click("pb-toolsbtn") },
    { code: "KeyB", keys: "Alt+B", what: "Open the menu", run: () => { ring.open(); $("pb-ring").querySelector(".pp-ring__group")?.focus(); } },
    { keys: "?", what: "This list" },
    { keys: "Esc", what: "Close this list, close the typing box, or stop PrepBot" },
  ];
  /* the list itself: the site's receipt */
  const keysBtn = $("pb-keys");
  const keysPanel = document.createElement("div");
  keysPanel.className = "pb-keys pp-receipt";
  keysPanel.hidden = true;
  keysPanel.setAttribute("role", "dialog");
  keysPanel.setAttribute("aria-label", "Keyboard shortcuts");
  keysPanel.innerHTML = `<div class="pp-receipt__paper pb-keys__paper"><div class="pb-keys__list"><p class="pb-keys__title">Keyboard shortcuts</p>${SHORTCUTS.map((s) => `<div class="pb-keys__row"><kbd>${s.keys}</kbd><span>${s.what}</span></div>`).join("")}</div></div>`;
  document.body.appendChild(keysPanel);
  const showKeys = (on) => { keysPanel.hidden = !on; keysBtn.setAttribute("aria-expanded", String(on)); };
  keysBtn.addEventListener("click", () => showKeys(keysPanel.hidden));
  document.addEventListener("pointerdown", (e) => { if (!keysPanel.hidden && !keysPanel.contains(e.target) && e.target !== keysBtn && !keysBtn.contains(e.target)) showKeys(false); });
  /* two more receipts: my boards, and what PrepBot said (to read, in larger letters) */
  const esc = (t) => String(t || "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  function receipt(key, title, fill) {
    const el = document.createElement("div");
    el.className = "pb-keys pp-receipt"; el.hidden = true;
    el.setAttribute("role", "dialog"); el.setAttribute("aria-label", title);
    el.innerHTML = `<div class="pp-receipt__paper pb-keys__paper"><p class="pb-keys__title">${title}</p><div class="pb-keys__list" tabindex="0"></div></div>`;
    document.body.appendChild(el);
    const list = el.querySelector(".pb-keys__list");
    const show = (on) => { if (on) fill(list); el.hidden = !on; key.setAttribute("aria-expanded", String(on)); };
    key.addEventListener("click", () => setTimeout(() => show(el.hidden), 0));
    document.addEventListener("pointerdown", (e) => { if (!el.hidden && !el.contains(e.target) && !key.contains(e.target)) show(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !el.hidden) { e.stopImmediatePropagation(); show(false); } }, true);
    return { el, list, show, again: () => fill(list) };
  }
  const boardsList = receipt($("pb-boards"), "My boards", (list) => {
    const kept = keeper.list();
    list.innerHTML = kept.map((b) => `<div class="pb-list__row" data-id="${esc(b.id)}"><button type="button" class="pb-list__open pp-plain">${esc(b.topic)}<small>${new Date(b.at).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small></button><button type="button" class="pb-list__x pp-plain" aria-label="Throw this board away" data-tip="Throw this board away">&times;</button></div>`).join("")
      || `<p class="pb-said">Your boards are kept here, on this device, when a lesson has begun.</p>`;
  });
  boardsList.list.addEventListener("click", (e) => {
    const id = e.target.closest(".pb-list__row")?.dataset.id;
    if (!id) return;
    if (e.target.closest(".pb-list__x")) { keeper.drop(id); boardsList.again(); return; }
    boardsList.show(false);
    openKept(keeper.list().find((b) => b.id === id));
  });
  receipt($("pb-words"), "What PrepBot said", (list) => {
    const { spoken, partial } = scheduler.record(), now = lesson.recorded ? "" : [...spoken, partial].filter(Boolean).map((b) => b.say || "").join(" ");
    const rows = [...lesson.transcript, ...(now ? [{ role: "tutor", text: now }] : [])];
    list.innerHTML = rows.map((t) => `<p class="pb-said${t.role === "learner" ? " is-you" : ""}"><b>${t.role === "learner" ? "You" : "PrepBot"}:</b> ${esc(t.text.replace(/\[cut in during: "(.*?)"\]/g, "$1"))}</p>`).join("") || `<p class="pb-said">Nothing yet. Ask PrepBot something.</p>`;
    list.scrollTop = list.scrollHeight;
  });

  /* the keys named in each tooltip */
  const tipKey = { "pb-skip": "Alt+S", "pb-boards": "Alt+Y", "pb-words": "Alt+R", "pb-mic": "Alt+M", "pb-raise": "Alt+H", "pb-hint": "Alt+K", "pb-upload": "Alt+U", "pb-new": "Alt+N", "pb-overview": "Alt+O", "pb-prev": "←", "pb-next": "→", "pb-toolsbtn": "Alt+T", "pb-handkey": "Alt+W" };
  for (const [id, k] of Object.entries(tipKey)) { const n = $(id); if (n?.dataset.tip) n.dataset.tip += ` (${k})`; }
  document.querySelectorAll(".pb-style__btn").forEach((b, i) => { b.dataset.tip += ` (Alt+${i + 1})`; });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" && inTool(e)) return;
    if (e.ctrlKey || e.metaKey) return;
    const typing = e.target === input || e.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || "");
    if (e.key === "Escape") {
      if (!keysPanel.hidden) { showKeys(false); return; }
      if (!form.hidden) { raise.click(); return; }
      if (scheduler.busy || document.body.dataset.state === "talking") cutIn();
      return;
    }
    if (e.altKey) {
      const sc = SHORTCUTS.find((s) => s.code === e.code);
      if (sc?.run) { e.preventDefault(); e.stopImmediatePropagation(); sc.run(); }
      return;
    }
    if (e.key === "?" && !typing) { e.preventDefault(); e.stopImmediatePropagation(); showKeys(keysPanel.hidden); }
  }, true);

  window.__pb = { board, scheduler, voice, lesson, cutIn, redraw, teacher, ask, keeper }; // for tests

  /* opened from a side rail or PrepBot's chat: a frame inside another page */
  if (params.get("embed") === "1") document.body.classList.add("pb-embed");

  /* "Load question" on the page around the frame (rail-tool.js sendQuestion): a fresh
     board, the question laid down as the lesson's material (the learner's own line is
     cut at 400 characters, a question with its options can be longer), and PrepBot
     asked to explain it. Only a page of this site may send one. */
  window.addEventListener("message", (e) => {
    if (e.origin !== location.origin || e.data?.type !== "pp-board-question") return;
    const text = String(e.data.text || "").trim().slice(0, 8000);
    if (!text) return;
    $("pb-new").click();
    lesson.material = text;
    lesson.materialName = String(e.data.name || "This question").slice(0, 80);
    showDoc();
    ask(style === "homework"
      ? `Help me work through ${lesson.materialName.toLowerCase()} one step at a time.`
      : `Explain ${lesson.materialName.toLowerCase()} to me.`);
  });
  if (window.parent !== window) { try { window.parent.postMessage({ type: "pp-board-ready" }, location.origin); } catch { /* not our page */ } }

  const fixture = params.get("fixture");
  const asked = (params.get("q") || "").trim().slice(0, 400);
  if (fixture && params.get("instant") === "1") {
    for await (const raw of fixtureBeats(fixture)) { const b = cleanBeat(raw); if (b && needsChem(b.do)) { await loadChem(); b.do = labs.work(b.do); } if (b) for (const x of opened(b)) await board.play(x, 0); }
    document.body.dataset.done = "1";
  } else if (fixture) {
    lesson.topic = fixture;
    runTurn(fixtureBeats(fixture));
  } else if (asked) {
    /* "/explainer <question>" from the chat: start on it straight away */
    lesson.topic = asked;
    lesson.transcript.push({ role: "learner", text: asked });
    openMicForLesson();
    runTurn(liveBeats(asked));
  } else {
    await Promise.race([whoIsHere, new Promise((r) => setTimeout(r, 2500))]); // whose boards are kept here
    starters();
  }
})();
