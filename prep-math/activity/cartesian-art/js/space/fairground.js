/* Five more bright models, made like the ones in carnival.js: a few formulas, many copies, and the
   colour of a copy worked out from its number. The wheel and the tops move while time runs.
   J(q) is what is left of q after its whole number, R(q) a scatter that looks random but never changes. */
const turn = ["0", "2pi", "0", "1"], across = ["-1", "1", "0", "1"];
const ball = "(cos(u) sin(pi v), sin(u) sin(pi v), -cos(pi v))";
const J = "J(q) = q - floor(q)", R = "R(q) = sin(3.88322q + 1)*4375.8 - floor(sin(3.88322q + 1)*4375.8)";
const S = "S(q) = max(0, min(1, q))";
const group = (id, name, stage, more) => ({ id, name, stage, ...more });
const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, range: turn, ...more });
const paint = { rough: 0.3, bump: 0.05 };

/* ── a Ferris wheel that turns while its cabins hang upright ─── */
export function ferris() {
  return {
    view: { size: 8.4, z: 3.05, yaw: 24, pitch: 8, zoom: 1, detail: "3" },
    vars: { a: [0, 0, 6.28, 0.01], h: [0, 0, 360, 1] },
    functions: [J, "P(q,t) = pi q/6 + a + .35t", "X(q,t) = 2.45cos(P(q,t))", "Z(q,t) = 3.35 + 2.45sin(P(q,t))"].join("\n"),
    steps: [
      ["Lay the ground", "A round floor whose tiles take their colour from $floor(12u/pi)$."],
      ["Raise the legs", "One leaning post, repeated $4$ times."],
      ["Bend the rims", "Two rings. The point at angle $P$ is $(2.45cos(P), 2.45sin(P))$, the same rule as a circle on flat paper."],
      ["Fit the spokes", "$P(i)$ gives each of the $12$ spokes its own angle. Slide $a$ to turn the wheel by hand."],
      ["Hang the cabins", "A cabin is carried to $(X(i), Z(i))$ but never turned, so it always hangs upright."],
      ["Switch on the lights", "Run time: the wheel turns, and $sin(4t - i)$ makes the bulbs chase each other."],
    ],
    nodes: [
      part("floor", "Floor", 0, "(3.1v cos(u), 3.1v sin(u), .16-.16v^30)", "hsv(h+15floor(12u/pi),.50-.44max(0,sign(sin(6pi v))),.98)", { fine: [240, 60], rough: 0.4, bump: 0.05 }),
      part("kerb", "Kerb", 0, "((3.1+.07cos(2pi v))cos(u), (3.1+.07cos(2pi v))sin(u), .10+.10sin(2pi v))", "hsv(h+210,.75,.75)", { fine: [160, 14], ...paint }),
      part("post", "Legs", 1, "(1.5(1-v)+.085cos(u), .62+.35(1-v)+.085sin(u), .1+3.25v)", "hsv(h+210,.72-.60max(0,sign(sin(22pi v+u))),.92)", { repeat: 4, scale: "1-2floor(i/2),1-4J(i/2),1", fine: [24, 160], ...paint }),
      part("axle", "Axle", 1, "(.15cos(u), 1.5v-.75, 3.35+.15sin(u))", "#d8dce4", { stuff: "metal", metal: 1, rough: 0.25, fine: [40, 4] }),
      part("rim", "Rims", 2, "((2.45+.06cos(2pi v))cos(u), .06sin(2pi v), 3.35+(2.45+.06cos(2pi v))sin(u))", "hsv(h+30floor(6(u-a-.35t)/pi),.80,.96)", { repeat: 2, move: "0,.76i-.38,0", fine: [320, 14], ...paint }),
      part("inner", "Inner rims", 2, "((1.25+.035cos(2pi v))cos(u), .035sin(2pi v), 3.35+(1.25+.035cos(2pi v))sin(u))", "#fff6e2", { repeat: 2, move: "0,.76i-.38,0", fine: [160, 10], ...paint }),
      part("spoke", "Spokes", 3, "(2.45v cos(P(i,t))-.035cos(u)sin(P(i,t)), .035sin(u)+.76floor(i/12)-.38, 3.35+2.45v sin(P(i,t))+.035cos(u)cos(P(i,t)))", "hsv(h+30i,.45,1)", { repeat: 24, fine: [10, 8], ...paint }),
      part("star", "Star", 3, "((.30+.18cos(6(u-a-.35t))^2)v cos(u), -.50+.06v^2, 3.35+(.30+.18cos(6(u-a-.35t))^2)v sin(u))", "hsv(h+45-20v,.85,1)", { fine: [180, 20], ...paint, glow: 0.15 }),
      part("bar", "Cabin bars", 4, "(X(i,t)+.022cos(u), .80v-.40, Z(i,t)+.022sin(u))", "#d8dce4", { repeat: 12, stuff: "metal", metal: 1, rough: 0.3, fine: [10, 3] }),
      part("cabin", "Cabins", 4, "(X(i,t)+(.30+.07v)sin(.5pi min(1,3v))cos(u), (.30+.07v)sin(.5pi min(1,3v))sin(u), Z(i,t)-.86+.36max(0,v-.12))", "hsv(h+30i,.86-.75max(0,sign(.10-abs(v-.72))),.95)", { repeat: 12, fine: [44, 30], ...paint }),
      part("seat", "Seats", 4, "(X(i,t)+.30v cos(u), .30v sin(u), Z(i,t)-.68)", "#7a4a2a", { repeat: 12, fine: [24, 3], rough: 0.7 }),
      part("rod", "Cabin rods", 4, "(X(i,t)+.014cos(u), .014sin(u), Z(i,t)-.70+.70v)", "#f3e7c4", { repeat: 12, fine: [8, 3], ...paint }),
      part("roof", "Cabin roofs", 4, "(X(i,t)+.44v cos(u), .44v sin(u), Z(i,t)+.10-.30v^1.3-.03abs(sin(4u))v^4)", "hsv(h+30i+180,.80-.72max(0,sign(sin(8u))),.98)", { repeat: 12, fine: [96, 16], stuff: "cloth", rough: 0.6 }),
      part("bulb", "Bulbs", 5, "(2.45cos(P(i/4,t))+.052cos(u)sin(pi v), -.46+.052sin(u)sin(pi v), 3.35+2.45sin(P(i/4,t))-.052cos(pi v))", "hsv(h+30i,.35,.62+.38sin(4t-i))", { repeat: 48, fine: [12, 8], glow: 0.9, bump: 0, rough: 0.3 }),
    ],
  };
}

