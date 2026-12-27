/* Five things to look inside: a cell, a tooth, a kidney, a volcano and the Earth.
   One plane, facing the reader, slides back as c goes from 0 to 1. D(y,k) holds a surface at that plane, so
   what stood in front of it lies flat on the cut: the cut face needs no part of its own. A bigger k keeps a
   part a little nearer to the reader, so that inner things lie on outer ones. C(y,k) is 1 on the cut face
   and 0 elsewhere, for its colours. `cut` names c as the slider
   of the cross section, which is shut until the reader switches it on. Labels with `room: true` wait for that. */
const plane = ["S(q) = max(0, min(1, q))", "D(y,k) = max(y, 2.9c-2.9-k)", "C(y,k) = S(1-60(y-2.9c+2.9+k))"];
const round = ["0", "2pi", "0", "1"];
const make = (group) => (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, parent: group, range: round, bump: 0, rough: 0.4, ...more });
const labelled = (group) => (id, text, stage, at, dx, dy, near, about, from = [20, 12]) => ({ id: "l" + id, text, stage, at, dx, dy, near, from, about, parent: group, behind: true, size: "s", color: "#2d70b3" });
const open = [0, 0, 1, 0.01];
/** A ball of radius r at (x, z), held at the cutting plane. */
const ball = (r, k, x = "0", z = "0", tall = "1") => `(${x}+(${r})sin(pi v)sin(u), D(-(${r})sin(pi v)cos(u),${k}), ${z}-(${r})*(${tall})cos(pi v))`;
const bead = (r, x, y, z) => `(${x}+(${r})sin(pi v)cos(u), ${y}+(${r})sin(pi v)sin(u), ${z}+(${r})cos(pi v))`;

/** A nucleus of radius r at (x, 0, z) that can be entered: its skin with one pore drawn large, the threads, a
    piece of the double helix and the nucleolus. Everything comes to the cutting plane when c opens the cell. */
const PORE = [-0.346, -0.891, 0.297];
function core(part, group, { x, z, r }, stage) {
  const n = (q) => String(+q.toFixed(3)), at = (k) => PORE.map((d, i) => n([x, 0, z][i] + d * k)), wide = 0.22 * r;
  const deep = `(${n(0.3 * r)}(1-c)-.42c)`, turn = "(4pi*(i/22))", thread = "(.68+.08sin(7v+i))";
  return [
    part("nucleus", "Nucleus", stage, ball(n(r), ".30", n(x), n(z)), `mix(mix(#8d63c9,#4e2f86,S(6sin(14u)sin(26v)-4.6)),mix(mix(#cdb2ee,#8a5cc4,.5+.5sin(13x+3sin(9z))sin(12z+2sin(7x))),#5b3a99,S(30(sqrt((x-(${n(x)}))^2+(z-(${n(z)}))^2)-${n(r - 0.13)}))),C(y,.30))`, { fine: [160, 90], rough: 0.3, holes: [[at(r).join(","), n(wide)]] }),
    { id: "poreseat", name: "Pore", stage, parent: group, move: at(r).join(","), turn: `0,${n(Math.acos(PORE[2]) * 180 / Math.PI)},${n(Math.atan2(PORE[1], PORE[0]) * 180 / Math.PI)}`, scale: [1, 1, 1].map(() => `${n(wide)}(S(1-1.5c)+.002)`).join(",") },
    part("pore", "Rim of the pore", stage, "((1.03+.17cos(v))cos(u),(1.03+.17cos(v))sin(u),.30sin(v)+.05sin(8u))", "mix(#5b3a99,#f0a63c,.5+.5sin(8u))", { parent: "poreseat", range: ["0", "2pi", "0", "2pi"], fine: [96, 18], rough: 0.25 }),
    part("chromatin", "Chromatin", stage, `(${n(x)}+${n(r)}*${thread}cos(9v+2i)cos(5v+i)+.02cos(u), D(${n(r)}*${thread}sin(9v+2i)cos(5v+i)+.02sin(u),.32), ${n(z)}+${n(r)}*${thread}sin(5v+i)+.02cos(u+1.6))`, "mix(#c65aa8,#6f7be0,.5+.5sin(1.7i))", { repeat: 7, fine: [8, 130], rough: 0.3 }),
    part("helix", "DNA", stage, `(${n(x)}+${n(0.95 * r)}(v-.5)+${n(0.03 * r)}cos(u), ${deep}+${n(r)}(.15+.03sin(u))cos(4pi v+pi i), ${n(z)}+${n(r)}(.15+.03sin(u))sin(4pi v+pi i))`, "mix(#2f7fe0,#f0b429,i)", { repeat: 2, fine: [12, 110], rough: 0.2 }),
    part("rungs", "Letters of the DNA", stage, `(${n(x)}+${n(0.95 * r)}((i+.5)/22-.5)+${n(0.022 * r)}cos(u), ${deep}+${n(r)}(.15v*cos${turn}-.022sin(u)sin${turn}), ${n(z)}+${n(r)}(.15v*sin${turn}+.022sin(u)cos${turn}))`, "hsv(10+180S(60sin(1.7i+1))+95S(60v*sin(2.4i+1)),.72,.92)", { repeat: 22, range: ["0", "2pi", "-1", "1"], fine: [8, 8], rough: 0.25 }),
    part("nucleolus", "Nucleolus", stage, bead(n(0.27 * r), n(x + 0.2 * r), `${n(0.3 * r)}(1-c)-.28c`, n(z + 0.46 * r)), "mix(#6a2d8f,#a04bb8,.5+.5sin(9u)sin(11v))", { fine: [50, 30] }),
  ];
}
/** Its labels, in the order of a walk in and out, and the way in for `room`. */
function coreLabels(inside, { x, z, r }, stage, words) {
  const spot = (k, q = [0, 0, 0]) => PORE.map((d, i) => ([x, 0, z][i] + d * k + q[i]).toFixed(3)).join(","), stand = (at) => ({ stand: at });
  return [
    inside("nucleus", "Nucleus", stage, `${x}+${(0.375 * r).toFixed(3)}(1-c)-.30c, -.31-${(0.93 * r - 0.31).toFixed(3)}(1-c), ${z}+.30c`, -90, -50, 2.4, words),
    { ...inside("pore", "Nuclear pore", stage, spot(r), 70, -40, 3, "The skin of the nucleus has thousands of these gates. Copies of the DNA message go out through them. This one is drawn large, so that you can go in."), ...stand(spot(r + 0.5)) },
    { ...inside("dna", "DNA", stage, `${x}, ${(0.3 * r).toFixed(3)}(1-c)-.55c, ${z}`, 60, -56, 3.6, "A twisted ladder. Its rungs are made of four kinds of letters, and their order spells the instructions. The DNA of one human cell is about 2 metres long."), ...stand(`${x}, ${(-0.45 * r).toFixed(3)}, ${z}`) },
    { ...inside("chromatin", "Chromatin", stage, `${x}-${(0.68 * r).toFixed(3)}, .1, ${z}`, -50, -40, 3.4, "DNA wound round proteins, so that it fits in. Before the cell divides, it is packed even tighter, into chromosomes."), ...stand(`${x}+${(0.4 * r).toFixed(3)}, 0, ${z}`) },
    { ...inside("nucleolus", "Nucleolus", stage, `${(x + 0.2 * r).toFixed(3)}, ${(0.3 * r).toFixed(3)}(1-c)-.52c, ${(z + 0.46 * r).toFixed(3)}`, 14, -74, 3.4, "The factory in which ribosomes are made."), ...stand(`${x}, ${(-0.42 * r).toFixed(3)}, ${z}`) },
  ];
}
const coreRoom = ({ x, z, r }, lift) => ({ middle: [x, 0, z + lift], solid: r + 0.2, reach: 0.5 * r, gate: PORE.map((d, i) => [x, 0, z + lift][i] + d * (r + 0.36)), pass: 0.12 * r, in: "ldna", out: "lpore" });

