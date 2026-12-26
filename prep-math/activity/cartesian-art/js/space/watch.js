/* An open pocket watch that runs. Metal, enamel, leather and rubies, all from equations.
   Local frame: the crown is at +x, twelve o'clock at +y, and the watch lies on the table. */
const turn = ["0", "2pi", "0", "1"];
const gold = "#efbd76", brass = "#dfb672", steel = "#c4c8cf", blued = "#2c4a9c", ruby = "#a01233", ink = "#17171c";
const GOLD = { metal: 1, rough: 0.2, bump: 0.02 }, BRASS = { metal: 1, rough: 0.3, bump: 0.05 }, STEEL = { metal: 1, rough: 0.24, bump: 0.03 };
const BLUED = { metal: 0.95, rough: 0.2, bump: 0.02 }, GEM = { rough: 0.05, bump: 0, glow: 0.12 };
const n4 = (x) => String(+x.toFixed(4)), add = (x) => (!+n4(x) ? "" : x < 0 ? "-" + n4(-x) : "+" + n4(x));
const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq: eq.replaceAll("+-", "-"), color, range: turn, ...more });
const group = (id, name, stage, more = {}) => ({ id, name, stage, ...more });

/** A ring with bevelled edges: r from a to b, z from c to d. */
const ring = (a, b, c, d) => {
  const r = `(${n4((a + b) / 2)}+${n4((b - a) / 2)}S(cos(2pi v)))`;
  return `(${r}cos(u), ${r}sin(u), ${n4((c + d) / 2)}+${n4((d - c) / 2)}S(sin(2pi v)))`;
};
/** The same ring with N teeth of height h outside, turned by w. */
const gear = (a, R, N, h, thick, w, phase = 0) => {
  const r = `(${n4((a + R) / 2)}+${n4((R - a) / 2)}S(cos(2pi v))+${n4(h)}max(0,S(cos(2pi v)))H(${N}u${add(phase)}))`;
  return `(${r}cos(u+${w}), ${r}sin(u+${w}), ${n4(thick)}S(sin(2pi v)))`;
};
/** A flat spoke from a to b, w0 wide at the hub and w1 at the rim, turned by w. */
const spoke = (a, b, w0, w1, thick, w) => {
  const p = `${n4(a)}+${n4(b - a)}v`, q = `(${n4(w0)}${add(w1 - w0)}v)S(cos(u))`;
  return `(A(${p},${q},${w}), B(${p},${q},${w}), ${n4(thick)}S(sin(u)))`;
};
/** A flat tongue with a round tip, along x. */
const tongue = (L, w0, w1, thick) =>
  `(${n4(L)}v, (${n4(w0)}${add(w1 - w0)}v)sqrt(max(0,1-max(0,(v-${n4(1 - w1 / L)})/${n4(w1 / L)})^2-max(0,1-v/${n4(w0 / L)})^2))S(cos(u)), ${n4(thick)}S(sin(u)))`;

const functions = [
  // a soft square wave: S rounds an edge, H cuts a tooth
  "S(q) = max(-1,min(1,1.4q))",
  "H(q) = max(-1,min(1,1.9cos(q)))",
  // turn the point (p,q) by the angle w
  "A(p,q,w) = p cos(w) - q sin(w)",
  "B(p,q,w) = p sin(w) + q cos(w)",
  // the tick: waits, then jumps to the next whole number
  "J(q) = floor(q) + min(1,7(q-floor(q)))",
  "G(q) = exp(-q^2)",
  // overlapping circles brushed on a plate
  "D(p,q) = sqrt((p-floor(p)-.5)^2 + (q-floor(q)-.5)^2)",
];

const deg = 180 / Math.PI, at = (r, a) => [r * Math.cos(a / deg), r * Math.sin(a / deg)];
// teeth of a wheel at angle a to its neighbour's centre must meet the neighbour's gaps
const mesh = (N1, p1, a, N2) => Math.PI - (N1 * a) / deg - p1 - N2 * (a / deg + Math.PI);

