/* Six land animals: an elephant with her calf, a giraffe, a zebra, a lion, a panda and a tree frog.
   They face left, along -x, except the panda, who faces the reader. Necks, trunks and legs are pipes along a curve;
   four legs are one formula, repeated: copies 0 and 1 are in front, 2 and 3 behind. */
import { across, ball, group, part, R, S } from "./garden.js";
import { pipe, RING } from "./pipes.js";
const J = "J(i,k) = i - k floor(i/k)", M = "M(q) = q - floor(q)";
const hide = { stuff: "skin", rough: 0.7, bump: 0.35 };
const pair = { repeat: 2, scale: "1,1-2i,1" };
const eyes = (at, size, colour, more) => part("eye", "Eyes", 1, ball, colour, { repeat: 2, move: at, scale: `${size},${size},${size}`, stuff: "eye", rough: 0.05, bump: 0, fine: [40, 30], ...more });
const iris = (c) => `mix(#070708,${c},S(12(sqrt(x^2+z^2)-.55)))`;
// v goes from the ground up. Each foot stands a step before or behind its leg; `bend` pushes the back heel out.
const legs = (stage, { front, back, wide, top, r, step, bend }, colour, more) => part("leg", "Legs", stage,
  `(${front}+${(back - front).toFixed(2)}floor(i/2)+${step}(2J(i+floor(i/2),2)-1)(1-v)^1.3+${bend}floor(i/2)exp(-(5(v-.48))^2)+${r}(1.0001-v^9)^.5*cos(u), (${wide}-.10v^4)(2J(i,2)-1)+${r}(1.0001-v^9)^.5*sin(u), ${top}v)`, colour, { ...hide, repeat: 4, fine: [36, 80], ...more });
// the crest of a neck: where the ring of its pipe is highest, for hair i of so many
const crest = (points, r, count) => pipe(points, r).slice(1, -1).replace(/\bv\b/g, `(i/${count - 1})`).replace(/\bu\b/g, "pi");
const hairs = (x, z, long, wide) => `(${x}*${long}v-${z}*${wide}u(1-.6v), .02sin(5i)v, ${z}*${long}v+${x}*${wide}u(1-.6v))`;
const land = (stage, wide, deep, more = {}) => [
  part("grass", "Grass", stage, "(.040(1-v)u+(.5R(i)-.2)v^2, 0, (.20+.55R(7i)^2)v)", "hsv(62+38R(i),.62,.36+.42v)", { range: across, repeat: 420, move: `${wide}sqrt(R(5i))cos(2.4i),${deep}sqrt(R(5i))sin(2.4i),-.02`, turn: "0,0,360R(3i)", fine: [3, 8], rough: 0.6, thin: 0.4, ...more }),
  part("soil", "Ground", stage, `(${wide + 0.15}v cos(u), ${deep + 0.12}v sin(u), .05(1-v^2)-.04+.015sin(19v cos(u))sin(17v sin(u)))`, "mix(#8a6a35,#9aa648,.5+.4sin(23v cos(u))sin(19v sin(u)))", { fine: [80, 40], rough: 1, bump: 1.2 }),
];

