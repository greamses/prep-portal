/* ============================================================================
   Statistics Workbook — the subject: what the engine needs to build this paper
   ----------------------------------------------------------------------------
   Kept apart from main.js (which wires the builder's dials) so that anything
   else that renders a Statistics Workbook — the assignment player at
   /wb/<code> — builds exactly the same paper from the same options.
   ========================================================================== */

import { EXERCISES, levelOf, helpOf, unavailable, exerciseById, chapterOf } from "./exercises.js";

export const WORKBOOK = { id: "statistics-workbook", label: "Statistics Workbook", style: "/prep-math/activity/statistics-workbook/style.css" };

const CHAPTERS = {
  1: "Chapter 1: Pictograms",
  2: "Chapter 2: Bar charts",
  3: "Chapter 3: Line graphs",
  4: "Chapter 4: Pie charts and proportion",
  5: "Chapter 5: Scatter graphs",
  6: "Chapter 6: Probability",
  7: "Chapter 7: Permutations and combinations",
};

const chaptersOn = (o) => [...new Set((o.chosen || [])
  .map((c) => exerciseById(c.id))
  .filter(Boolean)
  .map(chapterOf))].sort((a, b) => a - b);

export const SUBJECT = {
  eyebrow: (o) => {
    const list = chaptersOn(o);
    const which = !list.length ? "Something to print"
      : list.length === 1 ? CHAPTERS[list[0]]
        : `Chapters ${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
    return `Mathematics · Statistics · ${which}`;
  },
  subtitle: (o) => {
    const L = levelOf(o);
    const H = helpOf(o);
    const parts = [];
    parts.push(L.id === "gentle" ? "a symbol stands for 1 or 2, scales of 1" : L.id === "middle" ? "keys of 2, 5 and 10, half symbols, scales of 2 and 10" : "bigger keys and scales, halves and quarters");
    parts.push(H.id === "show" ? "one done for you" : H.id === "help" ? "no examples" : "nothing named");
    return parts.join(" · ");
  },
  exercises: EXERCISES,
  unavailable,
  sectionHead: (section, o) => {
    if (helpOf(o).id !== "show" || !section.ex.worked) return "";
    return section.ex.worked(section.opts);
  },
};

/* Done on screen: typed, ticked, coloured, tapped into a pictogram, marked. */
export const LIVE = { railOn: ["pencil", "eraser", "ruler", "calculator", "graph", "vennmodel", "board", "note"] };
