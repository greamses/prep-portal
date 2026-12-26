/* Five lifelike models. Same rules as every other lesson: each part is a surface traced by u and v,
   and every line can be edited. What the eye would miss (petals, cords, leaves) is made of copies;
   strands, which slower machines thin out, are kept for fur.
   R(q) turns a number into a scatter that looks random but never changes. */
const ball = "(cos(u) sin(pi v), sin(u) sin(pi v), -cos(pi v))";
const across = ["-1", "1", "0", "1"];
const scatter = "R(q) = sin(3.88322q + 1)*4375.8 - floor(sin(3.88322q + 1)*4375.8)";
const group = (id, name, stage, more) => ({ id, name, stage, ...more });
const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, ...more });
const brass = { stuff: "metal", metal: 1, rough: 0.28 };

/* ── a red rose: rings of one petal, each ring wider, lower and more open ─── */
export function rose() {
  // r: how round the cup is, k: how far it leans out, h: height, w: how far it wraps, c: how the lip rolls back
  const petal = (r, k, h, w, c) => {
    const far = `(${r}(1-exp(-5v)) + ${k}b L(u,v)^2 + ${c}b L(u,v)^7 + .03u + .025v^4 sin(5u+2))`, round = `(${w}u(.42+.58v^.55)(1-.20v^5))`;
    return `(${far}cos(${round}), ${far}sin(${round}), ${h}L(u,v) - .9${c}b L(u,v)^8 + .05exp(-(5u)^2)v^8 + .018v^3 sin(9u+4v))`;
  };
  const ring = (id, name, stage, shape, n, off, light) => part(id, name, stage, petal(...shape),
    `hsv(350+3sin(3i), .95-.04v, ${light}+.10+.03sin(5i)+.19v^1.6*(.62+.38abs(u)))`, {
      parent: "bloom", repeat: n, range: across, fine: [70, 60],
      turn: `4sin(5i+${off}), 5sin(7i+${off}), 360i/${n}+${off}+5sin(4i)`, scale: "1+.03sin(5i),1+.05sin(3i),1+.04sin(8i)",
      rough: 0.62, thin: 0.35, bump: 0.12,
    });
  const leaf = "(1.0v, .33sin(pi v^.72)^.85*u(1+.07abs(sin(17pi v))), -.24v^2 + .12abs(u)sin(pi v) - .018abs(sin(9pi(v-.28abs(u)))) + .02sin(5v+3u))";
  return {
    view: { size: 5.2, z: 2.2, yaw: 18, pitch: 22, zoom: 1, detail: "3" },
    vars: { b: [1, 0.15, 1.35, 0.01] },
    functions: scatter + "\nS(q) = .32sin(.9q) - .04q^2\nL(u,v) = v(1 - .34abs(u)^2.6*v)\nW(u,v) = .7exp(-14abs(u)) + .35exp(-8abs(sin(9pi(v - .28abs(u)))))",
    steps: [
      ["Roll the bud", "The heart of a rose is a spiral. As $u$ turns, the radius grows by the same amount each time round."],
      ["Shape a petal", "$v$ climbs from the root to the lip. $1 - e^(-5v)$ makes the cup, and $v^7$ rolls only the lip back."],
      ["Ring by ring", "The same petal in wider, lower rings. Each ring starts at a new angle, so petals cover the gaps. Change $b$ to open the rose."],
      ["Stand it on a stem", "The stem follows $S(z)$, a sine less a square. The thorns are copies turned by the golden angle, $137.5°$."],
      ["Leaves", "The edge of each leaf is cut by $abs(sin(17 pi v))$. Try another number in place of $17$."],
    ],
    nodes: [
      group("bloom", "Flower", 0, { move: "S(3.05),0,3.05", turn: "20,8,0", scale: "1.08,1.08,1.08" }),
      part("heart", "Heart", 0, "((.015+.0145u+.035v^4)cos(u), (.015+.0145u+.035v^4)sin(u), .18+(.95-.008u)v+.012sin(3u))", "hsv(351,.95,.30+.32v^2)", {
        parent: "bloom", range: ["0", "5pi", "0", "1"], fine: [300, 24], rough: 0.6, thin: 0.3,
      }),
      ring("inner", "Inner petals", 1, [0.24, 0.0, 1.14, 1.5, 0.03], 3, 20, 0.20),
      ring("second", "Second ring", 2, [0.36, 0.03, 1.14, 1.3, 0.07], 4, 75, 0.22),
      ring("third", "Third ring", 2, [0.48, 0.09, 1.12, 1.12, 0.12], 5, 10, 0.24),
      ring("fourth", "Fourth ring", 2, [0.60, 0.19, 1.06, 1.04, 0.18], 5, 50, 0.26),
      ring("fifth", "Fifth ring", 2, [0.70, 0.34, 0.96, 0.95, 0.24], 5, 12, 0.28),
      ring("guard", "Guard petals", 2, [0.74, 0.56, 0.74, 0.9, 0.3], 5, 46, 0.30),
      part("hip", "Hip", 3, ball, "hsv(95,.55,.34+.08z)", { parent: "bloom", move: "0,0,-.1", scale: ".2,.2,.24", rough: 0.6, bump: 0.3 }),
      part("sepal", "Sepals", 3, "(.12+.8v, .15(1-v)^.7*u*(.6+.8v), -.05+.05v-.42v^2+.05u^2)", "hsv(98,.55,.30+.14v)", {
        parent: "bloom", repeat: 5, range: across, turn: "0,6sin(3i),72i+12", rough: 0.7, thin: 0.3, bump: 0.3,
      }),
      part("stem", "Stem", 3, "(S(3.05v)+(.062-.012v)cos(u), (.062-.012v)sin(u), 3.05v)", "mix(#33521f,#5f7d33,.4+.4sin(9v)+.2sin(2u))", { fine: [40, 90], rough: 0.55, bump: 0.35 }),
      part("thorn", "Thorns", 3, "(.05+.17v, .05(1-v)^1.4*cos(u), .11(1-v)^1.2*sin(u)-.07v^2)", "mix(#5f7d33,#8c2f2a,1.3v)", {
        repeat: 9, move: "S(.5+.26i),0,.5+.26i", turn: "0,0,137.5i", rough: 0.4, bump: 0, fine: [20, 12],
      }),
      group("spray", "Leaf sprays", 4, { repeat: 3, move: "S(.75+.62i),0,.75+.62i", turn: "0,-24+4i,150i+205", scale: "1-.1i,1-.1i,1-.1i" }),
      part("rib", "Leaf stalk", 4, "(1.12v, .022(1.2-v)cos(u), .1v-.1v^2+.022(1.2-v)sin(u))", "#58722f", { parent: "spray", fine: [14, 20], rough: 0.6 }),
      part("leaf", "Leaves", 4, leaf, "hsv(104-12W(u,v), .62-.12W(u,v), .22+.05sin(4i)+.23W(u,v))", {
        parent: "spray", repeat: 5, range: across, fine: [40, 110], move: "1.12-.42floor((i+1)/2),0,.02", scale: ".85-.08floor((i+1)/2),.9,.9",
        turn: "8sin(4i),6+5sin(3i),62cos(pi i)min(1,i)", rough: 0.42, thin: 0.4, bump: 0.25,
      }),
    ],
  };
}

