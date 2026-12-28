/* ============================================================================
   HOME — what is actually inside, sorted into its trades
   ----------------------------------------------------------------------------
   Someone landing on the front page sees a hero, some faces and a price list,
   and leaves believing this is a shop for past questions. It is a workshop:
   balances you take weights off, trains you send numbers through, squares you
   build out of tiles, maps you drag states onto, a 3D lab bench, workbooks
   that print.

   So: a wall of SNAPSHOTS, in BANDS — one band per kind of thing, because a
   flat grid of a dozen cards says "a pile" and the bands say "a workshop with
   rooms in it". A band is a name on a sticky note and nothing else — the
   cards under it say what is in the room better than a sentence would.

   Two rules hold this file down:

   1. The CARD is the one this site already has — the games hub's and the
      blog's (.science-card on receipt paper, a sticky note for the tag,
      blogs/css/blog.css) — never a second card design.
   2. The PICTURE is the activity's OWN drawing, imported from the activity
      itself: the real balance from balanceart.js, the real train from
      machine.js, the real tiles, plane, clock, pie, pattern, map, lab bench.
      Nothing here is drawn twice. Where a thing has no drawing of its own
      (the exam CBT, the games hub, the blogs) the nav's section scene stands
      in, and where there is not even that, one of our own icons does.

   The drawings are fetched only when their band comes near the fold, so the
   front page still loads as a front page and not as six activities at once.
   ========================================================================== */

import { SCENES } from "/utils/components/nav-config.js";
import UI from "/utils/components/ui-icons.js";
import { NAV_ICONS as I } from "/utils/components/nav-icons.js";

/* a section drawing kept with the menu's data */
const navScene = (name) => () => ({ svg: SCENES[name] });
/* One of our own icons, shown large, for a thing that has no drawing yet.
   A ui-icon is a function of its size (nav icons are plain strings), so both
   kinds are asked for the same way. */
const iconShot = (icon) => () => ({ icon: typeof icon === "function" ? icon() : icon });

const WB_CSS = "/utils/components/workbook.css";

/* ── the snapshots: each one asks the activity for its own picture ───────── */

