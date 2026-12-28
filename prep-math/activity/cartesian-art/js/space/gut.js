/* The way of food, seen whole, with the stomach cut open, or walked through as a bite does: mouth, gullet, stomach,
   small and large intestine, 13 cm to a unit. The way goes through a short piece of the small intestine; the other loops lie behind it. */
import { labelled, make, open, plane, stops } from "./cutaways.js";
import { add, along, at, beads, n, on, passages, pipe, RING, side, tie } from "./pipes.js";

const LIFT = 2.9, up = (p) => add(p, [0, 0, LIFT]);
const MOUTH = [0, -0.22, 3.3], BACK = [0, 0.1, 3.18];
const GULLET = [BACK, [0, 0.4, 3.0], [0.08, 0.05, 2.1], [0.3, 0, 1.58]];
const STOMACH = [[0.3, 0, 1.58], [1.15, 0, 1.3], [1.05, 0, 0.42], [-0.2, 0, 0.75]];
// the loops: a line that swings from side to side as W goes from START to END, and its direction
const START = -Math.PI / 2, END = 3 * Math.PI + 0.5, TOP = -0.35;
const loop = (v) => { const w = START + (END - START) * v; return [0.62 * Math.sin(w), 0.05 - 0.1 * Math.sin(w), TOP - 0.12 * w + 0.14 * Math.sin(2 * w)]; };
const BEND = [STOMACH[3], [-0.62, 0, 0.83], [-0.66, 0.42, 0.3], loop(0)];
// the large intestine: a rounded frame. f goes from the lower left, over the top, to the lower right
const F0 = Math.PI + 0.7, F1 = -0.7, LOW = -0.8;
const frame = (v) => { const f = F0 + (F1 - F0) * v, c = Math.cos(f), s = Math.sin(f), k = (c ** 4 + s ** 4) ** -0.25; return [1.12 * c * k, -0.05, LOW + 0.92 * s * k]; };
const square = (v) => { const f = F0 + (F1 - F0) * v, c = Math.cos(f) ** 3 / 1.12, s = Math.sin(f) ** 3 / 0.92; return [c / Math.hypot(c, s), 0, s / Math.hypot(c, s)]; };
const JOIN = (F0 - 3.7) / (F0 - F1), INTO = add(frame(JOIN), square(JOIN), -0.17), LAST = loop(1), BEFORE = loop(0.99);
const ILEUM = [LAST, add(LAST, add(LAST, BEFORE, -1), 2.6), add(INTO, square(JOIN), -0.2), INTO];
const DOWN = frame(1), OUT = [DOWN, add(DOWN, [square(1)[2], 0, -square(1)[0]], 0.32), [0.05, 0.1, -1.85], [0, 0.05, -2.3]];
const ways = passages(LIFT, [
  [add(MOUTH, [0, -0.3, 0.02]), MOUTH, 0.07], [MOUTH, MOUTH, 0.12], [MOUTH, BACK, 0.05], ...along((v) => on(GULLET, v), 0.05, 10), ...along((v) => on(STOMACH, v), 0.05, 2, 0, 0.16), ...along((v) => on(STOMACH, v), 0.16, 5, 0.16, 0.8), ...along((v) => on(STOMACH, v), 0.045, 3, 0.8, 1),
  ...along((v) => on(BEND, v), 0.045, 10), ...along(loop, 0.045, 46), ...along((v) => on(ILEUM, v), 0.04, 8), [INTO, frame(JOIN), 0.035], ...along(frame, 0.07, 26, JOIN, 1), ...along((v) => on(OUT, v), 0.06, 8),
]);

