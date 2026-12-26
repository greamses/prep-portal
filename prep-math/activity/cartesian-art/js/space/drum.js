/* A Yoruba talking drum lying on a woven mat. The cords from skin to skin are pinched at the waist by b:
   squeezing them pulls the skins tight, and the note climbs. In the drum's own space its axis is z and up is y.
   F is the radius of the wood at height q, C the radius of the cords, and R turns i into a number from 0 to 1. */
const turn = ["0", "2pi", "0", "1"];
const group = (id, name, stage, more) => ({ id, name, stage, ...more });
const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, range: turn, ...more });
const BRASS = { metal: 1, rough: 0.24, bump: 0.04 };
const HIDE = { stuff: "leather", rough: 0.6, bump: 0.5 };

export function drum() {
  const d = { parent: "drum" };
  const ends = [["front", "Front", 1], ["back", "Back", -1]];
  const nodes = [
    group("drum", "Drum", 0, { move: "0,.35,1.34", turn: "90,0,38" }),
    // ── the wood ──
    part("shell", "Carved shell", 0, "(F(3.2v-1.6)cos(u), F(3.2v-1.6)sin(u), 3.2v-1.6)",
      "mix(#3a1d0e,#8a4e24,.5+.32sin(9v+7sin(u)+3sin(2u+9v))+.18sin(31u+6sin(9v)))", { ...d, fine: [140, 90], rough: 0.5, bump: 0.25 }),
    part("rings", "Carved rings", 0, "((F(.26M(i)(1+floor(i/2)))+.018+.026cos(2pi v))cos(u), (F(.26M(i)(1+floor(i/2)))+.018+.026cos(2pi v))sin(u), .26M(i)(1+floor(i/2))+.026sin(2pi v))",
      "mix(#2a140a,#6e3c1b,.5+.5cos(2pi v))", { ...d, strands: 6, fine: [90, 10], rough: 0.5 }),
    // ── the skins ──
    ...ends.flatMap(([id, name, k]) => [
      part(id + "skin", name + " skin", 1, `(1.17v cos(u), 1.17v sin(u), ${k}*(1.64-.05v^8${k > 0 ? "+.035(1-v^2)cos(7v)W(t)" : ""}))`,
        "mix(mix(#a87a45,#ecd3a0,E(.62+.22sin(3x+2sin(2y))sin(3y+sin(4x))+.10sin(9x+3sin(5y))sin(8y))),#7a5230,E(.9v^12+.5exp(-((x-.12)^2+(y-.1)^2)/.12)*sign(z)))",
        { ...d, fine: [120, 50], rough: 0.45, bump: 0.06, thin: 0.25 }),
      part(id + "hoop", name + " hoop", 1, `((1.19+.062cos(2pi v)(1+.05sin(60u)))cos(u), (1.19+.062cos(2pi v)(1+.05sin(60u)))sin(u), ${k}*(1.57+.066sin(2pi v)(1+.05sin(60u))))`,
        "mix(#4a2a15,#9a6a3c,.5+.5sin(60u))", { ...d, ...HIDE, fine: [360, 18] }),
      part(id + "fold", name + " skin, folded over", 1, `((1.155+.035v+.012sin(23u)v)cos(u), (1.155+.035v+.012sin(23u)v)sin(u), ${k}*(1.52-(.20+.035sin(17u)+.02sin(41u))v))`,
        "mix(#c9a878,#7b5531,v)", { ...d, fine: [240, 10], rough: 0.8, bump: 0.5 }),
      part(id + "hair", name + " goat hair", 1,
        `((1.2+.05v+.05R(3i)v)cos(2.4i)+.0022(1-v)cos(u), (1.2+.05v+.05R(3i)v)sin(2.4i)-.05v^2, ${k}*(1.36-.05R(i)-(.05+.09R(5i))v)+.0022(1-v)sin(u))`,
        "mix(#5a4029,#d9c6a2,R(7i))", { ...d, strands: 2400, fine: [3, 4], stuff: "hair", rough: 0.6 }),
    ]),
    // ── cords, laced up and down ──
    part("cords", "Tension cords", 2,
      "((C(3.04v-1.52)+.021cos(u))cos(L(i,v))-.021sin(u)sin(L(i,v)), (C(3.04v-1.52)+.021cos(u))sin(L(i,v))+.021sin(u)cos(L(i,v)), 3.04v-1.52)",
      "mix(#4b2c16,#c08d55,.5+.5sin(2u+260v)*.8)", { ...d, strands: 64, fine: [9, 60], rough: 0.6, bump: 0 }),
    part("loops", "Lacing at the hoops", 2,
      "((1.2+.085cos(u)+.018cos(2pi v)cos(u))cos(L(floor(i/2),.5)), (1.2+.085cos(u)+.018cos(2pi v)cos(u))sin(L(floor(i/2),.5))+.018sin(2pi v)cos(L(floor(i/2),.5)), M(i)(1.56+.095sin(u)+.018cos(2pi v)sin(u)))",
      "mix(#4b2c16,#b27e48,.5+.5sin(14u))", { ...d, strands: 128, fine: [18, 8], rough: 0.6, bump: 0 }),
    part("belt", "Waist strap", 2, "((C(.17(2v-1))+.03+.022sqrt(max(0,1-(2v-1)^10)))cos(u), (C(.17(2v-1))+.03+.022sqrt(max(0,1-(2v-1)^10)))sin(u), .17(2v-1)+.01sin(5u))",
      "mix(#7a1420,#e0a92c,E(4sin(16v*pi)-1))", { ...d, stuff: "cloth", rough: 0.9, bump: 0.4, fine: [150, 40] }),

    // ── brass bells, hanging whichever way the drum is turned ──
    group("bells", "Brass bells", 3, { ...d, repeat: 15, repeatFrom: 3, move: "1.27cos(.2243(i-7)+1.5708),1.27sin(.2243(i-7)+1.5708)-.02,1.60" }),
    part("bell", "Bell", 3, "(.088sin(pi v)^.9*cos(u)(1+.05G((v-.5)/.05)), -.12-.092cos(pi v), .088sin(pi v)^.9*sin(u)(1+.05G((v-.5)/.05)))",
      "mix(#e2b04e,#2a1a08,E(3-60abs(x)-40max(0,y+.13)))", { parent: "bells", ...BRASS, fine: [48, 40] }),
    part("bellring", "Bell ring", 3, "((.036+.008cos(2pi v))cos(u), (.036+.008cos(2pi v))sin(u), .008sin(2pi v))", "#d8a545", { parent: "bells", ...BRASS, fine: [28, 10] }),

    // ── the curved beater ──
    group("beater", "Beater", 4, { move: "-1.55,-1.75,.09", turn: "0,0,-8" }),
    part("stick", "Curved stick", 4, "(2.3v-1.1, .62E(1.6v-.6)^2.2+(.052-.012v)cos(u), .02+.34E(1.6v-.6)^2.6+(.052-.012v)sin(u))",
      "mix(#4a2812,#9c6433,.5+.5sin(60v+3sin(u)))", { parent: "beater", fine: [24, 70], rough: 0.4, bump: 0.2 }),
    part("grip", "Leather grip", 4, "(.75v-1.12, (.066+.006abs(sin(44v+u/2)))cos(u), .02+(.066+.006abs(sin(44v+u/2)))sin(u))", "mix(#2c160b,#7a4522,abs(sin(44v+u/2)))",
      { parent: "beater", ...HIDE, fine: [24, 160] }),
    part("tip", "Beating end", 4, "(1.2+.085sin(pi v)^.7*cos(u), .66-.10cos(pi v)*1.2, .385-.10cos(pi v)*.9+.07sin(pi v)^.7*sin(u))", "mix(#5c3318,#a8703c,v)", { parent: "beater", ...HIDE, fine: [40, 24] }),

    // ── shoulder strap of woven cloth ──
    part("sash", "Aso oke strap", 5,
      "(1.62+.95cos(5.1v+.6)+.17(2u-1)cos(5.1v+.6), -1.1+.62sin(5.1v+.6)+.17(2u-1)sin(5.1v+.6), .045+.02sin(17v)+.012sin(9u)+.10G((v-.97)/.05))",
      "mix(mix(#7a1420,#e0a92c,E(5sin(7pi u)-2.2)),#1d2f6b,E(6cos(2pi u)-4.6))", { range: ["0", "1", "0", "1"], stuff: "cloth", rough: 0.85, bump: 0.5, fine: [40, 160] }),
    part("tassel", "Strap fringe", 5,
      "(1.62+.95cos(M(i)*2.55+3.15)+.17(2R(i)-1)cos(M(i)*2.55+3.15)-M(i)*.2v*sin(M(i)*2.55+3.15)+.03v*sin(9i)+.004cos(u), -1.1+.62sin(M(i)*2.55+3.15)+.17(2R(i)-1)sin(M(i)*2.55+3.15)+M(i)*.2v*cos(M(i)*2.55+3.15)+.004sin(u), .05+.02R(3i))",
      "mix(#7a1420,#e0a92c,E(4R(5i)-1.5))", { strands: 260, fine: [4, 5], rough: 0.8 }),

    // ── the mat: over, under, over ──
    part("mat", "Woven mat", 6, "(3.3u, 2.35v-.1, .014sin(66u)sin(47v))",
      "mix(mix(#94713f,#cbb07a,.5+.5sin(66u)sin(47v)),mix(#7a2a1a,#2d2a55,E(9(abs(v)-.78))),E(8sin(19v)-6.2))", { range: ["-1", "1", "-1", "1"], fine: [420, 300], rough: 0.85, bump: 0.3 }),
    part("fringe", "Mat fringe", 6, "(M(i)(3.29+.2v+.06R(5i)v), 2.35(2R(i)-1)-.1+.05v sin(7i)+.006cos(u), .012+.01R(3i)+.006sin(u))", "mix(#a87f42,#e6cd95,R(9i))", { strands: 700, fine: [4, 4], rough: 0.9 }),
  ];
  return {
    view: { size: 5.9, z: 0.95, yaw: 4, pitch: 25, zoom: 1, detail: "3" },
    vars: { b: [0.35, 0, 1, 0.01] },
    functions: [
      "R(q) = sin(3.88322q + 1)*4375.8 - floor(sin(3.88322q + 1)*4375.8)",
      "E(q) = max(0, min(1, q))",
      "G(q) = exp(-q^2)",
      "M(q) = 1 - 2(q - 2floor(q/2))",
      "F(q) = .34 + .78(abs(q)/1.6)^1.7",
      "C(q) = 1.215 - (.10 + .52b)(1 - (q/1.52)^2)",
      "L(q,v) = 2pi/64*(q + .5 + M(q)(v - .5))",
      "W(q) = sin(2pi(3 + 4b)q)exp(-2.2(q - 2floor(q/2)))",
    ].join("\n"),
    views: [[4.6, 1.2, 22], [4.6, 1.2, 22], [4.6, 1.2, 22], [3.6, 1.6, 20], [5.2, 0.9, 30], [5.4, 0.9, 30], [5.9, 0.95, 25]],
    steps: [
      ["Carve the wood", "$F$ gives the radius at each height. It is thin in the middle and wide at both ends, like an hourglass."],
      ["Stretch the skins", "A disc at each end. $W(t)$ makes the front skin tremble when time runs."],
      ["Lace the cords", "$64$ cords run from skin to skin. Slide $b$ to squeeze them in. The skins pull tight and the note climbs."],
      ["Hang the bells", "One brass bell, repeated $15$ times round the hoop."],
      ["Bend the beater", "A straight stick with a power of $v$ added, so only its end curves up."],
      ["Weave the strap", "The stripes are sine waves across the cloth."],
      ["Roll out the mat", "$\\sin(66u)\\sin(47v)$ goes over and under. Now press Run time, then squeeze."],
    ],
    nodes,
  };
}
