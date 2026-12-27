/* Five animals of the sea: a green turtle, an octopus, seahorses, manta rays, and a humpback with her calf.
   Same rules as every other lesson. What several of them need (the water, the reef, the small fish) is made once here. */
const round = ["0", "2pi", "0", "1"], across = ["-1", "1", "0", "1"];
const ball = "(cos(u) sin(pi v), sin(u) sin(pi v), -cos(pi v))";
const R = "R(q) = sin(3.88322q + 1)*4375.8 - floor(sin(3.88322q + 1)*4375.8)";
const S = "S(q) = max(0, min(1, q))";
const group = (id, name, stage, more) => ({ id, name, stage, ...more });
const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, range: round, ...more });

const water = (stage = 0, deep = 0) => part("sea", "Sea", stage, ball, `hsv(${198 + deep}+16S(.62-.9v),.93-.45S(2.6v-1.5)^2,.18+.70S(1.9v-.62)^1.4+.07S(3v-1.4)sin(19u+2sin(7u)))`, { move: "0,0,-1", scale: "13,13,13", stuff: "water", fine: [120, 80] });
const bubbles = (stage, n = 26) => part("bubble", "Bubbles", stage, ball, "hsv(195,.15,1)", { repeat: n, move: "6R(i)-3,3R(3i)-1.5,4.6R(5i)-.2", scale: ".02+.05R(7i)^2,.02+.05R(7i)^2,.02+.05R(7i)^2", stuff: "jelly", alpha: 0.35, rough: 0.1, bump: 0, glow: 0.2, fine: [18, 12] });
/** Small fish. One formula is the whole of each: a body that narrows, then opens again as the tail. */
const shoal = (stage, n, dye, move, more = {}) => part("fish", "Small fish", stage,
  "(.5v, (.055sin(pi S(1.2v))^.8+.003)cos(u)+.05v^2*sin(6t+4v), (.14sin(pi S(1.2v))^.8+.012+.15S(6v-5))sin(u))", dye,
  { repeat: n, move, turn: "0,-5+10R(9i),-10+20R(4i)", scale: ".55+.4R(6i),.55+.4R(6i),.55+.4R(6i)", fine: [12, 26], rough: 0.3, bump: 0, ...more });
const reef = (stage) => [
  part("sand", "Sea floor", stage, "(9v^1.5*cos(u), 9v^1.5*sin(u), -.95+.05sin(60v^1.5*cos(u)+2sin(12v^1.5*sin(u)))+.10sin(8v^1.5*cos(u))sin(9v^1.5*sin(u)))", "mix(#e2c08c,#0d4a70,.10+1.25v^1.1+.06sin(5x+3y))", { fine: [160, 120], rough: 1, bump: 0.9 }),
  part("tube", "Tube sponges", stage, "((.13+.07v+.02sin(5u))(1-.35S(20v-19))cos(u)+.10v^2, (.13+.07v+.02sin(5u))(1-.35S(20v-19))sin(u), v-.10S(20v-19))", "hsv(285+75R(floor(i/5))+20v,.70-.25v,.38+.50v)", {
    repeat: 35, move: "-3.4+1.12floor(i/5)+.30cos(2.4i),1.5+1.3R(floor(i/5))+.30sin(2.4i),-1", turn: "0,10,72i", scale: "1,1,.45+.95R(3i)", fine: [24, 40], rough: 0.8, bump: 0.8,
  }),
  part("brain", "Brain coral", stage, "((1+.035sin(26v+4sin(5u)))cos(u)sin(1.5708v), (1+.035sin(26v+4sin(5u)))sin(u)sin(1.5708v), .8cos(1.5708v))", "hsv(24+110R(3i),.66-.12sin(26v+4sin(5u)),.62+.20sin(26v+4sin(5u)))", {
    repeat: 9, move: "-3+.75i,.95+1.6R(5i),-1", scale: ".22+.32R(2i),.22+.32R(2i),.22+.32R(2i)", fine: [90, 70], rough: 0.8, bump: 0.6,
  }),
  part("weed", "Sea grass", stage, "(.035(1-v)^.6*cos(u)+.16v^2*sin(1.2t+3v)+.10v, .012cos(u)+.012sin(u), v)", "hsv(120+24R(i),.66,.24+.42v)", {
    repeat: 90, move: "-3.6+7.2R(i),.6+2.6R(3i),-1", turn: "0,0,360R(7i)", scale: "1,1,.5+.9R(5i)", fine: [8, 24], rough: 0.5, thin: 0.5, bump: 0,
  }),
];
const eyeball = (parent, iris, size) => part("eye", "Eye", 1, ball, iris, { parent, scale: `${size},${size},${size}`, fine: [36, 36], stuff: "eye", rough: 0.06, bump: 0 });

