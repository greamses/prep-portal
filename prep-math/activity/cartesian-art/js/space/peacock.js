/* A peacock with its train open. One feather is an eye and 200 barbs; the train is that feather
   repeated 248 times. As everywhere in the 3D graph, each part is an equation that can be edited.
   K tells which row feather i is in, T its angle, and R turns i into a number from 0 to 1. */
const turn = ["0", "2pi", "0", "1"];
const group = (id, name, stage, more) => ({ id, name, stage, ...more });
const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, range: turn, ...more });
const VANE = { rough: 0.55, metal: 0.12, bump: 0 };

export function peacock() {
  const f = { parent: "feather" }, h = { parent: "head" };
  // where barb i leaves the quill, and how far along it is
  const s = "(.17-1.6(i/200)^1.25)";
  const nodes = [
    // ── one feather, its eye at the origin ──
    // b tips the whole train back, then spreads it
    group("train", "Train", 0, { move: "0,.8,1.6", turn: "-102(1-C(1.7b)),0,0" }),
    group("feather", "Train feathers", 0, {
      parent: "train",
      repeat: 248, repeatFrom: 2,
      move: "L(i)sin(T(i)),N(.14+.03M(floor((i+1)/2))-.075K(i))+U(L(i)sin(T(i))),L(i)cos(T(i))",
      turn: "4M(i)+3sin(7i),57.3T(i)+2sin(5i),0", scale: "exp(-.1393K(i)),1,exp(-.1393K(i))",
    }),
    part("eye", "Feather eye", 0, "(.165v cos(u)(1-.12sin(u)), -.02-.13(1-C(1.7b-.7))-.02(1-v^2)+.0009sin(520(.2v sin(u)-.13v abs(cos(u)))), .2v sin(u))",
      "mix(mix(mix(mix(#120d4a,#0a86b8,C(9(E(x,z)-.42))),#19b7a4,C(9(E(x,z)-.6))),#8a4a1c,C(10(v-.6))),#a7a03a,C(9(v-.86)))",
      { ...f, ...VANE, scale: "1.12,1,1.12", fine: [72, 40] }),
    part("barbs", "Barbs", 1,
      `(M(i)(.36-.10i/200)(.16+.84C(i/14))v(1-.12v)+.0025(1-v)cos(u), .02R(i)-.05v^2*R(3i)+.004sin(u), ${s}+(.36-.10i/200)v(1.15-.65C(i/40))-.10v^2*i/200+.0075(1-v^3)cos(u))`,
      "hsv(48+66C(i/120)+20R(5i)-12v,.66,.20+.22R(i)+.18v)",
      { ...f, repeatFrom: 2, strands: 200, fine: [3, 5], thin: 0.3, rough: 0.45, metal: 0.2, bump: 0 }),
    part("quill", "Quill", 1, "(.009(1.2-v)cos(u), .012+.009sin(u), -1.75+1.85v)", "#cdbb8a", { ...f, fine: [6, 8], rough: 0.5 }),
    // the outermost feathers end in a fork, with no eye
    part("tips", "Forked edge", 2,
      "((3.92+.09sin(7floor(i/75))+.6X(i)+.24v)sin(Z(i))+M(i)(.02+.20v)(.4+.6X(i))cos(Z(i))+.005(1-v)cos(u), .09+.05R(3i)+U(3.9sin(Z(i))), (3.92+.09sin(7floor(i/75))+.6X(i)+.24v)cos(Z(i))-M(i)(.02+.20v)(.4+.6X(i))sin(Z(i))+.005(1-v)sin(u))",
      "hsv(58+44R(i),.62,.2+.16R(3i)+.16v)", { parent: "train", strands: 4650, fine: [3, 4], thin: 0.3, rough: 0.5, metal: 0.15, bump: 0 }),
    part("scales", "Gold scales", 3, "(.088cos(u)v^.8, -.03+.03v^2, .115v sin(u)(1-.15cos(u)^2))", "mix(mix(#0b4a38,#8f8428,C(1.3v-.1)),#0d1c12,C(5(v-.8)))",
      { repeat: 434, parent: "train", move: "L(i+217)sin(T(i)),N(-.5-.022K(i))+U(L(i+217)sin(T(i))),L(i+217)cos(T(i))", turn: "5,57.3T(i),0", scale: "L(i+217),1,L(i+217)", rough: 0.4, metal: 0.4, bump: 0.12, fine: [40, 9] }),
    part("stiff", "Tail behind", 3, "(.10v^.4*sqrt(max(0,1-v^8))cos(u), .012sin(u), 1.7v)", "mix(#3c2b1e,#7a6048,v)",
      { repeat: 19, parent: "train", move: "0,.2,-.05", turn: "0,9(i-9)V(1),0", rough: 0.8, fine: [16, 16] }),

    // ── the body: ellipses stacked along z ──
    part("body", "Body and neck", 4, "(W(v)cos(u), Y(v)+D(v)sin(u), .95+2.0v)", "mix(#0b1d5e,#1446b0,C(1.6v))", { fine: [90, 110], rough: 0.5, bump: 0 }),
    part("plumes", "Neck feathers", 4,
      "((W(O(i/11000,v))+.008+.05v(1-v)+.012v)cos(2.4i+.4R(i))+(.038-.022i/11000)sin(pi(.08+.92v))^.7*cos(u)*sin(2.4i), Y(O(i/11000,v))+(D(O(i/11000,v))+.008+.05v(1-v)+.012v)sin(2.4i+.4R(i))-(.038-.022i/11000)sin(pi(.08+.92v))^.7*cos(u)*cos(2.4i), .95+2O(i/11000,v)+.004sin(u))",
      "hsv(224-26(i/11000)^3+12R(5i)-10v,.9,.30+.26R(3i)+.26v)",
      { strands: 11000, fine: [5, 5], rough: 0.4, metal: 0.3, bump: 0 }),

    part("back", "Back", 4, "(H(v)cos(u), -.5+1.95v, 1.42+.16v+.92H(v)sin(u))", "mix(#1238a0,#2c4a26,C(4(v-.35)))", { fine: [60, 60], rough: 0.5, bump: 0 }),
    part("mantle", "Back feathers", 4,
      "((H(i/4000+.05v)+.006+.03v)cos(2.4i)-(.03-.012i/4000)sin(pi(.08+.92v))^.7*cos(u)sin(2.4i), -.5+1.95(i/4000)+.13v, 1.42+.16i/4000+(.92H(i/4000+.05v)+.006+.03v)sin(2.4i)+(.03-.012i/4000)sin(pi(.08+.92v))^.7*cos(u)cos(2.4i))",
      "hsv(222-20R(i)-(98+30v)C(5(i/4000-.36)),.88-.25C(5(i/4000-.36)),.3+.4v-.16C(5(i/4000-.36)))", { strands: 4000, fine: [5, 5], rough: 0.4, metal: 0.3, bump: 0 }),

    // ── wings, held low ──
    ...[["l", -1], ["r", 1]].flatMap(([id, d]) => [
      group("wing" + id, d < 0 ? "Left wing" : "Right wing", 5, { move: `${d}*(.46-.08C(1.7b)),.1C(1.7b),1.78`, turn: `78(1-C(1.7b)),${80 * d}(1-C(1.7b)),0`, scale: `${d},1,1` }),
      part("quills" + id, "Flight feathers", 5, "(.075sin(pi(.05+.95v)^.7)^.6*cos(u), .012sin(u), -1.05v)", "mix(#6e3a1a,#a8652f,.5+.5sin(9x+4v))",
        { parent: "wing" + id, repeat: 10, move: ".05+.028i,.17-.02i,-.1", turn: "0,-(6+5.5i)(.35+.65C(1.7b)),0", scale: "1,1,1-.03i", rough: 0.65, fine: [12, 16] }),
      part("cover" + id, "Barred feathers", 5, "(.07sin(pi(.05+.95v)^.7)^.6*cos(u), .012sin(u)-.03sin(pi v), -.42v)", "mix(#e6d9bb,#1c1814,C(.5+2.2sin(30v+1.5sin(3u)+9x)))",
        { parent: "wing" + id, repeat: 16, move: ".02+.035(i-5floor(i/5)),-.06-.012i,-.02-.10floor(i/5)", turn: "0,-8-6(i-5floor(i/5)),0", rough: 0.7, fine: [14, 20] }),
    ]),

    // ── the head, turned a little to one side ──
    group("head", "Head", 6, { move: "0,Y(1)-.03,2.98", turn: "0,0,42", scale: "1.15,1.15,1.15" }),
    part("skull", "Head shape", 6, "(.098sin(pi v)cos(u)(1-.38C(-sin(u))), .165sin(pi v)sin(u)-.02, .105cos(pi v))",
      "mix(mix(mix(#123a9c,#0a0f2c,C(1.7-1.2((y+.10)/.07)^2-1.2((z-.004)/.016)^2)),#ece9dc,C(1.7-1.1((y+.055)/.075)^2-1.1((z-.05)/.017)^2)),#ece9dc,C(1.8-1.1((y+.035)/.07)^2-1.1((z+.042)/.024)^2))", { ...h, fine: [90, 70], rough: 0.7, bump: 0.2 }),
    // short feathers over it, each lying back from the beak
    part("down", "Head feathers", 6,
      "((.1sin(pi (.06+.88i/5200))+.005+.007v)cos(2.4i)(1-.38C(-sin(2.4i)))-.0045sin(pi v)^.7*cos(u)sin(2.4i), (.167sin(pi (.06+.88i/5200))+.005)sin(2.4i)-.02+(.03+.02R(i))v, (.11+.005v)cos(pi (.06+.88i/5200))+.0045sin(pi v)^.7*cos(u)cos(2.4i)-.006v)",
      "mix(mix(mix(#123a9c,#0a0f2c,C(1.7-1.2((y+.10)/.07)^2-1.2((z-.004)/.016)^2)),#ece9dc,C(1.7-1.1((y+.055)/.075)^2-1.1((z-.05)/.017)^2)),#ece9dc,C(1.8-1.1((y+.035)/.07)^2-1.1((z+.042)/.024)^2))", { ...h, strands: 5200, fine: [4, 4], rough: 0.55, metal: 0.1, bump: 0 }),
    part("beak", "Beak", 6, "(.034(1-v)^.6*cos(u), -.135-.185v, -.004+.030(1-v)^.7*sin(u)-.050v^3+.014)", "mix(mix(#4e4b46,#a39a86,v),#1c1a18,C(3-2((y+.185)/.014)^2-2((z-.022)/.006)^2))", { ...h, rough: 0.45, bump: 0.15, fine: [40, 40] }),
    part("jaw", "Lower beak", 6, "(.028(1-v)^.6*cos(u), -.13-.15v, -.024+.014(1-v)^.7*sin(u)-.012v^2)", "#77705f", { ...h, rough: 0.5, bump: 0, fine: [24, 16] }),
    ...[-1, 1].flatMap((d) => [
      part("iris" + (d + 1), "Eye", 6, `(${0.077 * d}+.02cos(u)sin(pi v), -.062+.022sin(u)sin(pi v), .008+.021cos(pi v))`, "mix(#040202,#5c3014,C(9(sqrt((y+.062)^2+(z-.008)^2)/.021-.55)))", { ...h, rough: 0.06, bump: 0, fine: [24, 18] }),
    ]),
    part("wires", "Crest", 6, "(.012sin(9i)+.0028cos(u), .03+.30v sin(.085(i-11.5)-.12), .10+.36v cos(.085(i-11.5)-.12)+.0028sin(u))", "#d8d2bd", { ...h, strands: 24, fine: [5, 8], rough: 0.5, bump: 0 }),
    part("crest", "Crest tips", 6, "(.012sin(9i)+.004sin(u), .03+(.30+.11v)sin(.085(i-11.5)-.12)+.034v^.7*sqrt(max(0,1-v^6))cos(u)cos(.085(i-11.5)), .10+(.35+.12v)cos(.085(i-11.5)-.12))", "mix(#0c4fb8,#19b0b8,v)",
      { ...h, strands: 24, fine: [10, 8], rough: 0.4, metal: 0.3, bump: 0 }),

    // ── legs and lawn ──
    ...[-1, 1].flatMap((d) => [
      group("leg" + (d + 1), d < 0 ? "Left leg" : "Right leg", 7, { move: `${0.19 * d},${0.02 - 0.08 * d},0` }),
      part("thigh" + (d + 1), "Thigh", 7, "((.045+.13v^1.5)cos(u), (.045+.15v^1.5)sin(u), .62+.62v)", "mix(#6a5137,#1d1a16,v)", { parent: "leg" + (d + 1), rough: 0.95, bump: 0.8, fine: [30, 16] }),
      part("shank" + (d + 1), "Shank", 7, "((.032+.012G(9v)+.01G(6(v-1))+.0015sin(110v))cos(u), (.034+.012G(9v)+.01G(6(v-1))+.0015sin(110v))sin(u), .05+.6v)", "#8d8372", { parent: "leg" + (d + 1), rough: 0.6, fine: [20, 80] }),
      part("toes" + (d + 1), "Toes", 7, "((.026(1-.6v)+.004sin(40v))cos(u), -.30v, .045(1-v)+(.024(1-.7v)+.003sin(40v))sin(u)+.02)", "#857b6a",
        { parent: "leg" + (d + 1), repeat: 4, turn: "0,0,34(i-1)+79floor(i/3)", scale: "1,1-.45floor(i/3),1", rough: 0.6, fine: [14, 40] }),
    ]),
    part("ground", "Earth", 7, "(2.7v cos(u), .8+3v sin(u), .02-.12v^8)", "mix(#2f3b1a,#4a4a22,.5+.5sin(5x)sin(6y))", { fine: [80, 20], rough: 1, bump: 0.6 }),
    part("grass", "Grass", 7,
      "(2.7sqrt(R(i))cos(6.2832R(1.7i))+.09v^2*sin(31i)+.008(1-v)cos(u), .8+3sqrt(R(i))sin(6.2832R(1.7i))+.09v^2*cos(17i)+.008(1-v)sin(u), (.07+.12R(5i))v)",
      "hsv(74+34R(3i),.62,.20+.30v)", { strands: 14000, fine: [3, 4], thin: 0.4, rough: 0.6, bump: 0 }),
  ];
  return {
    view: { size: 9.8, z: 3.05, yaw: 16, pitch: 7, zoom: 1, detail: "3" },
    vars: { b: [1, 0, 1, 0.01] },
    functions: [
      "R(q) = sin(3.88322q + 1)*4375.8 - floor(sin(3.88322q + 1)*4375.8)",
      "C(q) = max(0, min(1, q))",
      "G(q) = exp(-q^2)",
      "M(q) = 1 - 2(q - 2floor(q/2))",
      "K(q) = floor(q/31)",
      "J(q) = q - 31K(q)",
      "T(q) = .1185V(1)(M(J(q))floor((J(q)+1)/2) + .25M(K(q)))",
      "L(q) = 4.1exp(-.1393K(q))(1 + .014sin(9q))",
      "Z(q) = .0592V(1)(floor(q/75) - 31 + .25sin(5floor(q/75)))",
      "V(q) = q(.09 + .91C(1.7b - .7))",
      "N(q) = q(.1 + .9C(1.7b - .7))",
      "U(q) = .45q^2*(1 - C(1.7b))",
      "X(q) = q/75 - floor(q/75)",
      "E(p,q) = sqrt((p/.165)^2 + ((q + .02 + .2abs(p))/.2)^2)",
      "W(q) = (.082 + .05(1 - q) + .36G((q - .3)/(.2 + .9C(.3 - q))))sqrt(1 - (1 - C(3.3q))^2)",
      "H(q) = .43sqrt(1 - (1 - C(3q))^2)*(1 - .85C((q - .3)/.7)^1.6)",
      "O(q,v) = q - (.076 - .05q)v*C(9q)",
      "D(q) = W(q)(1 + .45G((q - .27)/.32))",
      "Y(q) = .02 - .30q - .13sin(2pi q)",
    ].join("\n"),
    views: [[1.5, 5.6, 4], [3.2, 4.8, 4], [9.8, 3.05, 7], [9.8, 3.05, 7], [4.2, 2.1, 6], [4.2, 1.9, 6], [1.9, 2.9, 4], [9.8, 3.05, 7]],
    steps: [
      ["Paint one eye", "$E$ measures the distance from the middle. As it grows, the colour goes from violet to blue, green, copper and gold."],
      ["Comb the barbs", "One barb is drawn $200$ times. $M(i)$ is $1$, then $-1$, so they grow left and right in turn."],
      ["Open the train", "The feather is repeated $248$ times in $8$ rows. Each row is $0.87$ as long as the last. Slide $b$ to open and close it."],
      ["Lay the scales", "Each scale turns $2.4$ radians from the last, the way seeds sit in a sunflower."],
      ["Stack the body", "Ellipses stacked up the $z$ axis. $W(q)$ is how wide the bird is at each height."],
      ["Fold the wings", "One flight feather and one barred feather, repeated and turned."],
      ["Shape the head", "A stretched ball, a beak, and $24$ crest feathers on thin wires."],
      ["Stand on grass", "$R(i)$ scatters $14000$ blades. Now slide $b$ and watch the train open."],
    ],
    nodes,
  };
}
