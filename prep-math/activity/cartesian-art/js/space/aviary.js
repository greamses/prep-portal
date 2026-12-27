/* Five birds: flamingos, a toucan, a hummingbird, an owl and a crowned crane. They face left, along -x.
   Necks and beaks are pipes along a curve; plumage is one feather, repeated in rows. */
import { across, ball, group, part, R, S } from "./garden.js";
import { pipe, RING } from "./pipes.js";
const W = "W(v) = sin(pi v^.62)^.55", J = "J(i,k) = i - k floor(i/k)"; // a feather's outline; the place of copy i in a row of k
const barbs = "(.93+.07sin(40v+9abs(u)))(1-.32exp(-(u/.06)^2))"; // fine barbs, and a dark quill
const back = "(v, -.05(1-u^2)*sin(pi v), W(v)u)", down = "(W(v)u, -.05(1-u^2)*sin(pi v)-.05v^2, -v)"; // a feather that points to the tail, and one that hangs
const plume = { range: across, stuff: "skin", rough: 0.5, thin: 0.35, bump: 0.05 };
const skin = { stuff: "skin", rough: 0.55, bump: 0.35 };
const eyes = (at, size, iris, more) => part("eye", "Eyes", 1, ball, `mix(#08080a,${iris},S(12(sqrt(x^2+z^2)-.52)))`, { repeat: 2, move: at, scale: `${size},${size},${size}`, stuff: "eye", rough: 0.06, bump: 0, fine: [36, 26], ...more });
const limb = (from, to, stage, move) => part("branch", "Branch", stage, `(${from}+${to - from}v, .08sin(6v)+(.14+.02sin(3u+9v))cos(u), .10sin(7v)+(.14+.02sin(3u+9v))sin(u))`, "mix(#4a2f1c,#9b7249,.5+.3sin(5u+30v)+.2sin(11u-70v))", { move, fine: [40, 160], rough: 0.9, bump: 1 });
const leaf = (id, stage, more) => part(id, "Leaves", stage, "(1.1v, .30sin(pi v^.75)u, .16u^2*sin(pi v)-.32v^2+.02sin(24v-6abs(u)))", "hsv(116-22R(i)-26v,.74,(.34+.22R(3i)+.14v)(1-.35exp(-(u/.05)^2)))", { range: across, fine: [18, 28], rough: 0.4, thin: 0.5, ...more });

