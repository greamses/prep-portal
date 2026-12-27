/* Five flowers: a lotus on its pond, a hibiscus, dahlias, an orchid in a pot, and a field of tulips.
   Same rules as every other lesson. A flower here is ONE petal and a rule for turning it. */
export const round = ["0", "2pi", "0", "1"], across = ["-1", "1", "0", "1"];
export const ball = "(cos(u) sin(pi v), sin(u) sin(pi v), -cos(pi v))";
export const R = "R(q) = sin(3.88322q + 1)*4375.8 - floor(sin(3.88322q + 1)*4375.8)";
export const S = "S(q) = max(0, min(1, q))";
export const group = (id, name, stage, more) => ({ id, name, stage, ...more });
export const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, range: round, ...more });
/** A number for each of three copies. */
export const pick = (a, b, c) => `(${a}+(${(b - a).toFixed(3)})i(2-i)+(${(c - a).toFixed(3)})i(i-1)/2)`;
export const leafy = "hsv(108-14V(u,v), .66-.14V(u,v), .38+.22V(u,v)+.05sin(5i))";
export const veins = "V(u,v) = .8exp(-16abs(u)) + .4exp(-7abs(sin(8pi(v - .3abs(u)))))";

export function lotus() {
  return {
    view: { size: 5.4, z: 0.75, yaw: 14, pitch: 24, zoom: 1, detail: "3" },
    vars: { b: [1, 0.25, 1.25, 0.01], h: [328, 0, 360, 1] },
    functions: [R, S, veins].join("\n"),
    steps: [
      ["Fill the pond", "A flat disc. Rings of $sin(26v)$ cross it as ripples."],
      ["Float the pads", "$u$ stops short of a full turn, and that leaves the notch in every pad."],
      ["Shape a petal", "Its half width is $v^.6(1-v)^.5$: narrow at the root, and a point at the tip. $u^2$ bends it into a boat."],
      ["Turn it", "Each petal is $137.5°$ on from the last, and leans out a little more. Slide $b$ to open the flower."],
      ["Fill the heart", "The seed pod is a cone with a flat top, in a ring of $120$ stamens."],
    ],
    nodes: [
      part("pond", "Pond", 0, "(3.3v cos(u), 3.3v sin(u), .018sin(26v-1.5t)(1-v)+.012sin(9v cos(u))sin(8v sin(u)))", "hsv(196+10v,.72-.2sin(26v-1.5t)(1-v),.34+.16v)", { fine: [120, 120], stuff: "jelly", rough: 0.08, bump: 0, alpha: 0.92 }),
      part("pad", "Lily pads", 1, "((v+.02sin(6u)v)cos(u), (v+.02sin(6u)v)sin(u), .035v^2+.05v^12)", "hsv(112-16exp(-9abs(sin(8u)))*v,.68,.30+.16exp(-9abs(sin(8u)))(1-.5v)+.10v^14)", {
        repeat: 6, range: [".16", "2pi-.16", "0", "1"], fine: [130, 24], move: "(2.05+.35R(3i))cos(1.047i+.3),(2.05+.35R(3i))sin(1.047i+.3),.05+.012i", turn: "0,0,77i+40", scale: ".78+.28R(i),.78+.28R(i),1", rough: 0.35, bump: 0.2,
      }),
      group("bloom", "Lotus", 2, { move: "0,0,.22" }),
      part("petal", "Petals", 2, "(1.62v, 1.02(v^.62)*sqrt(max(0,1-v))u, .34v^2+.46u^2*v^.5*(1-v)^.8-.10v)", "hsv(h+6sin(3i),.10+.62v^1.7+.07abs(sin(9u))v,1-.05abs(sin(9u))(1-v))", {
        parent: "bloom", range: across, repeat: 34, repeatFrom: 3, fine: [44, 44], move: ".10cos(2.4i),.10sin(2.4i),.10-.004i", turn: "0,-max(4,88-(24+58(i/33)^.75)b),137.508i", scale: ".74+.30(i/33)^.6,.74+.30(i/33)^.6,1", rough: 0.45, thin: 0.6, bump: 0.05,
      }),
      part("pod", "Seed pod", 4, "((.10+.20v^.7)sin(1.5708min(1,2-2v))^.4*cos(u), (.10+.20v^.7)sin(1.5708min(1,2-2v))^.4*sin(u), .05+.62min(v,.5)*1.6)", "hsv(62+16v,.74,.62+.25v)", { parent: "bloom", fine: [50, 60], rough: 0.5, bump: 0.2 }),
      part("seed", "Seeds", 4, ball, "hsv(74,.70,.42+.3v)", { parent: "bloom", repeat: 15, move: ".058sqrt(i)cos(2.4i),.058sqrt(i)sin(2.4i),.55", scale: ".028,.028,.022", fine: [14, 10], rough: 0.4 }),
      part("stamen", "Stamens", 4, "((.008+.016S(9v-7))cos(u)+.10v+.12v^2, (.008+.016S(9v-7))sin(u), .52v)", "hsv(47-8S(9v-7),.45+.45v,1)", { parent: "bloom", repeat: 120, move: "(.20+.05R(i))cos(2.4i),(.20+.05R(i))sin(2.4i),.12", turn: "0,8R(5i),137.508i", scale: "1,1,.8+.4R(7i)", fine: [8, 16], rough: 0.6, thin: 0.3 }),
      part("bud", "Bud", 4, "(.30sin(pi v^.72)^.9*(1+.05cos(5u+3v))cos(u), .30sin(pi v^.72)^.9*(1+.05cos(5u+3v))sin(u), 1.05v+.5)", "hsv(h,.25+.55v+.1cos(5u+3v),1-.12cos(5u+3v))", { move: "-1.75,.75,.02", turn: "0,-8,0", fine: [70, 60], rough: 0.45, thin: 0.4 }),
      part("stalk", "Bud stalk", 4, "(.045cos(u), .045sin(u), .56v)", "#6f8a3c", { move: "-1.75,.75,0", turn: "0,-8,0", fine: [14, 6], rough: 0.6 }),
    ],
  };
}

