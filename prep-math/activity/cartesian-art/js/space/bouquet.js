/* Six more flowers: frangipani, flame lily, bird of paradise, passion flower, daffodils and morning glory.
   As in garden.js, each is one petal and a rule for turning it. */
import { across, ball, group, leafy, part, pick, R, S, veins } from "./garden.js";
const three = (f) => [0, 1, 2].map(f);

export function frangipani() {
  const f = { parent: "bloom" };
  return {
    view: { size: 6.4, z: 2.6, yaw: 8, pitch: 10, zoom: 1, detail: "3" },
    vars: { b: [1, 0.2, 1.2, 0.01], h: [338, 0, 360, 1] },
    functions: [R, S, veins, "E(i) = min(i,1)"].join("\n"),
    steps: [
      ["Shape a petal", "Narrow at the root, widest near the end. $.24v^2$ pushes it to one side, so the flower looks like a small windmill."],
      ["Turn it five times", "Each copy is $72°$ on. One edge is lifted, so each petal lies over the next."],
      ["Make a bunch", "One flower in the middle and six round it, $60°$ apart. Slide $b$ to open them."],
      ["Add the buds", "A bud is a petal bundle still twisted shut: $cos(5u + 9v)$ makes the twist."],
      ["Leaves and branch", "The leaves are long, with side veins that run straight to the edge."],
    ],
    nodes: [
      group("bunch", "Bunch", 0, { move: "0,-.35,3.05", turn: "58,0,0" }),
      group("bloom", "Frangipani", 0, { parent: "bunch", repeat: 7, repeatFrom: 2, move: "1.42E(i)cos(1.0472i+.5),1.42E(i)sin(1.0472i+.5),.42-.50E(i)", turn: "0,30E(i),60i+28.6+23sin(3i)", scale: ".80,.80,.80" }),
      part("petal", "Petals", 0, "(.05+1.22v, (.07+.56v^.75*sqrt(max(0,1-v^7)))u+.24v^2, .75v(1.25-b)+.20v-.20v^3+.17u v-.10S(-u)^2*v+.03)",
        "hsv(46+(h-46)S(9v-4.4), max(.96(1-S(2.1v-.10)),.50S(2.4v-1.1)(.25+.75u^2)), 1-.05exp(-9abs(sin(5u)))v)", {
          ...f, range: across, repeat: 5, repeatFrom: 1, turn: "0,0,72i", fine: [44, 50], rough: 0.42, thin: 0.55, bump: 0.05,
        }),
      part("tube", "Flower tubes", 2, "((.075+.02v)cos(u), (.075+.02v)sin(u), .08-.85v)", "hsv(h+10,.25+.3v,.95-.25v)", { ...f, fine: [16, 8], rough: 0.5 }),
      part("bud", "Buds", 3, "(.15sin(pi v^1.5)^.8*(1+.12cos(5u+9v))cos(u), .15sin(pi v^1.5)^.8*(1+.12cos(5u+9v))sin(u), 1.05v)", "hsv(h,.35+.35cos(5u+9v)^2,1-.12cos(5u+9v))", {
        parent: "bunch", repeat: 6, move: ".45cos(1.0472i),.45sin(1.0472i),.05", turn: "0,24+10sin(4i),60i", scale: ".78,.78,.75+.3R(i)", fine: [40, 44], rough: 0.45, thin: 0.3,
      }),
      part("leaf", "Leaves", 4, "(2.65v, .50sin(pi v^.80)^.85*u, -.42v^2+.20abs(u)sin(pi v)-.018abs(sin(16pi(v-.12abs(u)))))", leafy, {
        parent: "bunch", range: across, repeat: 9, move: "0,0,-.62-.03i", turn: "0,4+9sin(4i),40i+12", scale: ".86+.24R(3i),.95,1", fine: [40, 110], rough: 0.3, thin: 0.35, bump: 0.15,
      }),
      part("branch", "Branch", 4, "(.10sin(4v)+(.17-.03v+.012sin(40v))cos(u), .42-.45v^3+(.17-.03v+.012sin(40v))sin(u), 2.85v)", "mix(#6f675a,#8f9a62,v^2+.15sin(40v))", { fine: [28, 80], rough: 0.8, bump: 0.7 }),
    ],
  };
}