export function flamingo() {
  const b = { parent: "bird" };
  return {
    view: { size: 7.4, z: 2.35, yaw: 5, pitch: 7, zoom: 1, detail: "3" },
    vars: { h: [350, 0, 360, 1] },
    functions: [...RING, R, S, W, J, "B(v) = sin(pi v^.72)^.72"].join("\n"),
    steps: [
      ["Bend the neck", "One curve with four points makes the whole S. The tube round it grows thin towards the head."],
      ["Add the beak", "It is bent in the middle. A flamingo eats with its head upside down, and the beak works as a sieve."],
      ["Lay the feathers", "One feather, repeated in five rows. Their pink comes from the tiny shrimps they eat. Slide $h$."],
      ["Stand on one leg", "This saves warmth and strength. What looks like the knee is really the ankle."],
      ["Make a pair", "The second bird is the first one in a mirror: every $x$ becomes $-x$. Two necks make a heart."],
    ],
    nodes: [
      group("bird", "Flamingos", 0, { repeat: 2, repeatFrom: 4, move: "2.02(1-2i),.06i,0", scale: "1-2i,1,1" }),
      part("body", "Body", 0, "(-.88+2.0v, .43B(v)sin(u), 2.86-.22v^2+.50B(v)cos(u))", "hsv(h+4sin(20v)sin(12u),.34+.08sin(26u)sin(50v),1)", { ...b, ...skin, fine: [90, 70] }),
      part("neck", "Neck", 0, pipe([[-0.62, 0, 2.86], [-2.15, 0, 2.3], [-0.2, 0, 5.25], [-1.3, 0, 4.56]], "(.105+.17(1-v)^5)"), "hsv(h,.36+.10v+.05sin(30u)sin(170v),1)", { ...b, ...skin, fine: [40, 130] }),
      part("head", "Head", 1, ball, "hsv(h,.44+.05sin(20u)sin(30v),1)", { ...b, ...skin, move: "-1.37,0,4.51", turn: "0,-24,0", scale: ".235,.145,.165", fine: [50, 36] }),
      part("bill", "Beak", 1, pipe([[-1.5, 0, 4.47], [-1.84, 0, 4.42], [-1.99, 0, 4.24], [-1.86, 0, 3.92]], "(.105(1.001-v^2.5)^.6)"), "mix(#f6d3d2,#19161a,S(14v-7.4))", { ...b, fine: [36, 50], rough: 0.25, bump: 0 }),
      eyes("-1.44,.26i-.13,4.56", ".040", "#f3cf4a", b),
      part("quill", "Black wing feathers", 2, back, `hsv(h,.3,.12${barbs})`, { ...b, ...plume, repeat: 10, move: ".42+.03J(i,5),.52floor(i/5)-.26,2.70-.07J(i,5)", turn: "0,8+3J(i,5),(1-2floor(i/5))*9", scale: ".98,1,.085", fine: [12, 30] }),
      part("feather", "Wing feathers", 2, back, `hsv(h-4+8R(i),.30+.16R(3i)+.05floor(J(i,40)/8),${barbs})`, { ...b, ...plume, repeat: 80,
        move: "-.62+.165J(i,8)+.05floor(J(i,40)/8),(2floor(i/40)-1)(.36+.085sin(.75floor(J(i,40)/8)+.4)-.012J(i,8)),3.18-.135floor(J(i,40)/8)-.018J(i,8)", turn: "(2floor(i/40)-1)*(24-14floor(J(i,40)/8)),9+2J(i,8),(1-2floor(i/40))*(3+1.5J(i,8))", scale: ".56+.03J(i,8),1,.125", fine: [12, 24] }),
      part("tail", "Tail", 2, back, `hsv(h,.30,${barbs})`, { ...b, ...plume, repeat: 7, move: ".86,.06(i-3),2.78", turn: "0,14,-5(i-3)", scale: ".52,1,.10", fine: [12, 24] }),
      part("leg", "Leg", 3, "(.16+.05exp(-(9(v-.5))^2)+(.040+.030exp(-(16(v-.5))^2)+.05S(9v-8))cos(u), -.10+(.040+.030exp(-(16(v-.5))^2)+.05S(9v-8))sin(u), -.05+2.52v)", "hsv(h+4,.62-.15sin(120v)^2*.3,.93)", { ...b, fine: [20, 90], rough: 0.5 }),
      part("thigh", "Lifted leg", 3, pipe([[0.3, 0.1, 2.5], [0.55, 0.1, 2.1], [0.78, 0.1, 1.85], [0.95, 0.1, 1.62]], "(.04+.05(1-v)^3+.025S(9v-8))"), "hsv(h+4,.60,.93)", { ...b, fine: [16, 30], rough: 0.5 }),
      part("shin", "Folded shin", 3, pipe([[0.95, 0.1, 1.62], [0.6, 0.1, 1.68], [0.3, 0.1, 1.78], [-0.02, 0.1, 1.88]], "(.040+.02S(1-9v))"), "hsv(h+4,.64,.90)", { ...b, fine: [16, 30], rough: 0.5 }),
      part("pond", "Water", 3, "(3.75v cos(u), 1.9v sin(u), .016sin(30v-1.6t)(1-v)+.010sin(9v cos(u))sin(8v sin(u)))", "hsv(192+10v,.55-.15sin(30v-1.6t)(1-v),.55+.2v)", { fine: [120, 90], stuff: "jelly", rough: 0.08, bump: 0, alpha: 0.85 }),
      part("reed", "Reeds", 4, "(.045(1-v)u+.45R(i)v^2-.2v^2, 0, (.7+.9R(7i))v)", "hsv(88+16R(i),.55,.36+.3v)", { range: across, repeat: 60, move: "(2.6+1.0R(5i))cos(2.4i),(1.2+.55R(5i))abs(sin(2.4i)),-.02", turn: "0,0,50R(3i)-25", fine: [4, 14], rough: 0.6, thin: 0.4 }),
    ],
  };
}