/* ── a scarlet macaw on a branch ─── */
export function macaw() {
  const b = { parent: "bird" };
  const feather = "(W(v)u, .035(1-u^2)*sin(pi v)-.05v^2, -v)";
  // a dark middle line and fine barbs either side of it
  const barbs = "(.94+.06sin(46v+9abs(u)))(1-.35exp(-(u/.05)^2))";
  return {
    view: { size: 6, z: -0.62, yaw: -24, pitch: 5, zoom: 1, detail: "3" },
    vars: { h: [0, 0, 360, 1], w: [6, 0, 60, 1] },
    functions: [R, S, "W(v) = sin(pi v^.62)^.55", "B(v) = .60sin(pi v^.80)^.72", "K(i) = floor(i/9)", "C(i) = i - 9floor(i/9)"].join("\n"),
    steps: [
      ["Find a branch", "A long tube whose middle line waves with $sin(x)$."],
      ["Shape the body", "$B(v)$ is how wide the bird is from neck to tail. The sines in the colour lay small feathers over it."],
      ["Give it a face", "The hooked beak is a tube that follows part of a circle and grows thin: its width is $(1-v)^.6$."],
      ["Lay the wings", "Each wing is one feather repeated $36$ times in $4$ rows: red, yellow, green, then blue. Slide $w$ to lift them."],
      ["Add the tail", "Nine long feathers fan out by $4(i-4)$ degrees."],
      ["Among the leaves", "One leaf, repeated along the branch. Slide $h$ for a bird nobody has seen yet."],
    ],
    nodes: [
      part("branch", "Branch", 0, "(6.4v-3.2, .10sin(6v)+(.15+.02sin(3u+9v))cos(u), -.93+.13sin(7v)+(.15+.02sin(3u+9v))sin(u))", "mix(#4a2f1c,#9b7249,.5+.3sin(5u+30v)+.2sin(11u-70v))", { fine: [40, 160], rough: 0.9, bump: 1 }),
      group("bird", "Macaw", 1, { move: "0,0,.05", turn: "0,14,-18" }),
      part("body", "Body", 1, "(B(v)cos(u)*.95, B(v)sin(u)*.88, .95-2.15v)", "hsv(h+2+8v,.95,(.80+.10sin(26u)sin(60v))(1-.25v))", { ...b, fine: [120, 110], stuff: "skin", rough: 0.55, bump: 0.6 }),
      part("head", "Head", 2, "(-.10+.47cos(u)sin(pi v), .43sin(u)sin(pi v), 1.02-.46cos(pi v))", "hsv(h+2,.94-.90S(9(.25-sqrt((x+.42)^2+(z-1.02)^2))),.84+.14S(9(.25-sqrt((x+.42)^2+(z-1.02)^2)))+.05sin(30u)sin(34v))", { ...b, fine: [110, 80], stuff: "skin", rough: 0.55, bump: 0.4 }),
      part("beak", "Upper beak", 2, "(-.42-.42sin(2.1v)-(.20(1-v)^.6)cos(u)*sin(2.1v)*.9, .15(1-v)^.6*sin(u), .72+.42cos(2.1v)*.75+(.21(1-v)^.6)cos(u)cos(2.1v))", "mix(#f4e9d2,#1c1a1d,S(3.2v-1.7)+S(-3cos(u)-1.6)*.5)", { ...b, fine: [50, 60], rough: 0.25, bump: 0 }),
      part("jaw", "Lower beak", 2, "(-.40-.25v+.02, .13(1-v^2)^.5*cos(u), .73-.04v+.11(1-v^2)^.5*sin(u))", "#1f1c20", { ...b, fine: [36, 30], rough: 0.3, bump: 0 }),
      part("eye", "Eyes", 2, ball, "mix(#0b0a0c,#f2dc7a,S(14(sqrt(x^2+z^2)-.50)))", { ...b, repeat: 2, move: "-.33,.69i-.345,1.10", scale: ".062,.05,.062", stuff: "eye", rough: 0.08, bump: 0, fine: [40, 30] }),
      group("wing", "Wings", 3, { ...b, repeat: 2, scale: "1,1-2i,1" }),
      part("feather", "Wing feathers", 3, feather, `hsv(h+2+46min(1,K(i))+60max(0,min(1,K(i)-1))+108max(0,K(i)-2),.95,(.95-.12max(0,K(i)-1))${barbs})`, {
        parent: "wing", range: across, repeat: 36,
        move: "-.27+.078C(i)-.02K(i),-.55-.012(3-K(i))+.022abs(C(i)-3.5),.66-.27K(i)-.028C(i)", turn: "-w-3+1.2(3-K(i)),-10-3.2C(i),6(C(i)-3.5)", scale: ".115,1,.50+.22K(i)+.035C(i)", fine: [14, 28], stuff: "skin", rough: 0.45, thin: 0.3, bump: 0.05,
      }),
      part("tail", "Tail feathers", 4, feather, `hsv(h+2+215S(5abs(u)-3.4+3v^6),.93,.90${barbs})`, { ...b, range: across, repeat: 9, move: ".06,.045(i-4),-.78-.02abs(i-4)", turn: "4(i-4),-9,0", scale: ".12,1,2.45-.17abs(i-4)", fine: [18, 70], stuff: "skin", rough: 0.45, thin: 0.3, bump: 0.05 }),
      part("toe", "Toes", 1, "(.045cos(u), -.20cos(pi v), .20sin(pi v)+.045sin(u))", "mix(#2b2628,#6b6266,.5+.5sin(40v))", { repeat: 6, move: "-.30+.085(i-3floor(i/3))+.36floor(i/3),.05,-.93", fine: [14, 30], rough: 0.7 }),
      part("leaf", "Leaves", 5, "(sin(pi v^.75)u*.30, 1.25v, .16u^2*sin(pi v)-.35v^2+.02sin(24v-6abs(u)))", "hsv(118-22R(i)-30v,.82,(.36+.24R(3i)+.14v)(1-.35exp(-(u/.05)^2)))", { range: across, repeat: 22, move: "6.2R(5i+.3)-3.1,.10,-.93+.13sin(6.8R(5i+.3))", turn: "70R(7i)-10,0,360R(9i)", scale: ".65+.5R(2i),.65+.5R(2i),.65+.5R(2i)", fine: [16, 26], rough: 0.4, thin: 0.5 }),
    ],
  };
}

