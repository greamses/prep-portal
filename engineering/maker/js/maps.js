/* The projects card: a picture map of something worth making (its parts pulled apart and
   numbered), a picture of it finished, and a way of building it one picture at a time, like the
   Circuit Bench's. It can be followed, half followed, or left shut. */
import { UI } from "/utils/components/ui-icons.js";
import { $ } from "../../shared/shell.js";
import { planOf } from "./plan.js";
import { GRADES, PROJECTS, looker } from "./projects.js";
import { extent, hang } from "./world.js";

/* any tool that can do it will do: this only says which does it best */
const best = (say) => [[/\b[Gg]lue (it|the|one|them|on)\b|blobs of glue/, "Glue holds best. Tape will do, with enough strips."], [/\bscrew it\b/, "A screw is best here, because the motor pulls."], [/\b(rounds?|circles?|discs?)\b/, "Scissors are best for curves."], [/\bCut\b/, "The knife is best for straight lines. Scissors will do."], [/\b[Ss]trip\b/, "Wire strippers are best. A knife or scissors will do."]].filter(([q]) => q.test(say)).map(([, t]) => t).slice(0, 2).join(" ");

/* k: { stage, look, world(), state, keep, plan(project, piece) } */
export function createMaps(k) {
  const pictures = new Map(), at = new Map(); // what has been drawn already; each project's step
  let view = "map", seen = "", asked = null, grade = "4"; // the band of school years on the shelf
  try { grade = localStorage.getItem("maker-grade") || grade; } catch { /* not kept */ }
  if (!GRADES.some((g) => g.id === grade)) grade = "4";
  const now = () => PROJECTS.find((p) => p.id === k.state().project);
  const standing = (p) => { const w = p.model(); hang(w); return w; };

  /* each picture is taken once, off to the side of the bench, the first time it is wanted */
  let line = Promise.resolve();
  function picture(p, name) {
    const key = `${p.id}:${name}`;
    if (!pictures.has(key)) pictures.set(key, (line = line.then(() => take(p, name)).catch(() => null)));
    return pictures.get(key);
  }
  function take(p, name) {
    const w = standing(p), pulled = name === "map", n = name.startsWith("step") ? +name.slice(4) : -1, step = p.steps[n];
    let only = null;
    if (step) only = new Set(p.steps.slice(0, n + 1).flatMap((s) => s.show));
    const apart = pulled ? p.apart : {}, under = !!step?.under;
    const set = w.items.filter((t) => t.p && (!only || only.has(t.id))).map((t) => ({ ...t, p: t.p.map((x, i) => x + (apart[t.id]?.[i] || 0)) }));
    const far = (d) => extent(set, d), lo = [-far([-1, 0, 0]), -far([0, -1, 0]), -far([0, 0, -1])], hi = [far([1, 0, 0]), far([0, 1, 0]), far([0, 0, 1])], mid = lo.map((x, i) => (x + hi[i]) / 2);
    const flip = (q) => (under ? [q[0], 2 * mid[1] - q[1], 2 * mid[2] - q[2]] : q);
    const marks = pulled ? p.map.map((m) => set.find((t) => t.id === m.of).p) : step ? step.show.map((id) => set.find((t) => t.id === id)?.p).filter(Boolean).map(flip) : [];
    return k.stage.portrait({
      build(node) { const g = k.group("model", node); k.look.model(w, g, { only, apart }); if (under) { g.rotation.x = Math.PI; g.position.y = 2 * mid[1]; g.position.z = 2 * mid[2]; } },
      wide: pulled ? 0.74 : 0.92, alpha: -Math.PI / 2 + 0.5, beta: under ? 0.75 : pulled ? 1.12 : 1.05, marks,
    });
  }
  /* numbers down the two margins of the picture, each with a line to its part, in order of height so that no lines cross */
  function numbered(at_, height = 620 / 900) {
    const H = 100 * height, l = at_.map(([x, y], i) => ({ i, x: x * 100, y: y * H })), half = Math.ceil(l.length / 2), across = [...l].sort((a, b) => a.x - b.x);
    for (const [side, u] of [[across.slice(0, half), 5.5], [across.slice(half), 94.5]]) {
      side.sort((a, b) => a.y - b.y).forEach((q, n) => { q.u = u; q.v = Math.max(5, q.y); if (n) q.v = Math.max(q.v, side[n - 1].v + 8.4); });
      let low = H - 5;
      for (const q of [...side].reverse()) { q.v = Math.min(q.v, low); low = q.v - 8.4; }
    }
    return `<svg class="mk-nums" viewBox="0 0 100 ${100 * height}" aria-hidden="true">${l.map((q) => `<path d="M${q.x} ${q.y}L${q.u} ${q.v}" stroke="#2a2723" stroke-width="0.5"/><circle cx="${q.x}" cy="${q.y}" r="0.9" fill="#2a2723"/>`).join("")}${l.map((q) => `<circle cx="${q.u}" cy="${q.v}" r="3" fill="#fde68a" stroke="#2a2723" stroke-width="0.5"/><text x="${q.u}" y="${q.v}" font-size="3.4" text-anchor="middle" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-weight="700" fill="#2a2723">${q.i + 1}</text>`).join("")}</svg>`;
  }
  async function show(p, name, words) {
    const box = $("picture");
    if (!box) return;
    asked = `${p.id}:${name}`;
    const got = await picture(p, name);
    if (asked !== `${p.id}:${name}` || !$("picture") || !got) return;
    $("picture").innerHTML = `<img src="${got.src}" alt="${words.replace(/"/g, "")}" width="900" height="620" />${name === "map" ? numbered(got.at) : got.at.length ? `<svg class="mk-nums" viewBox="0 0 100 ${6200 / 90}" aria-hidden="true">${got.at.map(([x, y]) => `<circle cx="${x * 100}" cy="${(y * 6200) / 90}" r="4.6" fill="none" stroke="#e8590c" stroke-width="0.7" stroke-dasharray="2 1.2"/>`).join("")}</svg>` : ""}`;
    $("picture").classList.remove("is-waiting");
  }

  /* a project on the shelf: a card with the picture of it finished, like the blog's cards */
  const card = (id, title, does) => `<button type="button" class="pp-plain pp-receipt pj-card" data-project="${id}" aria-label="${title}" data-tip="${does.replace(/"/g, "")}"><span class="pp-receipt__paper pj-card__paper"><img src="img/projects/${id}.jpg" alt="" width="600" height="414" loading="lazy" /><b>${title}</b></span></button>`;
  const key = (id, icon, name, on, more = "") => `<button type="button" class="pp-plain cb-pview" ${id} aria-label="${name}" data-tip="${name}"${on === undefined ? "" : ` aria-pressed="${on}"`}${more}>${icon(18)}</button>`;
  function draw() {
    const p = now(), box = $("card");
    document.querySelector(".cb").classList.toggle("has-map", !!p);
    $("help").classList.toggle("mk-nobadge", !!p && view !== "badge"); // with a map open, its tests have a tab of their own
    if (!p) {
      box.innerHTML = `<div class="mk-grades" role="group" aria-label="Grades">${GRADES.map((g) => `<button type="button" class="pp-plain mk-grade" data-grade="${g.id}" aria-pressed="${g.id === grade}" aria-label="Grades ${g.name.replace("–", " to ")}">${g.name}</button>`).join("")}</div>
        <div class="mk-shelf">${PROJECTS.filter((q) => q.grade === grade).map((q) => card(q.id, q.title, q.does)).join("")}</div>`;
      return;
    }
    const b = looker(k.world(), p.pieces), ticks = p.steps.map((s) => !!s.done(b)), n = Math.min(at.get(p.id) ?? Math.max(0, ticks.indexOf(false)), p.steps.length - 1), st = p.steps[n], all = ticks.every(Boolean);
    seen = ticks.map(Number).join("");
    const waiting = `<div class="mk-picture is-waiting" id="picture" data-tip="Tap to see it big"></div>`;
    box.innerHTML = `<div class="cb-pcard">
      <div class="cb-pcard__top"><button type="button" class="pp-plain cb-pback" id="pback" aria-label="All the picture maps" data-tip="All the picture maps">${UI.chevronLeft(20)}</button><h3>${p.title}</h3></div>
      <div class="cb-pviews" role="group" aria-label="How to show it">${key('data-pview="map"', UI.layers, "Picture map: every part and where it goes", view === "map")}${key('data-pview="cards"', UI.shapes, "The card pieces to cut", view === "cards")}${key('data-pview="photo"', UI.image, "Picture of it finished", view === "photo")}${key('data-pview="guide"', UI.steps, "Build it one picture at a time", view === "guide")}${key('data-pview="badge"', UI.trophy, "Earn its badge: the tests it has to pass", view === "badge")}</div>
      ${view === "map" ? `${waiting}<ol class="mk-legend">${p.map.map((m) => `<li><b>${m.name}.</b> ${m.where}</li>`).join("")}</ol>` : ""}
      ${view === "photo" ? `${waiting}<p>You need card, ${p.needs}.</p>` : ""}
      ${view === "cards" ? Object.entries(p.pieces).map(([id, q]) => `<div class="mk-piece"><div class="mk-piece__top"><b>${q.name}${q.count ? `: ${q.count} of them` : ""}</b><span>${b.n(id) >= (q.count || 1) ? UI.check(14) : b.n(id) || ""}</span>${key(`data-plan="${id}"`, UI.draw, `Draw the ${q.name.toLowerCase()} on a sheet of card`, k.state().plan?.piece === id && k.state().plan.project === p.id)}</div>${planOf(q.plan)}</div>`).join("") : ""}
      ${view === "guide" ? `<div class="cb-guide">${waiting}
        <p class="cb-gstep"><b>${n + 1} of ${p.steps.length}</b>${ticks[n] ? `<span class="cb-gok">${UI.check(14)} done on your bench</span>` : ""}</p>
        <p class="cb-gwords">${st.under ? "Underneath: work with it on its back. " : ""}${st.say}</p>${best(st.say) ? `<p class="mk-best">${best(st.say)}</p>` : ""}
        <div class="cb-gnav">${key('data-gstep="-1"', UI.chevronLeft, "The one before", undefined, n ? "" : " disabled")}<span class="cb-gdots" role="group" aria-label="Go to a step">${ticks.map((d, i) => `<button type="button" class="pp-plain cb-gdot" data-gto="${i}" aria-label="Step ${i + 1}${d ? ", done" : ""}" data-tip="Step ${i + 1}"${i === n ? ' aria-current="step"' : ""}><i class="${i === n ? "is-at" : ""}${d ? " is-done" : ""}"></i></button>`).join("")}</span>${key('data-gstep="1"', UI.chevronRight, "The next one", undefined, n < p.steps.length - 1 ? "" : " disabled")}</div></div>` : ""}
      ${all ? `<div class="cb-pstate is-done"><p>Built, and it works. Save it in your folders to keep it.</p></div>` : ""}
    </div>`;
    if (view === "map") show(p, "map", `${p.title}, pulled apart, with its parts numbered`);
    if (view === "photo") show(p, "whole", `${p.title}, finished`);
    if (view === "guide") show(p, st.show.length ? `step${n}` : "whole", st.say);
  }
  $("card").addEventListener("click", (e) => {
    const t = (q) => e.target.closest(q), p = now();
    if (t("[data-grade]")) { grade = t("[data-grade]").dataset.grade; try { localStorage.setItem("maker-grade", grade); } catch { /* not kept */ } draw(); k.turned?.(); return void $("card").querySelector(`[data-grade="${grade}"]`).focus({ preventScroll: true }); }
    if (t("[data-project]")) { k.state().project = t("[data-project]").dataset.project; view = "map"; } else if (t("#pback")) { grade = p.grade; k.state().project = null; k.plan(null); } else if (t("[data-pview]")) view = t("[data-pview]").dataset.pview;
    else if (t("[data-gto]")) at.set(p.id, +t("[data-gto]").dataset.gto);
    else if (t("[data-gstep]")) { const b = looker(k.world(), p.pieces), first = p.steps.findIndex((s) => !s.done(b)); at.set(p.id, Math.max(0, Math.min(p.steps.length - 1, (at.get(p.id) ?? Math.max(0, first)) + +t("[data-gstep]").dataset.gstep))); } else if (t("[data-plan]")) { k.plan(p.id, t("[data-plan]").dataset.plan); } else if (t("#picture")) return big();
    else return;
    k.keep();
    draw();
    if (t("[data-project]") || t("#pback") || t("[data-grade]")) k.turned?.();
  });
  function big() {
    const from = $("picture");
    if (!from.querySelector("img")) return;
    const box = document.createElement("div");
    box.className = "cb-big";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", from.querySelector("img").alt);
    box.innerHTML = `<div class="mk-picture mk-picture--big">${from.innerHTML}</div><button type="button" class="pp-plain cb-big__shut" aria-label="Close" data-tip="Close">${UI.close(20)}</button>`;
    const shut = () => { box.remove(); document.removeEventListener("keydown", esc); }, esc = (e) => { if (e.key === "Escape") shut(); };
    box.addEventListener("click", shut);
    document.addEventListener("keydown", esc);
    document.body.append(box);
    box.querySelector("button").focus();
  }
  return {
    /** Show one of the open map's tabs: map, cards, photo, guide or badge. */
    tab(v) { if (!now() || view === v) return; view = v; draw(); },
    draw,
    /** The ticks follow the bench: drawn again only when one of them changes. */
    follow() { const p = now(); if (!p || view === "map" || view === "photo") return; const b = looker(k.world(), p.pieces); if (view === "cards" || p.steps.map((s) => +!!s.done(b)).join("") !== seen) draw(); },
    pieceOf: (plan) => PROJECTS.find((p) => p.id === plan?.project)?.pieces[plan.piece]?.plan || null,
  };
}
