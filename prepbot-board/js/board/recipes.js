/* ============================================================================
   PrepBoard — ready builds
   ----------------------------------------------------------------------------
   Things lessons ask for that are not in the library of 3D models, put together
   from the clues of build3d.js and looked at. PrepBot calls them by name
   ({"op":"model","name":"dna"}) and may add parts of its own to them; they are
   also what it can learn from when it builds something new.

   One entry: name, the words a lesson on it uses, and its parts. After a change
   run `node scripts/board-models.mjs`.
   ========================================================================== */
const H = 1.09; // from the middle of a methane or water molecule to a hydrogen, in this drawing
const bond = (to, thick = 0.16) => ({ form: "rod", from: [0, 0, 0], to, thick, color: "grey" });
const TETRA = [[0, 0, 1], [0.943, 0, -0.333], [-0.471, 0.816, -0.333], [-0.471, -0.816, -0.333]].map((p) => p.map((c) => +(c * 1.5).toFixed(3)));

/* the Moon at eight places on its way round (the Sun is on the left): over each dark ball lies a
   bright one, a hair nearer the Sun, so the half that shows bright is the half that is lit */
const PHASES = ["New Moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full Moon", "Waning gibbous", "Last quarter", "Waning crescent"]
  .map((name, i) => ({ name, form: "ball", size: 0.6, at: [+(2.4 * Math.cos(Math.PI * (1 + i / 4)) - 0.03).toFixed(3), +(2.4 * Math.sin(Math.PI * (1 + i / 4))).toFixed(3), 0], color: "cream" }));

/* a slice of a leaf, cut open towards the reader: what goes in, what comes out, and where the sugar is made */
const LEAF = [
  { name: "Upper skin", form: "box", size: [6.8, 2, 0.2], at: [0, 0.1, 2.12], color: "#dcebb4" },
  { name: "Palisade cells", form: "cylinder", size: 0.8, height: 1.45, at: [-2.98, 0, 1.25], color: "#a6d480", count: 8, step: [0.85, 0, 0] },
  { name: "Palisade cells", form: "cylinder", size: 0.8, height: 1.45, at: [-2.98, 0.85, 1.25], color: "#7cb556", count: 8, step: [0.85, 0, 0] },
  ...[[-0.17, 0.8], [0.17, 1.1], [-0.15, 1.42], [0.16, 1.72]].map(([x, z], i) => ({ name: "Chloroplasts", form: "ball", size: [0.3, 0.24, 0.2], at: [-2.98 + x, -0.35, z], color: "#2f7d32", count: 8, step: [0.85, 0, 0] })),
  { name: "Spongy cells", form: "blob", size: 0.95, at: [-2.9, 0.2, -0.15], color: "#a9d183", count: 2, step: [1.15, 0.1, -0.15] }, { name: "Spongy cells", form: "blob", size: 0.9, at: [-2.75, 0.3, -1.15], color: "#9cc876", count: 2, step: [1.05, 0, -0.1] },
  { name: "Spongy cells", form: "blob", size: 0.9, at: [0.55, 0.35, -1.2], color: "#9cc876", count: 3, step: [1.1, 0, 0.02] },
  { name: "Vein", form: "tube", points: [[3.6, 0.1, -0.25], [2.2, 0.1, -0.25], [0.7, 0.1, -0.1]], thick: 0.75, color: "glass" },
  { name: "Lower skin", form: "box", size: [2.3, 2, 0.2], at: [-2.25, 0.1, -1.95], color: "#dcebb4" }, { name: "Lower skin", form: "box", size: [3.3, 2, 0.2], at: [1.75, 0.1, -1.95], color: "#dcebb4" },
  { name: "Guard cells", form: "ball", size: [0.42, 1.3, 0.36], at: [-0.88, 0, -1.93], color: "#4c9a4e" }, { name: "Guard cells", form: "ball", size: [0.42, 1.3, 0.36], at: [-0.12, 0, -1.93], color: "#4c9a4e" },
  { name: "Sunlight", form: "arrow", from: [-3.1, -0.4, 4.3], to: [-2.3, -0.2, 2.5], thick: 0.13, color: "#f4b81e", glow: true, count: 4, step: [1.5, 0, 0] },
  { name: "Water", form: "stream", points: [[4.2, -0.05, -0.2], [2.2, -0.1, -0.15], [0.9, -0.3, 0], [0.4, -0.7, 1]], size: 0.2, count: 10, color: "blue" },
  { name: "Carbon dioxide", form: "stream", points: [[-1.6, -0.2, -3.6], [-0.55, 0, -2], [-0.7, -0.3, -0.6], [-1.3, -0.7, 0.9]], size: 0.22, count: 9, color: "#6b7178" },
  { name: "Oxygen", form: "stream", points: [[0, -0.7, 0.8], [-0.2, -0.3, -0.7], [-0.42, 0, -2], [0.9, -0.2, -3.6]], size: 0.2, count: 9, color: "red" },
  { name: "Sugar", form: "stream", points: [[1.4, -0.7, 1], [1.5, -0.4, 0.1], [2.4, -0.15, -0.4], [4.2, -0.05, -0.45]], size: [0.24, 0.24, 0.24], count: 8, color: "orange" },
];