export function elephant() {
  const b = { parent: "herd" };
  return {
    view: { size: 8.4, z: 2.0, yaw: -16, pitch: 6, zoom: 1, detail: "3" },
    vars: { h: [24, 0, 360, 1] },
    functions: [...RING, R, S, J, "B(v) = sin(pi v)^.60", "K(x,z) = .5+.5sin(31x+3sin(17z))sin(27z+3sin(13x))"].join("\n"),
    steps: [
      ["Shape the body", "$sin(pi v)^{.6}$ is rounder than a sine alone, so the body is full from end to end."],
      ["Reach with the trunk", "It has no bones, but about $40\\,000$ small bundles of muscle. It can lift a log or pick up one peanut."],
      ["Open the ears", "Press Run time. Warm blood runs through the thin ears, and flapping cools it."],
      ["Add tusks and legs", "Four legs are one formula. Copies $0$ and $1$ stand in front, $2$ and $3$ behind."],
      ["Bring the calf", "The whole elephant again, about half as large. A calf has no tusks yet. Slide $h$ for the dust on their skin."],
    ],
    nodes: [
      group("herd", "Elephants", 0, { repeat: 2, repeatFrom: 4, move: ".10i,-1.95i,0", scale: "1-.52i,1-.52i,1-.52i" }),
      part("body", "Body", 0, "(-1.75+3.6v, .92B(v)sin(u), 2.42+.16sin(pi v)-.22v^3+(1.02-.06v)B(v)cos(u))", "hsv(h,.14+.05K(3u,9v),.56+.10K(5u,11v)+.04cos(u))", { ...b, ...hide, fine: [120, 110], bump: 0.8 }),
      part("head", "Head", 0, "(-2.02+.66cos(u)sin(pi v), .60sin(u)sin(pi v)(1+.10sin(pi v)^4), 3.02-.80cos(pi v))", "hsv(h,.14+.05K(3u,7v),.58+.10K(5u,9v))", { ...b, ...hide, fine: [90, 70], bump: 0.8 }),
      part("trunk", "Trunk", 1, pipe([[-2.28, 0, 2.95], [-3.35, 0, 2.55], [-2.55, 0, 0.55], [-3.45, 0, 0.72]], "(.115+.30(1-v)^1.5+.012sin(150v))"), "hsv(h,.15+.05sin(150v),.57+.06sin(150v)+.05cos(3u))", { ...b, ...hide, fine: [50, 260], bump: 0.4 }),
      part("tip", "Tip of the trunk", 1, "(-3.40-.05+.03v, .112v cos(u), .73+.112v sin(u))", "hsv(8,.35,.50)", { ...b, fine: [24, 6], rough: 0.6 }),
      eyes("-2.42,.90i-.45,3.12", ".062", iris("#8a5a26"), b),
      part("lid", "Eyelids", 1, ball, "hsv(h,.18,.46)", { ...b, repeat: 2, move: "-2.39,.86i-.43,3.155", scale: ".105,.085,.075", ...hide, fine: [24, 18] }),
      group("side", "Ears", 2, { ...b, ...pair }),
      part("ear", "Ear", 2, "(-1.78+.62(1+v cos(u))(1-.12sin(u)), -.46-(.30+.13sin(1.6t))(1+v cos(u))-.045sin(5u)v^3-.10v^6, 3.02+.98v sin(u)-.16v cos(u)-.10v^2sin(u)^2)", "hsv(h-5-4sin(9u)*v,.205+.044sin(9u)*v,.62+.032sin(9u)*v)", { parent: "side", ...hide, fine: [110, 40], thin: 0.25, bump: 0.6 }),
      group("ivory", "Tusks", 3, pair),
      part("tusk", "Tusk", 3, pipe([[-2.3, -0.3, 2.62], [-2.6, -0.5, 1.95], [-3.2, -0.52, 1.75], [-3.55, -0.36, 2.2]], "(.10(1.001-v)^.45)"), "mix(#d9c08f,#fffaf0,S(3v))", { parent: "ivory", fine: [28, 60], rough: 0.25, bump: 0.05 }),
      legs(3, { front: -1.05, back: 1.2, wide: 0.50, top: 2.1, r: "(.32+.12v^3+.05S(1-9v)-.03sin(pi v))", step: 0.30, bend: 0.06 }, "hsv(h,.15+.05K(3u,9v),.52+.10K(5u,15v)-.12S(1-6v))", { ...b, bump: 0.8 }),
      part("nail", "Toenails", 3, ball, "#d8ccb8", { ...b, repeat: 16, move: "-1.05+2.25floor(i/8)+.30(2J(floor(i/4)+floor(i/8),2)-1)-.36cos(.55(J(i,4)-1.5)),.50(2J(floor(i/4),2)-1)+.36sin(.55(J(i,4)-1.5)),.10", scale: ".045,.075,.085", turn: "0,0,-31(J(i,4)-1.5)", fine: [18, 14], rough: 0.4 }),
      part("tail", "Tail", 3, pipe([[1.55, 0, 2.5], [2.3, 0, 2.6], [1.95, 0, 1.8], [2.2, 0, 1.25]], "(.035+.05(1-v)^2)"), "hsv(h,.16,.5)", { ...b, ...hide, fine: [16, 40] }),
      part("tuft", "Tail hair", 3, "(.02(1-v)u+.10sin(2.4i)v, .10cos(2.4i)v, -.42v)", "#2b2522", { ...b, range: across, repeat: 14, move: "2.19,0,1.30", fine: [3, 8], rough: 0.8 }),
      ...land(4, 3.6, 2.5),
    ],
  };
}

