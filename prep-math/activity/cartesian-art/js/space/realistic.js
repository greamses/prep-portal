/* A lifelike Santa. Same rules as every other lesson: each part is a surface traced by u and v,
   and every line can be edited. Hair, wool and snow are parts made of many strands, where i is the
   number of the strand and R(q) turns that number into a scatter that looks random but never changes.
   u = 0 faces the front (-y). Lengths: he is ten units tall. */
const all = ["-pi", "pi", "0", "1"], turn = ["0", "2pi", "0", "1"];
const red = "#a00e18", velvet = "#940a14", cream = "#f3eadb", leatherBrown = "#32251d", brass = "#8a6a35", gold = "#d2a044", rope = "#866b47", wood = "#b98247";
const hairColour = "mix(#b9a584, #fff9ee, .30 + .45R(.7K(i)+.2) + .25R(3.7i))";
const wool = "mix(#d6cab6, #fffbf2, .25 + .55R(2.3i) + .3v)";
const ball = "(sin(u) sin(pi v), -cos(u) sin(pi v), -cos(pi v))";
const block = "(B(sin(u)) B(sin(pi v)), -B(cos(u)) B(sin(pi v)), -B(cos(pi v)))";
const group = (id, name, stage, more) => ({ id, name, stage, ...more });
const part = (id, name, stage, eq, color, more) => ({ id, name, stage, eq, color, range: all, ...more });
const cloth = { stuff: "cloth", rough: 0.92 }, leather = { stuff: "leather", rough: 0.46 }, metal = { stuff: "metal", metal: 1, rough: 0.3 }, fleece = { stuff: "fleece", rough: 1 };
const hair = (strands, segments = 14) => ({ stuff: "hair", strands, fine: [3, segments], range: turn, rough: 0.5 });
const fur = (strands) => hair(strands, 7);

const ring = (a, b, k, h = k) => `((${a} + ${k}cos(2pi v))sin(u), -(${b} + ${k}cos(2pi v))cos(u), ${h}sin(2pi v))`;
/** Fur standing on a ring of radii a and b, whose tube is k thick and h tall: fine, dense, lying in soft tufts. */
const woolRing = (a, b, k, h, long, more) => {
  const A = more ? "6.283R(2.9i+.2)" : "6.283R(i)", B = more ? "6.283R(1.3i+.6)" : "6.283R(1.7i+.4)", tuft = `R(.3floor(7${A})+floor(2.5${B}))`;
  const tall = `${long}v (.8 + .4R(.9i))`, out = `(${k} + ${tall})cos(${B} + .5v^2 (${tuft}-.5))`;
  return `((${a} + ${out})sin(${A} + .12v^2 (${tuft}-.5)/(${a})) + .010v sin(6v + 6R(5i)) + .0075(1-v^3)cos(u), -(${b} + ${out})cos(${A} + .12v^2 (${tuft}-.5)/(${a})) + .0075(1-v^3)sin(u), (${h} + ${tall})sin(${B}) - .4${tall}*v + .010v cos(6v + 6R(5i)))`;
};

/** A tube round a flat curve with handles b and c, from (0,0) or a to d. r is its radius; y is how far out of
    the plane it stands. The ring stays square to the curve: that is what H is for. */
const tube = (a, b, c, d, r, y = "") => {
  const at = (i) => `(1-v)^3 (${a[i]}) + 3v(1-v)^2 (${b[i]}) + 3v^2 (1-v)(${c[i]}) + v^3 (${d[i]})`.replace("(1-v)^3 (0) + ", "");
  const slope = (i) => `(1-v)^2 (${b[i]} - (${a[i]})) + 2v(1-v)(${c[i]} - (${b[i]})) + v^2 (${d[i]} - (${c[i]}))`.replaceAll(" - (0)", "");
  return `(${at(0)} - ${r}cos(u)H(${slope(1)}, ${slope(0)}), ${r}sin(u)${y}, ${at(1)} + ${r}cos(u)H(${slope(0)}, ${slope(1)}))`;
};
const twisted = (thick, turns) => `(${thick}(1 + .20abs(sin(1.5u + ${turns}v))))`;

