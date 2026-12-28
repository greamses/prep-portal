/* ============================================================================
   PrepBoard — what really happens when things are mixed
   ----------------------------------------------------------------------------
   PrepBot says what is put into which glass. What is then seen (the colour, a
   precipitate, a gas, the equation) is worked out by the Chemistry Bench's own
   rules (virtual-lab/chemistry-2d/js/chem.js), never by the AI. The answer is
   kept in the op as `made`, so a board that is put back needs no chemistry.

   Pure once the rules are loaded — node-testable (scripts/check-whiteboard.mjs).
   ========================================================================== */
import { GLASS } from "./glass3d.js";

let C = null;
export const useChem = (m) => { C = m; }; // for the tests, which have no pages to load it from
export const loadChem = async () => (C ||= await import("/virtual-lab/chemistry-2d/js/chem.js"));
export const needsChem = (ops) => (ops || []).some((o) => o?.op === "lab" || o?.op === "mix");

const simple = (s) => String(s || "").toLowerCase().replace(/sulph/g, "sulf").replace(/aluminum/g, "aluminium").replace(/[₀-₉]/g, (d) => "₀₁₂₃₄₅₆₇₈₉".indexOf(d)).replace(/\((aq|s|l|g)\)/g, "")
  .replace(/\b(solution|aqueous|some|a|an|the|few|drops|of|piece|pieces|ribbon|strip|granules|powder|filings|turnings|clean|dil|acidified|indicator)\b/g, " ").replace(/[^a-z0-9()]+/g, " ").replace(/\s+/g, " ").trim();
const ALSO = {
  hcl: "hydrochloric acid, dilute hydrochloric acid", h2so4: "sulfuric acid, dilute sulfuric acid", naoh: "sodium hydroxide, caustic soda, alkali", nh3: "ammonia, ammonium hydroxide, nh4oh",
  cuso4: "copper sulfate, copper(ii) sulfate, blue vitriol", feso4: "iron(ii) sulfate, iron sulfate, ferrous sulfate", fecl3: "iron(iii) chloride, iron chloride, ferric chloride", pbno3: "lead nitrate, lead(ii) nitrate, pb(no3)2",
  caco3: "marble, marble chips, calcium carbonate, limestone, chalk", cuo: "copper oxide, copper(ii) oxide", mno2: "manganese dioxide, manganese(iv) oxide", phph: "phenolphthalein", mo: "methyl orange", ui: "universal",
  water: "distilled water, h2o", h2o2: "hydrogen peroxide", bicarb: "baking soda, sodium bicarbonate, sodium hydrogencarbonate, nahco3", also4: "aluminium sulfate, al2(so4)3", clw: "chlorine water, chlorine", brw: "bromine water, bromine", i2aq: "iodine solution",
};
/** The id of a substance the lab has, or null. */
export function substance(word) {
  const w = simple(word), strong = /\bconc/.test(w), bare = w.replace(/\b(concentrated|conc)\b/g, "").replace(/\s+/g, " ").trim();
  if (!bare || !C) return null;
  const list = C.REAGENTS.filter((r) => r.id !== "unk" && !!r.conc === strong);
  const names = (r) => [r.id, simple(r.formula), simple(r.name), simple(r.name).replace(/\b(dilute|concentrated)\b/g, "").trim(), ...(ALSO[r.id] || "").split(", ").map(simple)].filter(Boolean);
  return (list.find((r) => names(r).includes(bare)) || list.find((r) => names(r).some((x) => x.length > 5 && ` ${bare} `.includes(` ${x} `))))?.id || null;
}
export const nameOf = (id) => C.reagent(id)?.name.replace(/^dilute /, "") || "";

/* an acid and an alkali look the same before and after, so the Bench says nothing of it; the equation is there all the same */
const NEUTRAL = { hcl: { naoh: "HCl(aq) + NaOH(aq) -> NaCl(aq) + H2O(l)", nh3: "HCl(aq) + NH3(aq) -> NH4Cl(aq)" }, h2so4: { naoh: "H2SO4(aq) + 2NaOH(aq) -> Na2SO4(aq) + 2H2O(l)", nh3: "H2SO4(aq) + 2NH3(aq) -> (NH4)2SO4(aq)" } };
const neutral = (held, id) => held.map((h) => NEUTRAL[h]?.[id] || NEUTRAL[id]?.[h]).find(Boolean);

const LUMPS = new Set(["K", "Na", "Ca", "Mg", "Zn", "Fe", "Pb", "Cu", "Ag", "CaCO3"]); // lies there in pieces; the rest is a powder
const FULL = 8; // portions that fill a glass as far as it is filled here
function seen(t, name, gas) {
  const sp = C.speciate(t), l = C.look(t, sp), { ppt, metal, solid } = C.sediment(t, sp), round = (rgb) => rgb.map(Math.round);
  const powder = [...ppt, ...solid.filter((s) => !LUMPS.has(s.key))], lumps = [...metal, ...solid.filter((s) => LUMPS.has(s.key))], coat = metal.find((m) => m.deposit) || lumps[0];
  const much = powder.reduce((s, p) => s + p.n, 0), sum = powder.reduce((s, p) => s.map((c, i) => c + p.rgb[i] * p.n), [0, 0, 0]), wide = GLASS[name].w;
  return {
    level: +Math.min(1, t.vol / FULL).toFixed(3), rgb: round(l.rgb), a: +l.a.toFixed(2),
    bed: much ? +Math.max(0.35, Math.min(3, (0.55 * much + 0.4) / (0.5 + 0.5 * wide))).toFixed(2) : 0, ...(much && { bedRgb: round(sum.map((c) => c / much)) }),
    bits: lumps.length ? 1 : 0, ...(coat && { bitsRgb: round(coat.rgb) }), gas: gas || null,
  };
}

