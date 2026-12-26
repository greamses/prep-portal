/* The 3D graph as a short video. Nothing is filmed off the screen: every frame is worked out for
   its own moment and drawn at full size, then handed to the browser's video encoder. A slow machine
   takes longer, and its video is just as smooth. Loaded when its button is first pressed. */
import { mp4 } from "./mp4.js";
import { camera } from "./model.js";
import { UI } from "/utils/components/ui-icons.js";

const FPS = 30, FINE = 2.5; // pixels of the video to one of the layout below
const SHAPES = { tall: ["Tall", 432, 768], square: ["Square", 432, 432], wide: ["Wide", 768, 432] };
const SITE = "prepportal.com.ng";
const CODECS = ["avc1.640028", "avc1.4d0028", "avc1.42e028"];

const ease = (x) => x * x * (3 - 2 * x);
const mix = (a, b, k) => a + (b - a) * k;
// a page in the background is still given messages at once, though its timers are slowed down
const breathe = () => new Promise((done) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); done(); }; c.port2.postMessage(0); });

/** What the model and the camera do at `s`, from 0 to 1 through the clip. */
export function moment(doc, move, s) {
  const { view } = doc;
  if (move === "turn") return { view: { ...view, yaw: view.yaw + 360 * s }, step: doc.step, vars: doc.vars };
  if (move === "build") {
    // every step has the same time, and the finished model has a little more
    const n = doc.steps.length, at = s * (n + 0.8), step = Math.min(n - 1, Math.floor(at));
    const seen = (k) => {
      const v = doc.views?.[Math.max(0, k)];
      return v ? { size: v[0], z: v[1], yaw: v[2], pitch: 3, zoom: 1 } : { size: view.size, z: view.z, yaw: view.yaw, pitch: view.pitch, zoom: view.zoom };
    };
    const from = seen(step - 1), to = seen(step), k = step ? ease(Math.min(1, (at - step) / 0.45)) : 1, now = { ...view };
    for (const key of Object.keys(to)) now[key] = mix(from[key], to[key], k);
    now.yaw += 70 * (s - 1);
    return { view: now, step, vars: doc.vars, caption: doc.steps[step][0] };
  }
  if (move.startsWith("slide:")) {
    // out to both ends and home again, starting from where the slider stands
    const letter = move.slice(6), [value, low, high, by] = doc.vars[letter];
    const place = Math.min(1, Math.max(0, (value - low) / (high - low || 1)));
    const now = low + (high - low) * (0.5 - 0.5 * Math.cos(2 * Math.PI * s + Math.acos(1 - 2 * place)));
    const kept = by >= 1 ? Math.round(now / by) * by : now; // a count stays whole
    return { view: { ...view, yaw: view.yaw + 14 * Math.sin(2 * Math.PI * s) }, step: doc.step, vars: { ...doc.vars, [letter]: [Number(kept.toFixed(4)), low, high, by] } };
  }
  return { view, step: doc.step, vars: doc.vars };
}