export function hibiscus() {
  const f = { parent: "bloom" };
  const leaf = "(1.35v, .62sin(pi v^.60)^.9*u*(1+.05abs(sin(15pi v))), -.30v^2+.16abs(u)sin(pi v)-.02abs(sin(8pi(v-.3abs(u)))))";
  return {
    view: { size: 5.6, z: 1.95, yaw: 10, pitch: 10, zoom: 1, detail: "3" },
    vars: { b: [1, 0.3, 1.2, 0.01], h: [350, 0, 360, 1] },
    functions: [R, S, veins,
      "A(q) = .30q + .10sin(3q)", // the column: how far it hangs to the side
      "C(q) = .1 + 2.05q",
    ].join("\n"),
    steps: [
      ["Shape a petal", "Wide and round, with a frill. The frill is $sin(11u)$, and $v^4$ keeps it near the edge."],
      ["Turn it five times", "Each copy is $72°$ on. $.16u$ lifts one side, so every petal lies over the next."],
      ["Raise the column", "The long tube carries $70$ yellow anthers, and five red pads at its end catch pollen."],
      ["Hang it on a branch", "Two flowers on one branch. Slide $b$ to close them for the night."],
      ["Add the leaves", "The edge is cut by $abs(sin(15 pi v))$."],
    ],
    nodes: [
      group("bloom", "Hibiscus", 0, { repeat: 2, repeatFrom: 3, move: "-.35+1.95i,-.5+.35i,2.35-1.45i", turn: "66-6i,0,-8+26i", scale: "1-.42i,1-.42i,1-.42i" }),
      part("petal", "Petals", 0, "(.06+1.72v(1-.10u^2), (.13+1.24v^.85*(1-.30v^5))u, (1.25-.95b)(v+.4v^2)+.20v-.30v^3+.16u v+.075v^4*sin(11u+4v)+.03v^2*cos(5u))",
        "hsv(h+10v,.96-.20v-.10exp(-5abs(sin(6u)))*(1-v),.94-.80exp(-(v/.24)^2)-.10exp(-5abs(sin(6u)))(1-v))", {
          ...f, range: across, repeat: 5, repeatFrom: 1, turn: "3sin(4i),4sin(3i),72i+18", fine: [90, 60], rough: 0.5, thin: 0.6, bump: 0.08,
        }),
      part("column", "Column", 2, "(A(v)+(.075-.035v)cos(u), (.075-.035v)sin(u), C(v))", "hsv(h+6,.75-.45v,.75+.25v)", { ...f, fine: [20, 50], rough: 0.45, thin: 0.3 }),
      part("anther", "Anthers", 2, "((.010+.036S(12v-9))sin(pi S(1.02-v)^.5)*cos(u)+.17v, (.010+.036S(12v-9))sin(pi S(1.02-v)^.5)*sin(u), .05v)", "hsv(46-6v,.35+.6S(12v-9),1)", {
        ...f, repeat: 70, move: "A(.42+.0075i),0,C(.42+.0075i)", turn: "0,-20R(i),137.5i", fine: [12, 22], rough: 0.7,
      }),
      part("style", "Pollen pads", 2, "((.012+.050S(12v-9))sin(pi S(1.02-v)^.5)cos(u)+.10v, (.012+.050S(12v-9))sin(pi S(1.02-v)^.5)sin(u), .22v)", "hsv(352,.85,.75+.2v)", { ...f, repeat: 5, move: "A(1),0,C(1)-.02", turn: "0,12,72i", fine: [14, 26], rough: 0.8 }),
      part("sepal", "Sepals", 3, "(.05+.55v, .20(1-v)^.6*u, -.16-.10v-.05v^2)", "hsv(98,.6,.35+.15v)", { ...f, repeat: 5, range: across, turn: "0,0,72i", fine: [16, 18], rough: 0.6 }),
      part("neck", "Flower stalks", 3, "(.055cos(u), .055sin(u)-.25v^2, -.10-1.45v)", "#5f7f38", { ...f, fine: [14, 20], rough: 0.6 }),
      part("branch", "Branch", 3, "(.55-.55v+.25sin(3v)+(.095-.045v)cos(u), 1.05+(.095-.045v)sin(u), 3.0v-.1)", "mix(#5a4632,#6f8f42,v^.7+.15sin(30v+2u))", { fine: [22, 60], rough: 0.8, bump: 0.8 }),
      group("twig", "Leaves", 4, { repeat: 9, move: ".55-.55(.12+.105i)+.25sin(.36+.315i),1.05,3.0(.12+.105i)-.1", turn: "0,-16+8sin(5i),180(i-2floor(i/2))+20(1-2(i-2floor(i/2)))+14sin(5i)", scale: "1.05+.25R(3i),1.05+.25R(3i),1" }),
      part("leaf", "Leaf", 4, leaf, leafy, { parent: "twig", range: across, move: ".22,0,0", fine: [44, 90], rough: 0.32, thin: 0.35, bump: 0.2 }),
      part("rib", "Leaf stalk", 4, "(.26v, .02cos(u), .02sin(u))", "#6d8a40", { parent: "twig", fine: [10, 4], rough: 0.6 }),
    ],
  };
}