/* ── a seashell: one ring carried round an axis while everything grows by the same factor ─── */
export function shell() {
  // the mouth's outline at angle q, grown by k: out from the axis, and along it
  const out = (k, flare = "") => `(.50 + (.60${k})(1${flare})cos(q)(1+K(q,u)))`;
  const at = (k, flare) => {
    const far = out(k, flare).replaceAll("q", "2pi v"), tall = `(${k ? "(1" + k + ")" : ""}(.74 + .62max(0,-sin(2pi v))^2)sin(2pi v)(1+.5K(2pi v,u)))`;
    return `(G(u)${far}cos(u), G(u)${far}sin(u), 2.15(1-G(u)) + G(u)${tall})`;
  };
  return {
    view: { size: 5.2, z: 0.75, yaw: 24, pitch: 24, zoom: 1, detail: "3" },
    vars: { k: [0.115, 0.08, 0.2, 0.001], n: [9, 0, 16, 1] },
    functions: [
      scatter,
      "G(q) = exp(k q)",
      // knobs on the shoulder, fine cords all round, and growth lines
      "K(q,u) = .17exp(-((q-.75)/.42)^2)max(0,cos(n u))^2 + .016sin(26q) + .012sin(60u)",
      "S(q) = abs(sin(2.5q))",
    ].join("\n"),
    steps: [
      ["Grow a spiral", "Every turn is the last one made bigger by the same factor, $G(u) = e^(k u)$. Change $k$ and see the shell loosen."],
      ["A mouth to live in", "The inside is the same surface, a little smaller and smooth. The lip flares just at the end, where $u$ nears $0$."],
      ["Lay it on the sand", "The ripples are sines, and they fade to nothing at the rim. Change $n$ for more or fewer knobs."],
      ["A starfish", "Its arms come from $abs(sin(2.5u))$, which touches zero five times in one turn."],
    ],
    nodes: [
      group("lie", "Shell, lying down", 0, { move: "-.55,-.35,.98", turn: "-94,16,-38", scale: "1.2,1.2,1.2" }),
      group("shell", "Shell, rolled over", 0, { parent: "lie", turn: "0,0,252" }),
      part("whorl", "Whorls", 0, at("", "+.20exp(5u)"), "mix(mix(#f3e3cb,#a85f33,.5+.5sin(9u+3sin(4pi v)+2sin(3u))), #f7ecdc, .35+.5sin(2pi v))", {
        parent: "shell", range: ["-9pi", "0", "0", "1"], fine: [760, 130], rough: 0.36, bump: 0.25,
      }),
      part("inside", "Inside", 1, at("-.045", "+.20exp(5u)").replaceAll("K(", "0K("), "mix(#fbe0cf,#f0ab93,.5-.5sin(2pi v))", {
        parent: "shell", range: ["-1.7pi", "0", "0", "1"], fine: [160, 90], rough: 0.16, bump: 0, thin: 0.3,
      }),
      part("lip", "Lip", 1,
        "(.50 + (.72+.03cos(u))cos(2pi v)(1+K(2pi v,0)), .035sin(u), (.985+.03cos(u))(.74+.62max(0,-sin(2pi v))^2)sin(2pi v)(1+.5K(2pi v,0)))", "#fae6d3", {
          parent: "shell", fine: [16, 180], rough: 0.2, bump: 0,
        }),
      part("sand", "Sand", 2, "(2.75v cos(u), 2.35v sin(u), (.16+.035sin(9v cos(u)+4v sin(u)+1.5sin(3v sin(u)))+.012sin(17v sin(u)))(1-v^6))", "mix(#d9ac6c,#f0d2a0,.5+.3sin(9x+4y)+.2sin(17y))", {
        rough: 1, bump: 1, fine: [220, 160],
      }),
      part("pebble", "Pebbles", 2, ball, "hsv(28+14sin(5i),.12+.1R(3i),.45+.4R(7i))", {
        repeat: 22, move: "(1.5+.95R(i))cos(2.4i+.5), (1.25+.85R(i))sin(2.4i+.5), .17", scale: ".05+.07R(2i),.05+.05R(4i),.03+.03R(5i)", turn: "0,0,77i", rough: 0.35, bump: 0.3,
      }),
      part("star", "Starfish", 3,
        "(.72v(.36+.64(1-S(u))^1.35)cos(u), .72v(.36+.64(1-S(u))^1.35)sin(u), .20(1-v^2)^.6*(.55+.45(1-S(u))^2)+.012sin(46v)sin(30u)+.02exp(-(6S(u))^2)sin(38v)^2)",
        "mix(#c4512c,#f0a062,.35+.9exp(-(6S(u))^2)sin(38v)^2+.4v)", { move: "1.35,-1.15,.17", turn: "6,-4,20", fine: [300, 90], rough: 0.8, bump: 0.7 }),
    ],
  };
}

