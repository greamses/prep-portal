/* ============================================================================
   Cartesian Art: the gallery of ready-made pictures and models
   ----------------------------------------------------------------------------
   One gallery for the flat puzzles and for the 3D models: a wall of pictures
   over the studio. The first is hung large, every picture opens with one press,
   its level is a small mountain, and what else can be done with it is under the
   snowman (three balls, one on another).

     const g = presetGallery(host, { title, items, actions, open, ... });
     g.show();  g.hide();  g.draw();  g.opened(id);

   Search looks through everything. The ring beside it arranges the wall: by
   category or by level (each with a ring of its own to show just one), from A
   to Z, by what was opened last, or the favourites.

   items()        [{ id, title, level, note, picture, category, words }], picture is a node or an address
   open(item)     the picture was pressed
   kind           what its history and favourites are kept under, in this browser
   categories     { key: { name, icon } }; an item says its own as `category`
   actions(item)  [{ label, icon, run, ask }]; `ask` is said, and must be answered, first
   tools          nodes for the top bar
   ========================================================================== */
import { UI } from "/utils/components/ui-icons.js";
import { radialMenu } from "/utils/components/radial-menu.js";

const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const SNOW = "#fff", GOLD = "var(--accent-primary)";
/* The higher the climb, the harder: a green hill, two amber peaks, a red one with snow and a flag. */
export const LEVELS = {
  easy: { name: "Easy", icon: svg(`<path d="M1.6 20.4C4.4 13.6 8 10.8 12 10.8s7.6 2.8 10.4 9.6z" fill="var(--accent-success)"/><path d="M11 6.4h2v6h-2z" fill="var(--accent-warning)"/><circle cx="12" cy="6" r="3.6" fill="var(--accent-success)"/>`) },
  medium: { name: "Medium", icon: svg(`<path d="M9.4 20.4 16.4 9l6.4 11.4z" fill="var(--accent-warning)" opacity="0.7"/><path d="M1.2 20.4 9 6.2l7.8 14.2z" fill="var(--accent-warning)"/><path d="M9 6.2l2.6 4.7-1.6 1.2-1.2-1-1.6 1-1-.9z" fill="${SNOW}"/>`) },
  hard: { name: "Hard", icon: svg(`<path d="M1.4 21.4 12 5.6l10.6 15.8z" fill="var(--accent-danger)"/><path d="M12 5.6l3.6 5.4-2 1.7-1.7-1.5-1.8 1.5-1.8-1.6z" fill="${SNOW}"/><path d="M11.3 1h1.4v5.6h-1.4z" fill="var(--text-tertiary)"/><path d="M12.7 1 18 2.9l-5.3 1.9z" fill="${GOLD}"/>`) },
};
export const SNOWMAN = svg(`<circle cx="12" cy="4.6" r="2.5"/><circle cx="12" cy="12" r="2.9"/><circle cx="12" cy="20" r="3.3"/>`);
const KEEP = svg(`<path d="M3 12.4 6 9.4l4 4L18.2 5l3 3L10 19.4z" fill="var(--accent-success)"/>`);
export const PLAY = svg(`<path d="M6.4 3.6v16.8L20.6 12z" fill="var(--accent-success)"/>`);
export const GALLERY = svg(`<rect x="2" y="3" width="11.4" height="18" fill="var(--accent-secondary)"/><circle cx="7.7" cy="9" r="2.6" fill="${GOLD}"/><path d="M3.6 19.4 7.7 13l4.1 6.4z" fill="#fff"/><rect x="15" y="3" width="7" height="8.2" fill="var(--accent-danger)"/><rect x="15" y="12.8" width="7" height="8.2" fill="var(--accent-success)"/>`);
const ALL = svg(`<rect x="3" y="3" width="8" height="8" fill="var(--accent-danger)"/><rect x="13" y="3" width="8" height="8" fill="${GOLD}"/><rect x="3" y="13" width="8" height="8" fill="var(--accent-secondary)"/><rect x="13" y="13" width="8" height="8" fill="var(--accent-success)"/>`);