export function cell() {
  const part = make("cell"), label = labelled("cell"), CORE = { x: -0.45, z: 0.25, r: 0.8 };
  const inside = (...a) => ({ ...label(...a), room: true }), outside = (...a) => ({ ...label(...a), room: false });
  return {
    view: { size: 5.6, z: 2.1, yaw: 24, pitch: 14, zoom: 1, detail: "3" },
    vars: { c: [...open], n: [7, 1, 7, 1] },
    cut: "c",
    // a room in itself; the organs stand all through it, and come together on the cut face when c opens it
    room: { middle: [0, 0, 2.1], reach: 1.5, stop: 1.4, door: { yaw: 40, pitch: 8 }, solids: [[-0.45, 0, 2.35, 1.0]], inner: coreRoom(CORE, 2.1), hint: "Drag to look round. Tap or scroll to walk. Walk into the nucleus to go in.", tint: "#5a2b3a", crowded: true },
    functions: [...plane, "V(i) = .75(1-c)sin(2.4i+.5)", // how far each stands from the plane
      "A(i) = 1.0 + .55i", "E(i) = i - 3floor(i/3)"].join("\n"),
    steps: [
      ["Wrap it up", "A thin membrane holds the cell together and chooses what goes in and out."],
      ["Look inside", "Zoom in to go through the membrane and stand in the cell. Walk on into the big ball, the nucleus. It holds the DNA: the instructions for everything the cell makes."],
      ["Give it power", "The mitochondria release energy from food. A busy cell has more of them: turn $n$."],
      ["Make and pack", "Ribosomes build proteins on the folded sheets of the endoplasmic reticulum. The Golgi body packs them into bubbles and sends them off."],
      ["Clean up", "Lysosomes break down waste, a vacuole stores water, and the centrioles help the cell to divide."],
    ],
    views: [[5.6, 2.1, 24, 1], [5.6, 2.1, 14, 1.36, "lnucleus", 1.7], [5.6, 2.1, 20, 1.36, "lmito", 1.1], [5.6, 2.1, 26, 1.36, "ler", 1.2], [5.6, 2.1, 20, 1.36, "lcentriole", 1.1]],
    nodes: [
      { id: "cell", name: "Cell", stage: 0, move: "0,0,2.1" },
      part("membrane", "Cell membrane", 0, ball("2", "0", "0", "0", ".94"), "mix(mix(#f29ab0,#fbd3c9,.5+.25sin(9x+4sin(5z))sin(8z+3y)+.25sin(17y+5z)sin(15x-6z)),mix(#cfeef0,#e8758f,S(30(sqrt(x^2+(z/.94)^2)-1.90))),C(y,0))", { fine: [240, 120], rough: 0.3 }),
      ...core(part, "cell", CORE, 1),
      part("mito", "Mitochondria", 2, "(.40cos(pi v), max(c-1.07,-.19sin(pi v)cos(u)), .19sin(pi v)sin(u))", "mix(#e8743b,mix(#ffd08a,#c4471f,S(3sin(38v+2.2sin(u))+.4)),S(1-60(y+1.07-c))S(12(.86-abs(sin(u)))))",
        { repeat: "n", move: "(1.52-.14(1-c)abs(sin(2.4i+.5)))cos(A(i)),-.06+V(i),(1.42-.13(1-c)abs(sin(2.4i+.5)))sin(A(i))", turn: "0,90-57.3A(i),0", fine: [64, 90], rough: 0.3 }),
      part("er", "Endoplasmic reticulum", 3, "(-.45+(.95+.13i+.03sin(11u+2i))cos(u), (.06-.24v)(1+2(1-c)), .25+(.95+.13i+.03sin(11u+2i))sin(u))", "mix(#3f7fd0,#8fc4f5,v)", { repeat: 3, range: ["-.75", "1.15", "0", "1"], fine: [120, 6] }),
      part("ribo", "Ribosomes", 3, bead(".026", "-.45+(.95+.13E(i)+.03sin(11(i/90*1.9-.75)+2E(i)))cos(i/90*1.9-.75)", "-.20-.38(1-c)", ".25+(.95+.13E(i)+.03sin(11(i/90*1.9-.75)+2E(i)))sin(i/90*1.9-.75)"), "#d8354e", { repeat: 90, fine: [18, 12] }),
      part("golgi", "Golgi body", 3, "(.72+(.24+.10i+.026cos(u))cos(v), -.04+.13(1+1.5(1-c))sin(u), -1.32+(.24+.10i+.026cos(u))sin(v))", "mix(#ffc93c,#ee5d6c,i/4)", { repeat: 5, range: ["0", "2pi", ".35", "2.8"], fine: [18, 50], rough: 0.25 }),
      part("vesicle", "Vesicles", 3, bead(".055", ".72+(.80+.10sin(t+i))cos(.5+.42i)", "-.06+.6V(i)", "-1.32+(.80+.10sin(t+i))sin(.5+.42i)"), "#f58aa0", { repeat: 6, fine: [20, 14], rough: 0.2 }),
      part("lysosome", "Lysosomes", 4, bead(".10", "-.95+.19i", "-.05+.8V(i)", "-.68-.11i"), "mix(#4fae5a,#b9e36a,.5+.5sin(8u)sin(9v))", { repeat: 3, fine: [36, 24] }),
      part("vacuole", "Vacuole", 4, "(1.44+.22sin(pi v)cos(u), -.04+.24sin(pi v)sin(u), -.12+.30cos(pi v))", "#7fd0ee", { fine: [40, 28], rough: 0.08 }),
      part("centriole", "Centrioles", 4, "(.03cos(u)+.11cos(2pi i/9), .03sin(u)+.11sin(2pi i/9), .34v-.17)", "#2f9c95", { repeat: 18, move: "-.35+.32floor(i/9),-.13,-.92", turn: "0,20+90floor(i/9),0", fine: [10, 3] }),
    ],
    labels: [
      outside("membrane", "Cell membrane", 0, "1.96cos(.5), 0, 1.84sin(.5)", 62, -30, 1.7, "A skin only two molecules thick. It lets food and oxygen in and waste out."),
      ...coreLabels(inside, CORE, 1, "The control centre. Nearly every cell in your body holds a full copy of your DNA here."),
      inside("cyto", "Cytoplasm", 1, "-1.35, -.01, .95", -74, -34, 2.2, "The jelly that fills the cell. Most of it is water, and many of the cell's reactions happen in it."),
      inside("mito", "Mitochondrion", 2, "(1.52-.14(1-c)abs(sin(7.7)))cos(2.65), -.06+V(3), (1.42-.13(1-c)abs(sin(7.7)))sin(2.65)", 10, -58, 3.6, "The power station. The folds inside give it a large surface for releasing energy."),
      inside("er", "Rough ER", 3, ".72, -.18, .45", 96, -34, 3, "Folded sheets dotted with ribosomes. Proteins are made here and carried through the cell."),
      inside("ribo", "Ribosomes", 3, ".76, -.22, .12", 104, 6, 4.2, "Tiny machines that read a copy of the DNA message and build proteins."),
      inside("golgi", "Golgi body", 3, ".72, -.17, -.68", 104, 34, 3.4, "The post office. It finishes the proteins, packs them and sends them where they are needed."),
      inside("lysosome", "Lysosome", 4, "-.95, -.05+.8V(0), -.68", -80, 40, 3.8, "A bag of enzymes that breaks down worn-out parts and germs."),
      inside("vacuole", "Vacuole", 4, "1.44, -.26, -.12", 74, 24, 3.4, "A small store. In a plant cell there is one big vacuole that fills most of the space."),
      inside("centriole", "Centrioles", 4, "-.35, -.25, -.92", -40, 78, 4.2, "Two little barrels of tubes. When an animal cell divides, they help to pull the chromosomes apart."),
    ],
  };
}