const SHOT = {
  /* the balance the Algebra Workbook prints: 2 bags and 1 = 7, so a bag is 3 */
  balance: async () => {
    const { balanceSvg } = await import("/prep-math/activity/algebra-workbook/js/balanceart.js");
    return { svg: balanceSvg({ bags: 2, n: 1 }, { bags: 0, n: 7 }, { letter: "x", worth: { x: 3 }, label: "A balance scale: two bags and a 1 against a 7" }) };
  },
  /* the function-machine train, with a number already through it */
  train: async () => {
    const { trainHtml } = await import("/utils/components/workbook/machine.js");
    return { html: trainHtml({ given: ["*2", "+3"], inVal: 4, outVal: 11 }), css: WB_CSS };
  },
  /* x² and six x laid out, the corner waiting to be filled */
  tiles: async () => {
    const { tilesHtml } = await import("/utils/components/workbook/tiles.js");
    return { html: tilesHtml({ a: 3, given: { x2: true, strips: true }, label: "Algebra tiles with the corner empty" }), css: WB_CSS };
  },
  /* the plane the graphs chapter plots on */
  graph: async () => {
    const { planeSvg } = await import("/prep-math/activity/algebra-workbook/js/gridart.js");
    return { svg: planeSvg({ x: [-1, 6], y: [-1, 9], cell: 4.4, lines: [{ m: 1, c: 2, name: "y = x + 2" }], pts: [[0, 2], [2, 4], [4, 6]] }) };
  },
  /* base blocks: 2 hundreds, 3 tens, 4 ones */
  blocks: async () => {
    const { blocksSvg } = await import("/prep-math/activity/maths-workbook/js/blocks.js");
    return { svg: blocksSvg([4, 3, 2], 10, { maxCells: 34, label: "Base-ten blocks: two hundreds, three tens and four ones" }) };
  },
  /* three cards out of the Card Tricks pack, fanned */
  pack: async () => {
    const { fanSvg } = await import("/prep-math/activity/card-tricks/js/art.js");
    return { svg: fanSvg(["KS", "7H", "AD"]) };
  },
  /* the Toy Shop's own catalogue photograph of the teddy bear */
  shop: async () => ({
    img: "/prep-math/activity/toy-shop/img/teddy.jpg",
    alt: "A teddy bear from the Prep Toy Shop",
  }),
  /* tallies — one of the ways Number Match asks you to write a number */
  tally: async () => {
    const { tallySvg } = await import("/prep-math/activity/statistics-workbook/js/pictoart.js");
    return { svg: tallySvg(17, { h: 9 }) };
  },
  /* the clock the Maths Workbook tells the time on */
  clock: async () => {
    const { clockSvg } = await import("/prep-math/activity/maths-workbook/js/clock.js");
    return { svg: clockSvg(3, 20, { fives: true, label: "A clock face at twenty past three" }) };
  },
  /* a solid from the Geometry Workbook's chapter on prisms */
  solid: async () => {
    const { roundSvg } = await import("/prep-math/activity/geometry-workbook/js/solid.js");
    return { svg: roundSvg("cylinder", { w: 44, h: 46 }) };
  },
  /* the growing pattern the Algebra Workbook builds a rule from */
  pattern: async () => {
    const { patternSvg } = await import("/prep-math/activity/algebra-workbook/js/seqart.js");
    return { svg: patternSvg(3, 2, 4, { cell: 4.6, label: "Place 4" }) };
  },
  /* a pie chart with its key, straight out of the Statistics Workbook */
  pie: async () => {
    const { pieSvg } = await import("/prep-math/activity/statistics-workbook/js/pieart.js");
    return { svg: pieSvg({ angles: [120, 90, 60, 90], names: ["Maize", "Yam", "Rice", "Beans"], title: "What the farm grew" }) };
  },
  /* the code box the JavaScript Workbook writes in, with its console */
  codebox: async () => {
    const { codeHtml } = await import("/utils/components/workbook/code.js");
    return { html: codeHtml({ src: `let age = 14;
console.log(typeof age);`, file: "types.js", out: 1 }), css: WB_CSS };
  },
  /* the labs show themselves: a screenshot of each, taken from the lab (virtual-lab/<lab>/thumb.jpg) */
  /* models of the 3D graph, set out together (cartesian-art/thumb-3d.jpg) */
  models: async () => ({ img: "/prep-math/activity/cartesian-art/thumb-3d.jpg", alt: "A macaw, a carousel, a hibiscus, a tree frog, a cupcake and a butterfly, all 3D models" }),
  heart: async () => ({ img: "/prep-math/activity/cartesian-art/thumb-heart.jpg", alt: "The 3D model of the human heart" }),
  moves: async () => ({ img: "/prep-math/activity/algebra-moves/thumb.jpg", alt: "An equation on the Algebra Moves canvas" }),
  tubes: async () => ({ img: "/virtual-lab/chemistry-2d/thumb.jpg", alt: "The chemistry bench, set up for a titration" }),
  /* the map the jigsaw drops its 37 states into */
  map: async () => {
    const { mapFrameSvg, loadFigure } = await import("/exam-archive/national/puzzles/js/mapjig.js");
    return { svg: mapFrameSvg(await loadFigure("nigeria"), true) };
  },
  /* the seeded picture a slider puzzle is cut out of */
  scene: async () => {
    const { sceneSvg } = await import("/exam-archive/national/puzzles/js/art.js");
    return { svg: sceneSvg("front-page") };
  },
  studio: async () => ({ img: "/writing/blocks/thumb.jpg", alt: "Word blocks snapped into a sentence" }),
  gamestudio: async () => ({ img: "/code/studio/thumb.jpg", alt: "Blocks building a web page in Game Studio" }),   /* its own name: "blocks" is the Manipulatives picture above */
  circuit: async () => ({ img: "/engineering/circuit-bench/thumb.jpg", alt: "A circuit wired on a 3D breadboard" }),
  gears: async () => ({ img: "/engineering/gears/thumb.jpg", alt: "Meshing gears on the Gear Bench" }),
  levers: async () => ({ img: "/engineering/levers/thumb.jpg", alt: "A loaded beam on the Lever Lab" }),
  light: async () => ({ img: "/engineering/light/thumb.jpg", alt: "White light split into a spectrum by a prism" }),
  pulleys: async () => ({ img: "/engineering/pulleys/thumb.jpg", alt: "A block and tackle on the Pulley Lab" }),
  maze: async () => ({ img: "/home/games/maze/thumb.jpg", alt: "A character in the 3D maze" }),
  drone: async () => ({ img: "/home/games/drone/thumb.jpg", alt: "A delivery drone over the city" }),
  cube: async () => ({ img: "/home/games/rubiks-cube/thumb.jpg", alt: "A 3D speed cube" }),
  hoop: async () => ({ img: "/home/games/free-throw/thumb.jpg", alt: "A first-person basketball free throw" }),
  exams: navScene("exams"),
  blogs: navScene("reading"),
  play: navScene("play"),
  writing: iconShot(UI.edit),
  theory: iconShot(I.tools),
  cards: iconShot(UI.cards),
  words: iconShot(I.competitions),
};