export const RECIPES = {
  photosynthesis: { title: "Photosynthesis in a leaf", words: "photosynthesis leaf stoma stomata sunlight carbon dioxide oxygen glucose sugar chlorophyll chloroplast palisade spongy guard gas exchange transpiration food plant", parts: LEAF },
  water: { title: "Water molecule", words: "h2o molecule covalent bond polar hydrogen oxygen", parts: [
    { name: "Oxygen", form: "ball", size: 1.5, color: "red" }, { name: "Hydrogen", form: "ball", at: [H * 0.86, 0, -H * 0.67], size: 0.95, color: "white" }, { form: "ball", at: [-H * 0.86, 0, -H * 0.67], size: 0.95, color: "white" }] },
  methane: { title: "Methane molecule", words: "ch4 alkane tetrahedral hydrocarbon covalent organic molecule", parts: [
    { name: "Carbon", form: "ball", size: 1, color: "black" }, ...TETRA.map((p, i) => ({ name: i ? "" : "Hydrogen", form: "ball", at: p, size: 0.65, color: "white" })), ...TETRA.map((p, i) => ({ ...bond(p), name: i === 1 ? "Covalent bond" : "" }))] },
  carbondioxide: { title: "Carbon dioxide molecule", words: "co2 double bond linear molecule", parts: [
    { name: "Carbon", form: "ball", size: 0.9, color: "black" }, { name: "Oxygen", form: "ball", at: [1.7, 0, 0], size: 1.05, color: "red" }, { form: "ball", at: [-1.7, 0, 0], size: 1.05, color: "red" },
    { name: "Double bond", form: "rod", from: [0, 0, 0.15], to: [1.7, 0, 0.15], thick: 0.12, color: "grey" }, ...[[1.7, -0.15], [-1.7, 0.15], [-1.7, -0.15]].map(([x, z]) => ({ form: "rod", from: [0, 0, z], to: [x, 0, z], thick: 0.12, color: "grey" }))] },
  salt: { title: "Salt crystal", words: "sodium chloride nacl ionic lattice crystal giant ion", parts: [
    { name: "Chloride ion", form: "ball", at: [-1, -1, 1], size: 1.1, color: "green" }, { name: "Sodium ion", form: "ball", at: [0, -1, 1], size: 0.68, color: "purple" },
    ...[-1, 0, 1].flatMap((z) => [-1, 0, 1].map((y) => ({ form: "ball", at: [(y + z) % 2 ? 0 : -1, y, z], size: 1.1, color: "green", ...((y + z) % 2 ? {} : { count: 2, step: [2, 0, 0] }) }))),
    ...[-1, 0, 1].flatMap((z) => [-1, 0, 1].map((y) => ({ form: "ball", at: [(y + z) % 2 ? -1 : 0, y, z], size: 0.68, color: "purple", ...((y + z) % 2 ? { count: 2, step: [2, 0, 0] } : {}) })))] },
  atom: { title: "Carbon atom", words: "atomic structure proton neutron electron shell nucleus orbit bohr element isotope", parts: [
    { name: "Proton", form: "ball", at: [0.2, 0, 0.12], size: 0.34, color: "red" }, { name: "Neutron", form: "ball", at: [-0.2, -0.1, 0.12], size: 0.34, color: "grey" },
    { form: "ball", at: [0, 0, -0.17], size: 0.34, color: "red", count: 5, ring: 0.29 }, { form: "ball", at: [0, 0, 0.17], size: 0.34, color: "grey", count: 5, ring: 0.27, turn: [0, 0, 36] },
    { name: "First shell", form: "ring", size: 2.4, thick: 0.03, color: "grey" }, { name: "Second shell", form: "ring", size: 4.6, thick: 0.03, color: "grey" },
    { name: "Electron", form: "ball", size: 0.24, color: "blue", orbit: { radius: 1.19, speed: 1.6 }, count: 2, step: [0, 0, 0], twist: 180 }, { form: "ball", size: 0.24, color: "blue", orbit: { radius: 2.29, speed: 0.8 }, count: 4, step: [0, 0, 0], twist: 90 }] },
  dna: { title: "DNA", words: "double helix gene genetic base pair chromosome nucleotide inheritance", parts: [
    { name: "Backbone", form: "spiral", size: 2, height: 6, turns: 1.5, thick: 0.26, color: "blue" }, { form: "spiral", size: 2, height: 6, turns: 1.5, thick: 0.26, color: "red", turn: [0, 0, 180] },
    { name: "Base pair", form: "rod", from: [0, 0, 0], to: [0.98, 0, 0], thick: 0.15, color: "gold", at: [0, 0, -2.75], turn: [0, 0, 22.5], count: 12, step: [0, 0, 0.5], twist: 45 },
    { form: "rod", from: [-0.98, 0, 0], to: [0, 0, 0], thick: 0.15, color: "green", at: [0, 0, -2.75], turn: [0, 0, 22.5], count: 12, step: [0, 0, 0.5], twist: 45 }] },
  bridge: { title: "Suspension bridge", words: "suspension bridge cable tension tower deck forces anchorage", parts: [
    { name: "Deck", form: "box", size: [9, 1.3, 0.18], color: "stone" }, { name: "Tower", form: "box", size: [0.3, 1.6, 3.9], at: [-2.4, 0, 0.85], color: "red" }, { form: "box", size: [0.3, 1.6, 3.9], at: [2.4, 0, 0.85], color: "red" },
    ...[-0.62, 0.62].flatMap((y, i) => [{ name: i ? "" : "Main cable", form: "tube", points: [[-2.4, y, 2.75], [0, y, 0.55], [2.4, y, 2.75]], thick: 0.1, color: "steel" }, { form: "rod", from: [-2.4, y, 2.75], to: [-4.4, y, 0.1], thick: 0.1, color: "steel" }, { form: "rod", from: [2.4, y, 2.75], to: [4.4, y, 0.1], thick: 0.1, color: "steel" },
      ...[[0.8, 0.79], [1.6, 1.53]].flatMap(([x, z]) => [x, -x].map((q) => ({ form: "rod", from: [q, y, 0.05], to: [q, y, z], thick: 0.045, color: "steel", name: !i && q === 0.8 ? "Hanger" : "" })))]),
    { name: "Anchorage", form: "box", size: [0.7, 1.7, 0.7], at: [-4.5, 0, -0.2], color: "grey" }, { form: "box", size: [0.7, 1.7, 0.7], at: [4.5, 0, -0.2], color: "grey" }, { name: "River", form: "box", size: [9.4, 4, 0.08], at: [0, 0, -1.1], color: "water" }] },
  pulley: { title: "Movable pulley", words: "pulley pulleys rope lift effort load mechanical advantage simple machine", parts: [
    { name: "Beam", form: "box", size: [4, 0.7, 0.25], at: [0, 0, 3.2], color: "wood" }, { name: "Fixed pulley", form: "disc", size: 1, thick: 0.25, at: [0.5, 0, 2.2], turn: [90, 0, 0], color: "orange" }, { name: "Movable pulley", form: "disc", size: 1, thick: 0.25, at: [-0.5, 0, 0], turn: [90, 0, 0], color: "blue" },
    { form: "rod", from: [0.5, -0.2, 2.2], to: [0.5, -0.2, 3.1], thick: 0.08, color: "steel" }, { form: "rod", from: [-1, 0, 0], to: [-1, 0, 3.1], thick: 0.08, color: "cream" }, { name: "Rope", form: "rod", from: [0, 0, 0], to: [0, 0, 2.2], thick: 0.08, color: "cream" },
    { name: "Effort", form: "rod", from: [1, 0, 2.2], to: [1.4, 0, -0.4], thick: 0.08, color: "cream" }, { form: "cone", size: 0.35, height: 0.5, at: [1.44, 0, -0.65], turn: [180, 0, 0], color: "red" }, { form: "tube", points: [[0, 0, 2.2], [0.5, 0, 3.2], [1, 0, 2.2]], thick: 0.08, color: "cream" }, { form: "tube", points: [[-1, 0, 0], [-0.5, 0, -1], [0, 0, 0]], thick: 0.08, color: "cream" },
    { form: "rod", from: [-0.5, -0.2, 0], to: [-0.5, -0.2, -1], thick: 0.08, color: "steel" }, { name: "Load", form: "box", size: [1.2, 1, 0.9], at: [-0.5, 0, -1.45], color: "purple" }] },
  lever: { title: "Lever", words: "lever levers fulcrum pivot seesaw moment moments effort load balance turning simple machine", parts: [
    { name: "Fulcrum", form: "pyramid", size: 1.2, height: 1, at: [0, 0, 0.5], color: "orange" }, { name: "Beam", form: "box", size: [6.4, 0.7, 0.16], at: [0, 0, 1.08], color: "wood" }, { name: "Load", form: "box", size: [0.9, 0.7, 0.9], at: [-1.4, 0, 1.6], color: "purple" }, { name: "Effort", form: "rod", from: [2.9, 0, 3], to: [2.9, 0, 1.6], thick: 0.12, color: "red" }, { form: "cone", size: 0.4, height: 0.45, at: [2.9, 0, 1.4], turn: [180, 0, 0], color: "red" }] },
  ramp: { title: "Inclined plane", words: "inclined inclination ramp slope friction simple machine wedge", parts: [
    { name: "Ramp", form: "wedge", size: [5, 1.6, 2], at: [0, 0, 1], color: "wood" }, { name: "Load", form: "box", size: [0.9, 0.9, 0.7], at: [-0.13, 0, 1.38], turn: [0, -21.8, 0], color: "purple" }, { name: "Effort", form: "rod", from: [0.35, 0, 1.6], to: [1.75, 0, 2.16], thick: 0.1, color: "red" }, { form: "cone", size: 0.32, height: 0.42, at: [1.93, 0, 2.23], turn: [0, 68.2, 0], color: "red" }] },
  magnet: { title: "Bar magnet", words: "magnet magnets magnetic magnetism field pole poles attract repel", parts: [
    { name: "North pole", form: "box", size: [1.4, 0.6, 0.5], at: [0.7, 0, 0], color: "red" }, { name: "South pole", form: "box", size: [1.4, 0.6, 0.5], at: [-0.7, 0, 0], color: "blue" },
    ...[1, -1].flatMap((s) => [[1.5, 1.4, 1.1], [2.4, 2.9, 2]].map(([x, z], i) => ({ name: s > 0 && !i ? "Field line" : "", form: "tube", points: [[1.35, 0, 0], [x, 0, s * z], [-x, 0, s * z], [-1.35, 0, 0]], thick: 0.05, color: "teal" }))),
    ...[1, -1].flatMap((s) => [[1.5, 1.4], [2.4, 2.9]].map(([x, z]) => ({ form: "tube", points: [[1.35, 0, 0], [x, s * z, 0], [-x, s * z, 0], [-1.35, 0, 0]], thick: 0.05, color: "teal" })))] },
  solids: { title: "Solid shapes", words: "solid solids 3d shapes prism pyramid cube cuboid cylinder sphere cone faces edges vertices volume surface area", parts: [
    { name: "Cube", form: "box", size: 1.3, at: [-3, 0, 0.65], color: "red" }, { name: "Cuboid", form: "box", size: [2, 1.1, 0.9], at: [-0.7, 0, 0.45], color: "orange" }, { name: "Cylinder", form: "cylinder", size: 1.2, height: 1.6, at: [1.6, 0, 0.8], color: "yellow" },
    { name: "Sphere", form: "ball", size: 1.4, at: [-2.4, 2.2, 0.7], color: "green" }, { name: "Cone", form: "cone", size: 1.4, height: 1.8, at: [-0.2, 2.2, 0.9], color: "blue" }, { name: "Pyramid", form: "pyramid", size: 1.5, height: 1.7, at: [2, 2.2, 0.85], color: "purple" }] },
  eclipse: { title: "Eclipse of the Sun", words: "eclipse eclipses solar umbra penumbra", parts: [
    { name: "Sun", form: "ball", size: 2.4, at: [-4, 0, 0], color: "yellow", glow: true }, { name: "Moon", form: "ball", size: 0.75, at: [0.9, 0, 0], color: "silver" }, { name: "Earth", form: "ball", size: 1.3, at: [3.4, 0, 0], color: "blue" }, { name: "Shadow of the Moon", form: "cone", size: 0.72, height: 1.95, at: [1.9, 0, 0], turn: [0, 90, 0], color: "black", clear: true }, { name: "Orbit of the Moon", form: "ring", size: 5, thick: 0.03, at: [3.4, 0, 0], color: "grey" }] },
  moonphases: { title: "Phases of the Moon", words: "moon phase phases lunar month crescent gibbous quarter waxing waning full shape", parts: [
    { name: "Sun", form: "ball", size: 1.8, at: [-4.8, 0, 0], color: "yellow", glow: true }, { name: "Earth", form: "ball", size: 0.95, color: "blue" }, ...PHASES, { form: "ball", size: 0.6, color: "black", count: 8, ring: 2.4 }, { name: "Orbit of the Moon", form: "ring", size: 4.8, thick: 0.03, color: "grey" }] },
  pendulum: { title: "Pendulum", words: "pendulum oscillation period swing simple harmonic amplitude", parts: [
    { name: "Support", form: "box", size: [3, 0.6, 0.2], at: [0, 0, 3.2], color: "wood" }, { name: "String", form: "rod", from: [0, 0, 3.1], to: [1.3, 0, 0.3], thick: 0.05, color: "cream" }, { name: "Bob", form: "ball", size: 0.7, at: [1.42, 0, 0.04], color: "gold" }, { name: "Middle position", form: "rod", from: [0, 0, 3.1], to: [0, 0, -0.35], thick: 0.025, color: "grey" }, { name: "Swing", form: "tube", points: [[1.4, 0, 0], [0, 0, -0.35], [-1.4, 0, 0]], thick: 0.04, color: "blue" }] },
  virus: { title: "Virus", words: "virus viruses viral corona infection spike protein pathogen", parts: [
    { name: "Envelope", form: "ball", size: 2.8, color: "teal" }, ...[-1.1, -0.6, 0, 0.6, 1.1].flatMap((z, i) => { const r = Math.sqrt(1.62 ** 2 - z * z), count = [6, 9, 11, 9, 6][i]; return [{ name: i === 3 ? "Spike" : "", form: "ball", at: [0, 0, z], size: 0.34, count, ring: r, color: "red" }]; }), { form: "ball", at: [0, 0, 1.62], size: 0.34, color: "red" }, { form: "ball", at: [0, 0, -1.62], size: 0.34, color: "red" }] },
  bacterium: { title: "Bacterium", words: "bacteria bacterium bacterial prokaryote prokaryotic flagellum plasmid germ", parts: [
    { name: "Cell wall", form: "ball", size: [4, 1.8, 1.8], color: "green", clear: true }, { name: "DNA loop", form: "ring", size: [1.7, 0.7, 1], thick: 0.14, color: "orange", turn: [35, 0, 0] }, { name: "Plasmid", form: "ring", size: 0.45, thick: 0.09, at: [1.2, 0, 0.1], color: "purple" }, { name: "Ribosome", form: "ball", size: 0.13, at: [0, 0, -0.35], count: 12, ring: 0.62, color: "blue" },
    { name: "Flagellum", form: "tube", points: [[-1.95, 0, 0], [-2.8, 0, 0.7], [-3.6, 0, -0.6], [-4.5, 0, 0.3]], thick: 0.1, color: "brown" }, { form: "tube", points: [[-1.9, 0.2, 0.1], [-2.7, 0.7, -0.3], [-3.4, 0.4, 0.6], [-4.2, 1, 0.2]], thick: 0.1, color: "brown" }] },
  windmill: { title: "Windmill", words: "windmill windmills wind turbine turbines blade blades renewable generator electricity energy", parts: [
    { name: "Tower", form: "tube", points: [[0, 0, -2.6], [0, 0, 1.4]], thick: 0.32, color: "white" }, { name: "Generator", form: "box", size: [0.5, 1.2, 0.5], at: [0, 0.15, 1.6], color: "steel" }, { name: "Hub", form: "ball", size: 0.5, at: [0, -0.6, 1.6], color: "red" },
    { name: "Blade", form: "ball", size: [0.34, 0.08, 2.3], at: [0, -0.62, 2.85], color: "sky" }, { form: "ball", size: [0.34, 0.08, 2.3], at: [1.08, -0.62, 0.975], turn: [0, 120, 0], color: "sky" }, { form: "ball", size: [0.34, 0.08, 2.3], at: [-1.08, -0.62, 0.975], turn: [0, 240, 0], color: "sky" },
    { name: "Wind", form: "rod", from: [-1.2, -4.6, 2.2], to: [-1.2, -1.7, 2.2], thick: 0.08, color: "teal" }, { form: "cone", size: 0.26, height: 0.36, at: [-1.2, -1.55, 2.2], turn: [-90, 0, 0], color: "teal" }, { form: "rod", from: [-1.2, -4.6, 0.4], to: [-1.2, -1.7, 0.4], thick: 0.08, color: "teal" }, { form: "cone", size: 0.26, height: 0.36, at: [-1.2, -1.55, 0.4], turn: [-90, 0, 0], color: "teal" },
    { name: "Ground", form: "disc", size: 3, thick: 0.12, at: [0, 0, -2.65], color: "leaf" }] },
};
