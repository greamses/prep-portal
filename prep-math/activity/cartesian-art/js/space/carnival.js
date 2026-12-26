/* Five bright models. Each is a few formulas used many times, so they load quickly:
   what differs from copy to copy is its place and its colour, and those cost nothing.
   J(q) is what is left of q after its whole number, R(q) a scatter that looks random but never changes. */
const turn = ["0", "2pi", "0", "1"], across = ["-1", "1", "0", "1"];
const ball = "(cos(u) sin(pi v), sin(u) sin(pi v), -cos(pi v))";
const J = "J(q) = q - floor(q)", R = "R(q) = sin(3.88322q + 1)*4375.8 - floor(sin(3.88322q + 1)*4375.8)";
const group = (id, name, stage, more) => ({ id, name, stage, ...more });
const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, range: turn, ...more });
const brass = { stuff: "metal", metal: 1, rough: 0.28 };

/* ── a hot-air balloon: 24 bulging panels whose colours climb in a spiral ─── */
export function balloon() {
  const b = { parent: "balloon" };
  return {
    view: { size: 8.4, z: 2.75, yaw: 24, pitch: 7, zoom: 1, detail: "3" },
    vars: { s: [8, 0, 24, 1], h: [0, 0, 360, 1] },
    functions: [J, R, "W(v) = 2.35sin(pi v^.92)(.50+.52v) + .42(1-v)^4", "Z(v) = 1.75 + 2.3(1-cos(pi v))"].join("\n"),
    steps: [
      ["Fill the balloon", "$W(v)$ is how wide it is and $Z(v)$ how high. The term $abs(sin(12u))$ makes $24$ panels bulge between their seams."],
      ["Paint the spiral", "The colour counts panels with $floor(12u/pi + s v)$. Slide $s$ to twist the rainbow, and $h$ to turn its colours."],
      ["Hang the basket", "A square with round corners: $abs(cos(u))^.4$ pushes a circle out towards its corners."],
      ["Light the burner", "The flame is a drop shape that narrows as $v$ grows."],
      ["Into the sky", "The balloon is repeated $3$ times, each copy smaller and further off, among clouds made of balls."],
    ],
    nodes: [
      group("balloon", "Balloon", 0, { repeat: 3, repeatFrom: 4, move: "3.4sin(2.2i)sign(i)-.3,3.5i,1.6sign(i)+.9max(0,i-1)", turn: "3,-3+4i,70i", scale: "1-.62sign(i)-.10max(0,i-1),1-.62sign(i)-.10max(0,i-1),1-.62sign(i)-.10max(0,i-1)" }),
      part("skin", "Envelope", 0, "(W(v)(.965+.05abs(sin(12u))^.7)cos(u), W(v)(.965+.05abs(sin(12u))^.7)sin(u), Z(v))",
        "hsv(h + 15floor(12u/pi + s v), .90-.16exp(-((v-.52)/.10)^2), (.90+.08sin(9floor(12u/pi + s v)))(1-.45exp(-90abs(sin(12u))^2)))",
        { ...b, fine: [480, 130], stuff: "cloth", rough: 0.55, thin: 0.5, glow: 0.07 }),
      part("crown", "Crown", 0, "(.24v cos(u), .24v sin(u), 6.37-.05v^2)", "#f7f2e4", { ...b, stuff: "cloth", rough: 0.6 }),
      part("skirt", "Skirt", 1, "((.44-.05v+.012cos(24u))cos(u), (.44-.05v+.012cos(24u))sin(u), 1.78-.34v)", "hsv(h + 15floor(12u/pi),.85,.85)", { ...b, fine: [200, 12], stuff: "cloth", rough: 0.6 }),
      part("basket", "Basket", 2, "((.40+.05v)abs(cos(u))^.45*sign(cos(u))(1+.018sin(60u)sin(30pi v)), (.40+.05v)abs(sin(u))^.45*sign(sin(u))(1+.018sin(60u)sin(30pi v)), .56v)",
        "mix(#7a4a20,#d29a55,.55+.45sin(60u)sin(30pi v))", { ...b, fine: [360, 120], rough: 0.7, bump: 0.5 }),
      part("floor", "Basket floor", 2, "(.40v abs(cos(u))^.45*sign(cos(u)), .40v abs(sin(u))^.45*sign(sin(u)), .02)", "#5d3818", { ...b, fine: [80, 4], rough: 0.8 }),
      part("rail", "Leather rail", 2, "((.45+.05cos(2pi v))abs(cos(u))^.45*sign(cos(u)), (.45+.05cos(2pi v))abs(sin(u))^.45*sign(sin(u)), .57+.045sin(2pi v))", "#6b2f1c", { ...b, fine: [200, 16], stuff: "leather", rough: 0.5 }),
      part("rope", "Ropes", 2, "(.40+.02v+.010cos(u), .010sin(u), .58+1.0v)", "#e8d9b4", { ...b, repeat: 8, turn: "0,0,45i+22.5", fine: [8, 6], rough: 0.8, bump: 0 }),
      part("bag", "Sandbags", 2, "(.085cos(u)sin(pi v)^.6, .085sin(u)sin(pi v)^.6, .24v-.12)", "hsv(h+90i,.62,.80)", { ...b, repeat: 8, move: ".53cos(pi i/4),.53sin(pi i/4),.30", stuff: "cloth", rough: 0.8, fine: [28, 20] }),
      part("burner", "Burner", 3, "(.10(1+.5v)cos(u), .10(1+.5v)sin(u), .84+.14v)", "#c9ccd2", { ...b, ...brass, fine: [40, 6] }),
      part("flame", "Flame", 3, "(.15sin(pi v^.6)(1+.1sin(5v+9t))cos(u), .15sin(pi v^.6)sin(u), .96+.80v)", "mix(#fff3b0,#ff6a13,1.2v)", { ...b, glow: 1.1, rough: 1, bump: 0, fine: [24, 24] }),
      group("cloud", "Clouds", 4, { repeat: 4, move: "-3.6+1.9i,3.4+1.5R(7i),1.0+1.1i-.9sin(2.6i)", turn: "0,0,140i", scale: ".62+.35R(9i),.5,.42+.18R(9i)" }),
      part("puff", "Puffs", 4, "(cos(u)sin(pi v), sin(u)sin(pi v), max(-.35,-cos(pi v)))", "hsv(212,.05-.05z,1)", { parent: "cloud", repeat: 9, move: "1.9R(i)-.95,.8R(3i)-.4,.42R(5i)", scale: ".42+.32R(7i),.42+.32R(7i),.42+.32R(7i)", fine: [30, 20], rough: 1, bump: 0, thin: 0.8, glow: 0.34 }),
    ],
  };
}

