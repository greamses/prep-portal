/* What PrepBoard may teach with from the library of 3D models (cartesian-art/js/space/lessons.js):
   each model's name, the words it is found by, and the parts it can point at.

     node scripts/board-models.mjs      writes server/lib/board-models.json and
                                        prepbot-board/js/board/model-list.js

   Run it when a model is added or its labels change; scripts/check-whiteboard.mjs says when it is due. */
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { lessons } from "../prep-math/activity/cartesian-art/js/space/lessons.js";
import { RECIPES } from "../prepbot-board/js/board/recipes.js";
import { OTHER_WORDS } from "../prep-math/activity/cartesian-art/js/space/shelves.js";

const at = (p) => fileURLToPath(new URL("../" + p, import.meta.url));
const NOT = new Set(["free"]); // an empty graph teaches nothing
const DULL = /^(mirror left and right|mountain|shade inside|cut edge.*|light from outside|train|side of the head|dashes|under the .*|plain head|ground|grass|floor|kerb|sea|soil|night sky|taper|table( cloth)?|rug|road|ceiling plate|.*, plain)$/i;

export function catalogue() {
  const editor = fs.readFileSync(at("prep-math/activity/cartesian-art/js/space/editor.js"), "utf8");
  const titles = Object.fromEntries([...editor.match(/^const MODELS = \{(.*)\};/m)[1].matchAll(/(\w+): "([^"]+)"/g)].map((m) => [m[1], m[2]]));
  return Object.keys(lessons).filter((k) => !NOT.has(k)).map((k) => {
    const doc = lessons[k]();
    const named = (doc.labels || []).map((l) => l.text), parts = named.length ? named : doc.nodes.filter((n) => !n.hidden && !DULL.test(n.name)).map((n) => n.name);
    return { key: k, title: titles[k] || k, words: OTHER_WORDS[k] || "", parts: [...new Set(parts)].slice(0, named.length ? 40 : 16), ...(doc.room && { inside: true }), ...(doc.cut && { opens: true }) };
  });
}
export const files = () => {
  const list = catalogue();
  return {
    "server/lib/board-models.json": JSON.stringify([...list, ...Object.entries(RECIPES).map(([key, { title, words, parts }]) => ({ key, title, words, parts: [...new Set(parts.map((p) => p.name).filter(Boolean))], ready: true }))], null, 1) + "\n",
    "prepbot-board/js/board/model-list.js": "/* The 3D models PrepBoard can call up. Written by scripts/board-models.mjs: do not edit. */\nexport const MODEL_LIST = " + JSON.stringify(list.map(({ key, title, words }) => ({ key, title, words })), null, 1) + ";\n",
  };
};
if (import.meta.url === pathToFileURL(process.argv[1]).href) for (const [p, text] of Object.entries(files())) { fs.writeFileSync(at(p), text); console.log("wrote", p); }
