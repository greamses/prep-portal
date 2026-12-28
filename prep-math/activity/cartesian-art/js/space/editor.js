/* The 3D half of the Graph panel. It lives in the studio, in the same place as the 2D panel and
   built from the same rows, dots, sliders and typeset fields: the plane gains an axis, the
   learner does not learn a second tool. */
import { expandable } from "../dock-size.js";
import { createModel, cutter, defaults, isCut, labelDefaults, sample } from "./model.js";
import { cone, lesson } from "./lessons.js";
import { sliderNames } from "./math.js";
import { viewport } from "./viewport.js";
import * as forms from "./forms.js";
import { ICON as PLOT } from "../graph-panel.js";
import { mountField, constant } from "../math-field.js";
import { makeDraggable } from "../draggable.js";
import { mathSpan, richMath, setMath } from "/utils/components/box-math-input.js";
import { preloadMath } from "/utils/components/sticky-math.js";
import { setTip } from "/utils/components/tooltip.js";
import { mountWheel } from "/utils/components/colour-wheel.js";
import { HOUSE_INKS } from "/utils/components/colour-pop.js";
import { dialFor } from "../range-dial.js";
import { spaceRing } from "../ring.js";
import { UI } from "/utils/components/ui-icons.js";
import { presetGallery, GALLERY, PLAY } from "../preset-gallery.js";
import { CATEGORIES, categoryOf, OTHER_WORDS } from "./shelves.js";
import { isRemoved, canRestore, loadRemoved, removePreset, restorePresets } from "../removed.js";
import { isAdminUser } from "../puzzles.js";

const KEY = "ca-surfaces-v1";
const INKS = ["#c74440", "#2d70b3", "#388c46", "#6042a6", "#fa7e19", "#1b8a8f", "#c2477e", "#5c4a3d"];
const MODELS = { frangipani: "Frangipani", flamelily: "Flame lily", strelitzia: "Bird of paradise", passionflower: "Passion flower", daffodils: "Daffodils", morningglory: "Morning glory", crane: "Crowned crane", elephant: "Elephants", giraffe: "Giraffe", zebra: "Zebra", lion: "Lion", panda: "Panda", treefrog: "Tree frog", flamingo: "Flamingos", hummingbird: "Hummingbird", toucan: "Toucan", owl: "Owl", crystal: "Crystal chandelier", candelabra: "Brass chandelier", glassgarden: "Glass chandelier", lotus: "Lotus", hibiscus: "Hibiscus", dahlia: "Dahlias", orchid: "Orchid", tulips: "Tulip field", turtle: "Sea turtle", octopus: "Octopus", seahorse: "Seahorses", manta: "Manta rays", whale: "Humpback whale", cone: "Cone", tree: "Tree", real: "Real Santa", flower: "Sunflower", rose: "Rose", butterfly: "Butterfly", shell: "Seashell", pineapple: "Pineapple", drum: "Talking drum", watch: "Pocket watch", peacock: "Peacock", jellyfish: "Jellyfish", balloon: "Hot-air balloon", cupcake: "Cupcake", clownfish: "Clownfish", lamp: "Glass lamp", parasol: "Ankara parasol", ferris: "Ferris wheel", macaw: "Macaw", chameleon: "Chameleon", fruit: "Bowl of fruit", tops: "Spinning tops", danfo: "Danfo bus", carousel: "Merry-go-round", gumballs: "Gumball machine", xylophone: "Xylophone", planets: "Planets", heart: "Human heart", eye: "Human eye", cell: "Animal cell", plant: "Plant cell", tooth: "Tooth", kidney: "Kidney", lungs: "Lungs", ear: "Ear", gut: "Digestive system", volcano: "Volcano", earth: "Inside the Earth", free: "My graph" };
// How the gallery hangs them, the richest first. The steps are written here because counting them means building every model.
const WALL = [["real", "hard", "9 steps"], ["whale", "hard", "7 steps"], ["turtle", "hard", "6 steps"], ["frangipani", "easy", "5 steps"], ["strelitzia", "medium", "5 steps"], ["passionflower", "hard", "5 steps"], ["flamelily", "medium", "5 steps"], ["morningglory", "medium", "5 steps"], ["daffodils", "easy", "5 steps"], ["elephant", "hard", "5 steps"], ["treefrog", "medium", "5 steps"], ["lion", "hard", "5 steps"], ["giraffe", "hard", "5 steps"], ["panda", "medium", "5 steps"], ["zebra", "medium", "5 steps"], ["flamingo", "hard", "5 steps"], ["crystal", "medium", "5 steps"], ["crane", "hard", "5 steps"], ["glassgarden", "medium", "5 steps"], ["hummingbird", "hard", "5 steps"], ["owl", "hard", "5 steps"], ["candelabra", "medium", "5 steps"], ["toucan", "medium", "5 steps"], ["lotus", "medium", "5 steps"], ["octopus", "hard", "6 steps"], ["orchid", "medium", "5 steps"], ["seahorse", "hard", "7 steps"], ["hibiscus", "medium", "5 steps"], ["manta", "hard", "6 steps"], ["dahlia", "easy", "5 steps"], ["tulips", "easy", "5 steps"], ["heart", "hard", "6 steps"], ["eye", "hard", "6 steps"], ["cell", "hard", "5 steps"], ["plant", "hard", "5 steps"], ["tooth", "medium", "5 steps"], ["kidney", "hard", "6 steps"], ["lungs", "hard", "6 steps"], ["ear", "hard", "6 steps"], ["gut", "hard", "6 steps"], ["volcano", "medium", "5 steps"], ["earth", "medium", "5 steps"], ["jellyfish", "hard", "8 steps"], ["peacock", "hard", "8 steps"], ["clownfish", "hard", "6 steps"], ["macaw", "hard", "6 steps"], ["chameleon", "hard", "6 steps"], ["carousel", "hard", "6 steps"], ["planets", "hard", "6 steps"], ["ferris", "medium", "6 steps"], ["danfo", "medium", "5 steps"], ["gumballs", "medium", "6 steps"], ["xylophone", "medium", "5 steps"], ["fruit", "medium", "6 steps"], ["tops", "medium", "5 steps"], ["balloon", "medium", "5 steps"], ["cupcake", "medium", "6 steps"], ["lamp", "medium", "5 steps"], ["parasol", "medium", "5 steps"], ["watch", "hard", "10 steps"], ["tree", "medium", "6 steps"], ["butterfly", "hard", "5 steps"], ["rose", "hard", "5 steps"], ["drum", "medium", "4 steps"], ["shell", "medium", "4 steps"], ["pineapple", "medium", "3 steps"], ["flower", "medium", "5 steps"], ["cone", "easy", "Two dials"], ["free", "", "Your own surfaces"]];
const pictureOf = (k) => new URL(`../../img/${k}.webp`, import.meta.url).pathname;
const SLIDER_WORDS = {
  frangipani: { b: "Open", h: "Colour" },
  flamelily: { b: "Open", h: "Colour" },
  strelitzia: { b: "Fan", h: "Colour" },
  passionflower: { n: "Threads", h: "Colour" },
  daffodils: { n: "Flowers", h: "Trumpet" },
  morningglory: { b: "Open", h: "Colour" },
  elephant: { h: "Dust" },
  giraffe: { n: "Tiles" },
  zebra: { n: "Stripes" },
  lion: { h: "Colour", n: "Locks" },
  panda: { h: "Bamboo", n: "Stems" },
  treefrog: { h: "Skin", c: "Eyes" },
  flamingo: { h: "Colour" },
  toucan: { h: "Beak" },
  hummingbird: { h: "Colour", w: "Beat" },
  owl: { h: "Feathers", c: "Eyes" },
  crane: { n: "Crown", h: "Colour" },
  crystal: { n: "Strings", h: "Colour" },
  candelabra: { n: "Arms", h: "Metal" },
  glassgarden: { n: "Arms", h: "Colour", k: "Rainbow" },
  lotus: { b: "Open", h: "Colour" },
  hibiscus: { b: "Open", h: "Colour" },
  dahlia: { n: "Petals", h: "Colour" },
  orchid: { h: "Colour", n: "Flowers" },
  tulips: { b: "Open", h: "Colour" },
  turtle: { b: "Stroke", h: "Shell" },
  octopus: { b: "Curl", h: "Colour" },
  seahorse: { b: "Tail", h: "Colour" },
  manta: { b: "Wings", h: "Colour" },
  whale: { b: "Swim", h: "Colour" },
  ferris: { a: "Turn", h: "Colour" },
  macaw: { h: "Colour", w: "Wings" },
  chameleon: { h: "Mood", c: "Curl" },
  fruit: { h: "Bowl", n: "Petals" },
  tops: { k: "Lean", h: "Colour" },
  danfo: { h: "Colour", n: "Bags" },
  carousel: { h: "Colour", a: "Turn" },
  gumballs: { h: "Colour", c: "Handle" },
  xylophone: { h: "Colour", b: "Bars a second" },
  planets: { h: "Paths", s: "Speed" },
  heart: { c: "Open", r: "Beats a minute" },
  eye: { c: "Open", p: "Pupil", f: "Lens", h: "Iris colour" },
  cell: { c: "Open", n: "Mitochondria" },
  plant: { c: "Open", n: "Chloroplasts" },
  tooth: { c: "Open", d: "Decay" },
  kidney: { c: "Open", w: "Water" },
  lungs: { c: "Open", r: "Breaths a minute" },
  ear: { c: "Open", p: "Pitch", s: "Loudness" },
  gut: { c: "Open", n: "Food" },
  volcano: { c: "Open", p: "Pressure" },
  earth: { c: "Open", w: "Sea level" },
  balloon: { s: "Twist", h: "Colour" },
  cupcake: { h: "Flavour", n: "Pleats" },
  clownfish: { h: "Anemone", b: "Bend" },
  lamp: { n: "Panes", h: "Colour" },
  parasol: { b: "Open", h: "Colour" },
  cone: { r: "Radius", h: "Height" },
  tree: { b: "Reach" },
  watch: { b: "Lid", h: "Time" }, peacock: { b: "Fan" }, jellyfish: { b: "Squeeze", h: "Colour" },
  real: { a: "Head", b: "Elbow", s: "Smile" },
  flower: { n: "Seeds", a: "Angle", b: "Bloom" },
  rose: { b: "Bloom" },
  butterfly: { b: "Wings" },
  shell: { k: "Growth", n: "Knobs" },
  pineapple: { n: "Eyes", a: "Angle" },
  drum: { s: "Squeeze" },
  free: {},
};
const MATERIAL = { rough: "Rough", metal: "Metal", alpha: "Solid", glow: "Glow", bump: "Relief", thin: "Thin" };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const isGroup = (n) => n.eq === undefined;
const SLIDER_TONES = ["--accent-secondary", "--accent-primary", "--accent-success", "--accent-pink", "--accent-purple"];
const tidy = (v) => String(Number(Number(v).toFixed(4)));

