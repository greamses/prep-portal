/* A mother and her sleeping child, as a small painted statue. Same rules as every other lesson: each
   part is a surface traced by u and v (hair is many strands, told apart by i) and any line can be
   edited. u = 0 faces the front (-y). The widths of the cloth were measured height by height. */
const all = ["-pi", "pi", "0", "1"], turn = ["0", "2pi", "0", "1"];
const blue = "#233f5c", red = "#6c3432", linen = "#b89f86", skin = "#cd9173", babySkin = "#dba184", gold = "#ae8850", hairDark = "#2a1b14";
const ball = "(sin(u) sin(pi v), -cos(u) sin(pi v), -cos(pi v))";
const group = (id, name, stage, more) => ({ id, name, stage, ...more });
const part = (id, name, stage, eq, color, more) => ({ id, name, stage, eq, color, range: all, ...more });
const cloth = { stuff: "cloth", rough: 0.95, bump: 0.45 }, weave = { stuff: "cloth", rough: 1, bump: 0.6 }, flesh = { stuff: "skin", rough: 0.55 };
const hair = (strands, segments = 14) => ({ stuff: "hair", strands, fine: [3, segments], range: turn, rough: 1 });

const r3 = (x) => String(+x.toFixed(3));
const dot = (a, b) => a.reduce((s, x, k) => s + x * b[k], 0), unit = (a) => a.map((x) => x / Math.hypot(...a));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const square = (a, t) => unit(a.map((x, k) => x - dot(a, t) * t[k]));
/** The three turns that point a part's front along one direction, with its top towards another. */
const aim = (front, up) => {
  const f = unit(front), z = square(up, f), y = f.map((x) => -x), x = cross(y, z), d = 180 / Math.PI;
  return [Math.atan2(y[2], z[2]) * d, Math.asin(-x[2]) * d, Math.atan2(x[1], x[0]) * d].map((q) => q.toFixed(1)).join(",");
};
const line = (a, b) => (Math.abs(a - b) < 0.004 ? r3(a) : `(${r3(a)}+${r3(b - a)}v)`);
/** A tube along a curve with two handles. Its ring is squared to the curve at both ends and blended between.
    r is the radius, and drop is how far the cloth hangs below it. */
const tube = (a, b, c, d, r, ref = [0, 0, 1], drop = "") => {
  const ends = [[a, b], [c, d]].map(([p, q]) => { const t = unit(q.map((x, k) => x - p[k])), n = square(ref, t); return [n, cross(t, n)]; });
  return "(" + [0, 1, 2].map((k) => {
    const mid = `${r3(a[k])}(1-v)^3+${r3(3 * b[k])}v(1-v)^2+${r3(3 * c[k])}v^2*(1-v)+${r3(d[k])}v^3`;
    return `${mid}+${r}(${line(ends[0][0][k], ends[1][0][k])}cos(u)+${line(ends[0][1][k], ends[1][1][k])}sin(u))${k === 2 ? drop : ""}`;
  }).join(", ").replaceAll("+-", "-") + ")";
};
/** Gold thread painted along an edge: two cords and a vine between them. d is the distance from the edge. */
const threads = (base, d, along, wide = .66) =>
  `mix(${base},${gold},.85max(exp(-((${d}-${r3(.05 * wide)})/.009)^2),max(exp(-((${d}-${r3(.24 * wide)})/.007)^2),exp(-((${d}-${r3(.145 * wide)}-${r3(.05 * wide)}sin(${along}))/.010)^2)+exp(-((${d}-${r3(.145 * wide)}+${r3(.045 * wide)}sin(${along}))/.009)^2)*max(0,cos(2${along})))))`;