/** "Cu(OH)2(s)" and so on, set as chemistry. */
export const equation = (eq) => String(eq || "").split(/\s+/).map((w) => (w === "->" ? "→" : w === "+" ? "+" : `$\\mathrm{${w.replace(/\^(\d*[+-])/g, "^{$1}").replace(/([A-Za-z)\]])(\d+)/g, "$1_{$2}").replace(/\((aq|s|l|g)\)$/, "\\,($1)")}}$`)).join(" ");

/** A lesson's glasses, so that each thing is added to what is there already. */
export function labBook() {
  const labs = new Map(), said = new Set(); // the equations that are on the board
  const bones = (s) => String(s).replace(/\\(mathrm|text|rightarrow|to)\b/g, "").replace(/\((aq|s|l|g)\)/g, "").replace(/[^A-Za-z0-9]/g, "");
  const put = (t, id, much) => {
    const kind = C.reagent(id).kind, n = kind === "solution" ? Math.min(much, C.roomIn(t)) : 1;
    return n > 0.01 ? C.add(t, id, n) : { refused: "full" };
  };
  function lab(op) {
    const glasses = op.glass.map((g) => {
      const t = C.newTube(FULL + 4), holds = (g.holds || []).map(substance).filter(Boolean);
      // an indicator needs a liquid to go into
      holds.sort((a, b) => (C.reagent(a).kind === "indicator") - (C.reagent(b).kind === "indicator"));
      const each = GLASS[g.name].stand ? FULL : 3;
      for (const id of holds) put(t, id, each);
      return { name: g.name, t, holds };
    });
    labs.set(op.id, glasses);
    return { ...op, glass: op.glass.map((g, i) => ({ ...g, ...(glasses[i].holds.length && { holds: glasses[i].holds.map(nameOf) }), made: glasses[i].holds.length ? seen(glasses[i].t, g.name, null) : g.liquid ? null : { level: 0, rgb: [207, 230, 240], a: 0.2, bed: 0, bits: 0 } })) };
  }
  function mix(op) {
    const glasses = labs.get(op.on);
    if (!glasses) return null;
    let to = typeof op.to === "number" ? op.to - 1 : glasses.findIndex((g) => g.name === op.to);
    const from = op.add ? null : glasses.findIndex((g) => GLASS[g.name].stand);
    if (!glasses[to]) to = glasses.findIndex((g) => !GLASS[g.name].stand);
    const g = glasses[to], id = op.add ? substance(op.add) : glasses[from]?.holds[0];
    if (!g || !id) return null;
    const what = C.reagent(id), was = C.look(g.t).name;
    let res;
    if (from !== null && from >= 0) { // the tap is open until the colour turns: a titration
      for (let k = 0; k < 160; k++) { res = put(g.t, id, 0.05); if (res.refused || C.look(g.t).name !== was) break; }
      const burette = glasses[from].t;
      burette.vol = Math.max(0.5, burette.vol * 0.38);
    } else res = put(g.t, id, op.much === "drops" ? 0.25 : op.much === "excess" ? 5 : 3);
    if (res.refused) return null;
    const last = res.obs?.filter((o) => o.text !== "No visible change.") || [], made = seen(g.t, g.name, (res.flags.find((f) => /^gas:/.test(f)) || "").slice(4) || null);
    if (from !== null && from >= 0 && g.t.ind.includes("phph")) { made.rgb = [246, 168, 200]; made.a = 0.3; } // the first drop that turns it: a faint pink
    const eq = last.map((o) => o.full || o.eq).find(Boolean) || neutral(g.holds, id), pour = C.look(Object.assign(C.newTube(12), { vol: 1, aq: { ...(what.adds || {}) } }));
    const { ppt, metal, solid } = C.sediment(g.t);
    g.holds.push(id);
    return { ...op, to: to + 1, name: nameOf(id), made, kind: what.kind,
      drop: { rgb: (what.kind === "solid" ? (metal[0] || solid[0] || ppt[0])?.rgb : pour.rgb)?.map(Math.round) || [207, 230, 240], a: +pour.a.toFixed(2) },
      ...(from !== null && from >= 0 && { from: from + 1, left: { ...seen(glasses[from].t, "burette", null) } }),
      seen: last.map((o) => o.text).join(" ").slice(0, 160) || "No visible change.", ...(eq && { eq }) };
  }
  return {
    /** A beat's ops, with what the lab says happens put in, and the equation written by the board itself. */
    work(ops) {
      if (!C) return ops;
      return ops.flatMap((o) => {
        if (o.op === "lab") return [lab(o)];
        if (o.op === "liquid" && labs.get(o.on)?.some((g) => g.holds.length)) return []; // real substances have their own colour
        if (o.op === "write" && /→|->|\\rightarrow|\\to\b/.test(o.text) && said.has(bones(o.text))) return []; // PrepBot's own copy of it
        if (o.op !== "mix") return [o];
        const done = mix(o);
        if (!done) return [];
        if (!done.eq || said.has(bones(done.eq))) return [done];
        said.add(bones(done.eq));
        return [done, { op: "write", id: `${o.id}eq`, text: equation(done.eq), as: "step", tone: "blue" }];
      });
    },
    /** A new board (nothing), or one that is put back: what is in its glasses is found again from what was done. */
    again(ops = []) { labs.clear(); said.clear(); this.work(ops.filter((o) => o.op === "lab" || o.op === "mix")); },
  };
}
