/* ============================================================================
   Geometry Workbook — what makes THIS workbook this workbook
   ----------------------------------------------------------------------------
   The bench, the paper, the pagination, the seed, the byline and the watermark
   all come from /utils/components/workbook/. What is left here is the two
   dials, and what opens each section — the worked example at the Show me
   level, and the protractor to cut out, which prints at every level because
   it is an instrument and not an example.
   ========================================================================== */

import { GROUPS, LEVELS, HELP } from "./exercises.js";
import { SUBJECT, LIVE, WORKBOOK } from "./subject.js";
import { ICON } from "./icons.js";
import { mountBuilder } from "/utils/components/workbook/rail.js";
import { onAdmin } from "/utils/components/workbook/admin.js";

const $ = (id) => document.getElementById(id);

/**
 * A brand-new visitor's first workbook walks the chapter's spine: find the
 * 180 with a protractor, cut shapes into triangles, use the 180, then the rule
 * for any shape. Weighted to the front — the paper a child does first should
 * be one they can finish.
 */
const STARTER = {
  "tri-measure": 2,
  "tri-tear": 1,
  "decomp-draw": 4,
  "tri-missing": 6,
  "poly-sum": 4,
};

function fillMenu(id, table) {
  const sel = $(id);
  sel.innerHTML = "";
  Object.values(table).forEach((v) => {
    const o = document.createElement("option");
    o.value = v.id;
    o.textContent = v.label;
    sel.appendChild(o);
  });
}

fillMenu("gw-level", LEVELS);
fillMenu("gw-help", HELP);

mountBuilder({
  subject: SUBJECT,
  /* printing needs a subscription — see /utils/components/workbook/print-pass.js */
  print: { workbook: WORKBOOK.id, label: WORKBOOK.label },
  /* the page is open to everyone; chapter 1 is free, the rest need a plan */
  free: { chapters: 1, feature: "prep-math-activities", part: WORKBOOK.id },
  interactive: LIVE,
  store: "gw-workbook-v1",
  groups: GROUPS,
  glyphs: {
    /* chapter 2, moved in from the Maths Workbook */
    "angle-name": ICON.angle,
    "angle-measure": ICON.protractor,
    "tri-sum": ICON.triangle,
    decomp: ICON.cut,
    "tri-inside": ICON.missing,
    "poly-sum": ICON.polygon,
    "poly-each": ICON.each,
    "geo-words": ICON.words,
    exterior: ICON.exterior,
    parallel: ICON.parallel,
    transversal: ICON.transversal,
    "tr-angles": ICON.trAngles,
    "acute-obtuse": ICON.acuteObtuse,
    "vert-opp": ICON.vertOpp,
    corresponding: ICON.corresponding,
    alternate: ICON.alternate,
    "co-interior": ICON.coInterior,
    "co-exterior": ICON.coExterior,
    "multi-trans": ICON.multiTrans,
    "tri-trans": ICON.triTrans,
    fev: ICON.cube,
    sticks: ICON.sticks,
    surfaces: ICON.cylinder,
    bases: ICON.prismBase,
    "pp-bases": ICON.prismBase,
    "pp-sides": ICON.pyramid,
    nets: ICON.net,
    "fev-rule": ICON.rule,
    sa: ICON.net,
    vol: ICON.cube,
    real: ICON.words,
    open1: ICON.openBox,
    open2: ICON.tube,
    frustum: ICON.frustum,
    "py-right": ICON.rightTri,
    "py-sides": ICON.hyp,
    "py-squares": ICON.pySquares,
    "py-sum": ICON.pySum,
    "py-diff": ICON.pyDiff,
    "py-formula": ICON.pyFormula,
    "py-triples": ICON.triples,
    "tf-intro": ICON.tfIntro,
    "tf-translate": ICON.tfTranslate,
    "tf-reflect": ICON.tfReflect,
    "tf-rotate": ICON.tfRotate,
    "tf-scale": ICON.tfScale,
    "tf-describe": ICON.tfDescribe,
    "ci-parts": ICON.ciParts,
    "ci-iso": ICON.ciIso,
    "ci-centre": ICON.ciCentre,
    "ci-semi": ICON.ciSemi,
    "ci-same": ICON.ciSame,
    "ci-cyclic": ICON.ciCyclic,
    "ci-tangent": ICON.ciTangent,
    "ci-chord": ICON.ciChord,
    "ci-alt": ICON.ciAlt,
    "ci-reason": ICON.ciReason,
    "la-paths": ICON.laPaths,
    "la-name": ICON.laName,
    "la-kinds": ICON.laKinds,
    "la-line": ICON.laLine,
    "la-point": ICON.laPoint,
    "la-vo": ICON.laVo,
    "la-comp": ICON.laComp,
    "la-perp": ICON.laPerp,
    "la-algebra": ICON.laAlgebra,
    "la-reason": ICON.laReason,
    "ar-kinds": ICON.arKinds,
    "ar-perim": ICON.arPerim,
    "ar-area": ICON.arArea,
    "ar-ratio": ICON.arRatio,
    "ar-py": ICON.arPy,
    "ar-comp": ICON.arComp,
    "pr-sides": ICON.prSides,
    "pr-angles": ICON.prAngles,
    "pr-heights": ICON.prHeights,
    "pr-diags": ICON.prDiags,
    "pr-sym": ICON.prSym,
    "pr-all": ICON.prAll,
    "pc-centre": ICON.pcCentre,
    "ck-clock": ICON.ckClock,
    "br-bearing": ICON.brBearing,
    "tg-ratio": ICON.tgRatio,
    "tg-use": ICON.tgUse,
    "el-meaning": ICON.elMeaning,
    "el-use": ICON.elUse,
    "pc-lines": ICON.pcLines,
    "pc-regions": ICON.pcRegions,
    "pc-arcs": ICON.pcArcs,
    "pc-more": ICON.pcMore,
    "pc-all": ICON.pcAll,
  },
  icons: ICON,
  title: "Geometry Workbook",
  starter: STARTER,
  extra: {
    read: () => ({
      level: $("gw-level").value,
      help: $("gw-help").value,
      watermark: $("gw-watermark").checked,
    }),
    write: (saved) => {
      $("gw-level").value = saved.level ?? "gentle";
      $("gw-help").value = saved.help ?? "show";
      /* On for everyone. Only the switch that turns it off is held back, and
         only until the admin is known to be signed in. */
      $("gw-watermark").checked = saved.watermark !== false;
    },
  },
});

/* The one control that is not everybody's. See workbook/admin.js — this is a
   tidy-up, not a lock. */
onAdmin(() => {
  $("gw-watermark-row").hidden = false;
});