export function flamelily() {
  const f = { parent: "bloom" };
  const X = pick(-0.95, 1.1, -0.75), Y = pick(-0.55, -0.35, -0.5), Z = pick(2.75, 1.75, 0.55);
  const bend = (a, c, b) => `(${a})(1-v)^2+2v(1-v)(${c})+(${b})v^2`;
  return {
    view: { size: 6.6, z: 2.5, yaw: 6, pitch: 5, zoom: 1, detail: "3" },
    vars: { b: [1, 0, 1.15, 0.01], h: [2, 0, 360, 1] },
    functions: [R, S, veins,
      "P(v) = .13 + 1.05v - b(.05v+.62v^3)", // how far out a petal is
      "Q(v) = -.95v(1-b) + b(1.75v^2-.42sin(pi v))", // and how high: it dips, then flies up
      "N(z) = .14sin(2.1z)",
    ].join("\n"),
    steps: [
      ["Shape a petal", "Long and narrow. $sin(27v)$ ruffles its edges, and only its edges, because it is multiplied by $u^2$."],
      ["Let it fly up", "Six copies, $60°$ apart, bend back until they stand like flames. Slide $b$ to open them."],
      ["Spread the stamens", "Six long stamens stand out sideways. Each ends in a bar of pollen that rocks when a butterfly touches it."],
      ["Hang three flowers", "The flowers hang head down from thin stalks. Flame lilies grow wild in Nigeria."],
      ["Climb", "The leaves end in curls that hold on to other plants. Do not eat it: every part is poisonous."],
    ],
    nodes: [
      group("bloom", "Flame lily", 0, { repeat: 3, repeatFrom: 3, move: `${X},${Y},${Z}`, turn: `${pick(10, 12, 8)},${pick(-6, 8, -5)},25i`, scale: three(() => pick(1, 0.86, 0.74)).join(",") }),
      part("petal", "Petals", 0, "(P(v)+.10u^2*sin(27v+2u)*S(4v)*S(5-5v), .20sin(pi(.05+.95v^.85))^.75*u*(1+.10sin(27v)), Q(v)+.05u^2*cos(27v))",
        "hsv(50+(h-50)S(2.6v-.55)(1-.75u^6*S(2.2-2v)), .97-.12u^2, .93+.07v)", { ...f, range: across, repeat: 6, repeatFrom: 1, turn: "0,0,60i", fine: [26, 110], rough: 0.4, thin: 0.55, bump: 0.05 }),
      part("filament", "Stamens", 2, "(.10+1.12v, .020cos(u), -.05-.42v+.40v^2+.020sin(u))", "hsv(70-22v,.6,.80+.18v)", { ...f, repeat: 6, turn: "0,0,60i+30", fine: [8, 24], rough: 0.5 }),
      part("anther", "Pollen", 2, ball, "hsv(36+8sin(9v),.85,.88)", { ...f, repeat: 6, move: "1.24cos(1.0472i+.5236),1.24sin(1.0472i+.5236),-.07", turn: "0,0,60i+30", scale: ".035,.155,.038", fine: [14, 18], rough: 0.8 }),
      part("ovary", "Ovary", 2, "(.10sin(pi v)^.6*(1+.14cos(3u))cos(u), .10sin(pi v)^.6*(1+.14cos(3u))sin(u), .06-.36v)", "hsv(92,.6,.62)", { ...f, fine: [30, 20], rough: 0.4 }),
      part("style", "Style", 2, "(.05+1.0v+.010cos(u), .016cos(u), -.30-.05v+.014sin(u))", "hsv(88,.55,.75)", { ...f, turn: "0,0,-75", fine: [8, 16], rough: 0.5 }),
      part("stalk", "Flower stalks", 3, `(${bend("N(" + Z + "+.7)", X, X)}+.032cos(u), ${bend(".45", Y, Y)}+.022sin(u), ${bend(Z + "+.7", Z + "+2.7", Z)}+.022sin(u))`, "hsv(94,.52,.42+.2v)", { repeat: 3, fine: [12, 50], rough: 0.6 }),
      part("stem", "Climbing stem", 4, "(N(5.1v)+(.055-.03v)cos(u), .45+(.055-.03v)sin(u), 5.1v)", "hsv(98,.55,.36+.22v)", { fine: [14, 90], rough: 0.6 }),
      part("leaf", "Leaves", 4, "(1.45v-.16S(8v-7)^2, .27sin(pi v^.55)^.9*S(6.6-7v)*u+.012u, -.22v^2+.12abs(u)sin(pi v)+.42S(6v-5)^1.5)", leafy, { range: across, repeat: 13, move: "N(.35+.37i),.45,.35+.37i", turn: "0,-22+9sin(5i),137.5i+25", scale: "1-.03i,1-.03i,1", fine: [24, 70], rough: 0.35, thin: 0.3, bump: 0.15 }),
    ],
  };
}

