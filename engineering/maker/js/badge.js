/* THE HURDLES LIST, THE FAULT REPORT AND THE BADGE. Says in words and pictures what trial.js and
   course.js have found out: what is ahead, what went wrong and what to change, and the badge that
   goes with a project once it has done its whole course. */
import { UI } from "/utils/components/ui-icons.js";
import { $ } from "../../shared/shell.js";
import { COURSE, GOLD, design, sameDesign } from "./course.js";
import { holesOf, roundOf } from "./world.js";

const KIND = { truck: ["hurdle", "hurdles", "Hurdle course"], crane: ["job", "jobs", "Crane jobs"], motor: ["test", "tests", "Motor tests"], robot: ["pad", "pads", "Robot maze"], drone: ["stage", "stages", "Flight test"] };
const HEAVY = { truck: `${GOLD * 100} g`, drone: "the 50 g weight" }; // what it takes for gold
const PICTURE = {
  truck: `<path d="M26 45h28v15H26z" fill="#fff"/><path d="M57 40h10l7 11v9H57z" fill="#fff"/><circle cx="37" cy="63" r="6" fill="#2a2723" stroke="#fff" stroke-width="3"/><circle cx="64" cy="63" r="6" fill="#2a2723" stroke="#fff" stroke-width="3"/>`,
  crane: `<path d="M30 70h24v6H30zM38 34h8v36h-8zM26 28h48v7H26z" fill="#fff"/><path d="M68 35v14" stroke="#fff" stroke-width="3"/><path d="M62 49h12v10H62z" fill="#2a2723" stroke="#fff" stroke-width="3"/>`,
  robot: `<path d="M50 24v8" stroke="#fff" stroke-width="3"/><circle cx="50" cy="24" r="3.5" fill="#fff"/><path d="M33 32h34v24H33z" fill="#fff"/><circle cx="43" cy="43" r="4.5" fill="#2a2723"/><circle cx="57" cy="43" r="4.5" fill="#2a2723"/><path d="M29 59h42v7H29z" fill="#fff"/><circle cx="38" cy="69" r="6" fill="#2a2723" stroke="#fff" stroke-width="3"/><circle cx="62" cy="69" r="6" fill="#2a2723" stroke="#fff" stroke-width="3"/>`,
  drone: `<path d="M34 36l32 28M66 36L34 64" stroke="#fff" stroke-width="5"/><path d="M42 43h16v14H42z" fill="#2a2723" stroke="#fff" stroke-width="2.5"/><path d="M24 33h20M56 33h20M24 64h20M56 64h20" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
  motor: `<path d="M50 28l6 8 10-2 1 10 9 5-5 9 5 9-10 4-2 10-10-2-8 7-6-8-10 2-1-10-9-5 5-9-5-9 10-4 2-10 10 2z" transform="translate(2 -2)" fill="#fff"/><circle cx="51" cy="52" r="9" fill="#2a2723"/>`,
};
/** The badge itself. b: { kind, gold } or null for one that is still to be won */
export function badge(b, kind = "truck") {
  const [rim, face, tail] = !b ? ["#cfc7b8", "#b5ac9b", "#c4bbaa"] : b.gold ? ["#f2b705", "#c98a00", "#d62828"] : ["#4dabf7", "#1864ab", "#e8590c"];
  const teeth = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, c = ((i + 0.5) / 24) * Math.PI * 2; return `${50 + Math.cos(a) * 45} ${50 + Math.sin(a) * 45}L${50 + Math.cos(c) * 40.5} ${50 + Math.sin(c) * 40.5}`; }).join("L");
  return `<svg viewBox="0 0 100 124" aria-hidden="true"><path d="M30 78l-9 42 15-8 10 11 6-38zM70 78l9 42-15-8-10 11-6-38z" fill="${tail}"/><path d="M${teeth}z" fill="${rim}"/><circle cx="50" cy="50" r="34" fill="${face}"/><circle cx="50" cy="50" r="34" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="2.5 3"/>${PICTURE[b?.kind || kind]}</svg>`;
}
/** A saved project's picture, with its badge pinned on. */
export const pinned = (svg, kind, gold) => `<span class="mk-pinned">${svg}<i>${badge({ kind, gold })}</i></span>`;

/* k: { state(), keep(), say, again(), leave(), save(), go(place), changed() } */
export function createCourse(k) {
  let kind = null, at = 0, run = null; // what is being tried, how many are behind it, and whether it is under way
  const guess = (s) => (s.items.some((t) => t.kind === "driver") ? "robot" : s.items.some((t) => t.kind === "pilot") ? "drone" : s.items.some((t) => t.kind === "string") ? "crane" : s.items.some((t) => t.p && roundOf(t) && holesOf(t).length) ? "truck" : s.items.some((t) => t.kind === "motor") ? "motor" : "truck");
  /** The badge this thing has now: one that was won is lost if the design has been changed since. */
  const now = () => { const b = k.state().badge; return b ? { ...b, good: sameDesign(b.design, design(k.state())) } : null; };
  function draw() {
    const s = k.state(), b = now(), racing = run && !run.yard, what = racing ? kind : b?.good ? b.kind : guess(s), list = COURSE[what], [one, many, title] = KIND[what], behind = racing ? at : b?.good ? list.length : 0;
    $("course").innerHTML = `<div class="mk-badge">${badge(b?.good ? b : null, what)}<p>${b?.good ? `<b>${b.gold ? "Gold badge" : "Badge earned"}</b>${b.load ? ` Carried ${b.load * 100} g.` : ""} It is saved with the project.` : b ? "<b>Changed since its badge</b> This is a new design now. Try it again to earn it back." : `<b>${title}</b> Get through all ${list.length} ${many} in one go to earn the badge.`}</p></div>
      <ol class="cb-challenges">${list.map((q, i) => `<li class="${i < behind ? "is-done" : racing && i === behind ? "is-next" : ""}"><b>${q.name}</b> <span>${q.tests}</span></li>`).join("")}</ol>${HEAVY[what] && !b?.gold ? `<p class="mk-gold">Carry ${HEAVY[what]} all the way for a gold badge.</p>` : ""}`;
  }
  const shut = () => { $("report").hidden = true; $("report").innerHTML = ""; };
  const key = (id, icon, name) => `<button type="button" class="pp-plain cb-key" data-do="${id}" aria-label="${name}" data-tip="${name}">${icon(24)}</button>`;
  function open(html, tone, keys) {
    $("report").innerHTML = `<div class="pp-receipt__paper mk-reportpaper" data-tone="${tone}">${html}<div class="cb-keys">${keys.join("")}</div></div>`;
    $("report").hidden = false;
    $("report").focus({ preventScroll: true });
  }
  $("report").addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (!b) return; shut(); ({ again: k.again, bench: k.leave, save: k.save, yard: () => k.go("yard"), course: () => k.go("course") })[b.dataset.do](); });

  return {
    draw, now, shut,
    stop() { run = null; shut(); draw(); },
    /** What trial.js says has happened. */
    on(e) {
      if (e.start) { kind = e.start; at = 0; run = { yard: !!e.yard }; shut(); return draw(); }
      if (e.pass) { at = e.at; return draw(); }
      if (e.fail) {
        const [one, many] = KIND[kind], { title, why, fix } = e.fail, list = COURSE[kind];
        return open(`<h2>${title}</h2><p>${why}</p>${fix.length ? `<h3>What to change</h3><ul>${fix.map((f) => `<li>${f}</li>`).join("")}</ul>` : ""}${run?.yard ? "" : `<p class="mk-far">${e.at ? `${e.at} of ${list.length} ${many} done` : `Stopped at the first ${one}`}</p>`}`, "warn", [key("bench", UI.cube, "Go and fix it at the bench"), key("again", UI.again, "Try again as it is")]);
      }
      if (e.done) {
        const s = k.state(), was = now(), gold = !!e.gold || (!!was?.good && !!was.gold), time = e.time ? Math.round(e.time) : 0;
        s.badge = { kind: e.done, gold, load: Math.max(e.load || 0, was?.good ? was.load || 0 : 0), ...(time ? { time: was?.good && was.time ? Math.min(was.time, time) : time } : {}), design: design(s) };
        k.keep();
        at = COURSE[e.done].length;
        draw();
        k.changed();
        const all = `all ${at} ${KIND[e.done][1]}`;
        k.say(`It got through ${all}.`, "good");
        open(`<div class="mk-won">${badge(s.badge)}<div><h2>${gold ? "Gold badge" : "Badge earned"}</h2><p>Your design got through ${all}${time ? ` in ${time} seconds` : ""}${e.load ? `, carrying ${e.load * 100} g` : ""}.</p>${HEAVY[e.done] && !gold ? `<p>Put ${HEAVY[e.done]} on it and go again for gold.</p>` : ""}<p>Save it and the badge goes with it.</p></div></div>`, "good",
          [key("save", UI.savePlus, "Save it with its badge"), ...(["truck", "robot", "drone"].includes(e.done) ? [key("yard", UI.steer, "Take it anywhere you like, in the yard")] : []), key("again", UI.again, "Go again"), key("bench", UI.cube, "Back to the bench")]);
      }
    },
  };
}