/* ── a pineapple: eyes packed by the golden angle on an egg ─── */
export function pineapple() {
  const place = "(.86sin(D(i))(1-.10cos(D(i))))cos(a i pi/180), (.86sin(D(i))(1-.10cos(D(i))))sin(a i pi/180), 1.42-1.32cos(D(i))";
  return {
    view: { size: 5.3, z: 2.15, yaw: 20, pitch: 12, zoom: 1, detail: "3" },
    vars: { n: [144, 55, 233, 1], a: [137.508, 136, 139, 0.001] },
    functions: [
      scatter,
      // the angle down from the foot at which eye q sits, so that each has the same share of the skin
      "D(q) = acos(1 - 2(.03 + .94(q+.5)/n))",
      "E(q) = sign(q) abs(q)^.72",
      // how pale a leaf is; then the colour of an eye, brown at its rim and greener towards the crown
      "Y(u,v) = .30abs(u)^3 + .45v^3 + .12sin(30u)",
      "J(v) = min(1, 3.2(1-v))",
      "Q(v,q) = .6exp(-((v-.62)/.17)^2)(.15 + .85q/n)",
    ].join("\n"),
    steps: [
      ["An egg to start", "A sphere stretched along $z$. The eyes will be set on this skin."],
      ["Pack the eyes", "Eye $i$ is turned by $a i$. At $137.508°$ they fall into spirals: count them and you find $8$, $13$ and $21$, Fibonacci's numbers. Move $a$ and the spirals break."],
      ["A crown of leaves", "Each new leaf stands more upright than the last, a golden angle further round."],
    ],
    nodes: [
      part("egg", "Skin", 0, "(.86sin(pi v)(1-.10cos(pi v))cos(u), .86sin(pi v)(1-.10cos(pi v))sin(u), 1.42-1.32cos(pi v))", "mix(#5b3a14,#7d5a1c,v)", { rough: 0.8, bump: 0.7, fine: [90, 90] }),
      group("eyes", "Eyes", 1, { repeat: "n", move: place, turn: "0,180-D(i)*180/pi*.92-7,a i", scale: "1.95/sqrt(n)*(.78+.3sin(D(i))),1.95/sqrt(n)*(.78+.3sin(D(i))),1.7/sqrt(n)" }),
      part("eye", "Eye", 1, "(1.02v E(cos(u)), 1.02v E(sin(u)), .62(1-v^3.2)-.16exp(-(4v)^2)-.12+.05sin(6u)v^2(1-v))",
        "hsv((25+J(v)(8-5sin(3i)+20max(0,i/n-.55)))(1-Q(v,i))+68Q(v,i), .9-.28Q(v,i), (.48+(.34+.08sin(7i))J(v))(1-Q(v,i))+.44Q(v,i))",
        { parent: "eyes", fine: [36, 22], rough: 0.42, bump: 0.45 }),
      part("bract", "Bract", 1, "(-.72+1.15v, .52(1-v)^.8*u, .30+.62v-.52v^2+.14u^2(1-v))", "mix(#a9823c,#5a3b1c,v+.25abs(u))", {
        parent: "eyes", range: across, fine: [12, 14], rough: 0.8, thin: 0.3, bump: 0.4,
      }),
      part("crown", "Crown", 2, "(.10(1-v)+(.10+.92v)*v^.6*.62, .135(1-v^2.2)(.75+v)u, 1.5v-.55v^3+.075u^2(1-v)-.02)",
        "hsv(98+10R(i)-20Y(u,v), .42-.06Y(u,v), .26+.12R(3i)+.34Y(u,v))", {
          repeat: 58, range: across, fine: [16, 34], move: "0,0,2.64+.0042i", rough: 0.5, thin: 0.3, bump: 0.35,
          turn: "8sin(9i), 40-.95i+7sin(5i), 137.508i", scale: "1.15-.006i+.1sin(4i),1-.007i,.72+.0075i+.08sin(7i)",
        }),
    ],
  };
}