export function giraffe() {
  const NECK = [[-0.5, 0, 2.95], [-1.05, 0, 3.55], [-1.1, 0, 4.5], [-1.62, 0, 5.25]];
  const net = (q, w) => `mix(#f3dfb4,mix(#a4581f,#c67a34,R(floor(${w})+7floor(${q}+.5floor(${w})))),S(11min(min(M(${w}),1-M(${w})),min(M(${q}+.5floor(${w})),1-M(${q}+.5floor(${w}))))-.75))`;
  return {
    view: { size: 7.4, z: 2.95, yaw: -10, pitch: 4, zoom: 1, detail: "3" },
    vars: { n: [6, 3, 10, 1] },
    functions: [...RING, R, S, J, M, "B(v) = sin(pi v)^.55"].join("\n"),
    steps: [
      ["A short body on a slope", "The back runs down from the shoulders to the tail."],
      ["Raise the neck", "It is about $2$ metres long, yet it has $7$ bones, just as yours does. Each one is very long."],
      ["Paint the net", "Cut the skin into rows of tiles, move every second row by half a tile, and bend the lines with $sin$. No two giraffes have the same net. Slide $n$."],
      ["Stand up", "Long legs, with the ankle where you expect a knee."],
      ["Give it lunch", "Acacia leaves grow between thorns. The dark tongue is nearly half a metre long and does not mind."],
    ],
    nodes: [
      part("body", "Body", 0, "(-.95+2.25v, .50B(v)sin(u), 3.02-.62v^1.5+(.62-.06v)B(v)cos(u))", net("(2n)u/6.28319", "4.2v+.22sin(3u)+.4"), { ...hide, fine: [160, 120] }),
      part("neck", "Neck", 1, pipe(NECK, "(.155+.30(1-v)^2.2)*S(9v+.02)^.5"), net("n u/6.28319", "7v+.20sin(2u)"), { ...hide, fine: [140, 200] }),
      part("head", "Head", 1, pipe([[-1.42, 0, 5.32], [-1.72, 0, 5.42], [-2.05, 0, 5.2], [-2.42, 0, 4.94]], "((.215-.24v+.17v^2)S(9v+.35)^.5*(1.0001-v^9)^.5)"), "mix(mix(#c07a3a,#f0d9ad,S(1.6v+.35sin(u)-.2)),#6b4a35,S(9v-8))", { ...hide, fine: [60, 80] }),
      eyes("-1.73,.33i-.165,5.36", ".052", iris("#3a2414"), {}),
      part("horn", "Horns", 1, "(.10v+(.042+.028S(9v-6.5)*sqrt(S(5-4.99v)))cos(u)S(9-8.99v), (.042+.028S(9v-6.5))sin(u)S(9-8.99v), .34v)", "mix(#c98f52,#2a1c16,S(9v-6))", { ...hide, repeat: 2, move: "-1.52,.18i-.09,5.42", turn: "14-28i,0,0", fine: [24, 24] }),
      part("ear", "Ears", 1, "(.34v, .085sin(pi v^.7)u, .05u^2)", "mix(#d99a5a,#f6e2c0,1-abs(u))", { range: across, repeat: 2, move: "-1.44,.26i-.13,5.36", turn: "0,-18,-62+124i", fine: [14, 16], rough: 0.7 }),
      part("nose", "Nostrils", 1, ball, "#3a2620", { repeat: 2, move: "-2.35,.13i-.065,5.03", scale: ".032,.016,.018", fine: [14, 10] }),
      part("mane", "Mane", 1, hairs(".88", ".47", "(.13)", ".026"), "mix(#a85a28,#5a2c16,v)", { range: across, repeat: 110, move: crest(NECK, "(.14+.30(1-v)^2.2)", 110), fine: [3, 6], rough: 0.8 }),
      legs(3, { front: -0.62, back: 0.95, wide: 0.24, top: 2.75, r: "(.080+.030exp(-(15(v-.47))^2)+.17v^5+.045S(1-14v))", step: 0.22, bend: 0.13 }, `mix(${net("4u/6.28319", "6v+.15sin(2u)")},mix(#3a2a22,#f3dfb4,S(24v-1)),S(3.4-6v))`),
      part("tail", "Tail", 3, pipe([[1.2, 0, 2.55], [1.55, 0, 2.4], [1.35, 0, 1.9], [1.45, 0, 1.5]], "(.022+.035(1-v)^2)"), "#c98f52", { ...hide, fine: [12, 30] }),
      part("tuft", "Tail hair", 3, "(.02(1-v)u+.08sin(2.4i)v, .08cos(2.4i)v, -.50v)", "#251a16", { range: across, repeat: 16, move: "1.45,0,1.55", fine: [3, 8], rough: 0.8 }),
      part("trunk", "Acacia", 4, pipe([[-3.3, 0.35, 0], [-3.0, 0.3, 1.6], [-3.75, 0.3, 3.0], [-3.2, 0.3, 4.9]], "(.10+.08(1-v)^2+.012sin(5u+20v))"), "mix(#4d3626,#8c6a49,.5+.5sin(5u+40v))", { fine: [30, 80], rough: 0.9, bump: 1 }),
      part("bough", "Boughs", 4, "(1.05v+.02cos(u), .035(1-.6v)cos(u), .75v^.7+.035(1-.6v)sin(u))", "#6b4d35", { repeat: 7, move: "-3.35,.3,4.15+.05i", turn: "0,0,51.4i", fine: [10, 20], rough: 0.9 }),
      part("leaf", "Leaves", 4, "(.24v, .062sin(pi v)u, .03u^2)", "hsv(84+34R(3i),.66,.36+.36R(7i))", { range: across, repeat: 760, move: "-3.35+1.25sqrt(R(5i))cos(2.4i),.3+1.0sqrt(R(5i))sin(2.4i),5.0+.30R(9i)-.22R(5i)", turn: "50R(2i)-25,50R(4i)-25,360R(3i)", fine: [5, 6], rough: 0.5, thin: 0.5 }),
      ...land(4, 3.0, 1.35, { move: "3.4sqrt(R(5i))cos(2.4i)-.9,1.35sqrt(R(5i))sin(2.4i),-.02" }).map((p) => p.id === "soil" ? { ...p, move: "-.9,0,0", scale: "1.12,1,1" } : p),
    ],
  };
}

