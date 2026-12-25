import { createModel, defaults } from "./model.js";
import { cone, lesson } from "./lessons.js";
import { sliderNames } from "./math.js";
import { viewport } from "./viewport.js";
import { mountWheel } from "/utils/components/colour-wheel.js";
import { HOUSE_INKS } from "/utils/components/colour-pop.js";

const key = "ca-surfaces-v1";
const esc = (s) =>
  String(s).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const opt = (value, label, selected) =>
  `<option value="${esc(value)}" ${selected === value ? "selected" : ""}>${esc(label)}</option>`;
const text = (field, v, label) =>
  `<label>${label}<input type="text" data-field="${field}" maxlength="240" value="${esc(v)}" /></label>`;
const isGroup = (n) => n.eq === undefined;
const labels = {
  cone: { r: "Radius", h: "Height" },
  tree: { b: "Reach" },
  santa: { a: "Head", b: "Wave", c: "Curl" },
  free: { a: "Height" },
};

function controls(raw, parents) {
  const n = { ...defaults, ...raw };
  const group = isGroup(n);
  return `
    <div class="space-fields">
    ${
      group
        ? ""
        : `
      <label>Surface · radians<textarea rows="2" data-field="eq" maxlength="480">${esc(n.eq)}</textarea></label>
      <div class="space-range">${n.range
        .map(
          (v, i) => `<label>${["u from", "u to", "v from", "v to"][i]}
        <input type="text" data-limit="${i}" value="${esc(v)}" maxlength="80"></label>`,
        )
        .join("")}</div>
      <div class="space-colour"><label>Colour<input type="text" data-field="color" maxlength="480" value="${esc(n.color)}"></label>
        <button data-act="wheel" aria-label="Choose a solid colour" aria-expanded="false" class="space-swatch"></button>
      </div>
      <div class="space-wheel" hidden></div>
      <details class="space-material"><summary>Lighting &amp; material</summary>
        ${Object.entries({ rough: "Roughness", metal: "Metalness", alpha: "Opacity", glow: "Emission" })
          .map(
            ([k, s]) =>
              `<label>${s}<input type="range" min="0" max="1" step=".01" data-field="${k}" value="${n[k]}"></label>`,
          )
          .join("")}
      </details>`
    }
    <details ${group ? "open" : ""}>
      <summary>Position &amp; copies</summary>
      <div class="space-fields">
        <div class="space-pair">
          <label>Parent<select data-field="parent">${opt("", "Origin", n.parent)}${parents.map((p) => opt(p.id, p.name, n.parent)).join("")}</select></label>
          <label>Copies<input type="number" min="1" max="32" data-field="repeat" value="${esc(n.repeat)}" ${n.single ? "disabled" : ""}></label>
        </div>
        ${text("move", n.move, "Translate · x, y, z")}
        ${text("turn", n.turn, "Rotate · x°, y°, z°")}
        ${text("scale", n.scale, "Scale · x, y, z")}
        <p>Each copy has a number i starting at 0. Try 0, 0, 30i for a ring. A negative scale reflects an axis.</p>
      </div>
    </details>
    ${n.custom ? `<button class="space-action" data-act="remove">Remove ${group ? "group" : "surface"}</button>` : ""}
    </div>`;
}

