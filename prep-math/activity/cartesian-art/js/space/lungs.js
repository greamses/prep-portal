/* Two lungs, seen whole, cut open, or walked through as oxygen does: down the windpipe, along the branches, into one
   air sac, through its wall and away with the blood. The sac and its vessel are drawn far too large. */
import { labelled, make, open, plane, stops } from "./cutaways.js";
import { add, along, at, beads, cells, n, on, passages, pipe, RING, side, straight, tie, unit } from "./pipes.js";

const LIFT = 2.5, up = (p) => add(p, [0, 0, LIFT]);
// 10 cm to a unit. The right branch is wider, shorter and steeper than the left, which has to pass over the heart.
const FORK = [0, 0, 0.95], WAY = unit([-0.56, -0.02, -0.8]), LEFT = unit([0.76, -0.02, -0.65]);
const TRACHEA = straight([[0, 0, 2.3], add(FORK, [0, 0, 0.1])]);
const SAC = [-1.12, -0.08, -0.3], BIG = 0.36, DOOR = add(SAC, unit([0.2, 0, 0.98]), BIG - 0.02), BEND = [-0.74, -0.1, 0.36];
const BRONCHUS = [add(FORK, WAY, 0.15), add(FORK, WAY, 0.42), add(BEND, [0.17, 0.03, 0.11]), BEND];
const OTHER = [add(FORK, LEFT, 0.15), add(FORK, LEFT, 0.42), [0.6, -0.05, 0.42], [0.8, -0.06, 0.36]];
const TWIG = [BEND, add(BEND, [-0.17, -0.03, -0.11]), add(DOOR, [0.05, 0, 0.24]), DOOR];
const G = unit([0.91, -0.2, -0.354]), RUN = unit([0.36, 0, 0.93]), GATE = add(SAC, G, BIG), MEET = add(SAC, G, BIG + 0.115);
const COMES = [[0.02, -0.36, -0.72], [-0.45, -0.42, -1.05], add(MEET, RUN, -0.28), MEET], GOES = [MEET, add(MEET, RUN, 0.28), [-0.5, -0.36, 0.1], [-0.12, -0.36, 0.2]];
const ways = passages(LIFT, [
  ...along((v) => on(TRACHEA, v), 0.07, 5), [on(TRACHEA, 1), FORK, 0.07], [FORK, BRONCHUS[0], 0.05],
  ...along((v) => on(BRONCHUS, v), 0.05, 6), ...along((v) => on(TWIG, v), 0.035, 8), [DOOR, SAC, 0.04], [SAC, SAC, 0.2],
  [SAC, GATE, 0.035], [GATE, MEET, 0.03], ...along((v) => on(GOES, v), 0.035, 9), ...along((v) => on(COMES, v), 0.035, 9),
]);
const clear = [[at(SAC), n(BIG + 0.16)], ...[0, 0.35, 0.7].map((v) => [at(on(BRONCHUS, v)), ".16"]), ...[0, 0.3, 0.6, 0.85].map((v) => [at(on(TWIG, v)), ".14"]), ...[0.1, 0.35, 0.6].map((v) => [at(on(GOES, v)), ".13"])];
const pink = "mix(#f2a59b,#c9606b,.5+.5sin(5u)sin(60v))", rings = "mix(#f6d9cc,#d98a86,.5+.5sin(75v))";

