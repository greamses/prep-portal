import { realistic } from "./realistic.js";

// Every lesson uses exactly the same editable patches and transforms as a new drawing.
// Coordinates have z up. Surface angles are radians, pose controls are degrees.
export const cone = "F(u,v) = ((1-v) cos(u), (1-v) sin(u), 2v)";
const sphere = "(cos(u) sin(pi v), sin(u) sin(pi v), -cos(pi v))";
const cylinder = "(cos(u), sin(u), v)";
const box = "(B(cos(u)) B(sin(pi v)), B(sin(u)) B(sin(pi v)), -B(cos(pi v)))";
const boxFunction = "B(q) = sign(q) abs(q)^0.22";
const gold = "#f9b52c",
  red = "#ca263e",
  wool = "#fff5df",
  dark = "#352339";
const shiny = { metal: 0.78, rough: 0.18 };
const part = (id, name, stage, eq, color, move, scale, more = {}) => ({
  id,
  name,
  stage,
  eq,
  color,
  ...(move && { move }),
  ...(scale && { scale }),
  ...more,
});
const ball = (id, name, stage, color, move, scale, more) => part(id, name, stage, sphere, color, move, scale, more);
const group = (id, name, stage, more) => ({ id, name, stage, ...more });

function starter() {
  return {
    view: { size: 3.6, z: 1, yaw: 26, pitch: 20, zoom: 1 },
    vars: { r: [1, 0.2, 2, 0.05], h: [2, 0.2, 4, 0.05] },
    steps: [["A tapered surface", "Turn the cone. Change $r$ for radius and $h$ for height. The tip is at $v = 1$."]],
    functions: "",
    nodes: [part("cone", "Cone", 0, cone, "mix(#14649d, #63e6bf, v)", null, "r, r, h/2")],
  };
}

function tree() {
  const branch = "(v, .39(1-v^4)cos(u), .22(1-v^3)sin(u) + .26 - .71v + .25v^4)";
  const needles = "hsv(164 - 16v, .81, .34 + .29v + .035cos(8u + 17v))";
  const nodes = [
    part("taper", "Taper", 0, "((1-v) cos(u), (1-v) sin(u), v)", "mix(#105045, #38a77c, v)", "0,0,.8", ".93,.93,3.78"),
    group("tiers", "Tiers", 1, {
      repeat: 5,
      repeatFrom: 2,
      move: "0,0,1.31 + .66i",
      turn: "0,0,13i",
      scale: "b-.33i, b-.33i, 1.65-.15i",
    }),
    part("fan", "Branch", 1, branch, needles, null, null, {
      parent: "tiers",
      repeat: 12,
      repeatFrom: 2,
      turn: "0,0,30i",
    }),
    part("trunk", "Trunk", 3, cylinder, "hsv(25, 0.55, 0.3 + 0.08 sin(60z + 900x))", "0,0,0", ".24,.24,1.3"),
    group("baubles", "Ornaments", 3, { repeat: 4, move: "0,0,.84+.7i", turn: "0,0,13i", scale: "b-.33i,b-.33i,1" }),
    ...["#ff4962", gold, "#68dafa"].map((color, i) =>
      ball(
        "orb" + i,
        ["Ruby", "Gold", "Ice"][i],
        3,
        color,
        ".97cos(" + i + "pi/6 + i*pi/2),.97sin(" + i + "pi/6 + i*pi/2),0",
        ".072,.072,.125",
        { parent: "baubles", repeat: 4, ...shiny },
      ),
    ),
    part(
      "star",
      "Five-point star",
      4,
      "(S(u) sin(pi v) sin(u), .32cos(pi v), S(u) sin(pi v) cos(u))",
      "mix(#f39816,#ffe565,.5+.5z)",
      "0,0,4.76",
      ".55,.55,.55",
      { turn: "0,0,20", glow: 0.22, ...shiny },
    ),
    group("presents", "Gifts", 5, { repeat: 3, move: "1.2cos(i*2.09-1),1.2sin(i*2.09-1),.31", turn: "0,0,120i+12" }),
    part("parcel", "Parcel", 5, box, red, null, ".43,.36,.3", { parent: "presents" }),
    part("wrap", "Ribbon", 5, box, gold, null, ".075,.366,.31", { parent: "presents", ...shiny }),
    part("cross", "Cross ribbon", 5, box, gold, null, ".44,.06,.315", { parent: "presents", ...shiny }),
  ];
  return {
    view: { size: 6.55, z: 2.55, yaw: 20, pitch: 11, zoom: 1 },
    vars: { b: [1.92, 1.5, 2.4, 0.01] },
    functions: boxFunction + "\nW(q) = abs(q - 2pi/5 * floor(5q/(2pi)+.5))\nS(q) = 1/(cos(W(q)) + 2.25sin(W(q)))",
    steps: [
      ["Start with a cone", "As $v$ grows, the radius shrinks. Edit the taper to change the silhouette."],
      ["Shape a branch", "Try changing the $v^4$ term. The branch bends down, then curls up at the tip."],
      [
        "Repeat in rings",
        "12 branches turn $30°$ apart. Each higher tier shrinks and twists. Change $b$ to vary their reach.",
      ],
      ["Hang ornaments", "Use $i$ for the copy number. Compare the textured bark with the reflective baubles."],
      ["Top with a star", "$S(u)$ repeats every fifth of a turn. Change the gold blend or the glow."],
      ["Wrap the gifts", "The function $B(q)$ rounds a sphere into a box. Try a different power in its line."],
    ],
    nodes,
  };
}