const DUCT = [[-0.72, -0.27, 1.13], [-0.62, -0.2, 1.24], [-0.52, -0.3, 1.0], side((v) => on(BEND, v), 0.42, [0, -1, 0], 0.115)];
const bulge = (v) => 0.092 + 0.29 * Math.sin(Math.PI * v) ** 1.1; // how wide the stomach is
export function gut() {
  const part = make("gut"), label = labelled("gut"), go = stops("gut", 5), outer = (...a) => ({ ...label(...a), room: false });
  const cut = (text, k) => { const [x, ...rest] = text.slice(1, -1).split(/, (?=\()/); return `(${x}, D(${rest[0]},${k}), ${rest[1]})`; };
  // copies 0 and 1 are the lower and the upper jaw, then the same on the other side
  const tooth = (id, name, count, angle, eq) => {
    const side = "(2(floor(i/2)-2floor(i/4))-1)", a = `(${angle})`;
    return part(id, name, 0, eq, "mix(#e6d3a6,#fffaf0,S(.25+2.2v))", { repeat: count, fine: [40, 30], rough: 0.12,
      move: `.235sin${a}*${side},${n(MOUTH[1])}-.262cos${a},${n(MOUTH[2])}+(4(i/2-floor(i/2))-1).172`, turn: `0,0,57.29578${a}*${side}`, scale: "1,1,1-4(i/2-floor(i/2))" });
  };
  const ring = (r) => `(X(w)+${r}E(K(w),L(w),M(w),u), Y(w)+${r}G(K(w),L(w),M(w),u), Z(w)+${r}F(K(w),L(w),M(w),u))`, seat = "K(P(i)),L(P(i)),M(P(i))";
  return {
    view: { size: 7.8, z: 3.35, yaw: 16, pitch: 8, zoom: 1, detail: "3" },
    vars: { c: [...open], n: [14, 1, 24, 1] },
    cut: "c",
    room: { middle: up(add(MOUTH, [0, -0.28, 0.02])), reach: 0.3, stop: 0.05, door: { yaw: 0, pitch: 6 }, ways, tint: "#4a1712", alive: true, step: 5, first: "ltongue", hint: "Drag to look round. Tap or scroll to walk. The arrows on the card follow a bite of food.", film: { at: up(on(STOMACH, 0.3)), look: up(on(STOMACH, 0.7)) } },
    functions: [...plane, ...RING,
      `X(w) = .62sin(w)`, "Y(w) = .05-.10sin(w)", `Z(w) = ${n(TOP)}-.12w+.14sin(2w)`, // the loops
      "K(w) = .62cos(w)", "L(w) = -.10cos(w)", "M(w) = -.12+.28cos(2w)", // and their direction
      `W(v) = ${n(START)}+${n(END - START)}v`,
      "P(i) = 2.2+.0135i", // where each finger stands
      `T(v) = ${n(F0)}-${n(F0 - F1)}v`, // the frame
      "J(f) = (cos(f)^4+sin(f)^4)^(-.25)",
      "A(f) = cos(f)*cos(f)*cos(f)/1.12", "B(f) = sin(f)*sin(f)*sin(f)/.92",
      "R(u,v) = (.165+.065abs(sin(34v))^.6(.7+.3cos(3u)))sqrt(1.0001-(1-S(16v))^2)", // pouches, and a closed end
      "V(v) = 1-abs(2v-1)^3",
      "I(v,q) = (.88+.30sin(pi v))max(0,cos(pi v/2))^.45*q/(abs(q)+.0001)^.45", // a crown from its neck to its top, its round outline made square
      "Q(i,t) = i/24+.05t-floor(i/24+.05t)",
    ].join("\n"),
    steps: [
      ["Bite and swallow", "Teeth cut the food and spit makes it slippery. The gullet squeezes it down, even if you stand on your head."],
      ["Churn it", "The stomach mixes the food with acid for two to four hours, until it is like soup. It is about $25$ cm long: one step on the axes is $13$ cm. Turn on the cross section to see its folds."],
      ["Add the juices", "The liver makes bile, which breaks up fat. The pancreas sends juices that break food down into small pieces."],
      ["Soak up the food", "The small intestine is the longest part, about $6$ metres of tube only $2.5$ to $3$ cm wide. Here the food passes into your blood."],
      ["Save the water", "The large intestine takes the water back. What is left over goes out."],
      ["Follow a bite", "Turn $n$ for more food. Zoom in to go in at the mouth, through the stomach and past the fingers of the small intestine."],
    ],
    views: [[7.8, 3.35, 16, 1, undefined], [7.8, 3.9, 12, 1.3], [7.8, 3.9, 8, 1.36], [7.8, 2.6, 12, 1.2], [7.8, 2.6, 16, 1.1], [7.8, 3.35, 14, 1, "ltongue"]].map((v) => v.filter((x) => x !== undefined)),
    nodes: [
      { id: "gut", name: "Digestive system", stage: 0, move: `0,0,${LIFT}` },
      part("mouth", "Mouth", 0, `(.38sin(pi v)sin(u), ${n(MOUTH[1])}-.40sin(pi v)cos(u), ${n(MOUTH[2])}-.27cos(pi v))`, "mix(#e8848a,#b8404e,.5+.5sin(3u)sin(24v))", { fine: [90, 60], rough: 0.25, holes: [[at(BACK), ".095"], [at(add(MOUTH, [0, -0.42, 0])), ".17"]] }),
      part("lips", "Lips", 0, `((.19+.042cos(v))cos(u), ${n(MOUTH[1] - 0.36)}+.05cos(u)^2-.05sin(v), ${n(MOUTH[2])}+(.145+.045cos(v))sin(u))`, "mix(#d9606b,#c04a57,.5+.3sin(30u)*sin(v)+.2cos(v))", { range: ["0", "2pi", "0", "2pi"], fine: [70, 20], rough: 0.2 }),
      part("gums", "Gums", 0, `((.235+.030cos(u)(1.0001-(2v-1)^16)^.5)sin(1.83(2v-1)), ${n(MOUTH[1])}-(.262+.030cos(u)(1.0001-(2v-1)^16)^.5)cos(1.83(2v-1)), ${n(MOUTH[2])}+(2i-1)(.186+.031sin(u)(1.0001-(2v-1)^16)^.5))`, "mix(#ee8d95,#cf5665,.5+.5sin(u))", { repeat: 2, fine: [24, 150], rough: 0.2 }),
      // 28 teeth at their real widths, each touching the next: cutting teeth, canines, premolars and molars
      tooth("front", "Front teeth", 8, ".139+.243floor(i/4)", "((.0335-.0075floor(i/4))(.78+.22v)sin(u)/(abs(sin(u))+.0001)^.45*(1.0001-v^16)^.5, (.027-.019v^1.2)cos(u)/(abs(cos(u))+.0001)^.45*(1.0001-v^16)^.5, .082v)"),
      tooth("canine", "Canines", 4, ".605", "(.0297(.80+.20sin(pi v))sin(u)/(abs(sin(u))+.0001)^.45*(1.0001-v^5)^.5, (.031-.014v^2)cos(u)/(abs(cos(u))+.0001)^.45*(1.0001-v^5)^.5, .084v-.013abs(sin(u))v^3)"),
      tooth("premolar", "Premolars", 8, ".831+.213floor(i/4)", "(.0255I(v,sin(u)), .032I(v,cos(u)), .049sin(pi v/2)^.8+.017I(v,1)^2sin(pi v/2)^4cos(u)^2)"),
      tooth("teeth", "Molars", 8, "1.298+.294floor(i/4)", "(.0365I(v,sin(u)), .036I(v,cos(u)), .050sin(pi v/2)^.8+.013I(v,1)^2sin(pi v/2)^4(.5-.5cos(4u)))"),
      part("tongue", "Tongue", 0, `(.19sin(pi v)cos(u), ${n(MOUTH[1])}+.05-.27cos(pi v), ${n(MOUTH[2])}-.205+.055sin(pi v)sin(u)-.03sin(pi v)exp(-40(sin(pi v)cos(u))^2))`, "mix(#f08a96,#d4566a,.5+.5sin(40u)sin(40v))", { fine: [50, 40], rough: 0.4 }),
      part("uvula", "Uvula", 0, `(.026sin(pi v)^.7cos(u), .02+.026sin(pi v)^.7sin(u), ${n(MOUTH[2])}+.245-.13v)`, "#d8505f", { fine: [20, 24], rough: 0.2 }),
      part("glands", "Salivary glands", 0, `((2i-1)(.445+.07sin(pi v)cos(u)), -.12+.13sin(pi v)sin(u), ${n(MOUTH[2])}-.10-.15cos(pi v)+.02sin(5u+7v))`, "mix(#f3c98a,#d99a63,.5+.5sin(9u)sin(16v))", { repeat: 2, fine: [40, 30], rough: 0.4 }),
      part("gullet", "Gullet", 0, pipe(GULLET, ".085"), "mix(#eba093,#bf5a62,.5+.5sin(5u)sin(40v))", { fine: [40, 90], rough: 0.25 }),
      part("stomach", "Stomach", 1, cut(pipe(STOMACH, "(.092+.29sin(pi v)^1.1+.012sin(pi v)sin(12u+4sin(5v)))"), "0"), "mix(mix(#f2a08e,#c4505a,.5+.5sin(12u+4sin(5v))),mix(#ffd0b4,#d9606a,.5+.5sin(60(x-z)+4sin(9z))),C(y,0))", { fine: [130, 120], rough: 0.22 }),
      part("liver", "Liver", 2, "(-.78+.76sin(pi v)^.75cos(u), D(-.06-.40sin(pi v)^.75sin(u)*(.75-.25cos(u)),.1), 1.36-(.38-.18cos(u)sin(pi v))cos(pi v))", "mix(#8a3324,#5e1f18,.5+.5sin(9x+3sin(7z))sin(8z))", { fine: [110, 60], rough: 0.2 }),
      part("bile", "Gall bladder", 2, "(-.72+.10sin(pi v)cos(u), -.30+.10sin(pi v)sin(u), .98-.17cos(pi v)*(1.1-.2v))", "mix(#5fae4a,#2f7a3a,.5+.5sin(5v))", { fine: [36, 26], rough: 0.12 }),
      part("bileduct", "Bile duct", 2, pipe(DUCT, ".026"), "#4f9a45", { fine: [16, 50], rough: 0.2 }),
      part("gatering", "Ring of muscle", 1, pipe(STOMACH, "(.091-.032sin(pi(v-.92)/.08))"), "mix(#d9606a,#f0a08e,.5+.5sin(12u))", { range: ["0", "2pi", ".92", "1"], fine: [50, 16], rough: 0.25 }),
      part("bilehole", "Where bile comes in", 3, `(${side((v) => on(BEND, v), 0.42, [0, -1, 0], 0.088).map((c, k) => n(c) + ["+.030sin(pi v)cos(u)", "+.022sin(pi v)sin(u)", "+.030cos(pi v)"][k]).join(", ")})`, "mix(#7fae3a,#d8c04a,.5+.5sin(3u)sin(9v))", { fine: [24, 18], rough: 0.2 }),
      part("pancreas", "Pancreas", 2, "(-.32+1.15v+.05cos(u), .52+(.09+.02sin(40v)sin(3u))sin(pi v)^.4sin(u), .52+.22v+(.10+.02sin(40v)sin(3u))sin(pi v)^.4cos(u))", "mix(#ffd27a,#e39a3c,.5+.5sin(40v)sin(3u))", { fine: [40, 110], rough: 0.35 }),
      part("duodenum", "First bend", 3, pipe(BEND, "(.092+.012v)"), "mix(#f0a99a,#c8646c,.5+.5sin(5u)sin(60v))", { fine: [40, 110], rough: 0.25 }),
      part("small", "Small intestine", 3, ring(".104").replaceAll("(w)", "(W(v))"), "mix(#f6b3a4,#cf6b74,.5+.5sin(5u+3sin(9v))sin(230v))", { fine: [40, 520], rough: 0.25 }),
      part("more", "More loops", 3, ring(".112").replaceAll("(w)", "(W(v))").replace(/^\((.*), (Y.*), (Z.*)\)$/, "((2i-1)1.12($1), .40+.22i+$2, .05-.10i+$3)"), "mix(#efa899,#c8626c,.5+.5sin(5u+3sin(9v))sin(230v))", { repeat: 2, fine: [24, 360], rough: 0.28 }),
      part("ileum", "Last piece", 3, pipe(ILEUM, "(.104-.022v)"), "mix(#f6b3a4,#cf6b74,.5+.5sin(5u)sin(30v))", { fine: [40, 50], rough: 0.25 }),
      part("large", "Large intestine", 4, `((1.12cos(T(v))J(T(v))+R(u,v)cos(u)A(T(v))/H(A(T(v)),B(T(v)))), -.05+R(u,v)sin(u), ${n(LOW)}+.92sin(T(v))J(T(v))+R(u,v)cos(u)B(T(v))/H(A(T(v)),B(T(v))))`, "mix(#c9756a,#f2b79a,abs(sin(34v))^.7)", { fine: [54, 380], rough: 0.28, holes: [[at(add(frame(JOIN), square(JOIN), -0.16)), ".085"]] }),
      part("appendix", "Appendix", 4, pipe([[-1.08, -0.05, -1.46], [-1.08, -0.12, -1.86], [-0.74, -0.18, -1.98], [-0.7, -0.2, -1.74]], "(.034sqrt(1.0001-v^8))"), "mix(#e2988a,#c26a66,.5+.5sin(30v))", { fine: [20, 50], rough: 0.3 }),
      part("rectum", "Rectum", 4, pipe(OUT, "(.165-.06v)"), "mix(#d98a78,#b4585a,.5+.5sin(24v))", { fine: [44, 60], rough: 0.28 }),
      part("villi", "Fingers", 5, `(X(P(i))+(.104-.040v)E(${seat},2.4i)+.0095V(v/2+.5)cos(u)E(${seat},2.4i+pi/2)+.0095V(v/2+.5)sin(u)K(P(i))/N(${seat}), Y(P(i))+(.104-.040v)G(${seat},2.4i)+.0095V(v/2+.5)cos(u)G(${seat},2.4i+pi/2)+.0095V(v/2+.5)sin(u)L(P(i))/N(${seat}), Z(P(i))+(.104-.040v)F(${seat},2.4i)+.0095V(v/2+.5)cos(u)F(${seat},2.4i+pi/2)+.0095V(v/2+.5)sin(u)M(P(i))/N(${seat}))`, "mix(#c84a5c,#ffc0b0,v)", { repeat: 230, fine: [10, 12], rough: 0.25 }),
      part("bitedrop", "Food in the gullet", 5, beads(GULLET, 0.034, 0.02), "hsv(48+40sin(2.4i),.7,.9)", { repeat: "n", fine: [28, 18], rough: 0.4 }),
      part("soupdrop", "Food in the stomach", 5, `(.72+.24sin(.5t+2.4i)*sin(1.7i+1), .16cos(.4t+1.9i)-.3c, .98+.22cos(.5t+2.4i)*sin(2.3i+.4)+.028cos(pi v))`.replace(/, /, "+.028sin(pi v)cos(u), ").replace("-.3c", "-.3c+.028sin(pi v)sin(u)"), "hsv(48+38sin(2.4i),.65,.85)", { repeat: "2n", fine: [24, 16], rough: 0.4 }),
      part("fooddrop", "Food going into the blood", 5, "(X(W(Q(i,t)))+.03sin(12.9i)+.010sin(pi v)cos(u), Y(W(Q(i,t)))+.03sin(7.7i)+.010sin(pi v)sin(u), Z(W(Q(i,t)))+.03sin(4.3i)+.010cos(pi v))", "mix(#ffe08a,#9ed86a,.5+.5sin(2.4i))", { repeat: "2n", fine: [20, 14], rough: 0.2 }),
    ],
    labels: tie([
      outer("mouth", "Mouth", 0, ".3, -.45, 3.33", 60, -20, 2, "Spit begins to turn starch into sugar. Chew bread for a minute, and it tastes sweet."),
      outer("glands", "Salivary gland", 0, `-.445, -.25, ${n(MOUTH[2] - 0.10)}`, -110, 0, 2.6, "It makes spit, about a litre a day in all."),
      outer("gullet", "Gullet", 0, at(side((v) => on(GULLET, v), 0.5, [0, -1, 0], 0.085)), 74, -10, 2.4, "Its proper name is the oesophagus. It is about 25 cm long. A mouthful takes about 8 seconds to go down."),
      outer("stomach", "Stomach", 1, ".95, -.32, 1.1", 86, -30, 2.4, "A strong bag of muscle. It can hold about a litre and a half."),
      outer("liver", "Liver", 2, "-1.1, -.35, 1.45", -60, -30, 2.2, "The largest organ inside you. It makes bile, cleans the blood and stores sugar."),
      outer("bile", "Gall bladder", 2, "-.74, -.40, .96", -120, 16, 2.8, "A small green bag under the liver. It stores bile until fatty food comes."),
      outer("pancreas", "Pancreas", 2, ".514, .473, .603", 150, 0, 2.8, "It also makes insulin, which controls the sugar in your blood."),
      outer("duodenum", "Duodenum", 3, at(side((v) => on(BEND, v), 0.3, [-0.3, -1, 0.2], 0.095)), -130, -8, 2.8, "The first 25 cm of the small intestine. Bile and the juice of the pancreas flow into it."),
      outer("small", "Small intestine", 3, ".55, -.1, -.65", 130, 10, 2.2, "Narrow, but very long. Nearly all the food is taken in here."),
      outer("large", "Ascending colon", 4, "-1.15, -.2, -.5", -90, -10, 2.2, "The large intestine starts here. It is up to 7 cm wide, but only about 1.5 metres long. Billions of helpful bacteria live in it."),
      outer("across", "Transverse colon", 4, `.35, -.25, ${n(LOW + 0.94)}`, 150, -26, 2.2, "The large intestine crosses the belly just under the stomach."),
      outer("appendix", "Appendix", 4, "-.90, -.19, -1.9", -100, 20, 3, "A thin blind tube, about as long as your finger. When it swells up, it has to be taken out."),
      outer("rectum", "Rectum", 4, at(side((v) => on(OUT, v), 0.7, [0.3, -1, 0], 0.123)), 90, 24, 2.6, "The last piece. It stores what is left until you go to the toilet."),
      go("tongue", "Tongue", add(MOUTH, [0, 0.06, -0.152]), add(MOUTH, [0, -0.2, 0.03]), "You are a bite of food. The tongue tastes you, turns you round and pushes you to the back.", add(MOUTH, [0, 0.10, -0.10])),
      go("teeth", "Teeth", add(MOUTH, [0.252, 0.014, -0.12]), add(MOUTH, [-0.08, -0.08, 0.02]), "The front teeth cut, and the back teeth grind. A grown-up has 28, and up to four wisdom teeth more.", add(MOUTH, [0.24, -0.12, -0.06])),
      go("uvula", "Uvula", [0, 0, MOUTH[2] + 0.17], add(MOUTH, [0, -0.12, 0]), "This little drop of flesh lifts when you swallow and helps to shut the way to the nose."),
      go("ingullet", "Gullet", side((v) => on(GULLET, v), 0.45, [1, 0, 0], 0.083), on(GULLET, 0.2), "Rings of muscle squeeze behind you and push you down, like toothpaste in a tube.", on(GULLET, 0.5)),
      go("instomach", "Stomach wall", side((v) => on(STOMACH, v), 0.55, [0, 1, -0.4], bulge(0.55)), on(STOMACH, 0.3), "The folds let the stomach stretch after a big meal. Its acid kills germs. A coat of slime protects the wall from it."),
      go("gate", "Pylorus", side((v) => on(STOMACH, v), 0.955, [0, 0, 1], 0.062), on(STOMACH, 0.74), "The way out of the stomach: a ring of muscle that lets the soup through a little at a time.", on(STOMACH, 0.96)),
      go("induo", "Where bile comes in", side((v) => on(BEND, v), 0.42, [0, -1, 0], 0.066), on(BEND, 0.18), "You are in the duodenum. Green bile and juice from the pancreas come in here. They break fat, protein and starch into pieces small enough for the blood.", on(BEND, 0.42)),
      go("villi", "Villi", side(loop, 0.42, [0, 1, 0], 0.08), loop(0.36), "Millions of tiny fingers. They make the wall far larger, so that it can take in more. Each has its own blood vessels.", loop(0.42)),
      go("ivalve", "End of the small intestine", side((v) => on(ILEUM, v), 0.8, [0, 0, 1], 0.086), on(ILEUM, 0.35), "The food is gone. A valve lets the rest through to the large intestine and keeps it from coming back.", on(ILEUM, 0.8)),
      go("cecum", "Large intestine", side(frame, JOIN + 0.09, [0, 1, 0], 0.2), frame(JOIN + 0.01), "What is left is mostly water and fibre. The appendix hangs just below here.", frame(JOIN + 0.12)),
      go("colon", "Colon", side(frame, 0.58, [0, 1, 0], 0.2), frame(0.5), "Its wall has pouches. It takes back the water, and bacteria make vitamins from the fibre.", frame(0.62)),
      go("end", "Rectum", side((v) => on(OUT, v), 0.75, [1, 0, 0], 0.12), on(OUT, 0.4), "The end. From the first bite to here takes one to three days.", on(OUT, 0.95)),
    ], "mouth:mouth glands:glands gullet:gullet stomach:stomach liver:liver bile:bile pancreas:pancreas duodenum:duodenum small:small large:large across:large appendix:appendix rectum:rectum tongue:tongue teeth:teeth uvula:uvula ingullet:gullet instomach:stomach gate:gatering induo:bilehole villi:villi ivalve:ileum cecum:large colon:large end:rectum"),
  };
}
