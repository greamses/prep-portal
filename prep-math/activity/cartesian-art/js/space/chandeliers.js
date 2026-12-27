/* Three chandeliers: crystal, brass with candles, and coloured glass. One arm, one string or one drop, and a
   rule that turns it round the middle. */
import { across, ball, group, part, R, S } from "./garden.js";
import { pipe, RING } from "./pipes.js";
const J = "J(i,k) = i - k floor(i/k)";
const gold = { stuff: "metal", metal: 1, rough: 0.24, glow: 0.14 }, glass = { rough: 0.05, thin: 0.6, glow: 0.2, bump: 0 }, clear = { ...glass, glow: 0.38 };
const chain = (from, count) => part("chain", "Chain", 0, "((.052+.016cos(2pi v))cos(u)*.62, .016sin(2pi v), (.080+.016cos(2pi v))sin(u))", "#c79a4a", { ...gold, repeat: count, move: `0,0,${from}+.105i`, turn: "0,0,90i", fine: [28, 10] });
const rose = (z) => part("rose", "Ceiling plate", 0, `(.62v(1+.05cos(12u)v^6)cos(u), .62v(1+.05cos(12u)v^6)sin(u), ${z}-.10(1-v^2)-.03cos(9v))`, "mix(#8a6428,#e0b765,.5+.5cos(12u))", { ...gold, fine: [140, 40] });
const flame = "(.058sin(pi v^.55)(1-.25v)cos(u)+.022v^2*sin(7t+2i), .058sin(pi v^.55)(1-.25v)sin(u)+.016v^2*cos(6t+3i), .25v+.02sin(9t+i)v^2)";
const fire = "mix(mix(#ffb13b,#fff3bf,S(3v)),#ff8a1f,S(5v-3.6))";

