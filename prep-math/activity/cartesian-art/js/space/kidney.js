/* A kidney, seen whole, cut open, or walked through as a drop of water does: with the blood down the artery, through
   one filter, along its tube, and out by the ureter. The filter and its tube (a nephron) are drawn far too large. */
import { labelled, make, open, plane, stops } from "./cutaways.js";
import { add, at, cells, curve, n, on, pipe, RING, side, tie, unit } from "./pipes.js";

const LIFT = 3, up = (p) => add(p, [0, 0, LIFT]);
const FILTER = [0.36, -0.08, 1.5], BAG = 0.32, KNOT = add(FILTER, [0.04, 0.1, 0.09]);
const ARTERIOLE = [[0.55, -0.27, 0.3], [0.2, -0.34, 0.28], [0.3, -0.72, 0.95], add(FILTER, [0.02, -0.28, -0.14])];
const TUBE = [add(FILTER, [-0.176, -0.05, -0.26]), [0.1, -0.78, 0.1], [-0.9, -0.62, 0], [-0.42, -0.4, 1.1]];
const TIP = [0.3 + 0.44 * Math.cos(Math.PI - 1.2), 0, 0.44 * Math.sin(Math.PI - 1.2)], CUP = [0.3 + 0.24 * Math.cos(Math.PI - 1.2), 0, 0.24 * Math.sin(Math.PI - 1.2)];
const CUPWALL = [0.3 + 0.32 * Math.cos(Math.PI - 1.2), 0.077, 0.32 * Math.sin(Math.PI - 1.2)]; // on the back of that cup
const DUCT = [TUBE[3], [-0.32, -0.36, 1.5], [-0.1, 0, 1.1], TIP];
const CUPS = [0, 1, 2, 3, 4, 5, 6].map((i) => Math.PI + 0.6 * (i - 3));
const artery = (v) => [2.1 - 1.55 * v, -0.17 - 0.1 * v, 0.36 - 0.06 * v * v];
const ALONG = [artery(0), artery(0.45), [0.35, -0.3, 0.3], ARTERIOLE[0]];
// the way out of the filter for the blood: narrower than the way in, which keeps the pressure up
const LEAVE = unit([-0.6, 0.62, 0.3]), LEAVES = [add(FILTER, LEAVE, BAG - 0.03), add(FILTER, LEAVE, BAG + 0.24), [-0.42, 0.5, 1.3], [-0.5, 0.42, 0.7]];
const URETER = (v) => { const k = Math.PI / 2 * Math.min(1, 2.5 * v); return [0.45 + 1.05 * Math.sin(k), 0, -0.75 * (1 - Math.cos(k)) - 2.25 * Math.max(0, (v - 0.4) / 0.6)]; };
const HILUM = [at([0.74, -0.26, 0.34]), ".14"], OUTLET = [at([0.5, 0, 0]), ".22"];
// where the tubes go through the skin of a pyramid
const DOORS = [0.35, 0.5, 0.65, 0.8, 0.92, 1].map((v) => [at(on(DUCT, v)), ".10"]).concat([0.04, 0.1, 0.16, 0.24].map((v) => [at(on(TUBE, v)), ".11"]));
/** Little balls along a curve. */
const drops = (line) => { const { place } = curve(line, "Q(i,t)"); return `(${place[0]}+.03sin(12.9i)+.012sin(pi v)cos(u), ${place[1]}+.03sin(7.7i)+.012sin(pi v)sin(u), ${place[2]}+.03sin(4.3i)+.012cos(pi v))`; };
const path = (f, r, steps) => Array.from({ length: steps }, (_, k) => [f(k / steps), f((k + 1) / steps), r]);
const joint = (p) => up(p).map((c) => +c.toFixed(4)); // ends that meet are the same to the last digit
const ways = [
  ...path(artery, 0.045, 4), ...path((v) => on(ARTERIOLE, v), 0.035, 10), [ARTERIOLE[3], add(FILTER, [0, -0.15, -0.1]), 0.05],
  [add(FILTER, [0, -0.15, -0.1]), add(FILTER, [0, -0.15, -0.1]), 0.11], [add(FILTER, [0, -0.15, -0.1]), add(FILTER, [0.17, -0.08, -0.05]), 0.05], [add(FILTER, [0, -0.15, -0.1]), TUBE[0], 0.04],
  ...path((v) => on(TUBE, v), 0.035, 14), ...path((v) => on(DUCT, v), 0.035, 10), [TIP, CUP, 0.03], [CUP, [0.3, 0, 0], 0.04], [[0.3, 0, 0], [0.3, 0, 0], 0.2], [[0.3, 0, 0], URETER(0.1), 0.07], ...path((v) => URETER(0.1 + 0.88 * v), 0.05, 12),
].map(([a, b, r]) => [joint(a), joint(b), r]);