export function watch() {
  const w = { parent: "watch" }, nodes = [];
  const tick = "J(2t)";
  const put = (...n) => nodes.push(...n);

  put(part("pad", "Leather pad", 0, "((3.72+.10cos(2pi v))cos(u)*min(1,3v), (3.72+.10cos(2pi v))sin(u)*min(1,3v), -.12+.12sin(2pi min(1,max(.25,v))))", "mix(#3b2115,#5a3423,.5+.5sin(1.4x+2sin(1.1y))sin(1.7y+sin(1.2x)))", { fine: [200, 80], stuff: "leather", rough: 0.6, bump: 1.1 }));
  put(part("stitch", "Stitches", 0, "(.055cos(u)sin(pi v), .016sin(u)sin(pi v), .016cos(pi v))", "#d9c39a", { repeat: 150, move: "3.52cos(2pi i/150),3.52sin(2pi i/150),.004", turn: "0,0,2.4i+90", fine: [10, 10], stuff: "cloth", rough: 0.9 }));

  put(group("watch", "Pocket watch", 1, { move: "-.1,.42,.02", turn: "0,0,-20" }));
  put(part("body", "Case", 1, "((1.62+.23v+.32sin(pi v)^.45)cos(u), (1.62+.23v+.32sin(pi v)^.45)sin(u), .80v)", gold, { ...w, ...GOLD, fine: [200, 60] }));
  put(part("coin", "Coin edge", 1, "((2.082+.016H(180u)sin(pi v)^.4+.02sin(pi v))cos(u), (2.082+.016H(180u)sin(pi v)^.4+.02sin(pi v))sin(u), .30+.22v)", gold, { ...w, ...GOLD, fine: [1440, 12] }));
  put(part("bezel", "Bezel", 1, "((1.90+.115cos(2pi v)+.02cos(6pi v))cos(u), (1.90+.115cos(2pi v)+.02cos(6pi v))sin(u), .80+.085sin(2pi v)+.012sin(6pi v))", gold, { ...w, ...GOLD, fine: [240, 48] }));

  put(part("plate", "Main plate", 2, "(1.82v cos(u), 1.82v sin(u), .28)",
    "mix(#b08a4e,#ecca90,.45+.18sin(44D(6.5x,6.5y))*G(1.5D(6.5x,6.5y))+.34cos(2atan((6.5y-floor(6.5y)-.5)/(6.5x-floor(6.5x)-.49))))", { ...w, ...BRASS, rough: 0.38, fine: [120, 30] }));
  put(part("wall", "Inner wall", 2, "(1.40cos(u), 1.40sin(u), .28+.42v)", brass, { ...w, ...BRASS, fine: [160, 4] }));

  // ── the train: each wheel drives the small pinion of the next ──
  const barrel = at(0.7, 140), third = at(0.58, 20), esc = [third[0] + 0.45 * Math.cos(-72 / deg), third[1] + 0.45 * Math.sin(-72 / deg)], bal = [-0.16, -0.76];
  // 84:14, 72:12 and 60:10 teeth: each pinion turns 6 times as fast as the wheel that drives it
  const spin = { barrel: ".00097" + tick, centre: "-.00582" + tick, third: ".0349" + tick, escape: "-.2094" + tick, balance: "2.3sin(2pi t)" };
  const spot = ([x, y], z) => `${n4(x)},${n4(y)},${n4(z)}`;
  const screw = (id, x, y, z, r = 0.06, a = 30, color = blued) => {
    put(group(id, "Screw", 4, { ...w, move: `${n4(x)},${n4(y)},${n4(z)}`, turn: `0,0,${a}`, scale: `${r},${r},${r}` }));
    put(part(id + "head", "Screw head", 4, "(cos(u)min(1,1.25v), sin(u)min(1,1.25v), .45-.45max(0,(v-.72)/.28)^2-.30U(cos(u)v,sin(u)v))".replace("U(cos(u)v,sin(u)v)", "G(max(0,(abs(v sin(u))-.10)/.03))"), color, { parent: id, ...(color === blued ? BLUED : STEEL), fine: [96, 60] }));
  };
  const jewel = (id, x, y, z, r = 0.075, more = w) => {
    put(part(id, "Ruby", 4, "(cos(u)sin(pi v), sin(u)sin(pi v), .42cos(pi v)-.55G(2.857sin(pi v)))", ruby, { ...more, ...GEM, move: `${n4(x)},${n4(y)},${n4(z)}`, scale: `${n4(r)},${n4(r)},${n4(r)}`, fine: [40, 40] }));
    put(part(id + "set", "Gold setting", 4, ring(1.0, 1.42, -0.25, 0.3), gold, { ...more, ...GOLD, move: `${n4(x)},${n4(y)},${n4(z)}`, scale: `${n4(r)},${n4(r)},${n4(r)}`, fine: [48, 24] }));
  };

  put(group("barrel", "Barrel", 3, { ...w, move: spot(barrel, 0.36) }));
  put(part("barrelteeth", "Barrel teeth", 3, gear(0.5, 0.57, 84, 0.018, 0.035, spin.barrel), brass, { parent: "barrel", ...BRASS, fine: [1344, 24] }));
  put(part("drum", "Barrel lid", 3, "(.53v cos(u), .53v sin(u), .09-.05max(0,(v-.9)/.1)^2)", "mix(#c39d60,#f2d49c,.5+.28sin(90v)+.22cos(2u+6v))", { parent: "barrel", ...BRASS, fine: [120, 40] }));
  put(part("ratchet", "Ratchet wheel", 3, "((.05+.31v+.022v^30 sin(52u))cos(u+" + spin.barrel + "), (.05+.31v+.022v^30 sin(52u))sin(u+" + spin.barrel + "), .125-.02max(0,(v-.9)/.1)^2)", "mix(#8f959e,#eef0f3,.5+.45sin(9u+22v))", { parent: "barrel", ...STEEL, fine: [624, 40] }));
  put(part("ratchetedge", "Ratchet edge", 3, "((.36+.022sin(52u))cos(u+" + spin.barrel + "), (.36+.022sin(52u))sin(u+" + spin.barrel + "), .08+.026v)", steel, { parent: "barrel", ...STEEL, fine: [624, 3] }));

  const wheel = (id, name, c, z, R, N, h, thick, sw, color, spokes, phase = 0) => {
    put(group(id, name, 3, { ...w, move: spot(c, z) }));
    put(part(id + "rim", name + ", rim", 3, gear(R * 0.82, R - h, N, h, thick, sw, phase), color, { parent: id, ...BRASS, fine: [N * 14, 24] }));
    put(part(id + "spoke", name + ", spokes", 3, spoke(0.05, R * 0.84, R * 0.10, R * 0.055, thick * 0.85, sw), color, { parent: id, ...BRASS, repeat: spokes, turn: `0,0,${n4(360 / spokes)}i`, fine: [24, 8] }));
    put(part(id + "hub", name + ", hub", 3, ring(0.001, R * 0.2, -thick * 1.3, thick * 1.3), color, { parent: id, ...BRASS, fine: [48, 20] }));
  };
  const pinion = (id, c, z, R, N, tall, sw, phase) => put(part(id, "Pinion", 3, gear(0.01, R, N, R * 0.18, tall, sw, phase), steel, { ...w, ...STEEL, move: spot(c, z), fine: [N * 16, 24] }));

  wheel("centre", "Centre wheel", [0, 0], 0.5, 0.49, 72, 0.016, 0.02, spin.centre, brass, 5);
  pinion("centrepinion", [0, 0], 0.38, 0.12, 14, 0.05, spin.centre, mesh(84, 0, -40, 14));
  wheel("third", "Third wheel", third, 0.42, 0.37, 60, 0.015, 0.018, spin.third, brass, 5);
  pinion("thirdpinion", third, 0.5, 0.085, 12, 0.035, spin.third, mesh(72, 0, 20, 12));
  // the escape wheel has slanted, pointed teeth
  put(group("escape", "Escape wheel", 3, { ...w, move: spot(esc, 0.5) }));
  put(part("escaperim", "Escape wheel, teeth", 3, "((.155+.02S(cos(2pi v))+.052max(0,S(cos(2pi v)))(1-T(15u/6.2832))^2)cos(u+Q), (.155+.02S(cos(2pi v))+.052max(0,S(cos(2pi v)))(1-T(15u/6.2832))^2)sin(u+Q), .014S(sin(2pi v)))".replaceAll("+Q", "+" + spin.escape).replaceAll("T(15u/6.2832)", "(15u/6.2832-floor(15u/6.2832))"), steel, { parent: "escape", ...STEEL, fine: [480, 20] }));
  put(part("escapespoke", "Escape wheel, spokes", 3, spoke(0.02, 0.15, 0.022, 0.014, 0.012, spin.escape), steel, { parent: "escape", ...STEEL, repeat: 4, turn: "0,0,90i", fine: [20, 6] }));
  pinion("escapepinion", esc, 0.43, 0.075, 10, 0.03, spin.escape, mesh(60, 0, -72, 10));

  // ── the balance and its breathing spring ──
  put(group("balance", "Balance", 5, { ...w, move: spot(bal, 0.56) }));
  put(part("balancerim", "Balance rim", 5, ring(0.44, 0.5, -0.03, 0.03).replaceAll("s(u)", `s(u+${spin.balance})`).replaceAll("sin(u)", `sin(u+${spin.balance})`), gold, { parent: "balance", ...GOLD, fine: [140, 24] }));
  put(part("balancearm", "Balance arms", 5, spoke(0, 0.45, 0.045, 0.03, 0.018, spin.balance), gold, { parent: "balance", ...GOLD, repeat: 3, turn: "0,0,120i", fine: [20, 8] }));
  put(part("balancescrew", "Timing screws", 5, "(A(.505+.045v,.022cos(u)min(1,8(1-v)),X), B(.505+.045v,.022cos(u)min(1,8(1-v)),X), .022sin(u)min(1,8(1-v)))".replaceAll("X", spin.balance), gold, { parent: "balance", ...GOLD, repeat: 14, turn: "0,0,360i/14+13", fine: [16, 8] }));
  put(part("spring", "Hairspring", 5, "((.07+.0098u/2+.0035cos(2pi v))cos(u+.045sin(2pi t)(46-u)), (.07+.0098u/2+.0035cos(2pi v))sin(u+.045sin(2pi t)(46-u)), -.055+.013sin(2pi v))", "#4967b8", { parent: "balance", ...BLUED, range: ["0", "46", "0", "1"], fine: [900, 8] }));
  // the fork that joins the balance to the escape wheel
  const fa = Math.atan2(bal[1] - esc[1], bal[0] - esc[0]) * deg, fx = esc[0] + 0.27 * Math.cos(fa / deg), fy = esc[1] + 0.27 * Math.sin(fa / deg);
  put(group("fork", "Pallet fork", 5, { ...w, move: `${n4(fx)},${n4(fy)},.5`, turn: `0,0,${n4(fa)}` }));
  const rock = ".09sin(2pi t)";
  put(part("forklever", "Lever", 5, spoke(-0.02, 0.30, 0.03, 0.013, 0.014, rock), steel, { parent: "fork", ...STEEL, fine: [20, 8] }));
  put(part("forkarm", "Pallet arms", 5, "(A(-.02-.13v^2,(2i-1)*.17v+.018S(cos(u)),X), B(-.02-.13v^2,(2i-1)*.17v+.018S(cos(u)),X), .014S(sin(u)))".replaceAll("X", rock), steel, { parent: "fork", ...STEEL, strands: 2, fine: [20, 12] }));
  put(part("forkstone", "Pallet stones", 5, "(A(-.17+.04cos(u)sin(pi v),(2i-1)*.175+.014sin(u)sin(pi v),X), B(-.17+.04cos(u)sin(pi v),(2i-1)*.175+.014sin(u)sin(pi v),X), .022cos(pi v))".replaceAll("X", rock), ruby, { parent: "fork", ...GEM, strands: 2, fine: [16, 12] }));

  // ── bridges, screws and rubies ──
  const stripes = "mix(#8b919b,#eceef2,.5+.42sin(26x+15y)+.10sin(110x-190y))";
  put(part("bridge", "Bridge", 4, "((1.195+.185S(cos(2pi v))U)cos(1.55u+.02), (1.195+.185S(cos(2pi v))U)sin(1.55u+.02), .52+.035S(sin(2pi v)))".replaceAll("U)", "sqrt(max(0,1-(2u-1)^14)))"), stripes, { ...w, ...STEEL, rough: 0.3, range: ["0", "1", "0", "1"], fine: [160, 32] }));
  const cock = (id, name, from, to, w0, w1, z, stage = 4) => {
    const L = Math.hypot(to[0] - from[0], to[1] - from[1]) + w1, a = Math.atan2(to[1] - from[1], to[0] - from[0]) * deg;
    put(part(id, name, stage, tongue(L, w0, w1, 0.028), stripes, { ...w, ...STEEL, rough: 0.3, move: `${n4(from[0])},${n4(from[1])},${n4(z)}`, turn: `0,0,${n4(a)}`, fine: [32, 80] }));
  };
  cock("thirdcock", "Third wheel bridge", at(1.2, 36), third, 0.17, 0.11, 0.56);
  cock("escapecock", "Escape wheel bridge", at(1.38, -22), esc, 0.15, 0.09, 0.57);
  cock("balancecock", "Balance bridge", at(1.38, -118), bal, 0.24, 0.13, 0.66, 5);
  screw("s0", ...at(1.13, 34), 0.59, 0.065, 100);
  screw("s1", ...at(1.2, 12), 0.545, 0.075, 20); screw("s2", ...at(1.2, 80), 0.545, 0.075, 75); screw("s3", ...at(1.27, -21), 0.59, 0.05, 50);
  screw("s4", ...at(1.24, -114), 0.68, 0.062, 110); screw("s5", ...barrel, 0.48, 0.12, 40); screw("s6", ...at(1.27, 200), 0.29, 0.06, 5); screw("s7", ...at(1.27, 232), 0.29, 0.06, 65); screw("s8", ...at(1.29, -62), 0.29, 0.055, 140);
  jewel("j1", ...third, 0.59, 0.06); jewel("j2", ...esc, 0.6, 0.048); jewel("j3", ...bal, 0.695, 0.07); jewel("j4", ...at(1.02, 218), 0.29, 0.06); jewel("j5", ...at(0.55, -112), 0.29, 0.055);

  // ── the enamel dial ──
  put(part("dial", "Enamel dial", 6, "((1.37+.44v)cos(u), (1.37+.44v)sin(u), .72+.012sin(pi v)^.3)",
    `mix(#f4efe2,${ink},max(max(G((v-.765)/.008),G((v-.845)/.008)),max(U(.765,v)G((30u/pi-floor(30u/pi+.5))/.045),U(.765,v)G((6u/pi-floor(6u/pi+.5))/.022))))`.replaceAll(/U\((\.\d+),v\)/g, "max(0,sign(v-$1)sign(.845-v))"), { ...w, rough: 0.14, bump: 0, fine: [240, 24] }));
  put(part("dialrim", "Dial edge", 6, ring(1.34, 1.385, 0.66, 0.735), gold, { ...w, ...GOLD, fine: [200, 24] }));
  const NUM = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"], slab = "(u, v, 0)", flat = { range: ["-1", "1", "-1", "1"], fine: [2, 2], rough: 0.3, bump: 0 };
  NUM.forEach((text, k) => {
    const id = "n" + k, wide = { I: 0.052, V: 0.125, X: 0.125 }, all = [...text].reduce((s, c) => s + wide[c], 0);
    put(group(id, "Numeral " + text, 6, { ...w, move: `${n4(1.545 * Math.sin((k * 30) / deg))},${n4(1.545 * Math.cos((k * 30) / deg))},.737`, turn: `0,0,${-30 * k}` }));
    let x = -all / 2; const thick = [], thin = [];
    for (const c of text) {
      const m = x + wide[c] / 2; x += wide[c];
      if (c === "I") thick.push([m, 0]);
      if (c === "V") thick.push([m - 0.026, 13]), thin.push([m + 0.026, -13]);
      if (c === "X") thick.push([m, 20]), thin.push([m, -20]);
    }
    thick.concat(thin).forEach(([m, a], j) => put(part(`${id}s${j}`, "Stroke", 6, slab, ink, { parent: id, ...flat, move: `${n4(m)},0,${n4(0.0004 * j)}`, turn: `0,0,${a}`, scale: `${j < thick.length ? 0.0155 : 0.0055},.108,1` })));
    put(part(id + "serif", "Serifs", 6, slab, ink, { parent: id, ...flat, repeat: 2, move: "0,-.108+.216i,.002", scale: `${n4(all / 2 - 0.004)},.0055,1` }));
  });

  // ── the hands, set by h ──
  const hand = (id, name, L, wd, z, angle) => {
    put(group(id, name, 7, { ...w, move: `0,0,${z}`, turn: `0,0,${angle}` }));
    put(part(id + "bar", name, 7, `(${n4(L)}v, (${n4(wd)}(1-.72v)+.0012)S(cos(u)), .011S(sin(u)))`, blued, { parent: id, ...BLUED, fine: [16, 30] }));
    put(part(id + "moon", name + ", ring", 7, `(${n4(L * 0.74)}+(${n4(wd * 1.75)}+${n4(wd * 0.5)}cos(2pi v))cos(u), (${n4(wd * 1.75)}+${n4(wd * 0.5)}cos(2pi v))sin(u), .014sin(2pi v))`, blued, { parent: id, ...BLUED, fine: [48, 16] }));
    put(part(id + "boss", name + ", centre", 7, ring(0.01, wd * 2.1, -0.014, 0.014), blued, { parent: id, ...BLUED, fine: [48, 20] }));
  };
  hand("hour", "Hour hand", 1.12, 0.042, 0.79, "90-30h");
  hand("minute", "Minute hand", 1.66, 0.034, 0.83, "90-360h");
  put(part("second", "Second hand", 7, "(A(-.38+2.05v,(.004+.016max(0,1-3v))S(cos(u)),pi/2-.05236J(2t)), B(-.38+2.05v,(.004+.016max(0,1-3v))S(cos(u)),pi/2-.05236J(2t)), .865+.006S(sin(u)))", "#a3202a", { ...w, metal: 0.4, rough: 0.25, bump: 0, fine: [16, 40] }));
  put(part("post", "Centre post", 7, "(.05min(1,1.3v)cos(u), .05min(1,1.3v)sin(u), .905-.09max(0,(v-.6)/.4)^2)", gold, { ...w, ...GOLD, fine: [40, 24] }));
  put(part("arbor", "Arbor", 7, "(.03cos(u), .03sin(u), .5+.39v)", steel, { ...w, ...STEEL, fine: [24, 3] }));

  // ── crown, bow and lid ──
  put(part("neck", "Neck", 8, "(2.0+.30v, (.17-.05sin(pi v))cos(u), .42+(.17-.05sin(pi v))sin(u))", gold, { ...w, ...GOLD, fine: [60, 20] }));
  put(part("crown", "Crown", 8, "(2.28+.34v, (.02+.215sin(pi(.06+.88v))^.45)(1+.045H(28u)sin(pi v)^.5)cos(u), .42+(.02+.215sin(pi(.06+.88v))^.45)(1+.045H(28u)sin(pi v)^.5)sin(u))", gold, { ...w, ...GOLD, fine: [448, 48] }));
  put(part("bow", "Bow", 8, "(2.52+(.40+.045cos(2pi v))cos(u), (.40+.045cos(2pi v))sin(u), .42-.10(cos(u)+.3)+.045sin(2pi v))", gold, { ...w, ...GOLD, range: ["-2.35", "2.35", "0", "1"], fine: [120, 24] }));
  put(group("lid", "Lid", 8, { ...w, move: "-2.03,0,.88", turn: "0,-b,0" }));
  put(part("lidout", "Lid, outside", 8, "(2.03+2.0v cos(u), 2.0v sin(u), .06+.24(1-v^3.2))", gold, { parent: "lid", ...GOLD, fine: [200, 60] }));
  put(part("lidin", "Lid, engraved inside", 8, "(2.03+1.93v cos(u), 1.93v sin(u), .02+.24(1-v^3.2)+.0055sin(44v*pi+.9sin(24u))max(0,sign(v-.34)sign(.92-v)))", "mix(#d9ab66,#f5cf92,.5+.5sin(44v*pi+.9sin(24u))max(0,sign(v-.34)sign(.92-v)))", { parent: "lid", ...GOLD, rough: 0.17, fine: [480, 220] }));
  put(part("lidrim", "Lid rim", 8, "(2.03+(1.965+.05cos(2pi v))cos(u), (1.965+.05cos(2pi v))sin(u), .035+.045sin(2pi v))", gold, { parent: "lid", ...GOLD, fine: [200, 24] }));
  put(part("star", "Engraved star", 8, "(2.03+.61v cos(u), .61v sin(u), .235+.022cos(16u)sin(pi v)^2-.03cos(8u)exp(-9v)v)", "mix(#d9ab66,#f8d9a2,.5+.5cos(16u))", { parent: "lid", ...GOLD, fine: [256, 40] }));
  put(part("lidmedal", "Cartouche", 8, "(2.03+(.63+.018cos(2pi v))cos(u), (.63+.018cos(2pi v))sin(u), .235+.018sin(2pi v))", gold, { parent: "lid", ...GOLD, fine: [120, 16] }));
  put(part("hinge", "Hinge", 8, "(-2.05+.055cos(u)min(1,9v,1), .0, 0)".replace(/.*/, "(-2.05+.055cos(u), (v-.5)*.17, .87+.055sin(u))"), gold, { ...w, ...GOLD, repeat: 5, move: "0,.19(i-2),0", fine: [32, 3] }));

  // ── the chain ──
  put(part("chain", "Chain", 9, "((.105+.028cos(2pi v))cos(u)*1.35, (.075+.028cos(2pi v))sin(u), .028sin(2pi v))", gold, { ...GOLD, repeat: 56, move: "(3.02+.16sin(.16i)-.32exp(-.3i))cos(.23+.052i),.05-(3.02+.16sin(.16i)-.32exp(-.3i))sin(.23+.052i),.075+.32exp(-.6i)", turn: "38-76(i-2floor(i/2)),25exp(-.6i),-103.2-2.98i-8cos(.16i)+40exp(-.3i)", fine: [40, 14] }));
  put(part("bar", "Chain bar", 9, "((.045+.02(2v-1)^2+.03G((abs(2v-1)-.93)/.07))sqrt(max(0,1-(2v-1)^20))cos(u), .62v-.31, (.045+.02(2v-1)^2+.03G((abs(2v-1)-.93)/.07))sqrt(max(0,1-(2v-1)^20))sin(u))", gold, { ...GOLD, move: "-3.03,.15,.10", turn: "0,0,78", fine: [40, 60] }));
  return {
    view: { size: 9.4, z: 1.55, yaw: 14, pitch: 42, zoom: 1, detail: "3" },
    vars: { b: [106, 0, 130, 1], h: [10.15, 0, 12, 0.01] },
    functions: functions.join("\n"),
    views: [[9.4, 1.55, 42], [6.4, 0.7, 40], [5, 0.7, 55], [3.7, 0.6, 62], [3.7, 0.6, 62], [3.5, 0.6, 64], [4.9, 0.8, 58], [4.9, 0.8, 58], [8.6, 1.7, 36], [9.4, 1.55, 42]],
    steps: [
      ["Lay the leather", "A flat disc with a rolled edge. One stitch is drawn once, then repeated $150$ times, $2.4°$ apart."],
      ["Spin the case", "Draw half of the outline, then spin it round. The grip on its edge is a wave with $180$ teeth."],
      ["Brush the plate", "The overlapping circles are one distance formula, repeated on a grid."],
      ["Cut the gears", "A gear is a circle whose radius jumps in and out. $72$ teeth against $12$ turns the small wheel $6$ times as fast."],
      ["Fix the bridges", "Steel bridges hold each wheel. Every ruby is a squashed ball with a tiny hole for the axle."],
      ["Hang the balance", "It swings like $\\sin(2\\pi t)$, once a second. Under it, the blue spring is a spiral whose radius grows with the angle."],
      ["Fire the dial", "The minute marks are painted by a formula. The numerals are straight strokes, turned $30°$ each hour."],
      ["Set the time", "Slide $h$. The hour hand turns $30°$ each hour, and the minute hand turns $360°$."],
      ["Open the lid", "Slide $b$ to open and close it. The engraving is a wave wrapped round a circle."],
      ["Link the chain", "One link, repeated $56$ times along a curve. Now press Run time and watch it tick."],
    ],
    nodes,
  };
}
