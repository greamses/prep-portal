/* An ear, seen from outside, cut open, or walked through as a sound does: down the canal, past the eardrum and the
   three little bones, and round the snail to the hair cells that hear it. 2.3 cm to a unit, but the inner ear is about four times too large. The snail lies on its side, so that it can be walked. */
import { labelled, make, open, plane, stops } from "./cutaways.js";
import { add, along, at, curve, n, on, passages, pipe, RING, side, straight, tie, unit } from "./pipes.js";

const LIFT = 2.2, up = (p) => add(p, [0, 0, LIFT]);
const CANAL = [[-1.45, 0, 0], [-1.1, 0, 0.14], [-0.75, 0, 0.02], [-0.36, 0, 0]], MID = [0.02, 0, 0.06], ROOM = [0, -0.17, -0.06];
const HAMMER = [[-0.27, 0.03, -0.02], [-0.235, 0.06, 0.1], [-0.22, 0.07, 0.18], [-0.16, 0.07, 0.29]], ANVIL = [[-0.11, 0.08, 0.31], [0.04, 0.1, 0.34], [0.07, 0.08, 0.2], [0.14, 0.05, 0.12]];
const DRUMDOOR = [-0.33, -0.1, -0.08], WINDOW = [0.42, -0.06, 0.01];
const PORCH = straight([[0.39, 0, 0.05], [0.95, 0, 0.05]]);
// the snail: its middle, and the middle of its passage from 0 to 1
const SNAIL = [0.95, -0.72], turn = (v) => Math.PI / 2 - 5 * Math.PI * v, wide = (v) => 0.72 - 0.5 * v, thick = (v) => 0.13 - 0.05 * v;
const spiral = (v, down = 0) => [SNAIL[0] + wide(v) * Math.cos(turn(v)), SNAIL[1] + wide(v) * Math.sin(turn(v)), 0.05 + 0.6 * v - down * thick(v)];
const NERVE = [[0.95, -0.72, 0.5], [0.95, -0.72, -0.75], [1.4, -0.6, -0.5], [2.35, -0.35, -0.55]];
const THROAT = [[0.02, -0.08, -0.3], [0.03, -0.12, -0.6], [0.1, -0.3, -0.9], [0.3, -0.5, -1.35]];
const ways = passages(LIFT, [
  ...along((v) => on(CANAL, v), 0.09, 8, 0, 0.92), [on(CANAL, 0.92), DRUMDOOR, 0.035], [DRUMDOOR, ROOM, 0.035], [ROOM, ROOM, 0.12], [ROOM, WINDOW, 0.03], [WINDOW, on(PORCH, 0.35), 0.035],
  ...along((v) => on(PORCH, v), 0.055, 3, 0.35, 1), ...along((v) => spiral(v), 0.04, 48, 0, 0.97),
]);
const skin = "mix(#c98a63,#a8683f,.5+.5sin(7y+2z)sin(5z))";