const HEART = svg(`<path d="M12 21C4.600 15.600 1.800 11.900 1.800 8.200A5.300 5.300 0 0 1 12 6a5.300 5.300 0 0 1 10.200 2.200C22.200 11.900 19.400 15.600 12 21z" fill="var(--accent-danger)"/>`);
const HOLLOW = svg(`<path d="M12 19.800C5.200 14.800 3 11.500 3 8.300a4.300 4.300 0 0 1 9-1.200 4.300 4.300 0 0 1 9 1.200c0 3.200-2.200 6.500-9 11.500z" fill="#fff" stroke="var(--accent-danger)" stroke-width="2.400"/>`);
const SORT = {
  category: svg(`<path d="M2.500 5h7.200l2 2.600h9.800V20h-19z" fill="${GOLD}"/><rect x="5" y="10.400" width="4" height="4" fill="#fff"/><circle cx="13" cy="12.400" r="2.200" fill="#fff"/><path d="M18 10l2 4.400h-4z" fill="#fff"/>`),
  level: LEVELS.medium.icon,
  az: svg(`<path d="M2 11.400 5.700 2.600h2.400l3.700 8.800H9.200L8.600 9.700H5.200l-.6 1.700zM6 7.500h1.800l-.9-2.500z" fill="var(--accent-secondary)"/><path d="M3 13h8v2l-4.800 4.700H11V22H2.800v-2l4.800-4.700H3z" fill="var(--accent-danger)"/><path d="M16.200 3h2.800v13h3.200l-4.600 5.600L13 16h3.200z" fill="var(--accent-success)"/>`),
  history: svg(`<circle cx="12" cy="12" r="10" fill="var(--accent-secondary)"/><circle cx="12" cy="12" r="7.400" fill="#fff"/><path d="M10.900 6.600h2.200v4.900l3.400 2-1.100 1.900-4.500-2.700z" fill="var(--accent-danger)"/>`),
  favourites: HEART,
};
const plain = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Every word that was typed must be in the picture's name, its category, its level or its other names. One or two letters must begin a word. */
export function matches(query, ...said) {
  const words = plain(said.join(" ")).split(/[^a-z0-9]+/);
  return plain(query).split(/[^a-z0-9]+/).filter(Boolean).every((q) => words.some((w) => (q.length > 2 ? w.includes(q) : w.startsWith(q))));
}
/** A short list of ids kept in this browser. */
function shelf(name) {
  let list;
  try { list = JSON.parse(localStorage.getItem(name)); } catch { /* none yet */ }
  if (!Array.isArray(list)) list = [];
  const keep = () => { try { localStorage.setItem(name, JSON.stringify(list)); } catch { /* not kept */ } };
  return {
    all: () => list,
    has: (id) => list.includes(id),
    first(id) { list = [id, ...list.filter((x) => x !== id)].slice(0, 60); keep(); },
    toggle(id) { const on = !list.includes(id); list = on ? [id, ...list] : list.filter((x) => x !== id); keep(); return on; },
  };
}

const make = (tag, className, props = {}) => Object.assign(document.createElement(tag), { className }, props);
const key = (className, label, icon) => {
  const b = make("button", className, { type: "button", innerHTML: icon });
  b.setAttribute("aria-label", label);
  b.dataset.tip = label;
  return b;
};

/** The snowman of one card, and its list. The list is one node, so only one is ever open. */
let sheet = null, sheetFor = null;
export function closeActions(focus) {
  if (!sheet) return false;
  sheet.remove();
  sheetFor.setAttribute("aria-expanded", "false");
  if (focus) sheetFor.focus();
  sheet = sheetFor = null;
  return true;
}
document.addEventListener("pointerdown", (e) => { if (sheet && !sheet.contains(e.target) && !sheetFor.contains(e.target)) closeActions(); }, true);

