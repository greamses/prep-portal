/* THE CODE SHEET'S EDITOR: the typed view of the Circuit Bench and the Maker Workshop, as the
   same editor Code Studio's code panel has (utils/components/code-editor.js, CodeMirror 6).

   It sits over the sheet's <textarea>, which stays the program's text: every change is written
   back to it with an "input" event, so coder.js reads it exactly as it reads typing. On top:
   colours for Arduino C++, MicroPython and JavaScript; the line the bench cannot read underlined
   with the reason; suggestions of what this board understands; and shortcuts (F1 lists them).
   If the editor cannot load (no connection), the plain textarea is still there. */
import { loadEditor, showKeys, COMMON_KEYS, KEYS_ICON } from "/utils/components/code-editor.js";

const LANGUAGE = { ino: "cpp", py: "python", js: "js" };
const NAMES = { ino: "Arduino", py: "MicroPython", js: "JavaScript" };

/* What each board understands, as snippets: the same words the blocks write. */
function snippetsFor(cm, lang, moves) {
  const S = (template, label, detail, type = "function") => cm.snippetCompletion(template, { label, detail, type });
  const W = (label, detail, type = "constant") => ({ label, detail, type });
  if (lang === "ino") return moves ? [
    S("forward(${1});", "forward", "squares ahead"), S("back(${1});", "back", "squares back"),
    S("left();", "left", "turn left"), S("right();", "right", "turn right"),
    S("delay(${1000});", "delay", "wait, in milliseconds"),
    S("for (int i = 0; i < ${5}; i++) {\n\t${}\n}", "for", "repeat", "keyword"),
    S("while (true) {\n\t${}\n}", "while (true)", "forever", "keyword"),
    S("if (wallAhead()) {\n\t${}\n} else {\n\t${}\n}", "if wallAhead", "a wall ahead?", "keyword"),
    S("while (!wallAhead()) {\n\t${}\n}", "while !wallAhead", "until a wall", "keyword"),
    S("wallAhead()", "wallAhead", "true at a wall"),
    S("void setup() {\n\t${}\n}\n\nvoid loop() {\n\t${}\n}", "setup loop", "once, then forever", "keyword"),
  ] : [
    S("digitalWrite(${2}, ${HIGH});", "digitalWrite", "turn a pin on or off"),
    S("delay(${1000});", "delay", "wait, in milliseconds"),
    S("pinMode(${2}, OUTPUT);", "pinMode", "a pin to power"),
    S("digitalRead(${2})", "digitalRead", "does the pin get power?"),
    S("for (int i = 0; i < ${5}; i++) {\n\t${}\n}", "for", "repeat", "keyword"),
    S("while (true) {\n\t${}\n}", "while (true)", "forever", "keyword"),
    S("if (digitalRead(${2})) {\n\t${}\n} else {\n\t${}\n}", "if digitalRead", "if a pin gets power", "keyword"),
    S("Servo ${arm};", "Servo", "a servo", "type"),
    S("arm.attach(${3});", "arm.attach", "the servo's pin"),
    S("arm.write(${90});", "arm.write", "servo angle, 0 to 180"),
    S("#include <Servo.h>", "#include <Servo.h>", "for a servo", "keyword"),
    S("void setup() {\n\t${}\n}\n\nvoid loop() {\n\t${}\n}", "setup loop", "once, then forever", "keyword"),
    W("HIGH", "on"), W("LOW", "off"), W("OUTPUT", "pinMode"),
  ];
  if (lang === "py") return moves ? [
    S("forward(${1})", "forward", "squares ahead"), S("back(${1})", "back", "squares back"),
    S("left()", "left", "turn left"), S("right()", "right", "turn right"),
    S("sleep(${1})", "sleep", "wait, in seconds"),
    S("for i in range(${5}):\n\t${}", "for range", "repeat", "keyword"),
    S("while True:\n\t${}", "while True", "forever", "keyword"),
    S("if wall_ahead():\n\t${}\nelse:\n\t${}", "if wall_ahead", "a wall ahead?", "keyword"),
    S("while not wall_ahead():\n\t${}", "while not wall_ahead", "until a wall", "keyword"),
    S("wall_ahead()", "wall_ahead", "True at a wall"),
    S("from robot import forward, back, left, right, wall_ahead", "from robot import", "the robot's moves", "keyword"),
  ] : [
    S("pin${2} = Pin(${2}, Pin.OUT)", "Pin.OUT", "a pin to power", "class"),
    S("pin${2} = Pin(${2}, Pin.IN)", "Pin.IN", "a pin to read", "class"),
    S("pin${2}.on()", "pin.on()", "power the pin"), S("pin${2}.off()", "pin.off()", "stop the power"),
    S("pin${2}.value()", "pin.value()", "does the pin get power?"),
    S("sleep(${1})", "sleep", "wait, in seconds"),
    S("for i in range(${5}):\n\t${}", "for range", "repeat", "keyword"),
    S("while True:\n\t${}", "while True", "forever", "keyword"),
    S("if pin${2}.value():\n\t${}\nelse:\n\t${}", "if value", "if a pin gets power", "keyword"),
    S("servo${3} = PWM(Pin(${3}), freq=50)", "PWM servo", "a servo", "class"),
    S("turn(servo${3}, ${90})", "turn", "servo angle, 0 to 180"),
    S("from machine import Pin\nfrom time import sleep", "from machine import", "the board's pins", "keyword"),
  ];
  return moves ? [
    S("await forward(${1});", "forward", "squares ahead"), S("await back(${1});", "back", "squares back"),
    S("await left();", "left", "turn left"), S("await right();", "right", "turn right"),
    S("await sleep(${1000});", "sleep", "wait, in milliseconds"),
    S("for (let i = 0; i < ${5}; i++) {\n\t${}\n}", "for", "repeat", "keyword"),
    S("while (true) {\n\t${}\n}", "while (true)", "forever", "keyword"),
    S("if (wallAhead()) {\n\t${}\n} else {\n\t${}\n}", "if wallAhead", "a wall ahead?", "keyword"),
    S("while (!wallAhead()) {\n\t${}\n}", "while !wallAhead", "until a wall", "keyword"),
    S("wallAhead()", "wallAhead", "true at a wall"),
  ] : [
    S("digitalWrite(D${2}, ${1});", "digitalWrite", "turn a pin on (1) or off (0)"),
    S("await sleep(${1000});", "sleep", "wait, in milliseconds"),
    S('pinMode(D${2}, "output");', "pinMode", "a pin to power"),
    S("digitalRead(D${2})", "digitalRead", "does the pin get power?"),
    S("servo(D${3}, ${90});", "servo", "servo angle, 0 to 180"),
    S("for (let i = 0; i < ${5}; i++) {\n\t${}\n}", "for", "repeat", "keyword"),
    S("while (true) {\n\t${}\n}", "while (true)", "forever", "keyword"),
    S("if (digitalRead(D${2})) {\n\t${}\n} else {\n\t${}\n}", "if digitalRead", "if a pin gets power", "keyword"),
  ];
}