/** A plant cell: a box with a wall, a big store of water and chloroplasts. Its rooms are as those of `cell`. */
export function plant() {
  const part = make("plant"), label = labelled("plant"), CORE = { x: -1.35, z: 0.35, r: 0.65 };
  const inside = (...a) => ({ ...label(...a), room: true }), outside = (...a) => ({ ...label(...a), room: false });
  const box = (x, y, z, k) => `(${x}sin(pi v)sin(u)M(u,v), D(-${y}sin(pi v)cos(u)M(u,v),${k}), -${z}cos(pi v)M(u,v))`;
  const rim = (x, z, from) => `S(40(((x/${x})^6+(z/${z})^6+.0001)^(1/6)-${from}))`;
  const lane = "(-2.4+.5625i)"; // where along the wall a chloroplast lies
  return {
    view: { size: 6.4, z: 2.1, yaw: 24, pitch: 14, zoom: 1, detail: "3" },
    vars: { c: [...open], n: [9, 1, 9, 1] },
    cut: "c",
    room: { middle: [-0.45, 0, 2.2], stop: 1.12, reach: 1.9, box: [[0, 0, 2.1], [1.85, 1.2, 1.3]], door: { yaw: 6, pitch: 4 }, solids: [[-1.35, 0, 2.45, 0.85], [0.6, 0.35, 2.05, 1.08]], inner: coreRoom(CORE, 2.1), hint: "Drag to look round. Tap or scroll to walk. Walk into the nucleus to go in.", tint: "#25401c", crowded: true },
    functions: [...plane, "V(i) = .75(1-c)sin(2.4i+.5)", "R(q) = q/(abs(q)+.0001)^.65", "E(i) = i - 2floor(i/2)",
      "M(u,v) = ((sin(pi v)sin(u))^6+(sin(pi v)cos(u))^6+cos(pi v)^6)^(-1/6)"].join("\n"),
    steps: [
      ["Build a wall", "An animal cell has only a thin skin. A plant cell also has a stiff wall of cellulose, which keeps the plant upright."],
      ["Go to the nucleus", "Zoom in to go through the wall. On the left is the nucleus. Walk into it to see the DNA."],
      ["Fill the store", "One big vacuole, full of water and sugar, presses on the wall. When it empties, the plant wilts."],
      ["Catch the light", "Chloroplasts make sugar out of light, water and carbon dioxide. Turn $n$: a leaf cell may have fifty or more."],
      ["Do the daily work", "The rest is as in your own cells. Mitochondria release the energy, and the Golgi body packs what the cell makes."],
    ],
    views: [[6.4, 2.1, 24, 1], [6.4, 2.1, 14, 1.3, "lnucleus", 1.2], [6.4, 2.1, 20, 1.3, "lvacuole", 1.3], [6.4, 2.1, 26, 1.3, "lchloro", 0.9], [6.4, 2.1, 20, 1.3, "lmito", 0.9]],
    nodes: [
      { id: "plant", name: "Plant cell", stage: 0, move: "0,0,2.1" },
      part("wall", "Cell wall", 0, box("2.3", "1.55", "1.7", "0"), `mix(mix(#8dbb4e,#c9e08f,.5+.25sin(26x+5sin(7z))+.25sin(24z+5sin(8x+6y))),mix(#b98f4a,#dcc078,.5+.5sin(60(x+z))),C(y,0))`, { fine: [240, 130], rough: 0.5 }),
      part("membrane", "Cell membrane", 0, box("2.17", "1.42", "1.58", ".02"), `mix(mix(#cfe6a0,#a4cc6a,.5+.25sin(9x+4sin(5z))sin(8z+3y)+.25sin(17y+5z)sin(15x-6z)),mix(#eef6d8,#e59a3c,${rim("2.17", "1.58", ".975")}),C(y,.02))`, { fine: [220, 120], rough: 0.35 }),
      ...core(part, "plant", CORE, 1),
      part("vacuole", "Vacuole", 2, "(.6+sin(pi v)sin(u), D(.35(1-c)-sin(pi v)cos(u),.24), -.05-cos(pi v))", "mix(#6fc3ea,#b6a4ee,.5+.5sin(3x+2z))", { stuff: "jelly", alpha: 0.5, fine: [110, 70], rough: 0.06 }),
      { id: "chloros", name: "Chloroplasts", stage: 3, parent: "plant", repeat: "n", move: `1.9R(cos${lane}), V(i)-.1, 1.3R(sin${lane})`, turn: `0,90-57.3${lane},0` },
      part("chloro", "Skin of a chloroplast", 3, "(.34sin(pi v)cos(u), .30sin(pi v)sin(u), .15cos(pi v))", "#5cc046", { parent: "chloros", stuff: "jelly", alpha: 0.42, fine: [44, 26], rough: 0.15 }),
      part("grana", "Stacks of green discs", 3, "(.19sin(i)cos(.4i)*S(i)+.062S(12v)S(12-12v)(1+.14sin(44v))cos(u), .19cos(2.5i)*S(i)+.062S(12v)S(12-12v)(1+.14sin(44v))sin(u), .19(v-.5))", "mix(#1f7a2c,#4fae3a,.5+.5sin(44v))", { parent: "chloros", repeat: 5, fine: [18, 44], rough: 0.4 }),
      part("mito", "Mitochondria", 4, "(.22cos(pi v), .10sin(pi v)cos(u), .10sin(pi v)sin(u))", "mix(#e8743b,#ffb070,.5+.5sin(30v+2sin(u)))", { repeat: 3, move: "-.66+.26i,-.06+(1-c)(.55i-.75),.98", turn: "0,20i,0", fine: [40, 60], rough: 0.3 }),
      part("er", "Endoplasmic reticulum", 4, "(-1.35+(.77+.07i+.02sin(11u+2i))cos(u), (.06-.24v)(1+1.6(1-c)), .35+(.77+.07i+.02sin(11u+2i))sin(u))", "mix(#3f7fd0,#8fc4f5,v)", { repeat: 2, range: ["-.9", ".7", "0", "1"], fine: [100, 6] }),
      part("ribo", "Ribosomes", 4, bead(".022", "-1.35+(.77+.07E(i)+.02sin(11(i/50*1.6-.9)+2E(i)))cos(i/50*1.6-.9)", "-.20-.29(1-c)", ".35+(.77+.07E(i)+.02sin(11(i/50*1.6-.9)+2E(i)))sin(i/50*1.6-.9)"), "#d8354e", { repeat: 50, fine: [16, 10] }),
      part("golgi", "Golgi body", 4, "(-1.15+(.16+.07i+.02cos(u))cos(v), -.04+.10(1+1.5(1-c))sin(u), -.95+(.16+.07i+.02cos(u))sin(v))", "mix(#ffc93c,#ee5d6c,i/4)", { repeat: 5, range: ["0", "2pi", ".35", "2.8"], fine: [16, 46], rough: 0.25 }),
    ],
    labels: [
      outside("wall", "Cell wall", 0, "2.25, -.35, .5", 62, -30, 1.7, "Tough threads of cellulose, the stuff of paper and cotton. It lets water through, and it keeps the cell from bursting."),
      { ...inside("membrane", "Cell membrane", 1, "-.45, 1.38, .9", 50, -40, 2.2, "The thin skin just inside the wall. It chooses what goes in and out, as in an animal cell."), stand: "-.45, -.95, .5" },
      ...coreLabels(inside, CORE, 1, "The control centre. The big store of water pushes it to one side."),
      inside("vacuole", "Vacuole", 2, "1.0, .35(1-c)-.92(1-c)-.26c, .1", 74, 24, 2, "The great water tank. It keeps the cell firm, and in some petals it holds the colour.", [-32, 10]),
      { ...inside("chloro", "Chloroplast", 3, "1.9R(cos(-1.275)), V(2)-.24, 1.3R(sin(-1.275))+.1", 70, -40, 3.4, "Here light turns water and carbon dioxide into sugar and oxygen. The green in it is called chlorophyll."), stand: "-.1, -1.0, -.75" },
      { ...inside("grana", "Grana", 3, "1.9R(cos(-1.8375)), V(1)-.2, 1.3R(sin(-1.8375))", -60, -50, 4, "Stacks of green discs that catch the light."), stand: "-.75, -.55, -.75" },
      { ...inside("mito", "Mitochondrion", 4, "-.40, -.06+(1-c)(.55-.75), .98", 10, -58, 3.6, "Plants need these too: they release the energy of the sugar, day and night."), stand: "-.5, -1.0, .75" },
      { ...inside("er", "Rough ER", 4, "-.52, -.24, .15", 96, -34, 3, "Folded sheets dotted with ribosomes, which build proteins."), stand: "-.35, -1.1, .3" },
      { ...inside("golgi", "Golgi body", 4, "-1.15, -.2, -.6", 60, 40, 3.4, "It also packs the stuff for new pieces of wall."), stand: "-.75, -1.05, -.55" },
    ],
  };
}