export function dahlia() {
  return {
    view: { size: 6.0, z: 2.05, yaw: 8, pitch: 10, zoom: 1, detail: "3" },
    vars: { n: [170, 30, 260, 1], h: [322, 0, 360, 1] },
    functions: [R, S, veins,
      "W(v) = .19sin(pi(.06+.94v^.8))^.8 + .004",
      "A(u,v) = u(2.3 - 1.25v)",
    ].join("\n"),
    steps: [
      ["Roll a petal", "A dahlia's petal is a little scoop. $A(u,v)$ is how far round it curls: more at the root than at the tip."],
      ["Turn by the golden angle", "Copy $i$ is turned $137.508° i$, the same rule as a sunflower's seeds, so no petal hides another."],
      ["Wrap them on a ball", "$sin^-1(1 - 1.35i/n)$ is how high each one points. Equal steps in height share a ball out equally. Slide $n$."],
      ["Pick two more", "The whole flower is repeated, smaller. Slide $h$ to dye them."],
      ["Stems and leaves", "Each stem is one tube, leaned over by its own angle."],
    ],
    nodes: [
      group("bloom", "Dahlia", 0, { repeat: 3, repeatFrom: 3, move: `${pick(0, -1.62, 1.55)},${pick(-0.35, 0.05, 0.2)},${pick(2.75, 1.75, 2.05)}`, turn: `${pick(58, 50, 40)},${pick(0, -16, 18)},0`, scale: `${pick(1, 0.6, 0.52)},${pick(1, 0.6, 0.52)},${pick(1, 0.6, 0.52)}` }),
      part("petal", "Petals", 0, "(.20+1.22v, W(v)sin(A(u,v)), .16+.10v^2-1.1W(v)cos(A(u,v)))", "hsv(h+62v^1.6-12(1-i/n),.92-.42v^2.2,.42+.58v^.6)", {
        parent: "bloom", range: across, repeat: "n", repeatFrom: 1, turn: "0,-57.296asin(1-1.35(i+.5)/n),137.508i", scale: ".36+.68(i/n)^.62,.40+.66(i/n)^.62,.40+.66(i/n)^.62", fine: [26, 26], rough: 0.5, thin: 0.45, bump: 0.05,
      }),
      part("base", "Green cup", 4, "(.42sin(pi v)cos(u), .42sin(pi v)sin(u), -.22-.20cos(pi v))", "hsv(98,.6,.38)", { parent: "bloom", fine: [30, 16], rough: 0.6 }),
      part("stem", "Stems", 4, "((.062-.018v)cos(u), (.062-.018v)sin(u)+.10sin(pi v), v)", "mix(#3f6128,#7d9a48,v+.15sin(3u))", {
        repeat: 3, move: "0,.45,-.1", turn: `${pick(12, 8, 6)},${pick(0, -43, 37)},0`, scale: `1,1,${pick(2.75, 2.45, 2.55)}`, fine: [18, 30], rough: 0.6, bump: 0.3,
      }),
      part("leaf", "Leaves", 4, "(1.5v, .52sin(pi v^.66)^.9*u*(1+.10abs(sin(9pi v))), -.38v^2+.15abs(u)sin(pi v)-.02abs(sin(8pi(v-.3abs(u)))))", leafy, {
        range: across, repeat: 9, move: "0,.45,.25+.16i", turn: "0,-26+7sin(4i),137.5i+15", scale: "1-.045i,1-.045i,1", fine: [40, 90], rough: 0.42, thin: 0.35, bump: 0.25,
      }),
    ],
  };
}

