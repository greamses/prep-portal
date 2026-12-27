/* A human eye, 6 mm to a unit: globe 24 mm across, cornea of radius 7.8 mm. The x axis is the line of
   sight. Every part is turned round it, and u is the angle: a wedge of 2 x c/2 degrees about u = 0,
   the side that faces the reader, is left out of the walls when the reader turns the cross section on. */
const cut = ["c pi/360", "2pi - c pi/360", "0", "1"], round = ["0", "2pi", "0", "1"];
const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, parent: "eye", range: round, bump: 0, rough: 0.35, ...more });
/** Along the line of sight, out from it, and round it. */
const ring = (x, r, u = "u") => `(${x}, Y(${r},${u}), Z(${r},${u}))`;
/** A place on the inside of the back wall, a and b being angles from the middle of the retina. */
const wall = (a, b, r) => `(-(${r})cos(G(${a},${b})), (${r})L(${a},${b})(.2955(${b})-.9553(${a})), (${r})L(${a},${b})(.2955(${a})+.9553(${b})))`;

export function eye() {
  const label = (id, text, stage, at, dx, dy, near, from, about) => ({ id: "l" + id, text, stage, at, dx, dy, near, from, about, parent: "eye", behind: true, size: "s", color: "#2d70b3" });
  // what is seen from inside, and what only from outside
  const inside = (...a) => ({ ...label(...a), room: true }), outside = (...a) => ({ ...label(...a), room: false });
  const front = [74, 8], side = [30, 14];
  return {
    view: { size: 7, z: 2.4, yaw: 42, pitch: 12, zoom: 1, detail: "3" },
    vars: { c: [0, 0, 180, 1], p: [0.4, 0.2, 0.7, 0.01], f: [0, 0, 1, 0.01], h: [24, 0, 360, 1] },
    cut: "c",
    // in through the pupil, a little beside the middle ray, to stand behind the lens
    room: { middle: [-0.3, -0.13, 2.45], reach: 1.2, stop: 1.08, door: { yaw: 90, pitch: 0 }, tint: "#2a0f0a" },
    functions: [
      "S(q) = max(0, min(1, q))",
      "Y(r,u) = -r cos(u+.3)", "Z(r,u) = r sin(u+.3)", // across and up, at angle u round the line of sight
      "T(v) = .5 + 2.6416v", // from the edge of the cornea to the back of the eye
      "B(i) = c pi/360 + i(2pi - c pi/180)", // the two edges of the opening
      "G(p,q) = sqrt(p^2+q^2) + .0001",
      "L(p,q) = sin(G(p,q))/G(p,q)",
      "A(i) = .2 + .2i", // the way each vessel leaves the nerve
      "J(i) = .7 + .3cos(pi i)", // every other one is thin
      "P(i,v) = -.12 - 1.35v sin(A(i)) - .35v(1-v) + .03v sin(11v+2i)",
      "H(i,v) = .30 + 1.35v cos(A(i)) + .03v cos(9v+i)",
      "W(i) = max(.00001, S(4(min(pi/4+i pi/2, 7pi/4-i pi/2) - c pi/360)))", // a muscle in the opening steps aside
      "K(v) = S((v-.45)/.55)",
      "F(x,k) = k min(1, 1-(1.18-x)/(2.94-1.3f))", // how far a ray is from the middle
    ].join("\n"),
    steps: [
      ["Shape the ball", "The white of the eye is a sphere, $24$ mm across. Here one step on the axes is $6$ mm. The clear cornea is part of a smaller sphere, so it bulges in front."],
      ["Colour the iris", "A flat ring with a hole of radius $p$: the pupil. In bright light $p$ is small. Slide $h$ to change the colour."],
      ["Look inside", "Zoom in to go through the pupil and stand in the eye. The wall round you is the retina, which catches the light. Behind it are the dark choroid and the white sclera."],
      ["Hang the lens", "$72$ fine threads hold the lens in the ring of the ciliary muscle. When the muscle tightens, $f$ grows and the lens gets thicker."],
      ["Join it to the brain", "The optic nerve carries the picture away. The muscles outside turn the eye. Four are shown."],
      ["Let the light in", "Five rays from far away are bent by the cornea and the lens, and meet on the retina. Slide $f$: a thick lens brings them together too soon."],
    ],
    // size, middle, turn, zoom, and the label looked at from inside, from how far
    views: [[7, 2.4, 42, 1], [7, 2.4, 66, 1.3], [7, 2.4, 30, 1.7, "lretina", 1.5], [7, 2.4, 34, 1.9, "llens", 1.1], [7, 2.4, 24, 1], [7, 2.4, 22, 1.45, "lfovea", 1.9]],
    nodes: [
      { id: "eye", name: "Eye", stage: 0, move: "0,0,2.4" },
      part("sclera", "Sclera", 0, ring("2cos(T(v))", "2sin(T(v))"), "mix(#fbf8f1,#d2503f,.75S(1-14abs(sin(5u+1.2sin(5v)+.5sin(13v))))S(1.6v)S(1.5-1.5v)+.12v)", { range: cut, fine: [220, 120], rough: 0.18 }),
      part("cornea", "Cornea", 0, ring(".884+1.3cos(.85v)", "1.3sin(.85v)"), "#dff1f7", { range: cut, stuff: "jelly", alpha: 0.13, rough: 0.04, fine: [120, 40] }),
      part("iris", "Iris", 1, ring("1.62-.10v", "p+(1.0-p)v"), "hsv(h+9sin(23u), .72-.25exp(-(9(v-.22))^2), (.24+.34abs(sin(58u+.5sin(9v)))+.20abs(sin(23u+2v))+.25exp(-(9(v-.22))^2))(1-.8v^7)(1-.7exp(-30v)))", { range: cut, fine: [420, 60], rough: 0.4 }),
      part("behind", "Back of the iris", 1, ring("1.57-.10v", "p+(1.0-p)v"), "#24110d", { range: cut, fine: [120, 8], rough: 0.8 }),
      part("pupil", "Pupil", 1, ring("1.56", "1.02p v*max(.002,S(1-c/20))"), "#050506", { fine: [60, 4], rough: 0.2 }),
      part("daylight", "Light from outside", 2, ring("1.46", "(p+.03)v"), "#e9f6ff", { fine: [60, 4], glow: 0.7, rough: 1 }),
      part("retina", "Retina", 2, ring("1.76cos(.72+2.4216v)", "1.76sin(.72+2.4216v)"), "mix(mix(#54241a,#e27a48,S(14(v-.17))),#8f2d14,.75exp(-(15(1-v))^2)+.10sin(31u)sin(40v)+.16(1-v))", { range: cut, fine: [180, 110], rough: 0.3 }),
      part("layers", "Three layers", 2, ring("(1.76+.24u)cos(T(v))", "(1.76+.24u)sin(T(v))", "B(i)"), "mix(mix(#f2a56e,#5e1714,S(60(u-.30))),#f6f1e7,S(60(u-.52)))", { repeat: 2, range: ["0", "1", "0", "1"], fine: [60, 100], rough: 0.5 }),
      part("rim", "Cut edge of the cornea", 2, ring(".884+(1.3-.1u S(c))cos(.85v)", "(1.3-.1u S(c))sin(.85v)", "B(i)"), "#b9dbe6", { repeat: 2, range: ["0", "1", "0", "1"], fine: [6, 40], rough: 0.2 }),
      part("disc", "Blind spot", 2, wall("-.12+.088v cos(u)", ".30+.095v sin(u)", "1.75"), "mix(#fff0c4,#f0b878,v^3)", { fine: [48, 12], rough: 0.4 }),
      part("vessel", "Blood vessels", 2, wall("P(i,v)+.026J(i)(1-.75v)cos(u)", "H(i,v)", "1.752+.022J(i)(1-.75v)sin(u)"), "mix(#c8281e,#7a1226,2(i/4-floor(i/4)))", { repeat: 13, fine: [10, 70], rough: 0.25 }),
      part("ciliary", "Ciliary body", 3, ring("1.28+.19cos(2pi v)", "1.07+.14sin(2pi v)(1+.22cos(60u))"), "mix(#4d1f19,#a34a3a,.5+.5cos(60u))", { range: cut, fine: [480, 20], rough: 0.4 }),
      part("muscle", "Ciliary muscle", 3, ring("1.28+.19v cos(u)", "1.07+.14v sin(u)", "B(i)"), "mix(#c9655a,#9c3f36,.5+.3sin(15u+7v)+.2sin(6u-9v))", { repeat: 2, fine: [40, 20], rough: 0.4 }),
      part("thread", "Threads of the lens", 3, ring("1.18-.05f+(.10+.05f)v+.006cos(u)", ".752-.05f+(.20+.05f)v", "c pi/360+(i+.5)/72*(2pi-c pi/180)+.008sin(u)"), "#fdfaf0", { repeat: 72, fine: [5, 3], rough: 0.4 }),
      part("lens", "Lens", 3, ring("1.18-.05f-(.33+.09f)cos(pi v)", "(.76-.05f)sin(pi v)"), "#f7edc6", { stuff: "jelly", alpha: 0.48, rough: 0.05, fine: [90, 50] }),
      part("nerve", "Optic nerve", 4, "(-1.72-1.9v, Y(.55+.22v,1.95)+(.25+.07(1-v)^6)cos(u), Z(.55+.22v,1.95)+(.25+.07(1-v)^6)sin(u))", "mix(#f3dfae,#d9ae6c,.5+.5sin(11u+2v))", { fine: [66, 50], rough: 0.5 }),
      part("bundle", "Nerve fibres", 4, "(-3.62, Y(.77,1.95)+.25v cos(u), Z(.77,1.95)+.25v sin(u))", "mix(mix(#fff0cd,#d99a58,S(3sin(12u)sin(22v)+.3)),#c3271f,S(9(.2-v)))", { fine: [100, 40], rough: 0.5 }),
      part("rectus", "Eye muscles", 4, "((2.05cos(.95+.95S(2.2v)))(1-K(v))-4.1K(v), Y((2.05sin(.95+.95S(2.2v)))(1-K(v))+.42K(v)+W(i)(.03+.12sin(pi v))S(30v)^.5*sin(u)-.25(W(i)(.80-.60v)cos(u))^2,pi/4+i pi/2)+Y(W(i)(.80-.60v)S(30v)^.5*cos(u),3pi/4+i pi/2), Z((2.05sin(.95+.95S(2.2v)))(1-K(v))+.42K(v)+W(i)(.03+.12sin(pi v))S(30v)^.5*sin(u)-.25(W(i)(.80-.60v)cos(u))^2,pi/4+i pi/2)+Z(W(i)(.80-.60v)S(30v)^.5*cos(u),3pi/4+i pi/2))",
        "mix(#f1ddcb,mix(#8e2620,#cf5a4c,.5+.5sin(16u+3sin(5v))),S(9(v-.13)))", { repeat: 4, fine: [90, 70], rough: 0.45 }),
      part("ray", "Rays of light", 5, "(4.4-6.16v, Y(F(4.4-6.16v,.4p(i-2))+.007cos(u),pi/2)+.007sin(u), Z(F(4.4-6.16v,.4p(i-2))+.007cos(u),pi/2))", "#ffcf33", { repeat: 5, fine: [8, 90], glow: 0.6, rough: 1 }),
    ],
    labels: [
      outside("cornea", "Cornea", 0, "2.1, Y(.45,2), Z(.45,2)", 64, -84, 2, front, "The clear window at the front. It is about 11.7 mm across and half a millimetre thick. It does about two thirds of the bending of light. It has no blood vessels, so it stays clear."),
      outside("sclera", "Sclera", 0, "2cos(1.5), Y(2sin(1.5),1.7), Z(2sin(1.5),1.7)", 10, -44, 1.7, side, "The tough white wall. It keeps the shape of the eye, and the muscles pull on it."),
      outside("iris", "Iris", 1, "1.57, Y(.75,2.2), Z(.75,2.2)", 84, -10, 2.4, front, "The coloured ring. Its muscles make the pupil wider in the dark and smaller in bright light."),
      outside("pupil", "Pupil", 1, "1.58, Y(.1,2.6), Z(.1,2.6)", 92, 16, 2.8, front, "Not a thing but a hole. It looks black because most of the light that goes in does not come out again."),
      inside("retina", "Retina", 2, wall("-.85", "-.55", "1.74").slice(1, -1), -84, 44, 2, side, "The inner layer that catches light. Its rods work in dim light, and its cones see colour. They turn light into nerve signals."),
      inside("choroid", "Choroid", 2, wall("1.1", ".9", "1.75").slice(1, -1), -34, -50, 3.6, side, "The dark layer behind the retina. Its blood vessels feed the retina, and its colour stops light from bouncing about inside."),
      inside("fovea", "Yellow spot", 2, "-1.75, Y(.06,2.6), Z(.06,2.6)", -92, 6, 3.4, side, "The macula. The fovea, at its middle, is packed with cones, so you see most sharply with it. You are reading with it now."),
      inside("disc", "Blind spot", 2, wall("-.12", ".30", "1.74").slice(1, -1), -88, -30, 3.8, side, "Where the nerve leaves the eye. There are no rods or cones here, so this place sees nothing. Your brain fills the gap."),
      inside("humour", "Vitreous humour", 2, "-.2, Y(.35,3.1), Z(.35,3.1)", 0, 34, 1.9, side, "A clear jelly fills this space and keeps the eye round. You are standing in it. It is left out here so that you can see."),
      outside("aqueous", "Aqueous humour", 2, "1.86, Y(.3,4.4), Z(.3,4.4)", 88, 54, 3, side, "A thin clear liquid between the cornea and the lens. It feeds both of them, for they have no blood of their own."),
      inside("lens", "Lens", 3, "1.2, Y(.35,3.1), Z(.35,3.1)", 62, 84, 3.2, side, "About 9 mm across and 4 mm thick. It changes shape to focus: thin for far things, thick for near ones. Slide f and watch the rays."),
      inside("vessel", "Blood vessels", 2, wall("-.75", ".95", "1.72").slice(1, -1), 60, -40, 3, side, "They spread from the blind spot and feed the retina. This is the only place where a doctor can see your blood vessels without a cut."),
      inside("ciliary", "Ciliary body", 3, "1.28, Y(1.07,1.6), Z(1.07,1.6)", 46, -64, 3.6, side, "A ring of muscle. When it tightens, the ring gets smaller, the threads go slack and the lens becomes thicker."),
      inside("thread", "Suspensory ligaments", 3, "1.2, Y(.82,4.5), Z(.82,4.5)", 46, 70, 4.4, side, "The fine threads that hold the lens. When the muscle rests they are tight and pull the lens thin."),
      outside("nerve", "Optic nerve", 4, "-2.9, Y(.69,1.95), Z(.69,1.95)+.18", -30, -52, 1.9, side, "About a million nerve fibres that carry what the retina sees to the brain."),
      outside("rectus", "Eye muscles", 4, "2.2cos(1.6), Y(2.2sin(1.6),2.356), Z(2.2sin(1.6),2.356)", 30, -60, 1.5, side, "Six muscles turn each eye. The four straight ones are shown here."),
    ],
  };
}