export function strelitzia() {
  const f = { parent: "bird" };
  const X = pick(-0.35, 0.75, -0.35), Y = pick(-0.5, 0.25, 0.55), Z = pick(3.0, 2.15, 4.0);
  return {
    view: { size: 7.2, z: 2.9, yaw: 6, pitch: 6, zoom: 1, detail: "3" },
    vars: { b: [1, 0.15, 1.2, 0.01], h: [26, 0, 360, 1] },
    functions: [R, S, veins].join("\n"),
    steps: [
      ["Make the beak", "A long cone with a sharp tip. It is a leaf folded into a boat, and the flowers wait inside it."],
      ["Raise the crest", "Five orange blades, each about $20°$ on from the last. Slide $b$ to open the fan."],
      ["Add the blue arrows", "Two blue petals are locked together like an arrow head. A bird that lands on them gets pollen on its feet."],
      ["Three birds", "The whole head is repeated, turned and shrunk."],
      ["Paddle leaves", "Each leaf is as long as an arm, on a stalk of its own."],
    ],
    nodes: [
      group("bird", "Bird of paradise", 0, { repeat: 3, repeatFrom: 3, move: `${X},${Y},${Z}`, turn: `0,${pick(-8, -12, -10)},${pick(-14, 22, 196)}`, scale: three(() => pick(1, 0.78, 0.74)).join(",") }),
      part("beak", "Beak", 0, "(-.28+2.45v, .19(1-v)^.75*S(7v)^.5*cos(u), .27(1-v)^.75*S(7v)^.5*sin(u)-.10(1-v)^2+.03)", "mix(mix(#5d8a48,#7a4a78,S(1.5v-.15+.35sin(u))),#d8412f,S(3.2sin(u)-2.2)S(6v))", { ...f, fine: [50, 70], rough: 0.4, bump: 0.12 }),
      part("crest", "Orange crest", 1, "(1.78v, .235sin(pi(.04+.96v^.72))^.85*u, .13u^2*(1-v)+.10sin(3v))", "hsv(h+15(1-v)-6abs(u), .96-.25exp(-20abs(u))*(1-v), .98-.10exp(-6abs(sin(8u))))", {
        ...f, range: across, repeat: 5, move: ".52-.16i,.05sin(3i),.10", turn: "68+14sin(4i),-(20+b(24+21i)),7sin(5i)", scale: "1-.05abs(i-2),1,1", fine: [30, 40], rough: 0.4, thin: 0.5, bump: 0.05,
      }),
      part("arrow", "Blue arrows", 2, "(1.42v, (.028+.17S(9v-4.4)(1-v)^.7)u, .10u^2*(1-v)+.04sin(3v))", "hsv(236-14v,.86,.50+.42v+.15exp(-14abs(u)))", { ...f, range: across, repeat: 2, move: ".44-.24i,-.10,.12", turn: "72,-(14+b(20+27i)),-9", fine: [24, 60], rough: 0.35, thin: 0.3 }),
      part("stem", "Stems", 3, `(${pick(0, 0.25, -0.1)}(1-v)+(${X}-.10)v+(.085-.015v)cos(u), ${pick(0, 0.2, 0.4)}(1-v)+(${Y})v+(.085-.015v)sin(u), (${Z}+.02)v)`, "mix(#4f7a3c,#86a05a,v+.1sin(3u))", { repeat: 3, fine: [18, 20], rough: 0.5, bump: 0.15 }),
      group("paddle", "Leaves", 4, { repeat: 7, move: ".12cos(2.4i),.25+.12sin(2.4i),0", turn: "0,-(66+9sin(5i)),51.4i+38", scale: ".92+.22R(3i),1,1" }),
      part("leafstalk", "Leaf stalks", 4, "(1.45v, (.06-.02v)cos(u), (.06-.02v)sin(u))", "hsv(100,.5,.38+.1v)", { parent: "paddle", fine: [12, 8], rough: 0.5 }),
      part("leaf", "Blades", 4, "(1.40+1.75v, .47sin(pi v^.72)^.72*u, .22abs(u)sin(pi v)-.30v^2-.012abs(sin(18pi v)))", "hsv(128-16exp(-30abs(u)),.52-.2exp(-30abs(u)),.30+.22exp(-30abs(u))+.05abs(sin(18pi v))+.04sin(5i))", { parent: "paddle", range: across, fine: [36, 100], rough: 0.32, thin: 0.3, bump: 0.12 }),
    ],
  };
}