export function snowman(card, title, actions) {
  const b = key("ca-pg-more", `More for ${title}`, SNOWMAN);
  b.setAttribute("aria-haspopup", "menu");
  b.setAttribute("aria-expanded", "false");
  b.onclick = (e) => {
    e.stopPropagation();
    if (sheetFor === b) return closeActions();
    closeActions();
    sheet = make("div", "ca-pg-menu");
    sheet.setAttribute("role", "menu");
    sheetFor = b;
    b.setAttribute("aria-expanded", "true");
    // a strip of keys, and under it the words for the one in hand
    const name = make("p", "ca-pg-act-name");
    const strip = (list, question) => {
      const row = make("div", "ca-pg-acts");
      for (const a of list) {
        const item = make("button", "ca-pg-act", { type: "button", innerHTML: a.icon });
        item.setAttribute("role", "menuitem");
        item.setAttribute("aria-label", a.label);
        item.onpointerenter = item.onfocus = () => { name.textContent = a.label; };
        item.onclick = (ev) => { ev.stopPropagation(); a.press(); };
        row.append(item);
      }
      name.textContent = list[0].label;
      sheet.replaceChildren(...(question ? [make("p", "ca-pg-ask", { textContent: question })] : []), row, name);
      return row;
    };
    strip(actions().map((a) => ({ ...a, press() {
      if (!a.ask) { closeActions(true); return a.run(); }
      strip([
        { label: "Keep it", icon: KEEP, press: () => closeActions(true) },
        { label: a.label, icon: a.icon, press: () => { closeActions(); a.run(); } },
      ], a.ask).firstChild.focus();
    } })));
    sheet.onkeydown = (ev) => {
      const all = [...sheet.querySelectorAll("button")], at = all.indexOf(document.activeElement);
      const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[ev.key];
      if (ev.key === "Escape") closeActions(true);
      else if (to != null) all[(to + all.length) % all.length].focus();
      else if (ev.key === "Tab") return closeActions(true);
      else return ev.stopPropagation();
      ev.preventDefault();
      ev.stopPropagation();
    };
    card.append(sheet);
    // up instead of down when the wall ends below it
    const wall = card.closest(".ca-pg-wall, .ca-sidebar-body")?.getBoundingClientRect();
    if (wall && sheet.getBoundingClientRect().bottom > wall.bottom - 4) sheet.classList.add("is-up");
    sheet.querySelector("button")?.focus({ preventScroll: true });
  };
  return b;
}

/** A framed picture with its name. Used by the galleries here and by My Gallery. */
/** With `loved` (a shelf) it has a heart to press. */
export function pictureCard(item, { open, actions, openLabel = "Open", loved, onLove }) {
  const card = make("article", "ca-pg-card");
  card.dataset.id = item.id;
  const view = make("button", "ca-pg-view", { type: "button" });
  view.setAttribute("aria-label", `${openLabel} ${item.title}`);
  if (item.lesson) view.dataset.lesson = item.lesson;
  if (item.current) { card.classList.add("is-current"); view.setAttribute("aria-current", "true"); }
  view.append(typeof item.picture === "string" ? make("img", "", { src: item.picture, alt: "", loading: "lazy", decoding: "async", width: 560, height: 560 }) : item.picture || "");
  view.onclick = () => open(item);
  const foot = make("div", "ca-pg-foot"), words = make("div", "ca-pg-words");
  words.append(make("h3", "", { textContent: item.title }));
  if (item.note) words.append(make("p", "", { textContent: item.note }));
  const level = LEVELS[item.level];
  if (level) {
    const badge = make("span", "ca-pg-level", { innerHTML: level.icon });
    badge.dataset.tip = level.name;
    badge.setAttribute("role", "img");
    badge.setAttribute("aria-label", level.name);
    foot.append(badge);
  }
  foot.append(words);
  if (actions(item).length) foot.append(snowman(card, item.title, () => actions(item)));
  card.append(view, foot);
  if (loved) {
    const heart = key("ca-pg-heart", "", "");
    const draw = () => {
      const on = loved.has(item.id);
      heart.innerHTML = on ? HEART : HOLLOW;
      heart.setAttribute("aria-pressed", String(on));
      heart.setAttribute("aria-label", `${item.title}: favourite`);
      heart.dataset.tip = on ? "Take it out of your favourites" : "Add it to your favourites";
    };
    heart.onclick = () => { loved.toggle(item.id); draw(); onLove?.(); };
    draw();
    card.append(heart);
  }
  return card;
}

