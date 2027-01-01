/* ============================================================================
   VOICE AVATARS — the premium (ElevenLabs) voices PrepBot and PrepBoard speak
   in, each shown as its own teacher's face instead of a name.
   ----------------------------------------------------------------------------
     ELEVEN_VOICES          the six voices: "dansum" (Teacher Dansum's own,
                            the default) and five of ElevenLabs' Infinity voices
     face(look)             one teacher's face: a small picture that turns its head
                            when pointed at. look = { face, bg }
     The faces (faces/<name>.webp, and faces/<name>-turn.webp: 13 pictures of the
     head turning) are pictures of MakeHuman 3D heads (CC0), made by
     scripts/teacher-faces/. No 3D runs in the page.
     getVoiceKey() / setVoiceKey(key)
                            PrepBot's chosen voice (shared by the chat and the
                            lesson teacher; a "pp-voice-change" event on window)
     voicePicker({ voices, value, onPick, label })
                            a key showing the chosen face; it opens a small
                            receipt of faces, the chosen one ticked. Names live
                            only in the tooltip and aria-label.

   The server (server/routes/tts.js) takes "dansum" and finds that voice on the
   account by its name, and accepts only these ids.
   ========================================================================== */

export const ELEVEN_VOICES = [
  { id: "BFd5oBc2DDna33pSi4Gf", was: "Xb7hH8MSUJpSbSDYk0k2", name: "Alicia", note: "clear", look: { face: "alice", bg: "#f6d6e0" } },
  { id: "8dEUmyPMdDdK91vboYih", was: "nPczCjzI2devNBz1zQrb", name: "Sawyer", note: "deep", look: { face: "brian", bg: "#dcebcf" } },
  { id: "QtY3JBOUKEB5xzrRfOKc", was: "XrExE9yKIg1WjnnlVkGX", name: "Maisie", note: "warm", look: { face: "matilda", bg: "#f8e3c2" } },
  { id: "jSuBIjxMKhqIfb0wCK1F", was: "IKne3meq5aSn9XLyUdCD", name: "Baxter", note: "easy-going", look: { face: "charlie", bg: "#e2dbf3" } },
  { id: "22N9cF8z0o7y23njdyaY", was: "pFZP5JQG7iQjIQuC4Bku", name: "Florence", note: "gentle", look: { face: "lily", bg: "#d3eeea" } },
  { id: "dansum", name: "Teacher Dansum", note: "the teacher's own voice", look: { face: "dansum", bg: "#cfe6ef" } },
];
/* Alicia, who took over from Alice on 2026-12-31, when ElevenLabs ended its default voices (`was` = the voice
   each of these replaces, so a choice saved before that still counts). Alice was the default since 2026-11-12: the cloned voice was not close enough
   ("I dont think eleven labs have cloned it perfectly"). Teacher Dansum's stays in the picker. */
export const DEFAULT_VOICE = "BFd5oBc2DDna33pSi4Gf";
export const voiceOf = (id) => (id && ELEVEN_VOICES.find((v) => v.id === id || v.was === id)) || null;

const FACES = "/utils/components/faces/";
/** One teacher's face (head and shoulders) on its round background. */
export const face = ({ face: who = "alice", bg = "#e6e1d8" } = {}) =>
  `<span class="pp-vav" data-face="${who}" style="background-color:${bg}" aria-hidden="true"><img src="${FACES}${who}.webp" alt="" width="128" height="128" draggable="false"></span>`;

/* The head turns when its button is pointed at or reached by keyboard. The 13 pictures are
   fetched then, not before, so a page that only shows a face loads about 5 KB. */
