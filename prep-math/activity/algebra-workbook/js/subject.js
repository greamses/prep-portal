/* ============================================================================
   Algebra Workbook — the subject: what the engine needs to build this paper
   ----------------------------------------------------------------------------
   Kept apart from main.js (which wires the builder's dials) so that anything
   else that renders an Algebra Workbook — the assignment player at /wb/<code>
   — builds exactly the same paper from the same options.
   ========================================================================== */

import { EXERCISES, levelOf, helpOf, unavailable, exerciseById, chapterOf } from "./exercises.js";

export const WORKBOOK = { id: "algebra-workbook", label: "Algebra Workbook", style: "/prep-math/activity/algebra-workbook/style.css" };

const CHAPTERS = {
  1: "Chapter 1: Basic concepts",
  2: "Chapter 2: The bar model",
  3: "Chapter 3: The balance scale",
  4: "Chapter 4: The remainder theorem",
  5: "Chapter 5: Properties and identities",
  6: "Chapter 6: Functions",
  7: "Chapter 7: Graphs of functions",
  8: "Chapter 8: Quadratic equations",
  9: "Chapter 9: Simultaneous equations",
  10: "Chapter 10: The binomial expansion",
  11: "Chapter 11: Logic",
  12: "Chapter 12: Matrices",
  13: "Chapter 13: Vectors",
  14: "Chapter 14: Algebraic fractions",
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
    return `Mathematics · Algebra · ${which}`;
  },
  /* Says what the dials mean for the chapters actually on the paper. */
  subtitle: (o) => {
    const L = levelOf(o);
    const H = helpOf(o);
    const found = chaptersOn(o);
    const parts = [];
    if (!found.length || found.includes(4)) {
      parts.push(L.degree === 2 ? "squares" : "cubes");
      parts.push(L.roots.some((a) => a < 0) ? "brackets both ways" : "positive brackets");
    }
    parts.push(H.id === "show" ? "one done for you" : H.id === "help" ? "the organiser, empty" : "no labels");
    return parts.join(" · ");
  },
  exercises: EXERCISES,
  unavailable,
  /**
   * The worked example opens its OWN section rather than the workbook, and only
   * at the Show me level — per section, because the sections teach different
   * steps, and a child looking for the model they were shown should find it at
   * the top of the page they are on.
   */
  sectionHead: (section, o) => {
    /* PrepBot's video opens a section WHATEVER the level of help: it is the
       teaching, not the answer, so a child who has asked for less help on the
       paper has not asked to be taught less. */
    const video = section.ex.video ? section.ex.video(section.opts) : "";
    if (helpOf(o).id !== "show" || !section.ex.worked) return video;
    return video + section.ex.worked(section.opts);
  },
};

/* Done on screen: typed, ticked and joined, and marked where there is a key.
   The remainder-theorem chapter has no key — it was built for paper — so on
   screen it can be written in and is not marked. */
export const LIVE = { railOn: ["pencil", "eraser", "calculator", "gm", "graph", "barmodel", "board", "note"] };