/* ── a cupcake: one ribbon of icing wound in a shrinking spiral ─── */
export function cupcake() {
  // a point of the icing's skin: w along the ribbon, q round it
  const icing = (w, q, over = "") => `((F(${w})+T(${w})cos(${q})${over})cos(A(${w})), (F(${w})+T(${w})cos(${q})${over})sin(A(${w})), H(${w})+T(${w})sin(${q})${over})`;
  const at = icing("R(i+.3)^1.25", "1.75R(3i)-.25").slice(1, -1);
  return {
    view: { size: 4.9, z: 1.5, yaw: 20, pitch: 17, zoom: 1, detail: "3" },
    vars: { h: [330, 0, 360, 1], n: [36, 16, 60, 1] },
    functions: [R, "U(q) = max(0,q-.24)/.76", "A(q) = 25.6q", "F(q) = .80max(0,1-U(q))^.85", "H(q) = 1.17 + 1.44U(q)^1.02", "T(q) = .40(1-.84U(q))", "K(q) = 1 + .13cos(7q)"].join("\n"),
    steps: [
      ["Fold the paper", "$cos(n u)$ folds the case. Slide $n$ for more or fewer pleats."],
      ["Bake the cake", "Half a ball, pushed up from below, with a rough, crumbly skin."],
      ["Pipe the icing", "A tube follows a spiral. The first ring lies flat. After it the spiral's radius $F$ and the tube's radius $T$ both shrink. Slide $h$ to change the flavour."],
      ["Scatter the sprinkles", "$140$ copies of one little capsule. $R(i)$ picks a place on the icing for each, and $47i$ picks its colour."],
      ["A cherry on top", "A ball with a dimple where the stalk goes in."],
      ["Serve it", "The plate's edge waves with $cos(16u)$, and its dots run through the whole rainbow."],
    ],
    nodes: [
      part("case", "Paper case", 0, "((.80+.30v)(1+.035cos(n u))cos(u), (.80+.30v)(1+.035cos(n u))sin(u), 1.02v+.05)", "hsv(h-150+26cos(n u),.62-.12cos(n u),.80+.16cos(n u))", { fine: [480, 14], rough: 0.7, thin: 0.3, bump: 0.15 }),
      part("base", "Case bottom", 0, "(.80v cos(u), .80v sin(u), .055)", "hsv(h-150,.5,.7)", { fine: [40, 4] }),
      part("cake", "Cake", 1, "(1.09cos(u)sin(.5pi v), 1.09sin(u)sin(.5pi v), .98+.36cos(.5pi v)+.012sin(23u)sin(31v))", "mix(#c98544,#8a4a1e,v^3)", { fine: [90, 40], stuff: "burlap", rough: 0.9 }),
      part("icing", "Icing", 2, "((F(u)+T(u)K(v)cos(v))cos(A(u)), (F(u)+T(u)K(v)cos(v))sin(A(u)), H(u)+T(u)K(v)sin(v))", "hsv(h-95u+9cos(7v),.50-.12u-.06cos(7v),.98)", { range: ["0", "1", "0", "2pi"], fine: [520, 84], rough: 0.42, thin: 0.5, bump: 0.05 }),
      part("tip", "Tip", 2, ball, "hsv(h-95,.38,.98)", { move: "0,0,2.62", scale: ".085,.085,.12", rough: 0.42, thin: 0.5, bump: 0.05 }),
      part("sprinkle", "Sprinkles", 3, "(.021cos(u)sin(pi v), .021sin(u)sin(pi v), -.021cos(pi v)+.052sign(v-.5))", "hsv(47i,.80,.97)", { repeat: 140, move: at, turn: "360R(5i),360R(7i),360R(9i)", fine: [12, 14], rough: 0.25, bump: 0 }),
      part("pearl", "Sugar pearls", 3, ball, "hsv(83i+20,.42,1)", { repeat: 46, move: icing("R(2i+.9)^1.2", "1.5R(4i+.2)-.1").slice(1, -1), scale: ".034,.034,.034", fine: [16, 12], rough: 0.12, bump: 0 }),
      group("cherry", "Cherry", 4, { move: ".02,0,2.83", turn: "8,10,0" }),
      part("fruit", "Cherry", 4, "(.25cos(u)sin(pi v)(1+.05cos(u)), .25sin(u)sin(pi v), -.235cos(pi v)-.07exp(-(6(1-v))^2))", "hsv(352+4z,.96,.62+.35z)", { parent: "cherry", fine: [70, 50], rough: 0.1, thin: 0.25, bump: 0 }),
      part("stalk", "Stalk", 4, "(.26v^2+.014cos(u), .014sin(u)+.05v^2, .16+.62v)", "mix(#5a7a2a,#7b4a22,v)", { parent: "cherry", fine: [12, 24], rough: 0.5 }),
      part("plate", "Plate", 5, "(1.95v(1+.02v^4*cos(16u))cos(u), 1.95v(1+.02v^4*cos(16u))sin(u), .02+.20v^5)", "hsv(h-150,.52max(0,sign(v-.90))+.03,.97-.10max(0,sign(v-.90)))", { fine: [260, 60], rough: 0.14, bump: 0 }),
      part("dot", "Painted dots", 5, ball, "hsv(11.25i,.78,.95)", { repeat: 32, move: "1.62cos(pi i/16),1.62sin(pi i/16),.105", scale: ".062,.062,.016", turn: "0,0,11.25i", fine: [18, 10], rough: 0.14, bump: 0 }),
    ],
  };
}