function turns(root) {
  const start = (e) => {
    const f = e.target.closest?.(".pp-vpick__key, .pp-vpick__face")?.querySelector(".pp-vav");
    if (!f || f.dataset.ready || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    f.dataset.ready = "1";
    const img = new Image();
    img.onload = () => {
      const strip = document.createElement("i");
      strip.style.backgroundImage = `url(${img.src})`;
      f.append(strip);
    };
    img.onerror = () => { delete f.dataset.ready; };
    img.src = `${FACES}${f.dataset.face}-turn.webp`;
  };
  root.addEventListener("pointerover", start);
  root.addEventListener("focusin", start);
}

/* the strip's order: from the front to one side, across to the other, and back */
const ORDER = [6, 7, 8, 9, 10, 11, 12, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0, 1, 2, 3, 4, 5];
const TURN = ORDER.map((f, i) => `${(i / ORDER.length * 100).toFixed(2)}%{background-position-x:${(f / 12 * 100).toFixed(3)}%}`).join("");

/* ── PrepBot's chosen voice (the chat and the lesson teacher share it) ── */
const KEY = "pp-voice2"; // a new key: everyone starts on the new default
export function getVoiceKey() {
  try { const v = localStorage.getItem(KEY); if (voiceOf(v)) return voiceOf(v).id; } catch {}
  return DEFAULT_VOICE;
}
export function setVoiceKey(id) {
  if (!voiceOf(id)) return;
  try { localStorage.setItem(KEY, id); } catch {}
  window.dispatchEvent(new CustomEvent("pp-voice-change", { detail: { id } }));
}

/* ── the picker ── */
let styled = false;
function style() {
  if (styled) return;
  styled = true;
  const css = document.createElement("style");
  css.textContent = `
.pp-vpick{position:relative;display:inline-flex}
.pp-vpick__key{width:2.4rem;height:2.4rem;padding:0;border-radius:50%;display:inline-grid;place-items:center;cursor:pointer;background:none;border:0}
.pp-vav{position:relative;display:block;overflow:hidden;border-radius:50%}
.pp-vav img,.pp-vav i{position:absolute;inset:0;width:100%;height:100%;display:block}
.pp-vav i{visibility:hidden;background-size:1300% 100%}
@keyframes pp-vav-turn{${TURN}}
@media (prefers-reduced-motion:no-preference){
:is(.pp-vpick__key,.pp-vpick__face):is(:hover,:focus-visible) .pp-vav i{visibility:visible;animation:pp-vav-turn 2.6s step-end infinite}
:is(.pp-vpick__key,.pp-vpick__face):is(:hover,:focus-visible) .pp-vav i:last-child{background-color:inherit}
}
.pp-vpick__key .pp-vav{width:2.1rem;height:2.1rem}
.pp-vpick__pop{position:fixed;z-index:10200;min-width:12.5rem}
.pp-vpick__pop[hidden]{display:none}
.pp-vpick__paper{padding:.75rem .8rem .9rem}
.pp-vpick__head{margin:0 0 .5rem;font:600 .72rem/1.3 var(--font-mono,monospace);color:var(--text-secondary,#5c564d);text-transform:uppercase;letter-spacing:.06em}
.pp-vpick__grid + .pp-vpick__head{margin-top:.9rem}
.pp-vpick__grid{display:grid;grid-template-columns:repeat(3,3.1rem);gap:.45rem}
.pp-vpick__face{position:relative;width:3.1rem;height:3.1rem;padding:0;border-radius:50%;background:none;border:0;cursor:pointer;display:grid;place-items:center}
.pp-vpick__face .pp-vav{width:2.9rem;height:2.9rem}
.pp-vpick__face:focus-visible{outline:2px solid var(--accent-secondary,#2f6f8f);outline-offset:2px}
.pp-vpick__tick{position:absolute;right:-.15rem;bottom:-.15rem;width:1.15rem;height:1.15rem;display:none}
.pp-vpick__face[aria-checked="true"] .pp-vpick__tick{display:block}
`;
  document.head.appendChild(css);
}
const TICK = `<svg class="pp-vpick__tick" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="var(--accent-success,#3f8f5a)"/><path d="M5.6 10.4l2.9 2.9 5.9-6.1-1.5-1.4-4.4 4.6-1.4-1.4z" fill="#fff"/></svg>`;

/**
 * voices: [{ id, name, note, look, group? }] — `group` names a heading
 * ("Premium", "Free") when the faces come in more than one set.
 */
export function voicePicker({ voices = ELEVEN_VOICES, value = DEFAULT_VOICE, onPick = () => {}, label = "The voice PrepBot speaks in", tipSide = "bottom" } = {}) {
  style();
  const wrap = document.createElement("span");
  wrap.className = "pp-vpick";
  const key = document.createElement("button");
  key.type = "button";
  key.className = "pp-vpick__key pp-plain";
  key.setAttribute("aria-haspopup", "dialog");
  key.setAttribute("aria-expanded", "false");
  key.dataset.tipSide = tipSide;
  const pop = document.createElement("div");
  pop.className = "pp-receipt pp-vpick__pop";
  pop.hidden = true;
  pop.setAttribute("role", "dialog");
  pop.setAttribute("aria-label", label);
  wrap.appendChild(key);
  document.body.appendChild(pop);

  let list = voices;
  let current = value;
  const tipOf = (v) => `${v.name}${v.note ? ` — ${v.note}` : ""}`;
  function drawKey() {
    const v = list.find((x) => x.id === current) || list[0];
    if (!v) return;
    key.innerHTML = face(v.look);
    key.dataset.tip = `${label}: ${tipOf(v)}`;
    key.setAttribute("aria-label", `${label}: ${v.name}`);
  }
  function drawPop() {
    const groups = [];
    list.forEach((v) => {
      const g = v.group || "";
      let at = groups.find((x) => x.name === g);
      if (!at) groups.push(at = { name: g, voices: [] });
      at.voices.push(v);
    });
    pop.innerHTML = `<div class="pp-receipt__paper pp-vpick__paper">${groups.map((g) => `
      ${g.name || groups.length > 1 ? `<p class="pp-vpick__head">${g.name}</p>` : `<p class="pp-vpick__head">${label}</p>`}
      <div class="pp-vpick__grid" role="radiogroup">${g.voices.map((v) => `
        <button type="button" class="pp-vpick__face pp-plain" role="radio" aria-checked="${v.id === current}" data-voice="${v.id}" data-tip="${tipOf(v)}" aria-label="${v.name}${v.note ? `, ${v.note}` : ""}">${face(v.look)}${TICK}</button>`).join("")}
      </div>`).join("")}</div>`;
  }
  function place() {
    const r = key.getBoundingClientRect();
    const w = pop.offsetWidth || 240;
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    const below = r.bottom + 8;
    const h = pop.offsetHeight || 160;
    pop.style.top = `${below + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 8) : below}px`;
  }
  function open(on) {
    pop.hidden = !on;
    key.setAttribute("aria-expanded", String(on));
    if (on) { drawPop(); place(); pop.querySelector('[aria-checked="true"]')?.focus(); }
  }
  key.addEventListener("click", (e) => { e.stopPropagation(); open(pop.hidden); });
  pop.addEventListener("click", (e) => {
    e.stopPropagation();
    const b = e.target.closest("[data-voice]");
    if (!b) return;
    current = b.dataset.voice;
    drawKey();
    open(false);
    key.focus();
    onPick(current);
  });
  pop.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { open(false); key.focus(); return; }
    if (!/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
    const faces = [...pop.querySelectorAll("[data-voice]")];
    const i = faces.indexOf(document.activeElement);
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : e.key === "ArrowDown" ? 3 : -3;
    faces[(i + step + faces.length) % faces.length]?.focus();
    e.preventDefault();
  });
  document.addEventListener("pointerdown", (e) => { if (!pop.hidden && !pop.contains(e.target) && !key.contains(e.target)) open(false); });
  window.addEventListener("resize", () => { if (!pop.hidden) place(); });
  turns(key);
  turns(pop);
  drawKey();
  return {
    el: wrap,
    key,
    get value() { return current; },
    set(id) { current = id; drawKey(); if (!pop.hidden) drawPop(); },
    setVoices(v) { list = v; if (!list.some((x) => x.id === current) && list[0]) current = list[0].id; drawKey(); if (!pop.hidden) drawPop(); },
    open: () => open(true),
  };
}