/** A place on the outside of a lung, as its formula has it at rest: i is 0 for the right one, u = -pi/2 is the front. */
const skinAt = (i, u, v) => {
  const s = (q) => Math.max(0, Math.min(1, q)), R = Math.sin(Math.PI * v) ** 0.8 * (1.12 - 0.42 * v), c = Math.cos(u);
  return at([(2 * i - 1) * (1.1 + (0.74 - 0.05 * i) * R * c - 0.1 * R * s(-c) + 0.55 * i * s(-c) * s(0.25 - Math.sin(u)) * Math.exp(-(((v - 0.36) / 0.17) ** 2))), 0.7 * R * Math.sin(u), 0.1 - 1.42 * Math.cos(Math.PI * v) + (0.38 + 0.04 * (1 - i)) * s(1 - 3.2 * v)]);
};
const inSac = (d) => add(SAC, unit(d), 0.345);
export function lungs() {
  const part = make("lungs"), label = labelled("lungs"), go = stops("lungs", 5), outer = (...a) => ({ ...label(...a), room: false }), inner = (...a) => ({ ...label(...a), room: "cut" });
  return {
    view: { size: 6.2, z: 2.6, yaw: 18, pitch: 10, zoom: 1, detail: "3" },
    vars: { c: [...open], r: [15, 8, 40, 1] },
    cut: "c",
    room: { middle: up([0, 0, 2.2]), reach: 0.3, stop: 0.05, door: { yaw: 0, pitch: 72 }, ways, tint: "#4a1a20", alive: true, step: 5, first: "linpipe", hint: "Drag to look round. Tap or scroll to walk. The arrows on the card follow a breath of air.", film: { at: up(SAC), look: up(GATE) } },
    functions: [...plane,
      "A(t) = .5 - .5cos(2pi r t/60)", // the breath: 1 when the lungs are full
      "R(v) = sin(pi v)^.8(1.12-.42v)", // narrow at the top
      "B(i) = 2(2(i/2-floor(i/2)))-1", // the side: -1 or 1
      "J(i) = -1.42 + .48floor(i/2)", // the way of each branch
      "K(i) = -1.25 + .135floor(i/2)",
      ...RING, "Q(i,t) = i/30+.09t-floor(i/30+.09t)", "V(v) = 1-abs(2v-1)^3",
    ].join("\n"),
    steps: [
      ["Fill two bags", "Your lungs are soft and full of air, like sponges. Each is about $25$ cm tall: one step on the axes is $10$ cm. Turn $r$: at rest you take about 15 breaths a minute, and more when you run."],
      ["Lead the air in", "The windpipe is held open by rings of cartilage. You can feel them in your neck. It splits in two, one branch for each lung."],
      ["Branch and branch", "Turn on the cross section, or zoom in to go inside. Each branch splits again, about 23 times over."],
      ["End in bubbles", "At the ends hang about 480 million tiny air sacs. Spread out flat, they would cover a good part of a tennis court."],
      ["Pull the air in", "The diaphragm is a muscle under the lungs. It moves down to pull air in, and up again to let it out."],
      ["Follow a breath", "One air sac is drawn large. Zoom in to go down the windpipe, into the sac, and through its thin wall into the blood."],
    ],
    views: [[6.2, 2.6, 18, 1], [6.2, 2.9, 14, 1.1], [6.2, 2.5, 10, 1.3], [6.2, 2.4, 10, 1.36], [6.2, 2.3, 18, 1.1], [6.2, 2.5, 14, 1.2, "linpipe"]],
    nodes: [
      { id: "lungs", name: "Lungs", stage: 0, move: `0,0,${LIFT}` },
      part("lung", "Lungs", 0, "((2i-1)(1.10+(.74-.05i+.05A(t))R(v)cos(u)-.10R(v)S(-cos(u))+.55i S(-cos(u))S(-sin(u)+.25)exp(-((v-.36)/.17)^2)), D((.70+.05A(t))R(v)sin(u),0), .10-(1.42+.04A(t))cos(pi v)+(.38+.04(1-i))S(1-3.2v)-.06A(t)(1-v))", "mix(mix(mix(#f0a09a,#d9727a,.5+.5sin(13x+4sin(7z))sin(11z+3sin(9y))),#a8434f,max(S(1-26abs(z+.12-1.25y)),S(1-26abs(z-.14))S(-9x)S(9(.21-y)))),mix(#f7c3b8,#d97f82,.5+.5sin(38x+3sin(21z))sin(36z+3sin(19x))),C(y,0))", { repeat: 2, fine: [160, 120], rough: 0.35, holes: [[at(on(BRONCHUS, 0.35)), ".15"], [at(on(BRONCHUS, 0.55)), ".15"], [at(on(OTHER, 0.45)), ".15"], ["-.5, -.33, -.03", ".16"], ["-.6, -.35, -.8", ".17"]] }),
      part("larynx", "Voice box", 1, "((.13+.05S(4v)+.07exp(-((u-4.712)/.42)^2)S(1.3-3abs(v-.6)))cos(u), (.13+.05S(4v)+.07exp(-((u-4.712)/.42)^2)S(1.3-3abs(v-.6)))sin(u), 2.27+.38v)", "mix(#f6e3cf,#d88f86,S(2sin(17v)-.9))", { fine: [70, 40], rough: 0.35 }),
      part("heartball", "Heart", 0, "(.13+.15cos(pi v)+.44sin(pi v)^.8*(.78+.32v)cos(u), D(-.28+.33sin(pi v)^.8sin(u),.02), -.32-.60cos(pi v))", "mix(mix(#9c2f2a,#c4564a,.5+.5sin(3u+9v)),#e8cd92,S(1.6sin(3u+7v)-1+S(9v-6.6)))", { fine: [90, 60], rough: 0.28, holes: [[at([-0.29, -0.35, 0.13]), ".17"], [at([-0.03, -0.36, -0.74]), ".11"]] }),
      part("windpipe", "Windpipe", 1, pipe(TRACHEA, "(.115+.006sin(75v))"), "mix(#f6d9cc,#d98a86,.5+.5sin(75v))", { fine: [44, 170], rough: 0.3 }),
      part("fork", "Fork", 1, `(${n(FORK[0])}+.15sin(pi v)cos(u), ${n(FORK[1])}+.15sin(pi v)sin(u), ${n(FORK[2])}-.15cos(pi v))`, "mix(#f3c5b8,#d98a86,.5+.5sin(30v))", { fine: [60, 40], rough: 0.3, holes: [[at(add(FORK, [0, 0, 0.15])), ".125"], [at(add(FORK, WAY, 0.15)), ".092"], [at(add(FORK, LEFT, 0.15)), ".08"]] }),
      part("bronchus", "Main branch", 1, pipe(BRONCHUS, "(.088-.006v)"), rings, { fine: [40, 110], rough: 0.3 }),
      part("other", "Other main branch", 1, pipe(OTHER, "(.072-.012v)"), rings, { fine: [40, 110], rough: 0.3 }),
      part("tree", "Branches", 2, "(B(i)(.78+(.32+.50cos(J(i)))v)+(.052-.036v)cos(u)*abs(sin(J(i))), -.07+.10sin(pi v)-.05v+(.052-.036v)sin(u), .38+(-.34+1.0sin(J(i)))v+.06sin(5v+i)v+(.052-.036v)cos(u)*cos(J(i)))", rings, { repeat: 14, fine: [14, 40], rough: 0.3, holes: clear }),
      part("twigs", "Small branches", 2, "(B(i)(1.02+.18cos(K(i))+(.36cos(K(i))+.04sin(9i))v)+.016cos(u), -.05-.03v+.016sin(u), .12+.45sin(K(i))+(.62sin(K(i))+.08sin(5i))v+.016cos(u))", "mix(#efc0b4,#cf7f7f,v)", { repeat: 42, fine: [8, 14], rough: 0.3, holes: clear }),
      part("grapes", "Air sacs", 3, "(B(i)(1.02+.54cos(K(floor(i/4)))+.04sin(9floor(i/4)))+.05cos(1.9i)+.045sin(pi v)cos(u), -.09+.045sin(pi v)sin(u), .12+1.07sin(K(floor(i/4)))+.08sin(5floor(i/4))+.05sin(1.9i)+.045cos(pi v))", "mix(#ffb7ae,#e0626f,.5+.5sin(2.4i))", { repeat: 168, fine: [14, 10], rough: 0.2, holes: [[at(SAC), n(BIG + 0.2)], ...clear.slice(1)] }),
      part("diaphragm", "Diaphragm", 4, "(1.95v*cos(u), D(.95v*sin(u),-.02), -1.50+(.36-.14A(t))(1-v^2)-.10S(1-9(v*cos(u))^2)-.18v^6)", "mix(#b8434a,#e58a78,.5+.5sin(40u))", { fine: [160, 30], rough: 0.4 }),
      part("twig", "Small branch", 5, pipe(TWIG, "(.082-.010v)"), pink, { fine: [40, 90], rough: 0.25 }),
      part("sac", "Air sac", 5, `(${n(SAC[0])}+(.31+.06abs(sin(3u)sin(3pi v))^.5)sin(pi v)cos(u), D(${n(SAC[1])}+(.31+.06abs(sin(3u)sin(3pi v))^.5)sin(pi v)sin(u),.24), ${n(SAC[2])}-(.31+.06abs(sin(3u)sin(3pi v))^.5)cos(pi v))`, "mix(#b9505f,#ffc2b4,abs(sin(3u)sin(3pi v))^.6)", { fine: [150, 90], rough: 0.2, holes: [[at(DOOR), ".088"], [at(GATE), ".075"]] }),
      part("net", "Net of tiny vessels", 5, `(${n(SAC[0])}+(.395+.013cos(u))cos(2pi v+i)sin(1.57+1.2sin(6pi v+2i)), ${n(SAC[1])}+(.395+.013cos(u))sin(2pi v+i)sin(1.57+1.2sin(6pi v+2i)), ${n(SAC[2])}+(.395+.013cos(u))cos(1.57+1.2sin(6pi v+2i))+.013sin(u))`, "mix(#4a6fd0,#e0303a,.5+.5sin(2pi v+i))", { repeat: 4, fine: [8, 170], rough: 0.25, holes: [[at(DOOR), ".14"], [at(GATE), ".15"], [at(add(SAC, [0, -0.38, 0])), "(.24c+.001)"]] }),
      part("comes", "Blood coming in", 5, pipe(COMES, ".082"), "mix(#4763c4,#8d4a9c,.8v+.2sin(3u)sin(24v))", { fine: [40, 90], rough: 0.25, holes: [[at(add(MEET, G, -0.082)), ".07"]] }),
      part("goes", "Blood going out", 5, pipe(GOES, ".082"), "mix(#a03a72,#e8404a,S(4v)+.15sin(3u)sin(24v))", { fine: [40, 90], rough: 0.25, holes: [[at(add(MEET, G, -0.082)), ".07"]] }),
      ...[["bluecells", COMES, "mix(#5a2f86,#7d3c9a,.5+.5sin(i))"], ["redcells", GOES, "mix(#8d3a90,#ff4436,S(5Q(i,t)))"]].map(([id, line, color]) => part(id, id === "bluecells" ? "Cells low in oxygen" : "Cells with oxygen", 5, cells(line, 0.03).replaceAll(".036", ".015").replaceAll(".012", ".005"), color, { repeat: 30, fine: [28, 20], rough: 0.25 })),
      ...[["oxygen", [on(TWIG, 0.6), DOOR, add(SAC, [-0.12, -0.05, 0]), MEET], "#eaf6ff"], ["waste", [MEET, GATE, add(SAC, [0.1, 0.12, 0.1]), on(TWIG, 0.6)], "#8b98a6"]].map(([id, line, color]) => part(id + "drop", id === "oxygen" ? "Oxygen" : "Carbon dioxide", 5, beads(line, 0.009, 0.028), color, { repeat: 30, fine: [24, 16], rough: 0.1 })),
    ],
    labels: tie([
      outer("lobe1", "Upper lobe", 0, skinAt(0, -1.2, 0.66), -110, -30, 1.8, "The right lung has three parts, called lobes. Dark lines, the fissures, part them."),
      outer("lobe2", "Middle lobe", 0, skinAt(0, -1.1, 0.42), -120, 0, 1.8, "Only the right lung has a middle lobe."),
      outer("lobe3", "Lower lobe", 0, skinAt(0, -0.35, 0.22), -100, 26, 1.8, "The lower lobes lie mostly at the back. From the front you see only their edge."),
      outer("lobe4", "Left lung", 0, skinAt(1, -0.9, 0.62), 100, -20, 1.8, "It has two lobes only, to leave room for the heart."),
      outer("notch", "Cardiac notch", 0, skinAt(1, -2.5, 0.36), 130, 40, 2.2, "A bay in the edge of the left lung. The heart lies in it."),
      outer("heartball", "Heart", 0, ".16, -.60, -.30", -20, 70, 2.2, "It sits between the lungs, a little to the left. They wrap round it."),
      outer("larynx", "Voice box", 1, "0, -.24, 2.5", -90, -10, 2.4, "The larynx. Air makes the vocal folds in it shake, and that is your voice. The bump in front is the Adam's apple."),
      outer("pipe", "Windpipe", 1, ".08, -.085, 1.7", 74, -16, 2, "Its proper name is the trachea. It is about 12 cm long and 2 cm wide. Tiny hairs sweep dust and germs up and out of it."),
      outer("bronchus", "Left bronchus", 1, at(side((v) => on(OTHER, v), 0.25, [0, -1, 0.3], 0.07)), 104, -40, 2.6, "It is about 5 cm long, for it has to pass over the heart."),
      outer("bronchus2", "Right bronchus", 1, at(side((v) => on(BRONCHUS, v), 0.02, [0, -1, 0.3], 0.088)), -110, -40, 2.6, "Only about 2.5 cm long, but wider and steeper than the left one."),
      inner("branch", "Bronchioles", 2, "1.35, -.08, .75", 70, -40, 2.8, "The finest branches are only about half a millimetre wide."),
      inner("grape", "Air sacs", 3, "1.45, -.12, -.5", 70, 20, 3, "Alveoli, in bunches like grapes. Their walls are so thin that gases pass straight through."),
      inner("bigsac", "One air sac, enlarged", 5, "-1.303, D(-.375,.245), -.265", -120, 60, 3.2, "A real one is only about a fifth of a millimetre wide. This one is drawn about 350 times too large."),
      inner("net", "Capillaries", 5, at(add(SAC, unit([-0.9, -0.2, 0.42]), 0.39)), -120, 0, 3.4, "A net of the finest blood vessels lies round every air sac."),
      outer("diaphragm", "Diaphragm", 4, "1.2, -.55, -1.46", 60, 40, 2, "When it jerks by itself, you have hiccups."),
      go("inpipe", "Windpipe", side((v) => on(TRACHEA, v), 0.42, [1, 0, 0], 0.113), on(TRACHEA, 0.12), "You are a breath of air. About a fifth of you is oxygen. The rings round this pipe keep it from falling flat.", on(TRACHEA, 0.75)),
      go("fork", "The fork", add(FORK, unit([0, 0.05, -1]), 0.148), on(TRACHEA, 0.8), "One way for each lung. Something swallowed the wrong way often lands in the right lung, because that way is wider and steeper.", FORK),
      go("inleft", "Left bronchus", side((v) => on(OTHER, v), 0.12, [0, 0, 1], 0.07), add(FORK, [-0.03, 0, 0.03]), "The way to the left lung. It is longer and flatter. You are going the other way.", on(OTHER, 0.12)),
      go("inbronchus", "Right bronchus", side((v) => on(BRONCHUS, v), 0.5, [0, 0, 1], 0.085), on(BRONCHUS, 0.12), "The air is warmed and wetted on its way, so that it does not harm the thin walls further on.", on(BRONCHUS, 0.55)),
      go("intwig", "Bronchiole", side((v) => on(TWIG, v), 0.62, [0, 1, 0], 0.077), on(TWIG, 0.2), "The rings are gone. Muscles round these small tubes can tighten them. That is what happens in an asthma attack.", on(TWIG, 0.45)),
      go("sac", "Air sac", inSac([0.35, 0.9, -0.1]), add(SAC, [-0.15, -0.1, 0.05]), "An alveolus. Pale oxygen goes through the wall into the blood, and grey carbon dioxide comes back to be breathed out."),
      go("wall", "Into the blood", add(MEET, G, 0.08), add(SAC, G, 0.18), "The real wall has no door. It is so thin, less than a thousandth of a millimetre, that oxygen slips through it."),
      go("red", "Capillary", side((v) => on(GOES, v), 0.42, [0, 0, 1], 0.08), on(GOES, 0.14), "The finest blood vessel. Haemoglobin in the red cells takes hold of the oxygen, and they turn bright red.", on(GOES, 0.42)),
      go("heart", "To the heart", side((v) => on(GOES, v), 0.9, [0, 0, 1], 0.08), on(GOES, 0.62), "The vein takes you to the left side of the heart, which pumps you to every part of the body.", on(GOES, 0.95)),
    ], "lobe1:lung lobe2:lung lobe3:lung lobe4:lung notch:lung heartball:heartball larynx:larynx pipe:windpipe bronchus:other bronchus2:bronchus branch:twigs grape:grapes bigsac:sac net:net diaphragm:diaphragm inpipe:windpipe fork:fork inleft:other inbronchus:bronchus intwig:twig sac:sac wall:goes red:goes heart:goes"),
  };
}