export function crystal() {
  return {
    view: { size: 6.4, z: 2.75, yaw: 0, pitch: -4, zoom: 1, detail: "3" },
    vars: { n: [28, 8, 36, 1], h: [205, 0, 360, 1] },
    functions: [R, S, J,
      "A(q) = 2pi q/n", // the angle of string q
      "X(p) = .20+1.62p^1.7", "Z(p) = 4.55-1.95p^.62", // a string from the crown to the big ring
      "B(p) = 1.82cos(1.5708p)^.85", "C(p) = 2.52-1.62sin(1.5708p)", // the bowl under it
      "F(u,v) = .5+.5sin(8u+3)sin(11v+2)", // the cut faces
    ].join("\n"),
    steps: [
      ["Hang the ring", "A gold ring $3.7$ wide hangs on a chain from the ceiling."],
      ["String the crystals", "Each string hangs from the crown to the ring. Bead $p$ is at $(X(p), Z(p))$. Slide $n$ for more strings."],
      ["Fill the bowl", "Under the ring the strings run in a quarter circle to one point."],
      ["Hang the drops", "Cut glass splits white light into colours, as a raindrop does in a rainbow."],
      ["Light the candles", "Twelve lights. Every crystal shows each of them again."],
    ],
    nodes: [
      chain(4.92, 8), rose(5.85),
      part("crown", "Crown", 0, "((.10+.20sin(pi v)^.8+.03cos(8u)sin(pi v))cos(u), (.10+.20sin(pi v)^.8+.03cos(8u)sin(pi v))sin(u), 4.45+.50v)", "mix(#8a6428,#f0cb7c,.5+.5cos(8u))", { ...gold, fine: [90, 40] }),
      part("ring", "Big ring", 0, "((1.86+.05cos(2pi v)+.012cos(48u))cos(u), (1.86+.05cos(2pi v)+.012cos(48u))sin(u), 2.55+.10sin(2pi v))", "mix(#8a6428,#f0cb7c,.5+.5cos(48u))", { ...gold, fine: [300, 18] }),
      part("ringb", "Small ring", 0, "((1.05+.035cos(2pi v))cos(u), (1.05+.035cos(2pi v))sin(u), 3.42+.06sin(2pi v))", "#d8ac58", { ...gold, fine: [160, 14] }),
      part("string", "Strings", 1, ball, "hsv(h+300F(u+i,v)*S(4R(i)-2.6),.05+.16F(u,v)+.30S(4R(i)-2.6),1-.10F(3u,2v))", { ...clear, repeat: "14n", move: "X((J(i,14)+.5)/14)cos(A(floor(i/14))),X((J(i,14)+.5)/14)sin(A(floor(i/14))),Z((J(i,14)+.5)/14)", scale: ".050+.022J(i,14)/14,.050+.022J(i,14)/14,.064+.022J(i,14)/14", fine: [8, 6] }),
      part("bowl", "Bowl", 2, ball, "hsv(h+300F(u+i,v)*S(4R(i)-2.6),.05+.16F(u,v)+.30S(4R(i)-2.6),1-.10F(3u,2v))", { ...clear, repeat: "15n", move: "B((J(i,15)+.4)/15.6)cos(A(floor(i/15)+.5)),B((J(i,15)+.4)/15.6)sin(A(floor(i/15)+.5)),C((J(i,15)+.4)/15.6)", scale: ".078-.034J(i,15)/15,.078-.034J(i,15)/15,.078-.030J(i,15)/15", fine: [8, 6] }),
      part("end", "Last crystal", 2, "(.17sin(pi v^1.5)(1+.06cos(8u))cos(u), .17sin(pi v^1.5)(1+.06cos(8u))sin(u), .92-.52v)", "hsv(h+60F(u,v),.10+.26F(u,v),1)", { ...clear, fine: [60, 30] }),
      part("drop", "Drops", 3, "(.060sin(pi v^1.7)(1+.10cos(6u))cos(u), .030sin(pi v^1.7)(1+.10cos(6u))sin(u), -.42v)", "hsv(h+300R(i)*S(3F(u,v)-1.7),.10+.42S(3F(u,v)-1.7),1)", { ...clear, repeat: 72, move: "1.90cos(.0872665i),1.90sin(.0872665i),2.46", turn: "0,0,5i+90", fine: [14, 14] }),
      part("dropb", "Upper drops", 3, "(.050sin(pi v^1.7)(1+.10cos(6u))cos(u), .026sin(pi v^1.7)(1+.10cos(6u))sin(u), -.34v)", "hsv(h+300R(i)*S(3F(u,v)-1.7),.10+.42S(3F(u,v)-1.7),1)", { ...clear, repeat: 40, move: "1.08cos(.15708i),1.08sin(.15708i),3.38", turn: "0,0,9i+90", fine: [14, 14] }),
      part("candle", "Candles", 4, "(.060cos(u)S(9-9v), .060sin(u)S(9-9v), .44v)", "#fff8e8", { repeat: 12, move: "2.02cos(.5236i),2.02sin(.5236i),2.66", fine: [20, 20], rough: 0.5, glow: 0.15 }),
      part("pan", "Candle cups", 4, "((.05+.12v)(1+.05cos(8u))cos(u), (.05+.12v)(1+.05cos(8u))sin(u), .10v^2)", "#e0b765", { ...gold, repeat: 12, move: "2.02cos(.5236i),2.02sin(.5236i),2.60", fine: [40, 12] }),
      part("flame", "Lights", 4, flame, fire, { repeat: 12, move: "2.02cos(.5236i),2.02sin(.5236i),3.10", glow: 1.3, rough: 1, bump: 0, fine: [16, 16] }),
      part("glow", "Light in the middle", 4, ball, "#fff0c8", { repeat: 3, move: "0,0,2.2+.55i", scale: ".16,.16,.16", glow: 1.2, rough: 1, bump: 0, fine: [24, 18] }),
    ],
  };
}