export function tooth() {
  const part = make("tooth"), label = labelled("tooth");
  const crown = (w, k, z) => `(${w}Q(v)sin(u), D(-${w}Q(v)cos(u),${k}), ${z}+${w}K(u,v))`;
  // a block with rounded corners, from the middle of its floor to the middle of its top
  const block = (x, y, low, high, k, top) => `(${x}F(v)R(sin(u)), D(-${y}F(v)R(cos(u)),${k}), ${low}+(${high}-(${low}))S((v-.2)/.6)+(${top})S(5v-3))`;
  return {
    view: { size: 6.2, z: 2.6, yaw: 26, pitch: 14, zoom: 1, detail: "3" },
    vars: { c: [...open], d: [0, 0, 1, 0.01] },
    cut: "c",
    functions: [...plane,
      "Q(v) = (.88+.30sin(pi v))(max(0,cos(pi v/2)))^.45", // how wide the crown is, from the neck to the top
      "K(u,v) = 1.35sin(pi v/2)^.8 + .34Q(v)^2*sin(pi v/2)^4*(.5-.5cos(4u))", // and how high, with four cusps
      "F(v) = S(min(5v,5-5v)+.0001)", "R(q) = q/(abs(q)+.0001)^.45",
      "J(i) = floor(i/2)", "I(i) = 4(i/2-floor(i/2))-1", // the layer, and the left or the right root
      "P(v) = .46+.30sin(2.4v)", // where a root's middle is
      "H(x,z) = S(9(1.5d-sqrt((x-.55)^2+(z-1.45)^2)))", // how far the decay has come
    ].join("\n"),
    steps: [
      ["Grow a crown", "The part you see. Four bumps, called cusps, crush the food. Enamel covers it."],
      ["Set it in the jaw", "The gum holds it at the neck, and under the gum is bone."],
      ["Cut it open", "Turn on the cross section. Under the enamel is dentine, and two roots reach deep into the bone. More than half of a tooth is hidden."],
      ["Find the living part", "The pulp is alive. Nerves and blood vessels come up through the roots."],
      ["Let it decay", "Slide $d$. Acid from sugar makes a hole in the enamel, then in the dentine. When it nears the pulp, it hurts."],
    ],
    views: [[4.2, 3.4, 26, 1], [6.2, 2.6, 26, 1], [6.2, 2.4, 16, 1.36], [6.2, 2.4, 12, 1.36], [6.2, 2.6, 16, 1.36]],
    nodes: [
      { id: "tooth", name: "Tooth", stage: 0, move: "0,0,2.8" },
      part("enamel", "Enamel", 0, crown("", "0", "0"), "mix(mix(mix(#fffdf6,#f3e6c8,S(.5-1.6v)),#eaf2f6,C(y,0)),#3b2415,H(x,z))", { fine: [240, 120], rough: 0.12 }),
      part("gum", "Gum", 1, block("2.15", "1.30", "-1.25", "-.02", "-.02", ".20exp(-5(2.15F(v)-1.05)^2)"), "mix(#ee8d95,#d9606f,C(y,-.02))", { fine: [240, 150], rough: 0.2 }),
      part("bone", "Jaw bone", 1, block("2.08", "1.22", "-2.75", "-.42", "-.01", "0"), "mix(#ead9b4,mix(#f0dfb8,#a9794a,S(3sin(15x+3sin(7z))sin(16z+3sin(8x))-1.1)),C(y,-.01))", { fine: [240, 150], rough: 0.7 }),
      part("root", "Roots", 2, "(I(i)(P(v)+.02)+(.44-.028J(i))(1-v^2.6)^.6*cos(u), D((.44-.028J(i))(1-v^2.6)^.6*sin(u),.01J(i)), .06-(2.14-.03J(i))v)", "mix(mix(#c5545f,#d8bd86,S(i-1)),mix(#f3d48f,#e9c67e,.5+.5sin(8cos(u))),S(i-3))", { repeat: 6, fine: [64, 90], rough: 0.5 }),
      part("dentine", "Dentine", 2, crown(".80", ".02", "-.02"), "mix(mix(#f6d998,#e6bf72,.5+.5sin(60u)),#4a2a14,H(x,z))", { fine: [180, 100], rough: 0.5 }),
      part("pulp", "Pulp", 3, crown(".42", ".04", ".02"), "mix(#e8606a,#c93a4c,.5+.5sin(9x)sin(11z))", { fine: [120, 60], rough: 0.3 }),
      part("canal", "Root canals", 3, "(I(i)(P(v)-.10(1-v)^3)+(.15-.10v)cos(u), D((.15-.10v)sin(u),.035), .20-2.1v)", "#dc4f5c", { repeat: 2, fine: [30, 60], rough: 0.3 }),
      part("nerve", "Nerve and blood vessels", 3, "(I(i)(P(v)-.10(1-v)^3)(1-.55(1-S(4v))^2)+(.055-.03v)(J(i)-1)+.02sin(16v+2J(i))+.017cos(u), -.05+.017sin(u), .55-2.7v)", "mix(mix(#ffe24d,#e0202c,S(J(i))),#2f62d9,S(J(i)-1))", { repeat: 6, fine: [10, 90], rough: 0.3 }),
    ],
    labels: [
      label("enamel", "Enamel", 0, "1.12, -.02, .75", 70, -36, 2.4, "The hardest thing in your body, harder than bone. It has no living cells, so it cannot grow back."),
      label("cusp", "Cusp", 0, "-Q(.6)sin(.785), -Q(.6)cos(.785), K(.785,.6)", -50, -46, 2.2, "One of the bumps that grind the food."),
      label("gum", "Gum", 1, "1.65, -.02, -.25", 66, -30, 2.4, "Soft skin that seals the tooth. Brushing where the gum meets the tooth keeps germs out."),
      label("bone", "Jaw bone", 1, "1.7, -.02, -1.75", 66, 10, 2, "The roots stand in sockets in this bone. The holes inside keep it light."),
      { ...label("dentine", "Dentine", 2, "-.72, -.04, .7", -88, -10, 2.6, "Under the enamel, softer and yellower. Fine tubes in it carry the feeling of hot and cold to the nerve."), room: true },
      { ...label("root", "Root", 2, "-.95, -.03, -1.1", -96, 18, 2.4, "It holds the tooth in the jaw. A thin layer called cementum covers it."), room: true },
      { ...label("ligament", "Ligament", 2, "I(1)*P(.75)+.33, 0, -1.54", 84, 44, 4, "Thin fibres that tie the root to the bone. They let the tooth give a little when you bite."), room: true },
      { ...label("pulp", "Pulp", 3, ".2, -.06, .42", 96, -76, 3.2, "The soft living middle. It feeds the tooth and feels pain."), room: true },
      { ...label("nerve", "Nerve and vessels", 3, "-.70, -.08, -1.0", -110, 60, 4, "Yellow is the nerve, red the artery and blue the vein. They enter at the tip of the root."), room: true },
    ],
  };
}

