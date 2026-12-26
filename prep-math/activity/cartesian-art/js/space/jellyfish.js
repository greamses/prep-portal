/* A sea nettle drifting in deep water. Its bell squeezes and lets go when time runs: P is how far it is
   squeezed, B the radius of the bell and C its height, from the crown (q = 0) to the rim (q = 1).
   R turns i into a number from 0 to 1. */
const turn = ["0", "2pi", "0", "1"];
const group = (id, name, stage, more) => ({ id, name, stage, ...more });
const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, range: turn, ...more });
const j = { parent: "jelly", stuff: "jelly", rough: 0.3, bump: 0 };
const ball = (r) => `(${r}cos(u)sin(pi v), ${r}sin(u)sin(pi v), -${r}cos(pi v))`;

export function jellyfish() {
  const arm = (side) => // a ribbon that hangs, sways, and frills towards its two edges
    `(.16+.10sin(5v+${side}-1.1t)v+X(v)u*cos(4v+${side})+.16abs(u)^2*sqrt(1-v)sin(46v+3u+${side}), .30v*sin(3.4v+${side}-.9t)+X(v)u*sin(4v+${side})+.16abs(u)^2*sqrt(1-v)cos(41v+${side}), .55-4.9v+.05abs(u)^2*sin(52v)-.25P(t-.3)(1-v))`;
  const nodes = [
    part("sea", "Deep water", 0, ball(""), "hsv(218-26E(2.6v-.8),.97-.42E(3v-1.35)^2,.085+.66E(2.4v-.60)^1.6+.17E(3v-.95)^2*sin(21u+3v+2sin(8u))sin(47u+5v))",
      { move: "0,0,-1.6", scale: "13,13,13", stuff: "water", fine: [160, 120] }),
    group("jelly", "Jellyfish", 1, { repeat: 3, repeatFrom: 7, move: ".1-2.9sign(i)+4.5E(i-1),3.2i,1.0sign(i)-.1-3.0E(i-1)", turn: "7-9i,-8+11i,50i", scale: "1-.55sign(i)-.05i,1-.55sign(i)-.05i,1-.55sign(i)-.05i" }),

    // ── inside the bell ──
    part("canals", "Canals", 2, "(.955B(.06+.94v,t)cos(2pi i/64+.01cos(u)), .955B(.06+.94v,t)sin(2pi i/64+.01cos(u)), .955C(.06+.94v,t)-.03+.006sin(u))",
      "hsv(h+12,.45,1)", { ...j, strands: 64, fine: [5, 30], alpha: 0.4, glow: 0.2 }),
    part("stomach", "Stomach", 2, "((.40+.17cos(4u)+(.10+.03sin(24u))cos(2pi v))cos(u), (.40+.17cos(4u)+(.10+.03sin(24u))cos(2pi v))sin(u), .52+.12P(t)+.11sin(2pi v)+.03sin(31u))",
      "hsv(h-6,.5,1)", { ...j, alpha: 0.62, glow: 0.35, fine: [260, 24] }),

    // ── the bell: a thin skin inside, a thicker one outside ──
    part("under", "Inner skin", 1, "(.93B(v,t)cos(u), .93B(v,t)sin(u), .92C(v,t)-.05)", "hsv(h+8-14v,.62,.95)", { ...j, alpha: 0.26, glow: 0.12, fine: [120, 50] }),
    part("bell", "Bell", 1, "(B(v,t)(1+.012cos(32u)v^6)cos(u), B(v,t)(1+.012cos(32u)v^6)sin(u), C(v,t)-.07abs(sin(16u))v^24)",
      "hsv(h+14-20v-(36-20v)N(u,v),.42+.36v+(.50-.36v)N(u,v),1-.5N(u,v))", { ...j, alpha: 0.5, glow: 0.18, fine: [320, 70] }),
    part("spots", "Pale spots", 2, "(1.006B(R(i)^.6,t)cos(2.4i)+(.004+.006R(3i)^2)cos(u)sin(pi v), 1.006B(R(i)^.6,t)sin(2.4i)+(.004+.006R(3i)^2)sin(u)sin(pi v), 1.006C(R(i)^.6,t)-(.004+.006R(3i)^2)cos(pi v))",
      "hsv(h+20,.18,1)", { ...j, strands: 1400, fine: [6, 4], alpha: 0.5, glow: 0.25 }),
    part("rim", "Rim", 2, "((B(1,t)+.022cos(2pi v))cos(u), (B(1,t)+.022cos(2pi v))sin(u), C(1,t)-.07abs(sin(16u))+.022sin(2pi v))", "hsv(h-14,.8,.95)", { ...j, alpha: 0.6, glow: 0.25, fine: [320, 10] }),

    // ── the frilled arms ──
    part("arms", "Frilled arms", 3, arm("0"), "hsv(h+10-10v-4abs(u)^3,.16+.31v+.13abs(u)^3,1)", { ...j, repeat: 4, repeatFrom: 3, turn: "0,0,90i+20", range: ["-1", "1", "0", "1"], alpha: 0.42, glow: 0.3, fine: [22, 420] }),
    part("veils", "Inner frills", 3, arm("2"), "hsv(h+16-16v,.10+.40v,1)", { ...j, repeat: 4, repeatFrom: 3, turn: "0,0,90i+65", scale: ".8,.8,.86", range: ["-1", "1", "0", "1"], alpha: 0.4, glow: 0.35, fine: [22, 420] }),

    // ── the long stinging threads ──
    part("threads", "Tentacles", 4,
      "((.985B(1,t)-.25v+.35sin(i)v)cos(2pi i/32)+.30v*sin(5v+R(i)*6.3-1.3t)+.10v*sin(13v+3i-2t)+(.011-.007v)cos(u), (.985B(1,t)-.25v+.35sin(i)v)sin(2pi i/32)+.30v*cos(4.4v+R(3i)*6.3-1.1t)+(.011-.007v)sin(u), C(1,t)-.04-(4.6+2.2R(5i))v)",
      "hsv(h-14+14v,.72-.35v,1)", { ...j, strands: 32, fine: [7, 90], alpha: 0.7, glow: 0.25 }),

    // ── the water has life in it ──
    part("snow", "Drifting specks", 6, "(12(R(i)-.5)+.15sin(.4t+i)+(.005+.014R(7i)^4)cos(u)sin(pi v), 10(R(1.7i+.2)-.5)+(.005+.014R(7i)^4)sin(u)sin(pi v), 11R(2.9i+.5)-7.1+.12sin(.3t+2i)-(.005+.014R(7i)^4)cos(pi v))",
      "hsv(195,.25,1)", { stuff: "jelly", strands: 700, fine: [6, 5], alpha: 0.5, glow: 0.2, rough: 1, bump: 0 }),
  ];
  return {
    view: { size: 9, z: -1.75, yaw: 14, pitch: 5, zoom: 1, detail: "3" },
    vars: { b: [0, 0, 1, 0.01], h: [28, 0, 360, 1] },
    functions: [
      "R(q) = sin(3.88322q + 1)*4375.8 - floor(sin(3.88322q + 1)*4375.8)",
      "E(q) = max(0, min(1, q))",
      "M(q) = 1 - 2(q - 2floor(q/2))",
      "P(q) = b + (1 - b)(.5 - .5cos(2.2q))^2*.9",
      "B(q,w) = 1.5sin(1.92q)(1 - .30P(w - .25q)q^2)",
      "C(q,w) = (1.02 + .30P(w))cos(1.92q)",
      "N(q,w) = E(E(5cos(16q) - 2.6 - 1.4w)E(5w - 1.6) + .55E(8w - 7.3))",
      "X(q) = .50q^.35*(1 - q)^.8*(1 + .25sin(9q)) + .02",
    ].join("\n"),
    views: [[9, -1.75, 5], [3.9, 0.35, 8], [3.9, 0.35, 8], [7.6, -1.5, 5], [9, -1.75, 5], [3.9, 0.35, 8], [9, -1.75, 5], [10.5, -1.2, 5]],
    steps: [
      ["Fill the sea", "A huge ball seen from inside. Its colour gets lighter as $z$ grows, the way daylight sinks into water."],
      ["Blow the bell", "$B$ is the radius and $C$ the height. Together they draw a dome that curls in at the rim."],
      ["Light the inside", "$64$ canals run from the crown to the rim. The stomach is a ring whose radius follows $\\cos(4u)$, so it has four loops."],
      ["Frill the arms", "A flat ribbon. The wave $\\sin(46v)$ is multiplied by $u^2$, so it is still in the middle and wild at the edges."],
      ["Hang the threads", "$32$ tentacles sway on two sine waves, each starting at its own moment."],
      ["Make it swim", "Slide $b$ to squeeze the bell. Slide $h$ to change its colour."],
      ["Scatter the specks", "$R(i)$ drops $700$ specks anywhere in the water."],
      ["Bring friends", "The whole jellyfish is repeated $3$ times. Now press Run time."],
    ],
    nodes,
  };
}