/* ── the wall, in bands ──────────────────────────────────────────────────── */

/* The order is the shop window: what stops a visitor comes first, then maths
   and its workbooks, then the rest. */
export const BANDS = [
  {
    tag: "Start here",
    cards: [
      { art: "models", title: "3D Models", tag: "3D", line: "Birds, flowers, sea life and machines made of maths: turn them, change them, build your own.", href: "/prep-math/activity/cartesian-art/?model=macaw" },
      { art: "heart", title: "Inside the Heart", tag: "Biology", line: "Walk through a beating heart, from room to room, through its valves.", href: "/prep-math/activity/cartesian-art/?model=heart" },
      { art: "exams", title: "CBT papers", tag: "CBT", line: "Common Entrance, WASSCE, UTME, SAT and IGCSE style, on a clock.", href: "/exam-archive/national/exams/" },
      { art: "tubes", title: "Chemistry Bench", tag: "Reactions", line: "An open bench and a drawer of glassware: set up your own experiment.", href: "/virtual-lab/chemistry-2d/" },
    ],
  },
  {
    tag: "Maths",
    cards: [
      { art: "shop", title: "The Toy Shop", tag: "Money", line: "Fill a basket, then work the bill, the sale and the tax out yourself.", href: "/prep-math/activity/toy-shop/" },
      { art: "balance", title: "Balance scales", tag: "Algebra", line: "Take the same off both pans and the bag gives itself up.", href: "/prep-math/activity/algebra-workbook/?only=bs-solve&open=1" },
      { art: "moves", title: "Algebra Moves", tag: "Algebra", line: "Type an equation, then name each move that solves it.", href: "/prep-math/activity/algebra-moves/" },
      { art: "train", title: "Function machines", tag: "Functions", line: "Put a number on the card and ride it coach by coach.", href: "/prep-math/activity/algebra-workbook/?only=fn-machine&open=1" },
      { art: "tiles", title: "Completing the square", tag: "Algebra", line: "Lay x² and its strips, then fill the corner that is missing.", href: "/prep-math/activity/algebra-workbook/?only=cs-tiles&open=1" },
      { art: "graph", title: "Graphs of functions", tag: "Graphs", line: "Tap the points, rule the line, read the rule back off it.", href: "/prep-math/activity/cartesian-art/" },
      { art: "blocks", title: "Manipulatives", tag: "Number", line: "Blocks, abacuses, tiles and charts on one endless table.", href: "/prep-math/activity/base-blocks/" },
      { art: "pack", title: "Card Tricks", tag: "Number", line: "A real pack, and six tricks that turn out to be sums.", href: "/prep-math/activity/card-tricks/" },
    ],
  },
  {
    tag: "Workbooks",
    cards: [
      { art: "clock", title: "Maths Workbook", tag: "Number", line: "Place value, sums, remainders, fractions, time, multiplying.", href: "/prep-math/activity/maths-workbook/" },
      { art: "pattern", title: "Algebra Workbook", tag: "Algebra", line: "Bar models, balance scales, sequences, completing the square.", href: "/prep-math/activity/algebra-workbook/" },
      { art: "solid", title: "Geometry Workbook", tag: "Geometry", line: "Angles, polygons, Pythagoras, circles, solids and area.", href: "/prep-math/activity/geometry-workbook/" },
      { art: "pie", title: "Statistics Workbook", tag: "Statistics", line: "Pictograms, bar charts, line graphs, pie charts, scatter.", href: "/prep-math/activity/statistics-workbook/" },
    ],
  },
  {
    tag: "Games",
    cards: [
      { art: "hoop", title: "Free Throw", tag: "3D game", line: "Aim, set the power and sink the shot, in first-person basketball.", href: "/home/games/free-throw/" },
      { art: "maze", title: "3D Maze", tag: "3D game", line: "Find the way out while the hunters look for you.", href: "/home/games/maze/" },
      { art: "drone", title: "Bearing Courier", tag: "3D game", line: "Fly a delivery drone by calling out three-figure bearings.", href: "/home/games/drone/" },
      { art: "cube", title: "Speed Cube", tag: "3D game", line: "Twist a 3D cube and solve it against the clock.", href: "/home/games/rubiks-cube/" },
      { art: "map", title: "Map of Nigeria jigsaw", tag: "Jigsaw", line: "Drag all 37 states home before the clock runs out.", href: "/exam-archive/national/puzzles/" },
      { art: "scene", title: "Sliders, tangrams, shikaku", tag: "Sliders", line: "A fresh picture cut up every game, and no two rooms alike.", href: "/exam-archive/national/puzzles/" },
      { art: "play", title: "Games that drill", tag: "Games", line: "Times tables against the clock, and 3D worlds to play in.", href: "/home/games/" },
      { art: "words", title: "Word games", tag: "Words", line: "Hangman on science and maths words, and proof-reading races.", href: "/exam-archive/national/vocab/" },
    ],
  },
  {
    tag: "Engineering",
    cards: [
      { art: "light", title: "Light Bench", tag: "Light", line: "Mirrors, lenses and prisms: bend light and split it into colours.", href: "/engineering/light/" },
      { art: "circuit", title: "Circuit Bench", tag: "Electricity", line: "Wire batteries, lamps and meters on a breadboard, then switch on.", href: "/engineering/circuit-bench/" },
      { art: "gears", title: "Gear Bench", tag: "Gears", line: "Mesh the wheels, turn the handle and read the speed.", href: "/engineering/gears/" },
      { art: "levers", title: "Lever Lab", tag: "Levers", line: "Move the pivot and the loads until the beam balances.", href: "/engineering/levers/" },
      { art: "pulleys", title: "Pulley Lab", tag: "Pulleys", line: "Rope up the blocks and feel the load get lighter.", href: "/engineering/pulleys/" },
    ],
  },
  {
    tag: "Writing & exams",
    cards: [
      { art: "writing", title: "Writing evaluator", tag: "Essays", line: "Six families of writing, planned in a mnemonic and marked paragraph by paragraph.", href: "/writing/" },
      { art: "theory", title: "Theory practice", tag: "Marked", line: "Write a full answer and have the marks explained, one by one.", href: "/theory-page/" },
      { art: "cards", title: "AI flashcards", tag: "Revision", line: "A deck made from whatever you are revising, and kept.", href: "/flashcards/library.html" },
      { art: "studio", title: "Sentence Studio", tag: "Blocks", line: "Snap words into sentences, sentences into a whole composition.", href: "/writing/blocks/" },
    ],
  },
  {
    tag: "Code & reading",
    cards: [
      { art: "gamestudio", title: "Game Studio", tag: "Blocks", line: "Build a page and a game out of blocks, and watch it run.", href: "/code/studio/" },
      { art: "codebox", title: "JavaScript Workbook", tag: "Code", line: "Learn to code: an editor and a console on every page.", href: "/prep-math/activity/js-workbook/" },
      { art: "blogs", title: "Science & study blogs", tag: "Reading", line: "Animals, plants, the human body, and how to revise them.", href: "/blogs/" },
    ],
  },
];