export function kidney() {
  const part = make("kidney"), label = labelled("kidney");
  const pale = "mix(#fffbe0,#e8a81c,1-w)";
  return {
    view: { size: 6.4, z: 2.7, yaw: 20, pitch: 12, zoom: 1, detail: "3" },
    vars: { c: [...open], w: [0.5, 0, 1, 0.01] },
    cut: "c",
    functions: [...plane,
      "B(x,z) = x - .85S(x/1.1)exp(-3.2z^2) + .16z^2", // a ball pressed in at one side: a bean
      "A(i) = pi + .60(i-3)", // the way each pyramid points
      "L(i) = 1.10 + .34sin(A(i))^2",
      "N(v) = (.07+.27v)sqrt(max(0,1-v^7))",
      "I(i) = 2(i/2-floor(i/2))",
      "G(i) = pi + .60(floor(i/2)-2.5)", // the gaps between them
      "K(v) = pi/2*S(2.5v)", // the ureter bends down, then runs straight
      "X(v) = .45 + .85sin(K(v))", "Z(v) = -.75(1-cos(K(v))) - 2.25S((v-.4)/.6)",
    ].join("\n"),
    steps: [
      ["Bend a bean", "You have two, each about as big as your fist, at the back under the ribs."],
      ["Look inside", "Turn on the cross section. The outer cortex is full of tiny filters: about a million in each kidney."],
      ["Fan out the pyramids", "Fine tubes run down each pyramid. They take back the water and sugar that the body still needs."],
      ["Collect the urine", "Cups catch what is left and lead it to the ureter. Slide $w$: the more water you drink, the paler the urine."],
      ["Join the blood", "The artery brings blood to be cleaned and the vein takes it back. All your blood passes through many times a day."],
    ],
    views: [[6.4, 2.7, 20, 1], [6.4, 2.9, 12, 1.36], [6.4, 2.9, 12, 1.36], [6.4, 2.5, 12, 1.36], [6.4, 2.6, 16, 1.36]],
    nodes: [
      { id: "kidney", name: "Kidney", stage: 0, move: "0,0,3.0" },
      part("cortex", "Cortex", 0, "(B(1.35sin(pi v)sin(u),-1.95cos(pi v)), D(-.85sin(pi v)cos(u),0), -1.95cos(pi v))", "mix(mix(#a63d2f,#7e2a22,.5+.5sin(7u+2sin(9v))sin(8v)),mix(#e08a63,#cf6d4c,.5+.3sin(31x+4sin(9z))sin(37z+3sin(8x))+.2sin(17x-13z)),C(y,0))", { fine: [240, 140], rough: 0.18 }),
      part("pyramid", "Pyramids", 2, "(.30+(.42+(L(i)-.42)v)cos(A(i))-N(v)cos(u)sin(A(i)), D(N(v)sin(u),.02), (.42+(L(i)-.42)v)sin(A(i))+N(v)cos(u)cos(A(i)))", "mix(#8e2433,#d4596a,.5+.5sin(26cos(u)))", { repeat: 7, fine: [120, 50], rough: 0.35 }),
      part("calyx", "Cups", 3, "(.30+(.10+.42v)cos(A(i))-(.075+.06v^3)cos(u)sin(A(i)), D((.075+.06v^3)sin(u),.06), (.10+.42v)sin(A(i))+(.075+.06v^3)cos(u)cos(A(i)))", pale, { repeat: 7, fine: [24, 20], rough: 0.2 }),
      part("ureter", "Ureter", 3, "(X(v)+(.11+.24(1-S(4v))^2)cos(u)sin(K(v)), D((.11+.24(1-S(4v))^2)sin(u),.08), Z(v)+(.11+.24(1-S(4v))^2)cos(u)cos(K(v)))", pale, { fine: [36, 140], rough: 0.2 }),
      part("drop", "Drops", 3, "(X(1)+.06sin(pi v)cos(u), .06sin(pi v)sin(u), Z(1)-.12-.45(t/1.6+i/2-floor(t/1.6+i/2))^2+.07cos(pi v))", pale, { repeat: 2, fine: [20, 14], rough: 0.05 }),
      part("vessel", "Artery and vein", 4, "(2.1-1.55v, -.17-.10v+(.12-.03v)cos(u), .36-.62i+(.62i-.06)v^2+(.12-.03v)sin(u))", "mix(#d8232f,#2f5fd0,i)", { repeat: 2, fine: [28, 50], rough: 0.2 }),
      part("branch", "Branches", 4, "(.55+.02I(i)-.25S(3v)+(1.30+.30sin(G(i))^2)v*cos(G(i))-(.05I(i)-.025)sin(G(i))+(.040-.025v)cos(u), -.08-.12(1-v)^2+(.040-.025v)sin(u), .10-.10S(3v)+(1.30+.30sin(G(i))^2)v*sin(G(i))+(.05I(i)-.025)cos(G(i))+.03sin(9v))", "mix(#e0303a,#3f6fe0,I(i))", { repeat: 12, fine: [12, 50], rough: 0.25 }),
    ],
    labels: [
      label("capsule", "Capsule", 0, "-.55, -.35, 1.55", -60, -34, 1.8, "A thin tough coat that protects the kidney."),
      { ...label("cortex", "Cortex", 1, "-1.12, -.02, .25", -80, -30, 2.6, "The outer layer, where the filters are. They let water, salt, sugar and waste through and keep the blood cells back."), room: true },
      { ...label("pyramid", "Pyramid", 2, ".30-.95cos(.6), -.04, .95sin(.6)", -120, -44, 2.8, "Its stripes are thousands of fine tubes. Together the pyramids are called the medulla."), room: true },
      { ...label("calyx", "Calyx", 3, ".30-.44cos(.6), -.10, -.44sin(.6)", -130, 60, 3.6, "A cup that catches the urine dripping from the tip of a pyramid."), room: true },
      { ...label("pelvis", "Renal pelvis", 3, ".62, -.3, -.12", 104, 48, 3.2, "A funnel where all the cups join."), room: true },
      label("ureter", "Ureter", 3, "X(.7)+.1, -.1, Z(.7)", 66, 14, 2, "A narrow tube that squeezes the urine down to the bladder."),
      label("artery", "Renal artery", 4, "1.75, -.2, .38", 56, -44, 2.4, "It brings blood that needs cleaning, straight from the heart's main artery."),
      label("vein", "Renal vein", 4, "1.75, -.2, -.24", 76, 6, 2.4, "It takes the clean blood back towards the heart."),
    ],
  };
}

