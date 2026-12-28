/* How a lesson opens on a clean board: the date on the first line, the title
   under it with a line ruled below, and only then the first thing PrepBot says.
   Done here, not left to the AI, so that no lesson starts without them.
   Pure: no DOM (node-testable). */

import { cleanOp } from "./protocol/ops.js";

const isTitle = (o) => o.op === "write" && o.as === "title" && !o.at && !o.beside;

export const today = (now = new Date()) => now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** The title when PrepBot wrote none: what was asked, without the "can you teach me" round it. */
export function headingFor({ topic = "", materialName = "" } = {}, style = "check") {
  if (materialName) return materialName.replace(/\.[a-z0-9]{2,5}$/i, "");
  if (style === "homework") return "Homework";
  let t = topic.trim().replace(/[.!\s]+$/, ""), was;
  do {
    was = t;
    t = t.replace(/^(hi|hello|hey|please|prepbot|can you|could you|would you|i want to|i'd like to|help me( to)?|teach|explain|tell|show|describe|learn|understand|know|me|us|about|with)\b[\s,:]*/i, "");
  } while (t !== was);
  t = t.replace(/[,\s]+please$/i, "") || topic.trim() || "Today's lesson";
  if (t.length > 60) t = t.slice(0, 58).replace(/\s+\S*$/, "") + "…";
  return t[0].toUpperCase() + t.slice(1);
}

/** The first beat of a lesson → [the opening, what is left of that beat]. */
export function opening(beat, lesson, style, now) {
  const ops = beat.do || [];
  const own = ops.find(isTitle);
  lesson.stoodIn = !own; // our title stands: one PrepBot writes later in this section is a line of the lesson
  const title = own || cleanOp({ op: "write", id: "lesson-title", as: "title", text: headingFor(lesson, style) });
  return [
    { say: "", opening: true, do: [
      cleanOp({ op: "write", id: "lesson-date", as: "date", text: today(now) }),
      title,
      cleanOp({ op: "underline", id: "lesson-rule", target: title.id, tone: "red" }),
    ].filter(Boolean) },
    { ...beat, do: ops.filter((o) => o !== own) },
  ];
}

/** A later beat of the first section, when our own title is standing there. */
export function settle(beat, lesson) {
  if (!lesson.stoodIn || !beat.do?.length) return beat;
  return { ...beat, do: beat.do.map((o) => {
    if (o.op === "clear") lesson.stoodIn = false;
    return lesson.stoodIn && isTitle(o) ? { ...o, as: "step" } : o;
  }) };
}