export function turtle() {
  const f = { parent: "turtle" };
  return {
    view: { size: 6.2, z: 1.45, yaw: 14, pitch: 20, zoom: 1, detail: "3" },
    vars: { b: [1, 0.2, 1.4, 0.01], h: [30, 0, 360, 1] },
    functions: [R, S,
      "N(q) = abs(q - floor(q + .5))", // how far it is to the nearest whole number
      "L(q) = exp(-(q/.030)^2)",
      "B(u) = .24 + .26N(2u)",
      "E(u,v) = S(60(B(u)-abs(v)))*L(.5N(2u)) + S(60(abs(v)-B(u)))*L(.5N(2u+.5)) + L(abs(v)-B(u))",
      "K(u,v) = exp(-9abs(sin(u)sin(v)))",
      "H(v) = (.17+.15exp(-((v-.66)/.24)^2))*sqrt(max(0,1-v^7))",
    ].join("\n"),
    steps: [
      ["Fill the sea", "A huge ball seen from inside, lighter towards the top."],
      ["Shape the shell", "A low dome: its height is $.62(1 - v^2.6)$, and it narrows towards the tail."],
      ["Draw the plates", "$N(q)$ is how far $q$ is from the nearest whole number. It gives the zigzag between the middle plates and the side ones."],
      ["Head and flippers", "One flipper, copied four times. The back ones are smaller and turned."],
      ["Build the reef", "Sponges, corals and grass, scattered by $R(i)$. Slide $b$ for a stronger stroke, and press Run time."],
      ["Bring the fish", "Thirty small fish. Each one is a single tube that narrows, then opens again as its tail."],
    ],
    nodes: [
      water(),
      group("turtle", "Green turtle", 1, { move: "-.05,-.6,1.55", turn: "14,10,16", scale: "1.18,1.18,1.18" }),
      part("shell", "Shell", 1, "(1.25v cos(u), v sin(u)(1-.16cos(u)), .62(1-v^2.6)-.022E(1.25v cos(u),v sin(u)(1-.16cos(u))))",
        "hsv(h+12E(x,y)+8sin(9x)sin(8y),.82-.34E(x,y)-.10sin(34x+9sin(3y))sin(31y),.34+.13sin(34x+9sin(3y))sin(31y)+.44min(1,E(x,y)))", { ...f, fine: [190, 110], stuff: "skin", rough: 0.32, bump: 0.12 }),
      part("rim", "Rim of the shell", 2, "((1.24+.075cos(2pi v))cos(u), (1+.075cos(2pi v))sin(u)(1-.16cos(u)), .055sin(2pi v)-.01)", "hsv(h+4,.72-.45L(.16sin(12u)),.36+.42L(.16sin(12u)))", { ...f, fine: [160, 16], stuff: "skin", rough: 0.35, bump: 0.1 }),
      part("belly", "Belly", 2, "(1.2v cos(u), .96v sin(u)(1-.16cos(u)), -.24(1-v^3))", "hsv(46,.36-.1L(.1sin(5x)),.90-.18L(.1sin(5x)))", { ...f, fine: [80, 30], stuff: "skin", rough: 0.45 }),
      part("head", "Head", 3, "(-1.0-.98v, 1.0H(v)cos(u), .06+.16v+1.05H(v)sin(u))", "hsv(h+40-10K(9u/2,16v),.62-.36K(9u/2,16v)-.2S(-sin(u)),.28+.42K(9u/2,16v)+.40S(-1.5sin(u))+.15S(5v-4.2))", { ...f, fine: [80, 80], stuff: "skin", rough: 0.4, bump: 0.15 }),
      group("look", "Eyes", 3, { ...f, repeat: 2, move: "-1.70,.225-.45i,.27", turn: "0,0,100-200i" }),
      { ...eyeball("look", "mix(#5a4322,#060505,S(40(x-.62)))", ".085"), stage: 3 },
      part("flipper", "Flippers", 3, "(-.35v+1.15v^2.2+(.17+.17sin(pi v^.8))(1-v^4)^.6*cos(u), 1.75v, .075(1-.8v)sin(u)+b(.62v^1.4*sin(1.5t+1.1)))",
        "hsv(h+44-12K(9x,9y),.60-.38K(9x,9y),.26+.46K(9x,9y))", {
          ...f, repeat: 4, move: "-.70+1.50floor(i/2),(.62-.18floor(i/2))(1-2(i-2floor(i/2))),-.05", turn: "0,0,floor(i/2)(1-2(i-2floor(i/2)))*-28", scale: "1-.42floor(i/2),(1-.55floor(i/2))(1-2(i-2floor(i/2))),1-.55floor(i/2)",
          fine: [36, 70], stuff: "skin", rough: 0.38, bump: 0.12,
        }),
      ...reef(4),
      shoal(5, 30, "hsv(46-10v,.95-.8S(9abs(v-.4)-.4)*S(1-9abs(v-.4)),1)", "-3.2+6.4R(i),.6+1.6R(3i),.2+3.4R(5i)"),
      bubbles(5),
    ],
  };
}