const functions = [
  "R(q) = sin(3.88322q + 1)*4375.8 - floor(sin(3.88322q + 1)*4375.8)",
  "G(p,q) = exp(-p^2 - q^2)",
  "Z(q) = exp(-3sin(q)^2)",
  "K(q) = floor(q/40)",
  // a soft step from 0 to 1
  "U(q) = 1/(1 + exp(-max(-60,min(60,q))))",
  // how wide the tunic is at each height
  "T(z) = (1.02 + .17exp(-((z-7.0)/.8)^2) + .42(max(0,5.6-z)/4.6)^.8)*sqrt(max(0,1 - (max(0,z-6.8)/1.50)^4))",
  // the veil: its width, its middle, and the angles of its two edges at each height
  "V(z) = .74sqrt(max(0,1 - (max(0,z-9)/.94)^2.6)) + 1.30(1 - exp(-(max(0,8.95-z)/1.22)^2)) - .16U(4(6.4-z)) - .30U(3(2.7-z))",
  "C(z) = .09 + .03U(6(z-8.8)) - .33exp(-((z-8.42)/.50)^2)",
  "A(z) = max(0,min(1,(9.70-z)/.55))^.42",
  "L(z) = .5 - .85A(z) - 1.15U(5(8.05-z))",
  "Q(z) = .5 + .80A(z) - .72exp(-((z-7.75)/.5)^2)",
  "O(z,v) = Q(z) + v(6.283 + L(z) - Q(z))",
  "F(p,z) = 1 + (.05Z(4p + .35z) + .035Z(6.5p - .5z + 1))U(2.5(8.3-z)) + .05Z(6p + 1.2z)U(5(z-8.4))U(14(9.12-z))",
  "Y(v) = 1.4 + 3.95U(18(v-.74)) + 1.9U(20(.22-v))",
  // her face, as heights added to an egg: nose and brow, then mouth and chin
  "N(p,q) = .085G(p/(.085-.05q),(q+.15)/.23) + .115exp(-((p/.095)^2 + ((q+.315)/.080)^2)) + .050G((abs(p)-.115)/.042,(q+.355)/.042) + .036G((abs(p)-.43)/.14,(q-.10)/.10) - .011G((abs(p)-.44)/.13,(q-.185+.8(abs(p)-.42)^2)/.016) - .030G((abs(p)-.20)/.10,(q-.12)/.15) + .028G((abs(p)-.42)/.28,(q-.31)/.09) + .055G((abs(p)-.72)/.28,(q+.30)/.22)",
  "M(p,q) = .035G(p/.36,(q+.60)/.17) + .045G(p/.23,(q+.55)/.036) + .042G(p/.19,(q+.655)/.042) - .050G(p/.26,(q+.600-.22p^2)/.014) - .03G(p/.20,(q+.77)/.05) - .02G((abs(p)-.31)/.05,(q+.555)/.05) + .12G(p/.38,(q+.95)/.20)",
  // the child: round cheeks, a button nose and closed eyes
  // her lowered eyes: the slit below the lid, and the dark edge of the lid
  "B(q) = U(7(-.72-q))",
  "J(p,q) = U(60(.17-abs(p)))*U(150(.084-.9p^2-q))*U(150(q-.000-1.8p^2))",
  "W(p,q) = U(70(.19-abs(p)))*exp(-((q-.090+.9p^2)/.014)^2)",
  "D(p,q) = .10G(p/.12,(q+.27)/.09) + .05G(p/.10,(q+.12)/.14) + .03G((abs(p)-.12)/.05,(q+.30)/.04) + .13G((abs(p)-.58)/.34,(q+.42)/.26) - .045G((abs(p)-.38)/.22,(q+.10)/.09) + .045G((abs(p)-.42)/.15,(q+.14)/.07)",
  "E(p,q) = .05G(p/.28,(q+.55)/.14) + .035G(p/.15,(q+.50)/.035) + .04G(p/.13,(q+.60)/.04) - .045G(p/.24,(q+.55-.5p^2)/.014) - .03G((abs(p)-.27)/.05,(q+.50)/.05) + .06G(p/.22,(q+.86)/.13)",
  // where a closed eye's lashes lie
  "X(p,q) = exp(-((q+.185-1.6(abs(p)-.42)^2)/.018)^2)*U(40(.19-abs(abs(p)-.42)))",
];

