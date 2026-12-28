import { isCut, camera, project } from "./model.js";
import { back, between, facing, roomCamera, step as walkOn, through, trip, wayIn, within } from "./room.js";
import { labelLayer } from "./labels.js";
import { pick } from "./pick.js";
import { VIEW as ICON } from "./icons.js";
import { setTip } from "/utils/components/tooltip.js";

const nice = (span) => {
  const p = 10 ** Math.floor(Math.log10(span));
  return [1, 2, 5, 10].map((k) => k * p).find((s) => s >= span);
};
/** The same paper as the flat graph: fine lines, inked axes with arrowheads, numbered ticks. */
function graphPaper(canvas, cam, on, numbers, ratio = Math.min(2, devicePixelRatio)) {
  if (canvas.width !== Math.round(cam.width * ratio) || canvas.height !== Math.round(cam.height * ratio)) {
    canvas.width = Math.round(cam.width * ratio);
    canvas.height = Math.round(cam.height * ratio);
  }
  const g = canvas.getContext("2d"),
    style = getComputedStyle(canvas);
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, cam.width, cam.height);
  if (!on || cam.at) return; // no paper inside a model
  const ink = style.getPropertyValue("--ink"),
    face = style.getPropertyValue("--ca-math");
  const at = (x, y, z) => project(cam, x, y, z).slice(0, 2);
  function line(a, b, alpha, width) {
    g.globalAlpha = alpha;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.stroke();
  }
  g.strokeStyle = g.fillStyle = ink;
  g.lineCap = "round";
  const span = Math.min(cam.width, cam.height) / cam.scale;
  const step = nice(span / 9);
  // wide enough to lie under the place looked at, however far from the middle that is
  const size = Math.max(2, Math.min(150, Math.round((0.5 * span + Math.max(Math.abs(cam.x), Math.abs(cam.y))) / step))) * step;
  for (let k = -size; k <= size + step / 2; k += step) {
    line(at(k, -size, 0), at(k, size, 0), 0.11, 1);
    line(at(-size, k, 0), at(size, k, 0), 0.11, 1);
  }
  const top = cam.z + 0.43 * span;
  g.textBaseline = "middle";
  for (const [i, name] of ["x", "y", "z"].entries()) {
    const on = (d) => at(...[0, 1, 2].map((j) => (j === i ? d : 0)));
    const from = on(i === 2 ? 0 : -size),
      to = on(i === 2 ? top : size * 1.08);
    const dx = to[0] - from[0], dy = to[1] - from[1], length = Math.hypot(dx, dy);
    if (length < 40) continue; // looking straight along it
    const ux = dx / length, uy = dy / length;
    line(from, to, 1, 1.8);
    g.beginPath();
    g.moveTo(to[0] + ux * 5, to[1] + uy * 5);
    for (const side of [1, -1]) g.lineTo(to[0] - ux * 7 + side * uy * 5, to[1] - uy * 7 - side * ux * 5);
    g.fill();
    g.textAlign = "center";
    g.font = "italic 600 20px " + face;
    g.fillText(name, to[0] + ux * 18, to[1] + uy * 18);
    // numbers, unless this axis is turned so far away that they would pile up
    const gap = (length / (i === 2 ? top : 2.08 * size)) * step;
    if (gap < 15 || !numbers) continue;
    const every = gap < 30 ? 2 : 1;
    g.font = "14px " + face;
    // to one side of the axis: below the flat ones, left of the upright one
    const ox = i === 2 ? -8 : (uy > 0 ? -1 : 1) * Math.abs(uy) * 14, oy = i === 2 ? 0 : 13;
    g.textAlign = i === 2 ? "right" : "center";
    for (let k = i === 2 ? 1 : -Math.round(size / step); k * step < (i === 2 ? top : size) - step * 0.4; k++) {
      if (!k) continue;
      const p = on(k * step);
      line([p[0] - uy * 3, p[1] + ux * 3], [p[0] + uy * 3, p[1] - ux * 3], 1, 1.4);
      if (k % every) continue;
      g.globalAlpha = 0.72;
      g.fillText(String(Number((k * step).toFixed(6))).replace("-", "−"), p[0] + ox, p[1] + oy);
      g.globalAlpha = 1;
    }
  }
}