export function octopus() {
  const f = { parent: "octopus" };
  return {
    view: { size: 6.4, z: 0.95, yaw: 8, pitch: 20, zoom: 1, detail: "3" },
    vars: { b: [7, 2.5, 10, 0.05], h: [12, 0, 360, 1] },
    functions: [R, S,
      "G(q) = 1.12exp(-1.85q)", // an arm's distance from the middle of its curl
      "T(q) = .235(1-q)^.85 + .016", // how thick it is
      "Z(q) = -.62 + 1.12(1-S(1.7q))^2",
      "W(v) = sqrt(max(0,1-v^5))*(.45+.34exp(-((v-.68)/.24)^2)+.26exp(-(v/.13)^2))",
      "K(u,v) = .5 + .5sin(3u+2sin(5v))sin(7v+2sin(4u))",
    ].join("\n"),
    steps: [
      ["Fill the sea", "A huge ball seen from inside, lighter towards the top."],
      ["Shape the body", "One tube of changing width $W(v)$: the web, the neck with the eyes, then the big soft bag."],
      ["Curl an arm", "A spiral: the distance to its middle shrinks as $e^(-1.85v)$ while it turns through $b v$. Slide $b$ to curl it tighter."],
      ["Eight of them", "Copies $45°$ apart, each a little longer or shorter than the last."],
      ["Add the suckers", "Two rows on every arm, $44$ in each pair of rows, shrinking as the arm does. They can taste as well as grip."],
      ["Hide it in the reef", "An octopus changes colour to hide or to warn. Slide $h$, or press Run time and watch the pattern move."],
    ],
    nodes: [
      water(),
      group("octopus", "Octopus", 1, { move: "0,-.55,.05", turn: "0,0,-6", scale: "1.12,1.12,1.12" }),
      part("body", "Body", 1, "(W(v)cos(u)(1+.025sin(1.8t)S(3v-1))+.55v^2, .92W(v)sin(u)(1+.025sin(1.8t)S(3v-1))+.55v^2, .22+1.95v-.25v^2)",
        "hsv(h+16K(u,4v)+8sin(1.4t-6v),.86-.30K(u,4v),.50+.36K(u,4v)+.12v)", { ...f, fine: [120, 110], stuff: "skin", rough: 0.3, thin: 0.25, bump: 0.5 }),
      group("look", "Eyes", 1, { ...f, repeat: 2, move: "-.33+.70i,-.27,.98", turn: "0,0,-128+76i" }),
      part("lid", "Eyelid", 1, "(.19cos(u)sin(pi v)-.045, .20sin(u)sin(pi v), -.19cos(pi v))", "hsv(h+4,.82,.62)", { parent: "look", fine: [30, 24], stuff: "skin", rough: 0.35 }),
      eyeball("look", "mix(#ffd35a,#0a0808,S(9(1-((z/.30)^2+(y/.72)^2)))S(9x))", ".165"),
      group("arm", "Arms", 2, { ...f, repeat: 8, repeatFrom: 3, turn: "0,0,45i-112", scale: ".92+.16sin(3i),.92+.16sin(3i),1" }),
      part("limb", "Arm", 2, "(.16+1.42(G(v)+T(v)cos(u))sin(b v), 1.12-(G(v)+T(v)cos(u))cos(b v), Z(v)+T(v)sin(u))",
        "hsv(h+16K(u,9v)+8sin(1.4t+9v),.86-.30K(u,9v)-.35S(-sin(u)),.46+.36K(u,9v)+.30S(-sin(u)))", { parent: "arm", fine: [26, 190], stuff: "skin", rough: 0.3, thin: 0.2, bump: 0.4 }),
      part("sucker", "Suckers", 4, "((.55+.45cos(2pi v))cos(u), (.55+.45cos(2pi v))sin(u), .45sin(2pi v))", "hsv(h+350,.22+.25(1-v),1)", {
        parent: "arm", repeat: 44, fine: [14, 10], rough: 0.35, bump: 0,
        move: ".16+1.42(G(.08+.021i)+T(.08+.021i)(.72+.24(i-2floor(i/2))))sin(b(.08+.021i)),1.12-(G(.08+.021i)+T(.08+.021i)(.72+.24(i-2floor(i/2))))cos(b(.08+.021i)),Z(.08+.021i)+T(.08+.021i)(.70-.46(i-2floor(i/2)))",
        turn: "0,50+30(i-2floor(i/2)),57.3b(.08+.021i)-90", scale: ".25T(.08+.021i),.25T(.08+.021i),.25T(.08+.021i)",
      }),
      ...reef(5),
      shoal(5, 24, "hsv(205+20v,.85-.6S(-sin(u)),.95)", "-3.2+6.4R(i),1.0+1.4R(3i),1.4+2.2R(5i)"),
      bubbles(5),
    ],
  };
}

