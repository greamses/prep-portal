/* Five more bright models, and the rules of fairground.js: few formulas, many copies, colour worked out
   from the number of the copy. The merry-go-round, the xylophone and the planets move while time runs.
   C(q) is the trick behind every box with round corners: a sine that stays near 1 or -1 for longer. */
const turn = ["0", "2pi", "0", "1"], ball = "(cos(u) sin(pi v), sin(u) sin(pi v), -cos(pi v))";
const J = "J(q) = q - floor(q)", R = "R(q) = sin(3.88322q + 1)*4375.8 - floor(sin(3.88322q + 1)*4375.8)";
const S = "S(q) = max(0, min(1, q))", C = "C(q) = sign(q)abs(q)^.3";
const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, range: turn, ...more });
const paint = { rough: 0.25, bump: 0 }, chrome = { stuff: "metal", metal: 1, rough: 0.18, bump: 0 };
/** A box with round corners, this long, wide and high from its middle. */
const box = (a, b, c) => `(${a}C(cos(u))C(sin(pi v)), ${b}C(sin(u))C(sin(pi v)), -${c}C(cos(pi v)))`.replace(/(^\(|, |-)1C/g, "$1C");

/* ── a danfo, the yellow bus of Lagos ─── */
export function danfo() {
  return {
    view: { size: 5.6, z: 1.35, yaw: 32, pitch: 14, zoom: 1, detail: "3" },
    vars: { h: [0, 0, 360, 1], n: [11, 1, 14, 1] },
    functions: [J, S, C,
      "K(v) = -C(cos(pi v))", // how high up the body: -1 to 1
      "G(z) = S(30(z-1.40))S(30(1.92-z))", // the band the windows sit in
      "M(x,y) = max(S(9abs(sin(3.2x+.5))-1.4)S(20(1.72-abs(x))), S(24(.70-abs(y)))S(20(abs(x)-1.74)))",
    ].join("\n"),
    steps: [
      ["Shape the body", "A box with round corners: $C(q)$ holds a sine near $1$ for longer. The front leans back by $.42max(0, K(v))$."],
      ["Put it on wheels", "One tyre, repeated $4$ times. Each is a circle of circles."],
      ["Lights and mirrors", "The lamps in front are pale and those behind are red: one formula, two colours."],
      ["Load the roof", "Bars, then bags. The colour of a bag comes from its number $i$. Slide $n$ to load more."],
      ["Take the road", "The white dashes are one strip, repeated $7$ times."],
    ],
    nodes: [
      part("body", "Body", 0, "(2.15C(cos(u))C(sin(pi v))-.42max(0,K(v))max(0,cos(u)), .92C(sin(u))C(sin(pi v))(1-.12max(0,K(v))), 1.27+.88K(v))",
        "mix(mix(#f7b70c,#17181c,max(S(60(.075-abs(z-1.17))),S(60(.03-abs(z-.98))))),#a9dcef,G(z)M(x,y))", { fine: [260, 150], rough: 0.16, bump: 0 }),
      part("skirt", "Under the body", 0, box("2.05", ".84", ".12").replace(", -.12C", ", .40-.12C"), "#23252b", { fine: [60, 20], rough: 0.8 }),
      part("tyre", "Tyres", 1, "((.30+.13cos(2pi v))cos(u), .12sin(2pi v), (.30+.13cos(2pi v))sin(u))", "mix(#1b1c20,#3b3d44,S(4cos(2pi v)-3)S(6sin(60u)))", { repeat: 4, move: "2.6J(i/2)*2-1.3,1.74floor(i/2)-.87,.43", fine: [130, 24], rough: 0.9 }),
      part("hub", "Hubcaps", 1, "(.21v cos(u), .13(1-v^2)+.02cos(5u)v(1-v)*4, .21v sin(u))", "#e6eaf0", { repeat: 4, move: "2.6J(i/2)*2-1.3,1.78floor(i/2)-.89,.43", scale: "1,2floor(i/2)-1,1", fine: [60, 16], ...chrome }),
      part("bumper", "Bumpers", 2, box(".09", ".96", ".09"), "#e6eaf0", { repeat: 2, move: "4.36i-2.18,0,.56", fine: [60, 24], ...chrome }),
      part("lamp", "Lamps", 2, "(.07cos(u)sin(pi v), .15sin(u)sin(pi v), -.15cos(pi v))", "hsv(46-46floor(i/2),.22+.70floor(i/2),1)", { repeat: 4, move: "2.13-4.25floor(i/2),1.24J(i/2)*2-.62,.86", fine: [36, 24], rough: 0.1, bump: 0, glow: 0.35 }),
      part("mirror", "Mirrors", 2, box(".04", ".10", ".15"), "#17181c", { repeat: 2, move: "1.50,2.08i-1.04,1.52", fine: [30, 20], ...paint }),
      part("rack", "Roof rack", 3, "(.028cos(u), 1.5v-.75, .028sin(u))", "#e6eaf0", { repeat: 8, move: ".46i-1.85,0,2.24", fine: [12, 3], ...chrome }),
      part("rail", "Rails", 3, "(3.3v-1.88, .03cos(u), .03sin(u))", "#e6eaf0", { repeat: 4, move: "0,1.5J(i/2)*2-.75,2.24+.20floor(i/2)", fine: [12, 3], ...chrome }),
      part("bag", "Bags", 3, box("1", "1", "1"), "hsv(h+47i,.82-.55S(6abs(sin(4z+3x))-5),.95)", { repeat: "n", move: ".55(i-6floor(i/6))-1.62+.16floor(i/6),.36(2J(i/2)*2-1)*(1-floor(i/12)),2.46+.36floor(i/6)", turn: "0,0,17i", scale: ".27+.03J(.37i),.30,.19+.03J(.7i)", fine: [48, 30], stuff: "cloth", rough: 0.7, bump: 0.3 }),
      part("roll", "Rolled mats", 3, "(.13cos(u)(1-v^20), 1.5v-.75, .13sin(u)(1-v^20))", "hsv(h+150+80i+70floor(7v),.80,.92)", { repeat: 2, move: "1.12+.25i,0,2.36-.02i", fine: [40, 70], stuff: "cloth", rough: 0.7 }),
      part("road", "Road", 4, "(3.4v cos(u), 2.5v sin(u), -.10v^60)", "mix(#4b4e57,#63666f,.5+.5sin(61u v)sin(83v))", { fine: [150, 40], rough: 0.95, bump: 0.8 }),
      part("dash", "Dashes", 4, "(.28C(cos(u))v, .05C(sin(u))v, .012)", "#fdfbf2", { repeat: 7, move: ".85(i-3),-1.45,0", fine: [40, 3], rough: 0.8 }),
    ],
  };
}

/* ── a merry-go-round ─── */
export function carousel() {
  // a place on horse k: p forward, q to its left, z up; carried round and up and down
  const ride = (p, q, z, k = "i") => `((1.95+${q})cos(A(${k},t))-(${p})sin(A(${k},t)), (1.95+${q})sin(A(${k},t))+(${p})cos(A(${k},t)), 1.18+H(${k},t)+${z})`;
  return {
    view: { size: 7.4, z: 2.05, yaw: 20, pitch: 8, zoom: 1, detail: "3" },
    vars: { h: [0, 0, 360, 1], a: [0, 0, 6.28, 0.01] },
    functions: [J, S, "A(k,t) = pi k/4 + a + .3t", "H(k,t) = .16sin(1.6t + 2.4k)"].join("\n"),
    steps: [
      ["Lay the platform", "A round floor. $floor(16u/pi)$ counts its $32$ tiles."],
      ["Raise the middle", "A post whose stripes climb, because the colour depends on $u$ and $v$ together."],
      ["Stretch the roof", "A cone with a wavy hem: $cos(16u)$ makes the $16$ scallops."],
      ["Shape the horses", "Body, neck, head and legs are round tubes. $A(i)$ carries each of the $8$ horses to its own place."],
      ["Dress them", "Mane, tail and saddle take their colours from the number of the horse."],
      ["Start the music", "Run time. $A$ grows, so the ring turns, and $H = .16sin(1.6t + 2.4i)$ lifts the horses one after another."],
    ],
    nodes: [
      part("floor", "Platform", 0, "(2.75v cos(u), 2.75v sin(u), .34)", "hsv(h+40+22.5floor(16(u-a-.3t)/pi),.55-.45max(0,sign(sin(3pi v))),.98)", { fine: [256, 40], ...paint }),
      part("side", "Its edge", 0, "((2.75+.10sin(pi v))cos(u), (2.75+.10sin(pi v))sin(u), .34v)", "hsv(h+330,.80-.72max(0,sign(sin(24(u-a-.3t)))),.95)", { fine: [288, 14], ...paint }),
      part("post", "Middle", 1, "((.52+.05sin(10pi v)^8)cos(u), (.52+.05sin(10pi v)^8)sin(u), .34+2.7v)", "hsv(h+30floor(6J((4(u-a-.3t)+14v)/6.2832))*2,.62,1)", { fine: [150, 150], ...paint }),
      part("roof", "Roof", 2, "(2.95v cos(u), 2.95v sin(u), 4.25-1.05v^.8-.10v^6*(1+cos(16(u-a-.3t))))", "hsv(h+330+45floor(8J(4(u-a-.3t)/pi)),.82-.76max(0,sign(sin(8(u-a-.3t)))),.98)", { fine: [320, 50], stuff: "cloth", rough: 0.6 }),
      part("band", "Painted band", 2, "((2.72+.05cos(2pi v))cos(u), (2.72+.05cos(2pi v))sin(u), 3.10+.16sin(2pi v))", "hsv(h+200+60floor(2J(8(u-a-.3t)/pi)),.80,.95)", { fine: [256, 16], ...paint }),
      part("ball", "Golden ball", 2, "(.17cos(u)sin(pi v), .17sin(u)sin(pi v), 4.36-.20cos(pi v))", "#f3c13a", { stuff: "metal", metal: 1, rough: 0.2, fine: [36, 24] }),
      part("pole", "Poles", 3, "(1.95cos(A(i,t))+.035cos(u), 1.95sin(A(i,t))+.035sin(u), .34+2.72v)", "mix(#fff3c4,#d79a1f,.5+.5sin(2u+60v))", { repeat: 8, stuff: "metal", metal: 0.8, rough: 0.25, fine: [14, 60] }),
      part("body", "Horses", 3, ride("-.36cos(pi v)", ".15sin(pi v)^.6*cos(u)", ".17sin(pi v)^.6*sin(u)+.03cos(2pi v)"), "hsv(h+45i,.34,1)", { repeat: 8, fine: [30, 30], rough: 0.2, bump: 0 }),
      part("neck", "Necks", 3, ride(".22+.20v+(.125-.045v)sin(u)*.8", "(.09-.03v)cos(u)", ".04+.38v-(.125-.045v)sin(u)*.45"), "hsv(h+45i,.34,1)", { repeat: 8, fine: [22, 14], rough: 0.2, bump: 0 }),
      part("head", "Heads", 3, ride(".48-.17cos(pi v)+.035sin(pi v)sin(u)", "(.072-.02v)sin(pi v)^.6*cos(u)", ".41+.09cos(pi v)+(.088-.03v)sin(pi v)^.6*sin(u)"), "hsv(h+45i,.34+.3S(6v-5),1-.12S(6v-5))", { repeat: 8, fine: [22, 20], rough: 0.2, bump: 0 }),
      part("leg", "Legs", 3, ride("(.24-.03v)(4J(floor(i/2)/2)-1)+.13sin(pi v)(4J(floor(i/2)/2)-1)+(.052-.022v)sin(u)", ".18J(i/2)*2-.09+(.052-.022v)cos(u)", "-.06-.44v+.05sin(2pi v)", "floor(i/4)"), "hsv(h+45floor(i/4),.34+.5S(30(v-.86)),1-.2S(30(v-.86)))", { repeat: 32, fine: [12, 20], rough: 0.2, bump: 0 }),
      part("mane", "Manes", 4, ride(".10+.24v+.05sin(26v)*.3-.05sin(u)", ".035cos(u)*sin(pi v)^.4", ".17+.40v+.075sin(u)*sin(pi v)^.4"), "hsv(h+45i+190,.80,.62+.32abs(sin(22v)))", { repeat: 8, fine: [14, 40], rough: 0.5 }),
      part("tail", "Tails", 4, ride("-.34-.20sin(2.2v)+.05sin(pi v)sin(u)", ".05sin(pi v)^.6*cos(u)", ".08-.42v^1.6+.04sin(pi v)sin(u)"), "hsv(h+45i+190,.80,.62+.32abs(sin(9v+3u)))", { repeat: 8, fine: [16, 26], rough: 0.5 }),
      part("saddle", "Saddles", 4, ride(".17(2v-1)", "(.165+.012cos(2pi v))cos(.5u)", ".04+(.165+.03(2v-1)^2)sin(.5u)"), "hsv(h+45i+120,.85-.6S(9(abs(2v-1)-.78)),.95)", { repeat: 8, fine: [40, 16], rough: 0.4 }),
      part("bulb", "Bulbs", 5, "(2.80cos(pi i/16+a+.3t)+.055cos(u)sin(pi v), 2.80sin(pi i/16+a+.3t)+.055sin(u)sin(pi v), 3.10-.055cos(pi v))", "hsv(h+45i,.35,.62+.38sin(4t-i))", { repeat: 32, fine: [12, 8], glow: 0.9, bump: 0, rough: 0.3 }),
    ],
  };
}

/* ── a gumball machine ─── */
export function gumballs() {
  return {
    view: { size: 6, z: 1.95, yaw: 28, pitch: 10, zoom: 1, detail: "3" },
    vars: { h: [0, 0, 360, 1], c: [20, 0, 360, 1] },
    functions: [J, R, S, C, "D(v) = 1.05 - .34S(2.6v)^.7 + .05sin(pi v)^2", "Q(i) = -.93 + 1.36(i+.5)/150", "P(i) = 2.39996i"].join("\n"),
    steps: [
      ["Cast the base", "A curve $D(v)$ is spun round the upright line, as on a potter's wheel."],
      ["Fit the metal", "Collar, plate and spout. Slide $c$ to turn the handle."],
      ["Pour in the gum", "$150$ balls lie against the glass. Each turns $137.5$ degrees from the last, the angle of sunflower seeds, so no two lie in line."],
      ["Fill to the top", "The same angle on a flat circle: ball $i$ is $sqrt(i)$ steps from the middle."],
      ["Close the glass", "A sphere that lets most light through, and a red lid."],
      ["Win a few", "Seven that got away."],
    ],
    nodes: [
      part("base", "Base", 0, "(D(v)cos(u), D(v)sin(u), 1.35v)", "hsv(h+356,.90,.86)", { fine: [120, 70], rough: 0.12, bump: 0 }),
      part("foot", "Foot", 0, "((1.08+.08cos(2pi v))cos(u), (1.08+.08cos(2pi v))sin(u), .06+.08sin(2pi v))", "#e6eaf0", { fine: [120, 14], ...chrome }),
      part("collar", "Collar", 1, "((.80+.09cos(2pi v))cos(u), (.80+.09cos(2pi v))sin(u), 1.38+.09sin(2pi v))", "#e6eaf0", { repeat: 2, move: "0,0,2.32i", scale: "1-.18i,1-.18i,1", fine: [120, 16], ...chrome }),
      part("plate", "Plate", 1, "(.86+.03C(sin(pi v)), .30C(cos(u))v, .86+.34C(sin(u))v)", "mix(#e6eaf0,#aab2bf,S(20(.03-abs(v-.86))))", { fine: [80, 20], ...chrome }),
      part("knob", "Handle", 1, "(.98+.07C(sin(pi v))*(1-v), .26C(cos(u))v*cos(c deg)-.08sin(u)v*sin(c deg), .92+.26C(cos(u))v*sin(c deg)+.08sin(u)v*cos(c deg))".replaceAll("c deg", "pi c/180"), "#c9d0da", { fine: [60, 16], ...chrome }),
      part("spout", "Spout", 1, "(.88+.30v, .20cos(u), .36-.10v+.15sin(u)*(1-.3v))", "#dfe4ec", { fine: [40, 10], ...chrome }),
      part("gum", "Gumballs", 2, ball, "hsv(h+45floor(8R(3i+1)),.82,.98)", { repeat: 150, move: "1.07sqrt(max(0,1-Q(i)^2))cos(P(i)),1.07sqrt(max(0,1-Q(i)^2))sin(P(i)),2.52+1.07Q(i)", scale: ".165,.165,.165", fine: [22, 16], rough: 0.12, bump: 0 }),
      part("top", "Top of the heap", 3, ball, "hsv(h+45floor(8R(3i+7)),.82,.98)", { repeat: 34, move: ".155sqrt(i)cos(P(i)),.155sqrt(i)sin(P(i)),3.02+.07R(i)", scale: ".165,.165,.165", fine: [22, 16], rough: 0.12, bump: 0 }),
      part("glass", "Glass", 4, "(1.27sin(.12+2.62v)cos(u), 1.27sin(.12+2.62v)sin(u), 2.54+1.27cos(.12+2.62v))", "hsv(200,.12,1)", { stuff: "jelly", alpha: 0.2, rough: 0.05, bump: 0, fine: [90, 60] }),
      part("lid", "Lid", 4, "(.70sin(pi v/2)cos(u), .70sin(pi v/2)sin(u), 3.72+.30cos(pi v/2)+.05S(10v-9))", "hsv(h+356,.90,.86)", { fine: [90, 30], rough: 0.12, bump: 0 }),
      part("button", "Lid knob", 4, "(.13cos(u)sin(pi v), .13sin(u)sin(pi v), 4.10-.13cos(pi v))", "#e6eaf0", { fine: [36, 24], ...chrome }),
      part("table", "Table", 5, "(2.35v cos(u), 2.35v sin(u), -.02-.08v^50)", "hsv(h+170+25max(0,sign(sin(5pi v))),.42,.95)", { fine: [120, 60], rough: 0.4, bump: 0 }),
      part("loose", "Loose balls", 5, ball, "hsv(h+51i,.80,.98)", { repeat: 7, move: "1.42+.38R(i),-1.05+.36i,.145", scale: ".165,.165,.165", fine: [30, 22], rough: 0.12, bump: 0 }),
    ],
  };
}

/* ── a xylophone whose bars are as long as their notes ask ─── */
export function xylophone() {
  return {
    view: { size: 6.6, z: 0.75, yaw: 24, pitch: 26, zoom: 1, detail: "3" },
    vars: { h: [0, 0, 360, 1], b: [3, 1, 6, 0.1] },
    functions: [J, S, C,
      "N(i) = floor((12i+5)/7)", // half steps above the lowest note
      "L(i) = 2.7*2^(-N(i)/24)",
      "B(i,t) = exp(-7J((b t-i)/10))", // how lately this bar was struck
    ].join("\n"),
    steps: [
      ["Count the notes", "$N(i) = floor((12i+5)/7)$ gives the steps of the major scale: $0, 2, 4, 5, 7, 9, 11, 12$ and on."],
      ["Cut the bars", "A bar one octave higher is shorter by $sqrt(2)$, so its length is $L(i) = 2.7*2^(-N/24)$."],
      ["Hang the pipes", "A pipe one octave higher is half as long: here the power is $-N/12$."],
      ["Stand it up", "Two leaning rails under the bars, and four legs."],
      ["Play a scale", "Run time. The bars light one after another, $b$ of them in a second."],
    ],
    nodes: [
      part("bar", "Bars", 0, "(.46(i-4.5)+.195C(cos(u))C(sin(pi v)), .5L(i)C(sin(u))C(sin(pi v)), 1.30-.05B(i,t)-.055C(cos(pi v)))", "hsv(h+33i,.88-.45B(i,t),.90+.10B(i,t))", { repeat: 10, fine: [90, 40], rough: 0.12, bump: 0, glow: 0.12 }),
      part("peg", "Pegs", 1, "(.46(floor(i/2)-4.5)+.05cos(u)sin(pi v), .34L(floor(i/2))(4J(i/2)-1)+.05sin(u)sin(pi v), 1.355-.05B(floor(i/2),t)-.045cos(pi v))", "#e6eaf0", { repeat: 20, fine: [20, 14], ...chrome }),
      part("pipe", "Pipes", 2, "(.46(i-4.5)+.15cos(u), .15sin(u), 1.14-1.12v*2^(-N(i)/12))", "mix(#ffe9a8,#d39a22,.5+.5sin(u+1))", { repeat: 10, stuff: "metal", metal: 0.35, rough: 0.2, bump: 0, fine: [40, 8] }),
      part("rail", "Rails", 3, "(4.9v-2.45, (.34L(9v)+.07C(cos(u)))(1-2i), 1.14+.07C(sin(u)))", "mix(#6b3f20,#b97a45,.5+.3sin(30v+2sin(40v))+.2sin(9u))", { repeat: 2, fine: [40, 80], rough: 0.4, bump: 0.1 }),
      part("end", "End pieces", 3, "(4.9i-2.45+.08C(cos(u)), (.34L(9i)+.12)(2v-1), 1.14+.10C(sin(u)))", "mix(#6b3f20,#b97a45,.5+.3sin(30v+2sin(40v))+.2sin(9u))", { repeat: 2, fine: [40, 30], rough: 0.4, bump: 0.1 }),
      part("leg", "Legs", 3, "(4.9floor(i/2)-2.45+(.12-.03v)cos(u)+.12v(2floor(i/2)-1), (.34L(9floor(i/2))+.10v)(4J(i/2)-1)+(.12-.03v)sin(u), 1.10-1.10v)", "mix(#6b3f20,#b97a45,.5+.4sin(24v+u))", { repeat: 4, fine: [30, 20], rough: 0.4, bump: 0.1 }),
      part("stick", "Beaters", 4, "(-1.5+2.9v+.035cos(u), -.75+.55i+(.55-1.1i)v+.035sin(u), 1.47+.22v)", "#f1dcb0", { repeat: 2, fine: [14, 6], rough: 0.4 }),
      part("head", "Beater heads", 4, "(-1.5+.13cos(u)sin(pi v), -.75+.55i+.13sin(u)sin(pi v), 1.50-.13cos(pi v))", "hsv(h+350+190i,.85,.95)", { repeat: 2, fine: [32, 22], rough: 0.5, bump: 0 }),
      part("rug", "Rug", 3, "(3.2v cos(u), 2.35v sin(u), -.03)", "hsv(h+36floor(9v)+180,.50-.28floor(2J(4.5v)),.96)", { fine: [160, 90], stuff: "cloth", rough: 0.8, bump: 0.4 }),
    ],
  };
}

/* ── the sun and its planets ─── */
export function planets() {
  const planet = (id, name, stage, d, r, start, color, more = {}) => part(id, name, stage,
    `(${d}cos(O(${d},t)+${start})+${r}cos(u)sin(pi v), ${d}sin(O(${d},t)+${start})+${r}sin(u)sin(pi v), .42-${r}cos(pi v))`, color, { fine: [64, 44], rough: 0.55, bump: 0, ...more });
  return {
    view: { size: 12.4, z: 0.1, yaw: 24, pitch: 30, zoom: 1, detail: "3" },
    vars: { h: [0, 0, 360, 1], s: [2, 0, 8, 0.1] },
    functions: [R, S, "O(d,t) = s t/d^1.5", "W(i) = 1.10+.40min(i,1)+.50S(i-1)+.48S(i-2)+.72S(i-3)+.85S(i-4)+.70S(i-5)+.60S(i-6)", "F(u,v) = sin(3u+5sin(4v))sin(9v+2cos(2u))+.5sin(7u-3cos(8v))sin(17v)"].join("\n"),
    steps: [
      ["Light the sun", "A ball over a dark sky with $160$ stars. $F(u, v)$ is sines inside sines, the pattern of its boiling skin."],
      ["The small worlds", "Mercury, Venus, Earth and Mars. Sizes and distances are drawn close together so that all can be seen."],
      ["The giants", "Jupiter's bands need only $v$. Saturn's ring is a flat circle with its middle left out."],
      ["The far worlds", "Uranus and Neptune."],
      ["Draw the paths", "$8$ thin circles, one for each world. Copy $i$ is $W(i)$ wide."],
      ["Let them go", "Run time. A planet at distance $d$ turns at $s/d^1.5$. That is Kepler's law: the far ones take much longer."],
    ],
    nodes: [
      part("sun", "Sun", 0, "(.70cos(u)sin(pi v), .70sin(u)sin(pi v), .42-.70cos(pi v))", "mix(#ff7a12,#ffe25a,S(.5+.45F(u+.05t,3v)))", { fine: [110, 80], glow: 0.75, rough: 1, bump: 0 }),
      planet("mercury", "Mercury", 1, "1.10", ".12", "2.2", "mix(#8f8880,#cfc5b8,S(.5+.6F(2u,3v)))"),
      planet("venus", "Venus", 1, "1.50", ".18", "4.6", "mix(#e8a94f,#fbe3ae,S(.5+.5sin(14v+1.5sin(2u))))"),
      planet("earth", "Earth", 1, "2.00", ".20", ".5", "mix(mix(#1f6fd0,#3fa650,S(6F(u,2v)-1.2)),#ffffff,max(S(9abs(v-.5)-3.6),S(5F(u+2,3v+1)-3.6)))"),
      part("moon", "Moon", 1, "(2cos(O(2,t)+.5)+.33cos(3t)+.055cos(u)sin(pi v), 2sin(O(2,t)+.5)+.33sin(3t)+.055sin(u)sin(pi v), .47-.055cos(pi v))", "#e4e1da", { fine: [24, 16], rough: 0.9 }),
      planet("mars", "Mars", 1, "2.48", ".15", "3.4", "mix(#b2411f,#e98a54,S(.5+.6F(u,3v)))"),
      planet("jupiter", "Jupiter", 2, "3.20", ".44", "5.6", "mix(mix(#c98a55,#f6e3c4,S(.5+.6sin(30v+.5sin(5u)))),#c8432b,S(9(.26-sqrt((u-3.6)^2+(9(v-.36))^2))))"),
      planet("saturn", "Saturn", 2, "4.05", ".35", "1.6", "mix(#d9b06a,#fbecc2,S(.5+.5sin(24v)))"),
      part("rings", "Saturn's rings", 2, "(4.05cos(O(4.05,t)+1.6)+(.46+.34v)cos(u), 4.05sin(O(4.05,t)+1.6)+(.46+.34v)sin(u)*.94, .42+.30(.46+.34v)sin(u))", "mix(#a97f4c,#fff0c9,S(.5+.6sin(26v)+.4S(9(v-.7))))", { fine: [140, 40], rough: 0.7, thin: 0.3 }),
      planet("uranus", "Uranus", 3, "4.75", ".25", "3.0", "hsv(182,.42-.16v,.95)"),
      planet("neptune", "Neptune", 3, "5.35", ".25", "4.35", "hsv(222+8sin(16v),.78,.92)"),
      part("path", "Paths", 4, "((W(i)+.013cos(2pi v))cos(u), (W(i)+.013cos(2pi v))sin(u), .42+.013sin(2pi v))", "hsv(h+45i,.55,1)", { repeat: 8, fine: [260, 6], glow: 0.5, rough: 0.6 }),
      part("sky", "Night sky", 0, "(5.95v cos(u), 5.95v sin(u), -.42+.80v^8)", "mix(mix(#10143a,#5a2a86,S(.45+.5F(u,2v))),#0e7d9a,S(.9F(u+2,2v+.7)-.35))", { fine: [170, 80], rough: 0.8, bump: 0 }),
      part("star", "Stars", 0, ball, "hsv(360R(3i),.25,1)", { repeat: 160, move: "5.7sqrt(R(i))cos(6.2832R(5i)),5.7sqrt(R(i))sin(6.2832R(5i)),-.40+.80(sqrt(R(i))*.958)^8", scale: ".016+.028R(7i)^3,.016+.028R(7i)^3,.016+.028R(7i)^3", fine: [8, 6], glow: 1, rough: 1, bump: 0 }),
    ],
  };
}