const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const BLUE = "var(--accent-secondary)", RED = "var(--accent-danger)", GREEN = "var(--accent-success)", GOLD = "var(--accent-primary)";
const stroke = (d, c = BLUE, w = 2.4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ICON = {
  surface: svg(`<path d="M3 16c4-9 7 2 10-6 1.6-4 5-4 8-3v9c-4-2-6 1-9 3s-6 1-9-3z" fill="${BLUE}"/>${stroke("M18 2.500v6M15 5.500h6", GREEN, 2.6)}`),
  slider: svg(`<rect x="2.5" y="10.8" width="19" height="2.8" fill="${BLUE}"/><circle cx="9" cy="12.2" r="4.4" fill="${RED}"/>${stroke("M18.5 2.500v5M16 5h5", GREEN, 2.4)}`),
  group: svg(`<rect x="3" y="9" width="12" height="12" fill="${BLUE}"/><rect x="7" y="5" width="12" height="12" fill="${GOLD}" opacity=".85"/>${stroke("M20 1.500v5M17.5 4h5", GREEN, 2.2)}`),
  fn: svg(`${stroke("M13.5 4.500c-3-1.5-4.5 0-5 3L7 17c-.5 2.5-1.7 3.3-3.5 2.700M5 10.500h7")}${stroke("M14.5 12l5.5 6.500M20 12l-5.5 6.5", RED, 2.2)}`),
  help: svg(`<circle cx="12" cy="12" r="9.6" fill="${BLUE}"/>${stroke("M9.2 9.300c.2-3.6 5.8-3.4 5.6 0-.1 1.9-2.8 2-2.8 4.2", "#fff", 2.2)}<circle cx="12" cy="17.3" r="1.4" fill="#fff"/>`),
  restore: PLOT.reset,
  folder: svg(`<rect x="3" y="8" width="11" height="11" fill="${BLUE}"/><rect x="8.5" y="4" width="11" height="11" fill="${GOLD}" opacity=".9"/>`),
  cut: svg(`<path d="M10.500 2.200a10 10 0 0 0 0 19.600z" fill="${BLUE}"/><path d="M13.500 2.200a10 10 0 0 1 0 19.600z" fill="#ffd9cf"/><path d="M13.500 5.200a7 7 0 0 1 0 13.600z" fill="${RED}"/><path d="M13.500 9a3.200 3.200 0 0 1 0 6z" fill="#fff"/>`),
  door: svg(`<path d="M4 2h13v20H4z" fill="${BLUE}"/><path d="M7 5h7v17H7z" fill="#fff"/><path d="M22 11.800h-7V8.600L9.800 13l5.200 4.400v-3.200h7z" fill="${RED}"/>`),
  chevron: svg(stroke("M9 5.5 15.5 12 9 18.5")),
  only: svg(`<circle cx="12" cy="12" r="3.4" fill="${RED}"/>${stroke("M3.5 8V3.500H8M16 3.500h4.500V8M20.5 16v4.500H16M8 20.500H3.500V16")}`),
  eye: PLOT.eye,
  close: PLOT.close,
  prev: svg(stroke("M15 5.5 8.5 12 15 18.5")),
  next: svg(stroke("M9 5.5 15.5 12 9 18.5")),
  unfold: svg(stroke("M5 15.500 12 8.500l7 7", BLUE, 2.8)),
  paint: svg(`<path d="M10.2 3.2 18.6 11.6 11 19.200a2 2 0 0 1-2.8 0L3.6 14.600a2 2 0 0 1 0-2.800z" fill="${BLUE}"/><path d="M19.8 14.500c1.4 2 2 3 2 4a2 2 0 0 1-4 0c0-1 .6-2 2-4z" fill="${RED}"/>`),
  place: svg(`${stroke("M12 13V3.500M12 13l8 5M12 13l-8 5")}<circle cx="12" cy="13" r="2.6" fill="${RED}"/>`),
  zoomIn: svg(`<circle cx="10.5" cy="10.5" r="7.5" fill="${BLUE}"/>${stroke("M16.5 16.5 21 21", "var(--ink)", 2.8)}${stroke("M10.5 7.200v6.600M7.2 10.500h6.6", "#fff", 2)}`),
  zoomOut: svg(`<circle cx="10.5" cy="10.5" r="7.5" fill="${BLUE}"/>${stroke("M16.5 16.5 21 21", "var(--ink)", 2.8)}${stroke("M7.2 10.500h6.6", "#fff", 2)}`),
  home: svg(`<path d="M12 3 21.5 11.500H18.500V20.500H5.500V11.500H2.500z" fill="${BLUE}"/><rect x="10" y="14" width="4" height="6.5" fill="#fff"/>`),
  floor: svg(`<path d="M7 5h10l5 14H2z" fill="${BLUE}"/><path d="M4.8 11.500h14.400M12 5v14M9.5 5 7 19M14.5 5 17 19" stroke="#fff" stroke-width="1.3"/>`),
  tag: svg(`<path d="M3 4h9.500L21.5 13 13 21.5 3 11.5z" fill="${GOLD}"/><circle cx="7.5" cy="8.5" r="1.9" fill="${RED}"/>`),
  copy: svg(`<rect x="3" y="3" width="12" height="12" fill="${BLUE}"/><rect x="9" y="9" width="12" height="12" fill="${GOLD}"/>`),
  undo: svg(`<path d="M9 5 3.5 10 9 15v-3.200c4.4 0 7.4 1.3 9.5 4.7-.6-4.9-3.6-8.4-9.5-9.100z" fill="${BLUE}"/>`),
  redo: svg(`<path d="M15 5l5.5 5L15 15v-3.200c-4.4 0-7.4 1.3-9.5 4.7.6-4.9 3.6-8.4 9.5-9.100z" fill="${BLUE}"/>`),
  video: svg(`<rect x="2.5" y="9.500" width="19" height="11.500" fill="${BLUE}"/><path d="M2.500 9.500 2 5.500 20.500 2.500l.7 4z" fill="${GOLD}"/><path d="M6.200 4.900 8.800 8.300M11.600 4 14.200 7.400M17 3.100l2.600 3.400" stroke="var(--ink)" stroke-width="1.6"/><path d="M10 12.200v6.200l5.400-3.100z" fill="#fff"/>`),
  present: svg(`<rect x="2.5" y="5" width="13" height="14" fill="${BLUE}"/><path d="M17 10.5 22 7v10l-5-3.5z" fill="${RED}"/>`),
  detail: svg(`<path d="M12 2.5 21 7.500v9L12 21.5 3 16.500v-9z" fill="${BLUE}"/><path d="M12 12 21 7.500v9l-9 5z" fill="${GOLD}"/><path d="M12 12v9.500L3 16.500v-9z" fill="${RED}"/>`),
  play: PLOT.play,
  pause: PLOT.pause,
};

/** An icon that is a button: the picture is on it, the words are its tip. */
const glyph = (icon, words, attrs = "", cls = "ca-dock-btn") =>
  `<button type="button" class="${cls}" aria-label="${esc(words)}" data-tip="${esc(words)}" ${attrs}>${ICON[icon]}</button>`;
const tool = (icon, words, act, cls = "") => glyph(icon, words, `data-act="${act}"`, "ca-soft-btn ca-soft-btn--sm " + cls);

function node(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

/** The view's keys, for the menu ring. Those marked `stay` leave the ring open: they are pressed again and again. */
const KEYS = {
  in: ["zoomIn", "Zoom in", "stay"],
  out: ["zoomOut", "Zoom out", "stay"],
  home: ["home", "Back to the first view", "stay"],
  grid: ["floor", "Axes and numbers", "stay"],
  tags: ["tag", "Labels", "stay"],
  models: ["", "Models"],
  quality: ["detail", "Detail", "stay"],
  time: ["play", "Run time", "stay"],
  video: ["video", "Make a video"],
  full: ["", "Fullscreen"],
  present: ["present", "Presentation: only the graph and its equations"],
};
const viewKey = (id) => {
  const [icon, words, stay] = KEYS[id];
  const b = node(glyph(icon, words, `id="space-${id}" data-tip-side="left" ${stay ? "data-stay" : ""}`, "ca-fab"));
  if (id === "models") b.innerHTML = GALLERY;
  else if (!icon) b.innerHTML = document.querySelector("#ca-fullscreen-btn")?.innerHTML || ""; // both icons, of which the page shows one
  return b;
};

function layout(root) {
  const borrowed = (id) => document.querySelector(id + " svg")?.outerHTML || "";
  root.innerHTML = `
    <div class="space-stage">
      <div class="space-view">
        <p class="space-learning">Getting the model ready</p>
        <canvas class="space-paper" aria-hidden="true"></canvas>
        <canvas class="space-scene" tabindex="0" role="img" aria-label="3D graph. Drag or use the arrow keys to turn it. Pinch, scroll or press plus and minus to zoom."></canvas>
      </div>
      ${glyph("door", "Go inside", 'id="space-door" data-tip-side="left" hidden', "ca-dock-btn space-door")}
      ${glyph("cut", "Cross section", 'id="space-cut" data-tip-side="left" aria-pressed="false" hidden', "ca-dock-btn space-door space-cut")}
      <p class="space-hint" id="space-hint" hidden></p>
      <p class="space-curtain" id="space-curtain" role="status"></p>
    </div>
    <div class="ca-ring space-keys"></div>
    <div class="ca-dock ca-dock--graph is-open space-dock">
      <div class="ca-dock-head">
        <span class="ca-dock-title">Graph 3D</span>
        ${glyph("undo", "Undo", 'data-act="undo" disabled')}${glyph("redo", "Redo", 'data-act="redo" disabled')}
        <button type="button" id="space-close" class="pp-sticky pp-sticky--c3 pp-note-btn" data-tip="Back to the flat graph">2D</button>
        <button type="button" class="ca-dock-btn ca-eq-fold" id="space-fold" aria-label="Fold the panel" data-tip="Fold the panel" aria-pressed="false">${borrowed("#eq-fold")}</button>
      </div>
      <div class="ca-dock-body">
        <div class="ca-eq-foot">
          ${tool("surface", "New surface", "surface", "ca-soft-btn--accent")}
          ${tool("slider", "New slider", "slider")}
          ${tool("fn", "New function, to use inside the others", "fn")}
          ${tool("group", "New group: parts that move together", "group")}
          ${tool("tag", "New label", "label")}
          <button type="button" class="ca-soft-btn ca-soft-btn--sm" data-act="keypad" aria-label="Keypad" data-tip="Keypad" aria-pressed="false">${borrowed("#eq-kp")}</button>
          ${tool("help", "What can I type?", "help")}
          ${tool("restore", "Put this model back as it was", "restore")}
        </div>
        <button type="button" class="space-model" id="space-model" aria-haspopup="dialog"><img alt="" width="52" height="52" /><span><b></b><small>Choose another model</small></span></button>
        <div class="space-help" id="space-help" hidden></div>
        <div class="space-guide" id="space-guide"></div>
        <p class="space-total" id="space-parts"></p>
        <p class="ca-eq-err" id="space-status" role="status"></p>
        <div class="ca-eq-list" id="space-list"></div>
      </div>
      <div class="ca-eq-keypad" id="space-keypad" hidden>
        <div class="ca-dock-head ca-eq-keypad-head">
          <span class="ca-dock-title">Keypad</span>
          ${glyph("close", "Close the keypad", 'data-act="keypad"')}
        </div>
        <div class="ca-eq-keypad-host"></div>
      </div>
    </div>`;
  const help = root.querySelector("#space-help");
  for (const line of [
    "A height: $z = sin(x) cos(y)$.",
    "Or a surface traced by two numbers, one line each for $x$, $y$ and $z$. A cone is $x = (1-v)cos(u)$, $y = (1-v)sin(u)$, $z = 2v$.",
    "Angles are in radians, so a full turn is $2pi$. You can use sin, cos, tan, sqrt, ln, exp, abs, min and max.",
    "Colour amounts can use $x$, $y$, $z$, $u$, $v$ and the time $t$.",
    "In a repeated part, $i$ is the copy number, counting from $0$. A turn of $30i$ makes a ring.",
  ]) help.append(richMath(document.createElement("p"), line));
}

let root, viewer, recentre;

/* While 3D is out the flat studio is still underneath: nothing there may take a key or a tap. */
function show(on) {
  root.hidden = !on;
  for (const el of root.parentElement.children) if (el !== root) el.inert = on;
}
window.addEventListener("keydown", (e) => {
  if (root && !root.hidden && e.target === document.body) e.stopImmediatePropagation();
}, true);

export async function openSpace(start) {
  if (root) {
    show(true);
    recentre();
    viewer.resume();
    root.querySelector(".space-scene").focus({ preventScroll: true });
    return;
  }
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = new URL("./space.css", import.meta.url);
  await new Promise((resolve, reject) => {
    css.onload = resolve;
    css.onerror = reject;
    document.head.append(css);
  });
  root = document.createElement("section");
  root.id = "ca-space";
  root.setAttribute("aria-label", "3D graph");
  layout(root);
  spaceRing(root.querySelector(".space-keys"), viewKey);
  document.querySelector("#ca-studio").append(root);
  for (const type of ["keydown", "keyup"]) root.addEventListener(type, (e) => e.stopPropagation());
  try {
    show(true);
    preloadMath();
    await init(start);
    root.querySelector(".space-scene").focus({ preventScroll: true });
  } catch (e) {
    show(false);
    root.remove();
    root = null;
    throw e;
  }
}

/** A short number for what a model is made of, without where its sliders and its labels stand. */
export function print({ nodes, functions, labels }) {
  let h = 5381;
  for (const c of JSON.stringify([nodes, functions, (labels || []).map(({ dx, dy, ...l }) => l)])) h = (h * 33 + c.codePointAt(0)) >>> 0;
  return h.toString(36);
}
/** A lesson that remembers what it was made as, so that a later visit can tell whether it was changed. */
const fresh = (name) => { const doc = lesson(name); return { ...doc, made: print(doc) }; };
// models as they were on the site before they remembered that
const OLD = new Set("3f73td 1xre8l7 dq4k4s 9llyvm b04tq5 1j4rym5 1njvfho 1w9ik06 yvw75d xgbqse 1ffps24 kvlkek 1785qj9 12oazbf qm5vj1 1digdop 10384o9 fwah77 ylht3s 10eb1wc sel240 t0117r 11ag24z 58yrbn 8qdee qdr040 6nh6um qov7s1 tiumfr ysuesq d4s3e0 vg3qsg ht83rs k4l01r ed8m15 1jxw6ti z3wm46 2wheld 1e45xua".split(" "));

async function init(start) {
  const get = (s) => root.querySelector(s);
  const list = get("#space-list"), dock = get(".space-dock"), body = get(".space-dock > .ca-dock-body");
  const prepare = createModel();
  const docs = {}, valid = {};
  const panes = new Map();       // part id → the pane it is open at: eq | paint | place
  const openGroups = new Set();
  const playing = new Map();     // slider letter → direction
  let current = "cone", doc, isolate = "", model, playRaf = 0, quiet = 0;

  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Object.hasOwn(MODELS, saved.current)) current = saved.current;
    for (const k of Object.keys(MODELS)) {
      const data = saved?.docs?.[k];
      if (!data || prepare(data).error) continue;
      // the first tree, whose outline had no last step, gives way to the one with needles
      if (k === "tree" && data.nodes.some((n) => n.id === "taper" && n.until == null)) continue;
      // and the first Real Santa, who had no smile to set, to the one who has
      if (k === "real" && !data.vars.s) continue;
      // a model that was only looked at gives way when the page has a newer one; a changed one is its owner's
      const now = print(lesson(k)), mine = print(data);
      if (mine === now) { const { room, cut, views } = lesson(k); Object.assign(data, { room, cut, views, made: now }); } // its rooms and views may still be newer
      if (mine !== now && (data.made === mine || OLD.has(mine))) {
        const next = fresh(k);
        for (const v in next.vars) if (data.vars[v] && v !== cutter(next)) next.vars[v] = data.vars[v];
        valid[k] = next;
        continue;
      }
      if (k === "eye" && !data.room) data.room = lesson(k).room; // its walls are where they were, so a changed one can be entered too
      // the words of a lesson come from the page, so a saved model never shows old ones
      data.steps = lesson(k).steps;
      data.step = Math.min(data.step, data.steps.length - 1);
      valid[k] = data;
    }
  } catch {}
  function save() {
    if (valid[current] && doc) valid[current].view = { ...doc.view };
    try {
      localStorage.setItem(KEY, JSON.stringify({ current, docs: valid }));
    } catch {
      get("#space-status").textContent = "This browser is not keeping your work. Leave the page open to hold on to it.";
    }
  }

  viewer = await viewport(root, start, save, {
    onEnter: () => { hushCard(); setCut(false, 1); if ((doc.room.step || 0) > doc.step) { doc.step = doc.room.step; arrive(); }  get("#space-hint").textContent = doc.room.hint || "Drag to look round. Tap or scroll to walk."; get("#space-hint").hidden = false; },
    // the note of the first place, whose arrows lead on through the rooms
    onArrive: (first) => { if (doc.step < doc.steps.length - 1) { doc.step = doc.steps.length - 1; arrive(); } const id = first || stops()[0]?.id; if (id) tell(id); },
    onLeave: () => { hushCard(); get("#space-hint").hidden = true; },
    onPick(id) { if (findLabel(id)?.about) return tell(id); panes.clear(); panes.set(id, "label"); draw(); row(id)?.scrollIntoView({ block: "nearest" }); },
    onMove(id, dx, dy) { Object.assign(findLabel(id), { dx, dy }); update(); },
  });
  const find = (id) => doc.nodes.find((n) => n.id === id);
  /** Where the model can be walked into. */
  const asRoom = () => !!doc?.room && !!viewer?.gpu;
  /* ── the cross section: off until it is switched on, by its button or by its dial ── */
  const cutButton = get("#space-cut");
  let cutting = 0;
  function paintCut() {
    const on = isCut(doc);
    cutButton.hidden = !cutter(doc);
    cutButton.classList.toggle("is-active", on);
    cutButton.setAttribute("aria-pressed", on);
    setTip(cutButton, on ? "Close it" : "Cross section", "left");
    cutButton.setAttribute("aria-label", cutButton.dataset.tip);
  }
  function setCut(on, time = 700) {
    const k = cutter(doc), was = doc;
    cancelAnimationFrame(cutting);
    if (!k) return;
    const slider = doc.vars[k], [from, low, high] = slider, to = on ? high : low, begun = performance.now();
    if (from === to) return;
    const tick = () => {
      if (doc !== was || doc.vars[k] !== slider) return;
      const p = Math.min(1, (performance.now() - begun) / time);
      slider[0] = p < 1 ? Number((from + (to - from) * p * p * (3 - 2 * p)).toFixed(3)) : to;
      list.querySelector(`[data-param="${k}"]`)?.paint();
      update(false);
      if (p < 1) cutting = requestAnimationFrame(tick);
    };
    if (time < 20 || matchMedia("(prefers-reduced-motion: reduce)").matches) { time = 1e-3; tick(); if (slider[0] !== to) { slider[0] = to; update(false); } } else tick();
  }
  cutButton.onclick = () => { const on = !isCut(doc); hushCard(); setCut(on); };

  /* ── looking around: a label that has something to tell takes the reader there ── */
  // the words are on the note; the icons lie flat on a strip under it
  const card = node(`<aside class="space-about" aria-label="About this place" hidden>
    <div class="space-about-note pp-sticky pp-sticky--c0 pp-sticky--tape"><h3></h3><p aria-live="polite"></p></div>
    <nav>${glyph("prev", "", 'data-to="-1"')}<span></span>${glyph("next", "", 'data-to="1"')}${glyph("close", "Close", 'data-to="0"')}</nav></aside>`);
  root.append(card);
  let told = "";
  const stops = () => (doc.labels || []).filter((l) => l.about && !l.hidden && !(l.shut && isCut(doc)) && (l.stage || 0) <= doc.step && (viewer.inside ? l.room !== false && l.room !== "cut" : !l.room || (l.room !== "only" && isCut(doc))));
  async function tell(id) {
    const l = findLabel(id), { at, look, stand } = model.labels.find((x) => x.id === id) || {};
    if (!l || !at) return;
    if (asRoom() && l.room === false && viewer.inside && !(await viewer.leave())) return;
    if (asRoom() && l.room && !isCut(doc)) viewer.face(look || at, l.off, doc.room.crowded && l.from, stand);
    else viewer.visit(at, l.near || 2, l.from);
    told = id;
    card.querySelector("h3").textContent = l.text;
    card.querySelector("p").textContent = l.about;
    // the arrows say where they lead
    const all = stops(), n = all.findIndex((x) => x.id === id), step = (by) => all[(n + by + all.length) % all.length];
    card.classList.toggle("is-alone", all.length < 2 || n < 0);
    if (n >= 0) for (const by of [-1, 1]) {
      const b = card.querySelector(`[data-to="${by}"]`), words = `${by > 0 ? "On to" : "Back to"}: ${step(by).text}`;
      b.dataset.tip = words;
      b.setAttribute("aria-label", words);
    }
    card.querySelector("nav span").textContent = `${n + 1} of ${all.length}`;
    const x = card.querySelector('[data-to="0"]');
    x.dataset.tip = asRoom() && l.stand ? "Fold the note" : "Close";
    x.setAttribute("aria-label", x.dataset.tip);
    card.hidden = false;
  }
  function hushCard() { card.hidden = true; told = ""; if (card.classList.contains("is-folded")) { card.classList.remove("is-folded"); card.querySelector('[data-to="0"]').innerHTML = ICON.close; } }
  card.onclick = (e) => {
    const by = e.target.closest("[data-to]")?.dataset.to;
    if (by === undefined) return;
    if (by === "0" && viewer.inside && !card.classList.contains("is-alone")) { // the way on stays in reach
      const folded = card.classList.toggle("is-folded"), x = card.querySelector('[data-to="0"]');
      x.innerHTML = ICON[folded ? "unfold" : "close"];
      x.dataset.tip = folded ? "Unfold the note" : "Fold the note";
      return x.setAttribute("aria-label", x.dataset.tip);
    }
    if (by === "0") { hushCard(); if (!viewer.inside) viewer.whole(); return; }
    const all = stops(), n = all.findIndex((l) => l.id === told);
    if (all.length) tell(all[(n + Number(by) + all.length) % all.length].id);
  };
  const findLabel = (id) => (doc.labels || []).find((l) => l.id === id);
  const row = (id) => [...list.querySelectorAll("[data-node]")].find((el) => el.dataset.node === id);
  const fnLines = () => (doc.functions ? doc.functions.split("\n") : []);

  /* ── the graph follows what is typed; a line that cannot be read says so under itself ── */
  function sayError(next) {
    const home = next.id === "functions" ? get(".space-fnrow:last-of-type") : row(next.id);
    const place = home?.querySelector(".space-error") || get("#space-status");
    const letter = /^Unknown variable \$(\w)\$/.exec(next.error)?.[1];
    if (letter && sliderNames.includes(letter)) {
      const b = node(`<button type="button" class="ca-eq-chip" data-act="slider" data-letter="${letter}">add slider: </button>`);
      b.append(mathSpan(letter));
      place.replaceChildren(b);
      return;
    }
    const say = () => { home?.classList.add("is-error"); richMath(place, next.error); };
    // half a line is normal while it is being typed
    if (home?.contains(document.activeElement)) quiet = setTimeout(say, 900);
    else say();
  }
  function update(keep = true) {
    const next = prepare(doc, isolate);
    clearTimeout(quiet);
    root.querySelectorAll(".space-error, #space-status").forEach((el) => el.replaceChildren());
    list.querySelectorAll(".is-error").forEach((el) => el.classList.remove("is-error"));
    root.dataset.error = next.error || "";
    if (next.error) { sayError(next); return; }
    paintCut();
    model = next;
    valid[current] = structuredClone(doc);
    for (const p of model.patches) row(p.id)?.querySelector(".ca-eq-dot")?.style.setProperty("--c", p.swatch);
    for (const [id, { copies }] of model.nodes) {
      const count = row(id)?.querySelector(".space-count");
      if (count) count.textContent = copies > 1 ? "×" + copies : "";
    }
    get("#space-parts").textContent = `${model.parts.toLocaleString("en")} ${model.parts === 1 ? "part" : "parts"}${model.strands ? `, ${model.strands.toLocaleString("en")} strands` : ""}`;
    viewer.set(model, { ...valid[current], view: doc.view }, isolate, playing.size > 0);
    if (keep) { record(); save(); }
  }

  /* ── undo: one step for each change, a burst of typing being one change ──── */
  const histories = {};
  const past = () => (histories[current] ||= { back: [], now: null, on: [], at: 0 });
  const bare = (d) => JSON.stringify({ ...d, view: 0, step: 0, steps: 0 });
  function paintUndo() {
    get('[data-act="undo"]').disabled = !past().back.length;
    get('[data-act="redo"]').disabled = !past().on.length;
  }
  function record() {
    const h = past(), text = bare(doc), now = performance.now();
    if (h.now?.text !== text) {
      if (h.now && !(now - h.at < 700 && h.back.length && !h.on.length)) h.back.push(h.now);
      if (h.back.length > 80) h.back.shift();
      h.on = [];
      h.now = { text, step: doc.step };
      h.at = now;
    }
    paintUndo();
  }
  function travel(from, to) {
    const h = past();
    if (!h[from].length) return;
    stopPlay();
    // the caret goes back to the same field once the rows are drawn again
    const fields = [...list.querySelectorAll(".bxm-input")], at = fields.indexOf(document.activeElement);
    // a line left half-typed is not a step: undo first returns to the last one that worked
    if (from === "back" && bare(doc) !== h.now.text) h.back.push(h.now);
    else h[to].push(h.now);
    h.now = h[from].pop();
    h.at = 0;
    doc = docs[current] = { ...JSON.parse(h.now.text), view: doc.view, steps: doc.steps, step: h.now.step };
    if (isolate && !find(isolate)) isolate = "";
    for (const id of [...panes.keys()]) if (!find(id) && !findLabel(id)) panes.delete(id);
    draw();
    if (at >= 0) setFns();
    if (at >= 0) list.querySelectorAll(".bxm-input")[at]?.focus({ preventScroll: true });
    paintUndo();
  }
  root.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.target.type === "text" && !e.target.classList.contains("bxm-input")) return;
    const k = e.key.toLowerCase();
    if (k !== "z" && k !== "y") return;
    e.preventDefault();
    k === "y" || e.shiftKey ? travel("on", "back") : travel("back", "on");
  }, true);

  /* ── typeset fields ─────────────────────────────────────────────────────── */
  let pad = null, keyed = null;
  const padEl = get("#space-keypad");
  function field(host, value, label, set) {
    // .5 is written 0.5
    const f = mountField(host, { value: String(value).replace(/(?<![\d.])\.(?=\d)/g, "0."), label, onChange: (t) => { set(t); update(); } });
    f.put = (t) => { f.set(t); set(f.value); update(); };
    f.input.inputMode = padEl.hidden ? "text" : "none";
    f.input.addEventListener("focus", () => key(f));
    f.input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      setFns();
      const all = [...list.querySelectorAll(".bxm-input")];
      (all[all.indexOf(f.input) + 1] || f.input).focus();
    });
    return f;
  }
  function key(f) {
    if (padEl.hidden || !pad) return;
    keyed = f;
    list.querySelectorAll(".is-keyed").forEach((el) => el.classList.remove("is-keyed"));
    f.input.parentElement.classList.add("is-keyed");
    pad.set(f.value);
  }
  async function setKeypad(on) {
    padEl.hidden = !on;
    list.querySelectorAll(".bxm-input").forEach((el) => { el.inputMode = on ? "none" : "text"; });
    get('.ca-eq-foot [data-act="keypad"]').classList.toggle("is-active", on);
    get('.ca-eq-foot [data-act="keypad"]').setAttribute("aria-pressed", String(on));
    if (!on) {
      keyed = null;
      list.querySelectorAll(".is-keyed").forEach((el) => el.classList.remove("is-keyed"));
      return;
    }
    if (!pad) {
      const [{ needCss }, { createKeypad }] = await Promise.all([
        import("/utils/components/workbook/panels.js"),
        import("/prep-math/activity/algebra-moves/js/keypad.js"),
      ]);
      needCss("/prep-math/activity/algebra-moves/style.css");
      pad = createKeypad(padEl.querySelector(".ca-eq-keypad-host"), { relations: true });
      padEl.querySelector(".am-key--go")?.setAttribute("aria-label", "Done");
      const pull = () => setTimeout(() => { if (keyed && pad.value !== keyed.value) keyed.put(pad.value); }, 0);
      for (const [type, isGo] of [
        ["pointerdown", (e) => e.target.closest(".am-key--go")],
        ["keydown", (e) => e.key === "Enter" && e.target.classList.contains("am-line")],
        ["input", () => false],
        ["paste", () => false],
      ]) padEl.addEventListener(type, (e) => {
        if (!isGo(e)) { pull(); return; }
        e.preventDefault();
        e.stopPropagation();
        setKeypad(false);
      }, true);
    }
    const first = list.querySelector(".bxm.is-focused .bxm-input") || list.querySelector("[data-node] .bxm-input") || list.querySelector(".bxm-input");
    first?.focus({ preventScroll: true });
  }

  /* ── rows ───────────────────────────────────────────────────────────────── */
  const slot = (host, name) => host.querySelector(`[data-slot="${name}"]`);

  function sliderRow(k) {
    const range = doc.vars[k];
    const words = SLIDER_WORDS[current][k];
    const own = current === "free" || !Object.hasOwn(lesson(current).vars, k);
    const li = node(`<div class="ca-eq-row space-slider" data-param="${k}">
      <button type="button" class="ca-eq-play" data-act="run" aria-label="Play" data-tip="Play">${PLOT.play}</button>
      <div class="ca-eq-main">
        <div class="ca-eq-dialrow">
          <input type="range" class="ca-eq-range-input" aria-label="${words || k}">
          <div>
            ${words ? `<span class="space-word">${words}</span>` : ""}
            <div class="space-line"><span data-math="${k} ="></span><span class="space-wide" data-slot="value"></span></div>
            <div class="ca-eq-slider"><span data-slot="min"></span><span data-math="≤ ${k} ≤"></span><span data-slot="max"></span></div>
          </div>
        </div>
      </div>
      ${own ? glyph("close", "Delete this slider", 'data-act="drop-slider"', "ca-eq-del") : "<span></span>"}
      <div class="ca-eq-err space-error"></div>
    </div>`);
    setMath(li);
    const input = li.querySelector("input[type=range]");
    dialFor(input, { label: words ? `${words}, ${k}` : k, tone: SLIDER_TONES[Object.keys(doc.vars).indexOf(k) % SLIDER_TONES.length] });
    const value = mountField(slot(li, "value"), { value: tidy(range[0]), label: `Value of ${k}`, onCommit: (t) => {
      const v = constant(t);
      if (Number.isFinite(v)) { range[1] = Math.min(range[1], v); range[2] = Math.max(range[2], v); range[0] = v; }
      li.paint();
      update();
    } });
    const ends = [1, 2].map((at) => mountField(slot(li, at === 1 ? "min" : "max"), {
      value: tidy(range[at]), label: at === 1 ? "Lowest" : "Highest", onCommit: (t) => {
        const v = constant(t);
        if (Number.isFinite(v) && (at === 1 ? v < range[2] : v > range[1])) range[at] = v;
        range[0] = Math.min(range[2], Math.max(range[1], range[0]));
        li.paint();
        update();
      },
    }));
    li.paint = () => {
      input.min = range[1];
      input.max = range[2];
      input.step = range[3];
      input.value = range[0];
      value.show(tidy(range[0]));
      ends.forEach((f, i) => f.show(tidy(range[i + 1])));
    };
    input.addEventListener("input", () => { range[0] = +input.value; li.paint(); update(); });
    li.paint();
    return li;
  }

  /* A big model has twenty functions, and typesetting them all at once stops the page for a second.
     So each is set when it is about to be seen, and a finished one is kept for the next drawing. */
  const fnRows = [];
  const near = new IntersectionObserver((seen) => {
    for (const e of seen) if (e.isIntersecting) fnRows.find((r) => r.li === e.target)?.mount?.();
  }, { root: body, rootMargin: "150px" });
  const setFns = () => { for (const r of fnRows) if (r.li.isConnected) r.mount?.(); };
  function fnRow(src, at) {
    if (fnRows[at]?.src === src) return fnRows[at].li;
    const li = node(`<div class="ca-eq-row space-fnrow" data-fn="${at}">
      <span class="space-glyph" aria-hidden="true">${ICON.fn}</span>
      <div class="ca-eq-main"><span class="space-wide" data-slot="fn"></span></div>
      ${glyph("close", "Delete this function", 'data-act="drop-fn"', "ca-eq-del")}
      <div class="ca-eq-err space-error"></div>
    </div>`);
    if (fnRows[at]) near.unobserve(fnRows[at].li);
    const kept = (fnRows[at] = { li, src });
    near.observe(li);
    kept.mount = () => (near.unobserve(li), kept.mount = null, field(slot(li, "fn"), src, "Function", (t) => {
      const lines = fnLines();
      lines[at] = kept.src = t;
      doc.functions = lines.join("\n");
    }));
    return li;
  }

  function nodeRow(n, depth, repeat) {
    const group = isGroup(n), open = panes.has(n.id);
    const li = node(`<div class="ca-eq-row space-part${group ? " space-group" : ""}${n.hidden ? " is-off" : ""}${open ? " is-openpart" : ""}" data-node="${esc(n.id)}" style="--depth:${Math.min(depth, 4)}">
      ${group
        ? `<button type="button" class="space-glyph" data-act="place" aria-label="Move or repeat this group" data-tip="Move or repeat this group">${ICON.folder}</button>`
        : `<button type="button" class="ca-eq-dot${n.hidden ? " is-hidden" : ""}" data-act="paint" aria-label="Colour" data-tip="Colour"><span></span></button>`}
      <button type="button" class="space-name" data-act="${group ? "fold" : "eq"}" aria-expanded="${group ? openGroups.has(n.id) : open}">
        <span class="space-chev">${ICON.chevron}</span><span class="space-called">${esc(n.name)}</span><span class="space-count"></span></button>
      <span class="space-acts">
        ${group ? glyph("only", isolate === n.id ? "Show everything again" : "Show only this group", `data-act="solo" aria-pressed="${isolate === n.id}"`) : ""}
        ${glyph("eye", n.hidden ? "Show" : "Hide", `data-act="hide" aria-pressed="${!n.hidden}"`)}
        ${n.custom ? glyph("close", "Delete", 'data-act="remove"') : ""}
      </span>
      ${open ? '<div class="space-body"></div>' : ""}
      <div class="ca-eq-err space-error"></div>
    </div>`);
    li.querySelector(".space-count").textContent = repeat > 1 ? "×" + repeat : "";
    if (open) paintBody(n, li.querySelector(".space-body"));
    const patch = model?.patches.find((p) => p.id === n.id);
    if (patch) li.querySelector(".ca-eq-dot")?.style.setProperty("--c", patch.swatch);
    return li;
  }

  function paintBody(n, host) {
    const pane = panes.get(n.id);
    host.replaceChildren();
    const top = node(`<div class="space-line"></div>`);
    if (!isGroup(n)) {
      const tabs = node(`<div class="ca-tool-group" role="group" aria-label="What to change">
        ${[["surface", "eq", "Equation"], ["paint", "paint", "Colour and material"], ["place", "place", "Position and copies"]]
          .map(([icon, p, words]) => glyph(p === "eq" ? "fn" : icon, words, `data-act="${p}" aria-pressed="${p === pane}"`, "ca-tool" + (p === pane ? " is-active" : ""))).join("")}
      </div>`);
      top.append(tabs);
    }
    const name = node(`<input type="text" class="space-text" maxlength="40" aria-label="Name" value="${esc(n.name)}">`);
    name.addEventListener("input", () => {
      n.name = name.value;
      row(n.id).querySelector(".space-called").textContent = n.name;
      update();
    });
    top.append(name, node(glyph("tag", "Label this part on the graph", 'data-act="label"')), node(glyph("copy", "Duplicate", 'data-act="copy"')));
    host.append(top);
    ({ eq: eqPane, paint: paintPane, place: placePane })[pane](n, host);
  }

  function eqPane(n, host) {
    const surface = forms.readSurface(n.eq);
    const names = surface.form === "height" ? ["z"] : ["x", "y", "z"];
    names.forEach((name, i) => {
      const line = node(`<div class="space-line"><span data-math="${name} ="></span><span class="space-wide" data-slot="f"></span></div>`);
      field(slot(line, "f"), surface.parts[i], name, (t) => { surface.parts[i] = t; n.eq = forms.writeSurface(surface); });
      host.append(line);
    });
    const range = [...(n.range || defaults.range)];
    const letters = surface.form === "height" ? ["x", "y"] : ["u", "v"];
    const limits = node('<div class="space-limits"></div>');
    letters.forEach((k, j) => {
      const line = node(`<div class="ca-eq-range"><span data-slot="lo"></span><span data-math="≤ ${k} ≤"></span><span data-slot="hi"></span></div>`);
      ["lo", "hi"].forEach((end, e) => field(slot(line, end), range[2 * j + e], `${k} ${e ? "to" : "from"}`, (t) => { range[2 * j + e] = t; n.range = range; }));
      limits.append(line);
    });
    host.append(limits);
    setMath(host);
    if (n.custom) {
      const other = surface.form === "height" ? "Trace it with $u$ and $v$" : "Use a height instead";
      host.append(richMath(node('<button type="button" class="ca-soft-btn ca-soft-btn--sm" data-act="form"></button>'), other));
    }
  }

  function paintPane(n, host) {
    let c = forms.readColour(n.color);
    const put = () => { n.color = forms.writeColour(c); update(); };
    const swatch = () => model?.patches.find((p) => p.id === n.id)?.swatch || "#278bc1";
    const modes = [["solid", "One colour"], ["blend", "Blend"], ["hsv", "HSV"], ["rgb", "RGB"]];
    if (c.mode === "hsl") modes.push(["hsl", "HSL"]);
    const bar = node(`<div class="space-modes" role="group" aria-label="Kind of colour">${modes
      .map(([m, words]) => `<button type="button" class="ca-soft-btn ca-soft-btn--sm" data-mode="${m}" aria-pressed="${m === c.mode}">${words}</button>`).join("")}</div>`);
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("[data-mode]");
      if (!b || b.dataset.mode === c.mode) return;
      c = forms.convertColour(b.dataset.mode, typeof c.a === "string" ? c.a : swatch());
      put();
      paintBody(n, host);
    });
    host.append(bar);
    const wheel = node('<div class="space-wheel" hidden></div>');
    let inks = 0;
    const ink = (which, label, of = c) => {
      const key = String(inks++);
      const b = node(`<button type="button" class="ca-eq-col" style="--c:${of[which]}" aria-label="${label}" data-tip="${label}"></button>`);
      b.addEventListener("click", () => {
        const same = wheel.dataset.for === key && !wheel.hidden;
        wheel.replaceChildren();
        wheel.hidden = same;
        wheel.dataset.for = key;
        if (!same) mountWheel(wheel, { value: of[which], inks: HOUSE_INKS, onChange: (hex) => { of[which] = hex; b.style.setProperty("--c", hex); put(); } });
      });
      return b;
    };
    if (c.mode === "solid") {
      const line = node('<div class="ca-eq-style-row"></div>');
      line.append(ink("a", "Mix your own colour"), node('<span class="space-gap"></span>'));
      for (const hex of INKS) {
        const b = node(`<button type="button" class="ca-eq-col${hex === c.a ? " is-active" : ""}" style="--c:${hex}" aria-label="Colour"></button>`);
        b.addEventListener("click", () => { c.a = hex; put(); paintBody(n, host); });
        line.append(b);
      }
      host.append(line);
    } else if (c.mode === "blend") {
      // A blend of blends comes apart into numbered lines; an outer one names the inner by its number.
      let made = 0;
      const lay = (one) => {
        const [from, to] = ["a", "b"].map((k) => (typeof one[k] === "string" ? 0 : lay(one[k])));
        const end = (k, number, label) => (number ? node(`<span class="space-word">blend ${number}</span>`) : ink(k, label, one));
        const line = node('<div class="space-line"></div>');
        const amount = node('<span class="space-wide"></span>');
        made++;
        if (one !== c || made > 1) line.append(node(`<span class="space-word">${made}.</span>`));
        line.append(end("a", from, "From this colour"), node('<span class="space-word">to</span>'), end("b", to, "To this colour"), node('<span class="space-word">by</span>'), amount);
        host.append(line);
        field(amount, one.amount, "How far along the blend, 0 to 1", (t) => { one.amount = t; n.color = forms.writeColour(c); });
        return made;
      };
      lay(c);
    } else if (c.parts) {
      [...c.mode].forEach((k, i) => {
        const line = node(`<div class="space-line"><span data-math="${k.toUpperCase()} ="></span><span class="space-wide" data-slot="f"></span></div>`);
        field(slot(line, "f"), c.parts[i], k.toUpperCase(), (t) => { c.parts[i] = t; n.color = forms.writeColour(c); });
        host.append(line);
      });
      setMath(host);
    } else host.append(node("<p>This part mixes its colour in its own way. Choose one of these to replace it.</p>"));
    host.append(wheel);
    const dials = node('<div class="ca-dials"></div>');
    for (const [k, words] of Object.entries(MATERIAL)) {
      const cell = node(`<div><input type="range" min="0" max="1" step=".01" value="${n[k] ?? defaults[k]}" aria-label="${words}"></div>`);
      const input = cell.firstElementChild;
      input.addEventListener("input", () => { n[k] = +input.value; update(); });
      dialFor(input, { caption: words, tone: SLIDER_TONES[dials.children.length % SLIDER_TONES.length], format: (v) => `${Math.round(100 * v)}%` });
      dials.append(cell);
    }
    host.append(dials);
    host.append(node("<p>Relief and Thin show in Realistic detail: the cube key on the right.</p>"));
  }

  function placePane(n, host) {
    for (const [k, words, unit] of [["move", "Move", ""], ["turn", "Turn", "°"], ["scale", "Size", ""]]) {
      const parts = forms.readVector(n[k] || defaults[k]);
      const long = parts.some((t) => t.length > 5);
      const line = node(`<div class="space-triple${long ? " is-long" : ""}"><span class="space-word">${words}</span>${["x", "y", "z"]
        .map((axis, i) => `<span class="space-one"><span data-math="${axis}${long ? " =" : ""}"></span><span data-slot="${i}"></span></span>`).join("")}<span class="space-word">${unit}</span></div>`);
      parts.forEach((value, i) => field(slot(line, i), value, `${words} ${"xyz"[i]}`, (t) => { parts[i] = t; n[k] = forms.writeVector(parts); }));
      host.append(line);
    }
    const single = doc.step < n.repeatFrom;
    const at = doc.nodes.indexOf(n);
    const groups = doc.nodes.filter((g, i) => isGroup(g) && i < at && g.stage <= n.stage);
    const line = node(`<div class="space-line"><span class="space-word">Copies</span><span data-slot="copies"></span>
      ${groups.length ? `<label class="space-in"><span class="space-word">In</span><select aria-label="Group it belongs to"><option value="">No group</option>${groups
        .map((g) => `<option value="${esc(g.id)}" ${g.id === n.parent ? "selected" : ""}>${esc(g.name)}</option>`).join("")}</select></label>` : ""}</div>`);
    if (single) slot(line, "copies").append(mathSpan("1"));
    else field(slot(line, "copies"), n.repeat ?? 1, "Copies", (t) => {
      // a plain number is kept as one; anything else is a formula of the sliders
      const v = constant(t);
      n.repeat = Number.isNaN(v) ? t : v;
    });
    line.querySelector("select")?.addEventListener("change", (e) => { n.parent = e.target.value; draw(); });
    host.append(line);
    if (n.strands > 1) {
      const many = node('<div class="space-line"><span class="space-word">Strands</span><span data-slot="strands"></span></div>');
      field(slot(many, "strands"), n.strands, "Strands", (t) => { n.strands = constant(t); });
      host.append(many, richMath(document.createElement("p"), "In the equation, $i$ is the number of the strand."));
    }
    if ((n.repeat ?? 1) !== 1 && !single) host.append(richMath(document.createElement("p"), "$i$ is the copy number: $0, 1, 2$ and so on. The copies can come from a slider: type its letter."));
    setMath(host);
  }

  function labelRow(l) {
    const open = panes.has(l.id);
    const li = node(`<div class="ca-eq-row space-part space-tagrow${l.hidden ? " is-off" : ""}${open ? " is-openpart" : ""}" data-node="${esc(l.id)}" style="--depth:0">
      <span class="space-glyph" aria-hidden="true">${ICON.tag}</span>
      <button type="button" class="space-name" data-act="label-open" aria-expanded="${open}"><span class="space-chev">${ICON.chevron}</span><span class="space-title"></span></button>
      <span class="space-acts">${glyph("eye", l.hidden ? "Show" : "Hide", `data-act="hide" aria-pressed="${!l.hidden}"`)}${glyph("close", "Delete", 'data-act="remove"')}</span>
      ${open ? '<div class="space-body"></div>' : ""}
      <div class="ca-eq-err space-error"></div>
    </div>`);
    const title = () => {
      const el = li.querySelector(".space-title");
      el.replaceChildren(l.text || "", ...(l.math ? [" ", mathSpan(l.math)] : []));
      if (!l.text && !l.math) el.textContent = l.coords ? "Coordinates" : "Label";
    };
    title();
    if (open) labelPane(l, li.querySelector(".space-body"), title);
    return li;
  }
  function labelPane(l, host, title) {
    const words = node(`<label class="space-line"><span class="space-word">Words</span><input type="text" class="space-text" maxlength="60" value="${esc(l.text || "")}"></label>`);
    words.querySelector("input").addEventListener("input", (e) => { l.text = e.target.value; title(); update(); });
    const maths = node('<div class="space-line"><span class="space-word">Maths</span><span class="space-wide" data-slot="f"></span></div>');
    field(slot(maths, "f"), l.math || "", "Maths on the label", (t) => { l.math = t; title(); });
    const flags = node('<div class="space-flags"></div>');
    for (const [k, says] of [["value", "Show its value"], ["coords", "Show the coordinates"], ["leader", "Line to the point"], ["behind", "Hide it behind surfaces"]]) {
      const box = node(`<label><input type="checkbox" ${(l[k] ?? labelDefaults[k]) ? "checked" : ""}> ${says}</label>`);
      box.querySelector("input").addEventListener("change", (e) => { l[k] = e.target.checked; title(); update(); });
      flags.append(box);
    }
    const parts = forms.readVector(l.at);
    const long = parts.some((t) => t.length > 5);
    const at = node(`<div class="space-triple${long ? " is-long" : ""}"><span class="space-word">At</span>${["x", "y", "z"]
      .map((axis, i) => `<span class="space-one"><span data-math="${axis}${long ? " =" : ""}"></span><span data-slot="${i}"></span></span>`).join("")}<span></span></div>`);
    parts.forEach((value, i) => field(slot(at, i), value, "Label " + "xyz"[i], (t) => { parts[i] = t; l.at = forms.writeVector(parts); }));
    const line = node(`<div class="space-line"><span class="space-word">On</span><select aria-label="Part it belongs to"><option value="">The graph</option>${doc.nodes
      .filter((n) => n.stage <= doc.step).map((n) => `<option value="${esc(n.id)}" ${n.id === l.parent ? "selected" : ""}>${esc(n.name)}</option>`).join("")}</select>
      <span class="space-sizes" role="group" aria-label="Size">${["s", "m", "l"].map((s) => `<button type="button" class="ca-math-btn${s === (l.size || "m") ? " is-active" : ""}" data-size="${s}" aria-label="Size ${s.toUpperCase()}">A</button>`).join("")}</span></div>`);
    line.querySelector("select").addEventListener("change", (e) => {
      l.parent = e.target.value;
      l.at = l.parent ? middle(find(l.parent)) : "0, 0, 0";
      draw();
    });
    line.querySelectorAll("[data-size]").forEach((b) => b.addEventListener("click", () => {
      l.size = b.dataset.size;
      line.querySelectorAll("[data-size]").forEach((x) => x.classList.toggle("is-active", x === b));
      update();
    }));
    const inks = node('<div class="ca-eq-style-row"></div>');
    for (const hex of INKS) {
      const b = node(`<button type="button" class="ca-eq-col${hex === (l.color || labelDefaults.color) ? " is-active" : ""}" style="--c:${hex}" aria-label="Colour"></button>`);
      b.addEventListener("click", () => { l.color = hex; inks.querySelectorAll(".ca-eq-col").forEach((x) => x.classList.toggle("is-active", x === b)); update(); });
      inks.append(b);
    }
    host.append(words, maths, flags, at, line, inks, node("<p>Drag the label on the graph to move it off its point.</p>"));
    setMath(host);
  }
  /** Where a new label of a part should point: the middle of the surface, in its own coordinates. */
  function middle(n) {
    const p = model?.patches.find((x) => x.id === n?.id);
    if (!p) return "0, 0, 0";
    const sum = [0, 0, 0];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) {
      const q = sample(p, model.vars, p.range[0] + (i / 8) * (p.range[1] - p.range[0]), p.range[2] + ((j + 0.5) / 5) * (p.range[3] - p.range[2]));
      for (const k of [0, 1, 2]) sum[k] += q[k] / 40;
    }
    return sum.map((v) => String(Number(v.toFixed(2)))).join(", ");
  }
  function freshId(stem) {
    let k = doc.nodes.length + (doc.labels?.length || 0) + 1;
    while (find(stem + k) || findLabel(stem + k)) k++;
    return stem + k;
  }
  function addLabel(n) {
    const l = { id: freshId("label"), stage: doc.step, text: n ? n.name : "Label", math: "", at: middle(n), parent: n?.id || isolate, color: INKS[1] };
    (doc.labels ||= []).push(l);
    panes.clear();
    panes.set(l.id, "label");
    draw();
    row(l.id)?.scrollIntoView({ block: "nearest" });
    row(l.id)?.querySelector(".space-text").select();
  }
  /** A part again, with everything inside it and the labels on it. */
  function duplicate(n) {
    const ids = new Map(), made = [];
    for (const one of doc.nodes) {
      if (one !== n && !ids.has(one.parent)) continue;
      const id = freshId("part") + "c" + made.length;
      ids.set(one.id, id);
      made.push({ ...structuredClone(one), id, custom: true, ...(one === n ? { name: n.name + " copy" } : { parent: ids.get(one.parent) }) });
    }
    doc.nodes.push(...made);
    for (const l of [...(doc.labels || [])]) if (ids.has(l.parent)) doc.labels.push({ ...structuredClone(l), id: freshId("label"), parent: ids.get(l.parent) });
    reveal(made[0].id, "place");
    draw();
    row(made[0].id)?.scrollIntoView({ block: "nearest" });
  }

  /* ── the whole panel ────────────────────────────────────────────────────── */
  function drawGuide() {
    const [title, hint] = doc.steps[doc.step], count = doc.steps.length;
    const guide = get("#space-guide");
    guide.hidden = current === "free";
    guide.innerHTML = `<div class="space-step"><b>${esc(title)}</b>${count > 1
      ? `${glyph("prev", "Previous step", `data-act="prev" ${doc.step === 0 ? "disabled" : ""}`)}<span class="space-of"></span>${glyph("next", "Next step", `data-act="next" ${doc.step + 1 === count ? "disabled" : ""}`)}` : ""}</div>
      ${count > 1 ? `<div class="space-dots" role="group" aria-label="Steps">${doc.steps.map(([s], i) => `<button type="button" data-step="${i}" class="${i <= doc.step ? "is-done" : ""}" aria-label="Step ${i + 1}: ${esc(s)}" data-tip="${esc(s)}" ${i === doc.step ? 'aria-current="step"' : ""}></button>`).join("")}</div>` : ""}<p></p>`;
    guide.querySelector(".space-of")?.append(`${doc.step + 1} of ${count}`);
    richMath(guide.querySelector("p"), hint);
  }
  function draw() {
    const chosen = get("#space-model");
    chosen.querySelector("img").src = pictureOf(current);
    chosen.querySelector("b").textContent = MODELS[current];
    chosen.setAttribute("aria-label", `Model: ${MODELS[current]}. Choose another`);
    drawGuide();
    const at = body.scrollTop;
    const rows = Object.keys(doc.vars).map(sliderRow);
    for (const n of doc.nodes) {
      if (n.stage > doc.step || (n.until != null && doc.step > n.until)) continue;
      const chain = [];
      for (let p = n.parent; p; p = find(p)?.parent) chain.push(p);
      if (isolate && n.id !== isolate && !chain.includes(isolate)) continue;
      // folded away inside a group (when one group is on show, the ones round it do not count)
      const around = isolate ? chain.slice(0, chain.indexOf(isolate) + 1) : chain;
      if (n.id !== isolate && around.some((id) => !openGroups.has(id))) continue;
      rows.push(nodeRow(n, chain.length, model?.nodes.get(n.id)?.copies || 1));
    }
    rows.push(...(doc.labels || []).filter((l) => (l.stage || 0) <= doc.step).map(labelRow));
    rows.push(...fnLines().map(fnRow));
    list.replaceChildren(...rows);
    body.scrollTop = at;
    update();
  }
  function reveal(id, pane) {
    for (let p = find(id)?.parent; p; p = find(p)?.parent) openGroups.add(p);
    panes.clear();
    panes.set(id, pane);
  }
  /** Arrive at a step with the part it is about already open. */
  function arrive() {
    stopPlay();
    isolate = "";
    panes.clear();
    openGroups.clear();
    const here = doc.nodes.filter((n) => !isGroup(n) && n.stage <= doc.step && (n.until == null || doc.step <= n.until));
    const featured = here.find((n) => n.stage === doc.step) || here.find((n) => n.repeatFrom === doc.step);
    if (featured && (doc.step < doc.steps.length - 1 || here.length === 1)) reveal(featured.id, "eq");
    draw();
    body.scrollTop = 0;
  }
  function select(name) {
    current = name; hushCard();
    doc = docs[name] ||= structuredClone(valid[name] || fresh(name));
    if (valid[name] && prepare(doc).error) viewer.set(prepare(valid[name]), valid[name], "");
    arrive();
  }
  /* ── the gallery of models ──────────────────────────────────────────────── */
  const presets = () => WALL.filter(([k]) => !isRemoved("3d:" + k));
  const back = document.createElement("button");
  Object.assign(back, { type: "button", className: "ca-pg-key", innerHTML: UI.undo() });
  back.dataset.tip = "Bring back the models you deleted";
  back.setAttribute("aria-label", back.dataset.tip);
  const changing = async (work) => {
    let words = "";
    try { await work(); } catch (e) { words = `That was not saved (${e.code || e.message}).`; }
    if (!presets().some(([k]) => k === current)) select(presets()[0][0]);
    hang(words);
  };
  back.onclick = () => changing(() => restorePresets("3d"));
  // The gallery is off the screen before a heavy model asks for the graphics chip: together they stop the page for seconds.
  const take = (k) => {
    gallery.opened("3d:" + k);
    gallery.hide();
    requestAnimationFrame(() => setTimeout(select, 120, k));
  };
  const gallery = presetGallery(root, {
    title: "Models",
    kind: "3d",
    categories: CATEGORIES,
    openLabel: "Open",
    tools: [back],
    items: () => presets().map(([k, level, note]) => ({ id: "3d:" + k, lesson: k, title: MODELS[k], level, picture: pictureOf(k), current: k === current, note, category: categoryOf(k), words: OTHER_WORDS[k] })),
    open: ({ lesson: k }) => take(k),
    actions: ({ lesson: k, title }) => [
      { label: "Open", icon: PLAY, run: () => take(k) },
      ...(valid[k] || docs[k] ? [{ label: "Put it back as it was", icon: UI.undo(), ask: `Put ${title} back as it was? Your changes to it will go.`, run: () => {
        delete valid[k];
        docs[k] = fresh(k);
        if (k === current) select(k);
        else save();
        hang();
      } }] : []),
      // My graph holds the reader's own work, and is where a new drawing starts
      ...(k === "free" ? [] : [{ label: "Delete", icon: UI.trash(),
        ask: isAdminUser() ? `Delete ${title} for everybody?` : `Delete ${title} from your gallery?`,
        run: () => changing(() => removePreset("3d:" + k)) }]),
    ],
  });
  gallery.root.id = "space-gallery";
  function hang(words = "") {
    gallery.note.textContent = words;
    back.hidden = !canRestore("3d");
    gallery.draw();
  }
  const choose = () => {
    const known = presets().length;
    back.hidden = !canRestore("3d");
    gallery.note.textContent = "";
    gallery.show();
    loadRemoved().then(() => { if (!gallery.root.hidden && presets().length !== known) hang(); });
  };
  get("#space-model").onclick = choose;
  get("#space-models").onclick = choose;

  function setStep(i) {
    doc.step = i;
    const to = doc.views?.[i];
    if (to) Object.assign(doc.view, { size: to[0], z: to[1], yaw: to[2], pitch: 3, zoom: (isCut(doc) && to[3]) || 1, x: 0, y: 0, rise: 0 });
    hushCard();
    arrive();
    // a step that happens inside is watched from inside
    const seen = asRoom() && !isCut(doc) && to?.[4] && model.labels.find((l) => l.id === to[4]);
    if (seen) viewer.face(seen.at, to[5], doc.room.crowded && seen.from, seen.stand);
    else if (viewer.inside) viewer.leave();
  }

  function add(group) {
    let k = doc.nodes.length + 1;
    while (find("part" + k)) k++;
    const id = "part" + k;
    const n = { id, name: (group ? "Group " : "Surface ") + k, stage: doc.step, custom: true, parent: isolate };
    if (!group) Object.assign(n, { eq: cone, color: "#2d70b3" });
    doc.nodes.push(n);
    if (group) openGroups.add(id);
    reveal(id, group ? "place" : "eq");
    draw();
    row(id)?.scrollIntoView({ block: "nearest" });
    row(id)?.querySelector(".space-body .bxm-input")?.focus({ preventScroll: true });
  }
  const letterFree = (k) => !Object.hasOwn(doc.vars, k) && !fnLines().some((line) => line.split("(")[0].trim() === k);

  /* ── playing a slider: up and back, like the flat graph's ───────────────── */
  function stopPlay() {
    cancelAnimationFrame(playRaf);
    playRaf = 0;
    playing.clear();
    list.querySelectorAll('[data-act="run"]').forEach((b) => paintPlay(b, false));
  }
  function paintPlay(b, on) {
    b.innerHTML = on ? PLOT.pause : PLOT.play;
    setTip(b, on ? "Pause" : "Play");
    b.setAttribute("aria-label", on ? "Pause" : "Play");
  }
  function run(k, b) {
    if (playing.has(k)) playing.delete(k); else playing.set(k, 1);
    paintPlay(b, playing.has(k));
    if (!playing.size) { record(); save(); return; }
    if (playRaf) return;
    let last = performance.now();
    const tick = (now) => {
      const passed = Math.min(0.1, (now - last) / 1000);
      last = now;
      for (const [name, dir] of playing) {
        const r = doc.vars[name];
        r[0] += (dir * (r[2] - r[1]) * passed) / 4;
        if (r[0] >= r[2] || r[0] <= r[1]) playing.set(name, r[0] >= r[2] ? -1 : 1);
        r[0] = Number(Math.min(r[2], Math.max(r[1], r[0])).toFixed(4));
        list.querySelector(`[data-param="${name}"]`)?.paint();
      }
      update(false);
      playRaf = playing.size ? requestAnimationFrame(tick) : 0;
    };
    playRaf = requestAnimationFrame(tick);
  }

  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.closest(".ca-pg")) return; // the gallery answers for itself
    if (b.dataset.step) { setStep(+b.dataset.step); return; }
    const id = b.closest("[data-node]")?.dataset.node;
    const n = find(id) || findLabel(id);
    const act = b.dataset.act;
    switch (act) {
      case "prev": setStep(doc.step - 1); break;
      case "next": setStep(doc.step + 1); break;
      case "eq": case "paint": case "place": {
        // the same key again shuts it; from inside, it only changes the page
        const shut = panes.has(n.id) && !b.closest(".ca-tool-group") && (act === "eq" || panes.get(n.id) === act);
        panes.clear();
        if (!shut) panes.set(n.id, act);
        draw();
        row(n.id)?.scrollIntoView({ block: "nearest" });
        break;
      }
      case "fold": openGroups.has(n.id) ? openGroups.delete(n.id) : openGroups.add(n.id); draw(); break;
      case "solo": isolate = isolate === n.id ? "" : n.id; if (isolate) openGroups.add(isolate); draw(); break;
      case "hide": n.hidden = !n.hidden; draw(); break;
      case "form": {
        const s = forms.readSurface(n.eq);
        if (s.form === "height") { n.eq = "(u, v, " + s.parts[0].replace(/(?<![a-z])x(?![a-z])/g, "u").replace(/(?<![a-z])y(?![a-z])/g, "v") + ")"; }
        else { n.eq = "z = sin(x) cos(y)"; n.range = ["-pi", "pi", "-pi", "pi"]; }
        draw();
        break;
      }
      case "undo": travel("back", "on"); break;
      case "redo": travel("on", "back"); break;
      case "label": addLabel(n); break;
      case "label-open": { const shut = panes.has(id); panes.clear(); if (!shut) panes.set(id, "label"); draw(); break; }
      case "copy": duplicate(n); break;
      case "remove":
        if (findLabel(id)) { doc.labels = doc.labels.filter((l) => l !== n); draw(); break; }
        if (doc.labels) doc.labels = doc.labels.filter((l) => l.parent !== n.id);
        for (const child of doc.nodes) if (child.parent === n.id) child.parent = n.parent;
        doc.nodes.splice(doc.nodes.indexOf(n), 1);
        if (isolate === n.id) isolate = "";
        draw();
        break;
      case "surface": add(false); break;
      case "group": add(true); break;
      case "run": { const li = b.closest("[data-param]"); run(li.dataset.param, b); break; }
      case "slider": {
        const k = b.dataset.letter || [...sliderNames].find(letterFree);
        if (!k) { get("#space-status").textContent = "Every slider letter is in use."; break; }
        doc.vars[k] = [1, -10, 10, 0.1];
        draw();
        list.querySelector(`[data-param="${k}"]`).scrollIntoView({ block: "nearest" });
        break;
      }
      case "drop-slider": { const k = b.closest("[data-param]").dataset.param; playing.delete(k); delete doc.vars[k]; draw(); break; }
      case "fn": {
        const k = [..."fgpqkmnw"].find(letterFree) || "F";
        doc.functions = [...fnLines(), `${k}(v) = 1 - v^2`].join("\n");
        draw();
        setFns();
        const li = list.lastElementChild;
        li.scrollIntoView({ block: "nearest" });
        li.querySelector(".bxm-input").focus({ preventScroll: true });
        break;
      }
      case "drop-fn": {
        const lines = fnLines();
        lines.splice(+b.closest("[data-fn]").dataset.fn, 1);
        doc.functions = lines.join("\n");
        draw();
        break;
      }
      case "keypad": setKeypad(padEl.hidden); break;
      case "help": {
        const help = get("#space-help");
        help.hidden = !help.hidden;
        b.setAttribute("aria-pressed", String(!help.hidden));
        b.classList.toggle("is-active", !help.hidden);
        break;
      }
      case "restore":
        if (!confirm("Put this model back as it was? Your changes to it will go.")) break;
        docs[current] = fresh(current);
        select(current);
        break;
    }
  });
  // the line being typed stays in sight; the list is otherwise left where it was scrolled
  for (const type of ["focusin", "input"]) list.addEventListener(type, (e) => {
    if (!e.target.matches(".bxm-input")) return;
    const box = body.getBoundingClientRect(), line = e.target.parentElement.getBoundingClientRect();
    if (line.bottom > box.bottom - 8) body.scrollTop += line.bottom - box.bottom + 24;
    else if (line.top < box.top + 8) body.scrollTop -= box.top - line.top + 24;
  });
  // leaving a line that cannot be read: say why now
  list.addEventListener("focusout", () => setTimeout(() => {
    if (root.dataset.error && !list.contains(document.activeElement)) update();
  }, 0));

  /* ── the panel's place, and the graph's middle beside it ─────────────────── */
  recentre = () => {
    const box = dock.getBoundingClientRect(), all = root.getBoundingClientRect();
    const beside = box.height > all.height * 0.4 && box.width < all.width * 0.72 && box.left - all.left < all.width * 0.3;
    root.style.setProperty("--space-shift", (beside ? Math.round(box.right - all.left) : 0) + "px");
  };
  makeDraggable(dock, dock.querySelector(".ca-dock-head"), "ca-dockpos-space");
  dock.querySelector(".ca-dock-head").addEventListener("pointerup", () => requestAnimationFrame(recentre));
  new ResizeObserver(recentre).observe(root);
  expandable(dock, "ca-dockwide-space", recentre);
  get("#space-fold").onclick = ({ currentTarget: b }) => {
    const on = dock.classList.toggle("is-folded");
    b.setAttribute("aria-pressed", String(on));
    setTip(b, on ? "Unfold the panel" : "Fold the panel");
    recentre();
  };
  get("#space-home").onclick = () => { Object.assign(doc.view, { x: 0, y: 0, rise: 0 }, lesson(current).view); hushCard(); setCut(false); if (viewer.inside) viewer.leave(); update(); };
  let filmIt;
  get("#space-video").onclick = async () => {
    stopPlay();
    try {
      filmIt ||= (await import("./video.js")).videoPanel(root, { viewer, prepare: createModel() });
    } catch {
      get("#space-status").textContent = "The video maker did not load. Check your connection and try again.";
      return;
    }
    // the last version that could be read, seen from where the reader stands
    filmIt({ ...valid[current], view: { ...doc.view } }, MODELS[current], SLIDER_WORDS[current] || {}, model.timed);
  };
  get("#space-full").onclick = () => document.querySelector("#ca-fullscreen-btn")?.click();
  const present = (on) => {
    document.documentElement.classList.toggle("ca-present", on);
    get("#space-present").setAttribute("aria-pressed", String(on));
    setTip(get("#space-present"), on ? "Bring the controls back" : "Presentation: only the graph and its equations", "left");
    get("#space-present").setAttribute("aria-label", get("#space-present").dataset.tip);
    window.dispatchEvent(new Event("resize"));
  };
  get("#space-present").onclick = () => present(!document.documentElement.classList.contains("ca-present"));
  get("#space-close").onclick = () => {
    present(false);
    stopPlay();
    viewer.pause();
    save();
    show(false);
    document.querySelector("#eq-3d")?.focus();
  };
  if (!presets().some(([k]) => k === current)) current = presets()[0][0];
  select(current);
  recentre();
}
