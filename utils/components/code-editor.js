/* ============================================================================
   CODE EDITOR — the site's typed-code editor (CodeMirror 6), one look for all
   ----------------------------------------------------------------------------
   Code Studio's code panel (code/studio/ide.js) and the Circuit Bench / Maker
   Workshop code sheet (engineering/shared/code/editor.js) both build on this:

     const cm = await loadEditor();    // CodeMirror, fetched once from esm.sh
     new cm.EditorView({ extensions: [cm.basicSetup, cm.colours, cm.look, …] })
     const python = await cm.lang("python");       // a language, when needed
     showKeys([['Ctrl+S', 'Do it now'], …]);         // the F1 shortcuts sheet

   Colours are tokens (--ide-*) in code-editor.css, so dark mode flips them;
   the sheet is added to the page the first time the editor loads.
   ========================================================================== */
const CM = "https://esm.sh/";
const SHEET = "/utils/components/code-editor.css";

/* every language a page might ask for, fetched only when it does */
const LANGUAGES = {
  html: () => import(CM + "@codemirror/lang-html@6").then((m) => m.html({ autoCloseTags: true })),
  css: () => import(CM + "@codemirror/lang-css@6").then((m) => m.css()),
  js: () => import(CM + "@codemirror/lang-javascript@6").then((m) => m.javascript()),
  cpp: () => import(CM + "@codemirror/lang-cpp@6").then((m) => m.cpp()),
  python: () => import(CM + "@codemirror/lang-python@6").then((m) => m.python()),
};
const made = {};