// One request in flight at most. Devices that block workers can still draw locally.
function canvasRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  let worker, previous, local;
  try {
    worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  } catch {}
  async function render(data, doc) {
    if (worker) {
      const frame = await new Promise((resolve) => {
        worker.onmessage = (event) => resolve(event.data);
        worker.onerror = () => {
          worker.terminate();
          worker = null;
          resolve(null);
        };
        worker.postMessage(data);
      });
      if (frame) return frame;
    }
    if (!local) {
      local = (await import("./raster.js")).rasterizer();
      data.doc = doc;
    }
    return local(data);
  }
  return {
    async draw(model, cam, detail, time, drag, doc, isolate) {
      const data = { cam, detail, time, drag, isolate };
      if (previous !== model) data.doc = doc;
      previous = model;
      const { w, h, pixels } = await render(data, doc);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.putImageData(new ImageData(pixels, w, h), 0, 0);
    },
    dispose() {
      worker?.terminate();
    },
  };
}

export async function viewport(root, start, save, labelEvents) {
  const get = (s) => root.querySelector(s);
  const stage = get(".space-stage"),
    view = get(".space-view"); // wider than the stage by the panel, so its middle is the free part's
  let canvas = get(".space-scene");
  const pace = { shifting: false, last: 0, timer: 0 }; // a slider on the move
  const quality = get("#space-quality");
  const LEVELS = [["auto", "Automatic"], ["0", "Light"], ["1", "Standard"], ["2", "High"], ["3", "Realistic"]];
  let level = "auto",
    axes = 2, // 2 all, 1 without numbers, 0 none
    labelsOn = true;
  const play = get("#space-time"),
    grid = get("#space-grid");
  const labels = labelLayer(view, labelEvents), tags = get("#space-tags");
  const pointers = new Map();
  let renderer,
    gpu = false;
  try {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
    if (gl) {
      const { webgl } = await import("./webgl.js");
      renderer = webgl(canvas, gl);
      canvas.addEventListener("learning", (e) => {
        stage.classList.toggle("is-learning", e.detail < 100);
        get(".space-learning").textContent = `Getting the model ready: ${e.detail}%`;
      });
      gpu = true;
    }
  } catch (e) {
    console.warn("Starting the Canvas view", e);
  }
  if (!gpu) {
    const replacement = canvas.cloneNode();
    canvas.replaceWith(replacement);
    canvas = replacement;
    renderer = canvasRenderer(canvas);
  }
  if (!gpu) LEVELS.pop(); // light and shadow need the graphics chip
  stage.dataset.engine = gpu ? "webgl" : "canvas";
  let model,
    doc,
    isolate,
    frame = 0,
    busy = false,
    dirty = false,
    running = false,
    filming = false, // a video has the renderer to itself
    active = true;
  let time = 0,
    last = 0,
    drag = false,
    settle,
    detail = 0,
    gridKey = "",
    fonts = false;
  let load = 0,
    frames = 0,
    samples = [],
    lastDrag = 0,
    rate = 0;

  function request() {
    dirty = true;
    if (active && !filming && !busy && !frame && model) frame = requestAnimationFrame(draw);
  }
  async function draw(now) {
    frame = 0;
    if (!active || filming) return;
    dirty = false;
    const w = view.clientWidth,
      h = view.clientHeight;
    if (!w || !h) return;
    const cam = pose ? roomCamera(pose, doc.view, w, h, 2 * stage.clientWidth - w) : camera(doc.view, w, h, 2 * stage.clientWidth - w);
    if (pose) cam.crowded = !!doc.room?.crowded;
    const key = JSON.stringify([cam, axes, document.documentElement.dataset.theme, fonts]);
    if (key !== gridKey) {
      graphPaper(get(".space-paper"), cam, axes > 0, axes > 1);
      gridKey = key;
    }
    if (running && last) time += Math.min(0.12, (now - last) / 1000);
    last = now;
    busy = true;
    let again = false;
    const drawn = model;
    try {
      again = await renderer.draw(model, cam, detail, time, drag || pace.shifting || (running && detail === 3), doc, isolate, () => model !== drawn);
    } catch (error) {
      console.error(error);
      get("#space-status").textContent = "The picture stopped. Go back to 2D and open 3D again.";
      running = false;
      return;
    } finally {
      busy = false;
    }
    labels.paint(model, cam, !drag && !pace.shifting, labelsOn);
    load ||= Math.round(performance.now() - start);
    stage.dataset.frames = String(++frames);
    if (drag) {
      if (lastDrag && now > lastDrag && now - lastDrag < 500) {
        samples.push(now - lastDrag);
        if (samples.length > 30) samples.shift();
        const ms = samples.reduce((a, b) => a + b, 0) / samples.length;
        rate = Math.round(1000 / ms);
        if (level === "3" && samples.length >= 18 && renderer.pace?.(ms)) samples = [];
        if (level === "auto" && samples.length >= 18) {
          const next = Math.min(2, Math.max(0, detail + (ms > 44 ? -1 : ms < 24 ? 1 : 0)));
          if (next !== detail) {
            detail = next;
            samples = [];
          }
        }
      }
      lastDrag = now;
    } else lastDrag = 0;
    // for the checks (scripts/check-space-browser.mjs); a learner has no use for it
    stage.dataset.info = `${gpu ? "WebGL 2" : "Canvas"} · level ${detail}${level === "3" ? " power " + renderer.power : ""} · ${load} ms load${rate ? ` · ${rate} fps` : ""}`;
    if (running || dirty || again === true) request();
  }
  function motion() {
    drag = true;
    clearTimeout(settle);
    settle = setTimeout(() => {
      drag = false;
      save();
      request();
    }, 160);
    request();
  }
  /* ── inside the model ── */
  let pose = null, // where the reader stands and looks, when that is inside
    walk = 0, shoved = 0, pressed = 0, led = 0, woken = false;
  const canEnter = () => gpu && !!doc?.room;
  const door = get("#space-door");
  function paintDoor() {
    door.hidden = !canEnter();
    setTip(door, pose ? "Go outside" : "Go inside", "left");
    door.setAttribute("aria-label", door.dataset.tip);
    door.classList.toggle("is-active", !!pose);
    stage.classList.toggle("is-inside", !!pose);
    stage.style.setProperty("--room", pose && doc.room.tint || "");
  }
  /** Move by itself for so many milliseconds; `at` gives the pose from 0 to 1. */
  const go = (time, at) => new Promise((done) => {
    const token = ++walk, begun = performance.now(), view = doc.view, long = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : time;
    const tick = () => {
      if (token !== walk || doc.view !== view) return done(false);
      const k = Math.min(1, (performance.now() - begun) / long);
      pose = at(k);
      motion();
      if (k < 1) requestAnimationFrame(tick); else done(true);
    };
    tick();
  });
  async function enter() {
    if (!canEnter() || pose) return true;
    cancelAnimationFrame(homing);
    labelEvents.onEnter?.();
    const { room, view } = doc, from = { ...view };
    pose = wayIn(room, from, 0);
    paintDoor();
    if (room.alive && model.timed && !running) { animate(true); woken = true; }
    if (!(await go(room.ways ? 3400 : 2600, (k) => wayIn(room, from, k)))) return false;
    return true;
  }
  async function leave() {
    if (!pose) return true;
    labelEvents.onLeave?.();
    const { room, view } = doc, now = pose, to = { ...view, zoom: 1, x: 0, y: 0, rise: 0 };
    if (!(await go(450, (k) => between(now, wayIn(room, to, 1), k))) || !(await go(1700, (k) => wayIn(room, to, 1 - k)))) return false;
    Object.assign(view, to);
    if (woken) animate(woken = false);
    pose = null;
    paintDoor();
    motion();
    return true;
  }
  /** Stand in front of a place in the room and look at it. */
  async function face(point, off, from, stand) {
    if (!(await enter())) return;
    const now = pose, { room } = doc, to = facing(room, point, off, from, stand), way = trip(room, now, to);
    if (way) {
      // a long walk is not broken off by what is left of a scroll, only by a drag
      const mine = walk + 1;
      led = way.walk ? mine : 0;
      const there = await go(led ? Math.min(7000, 900 + 1500 * way.long) : 1100, way.pose);
      if (led === mine) led = 0;
      return there;
    }
    // no passage leads there: a curtain falls, and says what happened in between
    const token = ++walk, curtain = get("#space-curtain"), rest = (ms) => new Promise((r) => setTimeout(r, ms));
    curtain.textContent = room.between || "";
    curtain.classList.add("is-down");
    await rest(700);
    if (token === walk && pose) { pose = to; motion(); }
    await rest(900);
    curtain.classList.remove("is-down");
  }
  /** Forwards, or backwards when d is below 0. Someone who goes on backwards at the wall is let out. */
  function stride(d) {
    if (led === walk && led) return;
    walk++;
    const was = pose.at;
    pose = walkOn(doc.room, pose, d);
    shoved = d < 0 && Math.hypot(...pose.at.map((c, k) => c - was[k])) < -0.25 * d ? shoved - d : 0;
    // whoever pushes at the skin of the nucleus is taken in by its pore, and out again
    const { inner } = doc.room;
    if (inner) {
      const to = inner.middle.map((c, k) => c - pose.at[k]), home = Math.hypot(...to) || 1, core = home < inner.solid - 0.02;
      const lean = back(pose.yaw, pose.pitch).reduce((sum, c, k) => sum - (c * to[k]) / home, 0) * Math.sign(d); // 1 straight at its middle
      const at = core ? home > inner.reach - 0.03 && lean < -0.3 : d > 0 && home < inner.solid + 0.05 && lean > 0.4;
      pressed = at ? pressed + Math.abs(d) : 0;
      if (pressed > 0.4) { pressed = shoved = 0; motion(); labelEvents.onPick(core ? inner.out : inner.in); return; }
    }
    if (shoved > 0.9 && !doc.room.ways) { shoved = 0; leave(); return; }
    motion();
  }
  door.onclick = async () => {
    canvas.focus({ preventScroll: true }); // the keys walk from here on, and the hint of the button goes
    if (pose) return leave();
    if (await enter()) labelEvents.onArrive?.(doc.room.first);
  };
  function turn(dx, dy) {
    if (pose) {
      // the picture goes with the finger, as if the wall were pushed along
      walk++;
      // all the way round, over the top too; head down, left and right change places
      pose = { ...pose, yaw: pose.yaw + dx * 0.16 * (Math.cos(pose.pitch * Math.PI / 180) < 0 ? -1 : 1), pitch: pose.pitch + dy * 0.16 };
      return motion();
    }
    const calm = 1 / Math.sqrt(Math.max(1, doc.view.zoom)); // close up, a drag turns it less
    doc.view.yaw -= dx * 0.45 * calm;
    doc.view.pitch = Math.max(-89, Math.min(89, doc.view.pitch + dy * 0.4 * calm));
    motion();
  }
  /** Zoom towards the part at (x, y) of the picture. It stays under the pointer, and it becomes what the
      model turns around. Zooming out again leads back to the middle. */
  const held = { until: 0, x: 0, y: 0, at: null };
  function zoom(factor, x, y) {
    if (pose) return stride(Math.log(factor) * 1.1);
    const v = doc.view, was = v.zoom, now = Math.max(0.2, Math.min(10, was * factor));
    if (now > 1.5 && now > was && canEnter() && !isCut(doc)) return void door.onclick();
    cancelAnimationFrame(homing);
    if (now === was) return;
    if (now > was && x !== undefined && model) {
      const fresh = performance.now();
      if (fresh > held.until || Math.hypot(x - held.x, y - held.y) > 12) {
        const cam = camera(v, view.clientWidth, view.clientHeight, 2 * stage.clientWidth - view.clientWidth), hit = pick(model, cam, x, y, time);
        const right = (x - cam.width / 2) / cam.scale, up = (cam.height / 2 - y) / cam.scale;
        // a painted sky or sea far behind is not what the reader points at
        const near = hit && Math.hypot(hit.at[0], hit.at[1], hit.at[2] - v.z) < 0.8 * v.size;
        Object.assign(held, { x, y, at: near ? hit.at : [cam.x, cam.y, cam.z].map((c, k) => c + right * cam.right[k] + up * cam.up[k]) });
      }
      held.until = fresh + 400;
      const k = was / now, [px, py, pz] = held.at;
      v.x = px + ((v.x || 0) - px) * k;
      v.y = py + ((v.y || 0) - py) * k;
      v.rise = pz - v.z + ((v.rise || 0) - pz + v.z) * k;
    } else if (now < was) {
      const k = was > 1 ? Math.max(0, (now - 1) / (was - 1)) : 0;
      for (const key of ["x", "y", "rise"]) v[key] = (v[key] || 0) * k;
      held.until = 0;
    }
    v.zoom = now;
    motion();
  }
  /** Travel to another view: any of zoom, x, y, rise, yaw and pitch. */
  let homing = 0;
  function travel(to, time) {
    const v = doc.view, from = Object.fromEntries(Object.keys(to).map((k) => [k, v[k] || 0])), begun = performance.now();
    if ("yaw" in to) from.yaw = to.yaw + ((((from.yaw - to.yaw) % 360) + 540) % 360) - 180; // the short way round
    cancelAnimationFrame(homing);
    const long = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : time;
    const step = () => {
      if (doc.view !== v) return;
      const p = Math.min(1, (performance.now() - begun) / long), k = (1 - p) ** 3;
      for (const key of Object.keys(to)) v[key] = to[key] + (from[key] - to[key]) * k;
      motion();
      if (p < 1) homing = requestAnimationFrame(step);
    };
    step();
  }
  /** Back to the whole model, seen from the same side. */
  const whole = () => pose ? leave() : travel({ zoom: 1, x: 0, y: 0, rise: 0 }, 350);
  const spot = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let moved = 0, tapped = 0, tap = { x: 0, y: 0 };
  const distance = () => {
    const [a, b] = [...pointers.values()];
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    cancelAnimationFrame(homing);
    canvas.focus({ preventScroll: true });
    moved = 0;
    // a second press or tap at the same place, soon after the first
    const again = e.timeStamp - tapped < 350 && Math.hypot(e.x - tap.x, e.y - tap.y) < 24 && pointers.size === 1;
    tapped = again || pointers.size > 1 || e.button ? 0 : e.timeStamp;
    tap = e;
    if (again) whole();
  };
  canvas.onpointermove = (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const d = pointers.size === 2 ? distance() : 0;
    pointers.set(e.pointerId, e);
    if (d) {
      const [a, b] = [...pointers.values()].map(spot);
      zoom(distance() / d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      tapped = 0;
    }
    else {
      moved += Math.abs(e.x - prev.x) + Math.abs(e.y - prev.y);
      turn(e.x - prev.x, e.y - prev.y);
    }
  };
  canvas.onpointerup = (e) => {
    // a tap in the room: walk that way, half as far as there is room
    if (!pose || moved > 6 || pointers.size !== 1 || !tapped) return;
    const cam = roomCamera(pose, doc.view, view.clientWidth, view.clientHeight, 2 * stage.clientWidth - view.clientWidth), way = through(cam, ...spot(e)), from = pose;
    const to = within(doc.room, from.at.map((c, k) => c + way[k] * 0.55 * doc.room.reach));
    go(700, (k) => between(from, { ...from, at: to }, k));
  };
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId);
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.0015), ...spot(e));
  };
  canvas.onkeydown = (e) => {
    if (pose) {
      const far = 0.09 * doc.room.reach, act = { ArrowUp: () => stride(far), w: () => stride(far), ArrowDown: () => stride(-far), s: () => stride(-far), ArrowLeft: () => turn(50, 0), a: () => turn(50, 0), ArrowRight: () => turn(-50, 0), d: () => turn(-50, 0), Escape: leave }[e.key];
      if (act) { e.preventDefault(); return void act(); }
    }
    const keys = { ArrowLeft: [25, 0], ArrowRight: [-25, 0], ArrowUp: [0, 20], ArrowDown: [0, -20] };
    if (Object.hasOwn(keys, e.key)) {
      e.preventDefault();
      turn(...keys[e.key]);
    }
    if (e.key === "+" || e.key === "=") zoom(1.2);
    if (e.key === "-") zoom(1 / 1.2);
  };
  get("#space-in").onclick = () => zoom(1.2);
  get("#space-out").onclick = () => zoom(1 / 1.2);
  function paintKeys() {
    grid.dataset.axes = axes;
    grid.classList.toggle("is-active", axes > 0);
    setTip(grid, ["Axes: hidden", "Axes: no numbers", "Axes and numbers"][axes], "left");
    grid.setAttribute("aria-label", grid.dataset.tip);
    tags.classList.toggle("is-active", labelsOn);
    tags.setAttribute("aria-pressed", String(labelsOn));
    quality.dataset.level = level;
    setTip(quality, "Detail: " + LEVELS.find(([k]) => k === level)[1], "left");
    quality.setAttribute("aria-label", quality.dataset.tip);
  }
  grid.onclick = () => {
    axes = (axes + 2) % 3;
    paintKeys();
    request();
  };
  tags.onclick = () => {
    labelsOn = !labelsOn;
    paintKeys();
    request();
  };
  quality.onclick = () => {
    // each model remembers its own
    doc.view.detail = LEVELS[(LEVELS.findIndex(([k]) => k === level) + 1) % LEVELS.length][0];
    setLevel();
    save();
    request();
  };
  function setLevel() {
    const next = LEVELS.some(([k]) => k === doc.view.detail) ? doc.view.detail : "auto";
    if (next !== level) {
      level = next;
      detail = Number(level) || 0;
      samples = [];
      rate = 0;
    }
    paintKeys();
  }
  paintKeys();
  function animate(on) {
    running = on;
    last = 0;
    play.innerHTML = on ? ICON.pause : ICON.play;
    setTip(play, on ? "Pause time" : "Run time", "left");
    play.setAttribute("aria-label", play.dataset.tip);
    play.setAttribute("aria-pressed", String(on));
    request();
  }
  play.onclick = () => animate(!running);
  const resize = new ResizeObserver(request);
  resize.observe(view);
  // the axes are lettered in a web font: draw them again when it is here
  Promise.all(["italic 600 20px", "14px"].map((f) => document.fonts.load(f + ' "STIX Two Text"'))).then(() => {
    fonts = true;
    request();
  }, () => {});
  const theme = new MutationObserver(request);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return {
    /** playing: a slider is running by itself, so more is coming however late this frame is. */
    set(next, data, selection, playing = false) {
      if (doc?.view !== data.view) {
        pose = null;
        walk++;
        rate = 0;
        samples = [];
        if (level === "auto") detail = 0;
      }
      // a big or a lifelike model is drawn lightly while a slider runs, and in full when it stops
      const now = performance.now();
      if (model && model !== next && (playing || now - pace.last < (pace.shifting ? 700 : 250)) && doc?.view === data.view && (level === "3" || next.parts > 600)) {
        pace.shifting = true;
        clearTimeout(pace.timer);
        pace.timer = setTimeout(() => {
          pace.shifting = false;
          request();
        }, playing ? 700 : 260);
      }
      pace.last = now;
      model = next;
      doc = data;
      setLevel();
      paintDoor();
      isolate = selection;
      play.hidden = !model.timed;
      if (!model.timed) animate(false);
      request();
    },
    /** Go and look at a point of the model, from [yaw, pitch] when that is given. */
    visit([x, y, z], zoom, from) {
      travel({ x, y, rise: z - doc.view.z, zoom, ...(from ? { yaw: from[0], pitch: from[1] } : {}) }, 900);
    },
    whole, enter, leave, face, canEnter,
    gpu,
    get inside() { return !!pose; },
    pause() {
      active = false;
      pointers.clear();
      animate(false);
      clearTimeout(settle);
      drag = false;
    },
    resume() {
      active = true;
      request();
    },
    /** Lend the renderer to a video. The page's own graph waits until end(). */
    async film() {
      animate(false);
      filming = true;
      while (busy) await new Promise((r) => setTimeout(r, 20));
      return {
        /** `fine`: pixels to one of the layout; `sharp`: how much larger to draw, to be shrunk to smooth edges. */
        async draw({ model, doc, cam, t, fine, sharp, rough, paper, stale }) {
          if (gpu) {
            if (!(await renderer.film(model, cam, t, fine * sharp, stale))) return null;
          } else await renderer.draw(model, cam, rough ? 1 : 2, t, rough, doc);
          graphPaper(paper, cam, axes > 0, axes > 1, fine);
          return canvas;
        },
        end() {
          filming = false;
          request();
        },
      };
    },
  };
}
