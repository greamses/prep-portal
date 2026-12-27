/* The 3D graph as a short video. Nothing is filmed off the screen: every frame is worked out for
   its own moment and drawn at full size, then handed to the browser's video encoder. A slow machine
   takes longer, and its video is just as smooth. Loaded when its button is first pressed. */
import { mp4 } from "./mp4.js";
import { back, facing, roomCamera, trip, wayIn } from "./room.js";
import { camera, cutter } from "./model.js";
import { ENDING, drawCaption, drawRow, planFilm, setLine, swing } from "./film.js";
import { pick } from "./pick.js";
import { compose, library, perform, squeeze } from "./orchestra.js";
import { createDial } from "/utils/components/dial.js";
import { setTip } from "/utils/components/tooltip.js";
import { UI } from "/utils/components/ui-icons.js";

const FINE = 2.5; // pixels of the video to one of the layout below
const SHAPES = { tall: ["Tall", 432, 768], square: ["Square", 432, 432], wide: ["Wide", 768, 432] };
const BOTH = ["tall", "wide"];
const LENGTHS = { clip: [3, 20, 1], film: [20, 60, 5] }; // seconds: from, to, by

const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const BLUE = "var(--accent-secondary)", RED = "var(--accent-danger)", GOLD = "var(--accent-primary)", GREEN = "var(--accent-success)", GREY = "var(--text-tertiary)";
const frameOf = (x, y, w, h, tone) => svg(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${tone}"/><path d="M10 9.200v5.600l4.800-2.800z" fill="#fff"/>`);
const knob = (tone, turned) => svg(`<circle cx="12" cy="12" r="9.6" fill="${tone}"/><circle cx="12" cy="12" r="6.4" fill="#fff"/><path d="M11 12V5.200h2V12z" fill="${RED}" transform="rotate(${turned} 12 12)"/><circle cx="12" cy="12" r="2.4" fill="${GREY}"/>`);
const ICON = {
  turn: svg(`<path d="M12 7.400 16.600 10v5L12 17.600 7.400 15v-5z" fill="${GOLD}"/><path d="M12 12.600 16.600 10v5L12 17.600z" fill="${RED}"/><path d="M3.600 14.600A9 9 0 0 1 12 3a9 9 0 0 1 7 3.400" fill="none" stroke="${BLUE}" stroke-width="2.400"/><path d="M20.400 9.400A9 9 0 0 1 12 21a9 9 0 0 1-7-3.400" fill="none" stroke="${BLUE}" stroke-width="2.400"/><path d="M21.600 2.800v5.600h-5.600zM2.400 21.200v-5.600H8z" fill="${BLUE}"/>`),
  build: svg(`<path d="M2.600 3.400h2.200l2 2.800 2-2.800H11L7.900 7.600l3.300 4.400H9L6.800 9l-2.200 3H2.400l3.300-4.400z" fill="${BLUE}"/><path d="M13.400 5h7.800v2h-7.800zM13.400 8.600h7.800v2h-7.800z" fill="${GREY}"/><path d="M3 14h5.600v7H3z" fill="${GREEN}"/><path d="M9.400 14H15v7H9.400z" fill="${GOLD}"/><path d="M15.800 14h5.600v7h-5.600z" fill="${RED}"/>`),
  still: svg(`<circle cx="12" cy="13" r="8.600" fill="${BLUE}"/><circle cx="12" cy="13" r="6" fill="#fff"/><path d="M11 8.600h2V13l3.200 2.200-1.100 1.700L11 14z" fill="${RED}"/><path d="M9.400 1.600h5.200v2.200H9.400z" fill="${GREY}"/>`),
  tall: frameOf(6, 1.6, 12, 20.8, BLUE),
  square: frameOf(3.4, 3.4, 17.2, 17.2, GOLD),
  wide: frameOf(1.4, 5.600, 21.2, 12.8, GREEN),
  both: svg(`<rect x="1.4" y="2.4" width="9" height="16" fill="${BLUE}"/><path d="M4.400 7.800v5l4.200-2.500z" fill="#fff"/><rect x="8.600" y="11.600" width="14.400" height="9.600" fill="#fff"/><rect x="9.600" y="12.600" width="12.400" height="7.600" fill="${GREEN}"/><path d="M14.200 14v4.800l4-2.400z" fill="#fff"/>`),
  close: svg(`<path d="M15.200 13.400 22 20.200 20.200 22l-6.800-6.800z" fill="${GREY}"/><circle cx="9.800" cy="9.800" r="8" fill="${BLUE}"/><circle cx="9.800" cy="9.800" r="5.600" fill="#fff"/><path d="M8.800 6.600h2v2.200H13v2h-2.200V13h-2v-2.200H6.600v-2h2.200z" fill="${RED}"/>`),
  make: svg(`<circle cx="12" cy="12" r="10" fill="#fff"/><circle cx="12" cy="12" r="10" fill="none" stroke="${RED}" stroke-width="2"/><circle cx="12" cy="12" r="5.800" fill="${RED}"/>`),
  music: svg(`<path d="M8.400 4.800 20 2.400v3.800L8.400 8.600z" fill="${BLUE}"/><path d="M8.400 6h2v12h-2zM18 4h2v11.400h-2z" fill="${BLUE}"/><ellipse cx="7" cy="18.200" rx="3.600" ry="2.900" fill="${RED}"/><ellipse cx="16.600" cy="15.600" rx="3.600" ry="2.900" fill="${GOLD}"/>`),
  effects: svg(`<path d="M3 14.600 13.800 3.800l4 4L7 18.600 2.200 19.400z" fill="${GOLD}"/><path d="M13.800 3.800 16 1.600l4 4-2.200 2.200z" fill="${RED}"/><path d="M12 19.600c1.600-2.400 2.800 2.400 4.400 0s2.800 2.400 4.400 0" fill="none" stroke="${BLUE}" stroke-width="2.200"/>`),
  walk: svg(`<path d="M4 2h13v20H4z" fill="${BLUE}"/><path d="M7 5h7v17H7z" fill="#fff"/><path d="M22 11.800h-7V8.600L9.800 13l5.200 4.400v-3.200h7z" fill="${RED}"/>`),
  stop: svg(`<rect x="5" y="5" width="14" height="14" fill="${RED}"/>`),
};
const SITE = "prepportal.com.ng";
const CODECS = ["avc1.640028", "avc1.4d0028", "avc1.42e028"];

// a page in the background is still given messages at once, though its timers are slowed down
const breathe = () => new Promise((done) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); done(); }; c.port2.postMessage(0); });