/** Every card on the wall, band by band — what the checks count. */
export const SHOWCASE = BANDS.flatMap((b) => b.cards.map((c) => ({ ...c, band: b.tag })));

/* the same arrow the games hub ends its cards with */
const ARROW = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:13px;height:13px;flex-shrink:0"><g transform="rotate(90 12 12)"><rect x="10.6" y="9" width="2.8" height="12" rx="1.4" fill="var(--accent-secondary)"/><path d="M12 2.6 19.4 11H4.6z" fill="var(--accent-danger)"/></g></svg>`;

const cardHtml = (s, c) =>
  `<a class="science-card pp-receipt science-card--p${c} shot" href="${s.href}">` +
  `<div class="card-inner pp-receipt__paper">` +
  `<span class="shot__frame" data-shot="${s.art}"></span>` +
  `<div class="card-badges"><span class="pp-sticky pp-sticky--c${c}">${s.tag}</span></div>` +
  `<h3 class="card-title">${s.title}</h3>` +
  `<p class="card-excerpt">${s.line}</p>` +
  `<div class="read-more">Open it ${ARROW}</div>` +
  `</div></a>`;

const bandHtml = (b, i) =>
  `<section class="band">` +
  `<header class="band__head">` +
  `<h3 class="band__tag pp-sticky pp-sticky--c${i % 6}">${b.tag}</h3>` +
    `</header>` +
  `<div class="science-grid showcase-grid">${b.cards.map((card, j) => cardHtml(card, (i + j) % 6)).join("")}</div>` +
  `</section>`;