/* ── a chameleon; the mood slider changes its skin ─── */
export function chameleon() {
  return {
    view: { size: 6, z: 0.02, yaw: 10, pitch: 8, zoom: 1, detail: "3" },
    vars: { h: [130, 0, 360, 1], c: [9.4, 4, 12, 0.1] },
    functions: [R, S,
      "A(v) = 2.9v - 1.45", // along the back
      "D(v) = .28 + .52sin(pi v)^.9 - .07v", // the height of its middle line
      "H(v) = .20 - .07v + .50sin(pi v^.9)^.9", "Y(v) = .13 + .27sin(pi v^.85)^.9",
      "L(q) = .62 - .055q",  // the tail's spiral
      "M(x,z) = S(2.2sin(3.4x + 1.6sin(2.3z)) - .5)",
    ].join("\n"),
    steps: [
      ["Find a branch", "A tube along $x$, a little rough."],
      ["Shape the body", "Its middle line rises like $sin(pi v)$. $H(v)$ is half its height and $Y(v)$ half its width: tall and thin."],
      ["Curl the tail", "A spiral: the further round it goes, the smaller $L(q) = .62 - .055q$ becomes. Slide $c$ to curl it."],
      ["Build the head", "The eyes are little cones that can point anywhere, with a small hole at the tip."],
      ["Hold on", "One leg, repeated $4$ times, and spikes along the back that follow the middle line."],
      ["Change the mood", "Slide $h$. The bands, the spots and the skin all move round the colour wheel together."],
    ],
    nodes: [
      part("branch", "Branch", 0, "(7v-3.5, (.17+.02sin(3u+9v))cos(u), -.86+.10sin(8v)+(.17+.02sin(3u+9v))sin(u))", "mix(#4a2f1c,#9b7249,.5+.3sin(5u+30v)+.2sin(11u-70v))", { fine: [40, 160], rough: 0.9, bump: 1 }),
      part("body", "Body", 1, "(A(v), Y(v)cos(u)(1+.012sin(70v)sin(22u)), D(v)+H(v)sin(u)(1+.012sin(70v)sin(22u)))", "hsv(h+88M(x,z)-34S(-1.6sin(u)-.5)+10sin(5x),.86-.12M(x,z),(.72+.20sin(u)+.10M(x,z))(.90+.10sin(70v)sin(22u)))", { fine: [150, 220], stuff: "skin", rough: 0.5, bump: 0.7 }),
      part("line", "Side stripe", 1, "(A(.16+.62v), -1.02Y(.16+.62v)cos(.3u sin(pi v)), D(.16+.62v)+1.02H(.16+.62v)sin(.3u sin(pi v)))", "hsv(h+190,.55,1)", { range: ["-.6", ".6", "0", "1"], fine: [12, 60], stuff: "skin", rough: 0.4, bump: 0.3 }),
      part("tail", "Tail", 2, "(1.42+(L(c v)+.13(1-.9v)cos(u))sin(c v), .13(1-.9v)sin(u), -.42+(L(c v)+.13(1-.9v)cos(u))cos(c v))", "hsv(h+70S(2sin(3.2c v)),.86,(.80+.10cos(u))(.92+.08sin(150v)sin(12u)))", { fine: [36, 260], stuff: "skin", rough: 0.5, bump: 0.5 }),
      part("head", "Head", 3, "(-1.62-.52cos(pi v)(1-.12cos(u)), .30sin(u)sin(pi v)^.8, .42+(.33+.20S(1.4v-.4))cos(u)sin(pi v)^.8+.24S(2v-1)^2*S(cos(u)))", "hsv(h+60S(2.4v-1.5)-26S(9(.30-z)),.84,(.86+.08sin(26u)sin(30v))(1-.75exp(-((z-.32+.10(x+2.1))/.018)^2)*S(8(-1.45-x))))", { fine: [110, 90], stuff: "skin", rough: 0.5, bump: 0.6 }),
      group("look", "Eyes", 3, { repeat: 2, move: "-1.74,.42i-.21,.56", turn: "0,0,208i-14" }),
      part("lid", "Eye cones", 3, "(.185cos(.5pi v)^.6*cos(u), -.23sin(.5pi v), .185cos(.5pi v)^.6*sin(u))", "hsv(h+40+50v,.78,.70+.28sin(26v)^2)", { parent: "look", fine: [60, 40], stuff: "skin", rough: 0.45, bump: 0.4 }),
      part("pupil", "Eyes", 3, ball, "#0a090b", { parent: "look", move: "0,-.205,0", scale: ".062,.05,.062", stuff: "eye", rough: 0.05, bump: 0, fine: [30, 20] }),
      part("leg", "Legs", 4, "((.30v-.42sin(pi v)*.55)+(.115-.035v)cos(u), (.115-.035v)sin(u)-.16sin(pi v)+.10v, .34-1.08v)", "hsv(h+30+50v,.84,(.70+.12cos(3u))(.92+.08sin(60v)sin(9u)))", { repeat: 4, move: "-.86+1.65floor(i/2),.44(i-2floor(i/2))-.22,0", scale: "1-2floor(i/2),1-2(i-2floor(i/2)),1", fine: [36, 70], stuff: "skin", rough: 0.5, bump: 0.5 }),
      part("toe", "Toes", 4, "(.055cos(u), -.21cos(pi v), .21sin(pi v)+.055sin(u))", "hsv(h+80,.80,.78)", { repeat: 8, move: "-.62+.10(i-2floor(i/2))+1.05floor(i/4),0,-.82", fine: [16, 30], stuff: "skin", rough: 0.5, bump: 0.3 }),
      part("spike", "Spikes", 4, "(.045(1-v)cos(u)+.05v, .030(1-v)sin(u), .17v)", "hsv(h+150+60v,.75,1)", { repeat: 30, move: "A(.05+.029i),0,D(.05+.029i)+H(.05+.029i)-.015", fine: [12, 8], stuff: "skin", rough: 0.4, bump: 0 }),
      part("leaf", "Leaves", 5, "(sin(pi v^.75)u*.30, 1.25v, .16u^2*sin(pi v)-.35v^2+.02sin(24v-6abs(u)))", "hsv(118-22R(i)-30v,.82,(.36+.24R(3i)+.14v)(1-.35exp(-(u/.05)^2)))", { range: across, repeat: 16, move: "3sign(i-7.5)-.9(R(5i)-.5),.10,-.88", turn: "70R(7i)-10,0,360R(9i)", scale: ".6+.45R(2i),.6+.45R(2i),.6+.45R(2i)", fine: [16, 26], rough: 0.4, thin: 0.5 }),
    ],
  };
}