export function zebra() {
  const NECK = [[-0.72, 0, 1.95], [-1.15, 0, 2.3], [-1.35, 0, 2.7], [-1.72, 0, 3.05]];
  const bw = (q) => `mix(#17151a,#fbf7f0,S(4sin(${q})+.62))`;
  return {
    view: { size: 6.0, z: 1.75, yaw: -12, pitch: 6, zoom: 1, detail: "3" },
    vars: { n: [12, 6, 20, 1] },
    functions: [...RING, R, S, J, "B(v) = sin(pi v)^.55"].join("\n"),
    steps: [
      ["The shape of a small horse", "Body, neck and head are three pipes that run into each other."],
      ["Draw the stripes", "$sin(q)$ is above $0$ or below it: white or black. Slide $n$ for wider or thinner stripes."],
      ["Bend them", "On the hips they lean over, because $q$ also grows with the height. On the legs they become rings."],
      ["Mane and tail", "The mane stands up, and the stripes of the neck go on into it."],
      ["Out on the grass", "Why stripes? The best answer so far: biting flies find it hard to land on them."],
    ],
    nodes: [
      part("body", "Body", 0, "(-1.12+2.42v, .52B(v)sin(u), 1.95-.10sin(pi v)+(.60+.05cos(6.3v))B(v)cos(u))", bw("(2.6n)v+1.4sin(u)^2+3.4S(2.4v-1.25)(1-cos(u))"), { ...hide, fine: [160, 200] }),
      part("neck", "Neck", 0, pipe(NECK, "(.18+.30(1-v)^1.7)*S(9v+.02)^.5"), bw("(1.75n)v+.8cos(u)"), { ...hide, fine: [100, 140] }),
      part("head", "Head", 0, pipe([[-1.5, 0, 3.08], [-1.82, 0, 3.22], [-2.12, 0, 2.85], [-2.42, 0, 2.38]], "((.255-.22v+.13v^2)S(9v+.35)^.5*(1.0001-v^10)^.5)"), `mix(${bw("(2.2n)v+2.2cos(u)")},#241e20,S(9v-6.9))`, { ...hide, fine: [90, 140] }),
      eyes("-1.88,.40i-.20,2.98", ".058", iris("#2c1a10"), {}),
      part("nose", "Nostrils", 1, ball, "#050505", { repeat: 2, move: "-2.36,.20i-.10,2.50", scale: ".045,.022,.034", fine: [16, 12] }),
      part("ear", "Ears", 1, "(.40v, .095sin(pi v^.6)u, .10u^2)", "mix(mix(#d9b9a6,#fbf7f0,abs(u)),#17151a,S(9v-7)+S(12abs(u)-10.8))", { range: across, repeat: 2, move: "-1.60,.24i-.12,3.24", turn: "-14+28i,-104,0", fine: [20, 20], rough: 0.7 }),
      legs(2, { front: -0.72, back: 0.92, wide: 0.27, top: 1.75, r: "(.078+.028exp(-(15(v-.47))^2)+.20v^4.5+.035S(1-12v))", step: 0.24, bend: 0.11 }, `mix(#1b181b,${bw("(2.6n)v^1.15+.6sin(u)")},S(20v-1.4))`, { fine: [40, 130] }),
      part("mane", "Mane", 3, hairs(".68", ".73", "(.16+.14sin(pi i/139))", ".026"), "mix(#17151a,#fbf7f0,S(4sin((1.75n)(i/139)-.8)+.62)(1-S(9v-7.4)))", { range: across, repeat: 140, move: crest(NECK, "(.16+.30(1-v)^1.7)", 140), fine: [3, 14], rough: 0.8 }),
      part("tail", "Tail", 3, pipe([[1.2, 0, 2.1], [1.55, 0, 2.0], [1.42, 0, 1.5], [1.5, 0, 1.2]], "(.030+.035(1-v)^2)"), bw("60v"), { ...hide, fine: [14, 60] }),
      part("tuft", "Tail hair", 3, "(.02(1-v)u+.10sin(2.4i)v, .10cos(2.4i)v, -.62v)", "#1b181b", { range: across, repeat: 22, move: "1.49,0,1.26", fine: [3, 8], rough: 0.8 }),
      ...land(4, 2.6, 1.3),
    ],
  };
}