/* ── a clownfish at home among the arms of an anemone ─── */
export function clownfish() {
  const f = { parent: "fish" };
  const fin = { ...f, range: across, fine: [70, 40], rough: 0.4, thin: 0.6, bump: 0.05 };
  // orange, edged with black, with lines running out along it
  const edge = "hsv(24,.95-.10sin(40u),(.97-.10sin(40u))(1-.93S(12v-10.2)))";
  return {
    view: { size: 6.6, z: 1.35, yaw: 12, pitch: 9, zoom: 1, detail: "3" },
    vars: { h: [285, 0, 360, 1], b: [14, 0, 40, 1] },
    functions: [R,
      "S(q) = max(0, min(1, q))",
      "H(v) = .60sin(pi v^.70)^.80*(1-.42v) + .15S(5v-2.6)",
      "Y(v) = .30sin(pi v^.62)^.75*(1-.72v) + .035S(5v-2.6)",
      "B(q) = max(S(4-abs((q-.27)/.016)), max(S(4.6-abs((q-.56)/.018)), S(3-abs((q-.90)/.014))))",
      "N(q) = max(S(5.4-abs((q-.27)/.016)), max(S(6-abs((q-.56)/.018)), S(4.6-abs((q-.90)/.014))))",
      "G(v) = .055(1-.55v) + .05exp(-((v-.93)/.09)^2)",
    ].join("\n"),
    steps: [
      ["Fill the sea", "A huge ball seen from inside, lighter towards the top."],
      ["Shape the fish", "$H(v)$ is half its height and $Y(v)$ half its thickness, from the nose at $v=0$ to the tail at $v=1$."],
      ["Paint the bands", "$B$ is $1$ inside a white band. $N$ is the same bands a little wider, and paints the black edge round them."],
      ["Add the fins", "Each fin is a flat sheet, pleated with $sin(40u)$. Its edge is black where $v$ is near $1$."],
      ["Grow the anemone", "$190$ copies of one arm, leaning outwards by the golden angle. Slide $h$ for its colour and $b$ to bend it."],
      ["Bring the family", "The whole fish is repeated. Press Run time to let the arms sway."],
    ],
    nodes: [
      part("sea", "Sea", 0, ball, "hsv(196+16S(.62-.9v),.93-.45S(2.6v-1.5)^2,.20+.72S(1.9v-.62)^1.4+.07S(3v-1.4)sin(19u+2sin(7u)))", { move: "0,0,-1", scale: "13,13,13", stuff: "water", fine: [120, 80] }),
      group("fish", "Clownfish", 1, { repeat: 3, repeatFrom: 5, move: "-.15-1.75sign(i)+3.6max(0,i-1),-1.0+1.5sign(i)-.6max(0,i-1),2.25+.62sign(i)-1.45max(0,i-1)", turn: "0,-7+10i,8+150max(0,i-1)-24sign(i)", scale: "1-.42sign(i)-.10max(0,i-1),1-.42sign(i)-.10max(0,i-1),1-.42sign(i)-.10max(0,i-1)" }),
      part("body", "Body", 1, "(2.1v-1.05+.05sin(3t)v^2, Y(v)cos(u)+.10v^2*sin(3t), H(v)sin(u)(1+.06sin(u)))",
        "hsv(22+5sin(u),.96(1-B(v)),(.98+.02sin(u)-.16max(0,-sin(u)))(1-.95N(v)(1-B(v))))", { ...f, fine: [90, 260], stuff: "skin", rough: 0.32, bump: 0.1 }),
      group("look", "Eyes", 2, { ...f, repeat: 2, move: "-.80,.205-.41i,.13", turn: "0,0,90-180i" }),
      part("iris", "Eye", 2, "(.095cos(u)sin(pi v), .095sin(u)sin(pi v), -.095cos(pi v))", "mix(mix(#ff9d2e,#1b1416,S(50(.056-x))),#08080a,S(60(x-.076)))", { parent: "look", fine: [40, 40], stuff: "eye", rough: 0.08, bump: 0 }),
      part("tail", "Tail fin", 3, "(1.0+.62v(1-.16u^2), .10sin(3t)+.10v*sin(3t-1)+.012sin(40u)v, .62u(.24+.76v^.7))", edge, fin),
      part("back", "Back fins", 3, "(.62u+.02, .012sin(40u)v, .40+.12(1-u^2)+(.20+.13abs(sin(1.9u+.55)))v*(1-u^6))", edge, fin),
      part("belly", "Belly fin", 3, "(.36+.26u+.12v, .012sin(40u)v, -.30-.10(1-u^2)-.27v(1-u^4))", edge, fin),
      part("side", "Side fins", 3, "(-.22+.46v(1-.2u^2), .27+.20v+.04sin(4t+3v), -.10+.30u(.25+.75v)-.05v)", edge, fin),
      part("side2", "Far side fin", 3, "(-.22+.46v(1-.2u^2), -.27-.20v-.04sin(4t+3v), -.10+.30u(.25+.75v)-.05v)", edge, fin),
      group("anemone", "Anemone", 4, { move: ".1,.55,-.72" }),
      part("arm", "Arms", 4, "(G(v)cos(u)+.019b v^2+.10v^2*sin(1.3t+2.5v), G(v)sin(u)+.10v^2*cos(1.1t+2v), 1.25v+.05sqrt(max(0,v-.94)))", "hsv(h+20sin(3i)+40v^3,.72-.42v^4,.42+.56v)", {
        parent: "anemone", repeat: 190, move: ".125sqrt(i)cos(2.39996i),.125sqrt(i)sin(2.39996i),.62-.0016i-.28R(i)", turn: "0,.26i+4R(3i),137.508i", scale: "1,1,.82+.30R(7i)", fine: [14, 30], stuff: "skin", rough: 0.3, thin: 0.6, glow: 0.10, bump: 0,
      }),
      part("rock", "Rock", 4, "((1.50+.75v^1.5+.10sin(3u+2v)+.06sin(7u-9v)+.03sin(17u+21v))cos(u), (1.50+.75v^1.5+.10sin(3u+2v)+.06sin(7u-9v)+.03sin(17u+21v))sin(u), .56-1.25v+.05sin(5u+6v))", "mix(#4a3f58,#a2768a,.45+.3sin(5u+7v)+.25sin(13u-17v))", { parent: "anemone", fine: [200, 60], rough: 0.9, bump: 1.2 }),
      part("sand", "Sea floor", 4, "(9v^1.5*cos(u), 9v^1.5*sin(u), -.62+.05sin(60v^1.5*cos(u)+2sin(12v^1.5*sin(u)))+.10sin(8v^1.5*cos(u))sin(9v^1.5*sin(u)))", "mix(#e2c08c,#0d4a70,.10+1.25v^1.1+.06sin(5x+3y))", { parent: "anemone", fine: [160, 120], rough: 1, bump: 0.9 }),
      part("disc", "Disc", 4, "(1.70v cos(u), 1.70v sin(u), .60-.08v)", "hsv(h+20,.75,.28)", { parent: "anemone", fine: [40, 8], rough: 0.6 }),
      part("bubble", "Bubbles", 5, ball, "hsv(195,.15,1)", { repeat: 26, move: "6R(i)-3,4R(3i)-1.5,4.6R(5i)+.2", scale: ".02+.05R(7i)^2,.02+.05R(7i)^2,.02+.05R(7i)^2", stuff: "jelly", alpha: 0.35, rough: 0.1, bump: 0, glow: 0.2, fine: [18, 12] }),
    ],
  };
}