/* after a dot: what the thing before it can do */
function methodsFor(cm, lang) {
  const S = (template, label, detail) => cm.snippetCompletion(template, { label, detail, type: "method" });
  if (lang === "ino") return [S("attach(${3});", "attach", "the servo's pin"), S("write(${90});", "write", "servo angle, 0 to 180")];
  if (lang === "py") return [S("on()", "on", "power the pin"), S("off()", "off", "stop the power"), S("value()", "value", "does the pin get power?")];
  return [];
}

/**
 * Put the editor over the sheet's textarea.
 * o: {
 *   lang(): "ino" | "py" | "js"       the language chosen
 *   moves(): boolean                  the robot told where to go (forward, left…), not pins
 *   check(text): null | { line, message }   what the bench cannot read, if anything
 *   now()                             read the text now (no waiting for the pause)
 *   tidy(): string | null             the program as the blocks would write it
 *   pick(lang)                        choose another language
 *   run()                             start the simulation
 * }
 * Resolves to { set(text), visible(on), view }, or rejects if CodeMirror cannot load.
 */
export async function mountEditor(textarea, o) {
  const cm = await loadEditor();
  const languages = await Promise.all(Object.values(LANGUAGE).map((name) => cm.lang(name)));
  const ext = Object.fromEntries(Object.keys(LANGUAGE).map((k, i) => [k, languages[i]]));
  const { EditorView, EditorState, Compartment, Prec, Annotation, keymap } = cm;

  const host = document.createElement("div");
  host.className = "cb-script ide-host cb-script--ide";
  textarea.after(host);
  textarea.classList.add("is-replaced");

  let lang = o.lang();
  const fromPage = Annotation.define();
  const language = new Compartment(), indent = new Compartment();
  const unit = (l) => cm.indentUnit.of(l === "py" ? "    " : "  ");

  const lintSource = cm.linter((view) => {
    const text = view.state.doc.toString();
    if (!text.trim()) return [];
    const p = o.check(text);
    if (!p) return [];
    const line = view.state.doc.line(Math.min(Math.max(1, p.line || 1), view.state.doc.lines));
    return [{ from: line.from, to: Math.max(line.to, line.from), severity: "error", message: p.message, source: NAMES[lang] }];
  }, { delay: 400 });

  const suggest = (ctx) => {
    const word = ctx.matchBefore(/[\w#<]*$/);
    const dot = ctx.state.sliceDoc(word.from - 1, word.from) === ".";
    if (word.from === word.to && !ctx.explicit && !dot) return null;
    const options = dot ? methodsFor(cm, lang) : snippetsFor(cm, lang, o.moves());
    return options.length ? { from: word.from, options, validFor: /^[\w#<]*$/ } : null;
  };

  const KEYS = [
    ["Ctrl+S", "Read the code now: the blocks follow"],
    ["Ctrl+Enter", "Read it and simulate"],
    ["Shift+Alt+F", "Tidy the code (as the blocks write it)"],
    ["Alt+1 · 2 · 3", "Arduino · MicroPython · JavaScript"],
    ...COMMON_KEYS,
  ];
  const help = () => { showKeys(KEYS, "In the code sheet."); return true; };
  const tidy = () => {
    o.now();
    if (o.check(view.state.doc.toString())) return true;   // nothing to tidy until it reads
    const text = o.tidy();
    if (text != null && text !== view.state.doc.toString()) view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
    return true;
  };
  const keys = Prec.highest(keymap.of([
    { key: "Mod-s", run: () => { o.now(); return true; }, preventDefault: true },
    { key: "Mod-Enter", run: () => { o.now(); if (!o.check(view.state.doc.toString())) o.run(); return true; } },
    { key: "Shift-Alt-f", run: tidy },
    { key: "Alt-1", run: () => { o.pick("ino"); return true; } },
    { key: "Alt-2", run: () => { o.pick("py"); return true; } },
    { key: "Alt-3", run: () => { o.pick("js"); return true; } },
    { key: "F1", run: help, preventDefault: true },
    { key: "Ctrl-Space", run: cm.startCompletion },
    cm.indentWithTab,
  ]));

  const view = new EditorView({
    parent: host,
    state: EditorState.create({
      doc: textarea.value,
      extensions: [
        keys,
        cm.basicSetup,
        language.of(ext[lang]),
        indent.of(unit(lang)),
        cm.colours,
        cm.look,
        cm.lintGutter(),
        lintSource,
        EditorState.languageData.of(() => [{ autocomplete: suggest }]),
        EditorView.contentAttributes.of({ "aria-label": "The code: type here and the blocks follow", spellcheck: "false", autocapitalize: "off" }),
        /* every change goes back into the textarea, which coder.js reads */
        EditorView.updateListener.of((u) => {
          if (!u.docChanged || u.transactions.some((tr) => tr.annotation(fromPage))) return;
          textarea.value = u.state.doc.toString();
          textarea.dispatchEvent(new Event("input"));
        }),
      ],
    }),
  });

  /* the keyboard key beside the language, for the shortcuts sheet */
  const keysBtn = document.createElement("button");
  keysBtn.type = "button";
  keysBtn.className = "pp-plain cb-key";
  keysBtn.id = "codeKeys";
  keysBtn.setAttribute("aria-label", "Keyboard shortcuts");
  keysBtn.dataset.tip = "Keyboard shortcuts (F1)";
  keysBtn.innerHTML = KEYS_ICON;
  keysBtn.addEventListener("click", help);
  const langLabel = document.getElementById("lang")?.closest("label");
  langLabel?.after(keysBtn);

  return {
    view,
    /** the page's text (a language chosen, the blocks written out): never while it is the same */
    set(text, nextLang = lang) {
      const effects = [];
      if (nextLang !== lang) {
        lang = nextLang;
        effects.push(language.reconfigure(ext[lang]), indent.reconfigure(unit(lang)));
      }
      const now = view.state.doc.toString();
      view.dispatch({
        changes: now === text ? undefined : { from: 0, to: now.length, insert: text },
        effects,
        annotations: fromPage.of(true),
      });
      cm.forceLinting(view);
    },
    /** the typed view shown, or the blocks */
    visible(on) {
      host.hidden = !on;
      keysBtn.hidden = !on;
      if (on) requestAnimationFrame(() => view.requestMeasure());
    },
  };
}
