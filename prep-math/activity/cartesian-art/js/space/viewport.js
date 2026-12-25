import { camera, project } from "./model.js";

function graphPaper(canvas, cam, on) {
  const ratio = Math.min(2, devicePixelRatio);
  if (canvas.width !== Math.round(cam.width * ratio) || canvas.height !== Math.round(cam.height * ratio)) {
    canvas.width = Math.round(cam.width * ratio);
    canvas.height = Math.round(cam.height * ratio);
  }
  const g = canvas.getContext("2d"),
    style = getComputedStyle(canvas);
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, cam.width, cam.height);
  if (!on) return;
  const at = (x, y, z) => project(cam, x, y, z).slice(0, 2);
  function line(a, b, ink, alpha) {
    g.globalAlpha = alpha;
    g.strokeStyle = style.getPropertyValue(ink);
    g.beginPath();
    g.moveTo(...at(...a));
    g.lineTo(...at(...b));
    g.stroke();
  }
  const span = Math.min(cam.width, cam.height) / cam.scale;
  const step = 10 ** Math.floor(Math.log10(span / 3));
  const size = Math.min(25, Math.ceil((0.52 * span) / step)) * step;
  for (let k = -size; k <= size; k += step) {
    line([k, -size, 0], [k, size, 0], "--ink", 0.095);
    line([-size, k, 0], [size, k, 0], "--ink", 0.095);
  }
  g.font = "bold 13px " + style.getPropertyValue("--font-mono");
  for (const [i, colour] of ["--accent-danger", "--accent-success", "--accent-secondary"].entries()) {
    const end = [0, 0, 0];
    end[i] = i === 2 ? cam.z + 0.4 * span : 0.43 * span;
    line([0, 0, 0], end, colour, 0.95);
    const [x, y] = at(...end);
    g.fillStyle = style.getPropertyValue("--ink");
    g.fillText("xyz"[i], x + 4, y - 3);
    if (i === 0 && step <= end[i]) {
      const [a, b] = at(step, 0, 0);
      g.fillText(String(step), a, b + 15);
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

export async function viewport(root, start, save) {
  const get = (s) => root.querySelector(s);
  const stage = get(".space-stage");
  let canvas = get(".space-scene");
  const quality = get("#space-quality"),
    stats = get("#space-stats");
  const play = get("#space-time"),
    grid = get("#space-grid");
  const pointers = new Map();
  let renderer,
    gpu = false;
  try {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
    if (gl) {
      const { webgl } = await import("./webgl.js");
      renderer = webgl(canvas, gl);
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
    get("#space-fallback").hidden = false;
  }
  stage.dataset.engine = gpu ? "webgl" : "canvas";
  let model,
    doc,
    isolate,
    frame = 0,
    busy = false,
    dirty = false,
    running = false,
    active = true;
  let time = 0,
    last = 0,
    drag = false,
    settle,
    detail = 0,
    gridKey = "";
  let load = 0,
    frames = 0,
    samples = [],
    lastDrag = 0,
    rate = 0;

  function request() {
    dirty = true;
    if (active && !busy && !frame && model) frame = requestAnimationFrame(draw);
  }
  async function draw(now) {
    frame = 0;
    if (!active) return;
    dirty = false;
    const w = stage.clientWidth,
      h = stage.clientHeight;
    if (!w || !h) return;
    const cam = camera(doc.view, w, h);
    const key = JSON.stringify([cam, grid.checked, document.documentElement.dataset.theme]);
    if (key !== gridKey) {
      graphPaper(get(".space-paper"), cam, grid.checked);
      gridKey = key;
    }
    if (running && last) time += Math.min(0.12, (now - last) / 1000);
    last = now;
    busy = true;
    try {
      await renderer.draw(model, cam, detail, time, drag, doc, isolate);
    } catch (error) {
      console.error(error);
      stats.textContent = "Preview unavailable. Return to 2D and reopen.";
      running = false;
      return;
    } finally {
      busy = false;
    }
    load ||= Math.round(performance.now() - start);
    stage.dataset.frames = String(++frames);
    if (drag) {
      if (lastDrag && now > lastDrag && now - lastDrag < 500) {
        samples.push(now - lastDrag);
        if (samples.length > 30) samples.shift();
        const ms = samples.reduce((a, b) => a + b, 0) / samples.length;
        rate = Math.round(1000 / ms);
        if (quality.value === "auto" && samples.length >= 18) {
          const next = Math.min(2, Math.max(0, detail + (ms > 44 ? -1 : ms < 24 ? 1 : 0)));
          if (next !== detail) {
            detail = next;
            samples = [];
          }
        }
      }
      lastDrag = now;
    } else lastDrag = 0;
    const heap = performance.memory?.usedJSHeapSize;
    stats.textContent = [
      gpu ? "WebGL 2" : "Canvas",
      ["Lite", "Standard", "High"][detail],
      load + " ms load",
      rate ? rate + " fps" : "",
      heap ? Math.round(heap / 1048576) + " MB JS heap" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    if (running || dirty) request();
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
  function turn(dx, dy) {
    doc.view.yaw -= dx * 0.45;
    doc.view.pitch = Math.max(-89, Math.min(89, doc.view.pitch + dy * 0.4));
    motion();
  }
  function zoom(factor) {
    doc.view.zoom = Math.max(0.2, Math.min(10, doc.view.zoom * factor));
    motion();
  }
  const distance = () => {
    const [a, b] = [...pointers.values()];
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    canvas.focus({ preventScroll: true });
  };
  canvas.onpointermove = (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const d = pointers.size === 2 ? distance() : 0;
    pointers.set(e.pointerId, e);
    if (d) zoom(distance() / d);
    else turn(e.x - prev.x, e.y - prev.y);
  };
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId);
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.0015));
  };
  canvas.onkeydown = (e) => {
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
  grid.onchange = request;
  quality.onchange = () => {
    detail = Number(quality.value) || 0;
    samples = [];
    rate = 0;
    request();
  };
  function animate(on) {
    running = on;
    last = 0;
    play.textContent = on ? "Pause t" : "Play t";
    play.setAttribute("aria-pressed", String(on));
    request();
  }
  play.onclick = () => animate(!running);
  const resize = new ResizeObserver(request);
  resize.observe(stage);
  const theme = new MutationObserver(request);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return {
    set(next, data, selection) {
      if (doc?.view !== data.view) {
        rate = 0;
        samples = [];
        if (quality.value === "auto") detail = 0;
      }
      model = next;
      doc = data;
      isolate = selection;
      play.disabled = !model.timed;
      if (!model.timed) animate(false);
      request();
    },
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
  };
}