/* ── filling in the pictures ─────────────────────────────────────────────── */

/**
 * An HTML picture (the train, the tiles) needs the workbook's own stylesheet,
 * and that sheet styles `body`. So it goes in a shadow root: the sheet applies
 * to the picture and to nothing else on the page. The picture is drawn at
 * paper size, so it is then scaled down to the width of the card.
 */
function mountHtmlArt(frame, { html, css }) {
  const root = frame.attachShadow({ mode: "open" });
  root.innerHTML =
    `<link rel="stylesheet" href="${css}">` +
    `<style>:host{display:block;position:relative;overflow:hidden}` +
    `.fit{position:absolute;top:0;left:0;transform-origin:top left;width:max-content}` +
    /* a snapshot shows the thing, not the tray of spare pieces beside it */
    `.tl-tray,.fm-tray{display:none}</style>` +
    `<div class="fit">${html}</div>`;
  const box = root.querySelector(".fit");
  const fit = () => {
    const w = box.scrollWidth;
    const h = box.scrollHeight;
    const room = frame.clientWidth;
    const tall = frame.clientHeight;
    if (!w || !h || !room || !tall) return;
    /* the frame is a fixed window, so the picture is fitted both ways */
    const k = Math.min(1, (room - 8) / w, (tall - 8) / h);
    box.style.transform = `scale(${k})`;
    box.style.left = `${Math.max(0, (room - w * k) / 2)}px`;
    box.style.top = `${Math.max(0, (tall - h * k) / 2)}px`;
  };
  root.querySelector("link").addEventListener("load", () => requestAnimationFrame(fit));
  /* the sheet may already be cached, in which case load never fires late */
  requestAnimationFrame(fit);
  setTimeout(fit, 400);
  addEventListener("resize", fit, { passive: true });
}

/** Ask one frame's activity for its drawing. */
export async function drawShot(frame) {
  const make = SHOT[frame.dataset.shot];
  if (!make || frame.dataset.drawn) return false;
  frame.dataset.drawn = "1";
  try {
    const art = await make();
    if (art.icon) {
      frame.innerHTML = `<span class="shot__icon">${art.icon}</span>`;
    } else if (art.img) {
      frame.innerHTML = `<img src="${art.img}" alt="${art.alt || ""}" loading="lazy" />`;
    } else if (art.svg) {
      frame.innerHTML = art.svg;
    } else if (art.html) {
      mountHtmlArt(frame, art);
    }
    frame.classList.add("is-drawn");
    return true;
  } catch (err) {
    /* a picture that will not load must not take the card with it */
    frame.remove();
    return false;
  }
}

/** Draw the wall into `.showcase-bands` — the site's own card, one per thing. */
export function mountShowcase(root = document) {
  const wall = root.querySelector(".showcase-bands");
  if (!wall) return 0;
  wall.innerHTML = BANDS.map(bandHtml).join("");

  const frames = [...wall.querySelectorAll(".shot__frame")];
  if (typeof IntersectionObserver === "function") {
    const eye = new IntersectionObserver((rows, obs) => {
      rows.forEach((row) => {
        if (!row.isIntersecting) return;
        obs.unobserve(row.target);
        drawShot(row.target);
      });
    }, { rootMargin: "400px 0px" });
    frames.forEach((f) => eye.observe(f));
  } else {
    frames.forEach(drawShot);
  }
  return SHOWCASE.length;
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => mountShowcase());
  else mountShowcase();
}