export function presetGallery(host, { title, kind = "3d", categories = {}, items, open, actions, tools = [], openLabel, empty = "Nothing here yet." }) {
  const root = make("section", "ca-pg", { hidden: true });
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", title);
  const head = make("header", "ca-pg-head"), name = make("h2", "", { textContent: title }), count = make("span", "ca-pg-count");
  const wall = make("div", "ca-pg-wall"), side = make("div", "ca-pg-tools");
  const find = make("label", "ca-pg-find", { innerHTML: UI.search() }), box = make("input", "", { type: "search", placeholder: "Search", autocomplete: "off", spellcheck: false, enterKeyHint: "search" });
  const every = key("ca-pg-key ca-pg-every", "Show everything", ALL), ring = make("div", "ca-pg-ring"), spot = make("div", "");
  const shut = key("ca-pg-key", "Close", UI.close());
  box.setAttribute("aria-label", `Search ${title.toLowerCase()}`);
  count.setAttribute("role", "status");
  find.append(box);
  ring.append(spot);
  side.append(...tools, shut);
  head.append(name, count, find, every, ring, side);
  const note = make("p", "ca-pg-note");
  note.setAttribute("role", "status");
  root.append(head, note, wall);
  host.append(root);
  let back = null;
  /* ── how the wall is arranged ─── */
  const seen = shelf(`ca-seen-${kind}-v1`), loved = shelf(`ca-loved-${kind}-v1`);
  let by = "", only = ""; // "" is as it was hung; `only` is one category or one level
  const arrange = (how, one = "") => { by = how; only = one; box.value = ""; draw(); wall.scrollTop = 0; };
  const choices = (how, list) => [["", `All, by ${how === "level" ? "difficulty" : "category"}`, ALL], ...Object.entries(list).map(([k, v]) => [k, v.name, v.icon])].map(([k, label, icon]) => {
    const b = make("button", "", { type: "button", innerHTML: icon });
    b.setAttribute("aria-label", label);
    b.dataset.tip = label;
    b.dataset.by = how;
    b.dataset.only = k;
    b.onclick = () => arrange(how, k);
    return b;
  });
  const sorts = [
    ...(Object.keys(categories).length ? [{ by: "category", label: "Category", icon: SORT.category, items: choices("category", categories) }] : []),
    { by: "level", label: "Difficulty", icon: SORT.level, items: choices("level", LEVELS) },
    { by: "az", label: "A to Z", icon: SORT.az, run: () => arrange("az") },
    { by: "favourites", label: "Favourites", icon: SORT.favourites, run: () => arrange("favourites") },
    { by: "history", label: "History", icon: SORT.history, run: () => arrange("history") },
  ];
  const menu = radialMenu(spot, { label: "Arrange the pictures", groups: sorts });
  every.onclick = () => { arrange(""); shut.focus({ preventScroll: true, focusVisible: false }); };
  box.oninput = () => { draw(); wall.scrollTop = 0; };

  /** What to hang now: [[a heading or "", its pictures], …], what to call it, and what to say when it is empty. */
  function hung(all) {
    const lists = { category: categories, level: LEVELS }, name = (i) => plain(i.title);
    if (box.value.trim()) return [[["", all.filter((i) => matches(box.value, i.title, categories[i.category]?.name, LEVELS[i.level]?.name, i.words))]], "found", "Nothing has that name. Try a shorter word."];
    if (by === "az") return [[["", [...all].sort((a, b) => name(a).localeCompare(name(b)))]], "A to Z", empty];
    if (by === "history" || by === "favourites") {
      const ids = (by === "history" ? seen : loved).all();
      return [[["", ids.map((id) => all.find((i) => i.id === id)).filter(Boolean)]], by === "history" ? "History" : "Favourites",
        by === "history" ? "What you open will be kept here, the latest first." : "Press the heart on a picture to keep it here."];
    }
    const list = lists[by];
    if (!list) return [[["", all]], "", empty];
    if (only) return [[["", all.filter((i) => i[by] === only)]], list[only].name, empty];
    return [[...Object.entries(list).map(([k, v]) => [v.name, all.filter((i) => i[by] === k)]), ["The rest", all.filter((i) => !list[i[by]])]].filter(([, l]) => l.length), by === "level" ? "By difficulty" : "By category", empty];
  }
  function draw() {
    const held = document.activeElement?.closest(".ca-pg-card")?.dataset.id;
    closeActions();
    const all = items();
    for (const g of sorts) for (const b of g.items || []) {
      const k = b.dataset.only;
      b.hidden = !!k && !all.some((i) => i[g.by] === k);
      b.setAttribute("aria-pressed", String(by === g.by && only === k));
    }
    menu.mark(sorts.findIndex((g) => g.by === by));
    const [groups, called, none] = hung(all), shown = groups.flatMap(([, l]) => l);
    count.textContent = called ? `${shown.length} ${called === "found" ? called : "· " + called}` : shown.length;
    every.hidden = !called;
    const card = (i) => pictureCard(i, { open, actions, openLabel, loved, onLove: () => { if (by === "favourites" && !box.value.trim()) draw(); } });
    wall.replaceChildren(...groups.flatMap(([words, list]) => [...(words ? [make("h3", "ca-pg-group", { textContent: words })] : []), ...list.map(card)]));
    const lead = groups.length === 1 && !groups[0][0];
    wall.classList.toggle("has-lead", lead && shown.length > 3);
    wall.classList.toggle("is-five", lead && shown.length === 5); // the large one and four beside it fill the wall exactly
    if (!shown.length) wall.append(make("p", "ca-pg-empty", { textContent: none }));
    // the wall is new, so the keyboard is given back its place on it
    if (!root.hidden && (!root.contains(document.activeElement) || document.activeElement.hidden)) {
      const same = [...wall.children].find((c) => c.dataset.id === held);
      (same?.querySelector(".ca-pg-view") || shut).focus({ preventScroll: true, focusVisible: false });
    }
  }
  function show(newTitle) {
    if (newTitle) { name.textContent = newTitle; root.setAttribute("aria-label", newTitle); }
    back = document.activeElement;
    root.hidden = false;
    draw();
    wall.scrollTop = 0;
    (wall.querySelector(".is-current .ca-pg-view, .ca-pg-view") || shut).focus({ preventScroll: true, focusVisible: false });
  }
  function hide() {
    if (root.hidden) return;
    closeActions();
    menu.close();
    box.value = "";
    root.hidden = true;
    wall.replaceChildren(); // its pictures let go of the graphics chip
    if (back?.isConnected && back.getClientRects().length) back.focus({ preventScroll: true });
    root.dispatchEvent(new Event("shut"));
  }
  shut.onclick = hide;
  root.addEventListener("keydown", (e) => {
    e.stopPropagation(); // the studio's own shortcuts wait
    if (e.key === "Escape" && e.target === box && box.value) { e.preventDefault(); box.value = ""; return draw(); }
    if (e.key === "Escape") return hide();
    if (e.key !== "Tab") return;
    const all = [...root.querySelectorAll("button, input")].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility === "visible");
    const edge = e.shiftKey ? all[0] : all.at(-1);
    if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0]).focus(); }
  });
  return { root, note, show, hide, draw, opened: (id) => seen.first(id) };
}