export function volcano() {
  const part = make("volcano"), label = labelled("volcano");
  return {
    view: { size: 7.4, z: 2.6, yaw: 22, pitch: 16, zoom: 1, detail: "3" },
    vars: { c: [...open], p: [0.6, 0, 1, 0.01] },
    cut: "c",
    functions: [...plane,
      "H(r) = 2.9exp(-.95r) - .20 - .75S((.34-r)/.22)", // the slope, with a crater in the top
      "W(u,r) = H(r) + .05S(2r-.5)S(5.6-2r)(sin(11u+3r)+.6sin(23u-5r))",
      "A(i) = 1.57(i-1.5)*.72+.28(i-1.5)^3", // which way each stream of lava runs
      "K(v,i) = (.10+.10v)max(.0005,S(abs(i-1.5)-.6+1-S(3c)))",
      "U(q) = q - floor(q)", "M(i) = U(91.7sin(12.9i))", "N(i) = U(57.3sin(7.7i+1))", // scattered, but always the same way
    ].join("\n"),
    steps: [
      ["Raise a mountain", "Its height at a distance $r$ from the middle is an exponential curve, $2.9e^{-0.95r}$, with a crater in the top."],
      ["Look underneath", "Turn on the cross section. The mountain is made of layers: ash, then lava, then ash, one pair for each time it erupted."],
      ["Fill the chamber", "Melted rock, called magma, gathers in a chamber kilometres below. It is lighter than the rock round it, so it rises."],
      ["Let it erupt", "Gas in the magma swells as it nears the top, like a shaken bottle. Slide $p$ to raise the pressure."],
      ["Send up the ash", "Fine ash can rise higher than an aeroplane flies, and the wind can carry it across whole countries."],
    ],
    views: [[7.4, 2.6, 22, 1], [7.4, 2.4, 14, 1.36], [7.4, 2.2, 14, 1.36], [7.4, 2.6, 18, 1.35], [7.4, 2.8, 22, 1.05]],
    nodes: [
      { id: "volcano", name: "Volcano", stage: 0, move: "0,0,1.9" },
      part("cone", "Mountain", 0, "(2.9v*sin(u), D(-2.9v*cos(u),0), W(u,2.9v))", "mix(mix(mix(#5f9e45,#7d6a4c,S(2.2z-.35+.25sin(9u))),#4a3f3d,S(1.5z-1.4)),mix(#a8876a,#5c4238,S(3sin(19(2.9exp(-.95abs(x))-z))+.5)),C(y,0))", { fine: [320, 170], rough: 0.8 }),
      part("ground", "Crust", 0, "(2.9S(4min(v,1-v)+.0001)sin(u), D(-2.9S(4min(v,1-v)+.0001)cos(u),-.01), -.01-1.85S(2v-.5))", "mix(mix(#b98a5e,#8b6448,S(2sin(9z+.5sin(2x))+.5)),#5e4238,S(-1.6z-1.7))", { fine: [240, 90], rough: 0.9 }),
      part("chamber", "Magma chamber", 2, "(1.15sin(pi v)sin(u)(1+.10sin(5u)), D(-.75sin(pi v)cos(u),.02), -1.22-.42cos(pi v))", "mix(#ffd23c,#e2400f,.5+.5sin(5x+2sin(6z+t)-.6t)sin(7z+t))", { fine: [140, 60], glow: 0.7, rough: 0.6 }),
      part("vent", "Main vent", 2, "((.13+.10(1-S(5v))^2)cos(u)+.03sin(9v), D((.13+.10(1-S(5v))^2)sin(u),.03), -.95+2.86v)", "mix(#ffc02e,#ea4a10,.5+.5sin(16v-3t))", { fine: [30, 80], glow: 0.7, rough: 0.6 }),
      part("side", "Side vent", 2, "(1.12v+.02+(.075-.02v)cos(u)*.7, D((.075-.02v)sin(u),.025), .10+.72v^1.3+(.075-.02v)cos(u)*.7)", "#f0641a", { fine: [24, 40], glow: 0.6, rough: 0.6 }),
      part("flow", "Lava", 3, "((.27+1.75v)sin(A(i)+K(v,i)u), D(-(.27+1.75v)cos(A(i)+K(v,i)u),.04), W(A(i)+K(v,i)u,.27+1.75v)+.045(1-u^2))", "mix(#ffb52a,#c22f0c,v+.2sin(20v-2t))", { repeat: 4, range: ["-1", "1", "0", "1"], fine: [16, 110], glow: 0.7, rough: 0.6 }),
      part("bomb", "Lava bombs", 3, "((.20+1.0p)(M(i)-.5)*2U(.45t+N(i))+.035sin(pi v)cos(u), (.20+1.0p)(N(3i+1)-.5)*2U(.45t+N(i))+.035sin(pi v)sin(u), 1.65+(1.2+4.2p)U(.45t+N(i))(1-U(.45t+N(i)))+.035cos(pi v))", "mix(#fff0a0,#ff4a10,U(.45t+N(i)))", { repeat: 90, fine: [10, 7], glow: 1 }),
      part("ash", "Ash cloud", 4, "((.16+.42(i/26)^.8)sin(pi v)cos(u)(1+.16sin(5u+i)sin(7v))+.5(i/26)^1.5*(M(i)*2-1)+.35(i/26)^2, (.16+.42(i/26)^.8)sin(pi v)sin(u)(1+.16sin(5u+i)sin(7v))+.5(i/26)^1.5*(N(i)*2-1), 1.95+2.0(i/26)+.04sin(t+i)+(.16+.36(i/26)^.8)cos(pi v)(1+.14sin(6u+2i)))", "mix(#6d6461,#c9c2bd,i/26)", { repeat: 26, fine: [44, 28], rough: 1 }),
    ],
    labels: [
      label("crater", "Crater", 0, ".34, -.1, 1.85", 74, -20, 2.4, "The bowl at the top. It forms when the rock over the vent is blown away or falls in.", [22, 30]),
      { ...label("layer", "Ash and lava layers", 1, "-.95, -.02, .55", -104, -40, 2.4, "Read them like the rings of a tree: the deepest layer is the oldest."), room: true },
      label("crust", "Crust", 1, "2.2, -.01, -.9", 50, 30, 2, "Solid rock, the outer skin of the Earth."),
      { ...label("chamber", "Magma chamber", 2, "-.55, -.04, -1.25", -104, 34, 2.4, "A store of melted rock at about 1 000 °C. Under the ground it is called magma. Outside, it is called lava."), room: true },
      { ...label("vent", "Main vent", 2, "0, -.05, .75", 118, -50, 2.4, "The pipe that leads the magma up."), room: true },
      { ...label("side", "Side vent", 2, ".75, -.05, .55", 96, -14, 3, "A crack where magma finds another way out."), room: true },
      label("lava", "Lava flow", 3, "-1.25, -.05, H(1.25)+.05", -84, -40, 2.4, "Most lava moves slower than you can walk. It burns and buries what it meets, and it becomes good soil much later."),
      label("ash", "Ash cloud", 4, ".3, -.4, 3.5", 90, -10, 1.7, "Tiny pieces of rock and glass, not smoke. Aeroplanes must stay away from it."),
    ],
  };
}