export function mother() {
  const head = { parent: "head" }, sides = { parent: "sides" }, baby = { parent: "baby" }, pair = { parent: "pair" };
  const swagEdge = "(2.55 + 1.9U(4(u+.35)))", hem = "(.60 + 2.45U(4(u+.06)))", panelEdge = "(3.20 - .62u - (.55+.40(u-.9))U(12(u-.92)) + .05sin(9u))";
  const tz = `(${hem} + (8.15 - .30max(0,cos(u)) - ${hem})v)`, sz = `(${swagEdge} + (5.75 - ${swagEdge})v)`, pz = `(${panelEdge} + (6.3 - ${panelEdge})v)`;
  const tw = `(T(${tz}) + .08U(3(4.6-${tz})))(1 + .12Z(5u + 2.2v)(1-v)^.6 + .03Z(8.5u + 2)(1-v) + .022Z(6u)exp(-((v-.86)/.13)^2))`;
  const nz = "(8.15 - .30max(0,cos(u)) - .11v)";
  const swag = `(T(${sz}) + .17 + .27v - .45v^14 + .13Z(8.5v + .9sin(1.5u) + .4)*sin(pi v)^.4 + .07Z(14v - 1.6u) + .03exp(-(v/.10)^2))`;
  const panel = `(T(${pz}) - .14U(3(3-${pz})) + .22 + .13Z(4.6u + .25v)(1-.5v) + .08Z(9u - v + 1)(1-.6v) + .03Z(17u + 1.5v))`;
  const veilR = "V(max(u,Y(v)))F(6.2832v,u)";
  const parts = [
    group("head", "Head", 0, { move: ".10,-.24,9.07", turn: aim([.60, -.76, -.24], [.36, 0, 1]), scale: ".75,.75,.75" }),
    part("egg", "Plain head", 0, "(.68sin(u)sin(pi v), -.80cos(u)sin(pi v), -cos(pi v))", skin, { ...head, until: 0, ...flesh }),
    part("face", "Face", 1, "(.67sin(u)sin(pi v)(1 + .05exp(-((v-.36)/.12)^2) + .30B(pi(v-.5))), -.80cos(u)sin(pi v) - N(u,pi(v-.5)) - M(u,pi(v-.5)), -cos(pi v) - .07exp(-(v/.22)^2) + .34(1-cos(u))^1.4*B(pi(v-.5)))",
      `mix(mix(mix(mix(mix(${skin},#c9705c,.42G((abs(u)-.72)/.30,(v-.41)/.075)+.25G(u/.16,(v-.395)/.035)),#a05048,.85U(9(1-(u/.285)^2-((pi(v-.5)+.600-.16u^2)/.093)^2))),#6b2420,.8G(u/.27,(pi(v-.5)+.600-.22u^2)/.014)),mix(#d9c4b6,#22130d,U(45(.095-abs(abs(u)-.42)))),J(abs(u)-.42,pi(v-.5))),#1d100b,max(.92W(abs(u)-.42,pi(v-.5)),.6G((abs(u)-.075)/.035,(pi(v-.5)+.405)/.020)))`,
      { ...head, fine: [320, 420], ...flesh }),
    group("sides", "Mirror left and right", 1, { ...head, repeat: 2, scale: "1-2i,1,1" }),
    part("lashes", "Lashes", 1, "(.67sin(.31+.27R(i))*(1+.05v) + .0022(1-v)cos(u), -.80cos(.31+.27R(i)) - .035 - .045v, .080 - .9(.27R(i)-.11)^2 - .035v + .035v^2 + .0022(1-v)sin(u))", "#1b0f0b", { ...sides, ...hair(110, 6) }),
    part("brow", "Eyebrow", 1, "(.66sin(.18+.62R(i)+.05v) + .0018cos(u), -.80cos(.18+.62R(i)+.05v)*.975 - .045 + .0018sin(u), .268 + .07sin(2.4R(i)+.35) - .06R(i) + (R(3.1i)-.5)(.048-.038R(i)) + .012v)", "#4a3224", { ...sides, ...hair(1300, 6) }),
    part("neck", "Neck", 1, tube([.02, .10, 7.72], [-.02, .06, 8.1], [-.04, -.05, 8.45], [.05, -.17, 9.0], "(.32 - .03sin(pi v) + .26(1-v)^4)"), `mix(${skin},#8f5a42,.6U(12(v-.52)))`, { ...flesh, fine: [60, 40] }),

    part("cap", "Hair, under", 2, "(.69sin(u)sin(pi v), -.80cos(u)sin(pi v), -.97cos(pi v))", hairDark, { ...head, range: ["1.36", "4.92", ".04", "1"], stuff: "hair", rough: 1 }),
    part("hair", "Hair", 2,
      "(.71sin(1.8v)*sqrt(1-min(.93,((-.55+.93R(K(i))-.16sin(2.6v)+.38v^2)/.86)^2)) + .035(R(5i)-.5) + .012sin(9v+6R(K(i))) + .005(1-v^4)cos(u), -.55 + .93R(K(i)) - .16sin(2.6v) + .38v^2 + .07(R(3.3i)-.5) + .02sin(7v+5R(1.7K(i))), .985cos(1.8v)*sqrt(1-min(.93,((-.55+.93R(K(i))-.16sin(2.6v)+.38v^2)/.86)^2)) + .03(R(7i)-.5) + .005(1-v^4)sin(u))",
      "mix(#1c120d,#5e4430,.25+.35R(K(i))+.4R(3.7i)*.6)", { ...sides, ...hair(7000, 20) }),
    ...[["l", -.30, 9.0, -.52, 1.2, -.16], ["r", .46, 8.62, .46, .50, -.02]].map(([k, x, z, x2, long, y]) => part("lock" + k, "Loose locks", 2,
      `(${x} + ${r3(x2 - x)}v + ${k === "r" ? ".12" : ".26"}(R(1.3K(i))-.5)(1-.3v) + .06(R(3i)-.5)(1-.8v) + .05v*sin(8v+6R(K(i))) + .0045(1-v^4)cos(u), ${y} - ${k === "r" ? ".12" : ".50"}v + .25(R(2.1K(i))-.5) + .06(R(5i)-.5) + .05v*cos(8v+6R(K(i))), ${z} - ${long}(.75+.4R(4.1K(i)))v + .05(R(7i)-.5) + .0045(1-v^4)sin(u))`.replaceAll("+ -", "- "),
      "mix(#1c120d,#5e4430,.25+.35R(K(i))+.4R(3.7i)*.6)", hair(3600, 22))),

    part("nape", "Hair at the neck", 2, ball, hairDark, { move: ".10,.16,8.42", scale: ".46,.24,.66", stuff: "hair", rough: 1 }),
    part("veil", "Veil and mantle", 3, `(C(u) + ${veilR}sin(O(u,v)), .02 - .36U(5(u-8.6)) - .88${veilR}cos(O(u,v)), max(u,Y(v)))`,
      threads(blue, "((.8+1.25U(3(7.8-u)))min(v,1-v)*(6.283+L(u)-Q(u))+4max(0,u-9.66))", "(27u)"), { range: ["1.4", "9.94", "0", "1"], fine: [560, 260], ...cloth }),

    part("skirt", "Linen dress", 4, "((.90 + .45(1-v)^1.2)(1 + .06Z(6u + .6v) + .085Z(9.5u - v + 1)(1-v)^.4 + .03Z(17u + v)(1-v))sin(u) - .10, -.80(.90 + .45(1-v)^1.2)(1 + .06Z(6u + .6v) + .085Z(9.5u - v + 1)(1-v)^.4 + .03Z(17u + v)(1-v))cos(u), .03 + 4v)", linen, { fine: [420, 80], ...weave }),
    part("tunic", "Tunic", 4, `(${tw}sin(u), -.74${tw}cos(u) - .16exp(-((${tz}-7.0)/.55)^2)max(0,cos(u))^2, ${tz})`,
      threads(red, `(z-${hem})`, "(26u)", .8), { fine: [420, 240], ...cloth }),
    part("collar", "Linen collar", 4, "((.42 + .24v)sin(u), .02 - (.40 + .30v)cos(u), 8.17 - .10v - .27max(0,cos(u)) + .04sin(pi v))", linen, { fine: [90, 16], ...weave }),
    part("neckband", "Neckline", 4, `((T(${nz}) + .022)sin(u), -(.74T(${nz}) + .16exp(-((${nz}-7)/.55)^2)max(0,cos(u))^2 + .022)cos(u), ${nz} + .015)`, `mix(#74302f,${gold},.6max(exp(-((v-.10)/.06)^2),max(exp(-((v-.90)/.06)^2),exp(-((v-.5-.24sin(42u))/.09)^2))))`, { fine: [200, 14], ...cloth }),
    part("placket", "Opening of the neckline", 4, `(.085(2v-1), -.74T(7.78-.55u) - .16exp(-((.78-.55u)/.55)^2) - .03, 7.78 - .55u)`, `mix(#74302f,${gold},.6max(exp(-((v-.10)/.06)^2),max(exp(-((v-.90)/.06)^2),exp(-((v-.5-.24sin(42u))/.09)^2))))`, { range: ["0", "1", "0", "1"], fine: [60, 12], ...cloth }),
    part("swag", "Mantle across the hips", 5, `(${swag}sin(u), -.78${swag}cos(u), ${sz})`, blue, { range: ["-2.6", ".10", "0", "1"], fine: [220, 200], ...cloth }),
    part("panel", "Mantle, front fall", 5, `(${panel}sin(u+.13sin(11u)(1-v)^2), -.78${panel}cos(u+.13sin(11u)(1-v)^2) - .06, ${pz})`,
      threads(blue, `min((z-${panelEdge})*.95,(u+.02)*2.3)`, "(24u+24z)"), { range: ["-.02", "2.7", "0", "1"], fine: [260, 160], ...cloth }),
    part("fall", "Mantle over the arm", 5, "(1.72 + .22(1-v)max(0,u) + .24sin(1.5u) + .05Z(6u) + .10(1-v)sin(5u+1), -.55 - .72cos(2.3u)(.6+.4v) - .10Z(7u + 1)(1-v), 7.12 - .22u^2 - (2.90 - .20abs(u) - .25sin(4u))(1-v))",
      threads(blue, "min((1-abs(u))*.7,3.1v)", "(24z+20u)"), { range: ["-1", "1", "0", "1"], fine: [150, 150], ...cloth }),

    part("rsleeve", "Sleeve", 6, tube([-.80, .02, 7.34], [-1.66, .05, 7.62], [-1.42, -.45, 5.35], [.10, -1.42, 5.90], "((.52 + .10sin(pi v) + .03v)(1 + min(1,1.6v)^2*(.08Z(7v + sin(u)) + .07Z(11v - 1.5cos(u) + 1))))", [0, 0, 1], "-.12v^4*(.5-.5cos(u))"),
      threads(red, "(1-v)*2.4", "(10u)", .85), { fine: [120, 160], ...cloth }),
    part("lsleeve", "Sleeve", 6, tube([.50, .02, 7.38], [1.60, .05, 7.80], [2.05, -.75, 6.60], [1.42, -1.52, 6.88], "((.42 - .12v)(1 + min(1,1.6v)^2*(.08Z(7v + sin(u)) + .06Z(11v - 1.5cos(u) + 1))))", [0, 0, 1], "-.80v^1.4*(.5-.5cos(u))"),
      threads(red, "(1-v)*2.4", "(10u)", .85), { fine: [120, 140], ...cloth }),
    part("rcuff", "Linen cuff", 6, tube([-.12, -1.52, 6.09], [-.07, -1.62, 6.10], [-.03, -1.72, 6.12], [.03, -1.75, 6.13], "((.215 + .018Z(11v+sin(u)))*(1-.12v))"), linen, { fine: [60, 60], ...weave }),
    part("lcuff", "Linen cuff", 6, tube([1.66, -1.38, 6.90], [1.60, -1.56, 6.90], [1.48, -1.78, 6.92], [1.20, -1.83, 6.92], "((.215 + .018Z(11v+sin(u)))*(1-.12v))"), linen, { fine: [60, 60], ...weave }),
    ...[["r", "0.06,-1.76,6.13", "0,-3,-6", ".96,.98,.95"], ["l", "1.12,-1.84,6.92", "0,5,8", "-.96,.98,.95"]].flatMap(([k, move, angles, scale]) => {
      const hand = { parent: k + "hand" };
      return [
        group(k + "hand", k === "r" ? "Lower hand" : "Upper hand", 6, { move, turn: angles, scale }),
        part(k + "palm", "Back of the hand", 6, "(-.30 + .80v, (.105 + .02sin(pi v))sqrt(max(0,1-v^12))cos(u)*(-1) + .10v^2 - .016Z(25(z*0+.5sin(u)*.30) + .4)v^4, (.125 + .115U(9(v-.45)))sqrt(max(0,1-v^10))sin(u) + .02v)".replace("25(z*0+.5sin(u)*.30)", "3.8sin(u)"), skin, { ...hand, fine: [70, 50], ...flesh }),
        part(k + "finger", "Fingers", 6, "(.50sin(1.1v)/1.1 - .060(1-.25v)(1+.07exp(-((v-.45)/.09)^2))sqrt(1-v^14)cos(u)sin(1.1v)*(-1), .50(1-cos(1.1v))/1.1 - .060(1-.25v)(1+.07exp(-((v-.45)/.09)^2))sqrt(1-v^14)cos(u)cos(1.1v), .061(1-.25v)sqrt(1-v^14)sin(u))".replace("cos(u)sin(1.1v)*(-1)", "cos(u)sin(1.1v)*(-1)"),
          `mix(${skin},#dda78f,U(30(1-((v-.90)/.085)^2-(u/.9)^2)))`, { ...hand, repeat: 4, move: ".42-.028(i-1.2)^2,.10,.185-.114i", turn: "0,1.5(i-1.5),4", scale: "1-.055(i-1.2)^2,1,1-.04i", fine: [28, 44], ...flesh }),
        part(k + "thumb", "Thumb", 6, tube([-.06, .02, .08], [.08, 0, .20], [.20, 0, .26], [.40, .08, .33], "(.078(1-.2v)sqrt(max(0,1-v^12)))"), `mix(${skin},#eec3b0,.0)`.replace(/mix\((#\w+),.*/, "$1"), { ...hand, fine: [28, 40], ...flesh }),
      ];
    }),

    part("bundle", "Swaddling cloth", 7, "(1.12sin(pi v)^.55*sin(u)*.52(.92 + .10Z(9v + 1.6u + .6sin(2u)) + .09Z(15v - 2.6u + 1) + .06Z(26v + 2u)), -.60sin(pi v)^.55*cos(u)(.92 + .10Z(9v + 1.6u + .6sin(2u)) + .09Z(15v - 2.6u + 1) + .06Z(26v + 2u)), -1.18cos(pi v))", linen, { move: ".52,-1.08,6.80", turn: "0,61,0", fine: [160, 200], ...weave }),
    part("wrap", "Fold round the shoulders", 7, "((.50 + .10cos(2pi v)(1+.15Z(3u)))sin(u), -(.52 + .10cos(2pi v)(1+.15Z(3u)))cos(u), .17sin(2pi v) + .06sin(2u) + .03sin(5u+6.283v))", linen, { move: "1.04,-1.20,7.10", turn: "0,48,0", fine: [130, 40], ...weave }),
    part("tail", "Loose end", 7, "(.43u(1-.12v) + .06 + .20v, -1.52 - .13sin(5u+1)(.3+.7v) - .07sin(11u+2v)v, 6.25 - (1.75 - .80abs(u-.15))v)", `mix(${linen},#7d6c4c,.7exp(-(((1-v)*(1.75-.80abs(u-.15))-.09)/.012)^2)U(8sin(70u)))`, { range: ["-1", "1", "0", "1"], fine: [120, 80], ...weave }),
    part("chest", "His shoulders", 7, ball, babySkin, { move: ".80,-1.35,7.36", scale: ".42,.34,.24", turn: "0,-20,0", ...flesh }),
    part("babyarm", "His arm", 7, tube([.72, -1.52, 7.28], [.52, -1.80, 7.24], [.36, -1.80, 7.30], [.20, -1.52, 7.60], "(.160 - .070v + .02sin(9v))"), babySkin, { fine: [40, 50], ...flesh }),
    group("tinyhand", "His hand", 7, { move: ".20,-1.51,7.60", turn: "0,-108,0", scale: ".40,.42,.44" }),
    part("tinypalm", "Back of his hand", 7, "(-.14 + .56v, -(.15 + .02sin(pi v))sqrt(max(0,1-v^10))cos(u), (.17 + .09v)sqrt(max(0,1-v^10))sin(u))", babySkin, { parent: "tinyhand", ...flesh }),
    part("tinyfinger", "His fingers", 7, "(.42v, .10v^2 - .075(1-.2v)sqrt(max(0,1-v^10))cos(u), .075(1-.2v)sqrt(max(0,1-v^10))sin(u))", babySkin, { parent: "tinyhand", repeat: 4, move: ".34,0,.20-.135i", turn: "0,9(i-1.5),0", scale: "1-.08(i-1.2)^2,1,1", fine: [24, 24], ...flesh }),
    part("tinythumb", "His thumb", 7, "(.36v, -.07(1-.2v)sqrt(max(0,1-v^10))cos(u), .07(1-.2v)sqrt(max(0,1-v^10))sin(u))", babySkin, { parent: "tinyhand", move: ".08,0,.14", turn: "0,-48,0", fine: [24, 24], ...flesh }),

    group("baby", "His head", 8, { move: "1.12,-1.34,7.83", turn: aim([-.40, -.86, .28], [.74, -.10, .66]), scale: ".47,.47,.49" }),
    part("babyface", "His face", 8, "(.80sin(u)sin(pi v)(1 + .10exp(-((v-.33)/.12)^2)), -.88cos(u)sin(pi v) - D(u,pi(v-.5)) - E(u,pi(v-.5)), -cos(pi v))",
      `mix(mix(mix(mix(${babySkin},#6f4a31,U(30(v-.80))),#cf6a58,.50G((abs(u)-.60)/.28,(v-.365)/.075)+.30G(u/.14,(v-.41)/.03)),#b8574e,.8U(9(1-(u/.25)^2-((pi(v-.5)+.555-.35u^2)/.085)^2))),#3c1c14,max(.85X(u,pi(v-.5)),.75G(u/.24,(pi(v-.5)+.55-.5u^2)/.013)))`,
      { ...baby, fine: [260, 340], ...flesh }),
    group("pair", "Mirror left and right", 8, { ...baby, repeat: 2, scale: "1-2i,1,1" }),
    part("babyear", "His ear", 8, "(.09sin(u)sin(pi v) + .04sin(pi v), -.17cos(u)sin(pi v), -.24cos(pi v) + .03cos(u))", "#d98a70", { ...pair, move: ".80,.12,-.16", turn: "0,8,-24", ...flesh }),
    part("babybrow", "His brows", 8, "(.80sin(.22+.5R(i)+.06v) + .003cos(u), -.88cos(.22+.5R(i)+.06v) - .012 + .003sin(u), .10 + .07sin(3R(i)) + .03(R(3i)-.5) + .01v)", "#b47c55", { ...pair, ...hair(160, 5) }),
    part("babycap", "His hair, under", 8, "(.815sin(u)sin(pi v), .03 - .89cos(u)sin(pi v), -1.015cos(pi v))", "#5a3c27", { ...baby, range: ["1.30", "4.98", ".36", "1"], stuff: "hair", rough: 1 }),
    part("babyhair", "His hair", 8,
      "((.83+.05sin(pi v))sin(6.283R(K(i))+.5v)*sin(.04+1.25R(1.7K(i))+.42v) + .06(R(3i)-.5) + .03v*sin(8v+6R(K(i))) + .008(1-v^4)cos(u), .06 - (.90+.05sin(pi v))cos(6.283R(K(i))+.5v)*sin((.04+1.25R(1.7K(i))+.42v)(1-.30max(0,cos(6.283R(K(i)))))) + .06(R(5i)-.5), 1.05cos((.04+1.25R(1.7K(i))+.42v)(1-.30max(0,cos(6.283R(K(i)))))) + .05(R(7i)-.5) + .03v*cos(8v+6R(K(i))) + .008(1-v^4)sin(u))",
      "mix(#4a3020,#a67d52,.10+.4R(K(i))+.4R(3.7i))", { ...baby, ...hair(9000, 14) }),

    group("feet", "Feet", 9, { repeat: 2, move: "1.90i-1.03,-1.18,0", turn: "0,0,-14+30i", scale: "1-2i,1,1" }),
    part("foot", "Foot", 9, "(.19sin(u)sin(pi v)^.7(1+.15cos(u)), -.42cos(u)sin(pi v)^.7, .17 - .14cos(pi v) + .10max(0,-cos(u))sin(pi v))", skin, { parent: "feet", ...flesh }),
    part("toe", "Toes", 9, ball, `mix(${skin},#dba58c,U(12(z-.3)))`, { parent: "feet", repeat: 5, move: "-.15+.072i,-.42+.022i*i-.05i,.12-.008i", scale: ".045-.004i+.014max(0,1-i),.095-.006i,.055-.004i", ...flesh }),
    part("sandal", "Sandal", 9, "((.24+.03cos(2pi v))sin(u)(1+.12cos(u)), -.03 - (.55+.03cos(2pi v))cos(u), .035+.035sin(2pi v))", "#5b3a26", { parent: "feet", stuff: "leather", rough: 0.6 }),
    part("sole", "Sole", 9, "(.25v sin(u)(1+.12cos(u)), -.03 - .56v cos(u), .055)", "#6e4a32", { parent: "feet", stuff: "leather", rough: 0.7 }),
    part("strap", "Strap", 9, "(.215cos(pi v), -.20 - .05cos(u) - .10sin(pi v), .06 + .25sin(pi v) + .018sin(u))", "#5b3a26", { parent: "feet", stuff: "leather", rough: 0.6 }),

    part("base", "Stone base", 9, "((2.48 + .06max(-1,min(1,1.6cos(2pi v))) + .012sin(9u+2)sin(5u))sin(u), -.45 - (2.48 + .06max(-1,min(1,1.6cos(2pi v))) + .012sin(9u+2)sin(5u))cos(u), -.17 + .17max(-1,min(1,1.6sin(2pi v))))", "mix(#6b5242,#87705f,.5+.5sin(5u)sin(9u+1))", { fine: [240, 40], stuff: "leather", rough: 0.95, bump: 0.6 }),
    part("step", "Lower step", 9, "((2.62 + .07max(-1,min(1,1.6cos(2pi v))))sin(u), -.45 - (2.62 + .07max(-1,min(1,1.6cos(2pi v))))cos(u), -.52 + .20max(-1,min(1,1.6sin(2pi v))))", "mix(#645044,#7f695a,.5+.5sin(4u+1)sin(7u))", { fine: [240, 40], stuff: "leather", rough: 0.95 }),
    part("top", "Worn stone", 9, "(2.50v sin(u), -.45 - 2.50v cos(u), .012sin(5v sin(u)+2)sin(6v cos(u)) - .015v^30)",
      "mix(mix(#9c7c62,#7f5f4b,.5+.5sin(3x+2sin(2y))sin(2.6y+1.5sin(3x))),#4d3527,.75max(exp(-((y+.9+.35sin(1.7x)+.05sin(9x))/.012)^2),exp(-((x-1.1-.3sin(2.1y)-.05sin(11y))/.012)^2)*U(-6(y+.6))))", { fine: [160, 90], stuff: "leather", rough: 1 }),
    part("leaf", "Olive leaves", 9, "(.50v, .036sin(pi v)^.8*u, .03+.07sin(pi v)-.02u^2)", "mix(#2f381b,#5c6638,.5+.5u)", { range: ["-1", "1", "0", "1"], repeat: 9, move: "1.72-3.45floor(i/5)+.10(i-5floor(i/5)), -1.25-.35floor(i/5)+.05(i-5floor(i/5)), .02", turn: "0,-8,72i+20", fine: [10, 20], rough: 0.7 }),
  ];
  const nodes = [group("statue", "Mother and child", 0, { move: "0,0,.81" }), ...parts.map((n) => (n.parent ? n : { ...n, parent: "statue" }))];
  return {
    view: { size: 7.4, z: 5.3, yaw: 0, pitch: 13, zoom: 1, detail: "3" },
    vars: {},
    functions: functions.join("\n"),
    steps: Array.from({ length: 10 }, (_, k) => ["Step " + (k + 1), "Working."]),
    nodes,
  };
}