const SECOND = add([0.02, 0, 0.06], unit([0.72, 0.42, -0.5]), 0.41); // the second window, which gives way when the first is pushed in
export function ear() {
  const part = make("ear"), label = labelled("ear"), go = stops("ear", 5), outer = (...a) => ({ ...label(...a), room: false }), inner = (...a) => ({ ...label(...a), room: "cut" });
  const { place: P } = curve(CANAL, "Q(i,t)");
  return {
    view: { size: 6.4, z: 2.2, yaw: -42, pitch: 12, zoom: 1, detail: "3" },
    vars: { c: [...open], p: [0.75, 0, 1, 0.01], s: [0.5, 0, 1, 0.01] },
    cut: "c",
    room: { middle: up([-1.4, 0, 0.02]), reach: 0.3, stop: 0.05, door: { yaw: -90, pitch: 4 }, ways, tint: "#3a1c14", alive: true, step: 5, first: "lincanal", hint: "Drag to look round. Tap or scroll to walk. The arrows on the card follow a sound.", film: { at: up(ROOM), look: up([0.1, 0.05, 0.2]) } },
    functions: [...plane,
      "A(v) = pi/2-5pi v", // the snail turns two and a half times
      "B(v) = .72-.50v", "T(v) = .13-.05v", "Z(v) = .05+.60v",
      "U(u,v) = ((sin(pi v)cos(u))^6+(sin(pi v)sin(u))^6+cos(pi v)^6)^(-1/6)", // a block with round corners
      "W(i) = (i+.5)/240",
      "J(i) = S(1.4-16abs(W(i)-.95(1-p)))", // 1 for the hair cells that hear this note
      "M(v) = v-floor(v)",
      "O(t) = s*sin(24t)", // everything shakes with the sound
      ...RING, "Q(i,t) = M(i/9+.22t)",
    ].join("\n"),
    steps: [
      ["Catch the sound", "The outer ear is a funnel about $6$ cm tall. Here one step on the axes is $2.3$ cm. Its folds also help you to tell whether a sound comes from above or below."],
      ["Lead it in", "Turn on the cross section, or zoom in to go inside. The ear canal is about 2.5 cm long and ends at the eardrum."],
      ["Shake three bones", "The eardrum shakes, and passes it on to the hammer, the anvil and the stirrup. Turn $s$ to make the sound louder."],
      ["Keep your balance", "Three curved canals are full of liquid. It moves when you turn your head, so you know which way is up."],
      ["Send it to the brain", "The snail-shaped cochlea turns shaking into signals. The nerve takes them to the brain."],
      ["Follow a sound", "Turn $p$ to change the note, and see which hair cells light up. Zoom in to go all the way to them."],
    ],
    views: [[6.4, 2.2, -42, 1], [6.4, 2.2, -14, 1.2], [6.4, 2.25, -8, 1.36, "lanvil", 2.2], [6.4, 2.4, 0, 1.36], [6.4, 2.3, 10, 1.3], [6.4, 2.3, -6, 1.3, "lincanal"]],
    nodes: [
      { id: "ear", name: "Ear", stage: 0, move: `0,0,${LIFT}` },
      part("head", "Side of the head", 0, "(.45+1.78sin(pi v)cos(u)U(u,v), D(1.68sin(pi v)sin(u)U(u,v),0), -1.60cos(pi v)*U(u,v))", "mix(mix(#d89a70,#b87650,.5+.5sin(3y)sin(4z)),mix(mix(#e58a7c,#c9606a,.5+.5sin(20x+3sin(9z)+2sin(8y))),mix(#f3e3c2,#d9bd8e,.5+.5sin(30x+3sin(17z))sin(28z+3sin(19x))sin(27y+2sin(13x))),S(9(x+.86+.05sin(6z)+.05sin(7y)))),S(14(x+1.18)))", { fine: [220, 130], rough: 0.45, holes: [[at([-1.33, 0, 0.05]), ".21"]] }),
      part("pinna", "Outer ear", 0, "(-1.36-.62max(0,v-.24)^1.3-.09exp(-((v-.93)/.06)^2)-.13exp(-((v-.62)/.09)^2)S(.7+cos(u-.5))+.10S(10v-9.3), (.80v-.13v*S(-1.6sin(u)))cos(u), (.84v+.42v^2)sin(u)+.17v^2)", "mix(#d89a70,#9c5c38,.35+.35sin(16v)+.2sin(3u))", { range: ["0", "2pi", ".24", "1"], fine: [140, 90], rough: 0.4 }),
      part("canal", "Ear canal", 1, pipe(CANAL, "(.160+.05(1-v)^3)"), "mix(#d99a78,#a4583f,.5+.5sin(4u+5v)sin(26v+2sin(3u)))", { fine: [50, 110], rough: 0.35 }),
      part("drum", "Eardrum", 1, "(-.37+.07(1-v^2)+.012O(t)(1-v^2), .20v*cos(u), .20v*sin(u))", "mix(#f7e9dc,#d9a59a,.4+.3sin(18u)+.3v)", { fine: [70, 24], rough: 0.2, holes: [[at(DRUMDOOR), ".062"]] }),
      part("middle", "Middle ear", 2, "(.02+.42sin(pi v)cos(u), D(.42sin(pi v)sin(u),.03), .06-.42cos(pi v))", "mix(#efb7a6,#c4727a,.5+.5sin(6u+2sin(9v))sin(12v))", { fine: [110, 70], rough: 0.3, holes: [[at([-0.36, 0, 0]), ".19"], [at([0.42, 0, 0.05]), ".125"], [at(THROAT[0]), ".075"]] }),
      ...[["hammer", "Hammer", HAMMER, "(.02+.052S(3.4v-2.1))sqrt(1.0001-v^14)"], ["anvil", "Anvil", ANVIL, "(.022+.045S(1-2.6v))sqrt(1.0001-(1-v)^14)"]].map(([id, name, line, r]) => part(id, name, 2, pipe(line, `(${r})`).replace(/, /, ", -.42c+.010O(t)+"), "mix(#fff6e2,#dcc79c,.5+.5sin(9v+2u))", { fine: [28, 60], rough: 0.25 })),
      part("stirrup", "Stirrup", 2, "(.14+.23v+.012O(t)+.004cos(u), -.42c+.05+.014cos(u), .12+(2i-1)(.062sin(pi v/2)^.7)+.014sin(u))", "mix(#fff6e2,#dcc79c,.5+.5sin(9v))", { repeat: 2, fine: [14, 40], rough: 0.25 }),
      part("plate", "Foot of the stirrup", 2, "(.385+.012O(t)+.014cos(pi v), -.42c+.05+.05sin(pi v)cos(u), .12+.085sin(pi v)sin(u))", "#f3e4c0", { fine: [40, 16], rough: 0.25 }),
      part("second", "Round window", 2, `(${n(SECOND[0])}+.03sin(pi v)cos(u), D(${n(SECOND[1])}+.075sin(pi v)sin(u),.04), ${n(SECOND[2])}+.075cos(pi v)+.012O(t))`, "mix(#8fc0e8,#5a7fc0,.5+.5cos(9v))", { fine: [30, 20], rough: 0.15 }),
      part("throat", "Tube to the throat", 2, pipe(THROAT, "(.07+.03v)"), "mix(#e9a090,#b8606a,.5+.5sin(30v))", { fine: [30, 50], rough: 0.3 }),
      part("loops", "Balance canals", 3, "(.29cos(1.75pi v-1.2)+(.045+.03exp(-60(v-.06)^2))cos(u)cos(1.75pi v-1.2), (.045+.03exp(-60(v-.06)^2))sin(u), .29sin(1.75pi v-1.2)+(.045+.03exp(-60(v-.06)^2))cos(u)sin(1.75pi v-1.2))", "mix(#7fb8e6,#3f78c4,.5+.5sin(20v))", { repeat: 3, move: ".56,-.02,.72", turn: "90S(i-1),0,-40+80S(i)", fine: [22, 80], rough: 0.2 }),
      part("porch", "Vestibule", 4, pipe(PORCH, ".13"), "mix(#e9b0c0,#b06a94,.5+.5sin(5u)sin(18v))", { fine: [44, 40], rough: 0.25 }),
      part("snail", "Cochlea", 4, "(.95+(B(v)+T(v)sqrt(1-v^60)cos(u))cos(A(v)), -.72+(B(v)+T(v)sqrt(1-v^60)cos(u))sin(A(v)), Z(v)+T(v)sqrt(1-v^60)sin(u))", "mix(#f0b7c8,#9a5fa6,.35+.35v+.3sin(4u)sin(90v))", { fine: [44, 420], rough: 0.25 }),
      part("nerve", "Hearing nerve", 4, pipe(NERVE, "(.05+.05v)"), "mix(#ffe08a,#d99a2e,.5+.5sin(12u))", { fine: [48, 70], rough: 0.35 }),
      part("floor", "Floor of the cochlea", 5, "(.95+(B(u)+.74T(u)v)cos(A(u)), -.72+(B(u)+.74T(u)v)sin(A(u)), Z(u)-.66T(u))", "mix(mix(#8a4f9a,#c98ac0,.5+.5v),#ffe45c,.7S(1.4-16abs(u-.95(1-p))))", { range: ["0", ".985", "-1", "1"], fine: [420, 6], rough: 0.3 }),
      part("hairs", "Hair cells", 5, "(.95+(B(W(i))+T(W(i))(.36(4M(i/4)-1.5)+.10sqrt(1.0001-v^5)cos(u))+.02v^2J(i)O(t))cos(A(W(i)))-.10T(W(i))sqrt(1.0001-v^5)sin(u)sin(A(W(i))), -.72+(B(W(i))+T(W(i))(.36(4M(i/4)-1.5)+.10sqrt(1.0001-v^5)cos(u))+.02v^2J(i)O(t))sin(A(W(i)))+.10T(W(i))sqrt(1.0001-v^5)sin(u)cos(A(W(i))), Z(W(i))+T(W(i))(.40v-.68))", "mix(mix(#f4a3b4,#ffd9cf,v),#fff04a,J(i))", { repeat: 240, fine: [12, 16], rough: 0.2, glow: 0.15 }),
      part("wavedrop", "Sound", 5, `(${P[0]}+0.003cos(v), ${P[1]}+(.115+0.003sin(v))cos(u), ${P[2]}+(.115+0.003sin(v))sin(u))`, "mix(#8fd3ff,#2f7fe0,.5+.5sin(i))", { repeat: 9, range: ["0", "2pi", "0", "2pi"], fine: [80, 8], rough: 0.1 }),
    ],
    labels: tie([
      outer("pinna", "Outer ear", 0, "-1.816, -.608, .764", -40, -40, 1.8, "Its proper name is the pinna. It is made of cartilage, so it bends without breaking."),
      outer("lobe", "Ear lobe", 0, "-1.76, 0, -.95", -60, 30, 2.2, "Soft, with no cartilage in it. That is why it is the place for earrings."),
      inner("canal", "Ear canal", 1, "-.85, -.17, .06", -60, -80, 2.6, "It makes wax, which traps dust and keeps the skin from drying out."),
      inner("drumout", "Eardrum", 1, "-.32, -.13, .02", -90, 66, 3.2, "A skin stretched across the end of the canal, about 9 mm wide."),
      inner("hammer", "Hammer", 2, "-.16, -.42c-.01, .29", -90, -90, 3.8, "The malleus. Its handle is fixed to the eardrum."),
      inner("anvil", "Anvil", 2, "0, -.42c+.05, .32", -20, -120, 3.8, "The incus. It passes the push from the hammer to the stirrup."),
      inner("stirrup", "Stirrup", 2, ".26, -.42c+.04, .17", 70, -96, 3.8, "The stapes, the smallest bone in your body, only about 3 mm long."),
      inner("throat", "Tube to the throat", 2, at(side((v) => on(THROAT, v), 0.65, [-0.4, -1, 0], 0.09)), -90, 20, 3, "The Eustachian tube. It lets air in and out of the middle ear. When you swallow in an aeroplane, it opens with a pop."),
      inner("loops", "Balance canals", 3, ".56, -.05, 1.02", 40, -70, 2.8, "The semicircular canals. Spin round and stop: the liquid goes on moving, and you feel dizzy."),
      inner("porch", "Vestibule", 4, ".62, -.13, .05", 120, -40, 3.2, "The hall of the inner ear. It feels which way is down and when you speed up."),
      inner("snail", "Cochlea", 4, ".95, -1.45, .12", 60, 84, 2.8, "Cochlea means snail. A real one is only about 9 mm wide, the size of a pea. It is drawn four times too large, so that you can walk in it."),
      inner("nerve", "Hearing nerve", 4, "1.9, -.55, -.5", 60, 40, 2.8, "About 30,000 fibres, on their way to the brain."),
      inner("bone", "Skull bone", 1, "1.1, 0, -1.115", 60, 40, 2.4, "The inner ear lies safe in the hardest part of the skull."),
      go("incanal", "Ear canal", side((v) => on(CANAL, v), 0.45, [0, 0, 1], 0.165), on(CANAL, 0.06), "You are a sound: air that is pushed and pulled. The blue rings are your waves, on their way in.", on(CANAL, 0.8)),
      go("drum", "Eardrum", [-0.315, 0.07, 0.07], on(CANAL, 0.68), "A skin as thin as paper. It shakes when the waves hit it. A real one has no door: this one lets you through."),
      go("inhammer", "Hammer", [-0.18, 0.02, 0.24], [0.02, -0.25, 0], "It hangs on the eardrum and shakes with it."),
      go("inanvil", "Anvil", [0.02, 0.08, 0.31], [0.02, -0.25, 0], "The hammer moves the anvil, and the anvil moves the stirrup. They make the push about 20 times stronger."),
      go("instirrup", "Stirrup", [0.25, 0.038, 0.17], [0.06, -0.24, 0], "It looks like the stirrup of a saddle. No other bone in your body is smaller."),
      go("tube", "Tube to the throat", side((v) => on(THROAT, v), 0.12, [0, 1, 0], 0.072), [0, -0.16, 0.05], "The Eustachian tube leads down to the back of the nose. Air comes in this way, so that the drum is not pushed in or out.", THROAT[0]),
      go("second", "Round window", add(SECOND, [-0.03, -0.02, 0]), [0.02, -0.2, -0.02], "A second window with a thin skin. When the stirrup pushes in, this one bulges out, so the liquid can move."),
      go("window", "Oval window", [0.375, 0.03, 0.09], [0.1, -0.2, -0.04], "The foot of the stirrup knocks here. Behind it there is no more air, but liquid."),
      go("high", "High notes", spiral(0.2, 0.55), spiral(0.13), "Rows of hair cells stand on the floor. The ones near the start hear high notes, such as a whistle."),
      go("mid", "Hair cells", spiral(0.52, 0.55), spiral(0.44), "Each bends with the liquid and sends a signal to the brain. Very loud sound breaks them, and they do not grow back."),
      go("low", "Low notes", spiral(0.96, 0.3), spiral(0.86), "The tip hears the lowest notes, such as a big drum. Turn the pitch down and watch these cells light up."),
    ], "pinna:pinna lobe:pinna canal:canal drumout:drum hammer:hammer anvil:anvil stirrup:stirrup throat:throat loops:loops porch:porch snail:snail nerve:nerve bone:head incanal:canal drum:drum inhammer:hammer inanvil:anvil instirrup:stirrup tube:throat second:second window:plate high:hairs mid:hairs low:hairs"),
  };
}