function sheet() {
  if (typeof document === "undefined" || document.querySelector(`link[href="${SHEET}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = SHEET;
  document.head.appendChild(link);
}

let loading = null;
/** CodeMirror's parts, with the site's colours and look built in. Rejects if it cannot load. */
export function loadEditor() {
  return loading || (loading = (async () => {
    const [cmMain, state, view, lint, commands, autocomplete, language, highlight] = await Promise.all([
      import(CM + "codemirror@6"),
      import(CM + "@codemirror/state@6"),
      import(CM + "@codemirror/view@6"),
      import(CM + "@codemirror/lint@6"),
      import(CM + "@codemirror/commands@6"),
      import(CM + "@codemirror/autocomplete@6"),
      import(CM + "@codemirror/language@6"),
      import(CM + "@lezer/highlight@1"),
    ]);
    sheet();
    const t = highlight.tags;
    const { EditorView } = view;

    /* tokens of the site's own palette, so dark mode flips them */
    const colours = language.syntaxHighlighting(language.HighlightStyle.define([
      { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.operatorKeyword], color: "var(--ide-keyword)", fontWeight: "600" },
      { tag: [t.string, t.special(t.string), t.attributeValue], color: "var(--ide-string)" },
      { tag: [t.number, t.bool, t.null, t.atom, t.unit], color: "var(--ide-number)" },
      { tag: [t.comment, t.lineComment, t.blockComment], color: "var(--ide-comment)", fontStyle: "italic" },
      { tag: [t.tagName, t.angleBracket], color: "var(--ide-tag)" },
      { tag: [t.attributeName, t.propertyName], color: "var(--ide-attr)" },
      { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "var(--ide-fn)" },
      { tag: [t.definition(t.variableName), t.className, t.typeName, t.processingInstruction], color: "var(--ide-def)" },
      { tag: [t.labelName, t.constant(t.name), t.standard(t.name)], color: "var(--ide-number)" },
      { tag: [t.operator, t.punctuation, t.bracket], color: "var(--ide-punct)" },
      { tag: t.invalid, color: "var(--ide-error)" },
    ]));

    /* paper, ink, the site's mono font, square corners */
    const look = EditorView.theme({
      "&": { height: "100%", fontSize: "0.78rem", backgroundColor: "transparent", color: "var(--ink)" },
      ".cm-scroller": { fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)', lineHeight: "1.65" },
      ".cm-content": { caretColor: "var(--ink)", padding: "12px 0" },
      ".cm-gutters": { backgroundColor: "var(--surface-secondary)", color: "var(--text-tertiary)", border: "none" },
      ".cm-activeLine": { backgroundColor: "var(--ide-active-line)" },
      ".cm-activeLineGutter": { backgroundColor: "var(--ide-active-line)", color: "var(--ink)" },
      "&.cm-focused": { outline: "none" },
      ".cm-cursor": { borderLeftColor: "var(--ink)" },
      "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: "var(--ide-selection) !important" },
      ".cm-matchingBracket": { backgroundColor: "var(--ide-match)", outline: "none" },
      ".cm-tooltip": { border: "var(--border-subtle)", backgroundColor: "var(--surface-primary)", color: "var(--ink)", borderRadius: "0", boxShadow: "0 6px 18px rgba(42,39,35,.14)" },
      ".cm-tooltip-autocomplete > ul": { fontFamily: "var(--font-mono, monospace)", fontSize: "0.74rem" },
      ".cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "var(--ide-selection)", color: "var(--ink)" },
      ".cm-completionDetail": { color: "var(--text-tertiary)", fontStyle: "normal", marginLeft: "0.8em" },
      ".cm-diagnostic": { fontFamily: "var(--font-mono, monospace)", fontSize: "0.74rem", padding: "4px 8px" },
      ".cm-panels": { backgroundColor: "var(--surface-secondary)", color: "var(--ink)", borderColor: "transparent" },
      ".cm-panel.cm-search input, .cm-panel.cm-search button": { borderRadius: "0", fontFamily: "var(--font-mono, monospace)" },
      ".cm-foldPlaceholder": { backgroundColor: "var(--ide-selection)", border: "none", borderRadius: "0" },
    });

    return {
      ...cmMain, ...state, ...view, ...lint, ...commands, ...autocomplete, ...language,
      tags: t, colours, look,
      /** a language's extension: html, css, js, cpp or python */
      lang: (name) => made[name] || (made[name] = LANGUAGES[name]()),
    };
  })().catch((e) => { loading = null; throw e; }));
}

/** The keys every editor has (basicSetup's own), for the shortcuts sheet. */
export const COMMON_KEYS = [
  ["Ctrl+Space", "Suggestions"],
  ["Ctrl+/", "Comment or uncomment the line"],
  ["Ctrl+F", "Find and replace"],
  ["Ctrl+D", "Select the next match too"],
  ["Ctrl+click", "Another cursor"],
  ["Alt+↑ / Alt+↓", "Move the line up / down"],
  ["Shift+Alt+↑ / ↓", "Copy the line up / down"],
  ["Ctrl+Shift+K", "Delete the line"],
  ["Ctrl+] · Ctrl+[", "Indent · outdent"],
  ["Ctrl+Shift+[ · ]", "Fold · unfold"],
  ["Ctrl+Shift+M", "List the problems"],
  ["F8", "Next problem"],
  ["Ctrl+Z · Ctrl+Y", "Undo · redo"],
  ["Esc then Tab", "Leave the editor (Tab indents inside it)"],
  ["F1", "This list"],
];

const CLOSE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5.6 3.5 12 9.9l6.4-6.4 2.1 2.1L14.1 12l6.4 6.4-2.1 2.1L12 14.1l-6.4 6.4-2.1-2.1L9.9 12 3.5 5.6z" fill="currentColor"/></svg>';
/** A keyboard icon, for the button that opens the sheet. */
export const KEYS_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M2 6h20v12H2zm2 2v2h2V8zm3 0v2h2V8zm3 0v2h2V8zm3 0v2h2V8zm3 0v2h4V8zM4 11v2h3v-2zm4 0v2h2v-2zm3 0v2h2v-2zm3 0v2h2v-2zm3 0v2h3v-2zM6 14v2h12v-2z" fill="currentColor" fill-rule="evenodd"/></svg>';

/** The shortcuts sheet: a receipt in a <dialog>. keys: [[key, what it does], …] */
export function showKeys(keys, where = "In the code panel.") {
  sheet();
  let dlg = document.getElementById("ide-help");
  if (!dlg) {
    dlg = document.createElement("dialog");
    dlg.id = "ide-help";
    dlg.className = "studio-sheet pp-receipt";
    dlg.setAttribute("aria-labelledby", "ide-help-title");
    document.body.appendChild(dlg);
  }
  dlg.innerHTML = `
    <form method="dialog" class="pp-receipt__paper studio-sheet__paper">
      <div class="studio-sheet__bar">
        <h2 id="ide-help-title">Keyboard shortcuts</h2>
        <button type="submit" class="pp-dock-btn pp-plain" data-tip="Close" aria-label="Close">${CLOSE}</button>
      </div>
      <p class="studio-sheet__hint">${where} On a Mac, Cmd for Ctrl and Option for Alt.</p>
      <dl class="ide-keys">${keys.map(([k, w]) => `<dt><kbd>${k}</kbd></dt><dd>${w}</dd>`).join("")}</dl>
    </form>`;
  dlg.showModal();
}