/** What the model and the camera do at `s`, from 0 to 1 through a clip of so many seconds. */
export function moment(doc, move, s, seconds = 10) {
  const { view } = doc;
  if (move === "turn") return { view: { ...view, yaw: view.yaw + 360 * s }, step: doc.step, vars: doc.vars };
  if (move === "close") {
    // from the whole model into the place the reader has zoomed in on, a while there, and back
    const hold = Math.min(0.5, 2 / seconds), way = (1 - hold) / 2, ease = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
    const near = ease(s / way) * (1 - ease((s - way - hold) / way)), zoom = view.zoom ** near, away = (1 / zoom - 1) / (1 / view.zoom - 1); // the place grows evenly, without sliding off
    const seen = { ...view, zoom, x: (view.x || 0) * away, y: (view.y || 0) * away, rise: (view.rise || 0) * away, yaw: view.yaw + 12 * Math.sin(2 * Math.PI * s) };
    return { view: seen, step: doc.step, vars: doc.vars, near };
  }
  if (move === "walk") {
    // in through the door for the first part, then once round the room
    const start = { ...view, zoom: 1, x: 0, y: 0, rise: 0 }, cut = cutter(doc), vars = cut ? { ...doc.vars, [cut]: [doc.vars[cut][1], ...doc.vars[cut].slice(1)] } : doc.vars, part = doc.room.ways ? 0.25 : 0.4, k = Math.min(1, s / part), pose = wayIn(doc.room, start, k), r = Math.max(0, (s - part) / (1 - part));
    if (doc.room.ways && k === 1) {
      const { at, look } = doc.room.film;
      return { view: { ...start, pose: trip(doc.room, pose, facing(doc.room, look, 0, null, at)).pose(r) }, step: doc.step, vars };
    }
    const e = r * r * (3 - 2 * r), yaw = pose.yaw + 360 * e, pitch = pose.pitch + 14 * Math.sin(4 * Math.PI * e);
    const at = k < 1 ? pose.at : pose.at.map((c, i) => c + 0.12 * doc.room.reach * (back(yaw, 0)[i] - back(pose.yaw, 0)[i]));
    return { view: { ...start, pose: { at, yaw, pitch } }, step: doc.step, vars };
  }
  if (move.startsWith("slide:")) {
    const letter = move.slice(6);
    return { view: { ...view, yaw: view.yaw + 14 * Math.sin(2 * Math.PI * s) }, step: doc.step, vars: { ...doc.vars, [letter]: swing(doc.vars[letter], s) } };
  }
  return { view, step: doc.step, vars: doc.vars };
}