export function seahorse() {
  const f = { parent: "horse" };
  return {
    view: { size: 5.6, z: 1.75, yaw: 8, pitch: 7, zoom: 1, detail: "3" },
    vars: { b: [10.5, 4, 13, 0.05], h: [34, 0, 360, 1] },
    functions: [R, S,
      "X(v) = .25v^2*(3-2v) - .26sin(pi v)^2",
      "P(v) = .20 + .01v + .20sin(pi v^.85)^1.5",
      "G(q) = .62exp(-.155q)", // the tail: how far from the middle of its curl
      "J(q) = abs(sin(q))^3", // the bony rings
      "H(v) = (.095+.215exp(-((v-.24)/.15)^2)+.045v^9)*sqrt(max(0,1-(1-v)^14))*sqrt(max(0,1-v^40))",
    ].join("\n"),
    steps: [
      ["Fill the sea", "A huge ball seen from inside, lighter towards the top."],
      ["Shape the body", "$X(v)$ pushes the chest out and $P(v)$ is how wide it is. $abs(sin(13 pi v))^3$ makes the bony rings."],
      ["Curl the tail", "A spiral: its distance from the middle is $.62e^(-.155q)$ after a turn of $q$. Slide $b$ to let go of the coral."],
      ["Head and crown", "One tube, wide at the cheeks and narrow along the snout. A seahorse sucks its food in through it."],
      ["Fins and spines", "The fin on its back beats $35$ times a second. In a pair it is the father who carries the eggs."],
      ["Bring its mate", "The whole seahorse is repeated, smaller and facing the other way."],
      ["Build the reef", "Sponges, corals and grass, scattered by $R(i)$. Press Run time."],
    ],
    nodes: [
      water(),
      group("horse", "Seahorses", 1, { repeat: 2, repeatFrom: 5, move: "-.55+2.0i,-.7+.5i,-.1+.35i", scale: "1.12-1.82i,1.12-.42i,1.12-.42i" }),
      part("trunk", "Body", 1, "(X(v)+P(v)(1+.055J(13pi v)+.03cos(6u))cos(u), .80P(v)(1+.055J(13pi v)+.03cos(6u))sin(u), 2.80-1.70v)",
        "hsv(h+14cos(u)+10J(13pi v),.92-.42S(-cos(u))-.25J(13pi v),.72+.24J(13pi v)+.12S(-cos(u)))", { ...f, fine: [90, 170], stuff: "skin", rough: 0.35, bump: 0.15 }),
      part("tail", "Tail", 2, "(-.37+(G(b v)+.21exp(-2.2v)(1-v^9)(1+.06J(17pi v))cos(u))cos(b v), .80*.21exp(-2.2v)(1-v^9)(1+.06J(17pi v))sin(u), 1.10-(G(b v)+.21exp(-2.2v)(1-v^9)(1+.06J(17pi v))cos(u))sin(b v))",
        "hsv(h+14cos(u)+10J(17pi v)-10v,.92-.42S(-cos(u))-.25J(17pi v),.72+.24J(17pi v)+.12S(-cos(u)))", { ...f, fine: [40, 260], stuff: "skin", rough: 0.35, bump: 0.15 }),
      part("neck", "Neck", 3, "(-.02-.10v+(.205-.02v)cos(u), .80(.205-.02v)sin(u), 2.74+.50v)", "hsv(h+14cos(u)+10J(4pi v),.92-.25J(4pi v),.72+.24J(4pi v))", { ...f, fine: [40, 40], stuff: "skin", rough: 0.35, bump: 0.15 }),
      part("head", "Head", 3, "(.24-1.28v, .86H(v)cos(u), 3.36-.36v+H(v)sin(u))", "hsv(h+16v+8sin(30v)S(1-2v),.90-.35S(-sin(u)),.76+.20v)", { ...f, fine: [50, 90], stuff: "skin", rough: 0.35, bump: 0.12 }),
      group("look", "Eyes", 3, { ...f, repeat: 2, move: "-.09,.215-.43i,3.34", turn: "0,0,95-190i" }),
      { ...eyeball("look", "mix(mix(#fff1b8,#e2742a,S(20(x-.55))),#080606,S(30(x-.78)))", ".085"), stage: 3 },
      part("crown", "Crown", 3, "(.055(1-v)^.8*cos(u), .055(1-v)^.8*sin(u), .26v)", "hsv(h+10-34v,.85,.80+.15v)", { ...f, repeat: 6, move: ".06+.045sin(2.4i),.05cos(2.4i),3.52", turn: "30sin(2.4i+1.57)*-1,14+26sin(2.4i),0", fine: [12, 14], stuff: "skin", rough: 0.4 }),
      part("spine", "Spines", 4, "(.20v, .040(1-v)^.8*cos(u), .040(1-v)^.8*sin(u)+.05v^2)", "hsv(h-20v,.85,.80+.15v)", { ...f, repeat: 12, move: "X(.077i+.04)+.97P(.077i+.04),0,2.80-1.70(.077i+.04)", scale: ".55+.4sin(.29i),1,1", fine: [10, 10], stuff: "skin", rough: 0.4 }),
      part("back", "Back fin", 4, "(.50v(1-.35u^2), .035sin(16u+9t)v, .30u(.70+.50v)+.10v)", "hsv(h+22-10v,.75-.35v-.25abs(sin(16u)),1)", { ...f, range: across, move: ".34,0,1.62", fine: [80, 20], rough: 0.35, thin: 0.7, bump: 0 }),
      part("ear", "Side fins", 4, "(.26v(1-.3u^2), .10v+.025sin(9u+9t)v, .15u(.6+.6v))", "hsv(h+22-10v,.70-.35v-.25abs(sin(12u)),1)", { ...f, range: across, repeat: 2, move: ".12,.15-.30i,2.86", scale: "1,1-2i,1", fine: [44, 14], rough: 0.35, thin: 0.7, bump: 0 }),
      part("branch", "Coral branch", 6, "(-.37+.10sin(3v)+(.085+.10v)cos(u), -.42+1.7v+(.085+.10v)sin(u)v, 1.10-2.3v^2.4+(.085+.10v)sin(u)(1-.6v))", "hsv(344+10v,.72,.90-.35v+.06sin(60v)sin(9u))", { ...f, fine: [30, 80], rough: 0.8, bump: 1 }),
      ...reef(6),
      bubbles(6),
    ],
  };
}

