/* A lifelike Santa. Same rules as every other lesson: each part is a surface traced by u and v,
   and every line can be edited. Hair and fur are parts made of many strands, where i is the number
   of the strand and R(q) turns that number into a scatter that looks random but never changes.
   u = 0 faces the front (-y). Lengths: his head is about two units tall. */
const all = ["-pi", "pi", "0", "1"];
const white = "mix(#d8d0c4, #fffdf8, .15 + .85R(3.7i))";
const fleece = "mix(#d9d3ca, #ffffff, .3 + .7R(2.3i))";
const red = "#a30f1c", black = "#15110f", brass = "#d9a441", skin = "#e3a583";
const ball = "(sin(u) sin(pi v), -cos(u) sin(pi v), -cos(pi v))";
const group = (id, name, stage, more) => ({ id, name, stage, ...more });
const part = (id, name, stage, eq, color, more) => ({ id, name, stage, eq, color, range: all, ...more });
const cloth = { stuff: "cloth", rough: 0.92 }, leather = { stuff: "leather", rough: 0.36 }, metal = { stuff: "metal", metal: 1, rough: 0.2 };
const hair = (strands, segments = 14) => ({ stuff: "hair", strands, fine: [3, segments], range: ["0", "2pi", "0", "1"], rough: 0.5 });

/** Fur standing on a ring of radii a and b, whose tube is k thick. */
const furRing = (a, b, k, long) => {
  const A = "(2pi R(i))", B = "(2pi R(1.7i+.4))", out = `(${k} + ${long}v (.45+.8R(.9i)))`;
  const lean = "(v^2 (.9sin(9i)))";
  return `((${a} + ${out} cos${B})sin(${A} + .03sin(67${A} + 5${B})v) + .0085(1-v)cos(u), -(${b} + ${out} cos${B})cos(${A} + .03sin(67${A} + 5${B})v) + .0085(1-v)sin(u), ${out} sin(${B.slice(1, -1)} + .5${lean}) - .3*${long}v^2)`;
};
const ring = (a, b, k) => `((${a} + ${k}cos(2pi v))sin(u), -(${b} + ${k}cos(2pi v))cos(u), ${k}sin(2pi v))`;

/** A sleeve. Its middle line is a curve with four handles, starting deep inside the coat so the
    shoulder runs on into the arm; f brings the forearm forward. */
const sleeve = ([p, q], [m, n], [x, z], f) => {
  const tx = `((1-v)^2 (${p}) + 2v(1-v)(${m} - (${p})) + v^2 (${x} - (${m})))`, tz = `((1-v)^2 (${q}) + 2v(1-v)(${n} - (${q})) + v^2 (${z} - (${n})))`;
  const at = (a, c, e) => `3v(1-v)^2 (${a}) + 3v^2 (1-v)(${c}) + v^3 (${e})`;
  return `(${at(p, m, x)} - S(u,v)cos(u)H(${tz},${tx}), S(u,v)sin(u) - ${f}v^3, ${at(q, n, z)} + S(u,v)cos(u)H(${tx},${tz}))`;
};

const functions = [
  "R(q) = sin(43q + 1)*437.58 - floor(sin(43q + 1)*437.58)",
  "G(p,q) = exp(-p^2 - q^2)",
  "H(p,q) = p (p^2 + q^2)^(-.5)",
  "B(q) = sign(q) abs(q)^0.3",
  // the profile of the nose from the side, then everything that makes a sphere a face
  "N(q) = .27exp(-(7.6(q+.285) - 1.9abs(q+.285))^2) + .12exp(-((q+.03)/.17)^2)",
  "F(p,q) = N(q)exp(-(p/(.165 - .062tanh(6q+.9)))^2) + .10G((abs(p)-.175)/.075,(q+.33)/.075) - .115G((abs(p)-.40)/.20,(q-.055)/.13) + .055G((abs(p)-.34)/.27,(q-.27)/.10)",
  "C(p,q) = .15G((abs(p)-.54)/.24,(q+.25)/.17) + .06G((abs(p)-.9)/.4,(q+.62)/.3) - .016G((abs(p)-.42)/.20,(q+.115)/.022) - .012G((abs(p)-.36)/.17,(q+.175)/.03) - .010G((abs(p)-.74)/.08,(q-.02)/.13)(.5+.5sin(75q)) - .006G(p/.55,(q-.42)/.1)sin(70q + 2cos(5p)) - .028G((abs(p)-.33-.55(-.3-q))/.035,(q+.47)/.13)",
  "W(v) = .5 + (1.38 - .3v)sqrt(1 - v^8)",
  "T(v) = .8W(v) + .42exp(-((v-.42)/.24)^2)",
  "D(p,v) = 1 - .05exp(-((v-.42)/.03)^2) + .05max(0,1-2.5v)sin(13p + 2sin(3p)) + .026exp(-((v-.50)/.07)^2)sin(23p + 3sin(5p)) + .030sin(23v + 4sin(2p+.6) + 3p)max(0,1-v^4) + .024sin(9p + 17v + 2sin(4p)) + .020sin(31v - 7p + 3sin(3p))exp(-((v-.62)/.2)^2)*max(0,1-v^4)",
  // the top edge of the beard, climbing from the lip to the ears
  "E(p) = -.43 + .43(p/1.3)^2",
  "K(q) = floor(q/18)",
  "P(q) = 1.32(2R(1.31K(q) + .7) - 1)",
  "Q(q) = E(P(q)) - .58R(2.17K(q) + 3.1)",
].map((s) => s.replace(/tanh\(6q\+\.9\)/, "sin(max(-1.5,min(1.5,6q+.9)))"));

