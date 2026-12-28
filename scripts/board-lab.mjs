/* What the Chemistry Bench says is seen when two things are mixed, for PrepBoard's teacher to go by
   (server/lib/whiteboard-prompt.js), so that what it SAYS is what the glass on the board will show.

     node scripts/board-lab.mjs      writes server/lib/lab-facts.json

   Run it when the rules of the lab change (virtual-lab/chemistry-2d/js/chem.js);
   scripts/check-whiteboard.mjs says when it is due. */
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as chem from "../virtual-lab/chemistry-2d/js/chem.js";
import { labBook, nameOf, useChem } from "../prepbot-board/js/board/lab.js";
import { GLASS } from "../prepbot-board/js/board/glass3d.js";

const FILE = fileURLToPath(new URL("../server/lib/lab-facts.json", import.meta.url));
export function facts() {
  useChem(chem);
  const list = chem.REAGENTS.filter((r) => r.id !== "unk"), plain = (s) => s.replace(/ solution$/, ""), pairs = [];
  for (const a of list) for (const b of list) {
    if (a === b || a.kind === "indicator") continue;
    const m = labBook().work([{ op: "lab", id: "L", glass: [{ name: "test tube", holds: [a.id] }] }, { op: "mix", id: "x", on: "L", add: b.id }]).find((o) => o.op === "mix");
    const shows = m && m.seen !== "No visible change.";
    if (/^NaCl\(s\)/.test(m?.eq || "") && b.id !== "water") continue; // salt only dissolves, whatever the water has in it
    if (!m || (!m.eq && !(shows && b.kind === "indicator"))) continue;
    // the same two the other way round are told once, unless something else is seen
    if (pairs.some((p) => p[0] === plain(nameOf(b.id)) && p[1] === plain(nameOf(a.id)) && p[3] === (m.eq || ""))) continue;
    pairs.push([plain(nameOf(a.id)), plain(nameOf(b.id)), m.seen, m.eq || ""]);
  }
  return JSON.stringify({ glass: Object.keys(GLASS), substances: list.map((r) => plain(nameOf(r.id))), pairs }).replace(/\],\[/g, "],\n[") + "\n";
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) { const text = facts(); fs.writeFileSync(FILE, text); console.log("wrote", FILE, JSON.parse(text).pairs.length, "pairs", text.length); }