export function candelabra() {
  const arm = pipe([[0.18, 0, 0], [1.05, 0, -1.05], [2.05, 0, -0.35], [1.72, 0, 0.42]], "(.052+.016cos(3u)-.012v)");
  const curl = pipe([[0.75, 0, -0.42], [1.05, 0, 0.35], [0.45, 0, 0.5], [0.62, 0, 0.08]], "(.036-.024v)");
  return {
    view: { size: 6.2, z: 2.85, yaw: 8, pitch: 4, zoom: 1, detail: "3" },
    vars: { n: [8, 3, 12, 1], h: [40, 0, 360, 1] },
    functions: [...RING, R, S, J,
      "P(v) = .07+.30exp(-(11(v-.14))^2)+.12exp(-(17(v-.36))^2)+.17exp(-(13(v-.55))^2)+.08exp(-(20(v-.74))^2)+.10exp(-(16(v-.93))^2)", // the outline of the column
    ].join("\n"),
    steps: [
      ["Turn the column", "On a lathe, a shape is only its outline, $P(v)$. Each $e^{-x^2}$ in it is one bulge."],
      ["Bend one arm", "A curve with four points: down, out, and up again."],
      ["Repeat it", "Copy $i$ is turned $360° i/n$. Slide $n$. The upper ring has the same arms, smaller and turned half a step."],
      ["Set the candles", "A cup to catch the wax under each one."],
      ["Light them", "Press Run time. Two sines with different speeds make each flame flicker in its own way."],
    ],
    nodes: [
      chain(4.72, 10), rose(5.86),
      part("column", "Column", 0, "(P(v)cos(u), P(v)sin(u), .95+3.75v)", "hsv(h,.62,.80+.10sin(60v))", { ...gold, fine: [80, 220] }),
      part("ball", "Last drop", 0, ball, "hsv(h,.62,.86)", { ...gold, move: "0,0,.84", scale: ".11,.11,.16", fine: [40, 30] }),
      group("low", "Lower arms", 1, { repeat: "n", repeatFrom: 2, move: "0,0,2.10", turn: "0,0,360i/n+12" }),
      group("high", "Upper arms", 2, { repeat: "n", repeatFrom: 2, move: "0,0,3.42", turn: "0,0,360(i+.5)/n+12", scale: ".62,.62,.62" }),
      ...[["low", 1], ["high", 2]].flatMap(([g, s]) => [
        part(g + "arm", "Arm", s, arm, "hsv(h,.62,.86)", { ...gold, parent: g, fine: [30, 90] }),
        part(g + "curl", "Curl", s, curl, "hsv(h,.62,.86)", { ...gold, parent: g, fine: [20, 50] }),
        part(g + "leaf", "Leaf", s, "(.42v, .13sin(pi v^.7)u, .16v-.30v^2+.10u^2)", "hsv(h+2,.62,.88-.25exp(-14abs(u)))", { ...gold, parent: g, range: across, repeat: 2, move: "1.0+.45i,0,-.56+.12i", turn: "0,-30-50i,0", fine: [16, 24] }),
        part(g + "pan", "Cup", 3, "((.06+.21v)(1+.06cos(10u)v)cos(u), (.06+.21v)(1+.06cos(10u)v)sin(u), .13v^2.4)", "hsv(h,.62,.86)", { ...gold, parent: g, move: "1.72,0,.40", fine: [60, 20] }),
        part(g + "candle", "Candle", 3, "((.072+.010exp(-(6(v-.9))^2)sin(5u))cos(u)S(14-14v), (.072+.010exp(-(6(v-.9))^2)sin(5u))sin(u)S(14-14v), .62v-.02S(20v-19))", "mix(#f6ead0,#fffaf0,v)", { parent: g, move: "1.72,0,.44", fine: [30, 30], rough: 0.5, glow: 0.1 }),
      ]),
      part("flame", "Flames", 4, flame, fire, { repeat: "2n", move: "1.72(1-.38floor(i/n))cos(2pi(i+.5floor(i/n))/n+.2094),1.72(1-.38floor(i/n))sin(2pi(i+.5floor(i/n))/n+.2094),3.15+.92floor(i/n)", scale: "1.25-.4floor(i/n),1.25-.4floor(i/n),1.35-.4floor(i/n)", glow: 1.3, rough: 1, bump: 0, fine: [16, 18] }),
    ],
  };
}