function layout(root) {
  root.innerHTML = `
    <header>
      <h2 id="space-title">3D Graph</h2>
      <div class="space-lessons" role="group" aria-label="Model">
        <button data-lesson="cone">Cone</button><button data-lesson="tree">Tree</button><button data-lesson="santa">Santa</button><button data-lesson="free">My graph</button>
      </div>
      <button id="space-close" class="pp-sticky pp-sticky--c3 pp-note-btn">Back to 2D</button>
    </header>
    <main>
      <section class="space-preview" aria-label="3D preview">
        <div class="space-stage">
          <canvas class="space-paper" aria-hidden="true"></canvas>
          <canvas class="space-scene" tabindex="0" aria-label="3D model. Drag or use arrow keys to turn. Pinch or use plus and minus to zoom."></canvas>
          <div class="space-camera">
            <button id="space-out" aria-label="Zoom out">−</button><button id="space-home">Reset view</button><button id="space-in" aria-label="Zoom in">+</button>
          </div>
          <div id="space-stats"></div>
        </div>
        <div class="space-tools">
          <label>Detail <select id="space-quality">
            <option value="auto">Auto</option><option value="0">Lite</option><option value="1">Standard</option><option value="2">High</option>
          </select></label>
          <label><input id="space-grid" type="checkbox" checked> Grid</label>
          <button class="space-action" id="space-time" disabled>Play t</button>
          <span>Drag to turn · pinch or scroll to zoom</span>
        </div>
        <p id="space-fallback" hidden>Canvas · simple shading, no gloss, metal, glow or shadows.</p>
      </section>
      <section class="space-editor" aria-label="Model equations" spellcheck="false">
        <div id="space-guide"></div>
        <div id="space-params"></div>
        <div class="space-add">
          <button class="space-action" data-act="slider">+ Slider</button>
          <button class="space-action" data-act="group">+ Group</button>
          <button class="space-action" data-act="surface">+ Surface</button>
        </div>
        <details id="space-fns"><summary>Named functions</summary>
          <label>One per line · try f(v) = 1 − v<textarea rows="3" id="space-functions" maxlength="1500"></textarea></label>
          <p class="space-error"></p>
        </details>
        <details><summary>Equation guide</summary>
          <p>Use (x, y, z) expressions in u and v, or z = sin(x) cos(y) with u for x and v for y. Use pi, ^, sin, cos, tan, sqrt, ln, exp, abs, min and max. Angles in formulas use radians.</p>
          <p>Colours read local x, y, z, u, v and time t in seconds. Try rgb(30,140,90), hsv(60t,0.8,1), hsl(210,0.8,0.5) or mix(#1355ac,#ffc444,v). Hue uses degrees. Other HSV and HSL values run from 0 to 1.</p>
          <p>Move a group to set its pivot. Children use its local coordinates. To mirror an ear, make two copies and use 1−2i, 1, 1 as the group scale.</p>
        </details>
        <div id="space-filter"></div>
        <p id="space-status" role="status"></p>
        <div id="space-parts"></div>
        <button id="space-reset" class="space-action">Restore this lesson</button>
      </section>
    </main>`;
}

let dialog, viewer;
export async function openSpace(start) {
  if (dialog) {
    dialog.showModal();
    viewer.resume();
    return;
  }
  const root = document.createElement("dialog");
  root.id = "ca-space";
  root.setAttribute("aria-labelledby", "space-title");
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = new URL("./space.css", import.meta.url);
  const ready = new Promise((resolve, reject) => {
    css.onload = resolve;
    css.onerror = reject;
  });
  document.head.append(css);
  layout(root);
  await ready;
  document.body.append(root);
  root.addEventListener("keydown", (e) => e.stopPropagation());
  root.addEventListener("keyup", (e) => e.stopPropagation());
  root.querySelector("#space-close").onclick = () => root.close();
  root.showModal();
  try {
    await init(root, start);
    dialog = root;
    if (!root.open) viewer.pause();
  } catch (e) {
    root.remove();
    throw e;
  }
}