export function earth() {
  const part = make("earth"), label = labelled("earth");
  return {
    view: { size: 6.6, z: 2.7, yaw: 24, pitch: 14, zoom: 1, detail: "3" },
    vars: { c: [...open], w: [0, -1, 1, 0.02] },
    cut: "c",
    functions: [...plane,
      "N(x,y,z) = sin(1.9x+1.3y+.6)+sin(2.1y-1.5z+1.9)+sin(1.7z+1.2x+2.3)+.45sin(4.1x-3.3z)+.4sin(4.7y+3.9x+1)+.22sin(9x+7z)sin(8y-5z)", // hills and hollows
      "R(x,z) = sqrt(x^2+z^2)",
      "A(i) = pi/3*floor(i/9)", "B(i) = (1-2(floor(i/9)-2floor(i/18)))",
    ].join("\n"),
    steps: [
      ["Make a planet", "Land shows wherever the ground is higher than the sea. Slide $w$ to raise or lower the water."],
      ["Cut it open", "Turn on the cross section. The crust we live on is thinner, for its size, than the skin of an apple. Under it is the hot mantle."],
      ["Reach the core", "The outer core is melted iron and nickel. The inner core is as hot as the face of the Sun, yet solid, for the weight above it is so great."],
      ["Stir the mantle", "Hot rock creeps up, cools and sinks again, a few centimetres a year. It carries the continents along."],
      ["Switch on the magnet", "Moving iron in the outer core makes a magnetic field. It turns a compass, and shields us from the wind of the Sun."],
    ],
    views: [[6.6, 2.7, 24, 1], [6.6, 2.7, 16, 1.36], [6.6, 2.7, 20, 1.36], [6.6, 2.7, 12, 1.36], [7.6, 2.7, 18, 1.36]],
    nodes: [
      { id: "earth", name: "Earth", stage: 0, move: "0,0,2.7" },
      part("globe", "Crust and mantle", 0, ball("2.2", "0"), "mix(mix(mix(mix(#0d4f9e,#2f9ad0,S(1.6+N(x,y,z)-1.6w)),mix(#4c9a45,#c9a55c,S(1.3N(x,y,z)-1.1)),S(14(N(x,y,z)-.35-1.6w))),#f7fbff,max(S(9(abs(z)-2.02)),.85S(2sin(3z+2sin(2x+y))sin(4x-3y+2sin(3z))-1.05))),mix(mix(mix(#ffb347,#f0702a,S(1.35R(x,z)-1.6)),#c33d1e,S(40(R(x,z)-1.93))),#5b3a24,S(60(R(x,z)-2.13))),C(y,0))", { fine: [320, 170], rough: 0.35 }),
      part("outer", "Outer core", 2, ball("1.20", ".34"), "mix(#ffe45c,#ff9d1e,.5+.5sin(5x+2sin(4z+.5t))sin(5z+.7t))", { fine: [140, 80], glow: 0.45, rough: 0.4 }),
      part("inner", "Inner core", 2, bead(".42", "0", "-.24", "0"), "mix(#fffdf0,#ffe9a0,.5+.5sin(7u)sin(9v))", { fine: [70, 44], glow: 0.7, rough: 0.2 }),
      part("current", "Moving rock", 3, bead(".034+.024(i/9-floor(i/9))", "(1.66+.24cos(2pi i/9+.6t*B(i)))cos(A(i)+.36sin(2pi i/9+.6t*B(i)))", "-.02", "(1.66+.24cos(2pi i/9+.6t*B(i)))sin(A(i)+.36sin(2pi i/9+.6t*B(i)))"), "mix(#fff3b0,#8e1f12,.5+.5cos(2pi i/9+.6t*B(i)))", { repeat: 54, fine: [14, 10], glow: 0.5 }),
      part("field", "Magnetic field", 4, "((3.3sin(v)^3+.014cos(u))cos(pi/5*(i+.5)), (3.3sin(v)^3+.014cos(u))sin(pi/5*(i+.5)), 3.3sin(v)^2*cos(v)+.014sin(u))", "#3f8df5", { repeat: 10, range: ["0", "2pi", ".62", "pi-.62"], fine: [8, 90], glow: 0.7 }),
    ],
    labels: [
      label("crust", "Crust", 0, "2.17cos(.75), -.02, 2.17sin(.75)", 56, -34, 3.4, "Between 5 km thick under the sea and 70 km under high mountains. It is drawn too thick here so that you can see it."),
      { ...label("upper", "Upper mantle", 1, "2.03cos(2.35), -.02, 2.03sin(2.35)", -76, -34, 2.8, "Hot rock that is solid but can creep, like very stiff clay."), room: true },
      { ...label("lower", "Lower mantle", 1, "-1.55, -.02, .15", -120, -12, 2.4, "The thickest layer. It reaches down to 2 900 km."), room: true },
      { ...label("outer", "Outer core", 2, "-.75, -.36, -.5", -130, 60, 2.6, "Liquid iron and nickel, about 2 200 km thick."), room: true },
      { ...label("inner", "Inner core", 2, ".1, -.66, .1", 130, -70, 3.4, "A solid ball of iron a little smaller than the Moon, at more than 5 000 °C."), room: true },
      { ...label("current", "Convection", 3, "1.66cos(1.05), -.05, 1.66sin(1.05)", 90, -60, 2.8, "Hot rock rises because it is lighter, and cold rock sinks. Soup in a pot moves the same way."), room: true },
      label("field", "Magnetic field", 4, "3.3cos(pi/10), -.1, .1", 6, 40, 1.4, "The lines show which way a compass needle would point."),
    ],
  };
}