/* ── a lamp of coloured glass held in lead ─── */
export function lamp() {
  return {
    view: { size: 5.6, z: 1.95, yaw: 20, pitch: 10, zoom: 1, detail: "3" },
    vars: { n: [18, 6, 30, 1], h: [0, 0, 360, 1] },
    functions: [J, R,
      "W(v) = .30 + 1.42sin(1.45v)^.92", "Z(v) = 3.55 - 1.32v^1.9",
      "C(u,v) = n u/6.283185 + .5floor(9v)",
      "L(q) = exp(-(q/.055)^2)",
      "E(u,v) = min(1, L(min(J(C(u,v)),1-J(C(u,v)))) + L(.8min(J(9v),1-J(9v))))",
    ].join("\n"),
    steps: [
      ["Bend the shade", "A dome: $W(v)$ is how wide it is and $Z(v)$ how high, from the cap at $v=0$ to the rim."],
      ["Cut the glass", "$C$ counts the panes round the lamp. Every other row is moved half a pane, like bricks. Slide $n$ to cut more."],
      ["Hang the beads", "One drop, repeated $54$ times round the rim. Its colour is $h + 360i/54$."],
      ["Stand it up", "The foot is a disc with $8$ leaves, and the stem swells where $sin$ is large."],
      ["Pull the chain", "Small balls, one under the other. Slide $h$ to change every colour in the room."],
    ],
    nodes: [
      part("shade", "Glass shade", 0, "(W(v)cos(u), W(v)sin(u), Z(v)+.012E(u,v))",
        "hsv(h + 360R(floor(C(u,v))-n floor(C(u,v)/n)+7floor(9v))*.42 + 38floor(9v), (.86-.22sin(9u+7v)sin(23v))(1-.6E(u,v)), (.98-.20R(floor(C(u,v))-n floor(C(u,v)/n)+3floor(9v)))(1-.90E(u,v)))",
        { fine: [540, 200], rough: 0.16, thin: 0.6, glow: 0.42, bump: 0.05 }),
      part("rim", "Rim", 0, "((1.712+.028cos(2pi v))cos(u), (1.712+.028cos(2pi v))sin(u), 2.23+.028sin(2pi v))", "#6d4a26", { ...brass, fine: [200, 12] }),
      part("cap", "Cap", 0, "(.33sin(1.57v)(1+.04cos(12u)v)cos(u), .33sin(1.57v)(1+.04cos(12u)v)sin(u), 3.54+.16cos(1.57v))", "#8a5f30", { ...brass, fine: [120, 24] }),
      part("finial", "Finial", 0, ball, "#b98645", { ...brass, move: "0,0,3.80", scale: ".085,.085,.13", fine: [40, 30] }),
      part("bulb", "Light", 1, ball, "#fff0c2", { move: "0,0,2.85", scale: ".26,.26,.34", glow: 1.3, rough: 1, bump: 0 }),
      part("bead", "Bead drops", 2, "(.040sin(pi v^1.6)cos(u), .040sin(pi v^1.6)sin(u), -.26v)", "hsv(h+360i/54,.85,.95)", { repeat: 54, move: "1.71cos(2pi i/54),1.71sin(2pi i/54),2.21", fine: [18, 20], rough: 0.08, thin: 0.6, glow: 0.18, bump: 0 }),
      part("stem", "Stem", 3, "((.085+.075sin(pi v)^2*abs(sin(3pi v))+.012cos(10u))cos(u), (.085+.075sin(pi v)^2*abs(sin(3pi v))+.012cos(10u))sin(u), .28+2.3v)", "mix(#5b3b1e,#a87840,.5+.5cos(10u))", { ...brass, fine: [120, 160] }),
      part("foot", "Foot", 3, "((.10+.88v)(1+.05v^3*cos(8u))cos(u), (.10+.88v)(1+.05v^3*cos(8u))sin(u), .30(1-v)^2.2+.05(1-v^12)+.03abs(cos(4u))sin(pi v))", "mix(#a87840,#5b3b1e,.5+.5cos(8u))", { ...brass, fine: [240, 70] }),
      part("gem", "Glass jewels", 3, ball, "hsv(h+45i,.88,.95)", { repeat: 8, move: ".62cos(pi i/4),.62sin(pi i/4),.135", scale: ".085,.085,.05", turn: "0,0,45i", fine: [30, 20], rough: 0.06, thin: 0.5, glow: 0.15, bump: 0 }),
      part("chain", "Pull chain", 4, ball, "#c9964f", { ...brass, repeat: 26, move: ".42,-.42,2.62-.042i", scale: ".018,.018,.018", fine: [14, 10] }),
      part("pull", "Chain end", 4, "(.045sin(pi v^1.5)cos(u), .045sin(pi v^1.5)sin(u), -.20v)", "hsv(h+200,.85,.9)", { move: ".42,-.42,1.55", fine: [24, 20], rough: 0.08, thin: 0.5, glow: 0.1, bump: 0 }),
      part("table", "Table", 3, "(2.35v cos(u), 2.35v sin(u), -.02-.05v^40)", "mix(#4a2a17,#7c4a28,.5+.3sin(9y+1.4sin(2.1x))+.2sin(31y+3sin(1.7x)))", { fine: [90, 40], rough: 0.32, bump: 0.15 }),
    ],
  };
}