export function manta() {
  const f = { parent: "ray" };
  return {
    view: { size: 6.3, z: 1.55, yaw: -24, pitch: 30, zoom: 1, detail: "3" },
    vars: { b: [0.75, 0, 1.2, 0.01], h: [214, 0, 360, 1] },
    functions: [R, S,
      "C(q) = .80max(0,1-abs(q)^1.15)^.90 + .012", // half the length of a slice of wing
      "A(q) = .10 + .95abs(q)^1.7", // how far that slice is swept back
      "T(q) = .15max(0,1-abs(q))^1.2 + .15exp(-(q/.17)^2) + .008",
      "F(u,v) = b abs(u)^1.6*(.35 + .85sin(1.3v - 1.5abs(u) + .5))",
      "M(u,v) = S(7(.16-abs(abs(u)-.27+.30v)))*S(4(v+.95))*S(5(.15-v))",
    ].join("\n"),
    steps: [
      ["Fill the sea", "A huge ball seen from inside, lighter towards the top."],
      ["One wing to the other", "$u$ runs from wing tip to wing tip. At each $u$ the slice is a flat ellipse of half length $C(u)$."],
      ["Beat the wings", "$F(u,t)$ lifts the tips most, and they follow a little behind the shoulders. Press Run time, or slide $b$."],
      ["Head and tail", "The two horns are fins. They roll out to steer food into the mouth."],
      ["Bring the others", "Three rays from one, each smaller and further away."],
      ["Fill the water", "Seventy small fish, in three shoals. $R(i)$ scatters each one in its own shoal."],
    ],
    nodes: [
      water(0, 6),
      group("ray", "Manta rays", 1, { repeat: 3, repeatFrom: 4, move: "0-2.1i(2-i)+.85i(i-1),-.7+2.1i,1.45+1.05i(2-i)+.05i(i-1)", turn: "10-14i,-8,-6+22i", scale: "1.08-.30i,1.08-.30i,1.08-.30i" }),
      part("wing", "Body and wings", 1, "(A(u)+C(u)cos(2pi v), 2.35u, F(u,t)+T(u)sin(2pi v)*(1-.35cos(2pi v)))",
        "hsv(h,(.80-.10abs(u))(1-M(u,cos(2pi v)))S(6sin(2pi v)+.8),(.26+.12abs(u)+.68M(u,cos(2pi v)))S(6sin(2pi v)+.8)+(1-S(6sin(2pi v)+.8))(.93-.55S(6(abs(u)-.72))))", { ...f, range: across, fine: [180, 110], stuff: "skin", rough: 0.34, bump: 0.08 }),
      part("horn", "Horn fins", 3, "(-.62v, (.03+.12(1-v^4)^.5)cos(u)*(1-.3v)-.10v^2, .045sin(u)-.10v^2)", "hsv(h,.78,.17+.10v)", { ...f, repeat: 2, move: "-.58,.27-.54i,.02", scale: "1,1-2i,1", fine: [30, 30], stuff: "skin", rough: 0.35 }),
      part("mouth", "Mouth", 3, ball, "hsv(h,.6,.05)", { ...f, move: "-.63,0,.00", scale: ".11,.21,.075", fine: [30, 20], rough: 0.8 }),
      group("look", "Eyes", 3, { ...f, repeat: 2, move: "-.55,.385-.77i,.03", turn: "0,0,110-220i" }),
      { ...eyeball("look", "mix(#8a7440,#050505,S(30(x-.6)))", ".065"), stage: 3 },
      part("tail", "Tail", 3, "(.80+2.0v, (.050(1-v)^.8+.006)cos(u)+.12v^2*sin(1.3t-2v), .02+(.050(1-v)^.8+.006)sin(u)+.10v^2*sin(1.3t-2.5v))", "hsv(h,.78,.16)", { ...f, fine: [14, 60], stuff: "skin", rough: 0.4 }),
      part("back", "Back fin", 3, "(.66+.28v+.17(1-v)cos(u), .03(1-v)sin(u), .13+.20v)", "hsv(h,.78,.18)", { ...f, fine: [20, 8], stuff: "skin", rough: 0.4 }),
      shoal(5, 70, "hsv(44+130R(floor(i/24))-8v,.85-.5S(-sin(u)),1)", "-3.6+7.2R(i),.7+3R(3i),-.9+1.5R(5i)+2.6floor(i/40)"),
      bubbles(5, 30),
    ],
  };
}