export function lion() {
  const f = { parent: "face" };
  const coat = "hsv(h+4sin(9u)sin(7v),.52,.82+.05sin(31u)sin(37v))", limb = (id, name, stage, points, r) => part(id, name, stage, pipe(points, r + "*S(9v+.02)^.5*(1.0001-v^9)^.5"), "hsv(h,.50,.84+.04sin(29u)sin(31v))", { ...hide, parent: "side", fine: [40, 60] });
  return {
    view: { size: 6.5, z: 1.35, yaw: -14, pitch: 8, zoom: 1, detail: "3" },
    vars: { h: [32, 0, 360, 1], n: [520, 60, 640, 1] },
    functions: [...RING, R, S, J, "B(v) = sin(pi v)^.55"].join("\n"),
    steps: [
      ["Lie down", "Lions rest about $20$ hours a day. The body is one long round form with the hips beside it."],
      ["Make the face", "A ball for the skull, two pads for the lips, and amber eyes with round pupils."],
      ["Grow the mane", "One lock, repeated. Copy $i$ is turned $137.5° i$, just like the petals of a dahlia. Slide $n$."],
      ["Lay down the paws", "The claws are pulled in, so they stay sharp."],
      ["Find some shade", "The mane shows how strong a lion is, and it protects the neck in a fight."],
    ],
    nodes: [
      part("body", "Body", 0, "(-1.35+3.15v, (.56+.06v)B(v)sin(u), .98-.24v+(.74-.12v)B(v)cos(u))", coat, { ...hide, fine: [110, 90] }),
      part("chest", "Chest", 0, ball, "hsv(h,.46,.86)", { ...hide, move: "-1.12,0,1.12", scale: ".62,.58,.88", fine: [70, 50] }),
      group("side", "Legs", 0, pair),
      part("hip", "Hips", 0, ball, coat, { ...hide, parent: "side", move: "1.18,-.42,.68", turn: "0,18,0", scale: ".74,.30,.60", fine: [70, 50] }),
      group("face", "Head", 1, { move: "-1.42,-.12,2.02", turn: "0,0,42" }),
      part("skull", "Skull", 1, ball, "hsv(h,.50,.86-.05sin(23u)sin(29v))", { ...hide, ...f, scale: ".50,.44,.47", fine: [80, 60] }),
      part("bridge", "Nose bridge", 1, pipe([[-0.3, 0, 0.16], [-0.5, 0, 0.12], [-0.66, 0, 0.02], [-0.78, 0, -0.06]], "(.17-.05v)"), "hsv(h,.50,.84)", { ...hide, ...f, fine: [40, 30] }),
      part("lip", "Lips", 1, ball, "mix(#fff3dc,#c79a62,S(8sin(9v)*sin(14u)-6.6))", { ...hide, ...f, repeat: 2, move: "-.66,.19i-.095,-.18", scale: ".19,.135,.13", fine: [40, 30] }),
      part("chin", "Chin", 1, ball, "#fff6e4", { ...hide, ...f, move: "-.58,0,-.31", scale: ".17,.15,.12", fine: [30, 24] }),
      part("nose", "Nose", 1, ball, "#6e3a34", { ...f, move: "-.81,0,-.055", scale: ".065,.105,.062", fine: [30, 24], rough: 0.35 }),
      eyes("-.415,.38i-.19,.10", ".080", "mix(#070708,mix(#e59a1c,#ffd257,S(3z)),S(12(sqrt(y^2+z^2)-.42)))", f),
      part("lid", "Eyelids", 1, ball, "hsv(h-6,.60,.42)", { ...f, repeat: 2, move: "-.395,.39i-.195,.122", scale: ".078,.105,.085", ...hide, fine: [30, 20] }),
      part("ear", "Ears", 1, ball, "hsv(h-10S(-3x-1.2),.55,.70-.48S(-3x-1.2))", { ...hide, ...f, repeat: 2, move: "-.12,.72i-.36,.46", turn: "-24+48i,0,0", scale: ".09,.17,.19", fine: [36, 24] }),
      part("whisker", "Whiskers", 1, "(.10v^2, .62v, .12v-.16v^2+.004sin(u))", "#fffaf0", { ...f, repeat: 10, move: "-.70,.24floor(i/5)-.12,-.16-.02J(i,5)", scale: "1,2floor(i/5)-1,1", turn: "(J(i,5)-2)*7(2floor(i/5)-1),0,0", fine: [3, 14] }),
      group("ruff", "Mane", 2, { ...f, move: ".02,0,-.02", turn: "0,-90,0" }),
      part("lock", "Locks", 2, "(.26+.86v, .150sin(pi(.12+.88v^.8))u, -.34v^2+.06sin(6v+i)+.05u^2)", "hsv(h-3-14sqrt(i/n)+7R(3i),.66+.14sqrt(i/n),(.84-.50sqrt(i/n)+.12R(7i))(1-.20abs(sin(5u)))(.62+.38v))", { parent: "ruff", range: across, repeat: "n", turn: "0,-(34-108sqrt((i+.5)/n)),137.508i", scale: ".70+.52sqrt(i/n)+.16R(5i),1,1", fine: [6, 14], rough: 0.7, thin: 0.15 }),
      part("bib", "Mane on the chest", 2, "(.10sin(3i)v-.16v, .115sin(pi(.12+.88v^.8))u, -.62v)", "hsv(h-9+7R(3i),.72,(.46+.20R(7i))(1-.2abs(sin(5u)))(.6+.4v))", { range: across, repeat: 120, move: "-1.14-.60cos(2.2R(5i)-1.1),.60sin(2.2R(5i)-1.1),1.98-.72R(9i)", turn: "0,0,57.3(1.1-2.2R(5i))", fine: [6, 10], rough: 0.7 }),
      limb("arm", "Front legs", 3, [[-0.85, -0.42, 0.85], [-1.0, -0.52, 0.1], [-1.7, -0.46, 0.22], [-2.3, -0.46, 0.17]], "(.175+.16(1-v)^3)"),
      limb("foot", "Back feet", 3, [[1.55, -0.72, 0.3], [1.1, -0.86, 0.1], [0.7, -0.84, 0.17], [0.38, -0.82, 0.16]], "(.15+.10(1-v)^2)"),
      part("paw", "Toes", 3, ball, "hsv(h,.44,.90)", { ...hide, parent: "side", repeat: 8, move: "-2.36+2.66floor(i/4)-.05S(1-abs(J(i,4)-1.5)),-.46-.36floor(i/4)+.098(J(i,4)-1.5),.115", scale: ".19,.068,.125", fine: [24, 18] }),
      part("tail", "Tail", 3, pipe([[1.65, 0, 0.6], [2.75, 0.1, 0.05], [2.7, -1.3, 0.08], [1.55, -1.3, 0.1]], "(.060-.012v)"), "hsv(h,.50,.82)", { ...hide, fine: [18, 70] }),
      part("tuft", "Tail tuft", 3, "(-.46v, .05sin(pi v^.6)u+.10sin(2.4i)v(1-v), .10cos(2.4i)v(1-v))", "hsv(h-12,.62,.30)", { range: across, repeat: 18, move: "1.60,-1.3,.11", fine: [4, 12], rough: 0.8 }),
      ...land(4, 3.0, 1.75, { repeat: 300, move: "3.0sqrt(.42+.58R(5i))cos(2.4i),1.75sqrt(.42+.58R(5i))abs(sin(2.4i)),-.02" }),
    ],
  };
}