/* ── a painted bowl of fruit ─── */
export function fruit() {
  return {
    view: { size: 5.6, z: 1.1, yaw: 16, pitch: 20, zoom: 1, detail: "3" },
    vars: { h: [205, 0, 360, 1], n: [16, 6, 30, 1] },
    functions: [R, S, "W(v) = .55 + 1.45sin(.5pi v)^.9", "Z(v) = .10 + 1.0(1-cos(.5pi v))^.9"].join("\n"),
    steps: [
      ["Throw the bowl", "$W(v)$ is how wide it is and $Z(v)$ how high. Slide $n$ for the number of painted petals and $h$ for their colour."],
      ["Oranges first", "A ball. Fast sines in the colour make the small pits of the skin."],
      ["Shiny apples", "The dimple is $exp(-(6(1-v))^2)$, which matters only near the top. The red runs down in streaks."],
      ["A hand of bananas", "A tube along part of a circle, with five flat sides from $cos(5u)$."],
      ["Slice the watermelon", "A half disc. The colour asks how far a point is from the middle: red, then white, then green."],
      ["Spill the grapes", "One ball, repeated $46$ times down a bunch that narrows."],
    ],
    nodes: [
      part("cloth", "Table cloth", 0, "(2.75v cos(u), 2.75v sin(u), .012-.02v^8)", "hsv(h+150,.42*max(0,sign(sin(16v cos(u))))*.5+.42*max(0,sign(sin(16v sin(u))))*.5+.04,.98)", { fine: [220, 120], stuff: "cloth", rough: 0.9 }),
      part("bowl", "Bowl", 0, "(W(v)cos(u), W(v)sin(u), Z(v))", "hsv(h+150S(40(cos(n u)*.13+.55-v))+40S(40(v-.90)),.78-.62S(1-40abs(v-.55-.13cos(n u)))-.6S(1-30abs(v-.90)),.92)", { fine: [360, 110], rough: 0.14, bump: 0 }),
      part("lip", "Rim", 0, "((2.0+.05cos(2pi v))cos(u), (2.0+.05cos(2pi v))sin(u), 1.10+.05sin(2pi v))", "#fff4dc", { fine: [160, 12], rough: 0.14, bump: 0 }),
      part("foot", "Foot", 0, "((.62+.10(1-v))cos(u), (.62+.10(1-v))sin(u), .16v)", "hsv(h,.75,.6)", { fine: [80, 6], rough: 0.2, bump: 0 }),
      part("orange", "Oranges", 1, ball, "hsv(28+4R(i),.96,.98-.10S(3sin(47u)sin(61v)-1.4))", { repeat: 5, move: ".98cos(1.2566i+.3),.98sin(1.2566i+.3),1.12", scale: ".56,.56,.53", turn: "90R(i),90R(2i),0", fine: [90, 70], rough: 0.35, thin: 0.15, bump: 0.35 }),
      part("apple", "Apples", 2, "(.56cos(u)sin(pi v)(1+.03cos(5u)), .56sin(u)sin(pi v)(1+.03cos(5u)), -.50cos(pi v)-.20exp(-(6(1-v))^2)+.08exp(-(7v)^2))", "hsv(4+78S(1.4R(i)-.35+.9(v-.62)+.16sin(23u)+.08sin(57u)),.90,.86)", { repeat: 3, move: ".62cos(2.0944i-1.35),.62sin(2.0944i-1.35),1.78", turn: "16-10i,-12i+10,0", fine: [100, 70], rough: 0.12, thin: 0.15, bump: 0 }),
      part("stalk", "Apple stalks", 2, "(.10v^2+.02cos(u), .02sin(u), .24+.38v)", "#5b3a1e", { repeat: 3, move: ".62cos(2.0944i-1.35),.62sin(2.0944i-1.35),1.78", turn: "16-10i,-12i+10,0", fine: [10, 12], rough: 0.7 }),
      part("banana", "Bananas", 3, "((1.15+.19S(9v)^.7*S(9(1-v))^.5*(1+.05cos(5u))cos(u))cos(1.9v+.45), .19S(9v)^.7*S(9(1-v))^.5*(1+.05cos(5u))sin(u)+.05sin(3v), (1.15+.19S(9v)^.7*S(9(1-v))^.5*(1+.05cos(5u))cos(u))sin(1.9v+.45))", "mix(mix(#8aa63a,#ffd52e,S(7v-.3)),#4a3216,S(22v-20.6)+S(1-26v)+.5S(6sin(19v+3u)sin(31v-2u)-5.2))", { repeat: 4, move: "-.12+.03i,.62+.26i,1.10-.05i", turn: "-12+15i,-6+3i,7i-8", fine: [50, 110], rough: 0.4, bump: 0.1 }),
      part("melon", "Watermelon", 4, "(1.12v cos(u), .17, 1.12v sin(u))", "mix(mix(#e8283c,#f6f3d6,S(16(v-.80))),#1f7a34,S(22(v-.90)))", { range: ["0", "pi", "0", "1"], repeat: 2, scale: "1,1-2i,1", move: "1.05,-.95,1.05", turn: "-24,24,30", fine: [90, 40], rough: 0.35, thin: 0.3, bump: 0.25 }),
      part("rind", "Rind", 4, "(1.12cos(u), .34v-.17, 1.12sin(u))", "mix(#1c6b2e,#a9d65a,S(3sin(30u+2sin(9v))))", { range: ["0", "pi", "0", "1"], move: "1.05,-.95,1.05", turn: "-24,24,30", fine: [160, 10], rough: 0.25, bump: 0 }),
      part("seed", "Seeds", 4, ball, "#1a1210", { repeat: 22, move: "1.05,-.95,1.05", eq: "((.34+.36R(3i))cos(.25+2.6R(7i))+.035cos(u)sin(pi v), (.175+.012cos(pi v))(1-2floor(2R(9i))), (.34+.36R(3i))sin(.25+2.6R(7i))+.055sin(u)sin(pi v))", turn: "-24,24,30", fine: [12, 8], rough: 0.2, bump: 0 }),
      part("grape", "Grapes", 5, ball, "hsv(282+14R(i),.70,.42+.22R(3i)+.16z)", { repeat: 46, move: "-1.30-.42R(3i)-.10(i/46)+(.40-.30i/46)cos(2.4i),-.95+(.40-.30i/46)sin(2.4i)-.25(i/46),1.62-1.25(i/46)^1.2+.10R(7i)", scale: ".155,.155,.17", fine: [26, 18], rough: 0.16, thin: 0.5, bump: 0 }),
    ],
  };
}