async function settings(width, height, fps) {
  if (typeof VideoEncoder !== "function") return null;
  for (const codec of CODECS) {
    const config = { codec, width, height, framerate: fps, bitrate: Math.round(width * height * fps * (fps < 30 ? 0.06 : 0.14)) /* a film mostly stands still */, avc: { format: "avc" } };
    try { if ((await VideoEncoder.isConfigSupported(config)).supported) return config; } catch { /* the next one */ }
  }
  return null;
}

const el = (tag, className, props = {}) => Object.assign(document.createElement(tag), { className }, props);

export function videoPanel(root, { viewer, prepare }) {
  const box = el("section", "space-video", { hidden: true, tabIndex: -1 }); // a press on its paper keeps the keys here
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", "Make a video");
  box.innerHTML = `
    <header><h2>Make a video</h2><button type="button" class="ca-dock-btn" data-do="close" aria-label="Close" data-tip="Close">${UI.close()}</button></header>
    <div class="space-video-body">
      <div class="space-video-screen"><canvas></canvas><video controls loop playsinline hidden></video></div>
      <div class="space-video-side">
        <div class="space-video-choices">
          <h3 id="space-video-move">Movement<small></small></h3><div role="group" aria-labelledby="space-video-move" data-pick="move"></div>
          <h3 id="space-video-shape">Shape<small></small></h3><div role="group" aria-labelledby="space-video-shape" data-pick="shape"></div>
          <h3 id="space-video-sound">Sound<small></small></h3><div role="group" aria-labelledby="space-video-sound" data-pick="sound"></div>
          <h3>Seconds</h3><div class="space-video-time"></div>
        </div>
        <progress max="1" value="0" hidden aria-label="How much of the video is ready"></progress>
        <p role="status"></p>
        <div class="space-video-acts">
          ${[["make", "Make the video", ICON.make], ["stop", "Stop", ICON.stop], ["save", "Save", UI.download()], ["save2", "Save the wide one", ICON.wide], ["share", "Share", UI.share()], ["again", "Make another", UI.again()]].map(([name, words, icon]) =>
            `<${name.startsWith("save") ? "a" : 'button type="button"'} class="space-video-act pp-plain" data-do="${name}" aria-label="${words}" data-tip="${words}" data-tip-side="bottom" ${name === "make" ? "" : "hidden"}>${icon}</${name.startsWith("save") ? "a" : "button"}>`).join("")}
        </div>
      </div>
    </div>
    <canvas class="space-video-paper" hidden></canvas>`;
  root.append(box);
  const get = (s) => box.querySelector(s), act = (name) => get(`[data-do="${name}"]`);
  const screen = get("canvas"), player = get("video"), paper = get(".space-video-paper"), say = get("[role=status]"), bar = get("progress");
  const shapes = () => (picked.shape === "both" ? BOTH : [picked.shape]);
  const picked = { move: "turn", shape: "tall", clip: 10, film: 60, music: true, effects: true };
  const chance = () => Math.floor(Math.random() * 2 ** 31);
  let seed = chance(), last = "", tune = null, speaker = null, playing = null, began = 0;
  let doc, title, film = null, turn = 0, addresses = [], files = [], model, modelKey, story = null, words = {};
  let shape = "tall", target = null, plain = null, grown = -1, aimed = null; // the shape being drawn; the picture before the newest part; the part in a close-up
  const length = () => (picked.move === "build" ? "film" : "clip"), seconds = () => picked[length()];
  const dial = createDial({
    label: "Seconds", min: 3, max: 20, value: 10, tone: "--accent-secondary",
    onInput: (v) => { picked[length()] = v; },
    onChange: () => preview(),
  });
  dial.el.classList.add("ca-dial");
  dial.el.querySelector(".pp-dial__label").textContent = "";
  get(".space-video-time").append(dial.el);

  /** list: [value, words, icon] */
  function choices(name, list) {
    const row = get(`[data-pick="${name}"]`), chosen = get(`#space-video-${name} small`);
    row.replaceChildren(...list.map(([value, words, icon]) => {
      const b = el("button", "space-video-pick pp-plain", { type: "button", innerHTML: icon });
      b.setAttribute("aria-label", words);
      setTip(b, words);
      const paint = () => {
        const on = picked[name] === value;
        b.setAttribute("aria-pressed", String(on));
        if (on) chosen.textContent = words;
      };
      paint();
      b.onclick = () => {
        picked[name] = value;
        for (const other of row.children) other.setAttribute("aria-pressed", "false");
        paint();
        if (name === "move") setLength();
        preview();
      };
      return b;
    }));
  }
  /** Music, the sounds of the drawing, and another piece of music. */
  function soundRow() {
    const row = get('[data-pick="sound"]'), name = get("#space-video-sound small");
    const button = (words, icon, press) => {
      const b = el("button", "space-video-pick pp-plain", { type: "button", innerHTML: icon });
      b.setAttribute("aria-label", words);
      setTip(b, words);
      b.onclick = press;
      return b;
    };
    const paint = () => { name.textContent = picked.music ? tune?.piece.title || "" : ""; another.disabled = !picked.music; };
    const flip = (key, words) => {
      const b = button(words, ICON[key], () => {
        picked[key] = !picked[key];
        b.setAttribute("aria-pressed", String(picked[key]));
        paint();
        preview();
      });
      b.setAttribute("aria-pressed", String(picked[key]));
      return b;
    };
    const another = button("Another piece", UI.dice(), () => { last = tune?.piece.title || ""; seed = chance(); preview(); });
    row.replaceChildren(flip("music", "Music"), flip("effects", "Effects"), another);
    soundRow.paint = paint;
    paint();
  }
  /** Compose for what is chosen now. The orchestra plays it when `tune.play()` is first asked. */
  async function score(stale) {
    if (!picked.music && !picked.effects) { tune = null; return; }
    const key = [seed, seconds(), picked.move === "build", picked.music, picked.effects].join();
    if (tune?.key === key) { story?.snap(tune.piece.beat); return; } // the same moments, set out for another shape
    tune = null;
    try {
      const { scores } = await library(), long = seconds();
      if (stale()) return;
      const wish = { seed, seconds: long, arrival: story ? long - ENDING : long - Math.max(1.2, Math.min(3, long * 0.25)), not: last, music: picked.music, effects: picked.effects };
      story?.snap(compose(scores, wish).beat);
      const piece = compose(scores, { ...wish, marks: story ? story.marks() : [] });
      let sound = null;
      tune = { key, piece, play: async (stop) => (sound ||= await perform(piece, stop)) };
    } catch (error) { console.error(error); } // a video without music is still a video
    soundRow.paint();
  }
  function hush() {
    playing?.stop();
    playing = null;
  }
  /** The music beside the small picture, at the same place in it. */
  function sing(sound) {
    hush();
    if (!speaker || document.hidden) return;
    speaker.resume();
    playing = new AudioBufferSourceNode(speaker, { buffer: sound, loop: true });
    playing.connect(speaker.destination);
    playing.start(0, ((performance.now() - began) / 1000) % sound.duration);
    playing.sound = sound;
  }
  let waiting = null;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { waiting = playing?.sound; hush(); player.pause(); }
    else if (waiting && !box.hidden && box.dataset.stage === "ready") { sing(waiting); waiting = null; }
  });
  function setLength() {
    const [from, to, by] = LENGTHS[length()];
    dial.setRange(from, to, seconds(), by);
  }
  /** What "Build it" shows and when; worked out once for each shape and length. */
  async function plan(stale) {
    if (picked.move === "close" && !aimed) {
      const [, w, h] = SHAPES[shape], next = prepare(doc), hit = next.error ? null : pick(next, camera(doc.view, w, h), w / 2, h / 2);
      const node = hit && doc.nodes.find((n) => n.id === hit.id), set = node && await setLine(node.eq);
      if (stale()) return false;
      modelKey = null;
      aimed = node ? { name: node.name, row: { ...(set || { text: node.eq }), tone: next.patches.find((p) => p.id === hit.id).swatch } } : {};
    }
    if (picked.move !== "build") { story = null; return true; }
    const key = shape + picked.film, [, w, h] = SHAPES[shape];
    if (story?.key !== key) {
      await Promise.all(["700 18px", "italic 400 16px"].map((f) => document.fonts.load(f + ' "STIX Two Text"').catch(() => {}))); // for the captions
      say.textContent = "Setting out the equations";
      const next = await planFilm(doc, title, w, h, picked.film, stale, words);
      if (!next || stale()) return false;
      story = { ...next, key };
      say.textContent = "";
    }
    return true;
  }

  /** One frame, everything on it, onto `target`. */
  async function frame(to, s, fine, sharp, stale) {
    const [, w, h] = SHAPES[shape], now = story ? story.at(s) : moment(doc, picked.move, s, seconds());
    const shown = { ...doc, step: now.step, vars: now.vars || doc.vars, nodes: now.nodes || doc.nodes };
    const key = JSON.stringify([now.step, now.vars, now.key]);
    if (key !== modelKey) {
      const next = prepare(shown);
      if (!next.error) model = next;
      modelKey = key;
    }
    const [mx, my, mw, mh] = story?.model || [0, 0, w, h];
    const cam = now.view.pose ? roomCamera(now.view.pose, now.view, mw, mh) : camera(now.view, mw, mh), wide = Math.round(w * fine), high = Math.round(h * fine);
    const picture = await film.draw({ model, doc: shown, cam, t: s * seconds(), fine, sharp, rough: to === screen, paper, stale });
    if (!picture || stale()) return false;
    if (to.width !== wide || to.height !== high) Object.assign(to, { width: wide, height: high });
    if (target !== to) { target = to; plain = null; grown = now.grown; }
    if (story && now.grown !== grown) {
      // a part has come: the picture as it was is kept, and fades away over the new one
      if (now.grown > grown) {
        plain ||= document.createElement("canvas");
        Object.assign(plain, { width: Math.round(mw * fine), height: Math.round(mh * fine) });
        plain.getContext("2d").drawImage(to, -Math.round(mx * fine), -Math.round(my * fine));
      } else plain = null;
      grown = now.grown;
    }
    const g = to.getContext("2d"), style = getComputedStyle(box);
    const ground = style.getPropertyValue("--surface-primary").trim(), ink = style.getPropertyValue("--ink").trim();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingQuality = "high";
    g.fillStyle = ground;
    g.fillRect(0, 0, wide, high);
    if (cam.at) { g.fillStyle = doc.room.tint; g.fillRect(Math.round(mx * fine), Math.round(my * fine), Math.round(mw * fine), Math.round(mh * fine)); } // dark beyond an open pipe
    for (const layer of [paper, picture]) g.drawImage(layer, Math.round(mx * fine), Math.round(my * fine), Math.round(mw * fine), Math.round(mh * fine));
    if (story && now.old && plain) {
      g.globalAlpha = now.old;
      g.drawImage(plain, Math.round(mx * fine), Math.round(my * fine));
      g.globalAlpha = 1;
    }
    g.setTransform(fine, 0, 0, fine, 0, 0);
    const css = (name) => style.getPropertyValue(name).trim(), mono = css("--font-mono");
    const look = { ink, paper: ground, row: css("--film-row"), now: css("--film-now"), quiet: css("--film-quiet"), pen: css("--accent-secondary"), serif: css("--ca-math"), mono };
    if (story) { story.write(g, now, look); return true; }
    if (picked.move === "close" && aimed?.name && now.near > 0.75) {
      g.save();
      g.beginPath();
      drawRow(g, aimed.row, [w * 0.04, h * 0.05, w * 0.92], { look });
      drawCaption(g, aimed.name, w / 2, h - (h > w ? 88 : 54), w, look);
      g.restore();
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `600 13px ${mono}`;
    const x = w / 2, y = h - (h > w ? 52 : 22), across = g.measureText(SITE).width + 24;
    g.globalAlpha = 0.88;
    g.fillStyle = ground;
    g.fillRect(x - across / 2, y - 11, across, 22);
    g.globalAlpha = 1;
    g.fillStyle = ink;
    g.fillText(SITE, x, y);
    return true;
  }

  /** The movement on a small screen, for as long as nothing else is asked. */
  async function preview(note = "") {
    const mine = ++turn, stale = () => mine !== turn;
    clear();
    hush();
    shape = shapes()[0];
    target = null;
    say.textContent = note;
    if (!film) return; // still opening: it plays as soon as the renderer is free
    try {
      if (!(await plan(stale))) return;
      await score(stale);
      if (stale()) return;
      if (note) say.textContent = note;
      began = performance.now();
      tune?.play(stale).then((sound) => { if (sound && !stale()) sing(sound); }).catch((error) => console.error(error));
      while (!stale()) {
        await new Promise(requestAnimationFrame);
        if (stale() || !(await frame(screen, ((performance.now() - began) / 1000 / seconds()) % 1, 0.9, 1, stale))) continue;
        box.dataset.frames = String(Number(box.dataset.frames || 0) + 1);
      }
    } catch (error) {
      console.error(error);
      say.textContent = "The picture stopped. Close this and open it again.";
    }
  }
  /** Back to the choices, with a word on why. */
  function back(words) {
    preview(words);
    act("make").focus();
  }
  function clear() {
    for (const a of addresses) URL.revokeObjectURL(a);
    addresses = [];
    files = [];
    player.removeAttribute("src");
    player.load();
    stage("ready");
    say.textContent = "";
  }
  function stage(name) {
    box.dataset.stage = name;
    for (const [key, when] of Object.entries({ make: "ready", stop: "making", save: "done", again: "done" })) act(key).hidden = when !== name;
    act("save2").hidden = name !== "done" || files.length < 2;
    act("share").hidden = name !== "done" || !navigator.canShare?.({ files });
    get(".space-video-choices").hidden = name !== "ready";
    bar.hidden = name !== "making";
    player.hidden = name !== "done";
    screen.hidden = name === "done";
  }

  async function make() {
    const mine = ++turn, stale = () => mine !== turn;
    hush();
    const list = shapes(), fps = picked.move === "build" ? 24 : 30, total = seconds() * fps; // a film moves gently: the frames of the cinema are enough
    stage("making");
    act("stop").focus();
    bar.value = 0;
    say.textContent = "Getting ready";
    let encoder, wake, failed;
    try {
      const configs = [];
      for (const k of list) configs.push(await settings(SHAPES[k][1] * FINE, SHAPES[k][2] * FINE, fps));
      if (configs.some((c) => !c)) {
        if (!stale()) back("This browser cannot make videos. Try the newest Chrome, Edge or Safari.");
        return;
      }
      shape = list[0];
      if (!(await plan(stale))) return;
      wake = await navigator.wakeLock?.request("screen").catch(() => null);
      // the sound first: it takes seconds, and the picture minutes
      await score(stale);
      if (stale()) return;
      if (tune) say.textContent = "The orchestra is playing";
      const heard = await tune?.play(stale).catch((error) => { console.error(error); return null; });
      if (stale()) return;
      const sound = heard ? await squeeze(heard) : null;
      if (stale()) return;
      for (const [turnOf, config] of configs.entries()) {
        shape = list[turnOf];
        const { width, height } = config;
        if (turnOf) { if (!(await plan(stale))) return; await score(stale); if (stale()) return; }
        const frames = [];
        let decoder;
        encoder = new VideoEncoder({
          output(chunk, about) {
            decoder ||= about?.decoderConfig;
            const data = new Uint8Array(chunk.byteLength);
            chunk.copyTo(data);
            frames.push({ data, key: chunk.type === "key" });
          },
          error: (e) => { failed = e; },
        });
        encoder.configure(config);
        const canvas = document.createElement("canvas"), small = screen.getContext("2d");
        Object.assign(screen, { width: Math.round(SHAPES[shape][1] * 0.9), height: Math.round(SHAPES[shape][2] * 0.9) });
        // twice before the start: once to get the model ready, once to see how long a frame takes here
        let sharp = 1.5, began = 0;
        target = null;
        for (let n = 0; n < 2; n++) {
          began = performance.now();
          if (!(await frame(canvas, story ? 0.999 : 0, FINE, sharp, stale))) return;
          await breathe();
        }
        const cost = performance.now() - began;
        if (cost > 300 || cost * total > 240e3) sharp = 1;
        began = performance.now();
        for (let n = 0; n < total; n++) {
          if (!(await frame(canvas, n / total, FINE, sharp, stale))) return;
          if (failed) throw failed;
          const picture = new VideoFrame(canvas, { timestamp: Math.round((n * 1e6) / fps), duration: Math.round(1e6 / fps) });
          encoder.encode(picture, { keyFrame: n % (2 * fps) === 0 });
          picture.close();
          small.setTransform(1, 0, 0, 1, 0, 0);
          small.drawImage(canvas, 0, 0, screen.width, screen.height);
          bar.value = (turnOf + (n + 1) / total) / list.length;
          if (n % 10 === 9) {
            const left = Math.ceil(((performance.now() - began) / (n + 1)) * (total * (list.length - turnOf) - 1 - n) / 1000);
            say.textContent = (list.length > 1 ? `${SHAPES[shape][0]}, ${turnOf + 1} of ${list.length}. ` : "") + (left > 90 ? `About ${Math.round(left / 60)} minutes left` : `About ${left} seconds left`);
          }
          do await breathe(); while (encoder.encodeQueueSize > 4 && !failed && !stale());
          if (stale()) return;
        }
        await encoder.flush();
        encoder.close();
        if (failed) throw failed;
        if (stale()) return;
        const clip = mp4({ frames, config: decoder, width, height, fps, sound });
        files.push(new File([clip], `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${shape}.mp4`, { type: "video/mp4" }));
      }
      addresses = files.map((f) => URL.createObjectURL(f));
      // shown once it knows its own size, so that nothing jumps; a phone may not load it until it is played
      await new Promise((go) => { player.onloadedmetadata = player.onerror = go; setTimeout(go, 1500); player.src = addresses[0]; });
      if (stale()) return;
      for (const [n, name] of ["save", "save2"].entries()) if (files[n]) Object.assign(act(name), { href: addresses[n], download: files[n].name });
      const says = files.length > 1 ? "Save the tall one" : "Save";
      act("save").innerHTML = files.length > 1 ? ICON.tall : UI.download();
      act("save").setAttribute("aria-label", says);
      setTip(act("save"), says, "bottom");
      stage("done");
      say.textContent = `${files.length > 1 ? "Your videos are ready" : "Your video is ready"}: ${seconds()} seconds, ${files.map((f) => (f.size / 1e6).toFixed(1) + " MB").join(" and ")}.${tune && !sound ? " It has no sound: this browser cannot put sound in a video." : ""}`;
      act("save").focus();
      player.play().catch(() => {});
    } catch (error) {
      if (stale()) return;
      console.error(error);
      back("The video stopped before it was finished. Close other tabs, or choose fewer seconds, and try again.");
    } finally {
      if (encoder && encoder.state !== "closed") encoder.close();
      wake?.release();
    }
  }

  function close() {
    turn++;
    clear();
    hush();
    speaker?.suspend();
    box.hidden = true;
    for (const other of root.children) if (other !== box) other.inert = false;
    film?.end();
    film = null;
    root.querySelector(".space-scene").focus({ preventScroll: true });
  }
  act("close").onclick = close;
  act("make").onclick = make;
  act("stop").onclick = () => back();
  act("again").onclick = () => back();
  act("share").onclick = () => navigator.share({ files, title }).catch(() => {});
  box.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); close(); }
  });

  /** words: what the model's sliders are called, by letter. */
  return async function open(next, name, called, timed) {
    doc = structuredClone(next);
    title = name;
    words = called;
    aimed = null;
    modelKey = null;
    const moves = [["turn", "Turn round", ICON.turn]];
    if (doc.steps?.length > 1) moves.push(["build", "Build it", ICON.build]);
    if (doc.room) moves.push(["walk", "Go inside", ICON.walk]);
    if (doc.view.zoom > 1.25) moves.push(["close", "Close-up", ICON.close]);
    for (const [n, k] of Object.keys(doc.vars).entries()) {
      const says = words[k] || "Slider " + k;
      moves.push(["slide:" + k, says, /colou?r/i.test(says) ? UI.palette() : knob([GOLD, BLUE, GREEN][n % 3], [-60, 60, 130][n % 3])]);
    }
    if (timed) moves.push(["still", "Stand still while time runs", ICON.still]);
    if (!moves.some(([k]) => k === picked.move)) picked.move = "turn";
    choices("move", moves);
    choices("shape", Object.entries(SHAPES).map(([k, [says]]) => [k, says, ICON[k]]).concat([["both", "Tall and wide, two videos", ICON.both]]));
    seed = chance(); // other music each time
    last = tune?.piece.title || "";
    tune = null;
    soundRow();
    setLength();
    story = null;
    speaker ||= window.AudioContext ? new AudioContext() : null; // made while a key is being pressed, or it may not play
    box.hidden = false;
    for (const other of root.children) if (other !== box) other.inert = true;
    stage("ready");
    act("make").focus();
    film = await viewer.film();
    if (!box.hidden) preview();
    else { film.end(); film = null; }
  };
}
