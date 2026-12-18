/* TWENTY MORE PICTURE MAPS, easy ones first. They are the same kind of thing as the four in
   projects.js (which gives them `kit`); only shorter to write down: a joint finds its own places,
   from where the two things touch, and the parts are pulled apart for the picture by rule. */
import { HALF, card, part, wire, FLIP } from "./kit.js";
import { STILL, about, into, spin, sub, len, touch, KINDS } from "./world.js";

const UP = about([1, 0, 0], -HALF); // a tube on its end, a motor with its shaft to the ceiling, a wheel lying flat
const ON_EDGE = about([1, 0, 0], HALF); // a round standing up, on an axle that lies along z
const RED = "#d62828", YELLOW = "#f2b705", BLACK = "#232126", BLUE = "#1c6fd1";

/* card standing on `low`, the height of what is under it */
const flat = (id, plan, [x, low, z], more) => card(id, plan, [x, low + 0.15, z], STILL, more); // → top at low + 0.3
const lid = (id, plan, [x, low, z], more) => card(id, plan, [x, low + plan.h, z], FLIP, more); // a box, open side down → top at low + h + 0.15
const tray = flat; // a box, open side up
const tube = (id, plan, [x, low, z]) => card(id, plan, [x, low + plan.h / 2, z + plan.w / 2], UP); // → top at low + h
const round = (id, plan, p, more = {}) => card(id, plan, p, ON_EDGE, { hole: true, ...more });
const level = (id, plan, p) => card(id, plan, p, STILL, { hole: true });

/* joints: "a > b" is glue, "a # b" screws. The places are found where they touch, well spread out. */
function tie(items, list) {
  return list.map((s) => {
    const [a, k, b] = s.split(" "), A = items.find((t) => t.id === a), B = items.find((t) => t.id === b);
    if (k === "#") return { a, b, k: "screw", at: KINDS[A.kind].screws.map((v) => [...v]) };
    const p = touch(A, B).map((v) => into(A, v)), at = p.length ? [p[0]] : [];
    while (at.length < Math.min(3, p.length)) at.push(p.reduce((m, q) => (Math.min(...at.map((o) => len(sub(o, q)))) > Math.min(...at.map((o) => len(sub(o, m)))) ? q : m)));
    return { a, b, k: "glue", at: at.map((q) => q.map((v) => Math.round(v * 100) / 100)) };
  });
}
const made = (items, list) => ({ items, joints: tie(items, list) });
/* turned half round, so that its front is toward whoever is at the bench */
const facing = (m) => { spin(m.items.filter((t) => t.p), [0, 0, 0], about([0, 1, 0], Math.PI)); return m; };
/* pulled apart: everything moves up and out, the high things furthest */
function spread(p) {
  let out = null;
  return () => {
    if (out) return out;
    const l = p.model().items.filter((t) => t.p), mid = [0, 2].map((i) => l.reduce((s, t) => s + t.p[i], 0) / l.length), ys = [...new Set(l.map((t) => Math.round(t.p[1] * 2) / 2))].sort((a, b) => a - b), step = Math.min(2.4, 12 / ys.length);
    out = Object.fromEntries(l.map((t) => [t.id, [(t.p[0] - mid[0]) * 0.45, ys.indexOf(Math.round(t.p[1] * 2) / 2) * step, (t.p[2] - mid[1]) * 0.45]]));
    return out;
  };
}