const functions = [
  "R(q) = sin(3.88322q + 1)*4375.8 - floor(sin(3.88322q + 1)*4375.8)",
  "G(p,q) = exp(-p^2 - q^2)",
  "H(p,q) = p (p^2 + q^2)^(-.5)",
  "B(q) = sign(q) abs(q)^.3",
  // a fold: a narrow round ridge, then a wide valley
  "Z(q) = exp(-5sin(q)^2)",
  // the face, as heights added to a skull: nose, brow and sockets, then flesh and the lines of a smile
  "N(p,q) = .29exp(-((p/.20)^2+((q+.205)/.125)^2)^1.6) + .12exp(-(((abs(p)-.23)/.085)^2+((q+.25)/.07)^2)^1.5) + .15G(p/.115,(q+.05)/.19) - .06G((abs(p)-.42)/.2,(q-.05)/.12) - .055G((abs(p)-.20)/.07,(q-.09)/.09) + .065G((abs(p)-.36)/.26,(q-.27)/.1)",
  "C(p,q) = (.09 + .085s)G((abs(p)-.60)/.27,(q+.20-.04s)/.17) + .05G((abs(p)-.8)/.4,(q+.55)/.3) - .042G((abs(p)-.27+.85(q+.30))/.045,(q+.45)/.15) - .012G((abs(p)-.42)/.17,(q+.115)/.025)",
  "L(p,q) = -.017s G((abs(p)-.80)/.11,(q-.03)/.13)(.5 + .5sin(24(q-.03)(max(.12,abs(p)-.50))^(-1))) - .010G(p/.5,(q-.42)/.09)(.5 + .5sin(75q + 2cos(6p)))",
  // the mouth is below zero where it is open
  "M(p,q) = (p/.27)^2 + ((q + .625 - .75p^2)/(.035 + .068s))^2 - 1",
  "W(v) = .5 + (1.04 + .30max(0,1-v)^3)sqrt(1 - v^8)",
  "T(v) = .8W(v) + .42exp(-((v-.42)/.24)^2)",
  "D(p,v) = 1 - .05exp(-((v-.42)/.035)^2) + .085Z(3.5p + .7sin(3p) + 1.1 + 1.2v)max(0,1-2.35v) + .075Z(5.5p + 1.3sin(2p) - 3v)exp(-((v-.51)/.085)^2) + .065Z(9v - 1.5abs(p) + .7sin(3p) + 1)exp(-((abs(p)-1.25)/.5)^2 - ((v-.68)/.2)^2)*2 + .024Z(8v + 2p + 2sin(2p))*max(0,1-v^4)",
  "K(q) = floor(q/42)",
  "P(q) = 1.42(2R(1.31K(q) + .7) - 1)",
  "E(p) = -.93 + .33min(1,(p/.98)^4) + .60(p/1.4)^2",
  "Q(q) = E(P(q)) - .55R(2.17K(q) + 3.1)",
  // how far round its curl a lock has gone; tighter near the tip
  "A(q,v) = 6v + 7v^2 + 6.28R(1.9K(q)+.3)",
  "V(q) = (.66 + .74cos(P(q))^2)(.78 + .34R(4.1K(q)))",
];

