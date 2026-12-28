/* The names of the parts of a model, however a book or a teacher puts them. Pure: no page needed. */

/** The same word however it is written: "The Mitochondria" is "mitochondrion". */
export const plain = (s) => String(s || "").toLowerCase().replace(/^(the|a|an) /, "").replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim()
  .split(" ").map((w) => ({ mitochondria: "mitochondrion", nuclei: "nucleus", atria: "atrium", teeth: "tooth", feet: "foot", alveoli: "alveolus", bronchi: "bronchus", villi: "villus", vertebrae: "vertebra" })[w] || (w.length > 3 ? w.replace(/(?<=[^su])s$/, "") : w)).join(" ");
/* names from other books for what the labels call something else */
const ALSO = {
  "windpipe": "trachea", "voice box": "larynx", "air sac": "alveolus", "gullet": "oesophagus|esophagus", "outer ear": "pinna|auricle", "eardrum": "tympanic membrane",
  "hammer": "malleus", "anvil": "incus", "stirrup": "stapes", "tube to the throat": "eustachian tube", "balance canal": "semicircular canal", "hearing nerve": "auditory nerve|cochlear nerve",
  "yellow spot": "fovea|macula", "vitreous humour": "vitreous humor", "aqueous humour": "aqueous humor", "sclera": "white of the eye", "golgi body": "golgi apparatus|golgi",
  "rough er": "rough endoplasmic reticulum|endoplasmic reticulum", "smooth er": "smooth endoplasmic reticulum", "grana": "thylakoid|granum", "filter": "glomerulus", "calyx": "calyce",
  "tricuspid valve": "right atrioventricular valve", "mitral valve": "bicuspid valve|left atrioventricular valve", "heart string": "tendon|chordae tendineae", "pacemaker": "sinoatrial node|sa node",
  "vena cava": "vena cavae", "canine": "canine tooth", "dentine": "dentin", "tusk": "ivory", "trunk": "proboscis", "chromatin": "chromosome", "centriole": "centrosome",
};
/** Every name a part goes by, in plain words. */
export const names = (text) => { const p = plain(text); return [p, ...(ALSO[p] || "").split("|").filter(Boolean)]; };
