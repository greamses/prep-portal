/* ============================================================================
   ALGEBRA MOVES — the page
   ----------------------------------------------------------------------------
   The tool itself is workspace.js, because it is mounted in two places: here,
   filling the window under the nav, and in a panel in the printable workbooks'
   sidebar. This file is only the half that belongs to this page.
   ========================================================================== */

import { mountAlgebraMoves, mountFormulaBook, pinNote, describeBoard, pinQuestion, botQuiet } from "./workspace.js";
import { mountGuide } from "./guide.js";
import { UI } from "/utils/components/ui-icons.js";
import { mountTools } from "/utils/components/workbook/toolbar.js";

mountAlgebraMoves(document.getElementById("am-frame"));

/* PrepBot, the site's one chat, knows this page: it reads the canvas (every
   equation with its working, the notes), can draw a figure for a geometry
   question, and offers to pin what it sets as a sticky note on the canvas. */
window.__prepbotPage = {
  title: "Algebra Moves",
  figures: true,
  context: () => describeBoard(),
  pin: (what) => pinQuestion(what),
  // No nudges while the keypad is open or a move is being chosen.
  quiet: () => botQuiet(),
};

/* The side rail: the formula book (formulas and rules) beside the workbook's
   own calculator, digit-shift card and notes. */
mountTools(document.body, {
  tools: ["board", "formulas", "guide", "pin", "calculator", "graph", "matrixgrid", "shift", "note"],
  extra: {
    // Every press sticks another note on the canvas.
    pin: { label: "Pin a sticky note on the canvas", act: pinNote },
    guide: {
      label: "How to set up and use gestures",
      icon: UI.hand(22),
      size: { w: 440, h: 620 },
      open(body) {
        body.classList.add("am-book");
        mountGuide(body);
      },
    },
    formulas: {
      label: "Formula book",
      size: { w: 470, h: 600 },
      open(body) {
        body.classList.add("am-book");
        mountFormulaBook(body);
      },
    },
  },
});

/* On a phone the rail stands over the left half of every card. It starts put
   away there — its tab still showing — unless the student has already chosen
   to keep it out (the choice the rail itself remembers). */
try {
  if (matchMedia("(max-width: 700px)").matches && localStorage.getItem("wb-tools-shut") === null) {
    const tab = document.querySelector(".wb-tools:not(.is-shut) .wb-tools__tab");
    if (tab) { tab.click(); localStorage.removeItem("wb-tools-shut"); }
  }
} catch { /* storage refused: leave the rail as it is */ }