/* ── a talking drum: straight cords that pull into a waist ─── */
export function drum() {
  const cord = (more) => ({ parent: "drum", repeat: 28, fine: [10, 70], stuff: "leather", rough: 0.6, ...more });
  // a straight line between the two hoops, turned by s degrees as it climbs, and twisted like rope
  const line = (way) => {
    const x = "(.84((1-v)cos(s pi/360)+v cos(s pi/360)))", y = `(${way}.84(2v-1)sin(s pi/360))`;
    return `(${x}+.021(1+.25sin(2u+60v))cos(u), ${y}+.021(1+.25sin(2u+60v))sin(u), 2.3v-1.15)`;
  };
  const hoop = (z) => `((.845+.055cos(2pi v)(1+.12sin(40u)))cos(u), (.845+.055cos(2pi v)(1+.12sin(40u)))sin(u), ${z}+.055sin(2pi v)(1+.12sin(40u)))`;
  return {
    view: { size: 4.2, z: 1.15, yaw: 24, pitch: 24, zoom: 1, detail: "3" },
    vars: { s: [104, 0, 140, 1] },
    functions: scatter + "\nW(q) = .84sqrt(cos(s pi/360)^2 + (2q-1)^2 sin(s pi/360)^2)\nC(q) = 1.55q-.62q^2",
    steps: [
      ["Straight cords", "Each cord is a straight line from the bottom hoop to the top one, turned by $s$ degrees on the way. Together they curve in: this is a hyperboloid."],
      ["The wooden body", "Its radius $W(v)$ comes from the same lines by Pythagoras, so it always fits inside them. Squeeze the waist with $s$, as a drummer does to raise the note."],
      ["Skins and hoops", "A thin skin is stretched over each end and held by a hoop bound with leather."],
      ["Bells and beater", "Brass bells ring round the hoop. The beater is a tube carried along a curve."],
    ],
    nodes: [
      group("drum", "Drum", 0, { move: "0,0,1.21", turn: "0,0,0" }),
      part("cords", "Cords", 0, line(""), "mix(#c9a263,#7d5427,.5+.5sin(2u+60v))", cord({ turn: "0,0,360i/28" })),
      part("back", "Cords the other way", 0, line("-"), "mix(#c9a263,#7d5427,.5+.5sin(2u+60v))", cord({ turn: "0,0,360i/28", scale: "1.045,1.045,1" })),
      part("body", "Wooden body", 1, "((W(v)-.055)cos(u), (W(v)-.055)sin(u), 2.24v-1.12)", "mix(#4a230f,#8f5128,.5+.3sin(7u+2sin(9v)+3sin(2u))+.2sin(31u+5v))", { parent: "drum", fine: [160, 90], rough: 0.38, bump: 0.3 }),
      part("skin", "Drum skins", 2, "(.84v cos(u), .84v sin(u), 1.165+.03(1-v^2))", "mix(#efe0c0,#c79f68,.25+.55v^5+.12sin(5u)sin(7v)+.3exp(-(4v)^2))", {
        parent: "drum", repeat: 2, turn: "180i,0,0", fine: [120, 40], stuff: "leather", rough: 0.55, thin: 0.35,
      }),
      part("top", "Top hoop", 2, hoop("1.15"), "mix(#3f1d10,#7a3b1d,.5+.5sin(40u))", { parent: "drum", fine: [320, 20], stuff: "leather", rough: 0.5 }),
      part("foot", "Bottom hoop", 2, hoop("-1.15"), "mix(#3f1d10,#7a3b1d,.5+.5sin(40u))", { parent: "drum", fine: [320, 20], stuff: "leather", rough: 0.5 }),
      group("bells", "Bells", 3, { parent: "drum", repeat: 16, turn: "0,0,22.5i", move: ".965cos(22.5i pi/180),.965sin(22.5i pi/180),1.03" }),
      part("bell", "Bell", 3, "((.075sqrt(1-(1-v)^2.4)+.022v^6)cos(u), (.075sqrt(1-(1-v)^2.4)+.022v^6)sin(u), .06-.17v)", "#c99a3f", { parent: "bells", fine: [40, 24], ...brass }),
      part("clapper", "Clapper", 3, ball, "#8d6a2c", { parent: "bells", move: "0,0,-.115", scale: ".028,.028,.028", ...brass }),
      group("beater", "Beater", 3, { move: "-1.25,-.95,.06", turn: "90,0,24" }),
      part("stick", "Beater stick", 3, "(2.0v, .05(1-.25v)sqrt(1-(1-v)^30)cos(u), C(v)+.05(1-.25v)sqrt(1-(1-v)^30)sin(u))", "mix(#6b3a1a,#a86c37,.5+.5sin(3u+2sin(8v)))", { parent: "beater", fine: [30, 80], rough: 0.35, bump: 0.25 }),
      part("pad", "Beater head", 3, ball, "#5a2a16", { parent: "beater", move: "2.0,0,.93", scale: ".17,.09,.17", stuff: "leather", rough: 0.5 }),
    ],
  };
}