export function panda() {
  const black = "mix(#17161b,#2e2c35,.5+.5sin(33u)sin(41v))", white = "mix(#efe9df,#fffdf8,.5+.5sin(33u)sin(41v))";
  const fur = { ...hide, rough: 0.9, bump: 0.9 };
  const limb = (id, name, stage, points, r) => part(id, name, stage, pipe(points, r), black, { ...fur, fine: [50, 70] });
  return {
    view: { size: 6.1, z: 1.85, yaw: 10, pitch: 6, zoom: 1, detail: "3" },
    vars: { h: [104, 0, 360, 1], n: [9, 2, 14, 1] },
    functions: [...RING, R, S, J, M].join("\n"),
    steps: [
      ["Sit down", "Two round forms, one over the other. A black band goes over the shoulders."],
      ["Draw the face", "The black patches round the eyes lean outwards by $28°$. They make the eyes look much bigger."],
      ["Arms and legs", "Each is a short, thick pipe with a rounded end."],
      ["Hold the bamboo", "A panda has a sixth finger, a wrist bone that works like a thumb. It eats for about $12$ hours a day."],
      ["Plant the grove", "One stem, repeated, with a ring at every joint. Slide $n$ for more, and $h$ for their colour."],
    ],
    nodes: [
      part("body", "Body", 0, ball, `mix(${white},${black},S(9(z+.30y-.42)))`, { ...fur, move: "0,.12,1.08", scale: "1.02,.88,1.12", fine: [110, 80] }),
      part("head", "Head", 1, "(cos(u)sin(pi v)(1+.10S(2cos(pi v))), sin(u)sin(pi v), -cos(pi v))", white, { ...fur, move: "0,-.22,2.52", scale: ".80,.70,.70", fine: [100, 70] }),
      part("muzzle", "Muzzle", 1, ball, white, { ...fur, move: "0,-.86,2.32", scale: ".31,.25,.22", fine: [50, 36] }),
      part("nose", "Nose", 1, ball, "#121115", { move: "0,-1.09,2.42", scale: ".115,.06,.075", rough: 0.25, bump: 0, fine: [36, 24] }),
      part("mouth", "Mouth", 1, "(.13sin(u), -1.095+.10sin(u)^2+.010cos(2pi v), 2.265+.05cos(2u)+.010sin(2pi v))", "#1b191d", { fine: [40, 8], rough: 0.5 }),
      part("ear", "Ears", 1, ball, black, { ...fur, repeat: 2, move: "1.18i-.59,-.12,3.08", scale: ".25,.13,.25", fine: [40, 30] }),
      part("patch", "Eye patches", 1, ball, black, { ...fur, repeat: 2, move: ".62i-.31,-.79,2.60", turn: "0,28-56i,0", scale: ".155,.115,.225", fine: [40, 30] }),
      eyes(".55i-.275,-.875,2.635", ".072", "mix(#060607,#5a3a22,S(9(sqrt(x^2+z^2)-.50)))", {}),
      part("shine", "Light in the eyes", 1, ball, "#ffffff", { repeat: 2, move: ".55i-.295,-.942,2.665", scale: ".016,.012,.016", glow: 1, fine: [12, 8] }),
      limb("arma", "Arm", 2, [[0.72, 0.0, 1.85], [1.45, -0.5, 1.35], [0.95, -1.15, 1.2], [0.42, -1.12, 1.72]], "(.26+.05sin(pi v))*(1.0001-v^12)^.5"),
      limb("armb", "Other arm", 2, [[-0.72, 0.0, 1.85], [-1.5, -0.5, 1.4], [-1.0, -1.15, 0.95], [-0.32, -1.08, 1.12]], "(.26+.05sin(pi v))*(1.0001-v^12)^.5"),
      part("leg", "Legs", 2, "((2i-1)(.52+.62v+.36S(20(1.0001-v))^.5*cos(u)), -.35-1.12v+.10sin(u), .42+.36S(20(1.0001-v))^.5*sin(u))", black, { ...fur, repeat: 2, fine: [50, 60] }),
      part("sole", "Feet", 2, ball, "mix(#17161b,#e2a29c,S(9(.40-sqrt(x^2+(z+.15)^2)))+S(14(.17-abs(sqrt(x^2+(z+.15)^2)-.72)))S(5z)S(5sin(7u)-.5))", { ...fur, repeat: 2, move: "2.28i-1.14,-1.47,.44", scale: ".37,.13,.40", fine: [70, 50] }),
      part("snack", "Bamboo", 3, "(1.45-1.95v+.052(1+.25exp(-(9sin(3pi v))^2))cos(u)*.55, -1.36+.052(1+.25exp(-(9sin(3pi v))^2))sin(u), 1.12+1.28v+.052cos(u)*.83)", "hsv(h-12,.58,.74-.25exp(-(9sin(3pi v))^2))", { fine: [20, 90], rough: 0.4 }),
      part("bite", "Leaves on it", 3, "(.62v, .085sin(pi v^.7)u, .05u^2-.16v^2)", "hsv(h+4R(i),.66,.52+.2v-.1exp(-14abs(u)))", { range: across, repeat: 7, move: "1.45-.16J(i,3),-1.36,1.12+.105J(i,3)", turn: "50i,20sin(3i),-70+42i", fine: [12, 18], rough: 0.4, thin: 0.5 }),
      part("stem", "Bamboo stems", 4, "((.105-.02v)(1+.13exp(-(12sin(7pi v))^2))cos(u), (.105-.02v)(1+.13exp(-(12sin(7pi v))^2))sin(u), 3.9v)", "hsv(h-14+14R(i),.60,(.62+.18R(3i))(1-.38exp(-(9sin(7pi v))^2)))", { repeat: "n", move: "-2.35+4.7M(.38197i+.06),1.15+.75R(3i),0", turn: "3sin(5i),4sin(3i),0", scale: "1,1,.86+.24R(7i)", fine: [24, 150], rough: 0.35 }),
      part("leaf", "Bamboo leaves", 4, "(.72v, .080sin(pi v^.7)u, .04u^2-.28v^2)", "hsv(h+16R(i)-6,.68,.40+.30R(5i)+.12v)", { range: across, repeat: "22n", move: "-2.35+4.7M(.38197J(i,n)+.06)+.18R(5i)-.09,1.15+.75R(3J(i,n)),1.3+2.4R(11i)", turn: "0,30R(2i)-10,360R(7i)", fine: [6, 10], rough: 0.4, thin: 0.5 }),
      part("soil", "Ground", 4, "(2.75v cos(u), .1+1.95v sin(u), -.02-.03v^8+.02sin(19v cos(u))sin(17v sin(u)))", "mix(#5f7a35,#93ad4c,.5+.4sin(23v cos(u))sin(19v sin(u)))", { fine: [80, 40], rough: 1, bump: 1.2 }),
    ],
  };
}