export function realistic() {
  const head = { parent: "head" }, sides = { parent: "sides" }, body = { parent: "body" };
  // Arms follow measured people: shoulder to elbow .186 of his height, elbow to wrist .146. The hands go
  // with his head, which is on the large side: held to the face, one reaches from the chin to the hairline.
  const end = ["1.65 + 1.3sin(b*pi/180)", "-1.10 - 1.3cos(b*pi/180)"];
  const parts = [
    group("head", "Head", 0, { move: "0,-.28,9.26", turn: "0,3,a", scale: ".75,.75,.75" }),
    part("egg", "Plain head", 0, "(.76sin(u)sin(pi v), -.90cos(u)sin(pi v), -1.05cos(pi v))", "#dc9f80", { ...head, until: 0, stuff: "skin", rough: 0.5 }),
    part("face", "Face", 1, "(.76sin(u)sin(pi v)(1 + .17exp(-((v-.32)/.15)^2) + .25C(u,pi(v-.5))), -.90cos(u)sin(pi v) - N(u,pi(v-.5)) - C(u,pi(v-.5)) - L(u,pi(v-.5)) + .34max(0,cos(u))/(1+exp(min(60,9M(u,pi(v-.5))))), -1.05cos(pi v))",
      "mix(mix(mix(#d99877,#bd3a2e,.60G((abs(u)-.62)/.30,(v-.43)/.062) + .50G(u/.24,(v-.434)/.05)), #a9644e, .45G((abs(u)-.42)/.20,(v-.525)/.03)), #3b0d0c, 1/(1+exp(min(60,16M(u,pi(v-.5)))-1)))",
      { ...head, fine: [320, 420], stuff: "skin", rough: 0.58 }),
    group("sides", "Mirror left and right", 1, { ...head, repeat: 2, scale: "1-2i,1,1" }),
    part("ear", "Ear", 1, "(.09sin(u)sin(pi v) + .04sin(pi v), -.17cos(u)sin(pi v), -.25cos(pi v) + .03cos(u))", "#c9705a", { ...sides, move: ".80,.05,-.06", turn: "0,8,-22", stuff: "skin", rough: 0.5 }),
    part("eye", "Eyeball", 1, ball,
      "mix(#ffffff, mix(mix(mix(#030303,#5f7680,26(sqrt(x^2+z^2)-.17)), #18242c, 9(sqrt(x^2+z^2)-.34) + .3sin(70x)sin(55z)), mix(#e0d3c6,#b9776a,2.2(abs(x)-.45)), max(18(sqrt(x^2+z^2)-.45),9y)), 30(sqrt((x-.13)^2+(z-.20)^2)-.055))",
      { ...sides, move: ".305,-.735,.05", scale: ".128,.128,.128", turn: "0,0,-3", stuff: "eye", rough: 0.05, fine: [96, 72] }),
    part("lid", "Upper eyelid", 1,
      "((.132 + .016(1-exp(-14v)))sin(u)cos(J(u,v)), -(.132 + .016(1-exp(-14v)))cos(u)cos(J(u,v)), (.132 + .016(1-exp(-14v)))sin(J(u,v)))", "mix(#5f2c24,#b9745a,5v)",
      { ...sides, range: ["-1.5", "1.5", "0", "1"], move: ".305,-.735,.05", turn: "0,5,0", stuff: "skin", rough: 0.42, fine: [48, 32] }),
    part("lower", "Lower eyelid", 1,
      "((.132 + .017(1-exp(-14v)))sin(u)cos(X(u,v)), -(.132 + .017(1-exp(-14v)))cos(u)cos(X(u,v)), (.132 + .017(1-exp(-14v)))sin(X(u,v)))", "mix(#8a4338,#c07a60,6v)",
      { ...sides, range: ["-1.5", "1.5", "0", "1"], move: ".305,-.735,.05", stuff: "skin", rough: 0.4, fine: [48, 32] }),
    part("teeth", "Upper teeth", 1, "(.20u, -.80 + .13u^2 - .012abs(cos(13u)) + .02(2v-1)^2, -.512 + .085u^2 - .072v(1 - .10abs(sin(13u))) )", "mix(#e6dac2,#fffaf0,min(1,6abs(cos(13u))))", { ...head, range: ["-1", "1", "0", "1"], fine: [90, 12], rough: 0.18 }),
    part("tongue", "Tongue", 1, ball, "#a5403d", { ...head, move: "0,-.66,-.665", scale: ".16,.17,.045", stuff: "skin", rough: 0.25 }),
    part("lip", "Lower lip", 1, "(.245u, -.835 + .16u^2 - .032sqrt(max(0,1-u^2))cos(2pi v), -.635 - .066s + (.075 + .073s)u^2 + .030sqrt(max(0,1-u^2))sin(2pi v))", "#b0604f", { ...head, range: ["-1", "1", "0", "1"], fine: [60, 24], stuff: "skin", rough: 0.27 }),

    part("under", "Under the beard", 2, "(.90sin(u)sin(pi v)(1 + .05sin(9u + 5v)), -.40cos(u)sin(pi v)(1 + .05sin(11u + 8v)), -.72cos(pi v))", "#a8977c", { ...head, move: "0,-.36,-1.42", stuff: "hair", rough: 0.9 }),
    ...["", "2"].map((n, k) => part("beard" + n, k ? "Beard, lower layer" : "Beard", 2,
      (`(.86sin(P(i))cos(Q(i))(1 + 1.05v - .82v^2) + (.18(1-v^.7) + .05)(R(3.3i)-.5) + .095v cos(A(i,v)) + .14v max(0,R(11i)-.94)*14(R(6i)-.5) + .0068(1-v^4)cos(u), ` +
      `-.93cos(P(i))(.5 + .5cos(Q(i))) - cos(P(i))(${k ? ".10" : ".20"} + .32R(5.1K(i)))sin(1.75v) - .10 + .15(R(5.7i)-.5)(1-.7v) + .085v sin(A(i,v)) + .0068(1-v^4)sin(u), ` +
      `1.05sin(Q(i)) - V(i)(${k ? ".82" : ".98"} + .10R(7.7i))v^1.2 + .07(R(9.1i)-.5) + .03v sin(A(i,v)))`).replace(/([KPQAV])\(i/g, k ? "$1(i+12600" : "$1(i"),
      hairColour, { ...head, ...hair(12000, 26) })),
    part("moustache", "Moustache", 2,
      "(-.045 + .23R(1.9K(i)) + .05R(3.1i) + (.42 + .22R(K(i)+.5))v - .10v^5, " +
      "-1.13 + .20R(1.9K(i))^2 - .13R(5.3i)(1-.7v) - .07sin(pi v) + .36v^2 + .0068(1-v^4)cos(u), " +
      "-.325 - .05R(2.7K(i)) + (R(4.7i)-.5)(.04 + .12sin(pi v^.6)) + .04sin(pi v) - .30v^1.4 + .50v^3.8 + .010sin(8v+6R(K(i))) + .0068(1-v^4)sin(u))",
      hairColour, { ...sides, ...hair(6000, 18) }),
    part("brow", "Eyebrow", 2,
      "(.10 + .42R(i) + .13v, -.955 + .46R(i)^2 - .03sin(pi v) - .05R(3i) + .10v^2 + .0060(1-v^3)cos(u), .29 + .02s + .06sin(2.7R(i)) - .10R(i)^2 + .075(R(5i)-.5) + .07v - .13v^2 (.4+R(i)) + .0060(1-v^3)sin(u))",
      hairColour, { ...sides, ...hair(700, 10) }),
    part("locks", "Hair at the sides", 2,
      "((.80 + .10sin(2.4v) + .07R(5i))sin(1.42 + 1.7R(1.3K(i))) + .13(R(3.1i)-.5)(1-.6v) + .06v cos(A(i,v)) + .0068(1-v^4)cos(u), " +
      "-(.88 + .10sin(2.2v) + .07R(5i))cos(1.42 + 1.7R(1.3K(i))) + .13(R(7.3i)-.5)(1-.6v) + .06v sin(A(i,v)) + .0068(1-v^4)sin(u), " +
      ".55 + .40max(0,-cos(1.42 + 1.7R(1.3K(i)))) - .60R(2.9K(i)) - .10R(8.1i) - (.45 + .45R(4.3K(i)) + .1R(6.7i) + .85max(0,-cos(1.42 + 1.7R(1.3K(i)))))v)",
      hairColour, { ...sides, ...hair(6500, 18) }),

    part("hat", "Hat", 3,
      `(-1.0v(1-v) - 1.50v^2 - (.90(1-v)^.8 + .06)Y(u,v)cos(u)H(1.55(1-v) - 2.30v, -.5(1-v) - 1.0v), ` +
      ".04 + (1.02(1-v)^.8 + .06)Y(u,v)sin(u), " +
      "3.1v(1-v) - .75v^2 + (.90(1-v)^.8 + .06)Y(u,v)cos(u)H(-.5(1-v) - 1.0v, 1.55(1-v) - 2.30v))",
      velvet, { ...head, move: "0,.10,.94", turn: "9,0,0", range: ["-pi", "pi", "0", ".985"], fine: [140, 130], ...cloth }),
    part("brim", "Brim", 3, ring(".84", "1.0", ".25", ".35"), cream, { ...head, move: "0,.10,1.02", turn: "14,-3,0", fine: [160, 40], ...fleece }),
    part("brimfur", "Brim wool", 3, woolRing(".84", "1.0", ".22", ".33", ".13"), wool, { ...head, move: "0,.10,1.02", turn: "14,-3,0", ...fur(12000) }),
    part("pom", "Pom-pom", 3, ball, cream, { ...head, move: "-1.55,-.02,-.12", scale: ".25,.25,.25", ...fleece }),
    part("pomfur", "Pom-pom wool", 3,
      "((.24+.17v)sin(6.28R(i))sqrt(1-(2R(1.7i+.4)-1)^2) + .012v sin(9v+40R(5i)) + .008(1-v^3)cos(u), (.24+.17v)cos(6.28R(i))sqrt(1-(2R(1.7i+.4)-1)^2) + .008(1-v^3)sin(u), (.24+.17v)(2R(1.7i+.4)-1) - .03v^2 + .012v cos(9v+40R(5i)))",
      wool, { ...head, move: "-1.55,-.02,-.12", ...fur(5000) }),

    group("body", "Body", 4, {}),
    part("coat", "Coat", 4, "(W(v)D(u,v)sin(u), -(.8W(v) + (T(v)-.8W(v))(.5+.5cos(u))^2)D(u,v)cos(u), 3.4 + 4.95v)", velvet, { ...body, range: ["-pi", "pi", "0", ".997"], fine: [420, 220], ...cloth }),
    part("strip", "Front trim", 4, "(.31sin(u), -T(v) - .10 - .13cos(u), 3.25 + 5v)", cream, { ...body, range: ["-pi", "pi", "0", ".95"], fine: [24, 160], ...fleece }),
    part("placket", "Front fur", 4, "(.62(R(i)-.5) + .06v^2 (R(.31floor(60R(1.7i+.4))+floor(6R(i)))-.5) + .16v(R(i)-.5) + .0075(1-v^3)cos(u), -T(R(1.7i+.4)*.95) - .21 + .9(R(i)-.5)^2 - .10v(.6+.5R(3i)) + .0075(1-v^3)sin(u), 3.25 + 4.75R(1.7i+.4) - .11v^2)", wool, { ...body, ...fur(12000) }),
    part("hem", "Hem", 4, ring("1.78", "1.58", ".21", ".33"), cream, { ...body, move: "0,-.05,3.50", fine: [200, 40], ...fleece }),
    ...["", "2"].map((n, k) => part("hemfur" + n, "Hem wool", 4, woolRing("1.78", "1.58", ".19", ".31", ".12", k), wool, { ...body, move: "0,-.05,3.50", ...fur(12000) })),
    part("collar", "Collar", 4, ring(".78", ".72", ".22", ".26"), cream, { ...body, move: "0,0,8.18", turn: "8,0,0", ...fleece }),
    part("collarfur", "Collar wool", 4, woolRing(".78", ".72", ".20", ".24", ".12"), wool, { ...body, move: "0,0,8.18", turn: "8,0,0", ...fur(7000) }),
    part("belt", "Belt", 4, "((W(.42) + .035 + .055B(cos(2pi v)))sin(u), -(.8W(.42) + .035 + .42(.5+.5cos(u))^2 + .055B(cos(2pi v)) + .30exp(-(u/.33)^4))cos(u), 5.48 + .25B(sin(2pi v)) + .012sin(5u))", leatherBrown, { ...body, fine: [200, 48], ...leather }),
    part("buckle", "Buckle", 4, "((.40 + .070cos(2pi v) + .006sin(40u))B(sin(u)), .060sin(2pi v), (.33 + .070cos(2pi v) + .006sin(40u))B(cos(u)))", brass, { ...body, move: "0,-2.17,5.48", scale: "1,1,1.08", fine: [240, 32], ...metal }),
    part("prong", "Prong", 4, "(-.36 + .74v, .036sin(u), .036cos(u))", brass, { ...body, move: "0,-2.23,5.48", ...metal }),
    group("trim", "Both sides of the coat", 4, { ...body, repeat: 2, scale: "1-2i,1,1" }),
    part("loop", "Belt loop", 4, block, red, { parent: "trim", move: "1.0,-1.43,5.48", scale: ".085,.07,.32", turn: "0,0,36", ...cloth }),
    part("scroll", "Gold vine", 4, "(O(.30 + .034sin(62v), .11 + .80v) + .012cos(u), I(.30 + .034sin(62v), .11 + .80v) + .004 - .016sin(u), 3.4 + 4.95(.11 + .80v))", gold, { parent: "trim", fine: [6, 420], ...metal, rough: 0.42 }),
    part("curls", "Gold spirals", 4, "(O(.30 + (.045-.036v)cos(9v + pi i),.13 + .0405i) + .010cos(u), I(.30,.13 + .0405i) + .02(1-v) - .018sin(u), 4.0435 + .2005i + (.067-.054v)sin(9v) + .010sin(u))", gold, { parent: "trim", strands: 19, fine: [6, 60], ...metal, rough: 0.42 }),
    part("cord", "Gold cord", 4, "(O(.225,.11 + .8v) + .013cos(u), I(.225,.11 + .8v) - .016sin(u), 3.4 + 4.95(.11 + .8v))", gold, { parent: "trim", fine: [6, 200], ...metal, rough: 0.42 }),
    part("hemscroll", "Gold vine at the hem", 4, "(O(.33 + 2.2v, .165 + .008sin(62v)), I(.33 + 2.2v, .165 + .008sin(62v)) - .016sin(u), 3.4 + 4.95(.165 + .008sin(62v)) + .012cos(u))", gold, { parent: "trim", fine: [6, 420], ...metal, rough: 0.42 }),
    part("hemcurls", "Gold spirals at the hem", 4, "(O(.386 + .1115i + (.040-.032v)cos(9v),.165), I(.386 + .1115i + (.040-.032v)cos(9v),.165) - .016sin(u), 4.217 + (.060-.048v)sin(9v + pi i) + .010cos(u))", gold, { parent: "trim", strands: 19, fine: [6, 60], ...metal, rough: 0.42 }),
    part("hemcord", "Gold cord at the hem", 4, "(O(.225 + 2.3v,.135), I(.225 + 2.3v,.135) - .016sin(u), 4.068 + .013cos(u))", gold, { parent: "trim", fine: [6, 200], ...metal, rough: 0.42 }),

    group("right", "Raised arm", 5, { ...body, move: ".72,0,7.46" }),
    part("rsleeve", "Sleeve", 5, tube([0, 0], ["1.05", "-.25"], ["2.05 - .5sin(b*pi/180)", "-2.08 + .5cos(b*pi/180)"], end, "S(u,v)", " - .80v^3"), velvet, { parent: "right", fine: [110, 150], ...cloth }),
    group("rhand", "Hand", 5, { parent: "right", move: end[0] + ",-.80," + end[1], turn: "-10,-b-8,0" }),
    part("rband", "Cuff", 5, ring(".40", ".40", ".20", ".40"), cream, { parent: "rhand", ...fleece }),
    part("rcuff", "Cuff wool", 5, woolRing(".40", ".40", ".18", ".38", ".12"), wool, { parent: "rhand", ...fur(12000) }),
    part("rmitten", "Mitten", 5, "((.36 + .07sin(2.6v))(1 - .20v^2)sin(u)B(sin(pi v))(1 + .02Z(9v+sin(u))), -(.20 - .03v)cos(u)B(sin(pi v))(1 + .08Z(7v + 2sin(u))) - .06(1-v)^2, -.92 - .82cos(pi v))".replace("-.92 - .82cos", "-.86 - .74cos"), red, { parent: "rhand", fine: [90, 90], ...cloth }),
    part("rthumb", "Thumb", 5, "(.155sin(u)B(sin(pi v)), -.15cos(u)B(sin(pi v)), -.42cos(pi v))", red, { parent: "rhand", move: ".47,-.06,-.66", turn: "0,-32,0", ...cloth }),

    // shoulder, elbow and wrist lie in one plane, so the same curve does, turned to face across his chest
    group("left", "Arm with the rope", 5, { ...body, move: "-.72,0,7.46", scale: "-1,1,1" }),
    group("bend", "Plane of the elbow", 5, { parent: "left", turn: "45.9,6.0,-91.4" }),
    part("lsleeve", "Sleeve", 5, tube([0, 0], ["0", "-1.0"], ["-0.38", "-2.97"], ["1.60", "-0.68"], "S(u,v)"), velvet, { parent: "bend", fine: [110, 150], ...cloth }),
    group("lhand", "Hand", 5, { parent: "bend", move: "1.60,0,-0.68", turn: "0,-139.2,0" }),
    part("lband", "Cuff", 5, ring(".40", ".40", ".20", ".40"), cream, { parent: "lhand", ...fleece }),
    part("lcuff", "Cuff wool", 5, woolRing(".40", ".40", ".18", ".38", ".12"), wool, { parent: "lhand", ...fur(12000) }),
    part("lmitten", "Closed mitten", 5, "(.42sin(u)B(sin(pi v))(1 + .05Z(5v + sin(u))), -.36cos(u)B(sin(pi v))(1 + .10Z(6v + 1.4sin(u))), -.52 - .47cos(pi v))", red, { parent: "lhand", fine: [90, 70], ...cloth }),
    part("lthumb", "Thumb", 5, "(.14sin(u)B(sin(pi v)), -.14cos(u)B(sin(pi v)), -.36cos(pi v))", red, { parent: "lhand", move: "-.10,-.36,-.62", turn: "0,68,0", ...cloth }),

    group("legs", "Legs", 6, { repeat: 2, move: "1.76i-.88,.10-.22i,-.6", scale: "2i-1,1,1", turn: "0,0,(2i-1)*(12+6i)" }),
    part("trouser", "Trousers", 6, "((.50 + .27sin(pi v^.6)^.7 + .08Z(8v + .9sin(u) + 1.4)(1-.8v) + .08Z(2u + 3v)(.3+.7v))sin(u), -(.54 + .28sin(pi v^.6)^.7 + .08Z(8v + .9sin(u) + 1.4)(1-.8v) + .08Z(2u + 3v)(.3+.7v))cos(u), 2.12 + 2.5v)", velvet, { parent: "legs", range: ["-pi", "pi", "0", ".9"], fine: [160, 120], ...cloth }),
    part("shaft", "Boot leg", 6, "((.41 + .10v + .035Z(6v + .7sin(u))(1-v))sin(u), -(.47 + .08v + .05Z(6v + .8cos(u))(1-v))cos(u), .42 + 1.62v)", leatherBrown, { parent: "legs", fine: [140, 130], ...leather }),
    part("cuff", "Boot cuff", 6, "((.60 + .10v + .035sin(3u + 1) + .02sin(9v))sin(u), -(.64 + .09v + .03sin(4u))cos(u), 1.72 + .60v - .05B(2v-1)*0)".replace(" - .05B(2v-1)*0", ""), leatherBrown, { parent: "legs", fine: [110, 40], ...leather }),
    part("fold", "Folded edge", 6, "((.66 + .05cos(2pi v) + .035sin(3u + 1))sin(u), -(.69 + .05cos(2pi v) + .03sin(4u))cos(u), 2.33 + .05sin(2pi v))", leatherBrown, { parent: "legs", fine: [110, 16], ...leather }),
    part("foot", "Boot", 6, "(.47sin(u)B(sin(pi v))(1 + .12cos(u)), -.40 - 1.0cos(u)B(sin(pi v)), max(.13, .40 - .50cos(pi v)(1 - .36cos(u)) + .035Z(5cos(u)sin(pi v) + .6)max(0,-cos(pi v))))", leatherBrown, { parent: "legs", fine: [150, 110], ...leather }),
    part("sole", "Sole", 6, "(.52sin(u)B(sin(pi v))(1 + .10cos(u)), -.40 - 1.05cos(u)B(sin(pi v)), .075 - .075B(cos(pi v)))", "#1c130d", { parent: "legs", rough: 0.75 }),
    part("heel", "Heel", 6, block, "#1c130d", { parent: "legs", move: "0,.30,.02", scale: ".45,.34,.14", rough: 0.7 }),
    part("strap", "Strap", 6, "((.50 + .03cos(2pi v))sin(u), -.10 - (.60 + .03cos(2pi v))cos(u), .74 + .085B(sin(2pi v)) - .05cos(u))", "#2a1d16", { parent: "legs", fine: [90, 24], ...leather }),
    part("strapbuckle", "Strap buckle", 6, "(.035sin(2pi v), (.12 + .025cos(2pi v))B(sin(u)), (.13 + .025cos(2pi v))B(cos(u)))", brass, { parent: "legs", move: ".47,-.38,.72", turn: "0,0,-24", ...metal }),

    group("sack", "Sack", 7, { move: "-2.30,1.05,4.35", turn: "-4,-7,0", scale: ".90,.95,.87" }),
    part("bag", "Burlap", 7, "((1.40sin(pi v^.68)^.55 + .12 + .55v^6)(1 + .11Z(3.5u + 2v)v^.7 + .07Z(4.5v + 1.7sin(u)))sin(u), -(1.15sin(pi v^.68)^.55 + .12 + .5v^6)(1 + .11Z(3.5u + 2v)v^.7 + .07Z(4.5v + 1.7sin(u)))cos(u), 4.1v)", "#7a6345", { parent: "sack", range: ["-pi", "pi", "0", ".97"], fine: [180, 130], stuff: "burlap", rough: 1 }),
    part("mouth", "Rolled top", 7, "((.93 + .085cos(2pi v) + .035sin(9u))sin(u), -(.84 + .085cos(2pi v) + .035sin(9u))cos(u), 3.95 + .13sin(2pi v) + .05sin(4u + 1))", "#7a6345", { parent: "sack", fine: [140, 24], stuff: "burlap", rough: 1 }),
    part("tie", "Sack cord", 7, "((1.02 + .05cos(2pi v) + .012sin(60u + 2pi v))sin(u), -(.92 + .05cos(2pi v) + .012sin(60u + 2pi v))cos(u), 3.62 + .05sin(2pi v) + .04sin(2u))", rope, { parent: "sack", fine: [260, 14], stuff: "burlap", rough: 1 }),
    group("lead", "Rope", 7, { turn: "0,0,-90" }),
    ...[0, 1].map((k) => part("rope" + k, "Over the shoulder", 7, tube(["2.42", "6.75"], ["2.35", "7.9"], [".95", "8.95"], ["-1.1", "7.7"], twisted(".058", "90"), ` - ${k ? ".96" : "1.09"} - .85v + .35v(1-v)`), rope, { parent: "lead", fine: [14, 320], stuff: "burlap", rough: 1 })),
    part("bight", "Loop of rope", 7, tube(["-1.05", "6.8"], ["-1.30", "5.2"], ["-.52", "5.2"], ["-.80", "6.8"], twisted(".055", "60"), " - 2.40"), rope, { fine: [14, 200], stuff: "burlap", rough: 1 }),
    group("gift", "Gift", 7, { parent: "sack", move: ".10,.05,4.55", turn: "8,14,20" }),
    part("box", "Box", 7, block, "#c9a878", { parent: "gift", scale: ".48,.42,.42", rough: 0.6 }),
    part("band", "Ribbon", 7, block, red, { parent: "gift", scale: ".08,.43,.43", rough: 0.35 }),
    part("band2", "Cross ribbon", 7, block, red, { parent: "gift", scale: ".49,.08,.43", rough: 0.35 }),
    part("bow", "Bow", 7, "(.34abs(sin(u))^.7 sign(sin(u))(1 - .25cos(2u)), .13(2v-1), .17abs(sin(2u))^.8 + .02)", red, { parent: "gift", repeat: 2, move: "0,0,.40", turn: "0,0,90i+20", rough: 0.35, fine: [90, 8] }),
    group("teddy", "Teddy bear", 7, { parent: "sack", move: ".62,-.45,4.42", turn: "0,10,14" }),
    part("bear", "Head", 7, ball, "#8a5a30", { parent: "teddy", scale: ".36,.33,.34", ...fleece }),
    part("bearfur", "Fur", 7, "((.33+.05v)sin(6.28R(i))sqrt(1-(2R(1.7i+.4)-1)^2) + .012v sin(40R(5i)) + .007(1-v)cos(u), (.30+.05v)cos(6.28R(i))sqrt(1-(2R(1.7i+.4)-1)^2) + .007(1-v)sin(u), (.32+.05v)(2R(1.7i+.4)-1) - .02v^2)", "mix(#6d4322, #c08a50, R(3i))", { parent: "teddy", ...fur(5000) }),
    part("bearear", "Ears", 7, ball, "#8a5a30", { parent: "teddy", repeat: 2, move: ".54i-.27,0,.29", scale: ".13,.09,.13", ...fleece }),
    part("muzzle", "Muzzle", 7, ball, "#c79a63", { parent: "teddy", move: "0,-.31,-.08", scale: ".17,.12,.13", ...fleece }),
    part("bearnose", "Nose", 7, ball, "#1b100b", { parent: "teddy", move: "0,-.42,-.03", scale: ".055,.04,.04", rough: 0.25 }),
    part("beareye", "Eyes", 7, ball, "#0b0705", { parent: "teddy", repeat: 2, move: ".28i-.14,-.32,.07", scale: ".038,.03,.038", rough: 0.08 }),
    group("train", "Wooden train", 7, { parent: "sack", move: "-.72,-.50,4.38", turn: "6,8,10" }),
    part("boiler", "Boiler", 7, "(.44(2v-1), -.17cos(u)(1 + .06exp(-(16v-8)^2)), .17sin(u) + .10)", wood, { parent: "train", bump: 0.25, rough: 0.45 }),
    part("front", "Front", 7, ball, wood, { parent: "train", move: "-.44,0,.10", scale: ".05,.17,.17", bump: 0.25, rough: 0.4 }),
    part("cab", "Cab", 7, block, wood, { parent: "train", move: ".50,0,.22", scale: ".20,.22,.30", bump: 0.25, rough: 0.45 }),
    part("roof", "Roof", 7, block, "#7c2a1d", { parent: "train", move: ".50,0,.55", scale: ".27,.28,.045", bump: 0.25, rough: 0.4 }),
    part("chimney", "Chimney", 7, "((.055 + .05v^5 + .02exp(-(9v)^2))sin(u), -(.055 + .05v^5 + .02exp(-(9v)^2))cos(u), .25 + .34v)", wood, { parent: "train", move: "-.28,0,0", bump: 0.25, rough: 0.4 }),
    part("wheel", "Wheels", 7, "(.15sin(u)B(sin(pi v)), -.04cos(pi v), .15cos(u)B(sin(pi v)))", "#6b3d1f", { parent: "train", repeat: 3, move: "-.34+.34i,-.22,-.09", bump: 0.25, rough: 0.4 }),
    group("bell", "Bell", 7, { move: "-1.62,-1.12,4.92", turn: "10,-18,0", scale: "1.2,1.2,1.2" }),
    part("bellcup", "Brass bell", 7, "((.07 + .16min(1,2.6v)^.6 + .14v^5 + .012exp(-((v-.8)/.03)^2))sin(u), -(.07 + .16min(1,2.6v)^.6 + .14v^5 + .012exp(-((v-.8)/.03)^2))cos(u), -.52v)", brass, { parent: "bell", fine: [90, 70], ...metal, rough: 0.22 }),
    part("clapper", "Clapper", 7, ball, brass, { parent: "bell", move: "0,0,-.55", scale: ".08,.08,.08", ...metal }),
    part("belltop", "Ring", 7, ring(".07", ".07", ".022"), brass, { parent: "bell", move: "0,0,.05", turn: "90,0,0", ...metal }),
    part("bellcord", "Bell cord", 7, tube(["-1.62", "4.98"], ["-1.62", "5.2"], ["-1.45", "5.4"], ["-1.38", "5.62"], twisted(".035", "30"), " - 1.14"), rope, { fine: [12, 80], stuff: "burlap", rough: 1 }),

    part("plinth", "Base", 8, "((2.95 + .10B(cos(2pi v)) - .16floor(1.5 + .9sin(2pi v)))sin(u), -(2.95 + .10B(cos(2pi v)) - .16floor(1.5 + .9sin(2pi v)))cos(u), -.33 + .30B(sin(2pi v)))".replace(/ - \.16floor\(1\.5 \+ \.9sin\(2pi v\)\)/g, " - .20max(0,sin(2pi v))^.35"), "#2c211a", { move: "0,0,-.6", fine: [200, 60], ...leather, rough: 0.4 }),
    part("foot2", "Lower step", 8, "((3.10 + .08B(cos(2pi v)))sin(u), -(3.10 + .08B(cos(2pi v)))cos(u), -.51 + .11B(sin(2pi v)))", "#241a14", { move: "0,0,-.6", fine: [200, 40], ...leather, rough: 0.4 }),
    part("snow", "Snow", 8, "(2.80v(1 + .018sin(9u) + .012sin(23u + 1))sin(u), -2.80v(1 + .018sin(9u) + .012sin(23u + 1))cos(u), .07 - .17v^14 + .030sin(5v sin(u) + 2)sin(6v cos(u)) + .018sin(17v sin(u) + 1)sin(15v cos(u) + 4))", "#eef1f6", { move: "0,0,-.6", fine: [220, 160], bump: 0.5, rough: 0.8 }),
    part("flakes", "Falling snow", 8, "(13(R(i)-.5) + .022(.4+R(5i))sin(u)sin(pi v), 2.5 + 7R(1.7i+.4) + .022(.4+R(5i))cos(u)sin(pi v), 12.5R(2.9i+.7) - .4 + .022(.4+R(5i))cos(pi v))", "#fff8ea", { strands: 110, fine: [8, 6], range: turn, glow: 0.12, rough: 1 }),
  ];
  // everything stands on the ground: the base's underside is at z = 0
  const nodes = [group("santa", "Santa", 0, { move: "0,0,1.22" }), ...parts.map((n) => (n.parent ? n : { ...n, parent: "santa" }))];
  return {
    view: { size: 11.4, z: 6.07, yaw: 6, pitch: 4, zoom: 1, detail: "3" },
    // where to stand at each step: [size, height, yaw]
    views: [[2.6, 10.47, 16], [2.3, 10.42, 14], [2.9, 10.12, 14], [3.6, 10.62, 12], [7, 7.82, 16], [7.6, 8.42, 12], [8.8, 4.12, 16], [11.2, 7.12, 4], [11.4, 6.07, 6]],
    vars: { a: [10, -60, 60, 1], b: [172, 100, 185, 1], s: [1, 0, 1, 0.01] },
    functions: [...functions,
      "Y(p,v) = 1 + .13Z(8v + .8sin(p) + .5)min(1,4v) + .06Z(3p + 7v) + .05Z(15v - 1.2sin(p))",
      // how thick a sleeve is, with its creases gathered at the elbow
      "S(p,v) = (.62 - .19v)(1 + .11Z(8v + .8sin(p) + 1)min(1,3v) + .17Z(13v + 1.2sin(p+.5))exp(-((v-.55)/.15)^2)(.5+.5cos(p-.6)) + .05Z(17v - 1.7sin(p)))",
      "O(p,v) = 1.008W(v)D(p,v)sin(p)",
      "I(p,v) = -1.008(.8W(v) + (T(v)-.8W(v))(.5+.5cos(p))^2)D(p,v)cos(p)",
      "J(p,v) = (.34 - .05s)max(0,1-(p/1.1)^2) + v(1.5 - (.34 - .05s)max(0,1-(p/1.1)^2))",
      "X(p,v) = (.07s - .30)max(0,1-(p/1.1)^2) - v(1.5 + (.07s - .30)max(0,1-(p/1.1)^2))"].join("\n"),
    steps: [
      ["An egg", "A sphere, narrower at the sides. The line $u = 0$ runs down the front."],
      ["Make him laugh", "$N$, $C$ and $L$ add smooth hills and hollows to the egg: nose, cheeks, lines. Slide $s$ to raise the smile."],
      ["Curl the beard", "One line draws every hair. $i$ is the number of the hair, $R(q)$ scatters it, and $A$ winds each lock into a curl."],
      ["Fold the hat", "Its middle line goes up and falls over. $Z(q)$ makes the folds: a narrow ridge, then a wide valley."],
      ["Cut the coat", "$W(v)$ is how wide he is at each height. The gold scroll is a circle riding on a wave."],
      ["Raise a hand", "Move $b$ to bend the elbow. The cuff and mitten go with it."],
      ["Pull on the boots", "The creases near the ankle fade as $v$ grows."],
      ["Fill the sack", "A gift, a bear and a train, all from balls, blocks and tubes. The rope is a tube with a twist."],
      ["Santa", "Let go and wait a moment: the light settles. Turn his head with $a$."],
    ],
    nodes,
  };
}
