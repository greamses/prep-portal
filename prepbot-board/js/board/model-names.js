/* PrepBoard — which 3D model a word means.
   Pure: no DOM — node-testable. */
import { MODEL_LIST } from "./model-list.js";
import { RECIPES } from "./recipes.js";

const plain = (s) => String(s || "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\b(the|a|an|human|real|realistic|3d|model|of|diagram)\b/g, " ").replace(/\s+/g, " ").trim();
const one = (s) => plain(s).split(" ").map((w) => (w.length > 3 ? w.replace(/(?<=[^su])s$/, "") : w)).join(" ");
/* what a teacher calls them */
const ALSO = { "animal cell": "cell", "plant cell": "plant", "digestive system": "gut", "digestive tract": "gut", stomach: "gut", intestine: "gut", lung: "lungs", "respiratory system": "lungs", "solar system": "planets", "santa claus": "real", santa: "real", "father christmas": "real", "christmas tree": "tree", sunflower: "flower", "hot air balloon": "balloon", seashell: "shell", "excretory system": "kidney", nephron: "kidney", eyeball: "eye", molar: "tooth", "circulatory system": "heart", "structure earth": "earth", "earth layer": "earth", ray: "manta", "bird paradise": "strelitzia" };
const BY = new Map();
for (const { key, title } of MODEL_LIST) BY.set(one(title), key);
for (const [w, key] of Object.entries(ALSO)) if (MODEL_LIST.some((m) => m.key === key)) BY.set(w, key);

/** The ready build a name means, or null: "dna", "a suspension bridge". */
const READY = new Map(Object.entries(RECIPES).flatMap(([key, { title }]) => [[key, key], [one(title), key]]));
for (const [w, key] of Object.entries({ leaf: "photosynthesis", "leaf cross section": "photosynthesis", "inside leaf": "photosynthesis", "water molecule": "water", h2o: "water", "carbon atom": "atom", "double helix": "dna", "carbon dioxide": "carbondioxide", "sodium chloride": "salt", "inclined plane": "ramp", "seesaw": "lever", "solar eclipse": "eclipse", "moon phases": "moonphases", "the moon": "moonphases", bacteria: "bacterium", "3d shape": "solids" })) READY.set(one(w), key);
export const readyNamed = (name) => { const key = String(name || "").toLowerCase().trim(); return Object.hasOwn(RECIPES, key) ? key : READY.get(one(name)) || null; };

/** The key of the model a name means, or null. */
export function modelNamed(name) {
  const key = String(name || "").toLowerCase().trim();
  return MODEL_LIST.some((m) => m.key === key) ? key : BY.get(one(name)) || null;
}
export const titleOf = (key) => MODEL_LIST.find((m) => m.key === key)?.title || key;

/* what may stand before a name without changing the thing: a big elephant is an elephant, a sea lion is no lion */
const LOOKS = new Set("big large small little tiny baby young adult wild african asian indian tall beautiful colourful colorful bright cute happy friendly detailed simple green red blue yellow white pink purple orange striped spotted healthy normal labelled labeled whole single typical garden".split(" "));
/** A picture asked for in words that the library already has: "a realistic elephant standing in the grass". */
export function modelInWords(prompt) {
  const thing = String(prompt || "").toLowerCase().split(/\b(?:with|showing|in|on|at|near|beside|and|labelled|from|of)\b|[,.;:]/)[0];
  const words = one(thing).split(" ").filter((w) => !/ing$/.test(w));
  for (const long of [3, 2, 1]) { const m = words.length >= long && BY.get(words.slice(-long).join(" ")); if (m && words.slice(0, -long).every((w) => LOOKS.has(w))) return m; }
  return null;
}