async function init(root, start) {
  const get = (s) => root.querySelector(s);
  const editor = get(".space-editor");
  const prepare = createModel();
  const docs = {},
    valid = {};
  let current = "cone",
    doc,
    isolate = "",
    model;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Object.hasOwn(labels, saved.current)) current = saved.current;
    for (const k of Object.keys(labels)) {
      const data = saved?.docs?.[k];
      if (data && !prepare(data).error) valid[k] = data;
    }
  } catch {}
  function save() {
    if (valid[current] && doc) valid[current].view = { ...doc.view };
    try {
      localStorage.setItem(key, JSON.stringify({ current, docs: valid }));
    } catch {
      get("#space-status").textContent = "Storage unavailable. Keep this tab open to retain your work.";
    }
  }
  viewer = await viewport(root, start, save);
  root.addEventListener("close", () => {
    viewer.pause();
    save();
  });
  const find = (id) => doc.nodes.find((n) => n.id === id);
  const row = (id) => [...root.querySelectorAll("[data-node]")].find((el) => el.dataset.node === id);
  function update() {
    const next = prepare(doc, isolate);
    const status = get("#space-status");
    root.querySelectorAll(".space-error").forEach((el) => {
      el.textContent = "";
    });
    root.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    if (next.error) {
      const target = next.id === "functions" ? get("#space-fns") : row(next.id);
      if (target) {
        target.querySelector(".space-error").textContent = next.error;
        const field =
          target.querySelector('[data-field="' + next.field + '"]') || target.querySelector("[data-limit], textarea");
        field?.setAttribute("aria-invalid", "true");
      }
      status.textContent = "Last valid preview · " + (find(next.id)?.name || "Functions") + " · " + next.error;
      return;
    }
    status.textContent = "";
    model = next;
    valid[current] = structuredClone(doc);
    for (const p of model.patches) {
      row(p.id)
        ?.querySelectorAll(".space-swatch")
        .forEach((el) => {
          el.style.backgroundColor = p.swatch;
        });
    }
    viewer.set(model, { ...valid[current], view: doc.view }, isolate);
    save();
  }

  function display(openId) {
    const [title, hint] = doc.steps[doc.step];
    const count = doc.steps.length;
    root.querySelectorAll("[data-lesson]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lesson === current));
    get("#space-guide").innerHTML = `
      <div class="space-step">
      ${
        count === 1
          ? `<h3>${esc(title)}</h3>`
          : `<button data-act="prev" aria-label="Previous step" ${doc.step === 0 ? "disabled" : ""}>‹</button>
         <select id="space-step" aria-label="Lesson step">${doc.steps.map(([s], i) => opt(i, i + 1 + " / " + count + " · " + s, doc.step)).join("")}</select>
         <button data-act="next" aria-label="Next step" ${doc.step + 1 === count ? "disabled" : ""}>›</button>`
      }
      </div><p>${esc(hint)}</p>`;
    get("#space-params").innerHTML = Object.entries(doc.vars)
      .map(
        ([k, [value, min, max, step]]) => `
      <label><span>${esc(labels[current][k] || "Value")} · ${k}</span>
        <input type="range" data-param="${k}" min="${min}" max="${max}" step="${step}" value="${value}">
        <output>${value}</output></label>`,
      )
      .join("");
    get("#space-functions").value = doc.functions;
    const available = doc.nodes.filter((n) => n.stage <= doc.step && (n.until == null || doc.step <= n.until));
    const groups = available.filter(isGroup);
    get("#space-filter").innerHTML = groups.length
      ? `<label>Show<select id="space-isolate">${opt("", "Whole model", isolate)}${groups.map((g) => opt(g.id, g.name, isolate)).join("")}</select></label>`
      : "";
    const parents = [],
      fragments = [];
    const featured =
      available.find((n) => n.stage === doc.step && !isGroup(n)) || available.find((n) => n.repeatFrom === doc.step);
    const defaultOpen = openId || isolate || featured?.id;
    for (const n of available) {
      const chain = [];
      for (let p = n.parent; p; p = find(p)?.parent) chain.push(p);
      if (!isolate || n.id === isolate || chain.includes(isolate)) {
        const expanded = n.id === defaultOpen;
        const shown = doc.step < n.repeatFrom ? { ...n, single: true, repeat: 1 } : n;
        fragments.push(`
          <article data-node="${esc(n.id)}" class="${isGroup(n) ? "space-group" : ""}" style="--depth:${chain.length}">
            <div class="space-line">
              <input type="checkbox" data-field="hidden" aria-label="Show ${esc(n.name)}" ${n.hidden ? "" : "checked"}>
              <button data-act="expand" aria-expanded="${expanded}">
                ${isGroup(n) ? "" : '<span class="space-swatch"></span>'}${esc(n.name)}<span class="space-count">${shown.repeat > 1 ? "× " + shown.repeat : ""}</span>
              </button>
              ${isGroup(n) ? `<button data-act="solo" class="space-action">${isolate === n.id ? "Show all" : "Isolate"}</button>` : ""}
            </div>
            <div class="space-body" ${expanded ? "" : "hidden"}>${controls(
              shown,
              parents.filter((p) => p.stage <= n.stage),
            )}</div>
            <p class="space-error"></p>
          </article>`);
      }
      if (isGroup(n)) parents.push(n);
    }
    get("#space-parts").innerHTML = fragments.join("");
    update();
  }
  function select(name) {
    current = name;
    doc = docs[name] ||= structuredClone(valid[name] || lesson(name));
    isolate = "";
    if (valid[name] && prepare(doc).error) viewer.set(prepare(valid[name]), valid[name], "");
    display();
    editor.scrollTop = 0;
  }
  function setStep(i) {
    doc.step = i;
    isolate = "";
    display();
    editor.scrollTop = 0;
  }
  function add(group) {
    let index = doc.nodes.length + 1;
    while (find("part" + index)) index++;
    const id = "part" + index;
    const n = { id, name: (group ? "Group " : "Surface ") + index, stage: doc.step, custom: true, parent: isolate };
    if (!group) Object.assign(n, { eq: cone, color: "#278bc1" });
    doc.nodes.push(n);
    display(id);
    row(id)?.scrollIntoView({ block: "nearest" });
    row(id)?.querySelector("textarea")?.focus({ preventScroll: true });
  }
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.lesson) {
      select(b.dataset.lesson);
      return;
    }
    const article = b.closest("[data-node]"),
      n = find(article?.dataset.node);
    switch (b.dataset.act) {
      case "prev":
        setStep(doc.step - 1);
        break;
      case "next":
        setStep(doc.step + 1);
        break;
      case "expand": {
        const body = article.querySelector(".space-body");
        body.hidden = !body.hidden;
        b.setAttribute("aria-expanded", !body.hidden);
        break;
      }
      case "solo":
        isolate = isolate === n.id ? "" : n.id;
        display();
        break;
      case "wheel": {
        const host = article.querySelector(".space-wheel");
        host.hidden = !host.hidden;
        b.setAttribute("aria-expanded", !host.hidden);
        host.replaceChildren();
        if (!host.hidden)
          mountWheel(host, {
            value: model.patches.find((p) => p.id === n.id)?.swatch,
            inks: HOUSE_INKS,
            onChange(hex) {
              article.querySelector('[data-field="color"]').value = hex;
              n.color = hex;
              update();
            },
          });
        break;
      }
      case "slider": {
        const taken = doc.functions.split("\n").map((line) => line.split("(")[0].trim());
        const name = [...sliderNames].find((k) => !Object.hasOwn(doc.vars, k) && !taken.includes(k));
        if (!name) {
          get("#space-status").textContent = "All slider letters are in use.";
          return;
        }
        doc.vars[name] = [1, -10, 10, 0.1];
        display();
        get('[data-param="' + name + '"]').focus();
        break;
      }
      case "surface":
        add(false);
        break;
      case "group":
        add(true);
        break;
      case "remove":
        for (const child of doc.nodes) if (child.parent === n.id) child.parent = n.parent;
        doc.nodes.splice(doc.nodes.indexOf(n), 1);
        if (isolate === n.id) isolate = "";
        display();
        break;
    }
  });
  editor.addEventListener("input", (e) => {
    const el = e.target,
      { field, param, limit } = el.dataset;
    const n = find(el.closest("[data-node]")?.dataset.node);
    if (el.id === "space-step") {
      setStep(+el.value);
      return;
    }
    if (el.id === "space-isolate") {
      isolate = el.value;
      display();
      return;
    }
    if (el.id === "space-functions") doc.functions = el.value;
    else if (param) {
      doc.vars[param][0] = +el.value;
      el.nextElementSibling.value = el.value;
    } else if (limit != null) {
      n.range ||= [...defaults.range];
      n.range[+limit] = el.value;
    } else if (field === "hidden") n.hidden = !el.checked;
    else if (field) n[field] = ["range", "number"].includes(el.type) ? +el.value : el.value;
    else return;
    if (field === "repeat") row(n.id).querySelector(".space-count").textContent = n.repeat > 1 ? "× " + n.repeat : "";
    update();
  });
  get("#space-home").onclick = () => {
    Object.assign(doc.view, lesson(current).view);
    update();
  };
  get("#space-reset").onclick = () => {
    if (!confirm("Replace your edits to this model with the original equations?")) return;
    docs[current] = lesson(current);
    select(current);
  };
  select(current);
}