export function toucan() {
  const b = { parent: "bird" };
  return {
    view: { size: 6.2, z: 2.2, yaw: -14, pitch: 6, zoom: 1, detail: "3" },
    vars: { h: [28, 0, 360, 1] },
    functions: [R, S, W, J, "B(v) = .60sin(pi v^.80)^.72",
      "Q(v) = .335(1.0001-v^2.6)^.62", // half the height of the beak
    ].join("\n"),
    steps: [
      ["Perch", "A branch, and a body that is widest near the chest."],
      ["Grow the beak", "It looks heavy, but inside it is a foam of thin bone, so it is very light. It also lets out heat."],
      ["Paint it", "One colour for each stretch of $v$: yellow, orange, then black at the tip. Slide $h$."],
      ["Lay the feathers", "Rows of black feathers. Each shines a little blue, like oil on water."],
      ["Find some fruit", "A toucan picks a berry with the tip and throws it back into its throat."],
    ],
    nodes: [
      limb(-3.1, 3.0, 0, "0,0,1.05"),
      group("bird", "Toucan", 0, { move: ".45,0,2.05", turn: "0,20,0" }),
      part("body", "Body", 0, "(.95B(v)cos(u), .88B(v)sin(u), .95-2.15v)", "mix(mix(mix(#10131c,#1d2c48,.5+.5sin(26u)sin(60v)),#fff6dc,S(7(-x-.10+.10z))S(6(z+.22))),#ffd23f,S(6(-x-.16))S(7(.78-z))S(7(z+.10)))", { ...b, ...skin, fine: [120, 110] }),
      part("head", "Head", 0, "(-.10+.47cos(u)sin(pi v), .41sin(u)sin(pi v), 1.05-.45cos(pi v))", "mix(mix(#10131c,#1d2c48,.5+.5sin(30u)sin(34v)),#fff6dc,S(8(.96-z))S(8(-x+.02)))", { ...b, ...skin, fine: [110, 80] }),
      part("bill", "Beak", 1, "(-.40-2.05v, .56Q(v)sin(u), 1.05+.20sin(2.4v)-.50v^2+Q(v)cos(u))", "hsv(h+22S(1-2.6v)-16S(3v-1.4)+10cos(u),.93,(1-.94S(30(v-.86)))(1-.93S(30(.035-v)))(1-.5exp(-(cos(u+.55)/.045)^2)))", { ...b, fine: [90, 120], rough: 0.16, bump: 0 }),
      part("ring", "Skin round the eye", 1, "(.155v cos(u), -.05(1-v^2), .155v sin(u))", "mix(#2f8fe0,#ff9a2e,S(9v-5.4))", { ...b, repeat: 2, move: "-.30,.70i-.35,1.17", turn: "0,0,180i+(2i-1)*22", fine: [40, 10], rough: 0.5 }),
      eyes("-.315,.77i-.385,1.17", ".068", "#7a4a1c", b),
      part("feather", "Wing feathers", 3, down, `hsv(222-20R(i),.62,(.13+.09R(3i)+.10S(3v-2.2))${barbs})`, { ...b, ...plume, repeat: 64,
        move: "-.20+.075J(i,8)-.02floor(J(i,32)/8),(2floor(i/32)-1)(.555+.012(3-floor(J(i,32)/8))-.020abs(J(i,8)-3.5)),.66-.27floor(J(i,32)/8)-.028J(i,8)", turn: "(2floor(i/32)-1)*5,-12-3.2J(i,8),(2floor(i/32)-1)*(-6(J(i,8)-3.5))", scale: ".115,1,.52+.20floor(J(i,32)/8)+.03J(i,8)", fine: [14, 28] }),
      part("tail", "Tail feathers", 3, down, `hsv(224,.6,.15${barbs})`, { ...b, ...plume, repeat: 7, move: ".10,.055(i-3),-.80", turn: "2(i-3),-8,0", scale: ".12,1,1.45-.06abs(i-3)", fine: [16, 50] }),
      part("under", "Red under the tail", 3, down, `hsv(4,.90,.88${barbs})`, { ...b, ...plume, repeat: 9, move: "-.06+.03J(i,3),.09(J(i,3)-1),-.74-.10floor(i/3)", turn: "0,8,0", scale: ".12,1,.42", fine: [12, 20] }),
      part("toe", "Toes", 0, "(.045cos(u), -.21cos(pi v), .21sin(pi v)+.045sin(u))", "mix(#3a5a78,#7fa3bd,.5+.5sin(40v))", { repeat: 6, move: ".22+.10J(i,3)+.40floor(i/3),.05,1.05", fine: [14, 30], rough: 0.7 }),
      part("berry", "Berries", 4, ball, "hsv(350+14R(i),.92,.70+.2R(3i))", { repeat: 11, move: "-2.35+.20J(i,4)+.09floor(i/4),-.22-.07J(i,2),.72-.19floor(i/4)-.05J(i,3)", scale: ".125,.125,.125", fine: [30, 22], rough: 0.12, thin: 0.3 }),
      part("bunch", "Berry stalk", 4, "(-2.05+.03sin(4v)+.025cos(u), -.10-.14v+.025sin(u), 1.0-.72v)", "mix(#6a4a2c,#7d9a45,v)", { fine: [10, 16], rough: 0.7 }),
      leaf("leaf", 4, { repeat: 24, move: "6.0R(5i+.3)-3.0,.05,1.05+.10sin(7R(5i+.3))", turn: "40R(7i)-20,-30-40R(2i),360R(9i)", scale: ".75+.5R(2i),.75+.5R(2i),1" }),
    ],
  };
}