/* ── the little pictures ── */
const W = "#c9995f", L = "#dfb783", E = "#8a5f33", K = "#2a2723", M = "#adb5bd";
const svg = (s) => `<svg viewBox="0 0 48 40" aria-hidden="true">${s}</svg>`;
const box = (x, y, w, h, fill = W, line = E) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${line}" stroke-width="2" stroke-linejoin="round"/>`;
const wheel = (x, y, r, fill = W) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${K}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="1.3" fill="${K}"/>`;
const cog = (x, y, r, n, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${fill}" stroke-width="3.4" stroke-dasharray="${((Math.PI * 2 * r) / n / 2).toFixed(2)}"/><circle cx="${x}" cy="${y}" r="${r - 0.8}" fill="${fill}"/><circle cx="${x}" cy="${y}" r="1.6" fill="#fff"/>`;
const bar = (x1, y1, x2, y2, c = E, w = 2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const glow = (x, y, c = "#ffd43b") => `<circle cx="${x}" cy="${y}" r="4.4" fill="${c}" stroke="${K}" stroke-width="1.6"/>`;
const hook = (x, y) => `${bar(x, y, x, y + 10, K, 1.6)}<path d="M${x} ${y + 10}a2.6 2.6 0 1 1-2.6 2.6" fill="none" stroke="${RED}" stroke-width="2"/>`;

const WIRES = "Strip both ends of three wires. Join the battery's + to the switch, the switch to the motor's red tag, and the motor's black tag back to the battery's −.";
const three = (load, a, b) => [wire("w1", RED, ["battery", "p"], ["switch", "b"]), wire("w2", YELLOW, ["switch", "a"], [load, a]), wire("w3", BLACK, [load, b], ["battery", "n"])];
const four = () => [wire("w1", RED, ["battery", "p"], ["rocker", "a"]), wire("w2", BLACK, ["battery", "n"], ["rocker", "b"]), wire("w3", YELLOW, ["rocker", "c"], ["motor", "r"]), wire("w4", BLUE, ["rocker", "d"], ["motor", "k"])];
const string = (drop) => ({ id: "string", kind: "string", path: ["spool", "pulley", "hook"], drop });
const last = (say, kind) => ({ say: `Press the play key. ${say}`, show: [], done: (b) => b.done(kind) });

/* ════ Grades 1–3: card and glue ════ */
const TIDY = {
  id: "tidy", grade: "1", tag: "stand", title: "Desk tidy", does: "A tray with two square pots, for pencils and rubbers.",
  svg: svg(bar(16, 4, 18, 16, YELLOW, 3) + bar(22, 3, 20, 16, RED, 3) + box(12, 12, 13, 18, L) + box(28, 18, 10, 12, L) + box(5, 28, 38, 8)),
  pieces: { tray: { name: "Tray", plan: { w: 13, d: 7, h: 2.2, net: true } }, tall: { name: "Tall pot", plan: { w: 4, h: 8, tube: true } }, short: { name: "Short pot", plan: { w: 3, h: 5, tube: true } } },
  needs: "glue",
  model() {
    const P = this.pieces;
    return made([tray("tray", P.tray.plan, [0, 0, 0]), tube("tall", P.tall.plan, [-3, 0.3, 0]), tube("short", P.short.plan, [3, 0.3, 0])], ["tall > tray", "short > tray"]);
  },
  map: [{ of: "tray", name: "Tray", where: "A floor of 13 by 7 cm, its four sides folded up." }, { of: "tall", name: "Tall pot", where: "Four panels folded into a square tube, glued in on its end." }, { of: "short", name: "Short pot", where: "The same way, only smaller, 6 cm further along." }],
  steps: [
    { say: "Cut the tray and fold its four sides up.", show: ["tray"], done: (b) => b.folded("tray") },
    { say: "Cut the tall pot. Fold it round into a tube, stand it in the tray and glue it.", show: ["tall"], done: (b) => b.folded("tall") && b.fixed("tall", "tray", "glue") > 0 },
    { say: "Make the short pot the same way and glue it at the other end.", show: ["short"], done: (b) => b.folded("short") && b.fixed("short", "tray", "glue") > 0 },
    last("Put the weights on it, and shake it.", "stand"),
  ],
};
const TABLE = {
  id: "table", grade: "1", tag: "stand", title: "Toy table", does: "A flat top on four square legs. It holds 500 g.",
  svg: svg(box(3, 9, 42, 5) + box(7, 14, 5, 20, L) + box(36, 14, 5, 20, L) + box(17, 14, 4, 15, L) + box(27, 14, 4, 15, L)),
  pieces: { top: { name: "Table top", plan: { w: 12, d: 9 } }, legs: { name: "Legs", plan: { w: 2, h: 6, tube: true }, count: 4 } },
  needs: "glue",
  model() {
    const P = this.pieces, leg = (n, x, z) => tube(`leg${n}`, P.legs.plan, [x, 0, z]);
    return made([leg(0, -4.5, -3), leg(1, 4.5, -3), leg(2, -4.5, 3), leg(3, 4.5, 3), flat("top", P.top.plan, [0, 6, 0])], [0, 1, 2, 3].map((n) => `leg${n} > top`));
  },
  map: [{ of: "top", name: "Top", where: "A flat piece, 12 by 9 cm." }, { of: "leg1", name: "4 legs", where: "Square tubes, 2 cm wide and 6 cm tall, one near each corner." }],
  steps: [
    { say: "Cut the top: a rectangle 12 by 9 cm. Lay it on the table, upside down.", show: ["top"], done: (b) => b.n("top") > 0 },
    { say: "Cut four legs the same. Fold each one round into a square tube.", show: ["leg0", "leg1", "leg2", "leg3"], under: true, done: (b) => b.n("legs") > 3 && b.folded("legs") },
    { say: "Stand a leg near each corner and glue it. Then turn the table the right way up.", show: ["leg0", "leg1", "leg2", "leg3"], under: true, done: (b) => b.fixed("legs", "top", "glue") > 3 },
    last("Put the weights on top, and shake it.", "stand"),
  ],
};
const BRIDGE = {
  id: "bridge", grade: "1", tag: "stand", title: "Small bridge", does: "A flat road across two boxes. See how near together they have to be.",
  svg: svg(`<path d="M0 34h48v6H0z" fill="#9fd8f0"/>` + box(5, 18, 11, 18, L) + box(32, 18, 11, 18, L) + box(2, 12, 44, 5)),
  pieces: { road: { name: "Road", plan: { w: 15, d: 5 } }, piers: { name: "Piers", plan: { w: 4, d: 5, h: 4, net: true }, count: 2 } },
  needs: "glue",
  model() {
    const P = this.pieces;
    return made([lid("pier0", P.piers.plan, [-4.8, 0, 0]), lid("pier1", P.piers.plan, [4.8, 0, 0]), flat("road", P.road.plan, [0, 4.15, 0])], ["pier0 > road", "pier1 > road"]);
  },
  map: [{ of: "road", name: "Road", where: "A flat strip, 15 by 5 cm." }, { of: "pier0", name: "2 piers", where: "Boxes 4 cm tall, open side down, with a gap of about 5 cm between them." }],
  steps: [
    { say: "Cut two piers. Fold the sides of each, and stand them with the open side down.", show: ["pier0", "pier1"], done: (b) => b.n("piers") > 1 && b.folded("piers") },
    { say: "Cut the road: a strip 15 by 5 cm. Glue it across the two piers.", show: ["road"], done: (b) => b.fixed("piers", "road", "glue") > 1 },
    last("Load it in the middle. If the road sags, move the piers closer.", "stand"),
  ],
};
const STALL = {
  id: "stall", grade: "1", tag: "stand", title: "Market stall", does: "A counter with a post at each end and a roof to keep the sun off.",
  svg: svg(`<path d="M2 5h44v7H2z" fill="#fff" stroke="${E}" stroke-width="2"/><path d="M7 5h6v7H7zM19 5h6v7h-6zM31 5h6v7h-6z" fill="${RED}"/>` + box(5, 12, 4, 23, L) + box(39, 12, 4, 23, L) + box(11, 22, 26, 13) + `<circle cx="18" cy="19" r="3" fill="#f76707"/><circle cx="25" cy="19" r="3" fill="#55a868"/><circle cx="31" cy="19" r="3" fill="#f2b705"/>`),
  pieces: { counter: { name: "Counter", plan: { w: 9, d: 6, h: 4, net: true } }, posts: { name: "Posts", plan: { w: 2, h: 11, tube: true }, count: 2 }, roof: { name: "Roof", plan: { w: 15, d: 8 } } },
  needs: "glue",
  model() {
    const P = this.pieces;
    return made([lid("counter", P.counter.plan, [0, 0, 0]), tube("post0", P.posts.plan, [-5.8, 0, 0]), tube("post1", P.posts.plan, [5.8, 0, 0]), flat("roof", P.roof.plan, [0, 11, 0])], ["post0 > counter", "post1 > counter", "roof > post0", "roof > post1"]);
  },
  map: [{ of: "counter", name: "Counter", where: "A box, 9 by 6 cm and 4 cm tall, open side down." }, { of: "post0", name: "2 posts", where: "Square tubes 11 cm tall, glued to the two ends of the counter." }, { of: "roof", name: "Roof", where: "A flat piece, 15 by 8 cm, across the tops of the posts." }],
  steps: [
    { say: "Cut the counter, fold its sides, and stand it with the open side down.", show: ["counter"], done: (b) => b.folded("counter") },
    { say: "Cut two posts and fold them round into tubes. Stand one at each end of the counter and glue it there.", show: ["post0", "post1"], done: (b) => b.fixed("posts", "counter", "glue") > 1 },
    { say: "Cut the roof: 15 by 8 cm. Lay it across the two posts and glue it.", show: ["roof"], done: (b) => b.fixed("posts", "roof", "glue") > 1 },
    last("The weights go on the roof. Then shake it.", "stand"),
  ],
};
const CART = {
  id: "cart", grade: "1", tag: "cart", title: "Push cart", does: "A box on four wheels. Give it a push and it rolls over the doorstep with a load.",
  svg: svg(box(5, 13, 32, 14) + bar(37, 15, 46, 5, E, 2.6) + wheel(13, 30, 6.5) + wheel(30, 30, 6.5)),
  pieces: { body: { name: "Body", plan: { w: 11, d: 6, h: 2.6, net: true } }, wheels: { name: "Wheels", plan: { r: 1.9, two: true }, count: 4 } },
  needs: "2 straws and 2 skewers",
  model() {
    const P = this.pieces, a = 1.91, on = (n, x, z) => round(`wheel${n}`, P.wheels.plan, [x, a, z]);
    return made([card("body", P.body.plan, [0, a + 0.45, 0]), ...[-4, 4].flatMap((x, i) => [part(`straw${i}`, "straw", [x, a, 0]), part(`axle${i}`, "skewer", [x, a, 0]), on(i * 2, x, -4), on(i * 2 + 1, x, 4)])], ["straw0 > body", "straw1 > body"]);
  },
  map: [{ of: "body", name: "Body", where: "A box, 11 by 6 cm, its sides folded up." }, { of: "straw0", name: "2 straws", where: "Glued underneath, 4 cm each way from the middle." }, { of: "axle1", name: "2 skewers", where: "Through the straws, with no glue: they must turn." }, { of: "wheel3", name: "4 wheels", where: "Rounds of 1.9 cm with a hole in the middle, pushed on to the skewers." }],
  steps: [
    { say: "Cut the body and fold its four sides up.", show: ["body"], done: (b) => b.folded("body") },
    { say: "Turn it over. Glue two straws across it, 4 cm each way from the middle.", under: true, show: ["straw0", "straw1"], done: (b) => b.fixed("straw", "body", "glue") > 1 },
    { say: "Slide a skewer through each straw. No glue here: they have to turn.", under: true, show: ["axle0", "axle1"], done: (b) => b.in("skewer", "straw") > 1 },
    { say: "Cut four rounds with a radius of 1.9 cm and punch each in the middle. Push one onto each end of the skewers.", under: true, show: ["wheel0", "wheel1", "wheel2", "wheel3"], done: (b) => b.on("wheels", "skewer") > 3 },
    last("Push it, and see how far it rolls.", "cart"),
  ],
};
const TOWER = {
  id: "tower", grade: "1", tag: "stand", title: "Tall tower", does: "Two square tubes, one on the other, on a wide foot.",
  svg: svg(box(8, 34, 32, 4) + box(17, 18, 14, 16, L) + box(14, 15, 20, 3.4) + box(19.5, 5, 9, 10, L) + box(17, 2, 14, 3)),
  pieces: { foot: { name: "Foot", plan: { w: 12, d: 12 } }, low: { name: "Lower tube", plan: { w: 4, h: 11, tube: true } }, floor: { name: "Floor", plan: { w: 6, d: 6 } }, high: { name: "Upper tube", plan: { w: 3, h: 9, tube: true } }, top: { name: "Top", plan: { w: 5, d: 5 } } },
  needs: "glue",
  model() {
    const P = this.pieces;
    return made([flat("foot", P.foot.plan, [0, 0, 0]), tube("low", P.low.plan, [0, 0.3, 0]), flat("floor", P.floor.plan, [0, 11.3, 0]), tube("high", P.high.plan, [0, 11.6, 0]), flat("top", P.top.plan, [0, 20.6, 0])], ["low > foot", "floor > low", "high > floor", "top > high"]);
  },
  map: [{ of: "foot", name: "Foot", where: "12 by 12 cm. The wider it is, the harder to tip." }, { of: "low", name: "Lower tube", where: "4 cm wide and 11 cm tall, on end in the middle." }, { of: "floor", name: "Floor", where: "6 by 6 cm, on the lower tube." }, { of: "high", name: "Upper tube", where: "3 cm wide and 9 cm tall." }, { of: "top", name: "Top", where: "5 by 5 cm. The weights go here." }],
  steps: [
    { say: "Cut the foot: a square of 12 cm.", show: ["foot"], done: (b) => b.n("foot") > 0 },
    { say: "Cut the lower tube, fold it round, stand it in the middle and glue it.", show: ["low"], done: (b) => b.folded("low") && b.fixed("low", "foot", "glue") > 0 },
    { say: "Glue the 6 cm square on top of it.", show: ["floor"], done: (b) => b.fixed("floor", "low", "glue") > 0 },
    { say: "Make the upper tube and glue it to the middle of that floor.", show: ["high"], done: (b) => b.folded("high") && b.fixed("high", "floor", "glue") > 0 },
    { say: "Glue the 5 cm square on the very top.", show: ["top"], done: (b) => b.fixed("top", "high", "glue") > 0 },
    last("Will it still stand with 500 g up there?", "stand"),
  ],
};

/* ════ Grades 4–6: folding for strength, and first circuits ════ */
const BEAM = {
  id: "beam", grade: "4", tag: "stand", title: "Long bridge", does: "A road of the same card as the small bridge, but with folded sides. It crosses a wider gap and holds 1 kg.",
  svg: svg(`<path d="M0 34h48v6H0z" fill="#9fd8f0"/>` + box(2, 17, 8, 19, L) + box(38, 17, 8, 19, L) + box(1, 8, 46, 9) + bar(4, 12.5, 44, 12.5, E, 1.4)),
  pieces: { road: { name: "Road", plan: { w: 17, d: 5, h: 1.8, net: true } }, piers: { name: "Piers", plan: { w: 3.5, d: 6, h: 5, net: true }, count: 2 } },
  needs: "glue",
  model() {
    const P = this.pieces;
    return made([lid("pier0", P.piers.plan, [-6.6, 0, 0]), lid("pier1", P.piers.plan, [6.6, 0, 0]), lid("road", P.road.plan, [0, 5.15, 0])], ["road > pier0", "road > pier1"]);
  },
  map: [{ of: "road", name: "Road", where: "17 by 5 cm, with sides 1.8 cm deep folded down. The sides carry the load." }, { of: "pier0", name: "2 piers", where: "Boxes 5 cm tall, open side down, with a gap of about 9 cm between them." }],
  steps: [
    { say: "Cut two piers, fold them, and stand them with the open side down.", show: ["pier0", "pier1"], done: (b) => b.n("piers") > 1 && b.folded("piers") },
    { say: "Cut the road and fold its sides. Tip it over, so that the sides point down, and glue it across the piers.", show: ["road"], done: (b) => b.folded("road") && b.fixed("piers", "road", "glue") > 1 },
    last("Then try it with the sides opened out flat, and see what they were doing.", "stand"),
  ],
};
const LAMP = {
  id: "lamp", grade: "4", tag: "lamp", title: "Table lamp", does: "A bulb on a tall stem, with a switch on the foot.",
  svg: svg(glow(24, 8) + box(21, 13, 6, 3, K, K) + box(22, 16, 4, 17, L) + box(8, 33, 32, 4) + box(31, 29, 6, 4, K, K)),
  pieces: { foot: { name: "Foot", plan: { w: 13, d: 9 } }, stem: { name: "Stem", plan: { w: 2.5, h: 10, tube: true } }, cap: { name: "Cap", plan: { w: 4, d: 4 } } },
  needs: "a bulb, a battery, a switch and 3 wires",
  model() {
    const P = this.pieces;
    return made([flat("foot", P.foot.plan, [0, 0, 0]), tube("stem", P.stem.plan, [-3.5, 0.3, 0]), flat("cap", P.cap.plan, [-3.5, 10.3, 0]), part("bulb", "bulb", [-3.5, 10.81, 0]), part("battery", "battery", [3, 1.09, -2]), part("switch", "switch", [3, 0.59, 2.4]), ...three("bulb", "b", "a")],
      ["stem > foot", "cap > stem", "bulb > cap", "battery > foot", "switch > foot"]);
  },
  map: [{ of: "foot", name: "Foot", where: "A flat piece, 13 by 9 cm." }, { of: "stem", name: "Stem", where: "A square tube 10 cm tall, glued on its end." }, { of: "cap", name: "Cap", where: "4 by 4 cm, on top of the stem." }, { of: "bulb", name: "Bulb", where: "Glued to the cap." }, { of: "battery", name: "Battery", where: "On the foot, where its weight keeps the lamp from tipping." }, { of: "switch", name: "Switch", where: "Beside the battery." }],
  steps: [
    { say: "Cut the foot, 13 by 9 cm. Fold the stem round into a tube and glue it near one end.", show: ["foot", "stem"], done: (b) => b.folded("stem") && b.fixed("stem", "foot", "glue") > 0 },
    { say: "Glue the cap on the stem, and the bulb on the cap.", show: ["cap", "bulb"], done: (b) => b.fixed("cap", "stem", "glue") > 0 && b.fixed("bulb", "cap", "glue") > 0 },
    { say: "Glue the battery and the switch to the foot.", show: ["battery", "switch"], done: (b) => b.fixed("battery", "foot", "glue") > 0 && b.fixed("switch", "foot", "glue") > 0 },
    { say: "Strip both ends of three wires. Join the battery's + to the switch, the switch to the bulb, and the bulb's other side back to the battery's −.", show: ["w1", "w2", "w3"], done: (b) => b.wired(3) },
    last("Turn the key and it lights.", "lamp"),
  ],
};
const SIGNAL = {
  id: "signal", grade: "4", tag: "lamp", title: "Signal lights", does: "Two bulbs on a post, each with a switch of its own.",
  svg: svg(box(17, 2, 14, 26, "#3a3d42", K) + glow(24, 9, "#ff6b6b") + glow(24, 20, "#69db7c") + box(21, 28, 6, 6, L) + box(8, 34, 32, 4)),
  pieces: { foot: { name: "Foot", plan: { w: 14, d: 10 } }, post: { name: "Post", plan: { w: 3, h: 13, tube: true } } },
  needs: "2 bulbs, a battery, 2 switches and 6 wires",
  model() {
    const P = this.pieces, face = about([1, 0, 0], -HALF);
    return made([flat("foot", P.foot.plan, [0, 0, 0]), tube("post", P.post.plan, [0, 0.3, 1]), part("high", "bulb", [0, 11, -0.86], face), part("low", "bulb", [0, 7.5, -0.86], face), part("battery", "battery", [4, 1.09, 3]), part("switchA", "switch", [-5, 0.59, -3]), part("switchB", "switch", [5, 0.59, -3]),
      wire("w1", RED, ["battery", "p"], ["switchA", "b"]), wire("w2", YELLOW, ["switchA", "a"], ["high", "a"]), wire("w3", BLACK, ["high", "b"], ["battery", "n"]), wire("w4", RED, ["battery", "p"], ["switchB", "b"]), wire("w5", BLUE, ["switchB", "a"], ["low", "a"]), wire("w6", BLACK, ["low", "b"], ["battery", "n"])],
    ["post > foot", "high > post", "low > post", "battery > foot", "switchA > foot", "switchB > foot"]);
  },
  map: [{ of: "foot", name: "Foot", where: "A flat piece, 14 by 10 cm." }, { of: "post", name: "Post", where: "A square tube 13 cm tall, on its end." }, { of: "high", name: "2 bulbs", where: "Glued to the front of the post, one above the other." }, { of: "battery", name: "Battery", where: "One battery feeds both." }, { of: "switchB", name: "2 switches", where: "One at each side. Each belongs to one bulb." }],
  steps: [
    { say: "Cut the foot. Fold the post round into a tube, stand it on the foot and glue it.", show: ["foot", "post"], done: (b) => b.folded("post") && b.fixed("post", "foot", "glue") > 0 },
    { say: "Glue the two bulbs to the front of the post, one above the other.", show: ["high", "low"], done: (b) => b.fixed("bulb", "post", "glue") > 1 },
    { say: "Glue on the battery and the two switches.", show: ["battery", "switchA", "switchB"], done: (b) => b.fixed("battery", "foot", "glue") > 0 && b.fixed("switch", "foot", "glue") > 1 },
    { say: "Three wires for the top bulb: battery + to the left switch, that switch to the bulb, and the bulb back to −.", show: ["w1", "w2", "w3"], done: (b) => b.wired(3) },
    { say: "Three more for the lower bulb, through the right switch. Now each has its own way round.", show: ["w4", "w5", "w6"], done: (b) => b.wired(6) },
    last("Work the two keys one at a time, then together.", "lamp"),
  ],
};
const FAN = {
  id: "fan", grade: "4", tag: "motor", title: "Desk fan", does: "A motor with a propeller, on a stand tall enough to clear the blades.",
  svg: svg(`<circle cx="24" cy="14" r="12" fill="#e7f0fa" stroke="${M}" stroke-width="1.6"/>` + `<path d="M24 14c-2-9 5-11 6-8s-3 6-6 8c9-2 11 5 8 6s-6-3-8-6c2 9-5 11-6 8s3-6 6-8c-9 2-11-5-8-6s6 3 8 6z" fill="#f76707"/>` + box(22, 26, 4, 8, L) + box(10, 34, 28, 4)),
  pieces: { foot: { name: "Foot", plan: { w: 13, d: 10 } }, stem: { name: "Stem", plan: { w: 3, h: 9, tube: true } }, cap: { name: "Cap", plan: { w: 5, d: 5 } } },
  needs: "a motor, an orange propeller, a battery, a switch and 3 wires",
  model() {
    const P = this.pieces;
    return facing(made([flat("foot", P.foot.plan, [0, 0, 0]), tube("stem", P.stem.plan, [-3, 0.3, 0]), flat("cap", P.cap.plan, [-3, 9.3, 0]), part("motor", "motor", [-3, 10.621, 0.6]), part("blades", "prop", [-3, 10.621, 2.95]), part("battery", "battery", [3.2, 1.09, -2]), part("switch", "switch", [3.2, 0.59, 2.5]), ...three("motor", "r", "k")],
      ["stem > foot", "cap > stem", "motor # cap", "battery > foot", "switch > foot"]));
  },
  map: [{ of: "foot", name: "Foot", where: "A flat piece, 13 by 10 cm." }, { of: "stem", name: "Stem", where: "A square tube 9 cm tall." }, { of: "cap", name: "Cap", where: "5 by 5 cm, on top of the stem." }, { of: "motor", name: "Motor", where: "Screwed to the cap, its shaft out over the edge." }, { of: "blades", name: "Propeller", where: "On the motor's shaft, clear of the cap." }, { of: "battery", name: "Battery", where: "On the foot." }, { of: "switch", name: "Switch", where: "Beside the battery." }],
  steps: [
    { say: "Cut the foot. Fold the stem round into a tube and glue it on its end. Glue the cap on top.", show: ["foot", "stem", "cap"], done: (b) => b.fixed("stem", "foot", "glue") > 0 && b.fixed("cap", "stem", "glue") > 0 },
    { say: "Put the motor on the cap, its shaft sticking out over the edge, and screw it down.", show: ["motor"], done: (b) => b.fixed("motor", "cap") > 0 },
    { say: "Push the propeller onto the shaft.", show: ["blades"], done: (b) => b.on("prop", "motor") > 0 },
    { say: "Glue the battery and the switch to the foot.", show: ["battery", "switch"], done: (b) => b.fixed("battery", "foot") > 0 && b.fixed("switch", "foot") > 0 },
    { say: WIRES, show: ["w1", "w2", "w3"], done: (b) => b.wired(3) },
    last("Turn the key and feel the breeze.", "motor"),
  ],
};
const ROUNDABOUT = {
  id: "roundabout", grade: "4", tag: "motor", title: "Merry-go-round", does: "A motor standing on end, with a big disc on its shaft and four seats.",
  svg: svg(box(13, 26, 22, 10) + box(21, 18, 6, 8, K, K) + `<ellipse cx="24" cy="17" rx="21" ry="5" fill="${L}" stroke="${E}" stroke-width="2"/>` + box(5, 9, 6, 6, RED, K) + box(20, 13, 7, 6, YELLOW, K) + box(37, 9, 6, 6, BLUE, K)),
  pieces: { stand: { name: "Stand", plan: { w: 9, d: 9, h: 3, net: true } }, disc: { name: "Disc", plan: { r: 6.5, two: true, one: true } }, seats: { name: "Seats", plan: { w: 2, d: 2, h: 1.2, net: true }, count: 4 } },
  needs: "a motor, a battery, a switch and 3 wires",
  model() {
    const P = this.pieces, top = 3.15, y = top + 4.35, seat = (n, x, z) => tray(`seat${n}`, P.seats.plan, [x, y + 0.15, z]);
    return made([lid("stand", P.stand.plan, [0, 0, 0]), part("motor", "motor", [0, top + 2.296, 0], UP), level("disc", P.disc.plan, [0, y, 0]), seat(0, 4.6, 0), seat(1, 0, 4.6), seat(2, -4.6, 0), seat(3, 0, -4.6), part("battery", "battery", [0.2, top + 0.79, 2.6]), part("switch", "switch", [0, top + 0.29, -3]), ...three("motor", "r", "k")],
      ["motor > stand", "battery > stand", "switch > stand", ...[0, 1, 2, 3].map((n) => `seat${n} > disc`)]);
  },
  map: [{ of: "stand", name: "Stand", where: "A box, 9 by 9 cm and 3 cm tall, open side down." }, { of: "motor", name: "Motor", where: "Glued on its end in the middle, its shaft pointing up." }, { of: "disc", name: "Disc", where: "A round of 6.5 cm with a hole in the middle, pushed on to the shaft. No glue." }, { of: "seat0", name: "4 seats", where: "Small boxes glued near the rim, opposite one another." }, { of: "battery", name: "Battery", where: "On the stand, beside the motor." }, { of: "switch", name: "Switch", where: "On the other side." }],
  steps: [
    { say: "Cut the stand, fold its sides, and set it down with the open side under.", show: ["stand"], done: (b) => b.folded("stand") },
    { say: "Tip the motor up so that its shaft points to the ceiling. Glue it to the middle of the stand.", show: ["motor"], done: (b) => b.fixed("motor", "stand", "glue") > 0 },
    { say: "Glue the battery on one side of it and the switch on the other.", show: ["battery", "switch"], done: (b) => b.fixed("battery", "stand") > 0 && b.fixed("switch", "stand") > 0 },
    { say: WIRES, show: ["w1", "w2", "w3"], done: (b) => b.wired(3) },
    { say: "Cut a round with a radius of 6.5 cm, punch it in the middle, and push it onto the shaft.", show: ["disc"], done: (b) => b.on("disc", "motor") > 0 },
    { say: "Cut and fold four seats. Glue them near the rim, opposite one another, so that it stays balanced.", show: ["seat0", "seat1", "seat2", "seat3"], done: (b) => b.fixed("seats", "disc", "glue") > 3 },
    last("Turn the key and watch the seats go round.", "motor"),
  ],
};
/* a winch on a tower that stands still: the well and the goods lift */
const winch = (P, o) => {
  const top = 0.3 + P.tower.plan.h, t = top + 0.3; // the arm's floor lies on the tower, its sides hang down round it
  return made([
    flat("foot", P.foot.plan, [o.foot || 0, 0, 0]), tube("tower", P.tower.plan, [0, 0.3, 0]), lid("arm", P.arm.plan, [o.arm, t - 0.15 - P.arm.plan.h, 0]),
    part("motor", "motor", [o.motor, t + 1.021, 0]), part("spool", "spool", [o.motor, t + 1.021, 2.2]), part("pulley", "pulley", [o.pulley, t + 0.151, 2]), part("hook", o.hook, [o.pulley + 2.15, t - 5, 2]),
    part("battery", "battery", [o.battery, t + 0.782, -0.3]), part("rocker", "rocker", [o.rocker, t + 0.302, -0.5]), ...(o.more?.(t) || []), string(6), ...four(),
  ], ["tower > foot", "arm > tower", "motor # arm", "pulley # arm", "battery > arm", "rocker > arm", ...(o.ties || [])]);
};
const WELL = {
  id: "well", grade: "4", tag: "hoist", title: "Well winch", does: "A motor winds string on a spool, over a pulley, and draws a load up like water from a well.",
  svg: svg(box(3, 35, 32, 3.4) + box(10, 12, 6, 23, L) + box(5, 7, 36, 5) + box(9, 2, 8, 5, M, K) + hook(40, 12) + `<path d="M34 30h12l-2 8h-8z" fill="${BLUE}" stroke="${K}" stroke-width="1.4"/>`),
  pieces: { foot: { name: "Foot", plan: { w: 15, d: 11 } }, tower: { name: "Tower", plan: { w: 4, h: 11, tube: true } }, arm: { name: "Arm", plan: { w: 17, d: 5, h: 1.2, net: true } } },
  needs: "a motor, a spool, a pulley, a hook, string, a battery, an up-and-down switch and 4 wires",
  model() { return winch(this.pieces, { arm: 2.5, motor: 0.3, pulley: 9.5, battery: -3.5, rocker: 5.6, hook: "hook" }); },
  map: [{ of: "foot", name: "Foot", where: "A flat piece, 15 by 11 cm." }, { of: "tower", name: "Tower", where: "A square tube 11 cm tall, glued in the middle." }, { of: "arm", name: "Arm", where: "17 by 5 cm, sides folded down, 2.5 cm ahead of the tower." }, { of: "motor", name: "Motor", where: "Screwed to the arm, over the tower." }, { of: "spool", name: "Spool", where: "On the motor's shaft." }, { of: "battery", name: "Battery", where: "Behind the motor. Its weight helps to balance the load." }, { of: "rocker", name: "Up-and-down switch", where: "Between the motor and the pulley." }, { of: "pulley", name: "Pulley", where: "At the far end, its wheel sticking out." }, { of: "hook", name: "Hook", where: "The string goes from the spool, over the pulley and down to it." }],
  steps: [
    { say: "Cut the foot. Fold the tower round into a tube, stand it in the middle and glue it.", show: ["foot", "tower"], done: (b) => b.folded("tower") && b.fixed("tower", "foot", "glue") > 0 },
    { say: "Cut the arm and fold its sides. Tip it over so that the open side is down, and glue it on the tower 2.5 cm ahead of the middle.", show: ["arm"], done: (b) => b.folded("arm") && b.fixed("arm", "tower", "glue") > 0 },
    { say: "Screw the motor to the arm and push the spool onto its shaft.", show: ["motor", "spool"], done: (b) => b.on("spool", "motor") > 0 && b.fixed("motor", "arm") > 0 },
    { say: "Fix the pulley at the far end, with its wheel sticking out over the edge.", show: ["pulley"], done: (b) => b.fixed("pulley", "arm") > 0 },
    { say: "Take the string. Tap the spool, then the pulley, then the hook.", show: ["string", "hook"], done: (b) => b.strung() },
    { say: "Glue the battery behind the motor, and the up-and-down switch in front of it.", show: ["battery", "rocker"], done: (b) => b.fixed("battery", "arm") > 0 && b.fixed("rocker", "arm") > 0 },
    { say: "Strip four wires. Join the battery's + and − to one side of the switch, and the other side to the motor's two tags.", show: ["w1", "w2", "w3", "w4"], done: (b) => b.wired(4) },
    last("Lower the hook to the crate and lift it.", "hoist"),
  ],
};

/* ════ Grades 7–9: gears ════ */
const CLIMBER = {
  id: "climber", grade: "7", tag: "truck", title: "Hill tractor", does: "Gears of 8 and 40 teeth: five turns of the motor for one of the wheels. Slow, and strong enough for 400 g uphill.",
  svg: svg(`<path d="M0 39L48 27v13H0z" fill="#b2ce9a"/><g transform="rotate(-14 24 24)">` + box(9, 10, 18, 12) + box(28, 13, 11, 9, L) + box(7, 22, 34, 4) + wheel(14, 28, 7) + wheel(35, 28, 7) + "</g>"),
  pieces: { chassis: { name: "Chassis", plan: { w: 17, d: 6.4 } }, bed: { name: "Load bed", plan: { w: 10, d: 5.4, h: 2.2, net: true } }, wheels: { name: "Wheels", plan: { r: 2.8, two: true }, count: 4 } },
  needs: "2 straws, 2 skewers, 4 rubber bands for tyres, a motor, gears with 8 and 40 teeth, a battery, a switch and 3 wires",
  model() {
    const P = this.pieces, a = 2.81, y = a + 0.45, gap = Math.sqrt(2.4 ** 2 - 0.72 ** 2), on = (n, x, z) => round(`wheel${n}`, P.wheels.plan, [x, a, z], { tyre: true });
    return made([
      card("chassis", P.chassis.plan, [0, y, 0]), card("bed", P.bed.plan, [-1.5, y + 0.3, 0]), ...[-5.5, 5.5].flatMap((x, i) => [part(`straw${i}`, "straw", [x, a, 0]), part(`axle${i}`, "skewer", [x, a, 0]), on(i * 2, x, -4.25), on(i * 2 + 1, x, 4.25)]),
      part("motor", "motor", [-5.5 + gap, y - 1.17, 1], FLIP), part("small", "gear8", [-5.5 + gap, y - 1.17, 3.5]), part("big", "gear40", [-5.5, a, 3.5]), part("battery", "battery", [1.6, y - 0.931, -0.5], FLIP), part("switch", "switch", [1.6, y - 0.431, 2], FLIP), ...three("motor", "r", "k"),
    ], ["straw0 > chassis", "straw1 > chassis", "motor # chassis", "battery > chassis", "switch > chassis", "bed > chassis"]);
  },
  map: [{ of: "chassis", name: "Chassis", where: "A flat piece, 17 by 6.4 cm." }, { of: "straw1", name: "2 straws", where: "Glued underneath, 5.5 cm each way from the middle." }, { of: "axle1", name: "2 skewers", where: "Through the straws, free to turn." }, { of: "wheel2", name: "4 wheels", where: "Rounds of 2.8 cm with rubber bands. They have to be bigger than the big gear." }, { of: "motor", name: "Motor", where: "Screwed on underneath, ahead of the back axle." }, { of: "small", name: "Gear, 8 teeth", where: "On the motor's shaft." }, { of: "big", name: "Gear, 40 teeth", where: "On the back axle, clear of the chassis, meeting the small one." }, { of: "battery", name: "Battery", where: "Underneath, in the middle." }, { of: "switch", name: "Switch", where: "Beside the battery." }, { of: "bed", name: "Load bed", where: "On top, a little toward the motor's end." }],
  steps: [
    { say: "Cut the chassis, 17 by 6.4 cm. Glue a straw across it 5.5 cm each way from the middle.", under: true, show: ["chassis", "straw0", "straw1"], done: (b) => b.fixed("straw", "chassis", "glue") > 1 },
    { say: "Slide a skewer through each straw. Cut four rounds of 2.8 cm, punch them, give each a rubber band and push them on.", under: true, show: ["axle0", "axle1", "wheel0", "wheel1", "wheel2", "wheel3"], done: (b) => b.on("wheels", "skewer") > 3 && b.tyres() > 3 },
    { say: "Push the 40-tooth gear onto the back axle, between the wheel and the edge of the chassis. It must not touch the card, or it cannot turn.", under: true, show: ["big"], done: (b) => b.on("gear40", "skewer") > 0 },
    { say: "Push the 8-tooth gear onto the motor's shaft. Put the motor where the two gears meet, and screw it down.", under: true, show: ["motor", "small"], done: (b) => b.on("gear8", "motor") > 0 && b.fixed("motor", "chassis") > 0 && b.meet() },
    { say: "Glue the battery and the switch to the middle of the chassis.", under: true, show: ["battery", "switch"], done: (b) => b.fixed("battery", "chassis") > 0 && b.fixed("switch", "chassis") > 0 },
    { say: WIRES, under: true, show: ["w1", "w2", "w3"], done: (b) => b.wired(3) },
    { say: "Turn it over onto its wheels. Cut and fold the load bed and glue it on top, a little toward the motor's end.", show: ["bed"], done: (b) => b.folded("bed") && b.fixed("bed", "chassis") > 0 },
    last("Drive it over every hurdle. Then put four blocks in the bed and do it again for gold.", "truck"),
  ],
};
const TURNTABLE = {
  id: "turntable", grade: "7", tag: "motor", title: "Display turntable", does: "A small gear drives a big one, so the plate turns five times more slowly than the motor.",
  svg: svg(`<ellipse cx="28" cy="9" rx="18" ry="5" fill="${L}" stroke="${E}" stroke-width="2"/>` + bar(28, 14, 28, 33, E, 3) + cog(28, 23, 8, 14, "#4dabf7") + cog(14, 23, 3.6, 8, "#f76707") + box(4, 33, 40, 4)),
  pieces: { foot: { name: "Foot", plan: { w: 15, d: 12 } }, block: { name: "Motor block", plan: { w: 3, d: 3, h: 2.3, net: true } }, plate: { name: "Plate", plan: { r: 6, two: true, one: true } } },
  needs: "a motor, gears with 8 and 40 teeth, a straw, a skewer, a battery, a switch and 3 wires",
  model() {
    const P = this.pieces, y = 7.2;
    return made([
      flat("foot", P.foot.plan, [0, 0, 0]), part("straw", "straw", [1.5, 3.201, 1], UP), part("axle", "skewer", [1.5, 4.9, 1], UP), part("big", "gear40", [1.5, y, 1], UP), level("plate", P.plate.plan, [1.5, 9, 1]),
      lid("block", P.block.plan, [-1, 0.3, 1]), part("motor", "motor", [-1, 2.75 + 2.296, 1], UP), part("small", "gear8", [-1, y, 1], UP), part("battery", "battery", [-4.4, 1.09, -3.5]), part("switch", "switch", [2, 0.59, -4]), ...three("motor", "r", "k"),
    ], ["straw > foot", "block > foot", "motor > block", "battery > foot", "switch > foot"]);
  },
  map: [{ of: "foot", name: "Foot", where: "A flat piece, 15 by 12 cm." }, { of: "straw", name: "Straw", where: "Glued standing up. It is the bearing." }, { of: "axle", name: "Skewer", where: "In the straw, free to turn." }, { of: "big", name: "Gear, 40 teeth", where: "On the skewer, just above the straw." }, { of: "block", name: "Motor block", where: "A box 2.3 cm tall that lifts the motor, 2.5 cm from the straw." }, { of: "motor", name: "Motor", where: "Glued on its end, its shaft pointing up." }, { of: "small", name: "Gear, 8 teeth", where: "On the motor's shaft, level with the big one." }, { of: "plate", name: "Plate", where: "A round of 6 cm, on top of the skewer." }, { of: "battery", name: "Battery", where: "On the foot." }, { of: "switch", name: "Switch", where: "On the foot." }],
  steps: [
    { say: "Cut the foot. Tip a straw up on its end and put a ring of glue round the bottom of it.", show: ["foot", "straw"], done: (b) => b.fixed("straw", "foot", "glue") > 0 },
    { say: "Drop a skewer into the straw and push the 40-tooth gear onto it, just clear of the straw.", show: ["axle", "big"], done: (b) => b.in("skewer", "straw") > 0 && b.on("gear40", "skewer") > 0 },
    { say: "Cut and fold the motor block and glue it down 2.5 cm from the straw. Glue the motor on it, shaft up.", show: ["block", "motor"], done: (b) => b.folded("block") && b.fixed("block", "foot", "glue") > 0 && b.fixed("motor", "block") > 0 },
    { say: "Push the 8-tooth gear onto the motor's shaft, level with the big one, so that the teeth meet.", show: ["small"], done: (b) => b.on("gear8", "motor") > 0 && b.meet() },
    { say: "Glue on the battery and the switch.", show: ["battery", "switch"], done: (b) => b.fixed("battery", "foot") > 0 && b.fixed("switch", "foot") > 0 },
    { say: WIRES, show: ["w1", "w2", "w3"], done: (b) => b.wired(3) },
    { say: "Cut a round with a radius of 6 cm, punch it in the middle, and push it onto the top of the skewer.", show: ["plate"], done: (b) => b.on("plate", "skewer") > 0 },
    last("Count: the small gear goes round five times for each turn of the plate.", "motor"),
  ],
};
const WHEEL = {
  id: "wheel", grade: "7", tag: "motor", title: "Big wheel", does: "A fairground wheel on an axle, geared down so that the riders are not thrown out.",
  svg: svg(`<circle cx="24" cy="17" r="14" fill="${L}" stroke="${E}" stroke-width="2.4"/>` + bar(24, 3, 24, 31, E, 1.6) + bar(10, 17, 38, 17, E, 1.6) + box(21, 1, 6, 5, RED, K) + box(21, 28, 6, 5, YELLOW, K) + box(7, 14, 6, 5, BLUE, K) + box(35, 14, 6, 5, "#55a868", K) + `<path d="M24 17L15 36M24 17l9 19" stroke="${K}" stroke-width="2.4"/>` + box(9, 35, 30, 3.4)),
  pieces: { foot: { name: "Foot", plan: { w: 15, d: 13 } }, tower: { name: "Tower", plan: { w: 4, h: 12, tube: true } }, deck: { name: "Deck", plan: { w: 8, d: 6 } }, wheel: { name: "Wheel", plan: { r: 6, two: true, one: true } }, cars: { name: "Cars", plan: { w: 2, d: 2, h: 1.2, net: true }, count: 4 } },
  needs: "a motor, gears with 8 and 40 teeth, a straw, a skewer, a battery, a switch and 3 wires",
  model() {
    const P = this.pieces, t = 12.6, y = t + 0.301, x = -1, dx = Math.sqrt(2.4 ** 2 - 0.72 ** 2), car = (n, a, b) => card(`car${n}`, P.cars.plan, [x + a, y + b, 4.2], ON_EDGE), turned = about([0, 1, 0], Math.PI);
    return facing(made([
      flat("foot", P.foot.plan, [0, 0, 0]), tube("tower", P.tower.plan, [0, 0.3, 0]), flat("deck", P.deck.plan, [0, 12.3, 0]), part("straw", "straw", [x, y, 0]), part("axle", "skewer", [x, y, 0]),
      round("wheel", P.wheel.plan, [x, y, 3.9]), car(0, 4.4, 0), car(1, 0, 4.4), car(2, -4.4, 0), car(3, 0, -4.4),
      part("big", "gear40", [x, y, -3.75]), part("motor", "motor", [x + dx, t + 1.021, -1.4], turned), part("small", "gear8", [x + dx, t + 1.021, -3.75]), part("battery", "battery", [5, 1.09, -3.5]), part("switch", "switch", [5.5, 0.59, 0]), ...three("motor", "r", "k"),
    ], ["tower > foot", "deck > tower", "straw > deck", "motor # deck", "battery > foot", "switch > foot", ...[0, 1, 2, 3].map((n) => `car${n} > wheel`)]));
  },
  map: [{ of: "foot", name: "Foot", where: "A flat piece, 15 by 13 cm." }, { of: "tower", name: "Tower", where: "A square tube 12 cm tall." }, { of: "deck", name: "Deck", where: "8 by 6 cm, on top of the tower." }, { of: "straw", name: "Straw", where: "Glued along the deck, front to back, 1 cm off the middle." }, { of: "axle", name: "Skewer", where: "Through the straw, free to turn." }, { of: "wheel", name: "Wheel", where: "A round of 6 cm on the front of the skewer." }, { of: "car0", name: "4 cars", where: "Small boxes glued near the rim, opposite one another." }, { of: "big", name: "Gear, 40 teeth", where: "On the back of the skewer." }, { of: "motor", name: "Motor", where: "On the deck beside the straw, its shaft to the back." }, { of: "small", name: "Gear, 8 teeth", where: "On the motor's shaft, meeting the big one." }, { of: "battery", name: "Battery", where: "On the foot." }, { of: "switch", name: "Switch", where: "On the foot." }],
  steps: [
    { say: "Cut the foot. Fold the tower round into a tube, glue it on its end, and glue the deck on top.", show: ["foot", "tower", "deck"], done: (b) => b.fixed("tower", "foot", "glue") > 0 && b.fixed("deck", "tower", "glue") > 0 },
    { say: "Glue the straw along the deck from front to back, 1 cm off the middle. Slide the skewer through it.", show: ["straw", "axle"], done: (b) => b.fixed("straw", "deck", "glue") > 0 && b.in("skewer", "straw") > 0 },
    { say: "Cut a round with a radius of 6 cm and punch it in the middle. Glue four folded cars near its rim.", show: ["wheel", "car0", "car1", "car2", "car3"], done: (b) => b.fixed("cars", "wheel", "glue") > 3 },
    { say: "Push the wheel onto the front of the skewer, and the 40-tooth gear onto the back.", show: ["wheel", "big"], done: (b) => b.on("wheel", "skewer") > 0 && b.on("gear40", "skewer") > 0 },
    { say: "Push the 8-tooth gear onto the motor. Put the motor on the deck where the gears meet, and screw it down.", show: ["motor", "small"], done: (b) => b.on("gear8", "motor") > 0 && b.fixed("motor", "deck") > 0 && b.meet() },
    { say: "Glue the battery and the switch to the foot.", show: ["battery", "switch"], done: (b) => b.fixed("battery", "foot") > 0 && b.fixed("switch", "foot") > 0 },
    { say: WIRES, show: ["w1", "w2", "w3"], done: (b) => b.wired(3) },
    last("Turn the key. If a car is missing, the wheel is out of balance: can you see why?", "motor"),
  ],
};
const LIFT = {
  id: "lift", grade: "7", tag: "hoist", title: "Goods lift", does: "Its hook has a pulley of its own, so two strings share the load. It lifts 400 g, which one string cannot.",
  svg: svg(box(3, 35, 34, 3.4) + box(10, 11, 7, 24, L) + box(3, 6, 39, 5) + box(4, 2, 7, 4, M, K) + bar(37, 11, 37, 20, K, 1.4) + bar(42, 11, 42, 20, K, 1.4) + `<circle cx="39.5" cy="21" r="3" fill="${M}" stroke="${K}" stroke-width="1.6"/>` + box(34, 27, 11, 8, RED, K)),
  pieces: { foot: { name: "Foot", plan: { w: 17, d: 13 } }, tower: { name: "Tower", plan: { w: 4, h: 13, tube: true } }, arm: { name: "Arm", plan: { w: 18, d: 5, h: 1.4, net: true } } },
  needs: "a motor, a spool, a pulley, a hook with a pulley, string, a battery, an up-and-down switch, 4 wires and 2 weights",
  model() { return winch(this.pieces, { arm: 2, motor: -1, pulley: 9.4, battery: 3.9, rocker: -3.6, hook: "hook2", more: (t) => [part("coin0", "coin", [-5.9, t + 0.151, 0.9]), part("coin1", "coin", [-5.9, t + 0.151, -0.9])], ties: ["coin0 > arm", "coin1 > arm"] }); },
  map: [{ of: "foot", name: "Foot", where: "A flat piece, 17 by 13 cm." }, { of: "tower", name: "Tower", where: "A square tube, 4 cm wide and 13 cm tall." }, { of: "arm", name: "Arm", where: "18 by 5 cm, sides folded down, 2 cm ahead of the tower." }, { of: "motor", name: "Motor", where: "Screwed to the arm, over the tower." }, { of: "spool", name: "Spool", where: "On the motor's shaft." }, { of: "battery", name: "Battery", where: "Ahead of the motor." }, { of: "rocker", name: "Up-and-down switch", where: "Behind the motor." }, { of: "coin0", name: "2 weights", where: "Glued at the back end of the arm, against the pull of the load." }, { of: "pulley", name: "Pulley", where: "At the far end, its wheel sticking out." }, { of: "hook", name: "Hook with a pulley", where: "The string goes round its pulley, so each side carries half." }],
  steps: [
    { say: "Cut the foot. Fold the tower round into a tube, stand it in the middle and glue it.", show: ["foot", "tower"], done: (b) => b.folded("tower") && b.fixed("tower", "foot", "glue") > 0 },
    { say: "Cut the arm, fold its sides, tip it over and glue it on the tower 2 cm ahead of the middle.", show: ["arm"], done: (b) => b.folded("arm") && b.fixed("arm", "tower", "glue") > 0 },
    { say: "Screw the motor to the arm, push the spool onto its shaft, and fix the pulley at the far end.", show: ["motor", "spool", "pulley"], done: (b) => b.on("spool", "motor") > 0 && b.fixed("motor", "arm") > 0 && b.fixed("pulley", "arm") > 0 },
    { say: "Take the string. Tap the spool, then the pulley, then the hook that has a pulley.", show: ["string", "hook"], done: (b) => b.strung() && b.n("hook2") > 0 },
    { say: "Glue on the battery and the up-and-down switch, and the two weights at the back.", show: ["battery", "rocker", "coin0", "coin1"], done: (b) => b.fixed("battery", "arm") > 0 && b.fixed("rocker", "arm") > 0 && b.fixed("coin", "arm") > 1 },
    { say: "Strip four wires. Join the battery's + and − to one side of the switch, and the other side to the motor's two tags.", show: ["w1", "w2", "w3", "w4"], done: (b) => b.wired(4) },
    last("Do the three lifts, then 400 g for gold.", "hoist"),
  ],
};

/* ════ Grades 10–12: gearboxes, big cranes, and machines that carry ════ */
const CLOCK = {
  id: "clock", grade: "10", tag: "motor", title: "Two-stage gearbox", does: "Two pairs of 8 and 40 teeth, one after the other. The hand turns once for every 25 turns of the motor.",
  svg: svg(cog(36, 17, 8.6, 15, "#4dabf7") + cog(20, 25, 8.6, 15, "#55a868") + cog(20, 25, 3.4, 8, "#f76707") + cog(6.5, 25, 3.4, 8, "#f76707") + `<path d="M36 17L44 4" stroke="${RED}" stroke-width="3" stroke-linecap="round"/>` + box(2, 35, 44, 3.4)),
  pieces: { foot: { name: "Foot", plan: { w: 17, d: 12 } }, block: { name: "Motor block", plan: { w: 2.8, d: 3, h: 2.3, net: true } }, hand: { name: "Hand", plan: { w: 9, d: 1.4 } } },
  needs: "a motor, 2 gears with 8 teeth, 2 with 40, 2 straws, 2 skewers, a battery, a switch and 3 wires",
  model() {
    const P = this.pieces, y = 6.9, high = 8, z = 1.5, A = -0.5, Z = 2;
    return made([
      flat("foot", P.foot.plan, [0, 0, 0]), ...[[0, A], [1, Z]].flatMap(([n, x]) => [part(`straw${n}`, "straw", [x, 3.201, z], UP), part(`axle${n}`, "skewer", [x, 4.9, z], UP)]),
      lid("block", P.block.plan, [A - 2.5, 0.3, z]), part("motor", "motor", [A - 2.5, 5.046, z], UP), part("small0", "gear8", [A - 2.5, y, z], UP), part("big0", "gear40", [A, y, z], UP), part("small1", "gear8", [A, high, z], UP), part("big1", "gear40", [Z, high, z], UP),
      card("hand", P.hand.plan, [Z + 3.5, 9, z], STILL, { hole: [-3.5, 0] }), part("battery", "battery", [-4.5, 1.09, -3.8]), part("switch", "switch", [2, 0.59, -4]), ...three("motor", "r", "k"),
    ], ["straw0 > foot", "straw1 > foot", "block > foot", "motor > block", "battery > foot", "switch > foot"]);
  },
  map: [{ of: "foot", name: "Foot", where: "A flat piece, 17 by 12 cm." }, { of: "straw0", name: "2 straws", where: "Glued standing up, 2.5 cm apart." }, { of: "axle1", name: "2 skewers", where: "One in each straw, free to turn." }, { of: "block", name: "Motor block", where: "A box 2.3 cm tall, 2.5 cm from the first straw." }, { of: "motor", name: "Motor", where: "Glued on it, shaft up." }, { of: "small0", name: "First gear, 8 teeth", where: "On the motor." }, { of: "big0", name: "Second gear, 40 teeth", where: "On the first skewer, level with the first." }, { of: "small1", name: "Third gear, 8 teeth", where: "On the same skewer, 1 cm higher. It turns with the second." }, { of: "big1", name: "Fourth gear, 40 teeth", where: "On the second skewer, level with the third." }, { of: "hand", name: "Hand", where: "A strip 9 by 1.4 cm with a hole near one end, on top of the second skewer." }, { of: "battery", name: "Battery", where: "On the foot." }, { of: "switch", name: "Switch", where: "On the foot." }],
  steps: [
    { say: "Cut the foot. Glue two straws on it standing up, 2.5 cm apart, and drop a skewer into each.", show: ["foot", "straw0", "straw1", "axle0", "axle1"], done: (b) => b.fixed("straw", "foot", "glue") > 1 && b.in("skewer", "straw") > 1 },
    { say: "Cut and fold the motor block. Glue it 2.5 cm from the first straw, in line with both. Glue the motor on the middle of it, shaft up.", show: ["block", "motor"], done: (b) => b.fixed("block", "foot", "glue") > 0 && b.fixed("motor", "block") > 0 },
    { say: "First stage: 8 teeth on the motor, 40 on the first skewer, at the same height. If the teeth do not meet, move the motor.", show: ["small0", "big0"], done: (b) => b.on("gear8", "motor") > 0 && b.on("gear40", "skewer") > 0 && b.meet() },
    { say: "Second stage: 8 teeth on the first skewer, 1 cm above the big gear, and 40 on the second skewer to meet it.", show: ["small1", "big1"], done: (b) => b.on("gear8", "skewer") > 0 && b.on("gear40", "skewer") > 1 && b.meet(2) },
    { say: "Glue on the battery and the switch.", show: ["battery", "switch"], done: (b) => b.fixed("battery", "foot") > 0 && b.fixed("switch", "foot") > 0 },
    { say: WIRES, show: ["w1", "w2", "w3"], done: (b) => b.wired(3) },
    { say: "Cut the hand, 9 by 1.4 cm. Punch a hole 1 cm from one end and push it onto the second skewer.", show: ["hand"], done: (b) => b.on("hand", "skewer") > 0 },
    last("5 × 5 = 25. Count the motor's turns for one turn of the hand.", "motor"),
  ],
};
const HARBOUR = {
  id: "harbour", grade: "10", tag: "crane", title: "Harbour crane", does: "A wide base, a counterweight and a hook with a pulley. It swings 400 g over to the platform without tipping.",
  svg: svg(`<path d="M0 35h48v5H0z" fill="#9fd8f0"/>` + box(5, 31, 24, 5) + box(13, 13, 8, 18, L) + bar(13, 31, 21, 22, E, 1.4) + bar(21, 31, 13, 22, E, 1.4) + box(2, 7, 44, 5) + box(3, 2, 8, 5, K, K) + hook(42, 12)),
  pieces: { base: { name: "Base", plan: { w: 17, d: 15 } }, discs: { name: "Turntable discs", plan: { r: 4, two: true }, count: 2 }, tower: { name: "Tower", plan: { w: 4, h: 14, tube: true } }, arm: { name: "Arm", plan: { w: 18, d: 5, h: 1.4, net: true } } },
  needs: "a bolt, a motor, a spool, a pulley, a hook with a pulley, string, a battery, an up-and-down switch, 4 wires and 2 weights",
  model() {
    const P = this.pieces, D = P.discs.plan, t = 14.9 + 0.3, m = made([
      flat("base", P.base.plan, [0, 0, 0]), level("disc0", D, [0, 0.45, 0]), level("disc1", D, [0, 0.75, 0]), tube("tower", P.tower.plan, [0, 0.9, 0]), lid("arm", P.arm.plan, [3, 13.65, 0]),
      part("motor", "motor", [0, t + 1.021, 0]), part("spool", "spool", [0, t + 1.021, 2.2]), part("pulley", "pulley", [10.4, t + 0.151, 2]), part("hook", "hook2", [12.55, 9, 2]), part("battery", "battery", [4.6, t + 0.782, -0.3]), part("rocker", "rocker", [-2.4, t + 0.302, -0.6]),
      part("coin0", "coin", [-5, t + 0.151, 0.9]), part("coin1", "coin", [-5, t + 0.151, -0.9]), string(6), ...four(),
    ], ["disc0 > base", "tower > disc1", "arm > tower", "motor # arm", "pulley # arm", "battery > arm", "rocker > arm", "coin0 > arm", "coin1 > arm"]);
    m.joints.push({ a: "disc1", b: "disc0", k: "bolt", at: [[0, -0.15, 0]] });
    return m;
  },
  map: [{ of: "base", name: "Base", where: "17 by 15 cm, as big as the sheet allows." }, { of: "disc0", name: "Lower disc", where: "Radius 4 cm with a hole in the middle, glued to the base." }, { of: "disc1", name: "Upper disc", where: "Held to the lower one by a bolt and no glue." }, { of: "tower", name: "Tower", where: "A square tube, 4 cm wide and 14 cm tall." }, { of: "arm", name: "Arm", where: "18 by 5 cm, open side down, 3 cm ahead of the tower." }, { of: "coin0", name: "2 weights", where: "At the back end, against the load." }, { of: "rocker", name: "Up-and-down switch", where: "Behind the motor." }, { of: "motor", name: "Motor", where: "Over the tower." }, { of: "spool", name: "Spool", where: "On the motor's shaft." }, { of: "battery", name: "Battery", where: "Ahead of the motor." }, { of: "pulley", name: "Pulley", where: "At the far end, its wheel sticking out." }, { of: "hook", name: "Hook with a pulley", where: "Two strings share the load." }],
  steps: [
    { say: "Cut the base, 17 by 15 cm. Cut two discs of 4 cm, punch them, and glue one to the middle of the base.", show: ["base", "disc0"], done: (b) => b.holed("discs") > 1 && b.fixed("discs", "base", "glue") > 0 },
    { say: "Lay the other disc on top and put a bolt through both with the spanner. No glue: it has to turn.", show: ["disc1"], done: (b) => b.fixed("discs", "discs", "bolt") > 0 },
    { say: "Fold the tower round into a tube and glue it on its end on the upper disc.", show: ["tower"], done: (b) => b.folded("tower") && b.fixed("tower", "discs", "glue") > 0 },
    { say: "Cut the arm, fold its sides, tip it over and glue it on the tower 3 cm ahead of the middle.", show: ["arm"], done: (b) => b.folded("arm") && b.fixed("arm", "tower", "glue") > 0 },
    { say: "Screw on the motor, push the spool onto its shaft, and fix the pulley at the far end.", show: ["motor", "spool", "pulley"], done: (b) => b.on("spool", "motor") > 0 && b.fixed("motor", "arm") > 0 && b.fixed("pulley", "arm") > 0 },
    { say: "Take the string. Tap the spool, then the pulley, then the hook that has a pulley.", show: ["string", "hook"], done: (b) => b.strung() && b.n("hook2") > 0 },
    { say: "Glue on the battery, the up-and-down switch, and the two weights at the back end.", show: ["battery", "rocker", "coin0", "coin1"], done: (b) => b.fixed("battery", "arm") > 0 && b.fixed("rocker", "arm") > 0 && b.fixed("coin", "arm") > 1 },
    { say: "Strip four wires. Join the battery's + and − to one side of the switch, and the other side to the motor's two tags.", show: ["w1", "w2", "w3", "w4"], done: (b) => b.wired(4) },
    last("Watch the tipping bar as you swing the heavy crate round.", "crane"),
  ],
};
const CORNER = 6;
const COURIER = {
  id: "courier", grade: "10", tag: "drone", title: "Delivery drone", does: "A frame of foam board, which weighs less than half as much as card, and a box slung below with a 50 g parcel in it.",
  svg: svg(`<path d="M9 13l30 8M39 13L9 21" stroke="${M}" stroke-width="4"/>` + box(18, 10, 12, 9, "#2f7d3b", "#17301a") + bar(1, 9, 17, 9, "#f76707", 3) + bar(31, 9, 47, 9, K, 3) + box(16, 24, 16, 12) + bar(24, 24, 24, 36, RED, 2.4)),
  pieces: { arms: { name: "Arms, of foam board", plan: { w: 18, d: 2.2 }, count: 2 }, parcel: { name: "Parcel box, of foam board", plan: { w: 5.5, d: 5.5, h: 2, net: true } } },
  needs: "foam board for all three pieces, 4 drone motors, 2 orange and 2 black propellers, a flight board, a battery, 6 wires and one 50 g weight",
  model() {
    const P = this.pieces, y0 = 2.3, q = Math.PI / 4, spot = { A: [1, 1, 0], B: [1, -1, 1], C: [-1, -1, 0], D: [-1, 1, 1] }, top = y0 + 0.451;
    return made([
      tray("parcel", P.parcel.plan, [0, 0, 0], { stuff: "foam" }), part("weight", "coin", [0, 0.451, 0]), card("arm0", P.arms.plan, [0, y0, 0], about([0, 1, 0], -q), { stuff: "foam" }), card("arm1", P.arms.plan, [0, y0 + 0.3, 0], about([0, 1, 0], q), { stuff: "foam" }),
      part("battery", "battery", [-0.15, top + 0.781, 0]), part("board", "pilot", [0, top + 1.562 + 0.151, 0]),
      ...Object.entries(spot).flatMap(([c, [x, z, up]]) => { const y = y0 + (up ? 0.3 : 0) + 1.151; return [part(`motor${c}`, "mini", [x * CORNER, y, z * CORNER], UP), part(`prop${c}`, up ? "prop2" : "prop", [x * CORNER, y + 1.4, z * CORNER], UP)]; }),
      wire("w1", RED, ["battery", "p"], ["board", "p"]), wire("w2", BLACK, ["battery", "n"], ["board", "n"]), ...["A", "B", "C", "D"].map((c, i) => wire(`w${i + 3}`, i % 2 ? BLUE : YELLOW, ["board", c.toLowerCase()], [`motor${c}`, "j"])),
    ], ["arm0 > parcel", "arm1 > arm0", "battery > arm1", "board > battery", "motorA > arm0", "motorB > arm1", "motorC > arm0", "motorD > arm1"]);
  },
  map: [{ of: "parcel", name: "Parcel box", where: "5.5 by 5.5 cm and 2 cm deep, open side up, its rim glued under the arms." }, { of: "weight", name: "Parcel, 50 g", where: "In the box, right in the middle." }, { of: "arm0", name: "2 arms", where: "Strips of foam board, 18 by 2.2 cm, crossed in the middle." }, { of: "battery", name: "Battery", where: "On top of the crossing, in the middle." }, { of: "board", name: "Flight board", where: "On the battery, its arrow between two arms." }, { of: "motorB", name: "4 drone motors", where: "One standing at each end of the arms." }, { of: "propA", name: "2 orange propellers", where: "Front left (A) and back right (C)." }, { of: "propD", name: "2 black propellers", where: "Front right (B) and back left (D)." }],
  steps: [
    { say: "Take a sheet of foam board from the card key. Cut two strips, 18 by 2.2 cm, cross them in the middle and glue them.", show: ["arm0", "arm1"], done: (b) => b.fixed("arms", "arms", "glue") > 0 },
    { say: "Cut the parcel box from foam board too, and fold it. Put the weight in the middle of it, lay the arms across its rim, and glue them.", show: ["parcel", "weight"], done: (b) => b.folded("parcel") && b.fixed("arms", "parcel", "glue") > 0 },
    { say: "Glue the battery on top of the crossing, and the flight board on the battery. Its arrow is the front.", show: ["battery", "board"], done: (b) => b.fixed("battery", "arms") > 0 && b.fixed("pilot", "battery") > 0 },
    { say: "Stand a drone motor at each of the four ends, and glue it.", show: ["motorA", "motorB", "motorC", "motorD"], done: (b) => b.fixed("mini", "arms", "glue") > 3 },
    { say: "Push the propellers on. Orange at the front left and back right, black at the front right and back left.", show: ["propA", "propB", "propC", "propD"], done: (b) => b.on("prop", "mini") > 1 && b.on("prop2", "mini") > 1 },
    { say: "Strip six wires. Battery + to the board's +, and − to −. Socket A to the front left motor, B to the front right, C to the back right and D to the back left.", show: ["w1", "w2", "w3", "w4", "w5", "w6"], done: (b) => b.wired(6) },
    last("Fly the parcel round the whole course for a gold badge.", "drone"),
  ],
};
const ROVER = {
  id: "rover", grade: "10", tag: "robot", title: "Big-wheel rover", does: "The robot's board again, but with the motors on top and wheels of 5 cm. It covers more ground with each turn, so write your program with care.",
  svg: svg(box(8, 16, 34, 5) + box(17, 8, 12, 8, "#2f7d3b", "#17301a") + bar(34, 16, 34, 5, K, 2) + `<circle cx="34" cy="4" r="2.6" fill="${RED}"/>` + wheel(15, 25, 12.5) + `<circle cx="39" cy="33" r="4" fill="${M}" stroke="${K}" stroke-width="1.6"/>`),
  pieces: { base: { name: "Base", plan: { w: 15, d: 8 } }, wheels: { name: "Wheels", plan: { r: 5.1, two: true, one: true }, count: 2 } },
  needs: "2 geared motors, a caster, a robot board, 2 rubber bands for tyres, a battery, a switch and 7 wires",
  model() {
    const P = this.pieces, y = 4.05, up = y + 0.15, hub = up + 0.901, back = about([0, 1, 0], Math.PI);
    return made([
      card("base", P.base.plan, [0, y, 0]), part("motorL", "geared", [-1.6, hub, 2.8]), part("motorR", "geared", [-5, hub, -2.8], back), round("wheelL", P.wheels.plan, [-3.3, hub, 4.45], { tyre: true }), round("wheelR", P.wheels.plan, [-3.3, hub, -4.45], { tyre: true }),
      part("caster", "caster", [5.5, y - 2.1, 0], FLIP), part("battery", "battery", [-2.6, up + 0.781, 0]), part("switch", "switch", [2.6, up + 0.281, 2.9]), part("board", "driver", [5.4, up + 0.151, -0.6]),
      wire("w1", RED, ["battery", "p"], ["switch", "b"]), wire("w2", RED, ["switch", "a"], ["board", "p"]), wire("w3", BLACK, ["battery", "n"], ["board", "n"]),
      wire("w4", YELLOW, ["board", "l1"], ["motorL", "r"]), wire("w5", BLUE, ["board", "l2"], ["motorL", "k"]), wire("w6", YELLOW, ["board", "r1"], ["motorR", "k"]), wire("w7", BLUE, ["board", "r2"], ["motorR", "r"]),
    ], ["motorL > base", "motorR > base", "caster > base", "battery > base", "switch > base", "board > base"]);
  },
  map: [{ of: "base", name: "Base", where: "A flat piece, 15 by 8 cm." }, { of: "motorL", name: "Left geared motor", where: "Glued on top, its shaft out to the left." }, { of: "motorR", name: "Right geared motor", where: "The same on the right, turned round, so its two wires are changed over." }, { of: "wheelR", name: "2 wheels", where: "Rounds of 5.1 cm with rubber bands, straight onto the motors' shafts." }, { of: "caster", name: "Caster", where: "Glued underneath at the front. The wheels are sized to keep the base level on it." }, { of: "battery", name: "Battery", where: "Between the two motors, over the wheels." }, { of: "switch", name: "Switch", where: "Between the battery's + and the board." }, { of: "board", name: "Robot board", where: "On top at the front, its arrow pointing forward." }],
  steps: [
    { say: "Cut the base, 15 by 8 cm. Glue the caster underneath at the front, in the middle.", under: true, show: ["base", "caster"], done: (b) => b.fixed("caster", "base", "glue") > 0 },
    { say: "Turn it over. Glue the two geared motors on top at the back, one shaft out to each side, both the same distance from the end.", show: ["motorL", "motorR"], done: (b) => b.fixed("geared", "base", "glue") > 1 },
    { say: "Cut two rounds with a radius of 5.1 cm, one from each sheet. Punch them, give each a rubber band, and push them onto the shafts.", show: ["wheelL", "wheelR"], done: (b) => b.on("wheels", "geared") > 1 && b.tyres() > 1 },
    { say: "Glue the battery between the motors, the board at the front with its arrow forward, and the switch beside it.", show: ["battery", "board", "switch"], done: (b) => b.fixed("battery", "base") > 0 && b.fixed("driver", "base") > 0 && b.fixed("switch", "base") > 0 },
    { say: "Strip three wires. Battery + to the switch, the switch to the board's +, and battery − to the board's −.", show: ["w1", "w2", "w3"], done: (b) => b.wired(3) },
    { say: "Four more. Left side + to the left motor's red tag and − to its black one. On the right it is the other way about: + to black, − to red.", show: ["w4", "w5", "w6", "w7"], done: (b) => b.wired(7) },
    last("Program it by its pins: 2 and 3 drive the left motor, 4 and 5 the right one, and pin 6 is for a sensor (the Sensor robot has one). Time each move, then take it through the maze.", "robot"),
  ],
};

export const MORE = [TIDY, TABLE, BRIDGE, STALL, CART, TOWER, BEAM, LAMP, SIGNAL, FAN, ROUNDABOUT, WELL, CLIMBER, TURNTABLE, WHEEL, LIFT, CLOCK, HARBOUR, COURIER, ROVER];
for (const p of MORE) { const apart = spread(p); Object.defineProperty(p, "apart", { get: apart }); }
