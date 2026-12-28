/* ============================================================================
   PrepBoard — only the parts a lesson needs
   ----------------------------------------------------------------------------
   A model of the library is a list of named equations. PrepBot says which it
   wants in plain words ("aorta", "left ventricle"); the equations those words
   mean are switched on, and the others are taken out, so they are neither seen
   nor worked out. More are switched on as the lesson comes to them.

     const parts = partsOf(doc);     // everything is on
     parts.only(["aorta"]);          // that and nothing else
     parts.add(["left ventricle"]);  // → the ids that were off and are on now
     parts.said("the blood goes up through the aorta")  → ["Aorta"]

   Pure: no DOM — node-testable (scripts/check-whiteboard.mjs).
   ========================================================================== */
import { names, plain } from "../../../prep-math/activity/cartesian-art/js/space/words.js";

/* too common a word to switch something on just because it was spoken */
const COMMON = new Set("ring leave leaf back front eye light head edge body blood air water food base top fat rim skin string stem hair letter cap ground letter of the dna sound".split(" "));

export function partsOf(doc) {
  const eqs = new Map(doc.nodes.filter((n) => n.eq !== undefined).map((n) => [n.id, n.eq]));
  const stages = new Map((doc.labels || []).map((l) => [l, l.stage || 0]));
  const family = (id) => {
    const all = new Set([id]);
    for (const n of doc.nodes) if (all.has(n.parent)) all.add(n.id);
    return [...all].filter((x) => eqs.has(x));
  };
  /* every name, and the equations behind it */
  const list = [];
  const put = (name, ids) => { if (name && ids.length && ids.length < eqs.size) list.push({ name, says: names(name), ids }); };
  for (const l of doc.labels || []) { const of = l.of || l.parent; if (of) put(l.text, family(of)); }
  for (const n of doc.nodes) put(n.name, family(n.id));
  let on = new Set(eqs.keys());

  function match(word) {
    const want = plain(word);
    if (!want) return [];
    const exact = list.filter((p) => p.says.includes(want));
    if (exact.length) return exact;
    if (want.length < 4) return [];
    const near = list.filter((p) => p.says.some((s) => s.length > 3 && (` ${s} `.includes(` ${want} `) || ` ${want} `.includes(` ${s} `))));
    return near;
  }
  /** Which equations some words mean. */
  const meant = (words) => new Set((words || []).flatMap((w) => match(w).flatMap((p) => p.ids)));
  function set(next) {
    const fresh = new Set([...next].filter((id) => !on.has(id)));
    on = new Set(next);
    for (const n of doc.nodes) if (eqs.has(n.id)) { if (on.has(n.id)) n.eq = eqs.get(n.id); else delete n.eq; }
    /* a part that is off is not named either */
    for (const [l, stage] of stages) { const of = l.of || l.parent, ids = of ? family(of) : []; l.stage = ids.length && !ids.some((id) => on.has(id)) ? 99 : stage; }
    return fresh;
  }
  return {
    get on() { return on; },
    get whole() { return on.size === eqs.size; },
    /** Does this model name what is in it? (An animal is looked at whole; an organ is taught in parts.) */
    named: (doc.labels || []).some((l) => l.of),
    match: (word) => [...new Set(match(word).map((p) => p.name))],
    /** These parts and no others. False when none of the words is a part. */
    only(words) { const ids = meant(words); if (!ids.size) return false; set(ids); return true; },
    add(words) { return set(new Set([...on, ...meant(words)])); },
    off(words) { const gone = meant(words), left = [...on].filter((id) => !gone.has(id)); if (left.length) set(left); },
    all: () => set([...eqs.keys()]),
    /** What is seen of it at first: the first step of its own building, before anything moves in it. */
    first() { const ids = doc.nodes.filter((n) => eqs.has(n.id) && !(n.stage > 0) && !n.hidden && !n.moves).map((n) => n.id); if (ids.length) set(ids); },
    /** The parts named in a spoken sentence. */
    said(text) {
      const heard = ` ${plain(text)} `;
      return [...new Set(list.filter((p) => p.says.some((s) => s.length > 3 && !COMMON.has(s) && heard.includes(` ${s} `))).map((p) => p.name))];
    },
  };
}