export function hummingbird() {
  // feather i of twenty, ten to a wing; the wing is turned in the formula, because it moves with time
  const a = "(2.25-.155J(i,10))", long = "((1.62-.085J(i,10))v)", wide = "(.115W(v)u)", up = `(${long}sin${a}+${wide}cos${a})`;
  return {
    view: { size: 6.0, z: 2.65, yaw: 8, pitch: 6, zoom: 1, detail: "3" },
    vars: { h: [150, 0, 360, 1], w: [1, 0, 1.4, 0.01] },
    functions: [...RING, R, S, W, J,
      "A(t) = .75 + .55w sin(8t)", // how far the wings are down
      "B(v) = .17+.22sin(pi v^.8)^1.2-.13v",
      "K(v) = .05+.07v+.34v^7",
    ].join("\n"),
    steps: [
      ["A body like a drop", "One curve, from the neck to the tail. The whole bird weighs about as much as a coin."],
      ["Bill and tongue", "The bill is as long as the flower is deep. The tongue laps nectar more than ten times a second."],
      ["Beat the wings", "Press Run time. The angle of a wing is $.75 + .55 sin(8t)$. A real one beats about $50$ times a second."],
      ["Shine", "The green is not a dye. Tiny layers in the feathers bend the light, as in a soap bubble. Slide $h$."],
      ["Bring the flowers", "Red flowers shaped like tubes suit this bird, and it carries their pollen."],
    ],
    nodes: [
      part("body", "Body", 0, pipe([[-0.62, 0, 3.32], [-0.1, 0, 3.28], [0.3, 0, 2.7], [0.72, 0, 1.95]], "B(v)"), "hsv(h+26sin(3u)+14sin(40v)sin(16u),.86-.75S(5(-.10-.75x-.62(z-2.75)))S(6v-1),.62+.25sin(40v)sin(16u)+.40S(5(-.10-.75x-.62(z-2.75)))S(6v-1))", { ...skin, rough: 0.28, fine: [90, 110] }),
      part("head", "Head", 0, ball, "hsv(h+16sin(18u)sin(26v)+(350-h)S(9(-z-.12-.25x))S(9(.78-x)),.90,.62+.24sin(18u)sin(26v)+.15S(9(-z-.12-.25x)))", { ...skin, rough: 0.22, move: "-.72,0,3.34", scale: ".29,.235,.245", fine: [90, 60] }),
      part("bill", "Bill", 1, "(-.95-1.12v, .032(1-.7v)cos(u), 3.33-.05v^2+.032(1-.7v)sin(u))", "#1d1a1c", { fine: [16, 20], rough: 0.25, bump: 0 }),
      eyes("-.80,.42i-.21,3.40", ".048", "#2a1a10"),
      part("wing", "Wing feathers", 2, `(${long}cos${a}-${wide}sin${a}, (2floor(i/10)-1)${up}sin(A(t)), ${up}cos(A(t)))`, `hsv(h+60+20v,.35-.2v,(.36+.28v)${barbs})`, { ...plume, repeat: 20, move: "-.22+.035J(i,10),.40floor(i/10)-.20,3.08-.03J(i,10)", fine: [12, 40], thin: 0.65 }),
      part("cover", "Wing cover", 2, `(.52v cos(2.1-.24J(i,6))-.10W(v)u sin(2.1-.24J(i,6)), (2floor(i/6)-1)(.52v sin(2.1-.24J(i,6))+.10W(v)u cos(2.1-.24J(i,6)))sin(A(t))+(2floor(i/6)-1)*.02, (.52v sin(2.1-.24J(i,6))+.10W(v)u cos(2.1-.24J(i,6)))cos(A(t)))`, `hsv(h+14sin(9i),.85,.66${barbs})`, { ...plume, rough: 0.3, repeat: 12, move: "-.24+.05J(i,6),.42floor(i/6)-.21,3.07-.03J(i,6)", fine: [10, 20] }),
      part("tail", "Tail", 3, back, `hsv(h+40,.7,(.30+.3S(4v-3.2))${barbs})`, { ...plume, repeat: 9, move: ".60,0,2.14", turn: "90,57+0i,5(i-4)", fine: [10, 24], scale: ".95-.035abs(i-4),1,.085" }),
      part("scale", "Shining scales", 3, "(W(v)u*.055, -.012(1-u^2), -.13v)", "hsv(h+34R(i)-10,.88,.70+.3R(3i))", { range: across, repeat: 90, rough: 0.2, thin: 0.1, move: "-.40+.62(floor(i/10)/9)+.03J(i,2),-.12-.19sin(pi(.25+.5floor(i/10)/9))-.05sin(.35J(i,10)),3.44-.062J(i,10)-.78(floor(i/10)/9)^1.5", turn: "-8,-38,0", fine: [8, 10] }),
      group("bloom", "Flowers", 4, { repeat: 6, move: "-2.62+.10sin(3i),.10sin(5i),3.34-.52i+.62S(i-4.5)*5", turn: "0,86+10i-150S(i-4.5),S(i)*(124J(i,2)-62)" }),
      part("funnel", "Trumpets", 4, "(K(v)(1+.10cos(5u)v^6)cos(u), K(v)(1+.10cos(5u)v^6)sin(u), .98v-.14v^9)", "hsv(4+34(1-v)^2+8cos(5u)v,.92-.35(1-v)^3,.86+.14v)", { parent: "bloom", fine: [70, 50], rough: 0.4, thin: 0.55 }),
      part("thread", "Stamens", 4, "((.010+.016S(12v-10))cos(u)+.05, (.010+.016S(12v-10))sin(u), 1.12v)", "hsv(50,.6,1)", { parent: "bloom", repeat: 4, turn: "0,0,90i", fine: [8, 14], rough: 0.6 }),
      part("twig", "Branch", 4, "(-2.78-.10sin(5v)+(.06-.03v)cos(u), .05+(.06-.03v)sin(u), .1+4.6v)", "mix(#5a4630,#6f8f42,v)", { fine: [16, 60], rough: 0.8, bump: 0.6 }),
      leaf("leaf", 4, { repeat: 16, move: "-2.80,.05,.35+.28i", turn: "0,-24+14sin(5i),137.5i+80", scale: ".85+.35R(2i),.85+.35R(2i),1" }),
    ],
  };
}