/* ── a butterfly on a flower: two polar curves, mirrored ─── */
export function butterfly() {
  // p runs across the wing, 0 to 1. The wing is lifted by b degrees, and is a little arched.
  const wing = (angle, long, arch) => `(${long}v cos(${angle})cos(b pi/180) - ${arch}sin(pi v)sin(b pi/180), -${long}v sin(${angle}), ${long}v cos(${angle})sin(b pi/180) + ${arch}sin(pi v)cos(b pi/180) + .012V(u,v,8))`;
  const pattern = (cells, from, to) =>
    `mix(mix(mix(${from},${to},1.15v), #120c0a, max(max(V(u,v,${cells}), M(v,u,${cells})), X(u,v,${cells}))), #fff6e6, O(u,v,${cells}))`;
  const wings = { parent: "sides", range: ["0", "1", "0", "1"], fine: [260, 200], rough: 0.55, thin: 0.45, bump: 0.2 };
  const fly = { parent: "fly" }, fuzz = { stuff: "hair", fine: [3, 7], range: ["0", "2pi", "0", "1"], rough: 0.6 };
  return {
    view: { size: 5, z: 1.75, yaw: 28, pitch: 40, zoom: 1, detail: "3" },
    vars: { b: [28, -8, 84, 1] },
    functions: [
      scatter,
      // how far each wing reaches in direction p
      "F(p) = 1.22 + .80p^1.15 - .34p^14 - .05sin(pi p)^2 + .02abs(sin(8pi p))",
      "H(p) = 1.14 + .22sin(pi p) - .10p^3 + .035abs(sin(8pi p))",
      // veins, a dark border, a closed cell, and two rows of white spots
      "V(p,v,k) = exp(-(abs(sin(pi k p))(.15+v)*7)^2)min(1,max(0,9v-3.6))",
      "M(v,p,k) = 1/(1+exp(-46(v-.86+.035abs(sin(pi k p)))))",
      "X(p,v,k) = exp(-((v-.44-.10sin(pi p))*46)^2)",
      "O(p,v,k) = max(exp(-((v-.945)*52)^2-((1-abs(sin(2pi k p)))*4)^2), .95exp(-((v-.895)*48)^2-((1-abs(sin(pi k p)))*9)^2))",
      "Y(q) = .95q+.18q^2",
    ].join("\n"),
    steps: [
      ["One wing", "A polar curve: $F(u)$ says how far the wing reaches in each direction. $v$ runs from the body to the edge."],
      ["Mirror it", "Multiplying $x$ by $1 - 2i$ gives $1$ and $-1$: a left and a right. Change $b$ to fold and open the wings."],
      ["Paint by formula", "The veins are where $sin(8 pi u)$ is zero, and the white spots where it is greatest."],
      ["Body and feelers", "Three egg shapes and a coat of fur, one hair drawn 5200 times."],
      ["Land on a flower", "The florets in the middle are packed by the golden angle, as in the sunflower."],
    ],
    nodes: [
      group("fly", "Butterfly", 0, { move: ".05,0,2.62", turn: "14,-5,16" }),
      group("sides", "Mirror left and right", 0, { ...fly, repeat: 2, repeatFrom: 1, scale: "1-2i,1,1" }),
      part("plain", "Front wing, plain", 0, wing("(-.14+1.02u)", "F(u)", ".07"), "#e98a24", { ...wings, move: ".07,-.16,.06", until: 1 }),
      part("behind", "Back wing, plain", 1, wing("(-1.42+1.42u)", "H(u)", ".05"), "#e98a24", { ...wings, move: ".07,.0,.03", until: 1 }),
      part("front", "Front wing", 2, wing("(-.14+1.02u)", "F(u)", ".07"), pattern(8, "#a83a06", "#e0701a"), { ...wings, move: ".07,-.16,.06" }),
      part("hind", "Back wing", 2, wing("(-1.42+1.42u)", "H(u)", ".05"), pattern(8, "#b34a08", "#e8842a"), { ...wings, move: ".07,.0,.03" }),
      part("thorax", "Thorax", 3, ball, "#1a1311", { ...fly, move: "0,-.14,.03", scale: ".13,.27,.13", rough: 0.8 }),
      part("tail", "Abdomen", 3, "((.105sin(pi v)^.6*(1-.35v)+.006sin(50v))cos(u), .08+.98v, -.22v^2+(.105sin(pi v)^.6*(1-.35v)+.006sin(50v))sin(u))", "mix(#15100e,#3a2a22,.5+.5sin(50v))", { ...fly, fine: [40, 90], rough: 0.6 }),
      part("head", "Head", 3, ball, "#17110f", { ...fly, move: "0,-.47,.05", scale: ".10,.10,.095", rough: 0.7 }),
      part("fur", "Fur", 3, "((.125+.075v)sin(pi R(i))cos(2pi R(1.7i+.3))+.0035cos(u), -.14+(.26+.03v)cos(pi R(i))+.07v^2+.0035sin(u), .03+(.125+.075v)sin(pi R(i))sin(2pi R(1.7i+.3)))",
        "mix(#120d0b,#6b5140,.7v+.3R(5i))", { ...fly, ...fuzz, strands: 5200 }),
      part("eye", "Eyes", 3, ball, "#241410", { parent: "sides", move: ".078,-.505,.075", scale: ".045,.05,.05", rough: 0.08, bump: 0 }),
      part("feeler", "Feelers", 3, "(.03+.42v+(.008+.018exp(-((v-.97)/.05)^2))cos(u), -.54-.78v+.1v^2, .1+.42v-.12v^2+(.008+.018exp(-((v-.97)/.05)^2))sin(u))", "#17110f", { parent: "sides", fine: [10, 60], rough: 0.6 }),
      part("leg", "Legs", 3, "(.06+.34v+.007cos(u), -.02-.2v+.007sin(u), -.05+.16sin(pi v)-.27v)", "#17110f", { parent: "sides", repeat: 3, move: "0,.12-.13i,0", turn: "0,0,24-24i", fine: [8, 24], rough: 0.7 }),
      group("flower", "Flower", 4, { move: "Y(0),0,2.2", turn: "14,-5,0" }),
      part("petal", "Petals", 4, "(.28+1.12v, .31sin(pi(.06+.94v)^1.5)^.5*u, .13v-.20v^2+.06u^2-.012abs(sin(9u))+.025v^3 sin(5u))", "hsv(322+5sin(3i)+6v, .78-.40v^.8-.03sin(26u), .62+.34v^.8+.03sin(26u))", {
        parent: "flower", repeat: 13, range: across, fine: [50, 50], turn: "5sin(5i),7sin(3i),360i/13", scale: "1+.05sin(4i),1,1", rough: 0.6, thin: 0.55, bump: 0.15,
      }),
      part("under", "Petals behind", 4, "(.28+1.12v, .31sin(pi(.06+.94v)^1.5)^.5*u, .13v-.20v^2+.06u^2-.012abs(sin(9u)))", "hsv(320+6v, .80-.34v^.8-.03sin(26u), .52+.34v^.8+.03sin(26u))", {
        parent: "flower", repeat: 13, range: across, fine: [40, 40], move: "0,0,-.06", turn: "4sin(7i),14+5sin(4i),360i/13+14", scale: "1.06,1,1", rough: 0.6, thin: 0.55, bump: 0.15,
      }),
      part("dome", "Middle", 4, ball, "#8a5a12", { parent: "flower", scale: ".36,.36,.17", rough: 0.9 }),
      part("floret", "Florets", 4, "(.8sin(pi v)^.8*cos(u), .8sin(pi v)^.8*sin(u), 1.7v)", "mix(#b8701a,#ffd34a,v+.15sin(5i))", {
        parent: "flower", repeat: 170, move: ".355sqrt((i+.5)/170)cos(2.39996i),.355sqrt((i+.5)/170)sin(2.39996i),.165sqrt(1.02-(i+.5)/170)", turn: "0,60(i/170)^2,137.508i", scale: ".024,.024,.05", fine: [10, 8], rough: 0.7,
      }),
      part("stalk", "Stem", 4, "(.055cos(u)+.18sin(pi v), .055sin(u)+.4(1-v)^2-.02v, 2.15v)", "mix(#3b5a24,#7a9a45,v)", { fine: [30, 70], rough: 0.6, bump: 0.3 }),
      part("leaf", "Leaves", 4, "(1.35v, .30sin(pi v^.7)*u(1+.03sin(40v)), .75v-.75v^2+.12abs(u)-.015abs(sin(8pi(v-.3abs(u)))))", "mix(#2c5a24,#86a94c,.65exp(-12abs(u))+.25v)", {
        repeat: 2, range: across, move: ".12,.2-.1i,.5+.4i", turn: "0,0,200i-24", fine: [40, 80], rough: 0.5, thin: 0.45, bump: 0.3,
      }),
    ],
  };
}