export function orchid() {
  const f = { parent: "bloom" };
  return {
    view: { size: 6.5, z: 2.6, yaw: 8, pitch: 7, zoom: 1, detail: "3" },
    vars: { h: [312, 0, 360, 1], n: [7, 1, 8, 1] },
    functions: [R, S, veins,
      "X(q) = -1.05 + 3.0q^1.75", "Z(q) = .75 + 3.75sin(2.25q)",
      "O(q) = 1 - 2(q - 2floor(q/2))",
      "K(u,v) = exp(-5abs(sin(7u + .6sin(5v))))",
    ].join("\n"),
    steps: [
      ["Three sepals", "Behind every orchid are three narrow leaves of flower, $120°$ apart."],
      ["Two wide petals", "They are mirror images: an orchid has one line of symmetry, like a face."],
      ["The lip", "The third petal is a landing place for bees. Three lobes, from one formula turned and shrunk."],
      ["Along the stem", "The stem is $(X(q), Z(q))$, and flower $i$ sits at $q = .36 + .088i$. Slide $n$ for more flowers."],
      ["Pot and leaves", "Thick leaves hold water, because wild orchids live up in trees."],
    ],
    nodes: [
      group("bloom", "Orchids", 0, { repeat: "n", repeatFrom: 3, move: "X(.36+.088i)+.16O(i),-.16-.05O(i)-.02i,Z(.36+.088i)+.40O(i)-.04", turn: "82+5sin(3i),0,10O(i)-4", scale: ".92-.035i,.92-.035i,.92-.035i" }),
      part("sepal", "Sepals", 0, "(.04+.80v, .235sin(pi v^.70)^.75*u, .05v-.10v^2+.05u^2-.03)", "hsv(h,.20+.45K(u,v)(1-.6v)+.14v,1-.06K(u,v))", { ...f, range: across, repeat: 3, turn: "0,0,120i+90", fine: [36, 36], rough: 0.5, thin: 0.6, bump: 0.05 }),
      part("petal", "Petals", 1, "(.03+.88v, .56sin(pi v^.62)^.70*u*(1+.02sin(9v)), .07+.10v-.16v^2-.05u^2+.012sin(7u+5v)v)", "hsv(h,.16+.58K(u,v)(1-.65v)+.14v,1-.08K(u,v))", { ...f, range: across, repeat: 2, turn: "0,0,14+152i", fine: [50, 44], rough: 0.5, thin: 0.6, bump: 0.05 }),
      part("lip", "Lip", 2, "(.03+.50v, .21sin(pi v^.85)^.8*u, .09+.42sin(2.2v)*(1-.45v)-.10u^2)", "hsv(h+14+34exp(-(v/.22)^2),.92,.62+.30v+.12exp(-(v/.22)^2))", { ...f, range: across, repeat: 3, turn: `0,0,${pick(-90, -28, -152)}`, scale: `${pick(1, 0.62, 0.62)},1,${pick(1, 1.15, 1.15)}`, fine: [30, 34], rough: 0.4, thin: 0.3 }),
      part("nose", "Column", 2, ball, "hsv(h,.25+.2v,1)", { ...f, move: "0,.03,.20", scale: ".075,.085,.15", fine: [20, 16], rough: 0.4 }),
      part("stem", "Stem", 3, "(X(1.13v)+(.045-.02v)cos(u), (.045-.02v)sin(u), Z(1.13v)+.01cos(u))", "mix(#5b7a34,#7c4a5c,v)", { fine: [16, 110], rough: 0.5, bump: 0.2 }),
      part("bud", "Buds", 3, ball, "hsv(h-10+70(1-v),.35,.80+.15v)", { repeat: 3, move: "X(1.03+.05i),.0,Z(1.03+.05i)-.09", turn: "0,30,0", scale: ".12-.022i,.11-.02i,.17-.03i", fine: [24, 18], rough: 0.45 }),
      part("leaf", "Leaves", 4, "(1.95v, .36sin(pi(.14+.86v^.85))^.6*u, .95v-1.15v^2+.16u^2)", "hsv(112,.62,.26+.10exp(-14abs(u))+.10u^2+.03sin(5i))", { range: across, repeat: 6, move: "-1.05,0,.72", turn: "0,8sin(3i)-6,180i+24sin(5i)-14", scale: "1-.09i,1-.05i,1+.10i", fine: [30, 50], rough: 0.25, thin: 0.1, bump: 0.08 }),
      part("pot", "Pot", 4, "((.50+.17v+.05S(30(v-.86)))cos(u), (.50+.17v+.05S(30(v-.86)))sin(u), .86v-.12)", "mix(#1f7f8c,#f7efe0,S(8(.5-abs(v-.5-.10sin(10u))*4)))", { move: "-1.05,0,0", fine: [90, 60], rough: 0.18, bump: 0 }),
      part("moss", "Moss", 4, "(.68sin(1.5708v)cos(u), .68sin(1.5708v)sin(u), .10cos(1.5708v)+.02sin(17u)sin(23v))", "mix(#4a5a26,#8a9a48,.5+.5sin(31u)sin(37v))", { move: "-1.05,0,.68", fine: [90, 40], rough: 1, bump: 1.6 }),
    ],
  };
}