export function passionflower() {
  const f = { parent: "bloom" };
  return {
    view: { size: 5.6, z: 2.15, yaw: 8, pitch: 10, zoom: 1, detail: "3" },
    vars: { n: [120, 20, 160, 1], h: [268, 0, 360, 1] },
    functions: [R, S, veins,
      "L(q) = exp(-(q/.40)^2)", // one finger of a leaf
      "B(v) = 3.0sin(2.2v)", "D(v) = .55+.35cos(4v)",
      "F(v) = -2.6+5.2v", "G(v) = 1.75-.30cos(4.4v)-1.0v",
    ].join("\n"),
    steps: [
      ["Ten petals", "Five are sepals and five are petals, but they look nearly the same. Copy $i$ is turned $36° i$."],
      ["Comb the crown", "Each thread changes colour along its length: dark, white, then blue. Together they draw rings. Slide $n$."],
      ["The centre", "Five stamens and three styles stand on one column, high enough to brush the back of a big bee."],
      ["Climb the wire", "The vine holds on with tendrils: springs that wind themselves up."],
      ["Leaves with fingers", "$e^{-(q/.4)^2}$ is a bump. Three bumps make a leaf with three fingers. The fruit is what we drink as passion juice."],
    ],
    nodes: [
      group("bloom", "Passion flower", 0, { move: "0,-.55,2.45", turn: "64,0,-6" }),
      part("petal", "Petals", 0, "(.10+1.52v, .33sin(pi(.10+.86v^.95))^.7*u, .10v-.24v^2+.10u^2+.04(i-2floor(i/2)))", "hsv(h+6,.10+.16exp(-7abs(sin(5u)))+.26v^2+.07(i-2floor(i/2)),1-.05exp(-7abs(sin(5u))))", { ...f, range: across, repeat: 10, repeatFrom: 0, turn: "0,0,36i", fine: [34, 40], rough: 0.45, thin: 0.55, bump: 0.05 }),
      part("crown", "Crown of threads", 1, "(.26+(.94+.10R(i))v, .016(1-.5v)cos(u)+.05sin(9v+2i)v^2, .16+.12v-.12v^2+.05sin(3i)v+.016sin(u))", "mix(mix(#3d1152,#fbf6ff,S(16v-4.6)),#4058d6,S(16v-9.4))", { ...f, repeat: "n", turn: "0,0,360i/n", fine: [6, 30], rough: 0.5, thin: 0.3 }),
      part("inner", "Short threads", 1, "(.20+.20v, .012cos(u), .16+.24v+.012sin(u))", "mix(#5a1a63,#c9407f,v)", { ...f, repeat: 60, turn: "0,0,6i", fine: [5, 8], rough: 0.5 }),
      part("disc", "Cup", 1, "(.34v cos(u), .34v sin(u), .10+.08v^2)", "mix(#cfd98a,#4a1650,S(4v-2))", { ...f, fine: [40, 10], rough: 0.5 }),
      part("column", "Column", 2, "((.075+.02cos(9v))cos(u), (.075+.02cos(9v))sin(u), .10+.62v)", "hsv(84,.42,.80)", { ...f, fine: [20, 24], rough: 0.4 }),
      part("arm", "Stamens", 2, "(.05+.42v, .035cos(u), .56+.10v-.12v^2+.022sin(u))", "hsv(82,.42,.86)", { ...f, repeat: 5, turn: "0,0,72i+18", fine: [10, 12], rough: 0.4 }),
      part("anther", "Pollen", 2, ball, "hsv(48+6sin(12v),.86,.96)", { ...f, repeat: 5, move: ".47cos(1.2566i+.3142),.47sin(1.2566i+.3142),.53", turn: "0,0,72i+18", scale: ".07,.17,.045", fine: [16, 20], rough: 0.85 }),
      part("ovary", "Ovary", 2, ball, "hsv(78,.45,.86)", { ...f, move: "0,0,.80", scale: ".12,.12,.15", fine: [24, 18], rough: 0.3 }),
      part("style", "Styles", 2, "(.42v+(.022+.06S(12v-10)sin(pi S(1.02-v)^.4))cos(u), (.022+.06S(12v-10)sin(pi S(1.02-v)^.4))sin(u), .90+.20v-.14v^2+.02sin(u))", "mix(#8a3a8f,#5a1c6e,S(12v-10))", { ...f, repeat: 3, turn: "0,0,120i+50", fine: [14, 36], rough: 0.45 }),
      part("vine", "Vine", 3, "(F(v)+.02cos(u), .30+.05cos(u), G(v)+.05sin(u))", "hsv(96,.5,.34+.12sin(3v)^2)", { fine: [14, 90], rough: 0.6, bump: 0.2 }),
      part("stalk", "Flower stalk", 3, "(.05cos(u), .30-.72v+.02sin(u), G(.5)+(2.40-G(.5))sin(1.5708v)+.045sin(u))", "hsv(92,.45,.5)", { fine: [12, 20], rough: 0.6 }),
      part("tendril", "Tendrils", 3, "(.55v+.10v cos(34v)+.012cos(u), -.12-.40v+.012sin(u), .30v+.10v sin(34v)+.012sin(u))", "hsv(88,.5,.62)", { repeat: 4, move: "F(.10+.26i),.30,G(.10+.26i)", turn: "0,20sin(3i),180(i-2floor(i/2))", fine: [6, 140], rough: 0.5 }),
      part("leaf", "Leaves", 4, "(v(.16+.98L(u)+.74(L(u-1.25)+L(u+1.25)))cos(u), v(.16+.98L(u)+.74(L(u-1.25)+L(u+1.25)))sin(u), .10v-.22v^2*cos(u)^2-.05v^2*cos(6u))",
        "hsv(112,.62-.2(exp(-14abs(u))+exp(-14abs(u-1.25))+exp(-14abs(u+1.25))),.30+.16v+.16(exp(-14abs(u))+exp(-14abs(u-1.25))+exp(-14abs(u+1.25)))+.04sin(5i))", {
          range: ["-pi", "pi", "0", "1"], repeat: 7, move: "F(.04+.15i),.24,G(.04+.15i)", turn: "78+12sin(4i),-90+180(i-2floor(i/2))+22sin(7i),14sin(5i)", scale: "1.12,1.12,1", fine: [120, 24], rough: 0.4, thin: 0.35, bump: 0.12,
        }),
    ],
  };
}