function santa() {
  const face = { parent: "head" },
    arm = { parent: "arms" },
    body = { parent: "body" };
  const fabric = "hsv(354, .84, .77 + .055cos(12u + 4v))";
  const skin = "mix(#ffca9b,#f36b61,exp(-22((abs(x)-.52)^2+(z+.05)^2))*max(0,-y))";
  const nodes = [
    group("head", "Head pivot", 0, { move: "0,0,3.72", turn: "0,0,a" }),
    ball("sphere", "Starting sphere", 0, "#ffc798", null, null, { ...face, until: 0 }),
    part(
      "skin",
      "Cheeks",
      1,
      "((1+.12sin(2pi v)) cos(u) sin(pi v), .9sin(u) sin(pi v), -cos(pi v))",
      skin,
      null,
      ".88,.9,.91",
      face,
    ),
    group("sides", "Mirror left and right", 1, { ...face, repeat: 2, scale: "1-2i,1,1" }),
    ball("ear", "Ear", 1, "#ffac84", ".88,0,-.05", ".19,.14,.25", { parent: "sides" }),
    ball("eye", "Eye", 1, dark, ".31,-.764,.065", ".065,.056,.093", { parent: "sides", rough: 0.15 }),
    ball("spark", "Eye highlight", 1, wool, ".325,-.81,.1", ".021,.019,.022", { parent: "sides" }),
    ball("brow", "Eyebrow", 1, wool, ".335,-.735,.24", ".154,.057,.046", { parent: "sides", turn: "0,14,0" }),
    ball("nose", "Nose", 1, "#fa8263", "0,-.856,-.109", ".193,.19,.147", face),
    ball("chin", "Beard base", 2, wool, "0,-.405,-.51", ".856,.55,.63", face),
    group("locks", "Strand pivots", 2, {
      ...face,
      repeat: 11,
      move: "(i-5)*.141, -1.035+.016(i-5)^2, -.33+.009(i-5)^2",
      turn: "0, (5-i)*4, (i-5)*12",
      scale: "1,1,1.12-.025(i-5)^2",
    }),
    part(
      "lock",
      "Tapered curl",
      2,
      "(.119(1-v^3)abs(sin(pi v))^.3*cos(u)+C(v), .128(1-v^3)abs(sin(pi v))^.3*sin(u)+.22v^2, -v)",
      "mix(#e7d9ca,#fffdf4, .5+.5cos(3u+7v))",
      null,
      null,
      { parent: "locks" },
    ),
    ball("moustache", "Moustache", 2, "#fff9e9", ".235,-1,-.275", ".3,.132,.111", { parent: "sides", turn: "0,14,0" }),
    part(
      "hat",
      "Bending hat",
      3,
      "((1-v)cos(u)+.98v^2, .92(1-v)sin(u), 1.75v-.96v^4)",
      fabric,
      "0,0,.401",
      ".948,.948,1",
      face,
    ),
    ball("trim", "Hat trim", 3, wool, "0,0,.44", "1,.91,.23", face),
    ball("pom", "Pom-pom", 3, wool, "1,0,1.16", ".245,.245,.25", face),
    group("body", "Torso", 4, {}),
    part(
      "coat",
      "Pleated coat",
      4,
      "(D(u,v)cos(u), .83D(u,v)sin(u), -cos(pi v))",
      fabric,
      "0,0,1.9",
      "1.16,1.16,1.34",
      body,
    ),
    ball("hem", "Fleece hem", 4, wool, "0,0,1.02", "1.154,.983,.31", body),
    part("belt", "Belt", 4, cylinder, dark, "0,0,1.64", "1.241,1.045,.31", body),
    part("buckle", "Brass buckle", 4, box, gold, "0,-1.042,1.796", ".285,.062,.205", { ...body, ...shiny }),
    part("inset", "Buckle inset", 4, box, dark, "0,-1.1,1.796", ".169,.03,.103", body),
    group("legs", "Boots", 4, { ...body, repeat: 2, move: "i-.5,0,0" }),
    part("boot", "Boot", 4, box, dark, "0,-.173,.33", ".407,.55,.32", { parent: "legs", rough: 0.31 }),
    part("leg", "Leg", 4, cylinder, red, "0,0,.52", ".347,.36,.53", { parent: "legs" }),
    group("arms", "Shoulders", 5, {
      ...body,
      repeat: 2,
      move: "1.74i-.87,0,2.61",
      scale: "2i-1,1,1",
      turn: "0,(1-2i)*(24+i*b),0",
    }),
    ball("sleeve", "Sleeve", 5, red, "0,0,-.425", ".359,.377,.729", arm),
    ball("cuff", "Cuff", 5, wool, "0,0,-1", ".354,.362,.206", arm),
    ball("mitten", "Glove", 5, "#126759", "0,0,-1.325", ".293,.264,.355", arm),
    ball("thumb", "Thumb", 5, "#126759", "-.211,-.088,-1.23", ".143,.161,.208", arm),
    group("sack", "Gift sack", 6, { move: "-1.74,.52,0", turn: "0,0,26" }),
    ball("bag", "Velvet bag", 6, "#974043", "0,0,.678", ".771,.744,.756", { parent: "sack" }),
    part("gift", "Present", 6, box, "#149d88", "0,0,1.402", ".398,.382,.39", { parent: "sack", turn: "0,13,0" }),
    part("bow", "Ribbon", 6, box, gold, "0,0,1.402", ".08,.39,.398", { parent: "sack", turn: "0,13,0", ...shiny }),
  ];
  return {
    view: { size: 6.65, z: 2.56, yaw: 16, pitch: 8, zoom: 1 },
    vars: { a: [0, -75, 75, 1], c: [0.057, 0, 0.14, 0.001], b: [92, 0, 140, 1] },
    functions: boxFunction + "\nC(q) = c q sin(11q)\nD(q,w) = (1+.23cos(pi w)+.025cos(12q+4w))sin(pi w)",
    steps: [
      ["Begin with a sphere", "Follow the two angles around the sphere. Turn the head with $a$."],
      ["Shape the face", "A negative $x$ size mirrors the ear. The cheek colour depends on its position."],
      ["Curl the beard", "Change $c$. The function $C(q)$ bends all 11 strands, each with its own length and turn."],
      ["Fit the hat", "Turn $a$ to see which parts follow the head. The hat bends as $v$ grows."],
      ["Dress the torso", "Compare the cloth with the buckle. Try changing how rough and how metallic they are."],
      ["Wave a mitten", "Move $b$ to rotate one shoulder. The cuff and glove stay attached."],
      ["Finish the scene", "Show one group on its own to explore it. Try $a$, $b$ and $c$ together."],
    ],
    nodes,
  };
}
function freePlot() {
  return {
    view: { size: 11, z: 0, yaw: 30, pitch: 27, zoom: 1 },
    vars: { a: [1, -3, 3, 0.05] },
    functions: "",
    steps: [["My graph", "Edit the wave, or remove it and add your own surfaces. Changes stay in this browser."]],
    nodes: [
      part("wave", "Wave", 0, "z = a sin(x) cos(y)", "mix(#5142a8,#ffad42,(z+1)/2)", null, null, {
        custom: true,
        range: ["-pi", "pi", "-pi", "pi"],
      }),
    ],
  };
}
export const lessons = { cone: starter, tree, santa, real: realistic, free: freePlot };
export function lesson(name) {
  const doc = lessons[name]();
  doc.step = doc.steps.length - 1;
  return doc;
}