export function tulips() {
  // tulip number F, in rows of eight
  const at = (f) => `.62(${f}-8floor(${f}/8))-2.17+.12sin(7${f}),.72floor(${f}/8)-1.3+.12sin(5${f})`;
  const tall = (f) => `T(${f})`;
  const petal = "((P(v)+.32b v^2.4)cos(.78u(1-v^5)^.55*(.75+.25v)), (P(v)+.32b v^2.4)sin(.78u(1-v^5)^.55*(.75+.25v)), .72v(1-.05u^2)-.02)";
  const dye = "hsv(h+50-37floor(i/48)+10v-16(1-v)^2, .93-.30(1-v)^3-.10L(u), .72+.28v^.5)";
  const soft = { range: across, fine: [20, 24], rough: 0.4, thin: 0.55, bump: 0.05 };
  return {
    view: { size: 7.7, z: 1.95, yaw: -12, pitch: 17, zoom: 1, detail: "3" },
    vars: { b: [0.35, 0, 1, 0.01], h: [0, 0, 360, 1] },
    functions: [R, S, "F(q) = floor(q/6)", "T(q) = .98 + .16sin(9q) + .05floor(q/8)", "G(q) = floor(q/3)",
      "P(v) = .27sin(pi(.10+.66v^.9))^.75",
      "L(q) = exp(-(q/.05)^2)",
    ].join("\n"),
    steps: [
      ["Shape a petal", "$P(v)$ is how far it stands from the middle. Its edges close to a point as $v$ nears $1$."],
      ["Six make a cup", "Six copies, $60°$ apart, and every second one is a little smaller so it sits inside."],
      ["Plant a field", "$240$ petals: $floor(i/6)$ says which tulip a petal is on, and $floor(i/48)$ which row."],
      ["Stems and leaves", "Forty stems and $120$ leaves, moved by the same rule."],
      ["Build a windmill", "The sails turn by the angle $.6t$. Press Run time."],
    ],
    nodes: [
      part("one", "Petal", 0, petal, dye, { ...soft, until: 0, scale: "2.4,2.4,2.4", move: "0,0,.6" }),
      part("cup", "Petals", 1, petal, dye, { ...soft, until: 1, repeat: 6, turn: "0,0,60i", move: "0,0,.6", scale: "2.4-.2(i-2floor(i/2)),2.4-.2(i-2floor(i/2)),2.4" }),
      part("petal", "Petals", 2, petal, dye, { ...soft, repeat: 240, move: at("F(i)") + "," + tall("F(i)"), turn: "0,0,60i+25F(i)", scale: "1-.09(i-2floor(i/2)),1-.09(i-2floor(i/2)),1" }),
      part("stem", "Stems", 3, "(.030cos(u)+.03sin(pi v), .030sin(u), v)", "hsv(100,.55,.40+.18v)", { repeat: 40, move: at("i") + ",0", scale: `1,1,${tall("i")}`, fine: [8, 10], rough: 0.6 }),
      part("leaf", "Leaves", 3, "(.05+.10v+.42v^2.5, .105sin(pi(.12+.88v^.8))^.8*u, .92v-.28v^3+.04u^2)", "hsv(118-10L(u),.52,.30+.20v+.10L(3u))", { range: across, repeat: 120, move: at("G(i)") + ",0", turn: "0,0,120i+50R(i)", scale: "1,1,.72+.4R(7i)", fine: [8, 16], rough: 0.45, thin: 0.3 }),
      part("soil", "Field", 3, "(3.1u, 2.0(2v-1)+.35, .04sin(8.7(2.0(2v-1)+1.35)+1.57)-.06)", "mix(#4f3a28,#5f8a3c,.5+.4sin(17.4v+1)+.15sin(40u)sin(31v))", { range: across, fine: [60, 120], rough: 1, bump: 1.2 }),
      group("mill", "Windmill", 4, { move: "1.25,3.15,-.05", scale: "1.05,1.05,1.05" }),
      part("tower", "Tower", 4, "((.72-.30v)cos(u), (.72-.30v)sin(u), 2.7v)", "mix(#f4ead6,#b5533c,S(9sin(9pi v)-7.6)+S(30(.12-v)))", { parent: "mill", fine: [8, 90], rough: 0.8, bump: 0.5 }),
      part("cap", "Cap", 4, "(.50sin(1.5708v)cos(u), .56sin(1.5708v)sin(u), 2.68+.55cos(1.5708v))", "hsv(12,.60,.36+.06sin(40v))", { parent: "mill", fine: [40, 40], rough: 0.7 }),
      part("sail", "Sails", 4, "((.12+1.65v)cos(.6t+.4)-(.02+.17(1+u))sin(.6t+.4), 0, (.12+1.65v)sin(.6t+.4)+(.02+.17(1+u))cos(.6t+.4))", "mix(#6b4a30,#fff8e6,S(9abs(sin(8pi v))-1.6)S(9abs(cos(1.5708u))-1.2)S(9abs(sin(pi u))-1.0))", { parent: "mill", range: across, repeat: 4, move: "0,-.66,2.85", turn: "0,90i,0", fine: [40, 90], rough: 0.8 }),
      part("hub", "Hub", 4, ball, "#5a3d28", { parent: "mill", move: "0,-.62,2.85", scale: ".11,.17,.11", fine: [20, 14], rough: 0.6 }),
    ],
  };
}
