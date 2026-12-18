/* The page round a machine bench: the message, the side rails, the keys on the
   bottom receipt, and carrying parts off the rail and about the table. */
import { UI } from "/utils/components/ui-icons.js";
import { mountTooltips } from "/utils/components/tooltip.js";

const BABYLON = "https://cdn.jsdelivr.net/npm/babylonjs@7/babylon.js";
export const $ = (id) => document.getElementById(id);

export const say = (text, tone = "info") => {
  $("message").textContent = text;
  $("message").dataset.tone = tone;
};

/* a key shows its picture only; the words are its tip */
export function face(id, icon, name) {
  $(id).innerHTML = icon(24);
  $(id).setAttribute("aria-label", name);
  $(id).dataset.tip = name;
}

/** Start the page: `build(B)` makes the stage and returns it. */
export async function startShell(key, build) {
  let stage = null;
  const RAILS = `${key}:rails`;
  const narrow = () => window.innerWidth < 760;

  function fit() {
    const taken = (id) => ($(id).classList.contains("is-shut") ? 20 : $(id).offsetWidth + 20);
    // a long machine on an upright phone: the parts sit above it, not beside it
    if (narrow() && document.querySelector(".cb.is-long")) {
      const tray = $("parts").querySelector(".pp-receipt").getBoundingClientRect();
      stage?.frame({ left: 4, right: 4, top: tray.bottom, bottom: $("actions").offsetHeight + 16 });
      return;
    }
    stage?.frame({
      left: taken("parts"), right: taken("help"),
      top: $("message").offsetTop + $("message").offsetHeight + 8, bottom: $("actions")?.classList.contains("is-shut") ? 28 : $("actions").offsetHeight + 16,
    });
  }

  function slide(id, away) {
    const rail = $(id);
    rail.classList.toggle("is-shut", away);
    const tab = rail.querySelector(".cb-rail__tab");
    const name = id === "parts" ? "parts" : "challenges";
    tab.setAttribute("aria-expanded", String(!away));
    tab.setAttribute("aria-label", `${away ? "Bring back" : "Slide away"} the ${name}`);
    tab.dataset.tip = tab.getAttribute("aria-label");
    rail.querySelector(".pp-receipt").inert = away;
    if (!away && narrow()) {
      const other = id === "parts" ? "help" : "parts";
      if (!$(other).classList.contains("is-shut")) slide(other, true);
    }
    if (!narrow()) {
      try { localStorage.setItem(RAILS, JSON.stringify({ parts: $("parts").classList.contains("is-shut"), help: $("help").classList.contains("is-shut") })); } catch { /* not kept */ }
    }
    fit();
  }
  for (const id of ["parts", "help"]) {
    $(id).querySelector(".cb-rail__tab").addEventListener("click", () => slide(id, !$(id).classList.contains("is-shut")));
  }

  // the keys at the bottom tuck away under an arrow, as the rails do
  const keys = $("actions")?.querySelector(".pp-receipt__paper") ? $("actions") : null, tuck = document.createElement("button");
  tuck.type = "button";
  tuck.className = "pp-plain cb-rail__tab cb-rail__tab--down";
  tuck.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const tucked = (away) => {
    keys.classList.toggle("is-shut", away);
    tuck.setAttribute("aria-expanded", String(!away));
    tuck.setAttribute("aria-label", away ? "Bring back the keys" : "Tuck the keys away");
    tuck.dataset.tip = tuck.getAttribute("aria-label");
    keys.querySelector(".pp-receipt__paper").inert = away;
    fit();
  };
  if (keys) {
    keys.classList.add("has-tuck");
    keys.prepend(tuck);
    tuck.addEventListener("click", () => tucked(!keys.classList.contains("is-shut")));
    tucked(false);
  }
  // the message shows one line; tapped, it opens to show all of it, and later ones come open too, until it is tapped shut
  $("message").addEventListener("click", () => { const open = !$("message").classList.contains("is-open"); $("message").classList.toggle("is-open", open); fit(); });

  face("view", UI.recentre, "Look at the whole bench again");
  face("clear", UI.trash, "Clear the bench");
  face("full", UI.expand, "Full screen");
  document.querySelector(".cb-back").innerHTML = UI.arrowLeft(22);
  document.addEventListener("fullscreenchange", () => {
    const on = !!document.fullscreenElement;
    face("full", on ? UI.shrink : UI.expand, on ? "Leave full screen" : "Full screen");
  });
  $("full").addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => say("This browser will not go full screen.", "warn"));
  });
  $("view").addEventListener("click", fit);
  mountTooltips();
  let was = {};
  try { was = JSON.parse(localStorage.getItem(RAILS)) || {}; } catch { /* both open */ }
  slide("parts", !narrow() && !!was.parts);
  slide("help", narrow() || !!was.help);

  try {
    await new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = BABYLON;
      s.onload = ok;
      s.onerror = fail;
      document.head.appendChild(s);
    });
  } catch {
    $("loading").textContent = "The 3D bench could not load. Check your connection and reload.";
    return null;
  }
  await document.fonts.ready;
  stage = build(window.BABYLON);
  $("loading").hidden = true;
  fit();
  return stage;
}