export function owl() {
  return {
    view: { size: 6.0, z: 2.35, yaw: 10, pitch: 4, zoom: 1, detail: "3" },
    vars: { h: [28, 0, 360, 1], c: [38, 0, 360, 1] },
    functions: [...RING, R, S, W, J,
      "B(v) = .84sin(pi(.10+.74v))^.62", // how wide the body is, from the feet up
      "K(i) = floor(i/18)", "V(i) = .93-.088K(i)", "A(i) = .349066(J(i,18)+.5J(K(i),2))",
    ].join("\n"),
    steps: [
      ["A round body", "$B(v)$ is how wide the owl is. Under the feathers it is much thinner than it looks."],
      ["Dress it", "$180$ feathers in $10$ rows. Every second row is moved half a feather, like the tiles of a roof."],
      ["The face", "Two shallow bowls catch sound and lead it to the ears. An owl can find a mouse in the dark by its sound."],
      ["The eyes", "They cannot turn. The owl turns its head instead, as far as $270°$. Slide $c$."],
      ["Wings and moon", "The feathers have soft edges, so the owl flies without a sound."],
    ],
    nodes: [
      limb(-3.0, 3.0, 0, "0,-.45,.72"),
      part("body", "Body", 0, "(B(v)cos(u), .86B(v)sin(u), .80+2.15v)", "hsv(h+4,.42,.62+.10sin(26u)sin(60v))", { ...skin, fine: [90, 70] }),
      part("coat", "Feathers", 1, down, `hsv(h+5R(i),.30+.30S(2.2abs(sin(A(i)/2))-.5)+.25S(1-9abs(v-.72+.10abs(u)))+.2exp(-(u/.10)^2),(.93-.42S(2.2abs(sin(A(i)/2))-.5)-.42S(1-9abs(v-.72+.10abs(u)))-.35exp(-(u/.10)^2))${barbs})`, { ...plume, repeat: 180, repeatFrom: 1,
        move: "(B(V(i))+.015)sin(A(i)),-.86(B(V(i))+.015)cos(A(i)),.92+2.15V(i)", turn: "-7,0,57.29578A(i)", scale: ".185,1,.44", fine: [12, 24] }),
      part("head", "Head", 0, "(.76cos(u)sin(pi v), .66sin(u)sin(pi v), 3.12-.62cos(pi v))", "hsv(h+4,.52,.50+.14sin(40u)sin(46v))", { ...skin, fine: [120, 90] }),
      part("dish", "Bowls of the face", 2, "(.40v(1-.12cos(u)^2)cos(u), -.16+.20v^2-.07v^6, .43v sin(u))", "hsv(h+3,.18+.5S(14v-12.4)+.12sin(44u)^2*v,.97-.62S(14v-12.4)-.22sin(44u)^2*v-.25exp(-9v))", { repeat: 2, move: ".62i-.31,-.56,3.12", turn: "0,0,(2i-1)*17", fine: [180, 40], rough: 0.7, bump: 0.1 }),
      part("iris", "Eyes", 3, ball, "hsv(c+10sin(40u),.94S(30(sqrt(x^2+z^2)-.50)),(.03+.97S(30(sqrt(x^2+z^2)-.50)))(1-.8S(16(sqrt(x^2+z^2)-.86))))", { repeat: 2, move: ".60i-.30,-.67,3.14", turn: "0,0,(2i-1)*8", scale: ".165,.12,.165", stuff: "eye", rough: 0.05, bump: 0, fine: [60, 40] }),
      part("beak", "Beak", 2, pipe([[0, -0.6, 3.1], [0, -0.86, 3.08], [0, -0.96, 2.9], [0, -0.86, 2.7]], "(.10(1.0001-v)^.6)"), "mix(#e8c14a,#3a3026,S(3v-1.6))", { fine: [30, 40], rough: 0.25, bump: 0 }),
      part("brow", "Brows", 2, down, `hsv(h,.10+.5S(2abs(u)-1),(.98-.5S(2abs(u)-1))${barbs})`, { ...plume, repeat: 10, move: "(2floor(i/5)-1)(.06+.07J(i,5)),-.70+.02J(i,5),3.16+.075J(i,5)", turn: "-6,(1-2floor(i/5))*(-150+8J(i,5)),0", scale: ".07,1,.30", fine: [10, 16] }),
      part("tuft", "Ear tufts", 2, down, `hsv(h+2,.62,(.46-.2S(3abs(u)-2))${barbs})`, { ...plume, repeat: 12, move: "(2floor(i/6)-1)(.36+.035J(i,6)),-.22+.03J(i,6),3.52-.03J(i,6)", turn: "0,(2floor(i/6)-1)*(196-5J(i,6)),0", scale: ".085,1,.62-.05J(i,6)", fine: [10, 20] }),
      part("wing", "Wing feathers", 4, down, `hsv(h+3+6R(i),.55,(.52-.20S(3sin(16v+2)-1.6)-.10floor(J(i,21)/7))${barbs})`, { ...plume, repeat: 42,
        move: "(2floor(i/21)-1)(.80+.05floor(J(i,21)/7)+.02sin(.5J(i,7)))cos(.28(J(i,7)-2.4)),.62sin(.28(J(i,7)-2.4))-.06,2.62-.36floor(J(i,21)/7)-.02abs(J(i,7)-3)", turn: "3,0,(2floor(i/21)-1)*(90+16(J(i,7)-2.4))", scale: ".16,1,.72+.16floor(J(i,21)/7)", fine: [12, 30] }),
      part("tail", "Tail", 4, down, `hsv(h+2,.55,(.55-.25S(3sin(20v)-1.6))${barbs})`, { ...plume, repeat: 7, move: ".13(i-3),.34,1.15", turn: "-6,-3(i-3),0", scale: ".12,1,1.35-.04abs(i-3)", fine: [12, 30] }),
      part("toe", "Claws", 0, "(.055cos(u)(1-.6S(5v-4)), -.21cos(pi v), .21sin(pi v)+.055sin(u)(1-.6S(5v-4)))", "mix(#e8d9b4,#2a2320,S(1-7v))", { repeat: 6, move: "-.42+.13J(i,3)+.58floor(i/3),-.42,.74", fine: [14, 30], rough: 0.6 }),
      part("moon", "Moon", 4, ball, "hsv(46,.34+.12sin(5x+3sin(4z))sin(6z+2x),1-.10S(2sin(5x+3sin(4z))sin(6z+2x)))", { move: "1.55,1.9,3.75", scale: ".85,.85,.85", glow: 0.45, rough: 1, bump: 0, fine: [60, 40] }),
      leaf("leaf", 4, { repeat: 18, move: "(1-2J(i,2))(1.15+1.8R(5i)),-.42,.72", turn: "40R(7i)-20,-30-40R(2i),360R(9i)", scale: ".7+.45R(2i),.7+.45R(2i),1" }),
    ],
  };
}