export function glassgarden() {
  const swirl = "(.55+.45sin(3u+26v))";
  const arm = pipe([[0.14, 0, 0], [0.75, 0, -1.25], [2.25, 0, -1.0], [1.85, 0, 0.28]], "(.075+.014cos(6u+30v)-.018v)");
  const horn = pipe([[0.1, 0, 0.05], [0.95, 0, 0.15], [1.15, 0, 1.25], [0.45, 0, 1.12]], "(.070(1.0001-v)^.6)");
  return {
    view: { size: 6.4, z: 2.75, yaw: 6, pitch: 3, zoom: 1, detail: "3" },
    vars: { n: [10, 4, 14, 1], h: [330, 0, 360, 1], k: [300, 0, 360, 1] },
    functions: [...RING, R, S, J,
      "P(v) = .09+.24sin(pi S(3.2v))^2+.16sin(pi S(3.2v-1.1))^2+.20sin(pi S(3.2v-2.2))^2",
      "B(v) = .05+.13v+.16v^4", // a bell
    ].join("\n"),
    steps: [
      ["Blow the column", "Three bubbles of glass, one over the other, with coloured threads wound round them."],
      ["Pull the arms", "Hot glass is soft like honey. In $sin(3u + 26v)$ the stripes turn as they go along."],
      ["Go round the rainbow", "Arm $i$ has the hue $h + k i/n$. Slide $k$ to $0$ and all arms are the same colour."],
      ["Open the flowers", "A bell on every arm, with a light inside. Its edge is a wave, $cos(6u)$."],
      ["Curls, leaves and drops", "Chandeliers like this have been made on the island of Murano, near Venice, for about $300$ years."],
    ],
    nodes: [
      chain(4.75, 10), rose(5.86),
      part("column", "Column", 0, "(P(v)(1+.05cos(8u+9v))cos(u), P(v)(1+.05cos(8u+9v))sin(u), 1.35+3.4v)", "hsv(h+k v+30cos(8u+9v),.62+.2cos(8u+9v),1)", { ...glass, fine: [120, 160] }),
      part("arm", "Arms", 1, arm, `hsv(h+k i/n,.80${swirl},1-.12${swirl})`, { ...glass, repeat: "n", repeatFrom: 2, move: "0,0,2.35", turn: "0,0,360i/n", fine: [30, 90] }),
      group("bloom", "Flowers", 3, { repeat: "n", move: "1.85cos(2pi i/n),1.85sin(2pi i/n),2.60", turn: "0,0,360i/n" }),
      part("dish", "Dishes", 3, "((.05+.27v)(1+.07cos(9u)v^2)cos(u), (.05+.27v)(1+.07cos(9u)v^2)sin(u), .10v^2+.03cos(9u)v^3)", "hsv(h+170+9v,.45v^2+.05,1)", { ...glass, parent: "bloom", fine: [70, 16] }),
      part("bell", "Bells", 3, "(B(v)(1+.09cos(6u)v^5)cos(u), B(v)(1+.09cos(6u)v^5)sin(u), .04+.60v+.04cos(6u)v^5)", "hsv(h+24+14cos(6u)v,.12+.66v^2.2,1)", { ...glass, thin: 0.8, glow: 0.35, parent: "bloom", fine: [80, 36] }),
      part("light", "Lights", 3, ball, "#fff1c4", { parent: "bloom", move: "0,0,.46", scale: ".085,.085,.13", glow: 1.3, rough: 1, bump: 0, fine: [20, 16] }),
      part("horn", "Curls", 4, horn, `hsv(h+k i/9+60,.72${swirl},1)`, { ...glass, repeat: 9, move: "0,0,3.25", turn: "0,0,40i+18", fine: [24, 60] }),
      part("leaf", "Glass leaves", 4, "(1.15v, .22sin(pi v^.72)^.8*u, .85v-.62v^2+.10u^2+.012cos(30u))", "hsv(h+190-40v+k i/24,.66-.4v+.18cos(30u),1)", { ...glass, range: across, repeat: 16, move: "0,0,3.85-1.62J(i,2)", turn: "0,-20+34J(i,2),22.5i", fine: [40, 30] }),
      part("drop", "Drops", 4, "(.075sin(pi v^1.9)(1+.08cos(5u+7v))cos(u), .075sin(pi v^1.9)(1+.08cos(5u+7v))sin(u), -.34v)", "hsv(h+k J(i,n)/n+30,.15+.70v,1)", { ...glass, repeat: "3n", move: "(1.00+.36floor(i/n))cos(2pi J(i,n)/n),(1.00+.36floor(i/n))sin(2pi J(i,n)/n),1.43+.02floor(i/n)+.07floor(i/n)^2", fine: [24, 22] }),
      part("bulb", "Last bubble", 0, "((.03+.25sin(pi v^.8)^1.2)(1+.05cos(8u+7v))cos(u), (.03+.25sin(pi v^.8)^1.2)(1+.05cos(8u+7v))sin(u), 1.42-.85v)", "hsv(h+30cos(8u+7v)+40v,.60+.2cos(8u+7v),1)", { ...glass, fine: [100, 50] }),
    ],
  };
}