/**
 * Parts carried off the rail, and things dragged on the table.
 *   over(type, e)         show where a rail part would land; true if it can
 *   drop(type, e)         put it there
 *   tap(type)             a rail key was pressed without dragging
 *   grab(e)               → whatever is under the finger on the table, or null
 *   drag(thing, e, home)  it is being carried (home: over the parts rail)
 *   release(thing, e, { moved, home })
 */
export function mountCarry(canvas, stage, hooks) {
  const tray = $("tray");
  const isHome = (e) => !!document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".cb-rail--left");
  const onTable = (e) => document.elementFromPoint(e.clientX, e.clientY) === canvas;
  let carry = null, down = null;

  tray.addEventListener("pointerdown", (e) => {
    const key = e.target.closest("[data-tool]");
    if (key && e.button <= 0) carry = { key, type: key.dataset.tool, x: e.clientX, y: e.clientY, ghost: null };
  });
  tray.addEventListener("gotpointercapture", (e) => e.target.releasePointerCapture(e.pointerId));
  tray.addEventListener("click", (e) => {
    const key = e.target.closest("[data-tool]");
    if (key) hooks.tap(key.dataset.tool);
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    const thing = hooks.grab(e);
    if (!thing) return;
    down = { thing, x: e.clientX, y: e.clientY, moved: false };
    stage.hold(true); // do not turn the bench while carrying
  });

  window.addEventListener("pointermove", (e) => {
    if (down) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
      if (!down.moved) return;
      const home = isHome(e);
      $("parts").classList.toggle("is-home", home);
      hooks.drag(down.thing, e, home);
      return;
    }
    if (!carry) return;
    if (!carry.ghost) {
      if (Math.hypot(e.clientX - carry.x, e.clientY - carry.y) < 10) return;
      carry.ghost = carry.key.querySelector("img").cloneNode();
      carry.ghost.className = "cb-ghost";
      document.body.appendChild(carry.ghost);
    }
    const fits = onTable(e) && hooks.over(carry.type, e);
    if (!onTable(e)) hooks.over(carry.type, null);
    carry.ghost.hidden = !!fits;
    carry.ghost.style.left = `${e.clientX}px`;
    carry.ghost.style.top = `${e.clientY}px`;
  });

  function end(e) {
    $("parts").classList.remove("is-home");
    if (down) {
      const { thing, moved } = down;
      down = null;
      stage.hold(false);
      hooks.release(thing, e, { moved, home: isHome(e) });
    }
    const c = carry;
    carry = null;
    if (!c?.ghost) return;
    c.ghost.remove();
    hooks.over(c.type, null);
    if (e.type === "pointerup" && onTable(e)) hooks.drop(c.type, e);
  }
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
}

/** Put the pictures of the parts on their keys. */
export async function paintTray(stage, sampleFor) {
  const keys = [...$("tray").querySelectorAll("[data-tool]")];
  const shots = await stage.pictures(keys.map((k) => sampleFor(k.dataset.tool)));
  shots.forEach((src, i) => { keys[i].querySelector("img").src = src; });
}

/** Tick off what has been done. */
export function drawChallenges(list, done) {
  $("challenges").innerHTML = list.map((c) => `<li class="${done.has(c.id) ? "is-done" : ""}">${c.title}</li>`).join("");
}