export function realistic() {
  const head = { parent: "head" }, sides = { parent: "sides" }, body = { parent: "body" };
  // Arms follow measured people: shoulder to elbow .186 of his height, elbow to wrist .146. The hands go
  // with his head, which is on the large side: held to the face, one reaches from the chin to the hairline
  // and a thick glove adds a little. The palm is just under half as wide as the hand is long.
  const end = ["2.02 + 1.56sin(b*pi/180)", "-1.44 - 1.56cos(b*pi/180)"];
  const wave = [["1.25", "-.40"], ["2.50 - .5sin(b*pi/180)", "-2.52 + .5cos(b*pi/180)"], end, 0.25], rest = [["1.10", "-.02"], ["1.95", "-1.75"], ["1.54", "-3.2"], 0.6];
  const glove = (id, wrist, parent = id + "glove") => [
    group(parent, "Glove", 5, { parent: wrist, scale: "1.34,1.4,1.32" }),
    part(id + "palm", "Palm", 5, "((1.06 - .24v)(.263sin(u)B(sin(pi v))), -.135cos(u)B(sin(pi v)) - .05G((v-.62)/.25,(u+.6)/.6), -.34cos(pi v))", black, { parent, move: "0,0,-.33", ...leather }),
    part(id + "fingers", "Fingers", 5, "((.066 + .006cos(4pi v))sin(u)B(sin(pi v)), -(.070 + .006cos(4pi v))cos(u)B(sin(pi v)) - .10(1-v)^2, -.50 + .56v)", black,
      { parent, repeat: 4, move: "-.189+.126i, .01, -.60 + .022(i-1.4)^2", turn: "0,(1.5-i)*4,0", scale: "1,1,1.02-.055(i-1.3)^2", ...leather }),
    part(id + "thumb", "Thumb", 5, "((.078 + .006cos(4pi v))sin(u)B(sin(pi v)), -.080cos(u)B(sin(pi v)), -.42 + .50v)", black, { parent, move: "-.17,-.05,-.27", turn: "0,36,0", ...leather }),
  ];
  const nodes = [
    group("head", "Head", 0, { move: "0,-.28,9.26", turn: "0,0,a", scale: ".75,.75,.75" }),
    part("egg", "Plain head", 0, "(.76sin(u)sin(pi v), -.90cos(u)sin(pi v), -1.05cos(pi v))", skin, { ...head, until: 0, stuff: "skin", rough: 0.5 }),
    part("face", "Face", 1, "(.76sin(u)sin(pi v)(1 + .10exp(-((v-.33)/.13)^2) + .3C(u,pi(v-.5))), -.90cos(u)sin(pi v) - F(u,pi(v-.5)) - C(u,pi(v-.5)), -1.05cos(pi v))",
      "mix(mix(#e6ab8a,#cf5a4a,.62G((abs(u)-.56)/.25,(v-.415)/.06) + .55G(u/.17,(v-.40)/.045) + .22G((abs(u)-.42)/.2,(v-.5)/.05)), #b98068, .5G((abs(u)-.40)/.17,(v-.545)/.02))",
      { ...head, fine: [280, 220], stuff: "skin", rough: 0.46 }),
    group("sides", "Mirror left and right", 1, { ...head, repeat: 2, scale: "1-2i,1,1" }),
    part("ear", "Ear", 1, "(.10sin(u)sin(pi v) + .04sin(pi v), -.17cos(u)sin(pi v), -.27cos(pi v) + .03cos(u))", "#d98d72", { ...sides, move: ".76,.05,-.06", turn: "0,8,-22", stuff: "skin", rough: 0.5 }),
    part("eye", "Eyeball", 1, ball,
      "mix(mix(mix(#050505,#7fb0d8,30(sqrt(x^2+z^2)-.19)), #1d3a5c, 9(sqrt(x^2+z^2)-.36) + .25sin(70x)sin(55z)), mix(#efe9e2,#d9a79a,3(abs(x)-.62)), max(20(sqrt(x^2+z^2)-.475),9y))",
      { ...sides, move: ".305,-.695,.045", scale: ".128,.128,.128", turn: "0,0,-2", stuff: "eye", rough: 0.06, fine: [96, 72] }),
    part("lid", "Upper eyelid", 1,
      "(U(v)sin(u)cos(J(u,v)), -U(v)cos(u)cos(J(u,v)), U(v)sin(J(u,v)))", "mix(#c07a66,#dc9d7f,5v)",
      { ...sides, range: ["-1.55", "1.55", "0", "1"], move: ".305,-.695,.045", turn: "0,4,0", stuff: "skin", rough: 0.42, fine: [48, 32] }),
    part("lower", "Lower eyelid", 1,
      "(U(v)sin(u)cos(M(u,v)), -U(v)cos(u)cos(M(u,v)), U(v)sin(M(u,v)))", "mix(#c9786a,#dc9d7f,5v)",
      { ...sides, range: ["-1.55", "1.55", "0", "1"], move: ".305,-.695,.045", stuff: "skin", rough: 0.42, fine: [48, 32] }),
    part("lip", "Lower lip", 1, "(.21sin(u)sin(pi v), -.10cos(u)sin(pi v), -.062cos(pi v) + .05sin(u)^2 sin(pi v)^2)", "#b9584f", { ...head, move: "0,-.83,-.50", stuff: "skin", rough: 0.34 }),
    part("mouth", "Mouth", 1, ball, "#5a211c", { ...head, move: "0,-.76,-.47", scale: ".17,.09,.03", rough: 0.6 }),

    part("under", "Under the beard", 2, "(.60sin(u)sin(pi v), -.40cos(u)sin(pi v), -.78cos(pi v))", "#cfc7bb", { ...head, move: "0,-.42,-1.16", stuff: "hair", rough: 0.8 }),
    part("beard", "Beard", 2,
      "(.80sin(P(i))cos(Q(i))(1 + .62v - .80v^2) + .24(R(3.3i)-.5)(1-.55v) + .085v sin(8v + 6R(K(i))) + .02v sin(15v + 6R(i)) + .0095(1-v^3)cos(u), " +
      "-.90cos(P(i))cos(Q(i)) - cos(P(i))(.20 + .46R(5.1K(i)))sin(1.7v) - .10(R(5.7i)-.5) - .05v cos(8v + 6R(K(i))) + .0095(1-v^3)sin(u), " +
      "1.05sin(Q(i)) + .02 - (.62 + .78cos(P(i))^2)(.72 + .42R(4.1K(i)) + .12R(7.7i))v^1.25 + .05(R(9.1i)-.5))",
      white, { ...head, ...hair(11000, 18) }),
    part("moustache", "Moustache", 2,
      "(-.05 + .30R(1.9K(i)) + .07R(3.1i) + (.40 + .18R(K(i)+.5))v + .02v sin(9v + 6R(K(i))), " +
      "-1.10 + .30R(1.9K(i))^2 - .06R(5.3i) - .09sin(pi v) + .36v^2 + .009(1-v^3)cos(u), " +
      "-.40 - .13(R(2.7K(i))-.2) + .09(R(4.7i)-.5)(1-.5v) + .06sin(pi v) - .38v^1.4 + .13v^4 + .009(1-v^3)sin(u))",
      white, { ...sides, ...hair(2000, 14) }),
    part("brow", "Eyebrow", 2,
      "(.11 + .40R(i) + .14v, -.985 + .50R(i)^2 - .05sin(pi v) - .05R(3i) + .10v^2 + .0065(1-v^3)cos(u), .285 + .09sin(2.6R(i)) - .13R(i)^2 + .085(R(5i)-.5) + .09v - .15v^2 (.4+R(i)) + .0065(1-v^3)sin(u))",
      white, { ...sides, ...hair(620, 9) }),
    part("locks", "Hair at the sides", 2,
      "((.73 + .13sin(2.4v) + .07R(5i))sin(1.28 + 1.85R(1.3K(i))) + .16(R(3.1i)-.5) + .06v sin(8v + 6R(K(i))) + .008(1-v^3)cos(u), " +
      "-(.84 + .10sin(2.2v) + .07R(5i))cos(1.28 + 1.85R(1.3K(i))) + .16(R(7.3i)-.5) + .05v cos(8v + 6R(K(i))) + .008(1-v^3)sin(u), " +
      ".52 - .75R(2.9K(i)) - .14R(8.1i) - (.55 + .55R(4.3K(i)) + .12R(6.7i))v)",
      white, { ...sides, ...hair(5600, 14) }),

    part("hat", "Hat", 3,
      "(1.475v^2 - (.88(1-v)^1.05 + .05)(1 + .075sin(25v + 3cos(u) + 1)exp(-((v-.5)/.2)^2) + .035sin(3u + 10v) + .02sin(5u + 8v))cos(u)H(1.80(1-v) - 1.55v,1.475v), " +
      ".04 + (1.02(1-v)^1.05 + .05)sin(u)(1 + .03sin(19v + 2sin(u))v), " +
      "3.6v(1-v) + .25v^2 + (.88(1-v)^1.05 + .05)(1 + .075sin(25v + 3cos(u) + 1)exp(-((v-.5)/.2)^2) + .035sin(3u + 10v))cos(u)H(1.475v,1.80(1-v) - 1.55v))",
      red, { ...head, move: "0,0,.56", turn: "4,0,0", range: ["-pi", "pi", "0", ".985"], fine: [120, 110], ...cloth }),
    part("brim", "Brim", 3, ring(".80", ".95", ".17"), "#d5cec4", { ...head, move: "0,.02,.60", turn: "5,0,0", rough: 1 }),
    part("brimfur", "Brim fur", 3, furRing(".80", ".95", ".14", ".085"), fleece, { ...head, move: "0,.02,.60", turn: "5,0,0", ...hair(8000, 5) }),
    part("pom", "Pom-pom", 3, ball, "#d5cec4", { ...head, move: "1.50,.04,.66", scale: ".2,.2,.2", rough: 1 }),
    part("pomfur", "Pom-pom fur", 3,
      "((.185+.11v)sin(6.28R(i))sqrt(1-(2R(1.7i+.4)-1)^2) + .03v sin(9i) + .0085(1-v)cos(u), (.185+.11v)cos(6.28R(i))sqrt(1-(2R(1.7i+.4)-1)^2) + .0085(1-v)sin(u), (.185+.11v)(2R(1.7i+.4)-1) - .04v^2)",
      fleece, { ...head, move: "1.50,.04,.66", ...hair(2600, 5) }),

    group("body", "Body", 4, {}),
    part("coat", "Coat", 4, "(W(v)D(u,v)sin(u), -(.8W(v) + (T(v)-.8W(v))(.5+.5cos(u))^2)D(u,v)cos(u), 3.4 + 4.95v)", red, { ...body, range: ["-pi", "pi", "0", ".997"], fine: [300, 160], ...cloth }),
    part("placket", "Front trim", 4, "(.38(R(i)-.5) + .10v(R(3i)-.5) + .0085(1-v)cos(u), -T(R(1.7i+.4)*.93) - .03 - .10v, 3.45 + 4.6R(1.7i+.4) - .07v^2 + .0085(1-v)sin(u))", fleece, { ...body, ...hair(7500, 5) }),
    part("strip", "Trim backing", 4, "(.2u, -T(v) - .02 - .045sqrt(max(0,1-u^2)), 3.4 + 4.95v)", "#d5cec4", { ...body, range: ["-1", "1", "0", ".93"], fine: [12, 90], rough: 1 }),
    part("hem", "Hem", 4, ring("1.90", "1.66", ".15"), "#d5cec4", { ...body, move: "0,-.05,3.42", rough: 1 }),
    part("hemfur", "Hem fur", 4, furRing("1.90", "1.66", ".14", ".09"), fleece, { ...body, move: "0,-.05,3.42", ...hair(9000, 5) }),
    part("collar", "Collar fur", 4, furRing(".66", ".62", ".16", ".10"), fleece, { ...body, move: "0,-.04,8.22", ...hair(3200, 5) }),
    part("belt", "Belt", 4, "((W(.42) + .035 + .055B(cos(2pi v)))sin(u), -(.8W(.42) + .035 + .42(.5+.5cos(u))^2 + .055B(cos(2pi v)) + .17exp(-(u/.35)^2))cos(u), 5.48 + .20B(sin(2pi v)) + .012sin(5u))", black, { ...body, fine: [160, 48], ...leather }),
    part("buckle", "Buckle", 4, "((.40 + .062cos(2pi v))B(sin(u)), .055sin(2pi v) + .10x(u), (.32 + .062cos(2pi v))B(cos(u)))".replace(" + .10x(u)", ""), brass, { ...body, move: "0,-2.13,5.48", fine: [160, 32], ...metal }),
    part("prong", "Prong", 4, "(-.36 + .74v, .034sin(u), .034cos(u))", brass, { ...body, move: "0,-2.18,5.48", ...metal }),

    group("right", "Raised arm", 5, { ...body, move: "-.72,0,7.46", scale: "-1,1,1" }),
    part("rsleeve", "Sleeve", 5, sleeve(...wave), red, { parent: "right", fine: [96, 140], ...cloth }),
    group("rhand", "Hand", 5, { parent: "right", move: end[0] + ",-.25," + end[1], turn: "0,-b-13,0" }),
    part("rcuff", "Cuff fur", 5, furRing(".41", ".41", ".14", ".085"), fleece, { parent: "rhand", ...hair(4500, 5) }),
    part("rband", "Cuff", 5, ring(".41", ".41", ".14"), "#d5cec4", { parent: "rhand", rough: 1 }),
    ...glove("r", "rhand"),
    group("left", "Resting arm", 5, { ...body, move: ".72,0,7.46" }),
    part("lsleeve", "Sleeve", 5, sleeve(...rest), red, { parent: "left", fine: [96, 140], ...cloth }),
    group("lhand", "Hand", 5, { parent: "left", move: "1.54,-.60,-3.2", turn: "-24,12,-55" }),
    part("lcuff", "Cuff fur", 5, furRing(".41", ".41", ".14", ".085"), fleece, { parent: "lhand", ...hair(4500, 5) }),
    part("lband", "Cuff", 5, ring(".41", ".41", ".14"), "#d5cec4", { parent: "lhand", rough: 1 }),
    ...glove("l", "lhand"),

    group("legs", "Legs", 6, { repeat: 2, move: "1.5i-.75,0,0", scale: "2i-1,1,1", turn: "0,0,(2i-1)*13" }),
    part("trouser", "Trousers", 6, "((.66 + .02sin(17v + 2sin(u)) + .02sin(6u))sin(u), -(.68 + .02sin(17v + 2sin(u)))cos(u), 2.35 + 1.65v)", red, { parent: "legs", fine: [80, 60], ...cloth }),
    part("shaft", "Boot leg", 6, "((.50 + .13v + .022sin(26v + 2sin(u))(1-v))sin(u), -(.54 + .11v + .03sin(22v + 2cos(u))(1-v))cos(u), .45 + 1.95v)", black, { parent: "legs", fine: [96, 90], ...leather }),
    part("foot", "Boot", 6, "(.50sin(u)B(sin(pi v)), -.38 - .92cos(u)B(sin(pi v)), max(.10, .34 - .50cos(pi v)(1 - .30cos(u))))", black, { parent: "legs", fine: [96, 64], ...leather }),
    part("sole", "Sole", 6, "(.55sin(u)B(sin(pi v)), -.38 - .97cos(u)B(sin(pi v)), .075 - .075B(cos(pi v)))", "#0c0a09", { parent: "legs", rough: 0.7 }),
    part("bootfur", "Boot fur", 6, furRing(".62", ".64", ".13", ".085"), fleece, { parent: "legs", move: "0,0,2.38", ...hair(2400, 5) }),
    part("bootband", "Boot cuff", 6, ring(".60", ".62", ".14"), "#d5cec4", { parent: "legs", move: "0,0,2.38", rough: 1 }),

    group("sack", "Sack", 7, { move: "3.15,1.05,0", turn: "0,-3,20" }),
    part("bag", "Burlap", 7, "((1.42sin(pi v^.62)^.55 + .16)(1 + .05sin(9u + 5v)v + .03sin(5u - 7v))sin(u), -(1.3sin(pi v^.62)^.55 + .16)(1 + .05sin(9u + 5v)v)cos(u), 4.1v + .05sin(4u)v)", "#9a7448", { parent: "sack", range: ["-pi", "pi", "0", ".93"], fine: [140, 100], stuff: "burlap", rough: 1 }),
    part("ruffle", "Gathered top", 7, "((.42 + .50v^1.4)(1 + .13v sin(13u))sin(u), -(.42 + .46v^1.4)(1 + .13v sin(13u + 1))cos(u), 3.72 + .75v + .06v sin(7u))", "#8f6b42", { parent: "sack", fine: [140, 30], stuff: "burlap", rough: 1 }),
    part("rope", "Rope", 7, "((.50 + .06cos(2pi v + 1) + .012cos(40u + 2pi v))sin(u), -(.50 + .06cos(2pi v + 1) + .012cos(40u + 2pi v))cos(u), 3.74 + .06sin(2pi v + 1) + .05sin(u))", "#c9a56b", { parent: "sack", fine: [200, 16], stuff: "burlap", rough: 1 }),

    group("specs", "Spectacles", 8, { ...head, move: "0,-1.0,-.02", turn: "-6,0,0" }),
    part("rim", "Rim", 8, "((.215 + .011cos(2pi v))sin(u), .011sin(2pi v) + .10sin(u)^2 *.4, (.185 + .011cos(2pi v))cos(u))", brass, { parent: "specs", repeat: 2, move: ".64i-.32,0,0", fine: [90, 12], ...metal }),
    part("bridge", "Bridge", 8, "(.12v*2 - .12, .011sin(u) - .10sin(pi v), .06 + .05sin(pi v) + .011cos(u))", brass, { parent: "specs", fine: [12, 30], ...metal }),
    part("arms", "Arms", 8, "(.53 + .26sin(1.6v) + .010cos(u), .04 + .95v, .05 + .010sin(u))", brass, { parent: "specs", repeat: 2, scale: "1-2i,1,1", fine: [12, 30], ...metal }),
  ];
  return {
    look: "studio",
    bounds: [6.3, 5.4],
    view: { size: 8.8, z: 7.2, yaw: 10, pitch: 3, zoom: 1 },
    // where to stand at each step: [size, height, yaw]
    views: [[2.6, 9.25, 18], [2.2, 9.2, 22], [2.9, 8.9, 20], [3.6, 9.5, 16], [7.4, 6.4, 18], [8.2, 7.3, 14], [9, 4.2, 24], [13.6, 5.6, 14], [8.8, 7.2, 10]],
    vars: { a: [6, -60, 60, 1], b: [152, 100, 175, 1] },
    functions: [...functions,
      "U(v) = .131 + .016(1 - exp(-14v)) + .004sin(9v)",
      "S(p,v) = (.60 - .21v)(1 + .075sin(15v + 2.6sin(p) + 1.5sin(5v) + 1)*min(1,3v) + .04sin(9v - 3.4cos(p) + 2) + .034sin(34v + 5sin(p+1) + 3sin(6v))min(1,3v) + (.13sin(33v + 2.5cos(p)) + .05sin(21v + 4sin(p)))exp(-((v-.56)/.17)^2)(.6 + .4cos(p-1)))",
      "J(p,v) = .27max(0,1-(p/1.12)^2) + v(1.5 - .27max(0,1-(p/1.12)^2))",
      "M(p,v) = -.25max(0,1-(p/1.12)^2) - v(1.5 - .25max(0,1-(p/1.12)^2))"].join("\n"),
    steps: [
      ["An egg", "A sphere, narrower at the sides. The line $u = 0$ runs down the front."],
      ["Push it into a face", "$F$ and $C$ add smooth hills and hollows: a nose, eye sockets, cheeks. Each is $G(p,q) = exp(-p^2 - q^2)$ moved to its place."],
      ["Grow the beard", "One line draws every hair. $i$ is the number of the hair, and $R(q)$ scatters where each one starts."],
      ["Fold the hat", "Its middle line goes up and falls over, and the ring around it shrinks to nothing."],
      ["Cut the coat", "$W(v)$ is how wide he is at each height. $D$ adds the folds."],
      ["Raise a hand", "Move $b$ to bend the elbow. The cuff and glove go with it."],
      ["Pull on the boots", "The creases near the ankle are a sine that fades as $v$ grows."],
      ["Fill the sack", "Change the $13u$ in the gathered top to make more pleats, or fewer."],
      ["Santa", "Let go and wait a moment: the shadows soften. Turn his head with $a$."],
    ],
    nodes,
  };
}