export function daffodils() {
  const f = { parent: "bloom" };
  const at = "X(i),Y(i),Z(i)";
  return {
    view: { size: 6.0, z: 2.05, yaw: 6, pitch: 8, zoom: 1, detail: "3" },
    vars: { n: [7, 1, 7, 1], h: [36, 0, 360, 1] },
    functions: [R, S, "X(i) = 1.28sin(2.1i)", "Y(i) = .25-.16i", "Z(i) = 3.35-.33i", "A(i) = .42sin(2.1i)",
      "E(v) = (.17+.09v+.17S(3v-2)^2)S(14v)",
    ].join("\n"),
    steps: [
      ["Shape a petal", "Broad, with a small point. Six of them, $60°$ apart, and every second one lies behind."],
      ["Blow the trumpet", "A tube of radius $E(v)$ that opens at the end. $sin(11u)$ frills its edge."],
      ["Plant a bunch", "Flower $i$ sits at $x = 1.28 sin(2.1i)$, and each is a little lower than the last. Slide $n$."],
      ["Bend the necks", "The bud points up, and the neck bends when the flower opens, so rain cannot fill the trumpet."],
      ["Stems and leaves", "Long flat leaves. Everything grows again each year from a bulb under the ground."],
    ],
    nodes: [
      group("bloom", "Daffodils", 0, { repeat: "n", repeatFrom: 2, move: at, turn: "76+6sin(3i),0,57.3A(i)", scale: ".80,.80,.80" }),
      part("petal", "Petals", 0, "(.10+.92v, .40sin(pi(.10+.90v^.85))^.75*u, .02-.05(i-2floor(i/2))+.16v-.22v^2+.07u^2+.02sin(6u+4v)v)", "hsv(52,.42+.34(1-v)-.12exp(-7abs(sin(5u))),1-.05exp(-7abs(sin(5u))))", { ...f, range: across, repeat: 6, repeatFrom: 0, turn: "0,0,60i", fine: [34, 34], rough: 0.45, thin: 0.6, bump: 0.05 }),
      part("trumpet", "Trumpet", 1, "((E(v)+.030sin(11u)S(4v-3))cos(u), (E(v)+.030sin(11u)S(4v-3))sin(u), .80v+.03cos(11u)S(4v-3))", "hsv(h+12(1-v),.92,.90+.10v-.07abs(sin(6u)))", { ...f, fine: [110, 44], rough: 0.45, thin: 0.5, bump: 0.05 }),
      part("stamen", "Stamens", 1, "(.05+(.012+.022S(9v-6)sin(pi S(1.02-v)^.5))cos(u), (.012+.022S(9v-6)sin(pi S(1.02-v)^.5))sin(u), .52v)", "hsv(50,.75,.98)", { ...f, repeat: 6, turn: "0,0,60i", fine: [8, 20], rough: 0.7 }),
      part("neck", "Necks", 3, "((.055+.045exp(-(6(v-.35))^2))cos(u), -.34v^2+(.055+.045exp(-(6(v-.35))^2))sin(u)cos(1.2v), -.50sin(1.5708v)+.05sin(u)sin(1.2v))", "hsv(76+16v,.55,.72-.2v)", { ...f, fine: [18, 30], rough: 0.5 }),
      part("stem", "Stems", 4, "(.45X(i)(1-v)+(X(i)-.30sin(A(i)))v+.05cos(u), .25(1-v)+(Y(i)+.30cos(A(i)))v+.05sin(u), (Z(i)-.37)v)", "hsv(98,.5,.36+.16v)", { repeat: "n", fine: [12, 14], rough: 0.5 }),
      part("leaf", "Leaves", 4, "(.10+.12v+.75v^3, .105sin(pi(.16+.84v^.9))^.6*u, 2.35v-.55v^3+.03u^2)", "hsv(128-8exp(-9abs(u)),.46,.42+.18v+.08exp(-9abs(u)))", { range: across, repeat: 16, move: ".75sin(2.1i),.25+.30sin(3.7i),0", turn: "0,0,137.5i", scale: "1,1,.72+.42R(3i)", fine: [12, 36], rough: 0.4, thin: 0.25 }),
      part("soil", "Soil", 4, "(1.75v cos(u), .2+1.05v sin(u), .10(1-v^2)+.02sin(19v cos(u))sin(17v sin(u))-.04)", "mix(#4a3524,#6f8a3c,.35+.3sin(23v cos(u))sin(19v sin(u)))", { fine: [80, 40], rough: 1, bump: 1.3 }),
    ],
  };
}