export function kidney() {
  const part = make("kidney"), label = labelled("kidney");
  const go = stops("kidney", 5);
  const pale = "mix(#fffbe0,#e8a81c,1-w)";
  return {
    view: { size: 6.4, z: 2.7, yaw: 20, pitch: 12, zoom: 1, detail: "3" },
    vars: { c: [...open], w: [0.5, 0, 1, 0.01] },
    cut: "c",
    room: { middle: up([1.95, -0.18, 0.36]), reach: 0.3, stop: 0.05, door: { yaw: 90, pitch: 4 }, ways, tint: "#3a1210", alive: true, step: 5, first: "linart", hint: "Drag to look round. Tap or scroll to walk. The arrows on the card follow a drop of water.", film: { at: up(CUP), look: up([0.58, 0, 0]) } },
    functions: [...plane,
      "B(x,z) = x - .85S(x/1.1)exp(-3.2z^2) + .16z^2", // a ball pressed in at one side: a bean
      "A(i) = pi + .60(i-3)", // the way each pyramid points
      "L(i) = 1.10 + .34sin(A(i))^2",
      "P(v) = (.07+.27v)sqrt(max(0,1-v^7))",
      "I(i) = 2(i/2-floor(i/2))",
      "J(i) = pi + .60(floor(i/2)-2.5)", // the gaps between them
      ...RING, "Q(i,t) = i/30+.09t-floor(i/30+.09t)", "V(v) = 1-abs(2v-1)^3",
      "K(v) = pi/2*S(2.5v)", // the ureter bends down, then runs straight
      "X(v) = .45 + 1.05sin(K(v))", "Z(v) = -.75(1-cos(K(v))) - 2.25S((v-.4)/.6)",
    ].join("\n"),
    steps: [
      ["Bend a bean", "You have two, each about $11$ cm long, at the back under the ribs. Here one step on the axes is $2.8$ cm."],
      ["Look inside", "Turn on the cross section, or zoom in to go inside. The outer cortex is full of tiny filters: about a million in each kidney."],
      ["Fan out the pyramids", "Fine tubes run down each pyramid. They take back the water and sugar that the body still needs."],
      ["Collect the urine", "Cups catch what is left and lead it to the ureter. Slide $w$: the more water you drink, the paler the urine."],
      ["Join the blood", "The artery brings blood to be cleaned and the vein takes it back. All your blood passes through many times a day."],
      ["Follow a drop", "One filter and its tube are drawn large. Zoom in to go down the artery with the blood, through the filter, and out with the urine."],
    ],
    views: [[6.4, 2.7, 20, 1], [6.4, 2.9, 12, 1.36], [6.4, 2.9, 12, 1.36], [6.4, 2.5, 12, 1.36], [6.4, 2.6, 16, 1.36], [6.4, 2.7, 16, 1.2, "linart"]],
    nodes: [
      { id: "kidney", name: "Kidney", stage: 0, move: "0,0,3.0" },
      part("cortex", "Cortex", 0, "(B(1.35sin(pi v)sin(u),-1.95cos(pi v)), D(-.85sin(pi v)cos(u),0), -1.95cos(pi v))", "mix(mix(#a63d2f,#7e2a22,.5+.5sin(7u+2sin(9v))sin(8v)),mix(#e08a63,#cf6d4c,.5+.3sin(31x+4sin(9z))sin(37z+3sin(8x))+.2sin(17x-13z)),C(y,0))", { fine: [240, 140], rough: 0.18, holes: [HILUM, OUTLET] }),
      part("pyramid", "Pyramids", 2, "(.30+(.42+(L(i)-.42)v)cos(A(i))-P(v)cos(u)sin(A(i)), D(P(v)sin(u),.02), (.42+(L(i)-.42)v)sin(A(i))+P(v)cos(u)cos(A(i)))", "mix(#8e2433,#d4596a,.5+.5sin(26cos(u)))", { repeat: 7, fine: [120, 50], rough: 0.35, holes: [[at(FILTER), n(BAG + 0.03)], ...DOORS] }),
      part("calyx", "Cups", 3, "(.30+(.23+.29v)cos(A(i))-(.075+.06v^3)cos(u)sin(A(i)), D((.075+.06v^3)sin(u),.06), (.23+.29v)sin(A(i))+(.075+.06v^3)cos(u)cos(A(i)))", pale, { repeat: 7, fine: [36, 20], rough: 0.2 }),
      part("pelvis", "Renal pelvis", 3, "(.30+.26sin(pi v)sin(u), D(-.26sin(pi v)cos(u),.10), -.26cos(pi v))", "mix(#f7d9a8,#e9a98b,.5+.5sin(5u+3sin(6v))sin(9v))", { fine: [140, 90], rough: 0.15, holes: [[at([0.55, 0, 0]), ".15"], ...CUPS.map((a) => [at([0.3 + 0.255 * Math.cos(a), 0, 0.255 * Math.sin(a)]), ".078"])] }),
      part("ureter", "Ureter", 3, "(X(v)+(.085+.265(1-S(4v))^2)cos(u)sin(K(v)), D((.085+.265(1-S(4v))^2)sin(u),.08), Z(v)+(.085+.265(1-S(4v))^2)cos(u)cos(K(v)))", pale, { fine: [36, 140], rough: 0.2 }),
      part("drop", "Drops", 3, "(X(1)+.06sin(pi v)cos(u), .06sin(pi v)sin(u), Z(1)-.12-.45(t/1.6+i/2-floor(t/1.6+i/2))^2+.07cos(pi v))", pale, { repeat: 2, fine: [20, 14], rough: 0.05 }),
      part("vessel", "Artery and vein", 4, "(2.1-1.55v, -.17-.10v+(.12+.07i-.03v)cos(u), .36-.62i+(.30i-.06)v^2+(.12+.07i-.03v)sin(u))", "mix(#d8232f,#2f5fd0,i)", { repeat: 2, fine: [28, 50], rough: 0.2 }),
      part("branch", "Branches", 4, "(.55+.02I(i)-.25S(3v)+(1.30+.30sin(J(i))^2)v*cos(J(i))-(.05I(i)-.025)sin(J(i))+(.040-.025v)cos(u), -.08-.32(1-v)^2+(.040-.025v)sin(u), .10-.10S(3v)+(1.30+.30sin(J(i))^2)v*sin(J(i))+(.05I(i)-.025)cos(J(i))+.03sin(9v))", "mix(#e0303a,#3f6fe0,I(i))", { repeat: 12, fine: [12, 50], rough: 0.25, holes: [[at(FILTER), n(BAG + 0.14)], ...[0, 0.05, 0.1, 0.15, 0.2, 0.26].map((v) => [at(on(ARTERIOLE, v)), ".10"])] }),
      part("arteriole", "Small artery", 5, pipe(ARTERIOLE, ".08"), "mix(#d8232f,#f07a68,.5+.5sin(3u)sin(24v))", { fine: [40, 90], rough: 0.25 }),
      part("leaves", "Small artery, going out", 5, pipe(LEAVES, "(.052-.012v)"), "mix(#c8323a,#8d4a8c,v)", { fine: [28, 70], rough: 0.25 }),
      part("adrenal", "Adrenal gland", 0, "(.62+.52sin(pi v)^.8cos(u), D(.24sin(pi v)^.8sin(u),0), 2.03-.17cos(pi v)-.62(sin(pi v)^.8cos(u)*.52)^2+.03sin(9u+7v)*sin(pi v))", "mix(#f0c35c,#cf8f38,.5+.5sin(7u+3sin(9v))sin(11v))", { fine: [70, 40], rough: 0.4 }),
      part("bag", "Bag round the filter", 5, `(${n(FILTER[0])}+${BAG}sin(pi v)sin(u), D(${n(FILTER[1])}-${BAG}sin(pi v)cos(u),.12), ${n(FILTER[2])}-${BAG}cos(pi v))`, "mix(#f3c9b0,#c9798a,.5+.5sin(14u)sin(22v))", { fine: [120, 80], rough: 0.25, holes: [[at(ARTERIOLE[3]), ".082"], [at(TUBE[0]), ".078"], [at(add(FILTER, LEAVE, BAG)), ".050"]] }),
      part("knot", "Filter", 5, `(${n(KNOT[0])}+(.082+.050cos(9v)+.017cos(u))cos(5v+2i), ${n(KNOT[1])}-.26c+.055sin(9v)+.017sin(u), ${n(KNOT[2])}+(.082+.050cos(9v)+.017cos(u))sin(5v+2i))`, "mix(#e0303a,#ff8a70,.5+.5sin(9v+u))", { repeat: 2, range: ["0", "2pi", "0", "2pi"], fine: [12, 260], rough: 0.2 }),
      part("tubule", "Tube of the filter", 5, pipe(TUBE, ".075"), "mix(#e9b48f,#b9657a,.5+.5sin(6u)sin(70v))", { fine: [40, 160], rough: 0.25 }),
      part("duct", "Collecting duct", 5, pipe(DUCT, ".075"), "mix(#f0cf96,#cf8a62,.5+.5sin(5u)sin(50v))", { fine: [40, 100], rough: 0.25 }),
      part("blood", "Blood", 5, cells(ALONG, 0.03).replaceAll(".036", ".020").replaceAll(".012", ".007"), "mix(#e3262e,#ff5a4a,.5+.5sin(i))", { repeat: 30, fine: [28, 16], rough: 0.25 }),
      ...[["water", TUBE, 24], ["urine", DUCT, 12]].map(([id, line, repeat]) => part(id, id === "water" ? "Filtered water" : "Urine", 5, drops(line), id === "water" ? "mix(#8fd3f2,#ffe28a,.5+.5sin(2.4i))" : pale, { repeat, fine: [24, 14], rough: 0.05 })),
    ],
    labels: tie([
      { ...label("capsule", "Capsule", 0, "-.471, -.282, 1.432", -60, -34, 1.8, "A thin tough coat that protects the kidney."), room: false },
      { ...label("cortex", "Cortex", 1, "-1.12, -.02, .25", -80, -30, 2.6, "The outer layer, where the filters are. They let water, salt, sugar and waste through and keep the blood cells back."), room: "cut" },
      { ...label("pyramid", "Pyramid", 2, ".30-.95cos(.6), -.04, .95sin(.6)", -120, -44, 2.8, "Its stripes are thousands of fine tubes. Together the pyramids are called the medulla."), room: "cut" },
      { ...label("calyx", "Calyx", 3, ".30-.44cos(.6), -.10, -.44sin(.6)", -130, 60, 3.6, "A cup that catches the urine dripping from the tip of a pyramid."), room: "cut" },
      { ...label("pelvis", "Renal pelvis", 3, ".40, -.12, -.12", 104, 48, 3.2, "A funnel where all the cups join."), room: "cut" },
      { ...label("ureter", "Ureter", 3, "X(.7)+.06, -.06, Z(.7)", 66, 14, 2, "A narrow tube that squeezes the urine down to the bladder."), room: false },
      { ...label("artery", "Renal artery", 4, "1.75, -.227, .465", 56, -44, 2.4, "It brings blood that needs cleaning, straight from the heart's main artery."), room: false },
      { ...label("vein", "Renal vein", 4, "1.76, -.316, -.114", 76, 6, 2.4, "It takes the clean blood back towards the heart."), room: false },
      { ...label("adrenal", "Adrenal gland", 0, ".62, -.22, 2.06", 90, -20, 2.4, "It sits on the kidney like a hat, but does another job: it makes adrenaline, which gets you ready to run."), room: false },
      { ...label("column", "Renal column", 2, at([0.3 + 1.0 * Math.cos(Math.PI - 0.3), -0.005, 1.0 * Math.sin(Math.PI - 0.3)]), -130, 6, 3, "Cortex that reaches down between two pyramids. The blood vessels run in it."), room: "cut" },
      { ...label("nephron", "One nephron, enlarged", 5, at(add(FILTER, unit([0.75, -0.3, 0.45]), 0.31)), 130, -40, 3.4, "A filter and its tube. A kidney has about a million of them, each far too small to see."), room: "cut" },
      // the way of a drop
      go("inart", "Renal artery", side(artery, 0.35, [0, 0, 1], 0.107), artery(0.06), "The two kidneys together clean all your blood about 300 times a day, a little at a time.", artery(0.6)),
      go("knot", "Filter", add(KNOT, [-0.022, -0.064, -0.064]), add(FILTER, [-0.05, -0.16, -0.17]), "A knot of tiny blood vessels, the glomerulus. The blood is pressed so hard that water, salt, sugar and waste leak out. Blood cells and proteins are too big to follow."),
      go("leaves", "Way out for the blood", add(add(FILTER, LEAVE, BAG + 0.03), unit([0.5, 0.2, 0.9]), 0.05), add(FILTER, [-0.2, -0.12, -0.05]), "The blood goes on through this small artery. It is narrower than the one that comes in, and that keeps the pressure in the filter high.", add(FILTER, LEAVE, BAG)),
      go("bag", "Bowman's capsule", add(FILTER, unit([-0.9, 0.1, -0.35]), 0.32), add(FILTER, [0.17, -0.08, -0.05]), "The bag that catches what leaks out. The round door leads into the tube. Together, the filter and its tube are a nephron.", TUBE[0]),
      go("tubule", "Tubule", side((v) => on(TUBE, v), 0.2, [1, 0, 0], 0.073), on(TUBE, 0.05), "The body wants most of it back. The wall of this tube takes back all the sugar and most of the water and salt.", on(TUBE, 0.22)),
      go("loop", "Loop of Henle", side((v) => on(TUBE, v), 0.55, [0, 1, 0], 0.073), on(TUBE, 0.42), "The tube dips deep into the pyramid, turns, and climbs again. This is how the kidney saves water.", on(TUBE, 0.58)),
      go("duct", "Collecting duct", side((v) => on(DUCT, v), 0.55, [0, 0, 1], 0.073), on(DUCT, 0.35), "The last chance to save water. Drink little, and more is taken back here: the urine turns dark. Many tubes empty into one duct.", on(DUCT, 0.6)),
      go("tip", "Cup", CUPWALL, [0.42, 0, -0.08], "You came out of the tip of a pyramid, into a cup called a calyx. What drips from it is now urine.", CUP),
      go("basin", "Renal pelvis", add([0.3, 0, 0], unit([-0.35, 0.9, 0.3]), 0.26), [0.36, -0.06, -0.06], "The basin in the middle. Every cup empties into it."),
      go("out", "Ureter", side(URETER, 0.62, [0, 1, 0], 0.084), URETER(0.45), "A tube about 25 cm long. Its wall squeezes the urine down to the bladder, a little every few seconds.", URETER(0.8)),
    ], "capsule:cortex cortex:cortex pyramid:pyramid calyx:calyx pelvis:pelvis ureter:ureter artery:vessel vein:vessel adrenal:adrenal column:cortex nephron:bag inart:vessel knot:knot leaves:leaves bag:bag tubule:tubule loop:tubule duct:duct tip:calyx basin:pelvis out:ureter"),
  };
}
