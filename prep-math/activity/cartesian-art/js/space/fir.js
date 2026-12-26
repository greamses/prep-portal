/* A Christmas tree close to a real one: needles on twigs, twigs on a branch, one branch repeated in
   rings up the trunk. As everywhere in the 3D graph, each part is an equation that can be edited.
   A needle is told apart by i: its twig is floor(i/48), and R turns i into a number from 0 to 1. */
const ball = "(cos(u) sin(pi v), sin(u) sin(pi v), -cos(pi v))";
const box = "(B(cos(u)) B(sin(pi v)), B(sin(u)) B(sin(pi v)), -B(cos(pi v)))";
const glass = { metal: 0.85, rough: 0.16, bump: 0 };
const gilt = { metal: 1, rough: 0.28, bump: 0.05 };
const turn = ["0", "2pi", "0", "1"];
const group = (id, name, stage, more) => ({ id, name, stage, ...more });
const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, ...more });

export function fir() {
  const branch = { parent: "limb" };
  const T = "floor(i/48)";
  const nodes = [
    part("taper", "Taper", 0, "((1-v) cos(u), (1-v) sin(u), v)", "mix(#123a22,#3f8147,v)", { move: "0,0,.8", scale: "b,b,4.1", until: 0 }),
    group("tiers", "Tiers", 1, { repeat: 18, repeatFrom: 2, move: "0,0,1.02+.21i", turn: "0,0,137.5i" }),
    group("limb", "Branches", 1, {
      parent: "tiers", repeat: 12, repeatFrom: 2, turn: "9sin(5i), 3+13sin(7i), 30i+7sin(3i)", scale: "1+.09sin(11i), 1+.12sin(4i), 1",
    }),
    part("fan", "Needles", 1,
      `(P(${T}) + cos(A(${T}))(L(${T})R(i) + N(i)v) - sin(A(${T}))N(i)v cos(F(i)), ` +
      `cos(pi ${T})(sin(A(${T}))(L(${T})R(i) + N(i)v) + cos(A(${T}))N(i)v cos(F(i))) + .0065(1-v^3)cos(u), ` +
      `H(P(${T})) - .07R(i)^2 + N(i)v sin(F(i)) + .0065(1-v^3)sin(u))`,
      "hsv(128-34R(i)^2+10R(3.1i), .62-.1v, .20+.16R(5.3i)+.16R(i)^3+.08v)",
      { ...branch, repeatFrom: 2, strands: 864, fine: [3, 3], range: turn, rough: 0.55, thin: 0.3, bump: 0 }),
    part("twig", "Twigs", 1,
      "(P(i) + cos(A(i))L(i)v + .008cos(u), cos(pi i)sin(A(i))L(i)v + .008sin(u), H(P(i)) - .07v^2 + .008sin(u))",
      "#4a3420", { ...branch, strands: 20, fine: [4, 5], range: turn, rough: 0.9 }),
    part("stalk", "Branch", 1, "(v, .026(1.1-v)cos(u), H(v) + .026(1.1-v)sin(u))", "mix(#3b2818,#5d4429,v)", { ...branch, fine: [8, 14], rough: 0.95, bump: 0.6 }),
    // under the needles: it closes the gaps, and is the branch where needles are too fine to draw
    part("spray", "Spray", 1, "(.1+.9v, Q(v)cos(u), H(.1+.9v) - .035 + .02sin(u) - .25Q(v)^2*cos(u)^2)", "hsv(130-12v, .6, .13+.1v)", { ...branch, rough: 0.9, bump: 0.3 }),
    part("trunk", "Trunk", 3, "((.15-.12v+.05(1-v)^9)(1+.07sin(9u+3sin(11v))+.05sin(17u-14v))cos(u), (.15-.12v+.05(1-v)^9)(1+.07sin(9u+3sin(11v))+.05sin(17u-14v))sin(u), 4.75v)",
      "mix(#2c1d12,#6b4d31,.5+.5sin(9u+3sin(11v))sin(40v+4sin(5u)))", { fine: [90, 120], rough: 0.95, bump: 0.8 }),
    part("leader", "Top shoot", 3,
      "((.02+.13R(3i)v)cos(2.4i)+.0065(1-v^3)cos(u), (.02+.13R(3i)v)sin(2.4i)+.0065(1-v^3)sin(u), 4.25+.52R(i)+.07v)",
      "hsv(120-24R(i),.6,.24+.2R(5i)+.08v)", { strands: 900, fine: [3, 3], range: turn, rough: 0.55, thin: 0.3, bump: 0 }),
    part("shade", "Shade inside", 3, "(.3b(1-v)cos(u), .3b(1-v)sin(u), .95+3.6v)", "#16301a", { rough: 1, bump: 0 }),
    ...[["Ruby", "#b3101f"], ["Gold", "#d79a2b"], ["Ice", "#a9c9d6"]].flatMap(([name, color], k) => [
      group("hang" + k, name + " ornaments", 3, {
        repeat: 13, move: `K(3i+${k})cos(2.4(3i+${k})), K(3i+${k})sin(2.4(3i+${k})), Z(3i+${k})`, scale: "1-.018i,1-.018i,1-.018i",
      }),
      part("orb" + k, name, 3, ball, color, { parent: "hang" + k, scale: ".125,.125,.125", ...glass, ...(k === 1 && { rough: 0.3 }) }),
      part("cap" + k, name + " cap", 3, "(.034cos(u), .034sin(u), .115+.045v)", "#c9a24b", { parent: "hang" + k, fine: [16, 3], ...gilt }),
    ]),
    part("lights", "Fairy lights", 3, "(G(i/150)cos(47i/150)+.017cos(u)sin(pi v), G(i/150)sin(47i/150)+.017sin(u)sin(pi v), 1+3.85i/150-.024cos(pi v))", "#ffae3d", {
      strands: 150, fine: [8, 6], range: turn, glow: 0.7, rough: 0.4, bump: 0,
    }),
    part("star", "Five-point star", 4, "(S(u) sin(pi v) sin(u), .26cos(pi v), S(u) sin(pi v) cos(u))", "mix(#c98a1c,#ffdf7a,.5+.5z)", {
      move: "0,0,5.02", scale: ".42,.42,.42", turn: "0,0,20", glow: 0.18, fine: [160, 48], ...gilt,
    }),
    part("skirt", "Velvet skirt", 5, "((.16+1.42v)cos(u), (.16+1.42v)sin(u), .13(1-v)^2+.035+.03v sin(11u+2sin(3u))+.015v sin(23u))", "#8e0c17", {
      stuff: "cloth", rough: 0.92, fine: [220, 40],
    }),
    part("trim", "Skirt trim", 5, "((1.58+.075cos(2pi v))cos(u), (1.58+.075cos(2pi v))sin(u), .06+.03sin(11u+2sin(3u))+.055sin(2pi v))", "#f3eadb", {
      stuff: "fleece", rough: 1, fine: [220, 14],
    }),
    group("presents", "Gifts", 5, {
      repeat: 5, move: "(1.12+.12sin(4i))cos(1.257i-1.2), (1.12+.12sin(4i))sin(1.257i-1.2), .36+.07sin(5i)", turn: "0,0,72i+25sin(3i)", scale: "1+.2sin(7i),1+.15sin(2i),1+.2sin(5i)",
    }),
    part("parcel", "Parcel", 5, box, "mix(#1d4d38,#efe3cb,.5+.5sin(13x+13z))", { parent: "presents", scale: ".33,.28,.27", rough: 0.42, bump: 0.05, fine: [96, 64] }),
    part("wrap", "Ribbon", 5, box, "#b3101f", { parent: "presents", scale: ".055,.285,.275", rough: 0.3, bump: 0, fine: [64, 48] }),
    part("cross", "Cross ribbon", 5, box, "#b3101f", { parent: "presents", scale: ".335,.05,.276", rough: 0.3, bump: 0, fine: [64, 48] }),
    part("bow", "Bow", 5, "(.2abs(cos(u))^.7*sign(cos(u))(1+.25cos(2u)), .1(v-.5), .27+.1abs(sin(2u))^.8)", "#c21525", {
      parent: "presents", repeat: 2, turn: "0,0,70i+25", rough: 0.3, bump: 0, fine: [80, 6],
    }),
  ];
  // higher tiers are shorter, and reach up instead of hanging
  nodes.find((n) => n.id === "tiers").scale = "b(1-.05i), b(.95-.043i), 1.35-.035i";
  return {
    view: { size: 6.6, z: 2.7, yaw: 20, pitch: 8, zoom: 1, detail: "3" },
    vars: { b: [1.92, 1.5, 2.4, 0.01] },
    functions: [
      "R(q) = sin(3.88322q + 1)*4375.8 - floor(sin(3.88322q + 1)*4375.8)",
      "P(q) = .13 + .86(floor(q/2) + .5)/10",
      "A(q) = 1.05 - .8P(q)",
      "L(q) = .38(1 - P(q))^.75 + .10",
      "H(p) = .10p - .42p^2 + .34p^4",
      "N(q) = .055 + .03R(7.7q)",
      "F(q) = pi(1.4R(1.7q + .3) - .2)",
      "Z(q) = .9 + 3.45(q + .5)/39",
      "K(q) = b(.9 - .75(q + .5)/39) + .02",
      "G(q) = b(.93 - .8q) + .04sin(60q)",
      "Q(q) = .3q^.45*(1 - q^3)*(1 + .3sin(38q))",
      "B(q) = sign(q) abs(q)^.12",
      "W(q) = abs(q - 2pi/5 * floor(5q/(2pi)+.5))",
      "S(q) = 1/(cos(W(q)) + 2.25sin(W(q)))",
    ].join("\n"),
    steps: [
      ["Start with a cone", "As $v$ grows, the radius shrinks. It is the outline the whole tree will fill."],
      ["Grow one branch", "One needle is drawn 864 times. $R(i)$ says where on its twig needle $i$ sits, and $H(p)$ makes the branch hang, then lift."],
      ["Repeat in rings", "12 branches turn $30°$ apart, and each ring turns by $137.5°$. Change $b$ to vary their reach."],
      ["Hang the ornaments", "Each bauble stands $2.4$ radians round from the last. The lights climb a spiral."],
      ["Top with a star", "$S(u)$ repeats every fifth of a turn. Change the gold blend or the glow."],
      ["Wrap the gifts", "The function $B(q)$ rounds a sphere into a box. Try a different power in its line."],
    ],
    nodes,
  };
}