async function settings(width, height) {
  if (typeof VideoEncoder !== "function") return null;
  for (const codec of CODECS) {
    const config = { codec, width, height, framerate: FPS, bitrate: Math.round(width * height * FPS * 0.14), avc: { format: "avc" } };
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
      <div class="space-video-screen"><canvas></canvas><video controls loop playsinline muted hidden></video></div>
      <div class="space-video-side">
        <div class="space-video-choices">
          <h3 id="space-video-move">Movement</h3><div role="group" aria-labelledby="space-video-move" data-pick="move"></div>
          <h3 id="space-video-shape">Shape</h3><div role="group" aria-labelledby="space-video-shape" data-pick="shape"></div>
          <h3 id="space-video-long">Seconds</h3><div role="group" aria-labelledby="space-video-long" data-pick="long"></div>
        </div>
        <progress max="1" value="0" hidden aria-label="How much of the video is ready"></progress>
        <p role="status"></p>
        <div class="space-video-acts">
          <button type="button" class="pp-sticky pp-sticky--c3 pp-note-btn" data-do="make">Make video</button>
          <button type="button" class="pp-sticky pp-sticky--c2 pp-note-btn" data-do="stop" hidden>Stop</button>
          <a class="pp-sticky pp-sticky--c3 pp-note-btn" data-do="save" hidden>Save</a>
          <button type="button" class="pp-sticky pp-sticky--c1 pp-note-btn" data-do="share" hidden>Share</button>
          <button type="button" class="pp-sticky pp-sticky--c2 pp-note-btn" data-do="again" hidden>Make another</button>
        </div>
      </div>
    </div>
    <canvas class="space-video-paper" hidden></canvas>`;
  root.append(box);
  const get = (s) => box.querySelector(s), act = (name) => get(`[data-do="${name}"]`);
  const screen = get("canvas"), player = get("video"), paper = get(".space-video-paper"), say = get("[role=status]"), bar = get("progress");
  const picked = { move: "turn", shape: "tall", long: "10" };
  let doc, title, film = null, turn = 0, address = "", file = null, model, modelKey;

  function choices(name, list) {
    get(`[data-pick="${name}"]`).replaceChildren(...list.map(([value, words]) => {
      const b = el("button", "ca-soft-btn ca-soft-btn--sm", { type: "button", textContent: words });
      b.setAttribute("aria-pressed", String(picked[name] === value));
      b.onclick = () => {
        picked[name] = value;
        for (const other of b.parentElement.children) other.setAttribute("aria-pressed", String(other === b));
        preview();
      };
      return b;
    }));
  }

  /** One frame, everything on it, onto `target`. */
  async function frame(target, s, fine, sharp, stale) {
    const [, w, h] = SHAPES[picked.shape], now = moment(doc, picked.move, s);
    const key = JSON.stringify([now.step, now.vars]);
    if (key !== modelKey) {
      const next = prepare({ ...doc, step: now.step, vars: now.vars });
      if (!next.error) model = next;
      modelKey = key;
    }
    const cam = camera(now.view, w, h), wide = Math.round(w * fine), high = Math.round(h * fine);
    const picture = await film.draw({ model, doc: { ...doc, step: now.step, vars: now.vars }, cam, t: s * picked.long, fine, sharp, rough: target === screen, paper, stale });
    if (!picture || stale()) return false;
    if (target.width !== wide || target.height !== high) Object.assign(target, { width: wide, height: high });
    const g = target.getContext("2d"), style = getComputedStyle(box);
    const ground = style.getPropertyValue("--surface-primary").trim(), ink = style.getPropertyValue("--ink").trim();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingQuality = "high";
    g.fillStyle = ground;
    g.fillRect(0, 0, wide, high);
    g.drawImage(paper, 0, 0, wide, high);
    g.drawImage(picture, 0, 0, wide, high);
    g.setTransform(fine, 0, 0, fine, 0, 0);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const plate = (words, font, y, room) => {
      g.font = font;
      const lines = [""];
      for (const word of words.split(" ")) {
        const longer = (lines.at(-1) + " " + word).trim();
        if (g.measureText(longer).width > w - 72 && lines.at(-1)) lines.push(word);
        else lines[lines.length - 1] = longer;
      }
      const across = Math.max(...lines.map((l) => g.measureText(l).width)) + 24, tall = lines.length * room + 8;
      g.globalAlpha = 0.88;
      g.fillStyle = ground;
      g.fillRect((w - across) / 2, y - room / 2 - 4, across, tall);
      g.globalAlpha = 1;
      g.fillStyle = ink;
      lines.forEach((l, n) => g.fillText(l, w / 2, y + n * room));
    };
    if (now.caption) plate(now.caption, `700 20px ${style.getPropertyValue("--font-display")}`, h > w ? 74 : 36, 28);
    plate(SITE, `600 13px ${style.getPropertyValue("--font-mono")}`, h - (h > w ? 52 : 22), 16);
    return true;
  }

  /** The movement on a small screen, for as long as nothing else is asked. */
  async function preview(words = "") {
    const mine = ++turn, stale = () => mine !== turn;
    clear();
    say.textContent = words;
    const began = performance.now();
    try {
      while (!stale()) {
        await new Promise(requestAnimationFrame);
        if (stale() || !(await frame(screen, ((performance.now() - began) / 1000 / picked.long) % 1, 0.9, 1, stale))) continue;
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
    if (address) URL.revokeObjectURL(address);
    address = "";
    file = null;
    player.removeAttribute("src");
    player.load();
    stage("ready");
    say.textContent = "";
  }
  function stage(name) {
    box.dataset.stage = name;
    for (const [key, when] of Object.entries({ make: "ready", stop: "making", save: "done", again: "done" })) act(key).hidden = when !== name;
    act("share").hidden = name !== "done" || !navigator.canShare?.({ files: [file] });
    get(".space-video-choices").hidden = name !== "ready";
    bar.hidden = name !== "making";
    player.hidden = name !== "done";
    screen.hidden = name === "done";
  }

  async function make() {
    const mine = ++turn, stale = () => mine !== turn;
    const [, w, h] = SHAPES[picked.shape], width = w * FINE, height = h * FINE, total = picked.long * FPS;
    stage("making");
    act("stop").focus();
    bar.value = 0;
    say.textContent = "Getting ready";
    let encoder, wake, failed;
    try {
      const config = await settings(width, height);
      if (!config) {
        if (!stale()) back("This browser cannot make videos. Try the newest Chrome, Edge or Safari.");
        return;
      }
      wake = await navigator.wakeLock?.request("screen").catch(() => null);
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
      // twice before the start: once to get the model ready, once to see how long a frame takes here
      let sharp = 1.5, began = 0;
      for (let n = 0; n < 2; n++) {
        began = performance.now();
        if (!(await frame(canvas, 0, FINE, sharp, stale))) return;
        await breathe();
      }
      if (performance.now() - began > 300) sharp = 1;
      began = performance.now();
      for (let n = 0; n < total; n++) {
        if (!(await frame(canvas, n / total, FINE, sharp, stale))) return;
        if (failed) throw failed;
        const picture = new VideoFrame(canvas, { timestamp: Math.round((n * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
        encoder.encode(picture, { keyFrame: n % (2 * FPS) === 0 });
        picture.close();
        small.setTransform(1, 0, 0, 1, 0, 0);
        small.drawImage(canvas, 0, 0, screen.width, screen.height);
        bar.value = (n + 1) / total;
        if (n % 10 === 9) {
          const left = Math.ceil(((performance.now() - began) / (n + 1)) * (total - 1 - n) / 1000);
          say.textContent = left > 90 ? `About ${Math.round(left / 60)} minutes left` : `About ${left} seconds left`;
        }
        do await breathe(); while (encoder.encodeQueueSize > 4 && !failed && !stale());
        if (stale()) return;
      }
      await encoder.flush();
      if (failed) throw failed;
      if (stale()) return;
      const clip = mp4({ frames, config: decoder, width, height, fps: FPS });
      file = new File([clip], title.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".mp4", { type: "video/mp4" });
      address = URL.createObjectURL(file);
      player.src = address;
      Object.assign(act("save"), { href: address, download: file.name });
      stage("done");
      say.textContent = `Your video is ready: ${picked.long} seconds, ${(file.size / 1e6).toFixed(1)} MB.`;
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
  act("share").onclick = () => navigator.share({ files: [file], title }).catch(() => {});
  box.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); close(); }
  });

  /** words: what the model's sliders are called, by letter. */
  return async function open(next, name, words, timed) {
    doc = structuredClone(next);
    title = name;
    modelKey = null;
    const moves = [["turn", "Turn round"]];
    if (doc.steps?.length > 1) moves.push(["build", "Build it"]);
    for (const k of Object.keys(doc.vars)) moves.push(["slide:" + k, words[k] || "Slider " + k]);
    if (timed) moves.push(["still", "Stand still"]);
    if (!moves.some(([k]) => k === picked.move)) picked.move = "turn";
    choices("move", moves);
    choices("shape", Object.entries(SHAPES).map(([k, [words]]) => [k, words]));
    choices("long", ["5", "10", "15"].map((n) => [n, n]));
    box.hidden = false;
    for (const other of root.children) if (other !== box) other.inert = true;
    stage("ready");
    act("make").focus();
    film = await viewer.film();
    if (!box.hidden) preview();
    else { film.end(); film = null; }
  };
}