export function whale() {
  const f = { parent: "whale" };
  return {
    view: { size: 7.0, z: 1.55, yaw: 24, pitch: 17, zoom: 1, detail: "3" },
    vars: { b: [0.6, 0, 1.2, 0.01], h: [212, 0, 360, 1] },
    functions: [R, S,
      "H(v) = .74sin(pi v^.66)^.72*(1-.52v) + .055S(4v-2)",
      "Y(v) = .66sin(pi v^.62)^.70*(1-.62v) + .030S(4v-2)",
      "D(u,v) = b(.42u^2.4*sin(1.1v-2.4u+2.2)-.05sin(1.1v))", // the wave that swims through it
      "M(u,v) = S(3.2(-sin(u)-.16-.9S(1.6v-.62)))", // 1 on the pale underside
      "J(u,v) = M(u,v)*S(4-7.5v)*exp(-5abs(sin(13u)))", // the folds of the throat
    ].join("\n"),
    steps: [
      ["Fill the sea", "A huge ball seen from inside, lighter towards the top."],
      ["Shape the body", "$H(v)$ is half its height and $Y(v)$ half its width, from the nose at $v=0$ to the tail at $v=1$."],
      ["Fold the throat", "$sin(13u)$ makes the pleats. They stretch open when she takes a mouthful the size of a car."],
      ["Fins and flukes", "Her side fins are a third as long as she is. A whale's tail beats up and down, a fish's from side to side."],
      ["Eyes and bumps", "Each bump on her head holds one hair, so she can feel the water move."],
      ["Bring the calf", "The whole whale is repeated at $.42$ of the size. Press Run time and they swim."],
      ["Fill the water", "Sixty small fish and the bubbles of her breath. A humpback can hold it for half an hour."],
    ],
    nodes: [
      water(0, 4),
      group("whale", "Humpback whales", 1, { repeat: 2, repeatFrom: 5, move: "-.1+.75i,-.2-1.35i,1.85-1.75i", turn: "13,9,-8+4i", scale: "1.12-.65i,1.12-.65i,1.12-.65i" }),
      part("body", "Body", 1, "(4.7v-2.35, Y(v)cos(u), D(v,t)+.14v+H(v)(1-.03J(u,v))sin(u)*(1-.10S(sin(u))S(1-3v)))",
        "hsv(h-6M(u,v),.66-.56M(u,v)+.25J(u,v),(.25+.10S(sin(u))+.05sin(9u+8sin(6v)))(1-M(u,v))+M(u,v)(.93-.52J(u,v)))", { ...f, fine: [240, 170], stuff: "skin", rough: 0.36, bump: 0.12 }),
      part("fin", "Side fins", 3, "(.10v+.85v^1.6+(.13+.12sin(pi v^.7)+.012sin(34v)S(-9cos(u)))(1-v^5)^.6*cos(u), 1.62v, -.52v-.35b v^1.5*sin(1.1t+.6)+.055(1-.7v)sin(u))",
        "hsv(h,.60-.52S(-4sin(u)+.3+S(9v-7)),.28+.62S(-4sin(u)+.3+S(9v-7)))", { ...f, repeat: 2, move: "-1.05,.50-1.0i,-.22", scale: "1,1-2i,1", fine: [40, 90], stuff: "skin", rough: 0.36, bump: 0.1 }),
      part("fluke", "Tail flukes", 3, "(2.22+.62abs(u)^1.2+(.62-.16exp(-(u/.07)^2))(1-abs(u)^1.7)^.8*v, 1.12u, D(1,t)+.14+.05sin(2pi v)*(1-abs(u))+.40b(v+abs(u))*.5cos(1.1t-.2))",
        "hsv(h,.62-.35v^6,.24+.10v+.25v^8)", { ...f, range: across, fine: [90, 30], stuff: "skin", rough: 0.36 }),
      part("hump", "Back fin", 3, "(.92+.46v^1.4+.36(1-v)^.8*cos(u), .085(1-v)^.8*sin(u), D(.72,t)+.36+.36v)", "hsv(h,.62,.26)", { ...f, fine: [36, 24], stuff: "skin", rough: 0.36 }),
      group("look", "Eyes", 4, { ...f, repeat: 2, move: "-1.33,.555-1.11i,-.12", turn: "0,0,90-180i" }),
      { ...eyeball("look", "mix(#5b5142,#040404,S(9(x-.3)))", ".060"), stage: 4 },
      part("bump", "Bumps", 4, ball, "hsv(h,.45,.34+.2v)", { ...f, repeat: 34, move: "-2.35+4.7(.035+.0062i),Y(.035+.0062i)cos(1.57+1.15sin(2.4i)),.14(.035+.0062i)+.965H(.035+.0062i)sin(1.57+1.15sin(2.4i))", scale: ".034,.034,.028", fine: [14, 10], stuff: "skin", rough: 0.4 }),
      shoal(6, 60, "hsv(195+20v,.30,1)", "-3.4+6.8R(i),1.0+2.4R(3i),-1.2+4.8R(5i)"),
      bubbles(6, 30),
    ],
  };
}