export function treefrog() {
  const limb = (id, name, stage, points, r, colour) => part(id, name, stage, pipe(points, r), colour, { ...wet, parent: "side", fine: [36, 60] });
  const wet = { rough: 0.22, bump: 0.12 };
  return {
    view: { size: 5.6, z: 1.2, yaw: -22, pitch: 14, zoom: 1, detail: "3" },
    vars: { h: [104, 0, 360, 1], c: [2, 0, 360, 1] },
    functions: [...RING, R, S, J, "B(v) = .62sin(pi v^.72)^.62", "D(v) = .44sin(pi v^.72)^.62",
      "A(u,v) = S(9cos(u)+1.2+5S(1.4-5v))", "C(u,v) = S(6cos(u)+4.6)S(5v-1)S(6-6v)", "Y(v) = S(5sin(24v)-2.6)", // the back, the flank, a yellow bar on it
    ].join("\n"),
    steps: [
      ["Make a smooth back", "The skin is always wet, because a frog also breathes through it."],
      ["Add the red eyes", "Asleep, the frog is all green. When something wakes it, it opens its red eyes, and the surprise gives it time to jump. Slide $c$."],
      ["Paint the sides", "Blue with yellow bars: $sin(24v)$ again. These colours are hidden while it sleeps."],
      ["Fold the legs", "Each back leg is three pipes. They open all at once in a jump."],
      ["Stick to the leaf", "The round pads on the orange toes hold on, even upside down."],
    ],
    nodes: [
      part("body", "Body", 0, "(-1.28+2.5v, B(v)sin(u), 1.52-.46v+.06sin(pi v)+D(v)cos(u)(.72+.28S(2cos(u)+1)))", "hsv(h A(u,v)+(1-A(u,v))(222-174Y(v)),.82A(u,v)+(1-A(u,v))(.10+.70C(u,v)),(.74+.06sin(9u)sin(17v))A(u,v)+(1-A(u,v))(1-.21C(u,v)(1-Y(v))))", { ...wet, fine: [140, 120] }),
      part("mouth", "Mouth", 0, "(-1.235+.62(1-cos(1.25(2v-1)))+.012cos(u), .60sin(1.25(2v-1)), 1.47+.012sin(u))", "hsv(h,.8,.34)", { fine: [8, 50], rough: 0.4 }),
      part("nose", "Nostrils", 0, ball, "#1d3a14", { repeat: 2, move: "-1.17,.20i-.10,1.66", scale: ".020,.020,.016", fine: [12, 8] }),
      eyes("-.72,.90i-.45,1.88", ".25", "hsv(c,.96,.92-.90S(14(.15-abs(x)-.16z^2)))", { fine: [70, 50] }),
      part("lid", "Eyelids", 1, "(1.06cos(u)sin(1.25v), 1.06sin(u)sin(1.25v), 1.06cos(1.25v))", "hsv(h,.82,.70)", { ...wet, repeat: 2, move: "-.70,.88i-.44,1.88", turn: "38-76i,0,0", scale: ".25,.25,.25", fine: [40, 16] }),
      group("side", "Legs", 3, pair),
      limb("arm", "Front legs", 3, [[-0.6, -0.42, 1.3], [-0.35, -1.05, 1.15], [-0.75, -1.0, 0.75], [-1.02, -0.88, 0.42]], "(.085+.05(1-v)^2-.02v)", "hsv(h+(27-h)S(5v-3.6),.83,.72+.28S(5v-3.6))"),
      limb("thigh", "Thighs", 3, [[0.9, -0.25, 1.05], [0.75, -0.7, 1.15], [0.35, -0.95, 1.3], [0.0, -1.05, 1.18]], "(.11+.085sin(pi v))", "hsv(222+(h-222)S(3cos(u-.6)+.8),.82,.78-.06S(3cos(u-.6)+.8))"),
      limb("shin", "Shins", 3, [[0.0, -1.05, 1.18], [0.35, -1.12, 1.12], [0.75, -1.05, 0.85], [1.0, -0.95, 0.58]], "(.10+.035sin(pi v)-.03v)", "hsv(h,.82,.72)"),
      limb("foot", "Feet", 3, [[1.0, -0.95, 0.58], [0.85, -1.0, 0.45], [0.6, -1.08, 0.42], [0.36, -1.15, 0.41]], "(.070-.02v)", "hsv(h+(27-h)S(3v),.83,.72+.28S(3v))"),
      part("toe", "Toes", 4, "(-(.40+.10floor(i/4)+.06sin(2.1J(i,4)))v, .030cos(u), .030sin(u)+.05sin(pi v))", "#ff8a2a", { ...wet, parent: "side", repeat: 8, move: "-1.02+1.38floor(i/4),-.88-.27floor(i/4),.40", turn: "0,0,-(J(i,4)-1.5)*32+14", fine: [12, 20] }),
      part("pad", "Toe pads", 4, ball, "#ff9d42", { ...wet, parent: "side", repeat: 8, move: "-1.02+1.38floor(i/4)-(.42+.10floor(i/4)+.06sin(2.1J(i,4)))cos(.5585(J(i,4)-1.5)-.2443),-.88-.27floor(i/4)+(.42+.10floor(i/4)+.06sin(2.1J(i,4)))sin(.5585(J(i,4)-1.5)-.2443),.395", scale: ".075,.075,.035", fine: [22, 14] }),
      part("leaf", "Leaf", 0, "(2.55-5.3v, 1.75sin(pi v^.85)^.75*u, .30+.10u^4-.75v^5-.025abs(sin(14pi(v+.10abs(u))))-.05exp(-30abs(u)))", "hsv(128-20exp(-22abs(u))-8abs(sin(14pi(v+.10abs(u)))),.70-.2exp(-22abs(u)),.30+.12abs(sin(14pi(v+.10abs(u))))+.25exp(-22abs(u)))", { range: across, fine: [90, 160], rough: 0.3, thin: 0.3, bump: 0.12 }),
      part("stalk", "Leaf stalk", 0, pipe([[2.5, 0, 0.27], [2.95, 0, 0.3], [2.6, 0, -0.5], [2.5, 0, -1.0]], "(.055+.03v)"), "hsv(100,.55,.45)", { fine: [16, 30], rough: 0.5 }),
      part("drop", "Dew", 4, ball, "#e6fbff", { repeat: 16, move: "1.9-3.6R(3i),(2J(i,2)-1)(.35+.75R(5i))*S(9-9R(3i)),.31+.10(.35+.40R(5i))^4", scale: ".03+.05R(7i),.03+.05R(7i),.02+.03R(7i)", rough: 0.03, thin: 0.6, bump: 0, fine: [20, 12] }),
    ],
  };
}