export function crane() {
  return {
    view: { size: 6.9, z: 2.95, yaw: 8, pitch: 5, zoom: 1, detail: "3" },
    vars: { n: [150, 20, 220, 1], h: [44, 0, 360, 1] },
    functions: [...RING, R, S, W, J, "B(v) = sin(pi v^.72)^.72", "K(i) = floor(J(i,45)/9)"].join("\n"),
    steps: [
      ["Draw the bird", "Body and neck: an egg and one curve. This is the black crowned crane, the national bird of Nigeria."],
      ["Set the crown", "Stiff golden threads. Copy $i$ is turned $137.5° i$, so they spread evenly. Slide $n$."],
      ["Paint the face", "A white cheek with red under it, and a cap like black velvet."],
      ["Lay the wings", "Rows of white, gold and dark brown. In flight the white shows from far away."],
      ["Stand in the grass", "Long legs for wet grassland. Crowned cranes dance: they bow, jump and spread their wings."],
    ],
    nodes: [
      part("body", "Body", 0, "(-.85+2.0v, .43B(v)sin(u), 3.02-.32v^2+.50B(v)cos(u))", "hsv(216,.24,.24+.07sin(26u)sin(50v))", { ...skin, fine: [90, 70] }),
      part("neck", "Neck", 0, pipe([[-0.58, 0, 3.05], [-1.55, 0, 3.0], [-0.72, 0, 4.2], [-1.02, 0, 4.98]], "(.105+.19(1-v)^4)"), "hsv(214,.20,.30+.08sin(26u)sin(120v))", { ...skin, fine: [40, 120] }),
      part("hackle", "Neck plumes", 0, down, `hsv(212,.16,.52${barbs})`, { ...plume, repeat: 26, move: "-.98+.022i-.10sin(.24i),.17sin(2.4i),3.62-.03i", turn: "0,-6+10sin(2.4i),60sin(2.4i)", scale: ".045,1,.80", fine: [8, 24] }),
      part("head", "Head", 0, ball, "mix(mix(#121216,#fff8f2,S(9(.60-sqrt((x-.12)^2+(z+.05)^2)))),#d5262c,S(9(.60-sqrt((x-.12)^2+(z+.05)^2)))S(9(-z-.12)))", { move: "-1.12,0,5.06", scale: ".27,.19,.215", stuff: "skin", rough: 0.5, bump: 0.2, fine: [90, 70] }),
      part("cap", "Velvet cap", 2, ball, "#0f0f13", { move: "-1.20,0,5.19", scale: ".19,.165,.15", stuff: "skin", rough: 0.9, bump: 0.8, fine: [50, 36] }),
      part("wattle", "Wattle", 2, ball, "#d5262c", { move: "-1.10,0,4.80", scale: ".05,.045,.12", rough: 0.4, fine: [24, 20] }),
      part("bill", "Bill", 0, "(-1.32-.62v, .062(1-v)^.6*cos(u), 5.05-.10v+.072(1-v)^.6*sin(u))", "mix(#26262b,#8b8f96,.7v)", { fine: [24, 30], rough: 0.3, bump: 0 }),
      eyes("-1.22,.35i-.175,5.11", ".042", "#cfe3ea"),
      part("crown", "Crown", 1, "((.72+.18R(3i))v^1.1*.42+.010(1-.4v)cos(u), .010(1-.4v)sin(u), (.80+.14R(3i))v)", "hsv(h+8R(i),.62+.25(1-v),.72+.28v)", { repeat: "n", move: "-.98,0,5.20", turn: "0,2+42sqrt((i+.5)/n)-14,137.508i", fine: [5, 14], rough: 0.5 }),
      part("feather", "Wing feathers", 3, back, `hsv(48-20S(K(i)-2.5),.06+.62S(K(i)-1.4)-.08S(K(i)-2.5),(1-.10S(K(i)-1.4)-.58S(K(i)-2.5))${barbs})`, { ...plume, repeat: 90,
        move: "-.60+.15J(i,9)+.05K(i),(2floor(i/45)-1)(.37+.085sin(.75K(i)+.4)-.010J(i,9)),3.34-.14K(i)-.025J(i,9)", turn: "(2floor(i/45)-1)*(24-14K(i)),13+2J(i,9),(1-2floor(i/45))*(3+1.4J(i,9))", scale: ".58+.035J(i,9)+.10S(K(i)-2.5),1,.115", fine: [12, 26] }),
      part("tail", "Tail plumes", 3, back, `hsv(24,.50,.24${barbs})`, { ...plume, repeat: 14, move: ".66+.03J(i,7),.075(J(i,7)-3),2.86-.07floor(i/7)", turn: "0,34+7sin(3i),-4(J(i,7)-3)", scale: "1.05-.05abs(J(i,7)-3),1,.085", fine: [12, 30] }),
      part("leg", "Legs", 4, "((.20+.30i)+(.30i-.12)(v-1)^2*.9+.03exp(-(9(v-.52))^2)+(.040+.026exp(-(16(v-.52))^2)+.07S(9v-8))cos(u), .24i-.12+(.040+.026exp(-(16(v-.52))^2)+.07S(9v-8))sin(u), 2.62v)", "mix(#17171b,#43464d,.4+.4sin(110v))", { repeat: 2, fine: [18, 90], rough: 0.6 }),
      part("toe", "Toes", 4, "(-.42v, .030(1-.6v)cos(u), .03+.05sin(pi v)+.030(1-.6v)sin(u))", "#1c1c21", { repeat: 8, move: ".09+.57floor(i/4),.24floor(i/4)-.12,0", turn: "0,0,(J(i,4)-1)*34+112S(J(i,4)-2)", fine: [10, 12], rough: 0.6 }),
      part("grass", "Grass", 4, "(.040(1-v)u+(.5R(i)-.2)v^2, 0, (.30+.75R(7i)^2)v)", "hsv(78+34R(i),.62,.30+.36v)", { range: across, repeat: 420, move: "2.5sqrt(R(5i))cos(2.4i),1.35sqrt(R(5i))sin(2.4i),-.02", turn: "0,0,360R(3i)", fine: [3, 8], rough: 0.6, thin: 0.4 }),
      part("soil", "Ground", 4, "(2.6v cos(u), 1.45v sin(u), .05(1-v^2)-.04+.015sin(19v cos(u))sin(17v sin(u)))", "mix(#5a5a2c,#7f9a40,.5+.4sin(23v cos(u))sin(19v sin(u)))", { fine: [80, 40], rough: 1, bump: 1.2 }),
    ],
  };
}