export function morningglory() {
  const f = { parent: "bloom" };
  const turn = "-90+66sin(2.0944i)", rad = "(-1.5708+1.152sin(2.0944i))";
  return {
    view: { size: 6.4, z: 2.45, yaw: 6, pitch: 7, zoom: 1, detail: "3" },
    vars: { b: [1, 0.05, 1.1, 0.01], h: [220, 0, 360, 1] },
    functions: [R, S, veins,
      "E(v) = .055 + .11v + b(.16v^3 + .56v^7)", // how wide the funnel is
      "K(u) = exp(-(sin(2.5u)/.20)^2)", // the star
      "A(z) = 3.4z",
    ].join("\n"),
    steps: [
      ["Make a funnel", "All the petals are joined in one piece. Its radius is $E(v)$: $v^7$ stays small for long, then opens fast."],
      ["Paint a star", "$sin(2.5u)$ is $0$ at five places round the flower. There a pale ray shines. Slide $b$: it opens at dawn and closes by noon."],
      ["Climb a pole", "The vine is a helix: $x$ and $y$ go round while $z$ goes up."],
      ["Hang out the flowers", "Flowers and twisted buds come out all along the vine."],
      ["Heart-shaped leaves", "The two round lobes at the back come from taking $abs(u)$ away near the root."],
    ],
    nodes: [
      group("bloom", "Morning glory", 0, { repeat: 7, repeatFrom: 3, move: `(.95+.10sin(5i))cos${rad},(.95+.10sin(5i))sin${rad},.95+.60i`, turn: `0,${"64+8sin(3i)"},${turn}`, scale: ".96-.05i,.96-.05i,.96-.05i" }),
      part("funnel", "Funnel", 0, "(E(v)(1+.035cos(5u)v^4)cos(u), E(v)(1+.035cos(5u)v^4)sin(u), 1.05v-.10b v^9-.85)", "hsv(h+16K(u)-8v, (.88-.66K(u))S(5v-3.3)+.10, 1-.22S(5v-3.4)(1-K(u))+.0v)", { ...f, fine: [120, 70], rough: 0.42, thin: 0.6, bump: 0.04 }),
      part("throat", "Stamens", 1, "((.012+.018S(9v-6)sin(pi S(1.02-v)^.5))cos(u)+.04, (.012+.018S(9v-6)sin(pi S(1.02-v)^.5))sin(u), .62v-.78)", "hsv(50,.35,1)", { ...f, repeat: 5, turn: "0,0,72i", fine: [8, 16], rough: 0.7 }),
      part("cup", "Green cups", 3, "(.05+.09sin(pi v)^.5+.03v, .10(1-v)^.6*u, -.92+.34v)", "hsv(100,.55,.36+.2v)", { ...f, range: across, repeat: 5, turn: "0,0,72i", fine: [10, 14], rough: 0.6 }),
      part("pole", "Pole", 2, "((.075+.012exp(-(9sin(3.6pi v))^2))cos(u), (.075+.012exp(-(9sin(3.6pi v))^2))sin(u), 5.4v)", "mix(#c9a25c,#8d6a34,.35+.2sin(9u)+.5exp(-(9sin(3.6pi v))^2))", { fine: [24, 120], rough: 0.6, bump: 0.3 }),
      part("vine", "Vine", 2, "((.13+.032cos(u))cos(A(5.3v)), (.13+.032cos(u))sin(A(5.3v)), 5.3v+.036sin(u))", "hsv(98,.5,.38+.12v)", { fine: [10, 260], rough: 0.6 }),
      part("stalk", "Flower stalks", 3, `((.12+.18v)cos${rad}+.022cos(u), (.12+.18v)sin${rad}+.022sin(u), .95+.60i-.75+.33v^.7)`, "hsv(96,.5,.45)", { repeat: 7, fine: [8, 10], rough: 0.6 }),
      part("bud", "Buds", 3, "(.10sin(pi v^.8)^.8*(1+.16cos(5u+13v))cos(u), .10sin(pi v^.8)^.8*(1+.16cos(5u+13v))sin(u), .85v+.05)", "hsv(h+8,.30+.5v+.12cos(5u+13v),1-.18cos(5u+13v))", { repeat: 6, move: "0,0,1.2+.68i", turn: "0,52+8sin(4i),150i+200", fine: [40, 50], rough: 0.45, thin: 0.3 }),
      part("leaf", "Leaves", 4, "(.38+1.0v-.50abs(u)^1.3*(1-v)^3, .56sin(pi(.20+.80v^.75))^.9*u, .10-.30v^2+.12abs(u)-.02abs(sin(6pi(v-.3abs(u)))))", leafy, { range: across, repeat: 17, move: "0,0,.35+.29i", turn: "0,14+12sin(5i),137.5i+30", scale: "1.02-.022i,1.02-.022i,1", fine: [40, 50], rough: 0.42, thin: 0.35, bump: 0.15 }),
      part("leafstalk", "Leaf stalks", 4, "(.42v, .02cos(u), .02sin(u)+.10v)", "hsv(96,.5,.42)", { repeat: 17, move: "0,0,.35+.29i", turn: "0,14+12sin(5i),137.5i+30", fine: [8, 4], rough: 0.6 }),
    ],
  };
}