/* ── a parasol in an Ankara print, open and leaning ─── */
export function parasol() {
  const p = { parent: "parasol" };
  return {
    view: { size: 6.4, z: 1.75, yaw: 22, pitch: 14, zoom: 1, detail: "3" },
    vars: { b: [1, 0.12, 1.12, 0.01], h: [0, 0, 360, 1] },
    functions: [J,
      "S(q) = max(0, min(1, q))",
      // the cloth sags between its eight ribs
      "D(u,v) = 1 - .11(1-abs(cos(4u))^1.5)v^2",
      "W(v) = 2.3b sin(1.32v)",
      "Z(v) = 3.62 - (1.15 + 1.1(1-b))(1-cos(1.32v)) - 1.2(1-b)v",
      // the print: how far a point is from the middle of its medallion
      "M(u,v) = sqrt((3.2(J(4u/pi)-.5)v)^2 + (3.1(v-.70))^2)",
      "K(u,v) = floor(8M(u,v))",
    ].join("\n"),
    steps: [
      ["Open the ribs", "Eight copies of one curved wire, turned by $45i$ degrees. Slide $b$ to open and close the parasol."],
      ["Stretch the cloth", "$W(v)$ and $Z(v)$ follow the ribs. $D$ pulls the edge in between them, so it curves like real cloth."],
      ["Print the pattern", "$M$ is the distance to the middle of a medallion, and $floor(8M)$ turns it into rings. Each ring takes a colour of its own."],
      ["Sew the fringe", "$96$ tassels hang along the edge, coloured by $i$."],
      ["Carve the handle", "The hook is half a circle: $cos$ one way and $sin$ the other."],
    ],
    nodes: [
      group("parasol", "Parasol", 0, { move: "-.55,0,.02", turn: "4,17,0" }),
      part("rib", "Ribs", 0, "(W(v)+.014cos(u), .014sin(u), Z(v)-.03+.014cos(u))", "#d9b25f", { ...p, ...brass, repeat: 8, turn: "0,0,45i", fine: [8, 40] }),
      part("strut", "Struts", 0, "(W(.52)v+.012cos(u), .012sin(u), Z(.52)-.04-(.62)(1-v))", "#c9a04f", { ...p, ...brass, repeat: 8, turn: "0,0,45i", fine: [8, 4] }),
      part("cloth", "Cloth", 1, "(W(v)D(u,v)cos(u), W(v)D(u,v)sin(u), Z(v)-.10(1-abs(cos(4u))^1.5)v^2)",
        "hsv(h + 45floor(4u/pi) + 137K(u,v)*S(4.01-K(u,v)) + 20S(20(v-.95)), .92-.86S(60(abs(J(8M(u,v))-.5)-.40))S(9(4.1-8M(u,v))), (.96-.30S(1-K(u,v)))(1-.75S(1-60abs(v-.945)))(.93+.07sin(90v)sin(60u)))",
        { ...p, fine: [640, 220], stuff: "cloth", rough: 0.6, thin: 0.5, glow: 0.05 }),
      part("tassel", "Tassels", 3, "((.020+.012v)(1+.2cos(6u))cos(u), (.020+.012v)(1+.2cos(6u))sin(u), .03-.20v)", "hsv(h+30i,.88,.95)", {
        ...p, repeat: 96, move: "2.228b(1-.11(1-abs(cos(pi i/12))^1.5))cos(2pi i/96),2.228b(1-.11(1-abs(cos(pi i/12))^1.5))sin(2pi i/96),3.62-(1.15+1.1(1-b))(.7518)-1.2(1-b)-.10(1-abs(cos(pi i/12))^1.5)", fine: [18, 8], stuff: "cloth", rough: 0.7 }),
      part("point", "Point", 1, "(.05(1-v)cos(u)+.012cos(u), .05(1-v)sin(u)+.012sin(u), 3.60+.42v)", "#e3b95c", { ...p, ...brass, fine: [24, 12] }),
      part("pole", "Pole", 0, "(.045cos(u), .045sin(u), .30+3.3v)", "mix(#5e3217,#a5673a,.5+.3sin(40v+2u)+.2sin(130v+3sin(3u)))", { ...p, fine: [24, 90], rough: 0.3, bump: 0.1 }),
      part("collar", "Collars", 4, "(.066cos(u), .066sin(u), .09v)", "#e3b95c", { ...p, ...brass, repeat: 3, move: "0,0,.32+1.15i-.02i^2", fine: [30, 6] }),
      part("hook", "Handle", 4, "(.26-(.26+.065cos(u))cos(pi v), .065sin(u), .30-(.26+.065cos(u))sin(pi v))", "mix(#7a1f1f,#c2452e,.5+.5sin(24v))", { ...p, fine: [24, 60], rough: 0.2, bump: 0 }),
      part("knob", "Handle end", 4, ball, "#e3b95c", { ...p, ...brass, move: ".52,0,.31", scale: ".072,.072,.05", fine: [30, 16] }),
    ],
  };
}