/* ── wooden tops, spinning and nodding ─── */
export function tops() {
  // a point (r, z) of the top, spun by the angle, then leaned over; the lean itself goes round
  const spin = (r, z, a = "u") => `(E(i)+${r}cos(${a})cos(G(i,t))cos(k)-${r}sin(${a})sin(G(i,t))+(${z})sin(k)cos(G(i,t)), F(i)+${r}cos(${a})sin(G(i,t))cos(k)+${r}sin(${a})cos(G(i,t))+(${z})sin(k)sin(G(i,t)), .13-${r}cos(${a})sin(k)+(${z})cos(k))`;
  return {
    view: { size: 6.6, z: 0.95, yaw: 18, pitch: 24, zoom: 1, detail: "3" },
    vars: { k: [0.16, 0, 0.5, 0.01], h: [0, 0, 360, 1] },
    functions: [J, S,
      "E(i) = 1.35cos(2pi i/3 + .5)", "F(i) = 1.35sin(2pi i/3 + .5)",
      "G(i,t) = 1.3t + 2.1i",
      "W(v) = .02 + 1.12sin(pi v^1.35)^.85*(1-.12v)",
    ].join("\n"),
    steps: [
      ["Turn the tops", "$W(v)$ is how wide a top is, from its point at $v = 0$ to its shoulder at $v = 1$. Three copies stand on a ring."],
      ["Paint the rings", "The colour counts rings with $floor(14v)$, and every other ring is cut into blocks round the top."],
      ["Fit the handles", "A thin stick and a round knob, on the same leaning line."],
      ["Set them down", "A round board. Its grain is $sin$ inside $sin$."],
      ["Spin them", "Run time. The paint races round while the lean $k$ goes round slowly. Slide $k$ to 0 and they stand straight."],
    ],
    nodes: [
      part("top", "Tops", 0, spin("W(v)", "1.35v"), "hsv(h+120i+47floor(14v)+(180floor(2J(4(u-9t)/pi)))*(1-abs(sign(floor(14v)-2floor(7v)-1))),.88-.80S(1-abs(floor(14v)-9))-.78S(1-abs(floor(14v)-4)),.97)", { repeat: 3, fine: [260, 160], rough: 0.14, bump: 0 }),
      part("lid", "Shoulders", 1, spin("(.30v)", "1.35-.02v^2"), "hsv(h+120i+60floor(3(u-9t)/pi),.85,.97)", { repeat: 3, fine: [120, 12], rough: 0.14, bump: 0 }),
      part("stick", "Handles", 2, spin(".07", "1.33+.62v"), "hsv(h+120i+200,.75-.65floor(2J(5v+(u-9t)/6.2832)),.98)", { repeat: 3, fine: [30, 60], rough: 0.2, bump: 0 }),
      part("knob", "Knobs", 2, spin("(.15sin(pi v))", "2.03-.14cos(pi v)"), "hsv(h+120i+40,.90,1)", { repeat: 3, fine: [40, 28], rough: 0.1, bump: 0 }),
      part("tip", "Metal points", 2, spin("(.07v)", ".16v-.10"), "#dfe3ea", { repeat: 3, fine: [24, 6], stuff: "metal", metal: 1, rough: 0.2 }),
      part("board", "Board", 3, "(2.95v cos(u), 2.95v sin(u), .03-.10v^40)", "mix(#8a5a30,#dcae74,.5+.3sin(26v sin(u)+1.4sin(6v cos(u)))+.2sin(90v sin(u)+3sin(5v cos(u))))", { fine: [120, 60], rough: 0.3, bump: 0.15 }),
      part("edge", "Painted edge", 3, "((2.90+.09cos(2pi v))cos(u), (2.90+.09cos(2pi v))sin(u), .02+.09sin(2pi v))", "hsv(h+30floor(18u/pi),.82,.95)", { fine: [288, 14], rough: 0.15, bump: 0 }),
    ],
  };
}
