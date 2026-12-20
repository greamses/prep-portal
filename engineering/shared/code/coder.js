/* THE CODE SHEET, shared by the Circuit Bench (its Arduino) and the Maker Workshop (the robot
   board): blocks, or the same program typed in a real language, the blocks following what is
   typed. The page keeps the program; this only shows it and hands back what is made.

   The page's markup has: #codePane (the sheet), #viewBlocks, #viewText, #lang, #codeNote,
   #codeShut, #blocks and #script, and a key (#code) that opens it. The page's root, .cb, gets
   .is-coding while the sheet is open. */
import { LANGS, toBlocks, CodeError } from "./languages.js";
import { createBlocks } from "./blocks.js";
import { mountEditor } from "./editor.js";

/**
 * o: {
 *   get(): { program, blocks, lang, typing }    what the page keeps
 *   set(patch)                                    keep a change (any of those four)
 *   use(steps)                                    a new program to run
 *   kit(): "uno" | "motors" | "moves"             which board's blocks and words
 *   fit()                                         the page lays itself out again
 *   lead?(): string                               what the note says over the blocks
 * }
 */
export function createCoder(o) {
  const $ = (id) => document.getElementById(id);
  let editor = null, loading = null, reading = 0;
  /* the typed view's editor (editor.js): it writes into #script, which stays the text */
  let ide = null, ideLoading = null;
  const put = (text) => { $("script").value = text; ide?.set(text, o.get().lang); };
  function ideUp() {
    if (ide || ideLoading) return;
    ideLoading = mountEditor($("script"), {
      lang: () => o.get().lang,
      moves: () => o.kit() === "moves",
      check(text) {
        try { LANGS[o.get().lang].read(text, o.kit()); return null; } catch (e) {
          if (e instanceof CodeError) return { line: e.line, message: e.message };
          throw e;
        }
      },
      now: () => readNow(),
      tidy: () => LANGS[o.get().lang].write(o.get().program, o.kit()),
      pick(lang) { $("lang").value = lang; $("lang").dispatchEvent(new Event("change")); },
      run() { const run = document.getElementById("run"); if (run && run.getAttribute("aria-pressed") !== "true") run.click(); },
    }).then((made) => { ide = made; show(); }).catch(() => { ideLoading = null; });   // no editor: the plain textarea stays
  }
  const note = (text, bad = false) => { $("codeNote").textContent = text; $("codeNote").classList.toggle("is-bad", bad); };
  const told = () => { const { lang, typing } = o.get(); note(typing ? `${LANGS[lang].name}. Type here: the blocks follow what you write.` : o.lead?.() || "Blocks. Snap them together; the code key shows the same program as code."); };
  const isOpen = () => document.querySelector(".cb").classList.contains("is-coding");

  function show() {
    const { lang, typing, program } = o.get();
    $("blocks").hidden = typing;
    $("script").hidden = !typing;
    $("lang").closest("label").hidden = !typing;
    $("lang").value = lang;
    for (const [id, on] of [["viewBlocks", !typing], ["viewText", typing]]) $(id).setAttribute("aria-pressed", String(on));
    if (typing) put(LANGS[lang].write(program, o.kit()));
    ide?.visible(typing);
    if (typing) ideUp();
    told();
  }
  function blocksUp() {
    if (editor?.kit === o.kit() || loading) return loading;
    editor?.dispose();
    editor = null;
    const kit = o.kit();
    loading = createBlocks($("blocks"), o.get().blocks, (steps, state) => { o.set({ blocks: state }); o.use(steps); }, kit)
      .then((made) => { editor = made; loading = null; if (kit !== o.kit()) blocksUp(); })
      .catch(() => {
        loading = null;
        if (!o.get().typing) { o.set({ typing: true }); show(); }
        note("The blocks could not load (no connection?), but you can still type the code here.", true);
      });
    return loading;
  }
  function open(on) {
    document.querySelector(".cb").classList.toggle("is-coding", on);
    $("code").setAttribute("aria-pressed", String(on));
    $("codePane").inert = !on;
    o.fit?.();
    if (!on) return;
    show();
    blocksUp();
  }

  $("code").addEventListener("click", () => open(!isOpen()));
  $("codeShut").addEventListener("click", () => open(false));
  $("viewBlocks").addEventListener("click", () => { o.set({ typing: false }); show(); });
  $("viewText").addEventListener("click", () => { o.set({ typing: true }); show(); });
  $("lang").addEventListener("change", () => { o.set({ lang: $("lang").value }); show(); });
  /* typed code is read a moment after the typing stops: when it reads, it runs and the blocks follow */
  function readNow() {
    clearTimeout(reading);
    try {
      const steps = LANGS[o.get().lang].read($("script").value, o.kit()), blocks = toBlocks(steps, o.kit());
      o.set({ blocks });
      editor?.load(blocks);
      o.use(steps);
      told();
    } catch (e) {
      if (!(e instanceof CodeError)) throw e;
      note(`Line ${e.line}: ${e.message} Until it is fixed, the last working code runs.`, true);
    }
  }
  $("script").addEventListener("input", () => {
    clearTimeout(reading);
    reading = setTimeout(readNow, 500);
  });
  $("script").addEventListener("keydown", (e) => {
    // Tab indents (Python needs it); Escape lets Tab move on again
    if (e.key === "Escape") return $("script").blur();
    if (e.key !== "Tab" || e.shiftKey) return;
    e.preventDefault();
    const t = $("script"), at = t.selectionStart;
    t.setRangeText(o.get().lang === "py" ? "    " : "  ", at, t.selectionEnd, "end");
    t.dispatchEvent(new Event("input"));
  });

  return {
    open, show, note, isOpen,
    /** Put a whole program in (a project's sketch): its blocks, and it runs. */
    async load(steps) {
      if (loading) await loading; // the block editor is on its way: it must not put the old blocks back
      const blocks = toBlocks(steps, o.kit());
      o.set({ blocks });
      editor?.load(blocks);
      o.use(structuredClone(steps));
    },
    /** The board changed (another kit): the blocks are put up again if the sheet is open. */
    rekit() { if (isOpen()) { show(); blocksUp(); } },
  };
}
