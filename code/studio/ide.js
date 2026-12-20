// ide.js — the code panel as an editor
// ─────────────────────────────────────────────────────────────
// The code panel used to show the blocks' code read-only. Now it is an
// editor (CodeMirror 6) that works both ways:
//
//   blocks → code   when the blocks change, the panel shows their code
//                   (but never while you are typing in it)
//   code → blocks   when you type, and the code has no errors, the blocks
//                   are rebuilt from it a moment after you stop. While
//                   there are errors the blocks wait, and the status line
//                   says why.
//
// It brings syntax colours, linting (HTMLLint / CSSCode / JSCode, the same
// checkers the blocks use), suggestions (tags, attributes, properties, JS
// names, snippets, and the ids and classes on YOUR page), bracket and tag
// closing, search, folding, several cursors and shortcuts (F1 lists them).
//
// If CodeMirror cannot load (no network), the old read-only view stays.
// ─────────────────────────────────────────────────────────────
const CM = 'https://esm.sh/';
const [
  { EditorView, basicSetup },
  { EditorState, Compartment, Prec, Annotation },
  { keymap },
  { html, htmlLanguage },
  { css, cssLanguage },
  { javascript, javascriptLanguage, scopeCompletionSource },
  { linter, lintGutter, openLintPanel, forceLinting },
  { indentWithTab },
  { snippetCompletion, startCompletion },
  { HighlightStyle, syntaxHighlighting },
  { tags: t }
] = await Promise.all([
  import(CM + 'codemirror@6'),
  import(CM + '@codemirror/state@6'),
  import(CM + '@codemirror/view@6'),
  import(CM + '@codemirror/lang-html@6'),
  import(CM + '@codemirror/lang-css@6'),
  import(CM + '@codemirror/lang-javascript@6'),
  import(CM + '@codemirror/lint@6'),
  import(CM + '@codemirror/commands@6'),
  import(CM + '@codemirror/autocomplete@6'),
  import(CM + '@codemirror/language@6'),
  import(CM + '@lezer/highlight@1')
]);

/* ── where the editor lives ─────────────────────────────── */
const panel = document.getElementById('code-panel');
const lines = panel.querySelector('.code-lines');
const host = document.createElement('div');
host.className = 'ide-host';
lines.appendChild(host);
lines.classList.add('has-ide');

const status = document.getElementById('ide-status');
const lineCount = document.getElementById('code-line-count');

/* ── state ──────────────────────────────────────────────── */
let lang = 'html';
let dirty = false;          // typed since the blocks last matched
let applying = false;       // the editor is rebuilding the blocks
let timer = 0;
let lastTyped = 0;
const fromBlocks = Annotation.define();
const language = new Compartment();
const LANGS = { html: () => html({ autoCloseTags: true }), css: () => css(), js: () => javascript() };

/* ── the page, for suggestions: its ids and classes ─────── */
function pageNames() {
  const code = typeof generateHTMLCode === 'function' ? generateHTMLCode() : '';
  const ids = new Set(), classes = new Set(), tags = new Set();
  code.replace(/\sid="([^"]+)"/g, (m, v) => ids.add(v));
  code.replace(/\sclass="([^"]+)"/g, (m, v) => v.split(/\s+/).filter(Boolean).forEach(c => classes.add(c)));
  code.replace(/<([a-z][\w-]*)/g, (m, v) => tags.add(v));
  return { ids: [...ids], classes: [...classes], tags: [...tags] };
}

/* JS: inside getElementById("…") / querySelector("…") offer the page's ids and classes */
function pageInJs(ctx) {
  const before = ctx.state.sliceDoc(Math.max(0, ctx.pos - 60), ctx.pos);
  const byId = /getElementById\(\s*["'`]([\w-]*)$/.exec(before);
  const byQuery = /querySelector(?:All)?\(\s*["'`]([^"'`]*)$/.exec(before);
  if (!byId && !byQuery) return null;
  const typed = (byId || byQuery)[1];
  const { ids, classes, tags } = pageNames();
  const options = byId
    ? ids.map(id => ({ label: id, type: 'constant', detail: 'id on the page' }))
    : [...ids.map(id => ({ label: '#' + id, type: 'constant', detail: 'id' })),
       ...classes.map(c => ({ label: '.' + c, type: 'class', detail: 'class' })),
       ...tags.map(tg => ({ label: tg, type: 'type', detail: 'tag' }))];
  return { from: ctx.pos - typed.length, options, validFor: /^[#.\w-]*$/ };
}

/* CSS: selectors that name the page's own ids and classes */
function pageInCss(ctx) {
  const word = ctx.matchBefore(/[#.][\w-]*/);
  if (!word) return null;
  const before = ctx.state.sliceDoc(0, word.from);
  if ((before.match(/{/g) || []).length > (before.match(/}/g) || []).length) return null;   // inside { }: a value, not a selector
  const { ids, classes } = pageNames();
  const options = word.text[0] === '#'
    ? ids.map(id => ({ label: '#' + id, type: 'constant', detail: 'id on the page' }))
    : classes.map(c => ({ label: '.' + c, type: 'class', detail: 'class on the page' }));
  return { from: word.from, options, validFor: /^[#.][\w-]*$/ };
}

/* HTML snippets: "!" for a whole page, and a few tags with what they need */
const HTML_SNIPPETS = [
  snippetCompletion('<!DOCTYPE html>\n<html lang="en">\n<head>\n\t<meta charset="UTF-8">\n\t<meta name="viewport" content="width=device-width, initial-scale=1">\n\t<title>${1:My page}</title>\n</head>\n<body>\n\t${2}\n</body>\n</html>', { label: '!', detail: 'a whole page', type: 'keyword' }),
  snippetCompletion('<a href="${1:#}">${2:words}</a>', { label: 'a href', detail: 'link', type: 'keyword' }),
  snippetCompletion('<img src="${1:picture.png}" alt="${2:what it shows}">', { label: 'img', detail: 'picture with alt', type: 'keyword' }),
  snippetCompletion('<label for="${1:name}">${2:Name}</label>\n<input id="${1:name}" name="${1:name}" type="${3:text}">', { label: 'label+input', detail: 'a labelled box', type: 'keyword' }),
  snippetCompletion('<ul>\n\t<li>${1}</li>\n\t<li>${2}</li>\n</ul>', { label: 'ul>li', detail: 'list', type: 'keyword' }),
  snippetCompletion('<table>\n\t<tr>\n\t\t<th>${1}</th>\n\t</tr>\n\t<tr>\n\t\t<td>${2}</td>\n\t</tr>\n</table>', { label: 'table', detail: 'table with a heading row', type: 'keyword' }),
  snippetCompletion('<link rel="stylesheet" href="${1:style.css}">', { label: 'link css', detail: 'stylesheet', type: 'keyword' }),
  snippetCompletion('<script src="${1:script.js}" defer></script>', { label: 'script src', detail: 'a JS file', type: 'keyword' })
];
function htmlSnippets(ctx) {
  const word = ctx.matchBefore(/[!\w>+ -]*$/);
  if (!word || (word.from === word.to && !ctx.explicit)) return null;
  const line = ctx.state.doc.lineAt(ctx.pos);
  if (/<[^>]*$/.test(line.text.slice(0, ctx.pos - line.from))) return null;   // inside a tag: attributes come from the language
  return { from: word.from, options: HTML_SNIPPETS };
}

/* JS snippets the language does not already give */
const JS_SNIPPETS = [
  snippetCompletion('document.getElementById("${1:id}")', { label: 'getElementById', detail: 'find by id', type: 'function' }),
  snippetCompletion('document.querySelector("${1:.class}")', { label: 'querySelector', detail: 'find by selector', type: 'function' }),
  snippetCompletion('${1:element}.addEventListener("${2:click}", (event) => {\n\t${3}\n});', { label: 'addEventListener', detail: 'when something happens', type: 'function' }),
  snippetCompletion('console.log(${1});', { label: 'log', detail: 'console.log', type: 'function' }),
  snippetCompletion('setTimeout(() => {\n\t${1}\n}, ${2:1000});', { label: 'setTimeout', detail: 'later', type: 'function' }),
  snippetCompletion('setInterval(() => {\n\t${1}\n}, ${2:1000});', { label: 'setInterval', detail: 'again and again', type: 'function' }),
  snippetCompletion('Math.floor(Math.random() * ${1:6}) + 1', { label: 'random whole number', detail: '1 to n', type: 'function' }),
  snippetCompletion('const ${1:name} = (${2}) => {\n\t${3}\n};', { label: 'arrow function', detail: 'const f = () => {}', type: 'keyword' }),
  snippetCompletion('for (const ${1:item} of ${2:list}) {\n\t${3}\n}', { label: 'for of', detail: 'each item', type: 'keyword' })
];
const jsSnippets = ctx => {
  const word = ctx.matchBefore(/\w+$/);
  if (!word && !ctx.explicit) return null;
  return { from: word ? word.from : ctx.pos, options: JS_SNIPPETS, validFor: /^\w*$/ };
};

/* ── linting ────────────────────────────────────────────── */
function problemsIn(text, which) {
  try {
    if (which === 'html') return window.HTMLLint ? HTMLLint.lint(text) : [];
    if (which === 'css') return window.CSSCode ? CSSCode.lint(text) : [];
    return window.JSCode ? JSCode.lint(text) : [];
  } catch (e) { return []; }
}
const lintSource = linter(view => {
  const text = view.state.doc.toString();
  const len = text.length;
  const list = problemsIn(text, lang).map(p => ({
    from: Math.min(p.from, len), to: Math.min(Math.max(p.to, p.from), len),
    severity: p.severity, message: p.message, source: lang.toUpperCase()
  }));
  showStatus(list);
  return list;
}, { delay: 300 });

/* ── the status line: problems, and whether the blocks are in step ─ */
let lastProblems = [];
function showStatus(list = lastProblems, note) {
  lastProblems = list;
  if (!status) return;
  const errors = list.filter(p => p.severity === 'error').length;
  const warnings = list.filter(p => p.severity === 'warning').length;
  let text, cls;
  if (errors) { text = `${errors} error${errors > 1 ? 's' : ''} · blocks wait`; cls = 'is-error'; }
  else if (warnings) { text = `${warnings} tip${warnings > 1 ? 's' : ''}${dirty ? ' · updating…' : ' · blocks in step'}`; cls = 'is-warning'; }
  else { text = dirty ? 'updating…' : 'blocks in step'; cls = 'is-ok'; }
  status.textContent = note || text;
  status.className = 'ide-status pp-plain ' + cls;
  status.setAttribute('data-tip', errors || warnings ? 'Show the problems (Ctrl+Shift+M)' : 'No problems');
}

/* ── code → blocks ──────────────────────────────────────── */
function wsFor(which) {
  return which === 'html' ? workspaceHtml : which === 'css' ? workspaceCss : workspaceJs;
}

/* ── keeping the layout when code rebuilds the blocks ─────
   The blocks are rebuilt from scratch, so before that we note every block
   of every stack (what it looks like, and which stack it was in) and where
   each stack sat. Afterwards the old and new blocks are lined up (longest
   common run): a block that did not change goes back to its stack; a
   changed block takes the stack of the one it replaced; a new block joins
   the stack of the block before it. The stacks are then rebuilt at their
   old spots. */
function fieldsOf(b) {
  const out = [];
  for (const input of b.inputList) for (const f of input.fieldRow) if (f.name) out.push(f.getValue());
  return out;
}
/* what a block looks like: its type and fields, and those of the blocks plugged straight into it */
function lookOf(b) {
  const parts = [b.type, ...fieldsOf(b)];
  for (const input of b.inputList) {
    const child = input.connection && input.connection.targetBlock();
    if (child) parts.push('[' + child.type + ':' + fieldsOf(child).join(',') + ']');
  }
  return parts.join('|');
}
const loose = ws => ws.getTopBlocks(true).filter(b => !BlockSync.isInternalContainer(b));
function chainOf(top) { const list = []; for (let c = top; c; c = c.getNextBlock()) list.push(c); return list; }

function layoutOf(ws) {
  const stacks = loose(ws);
  return {
    spots: stacks.map(top => top.getRelativeToSurfaceXY()),
    items: stacks.flatMap((top, k) => chainOf(top).map(b => ({ look: lookOf(b), stack: k })))
  };
}

/* which old stack each new block belongs to */
function stacksFor(oldItems, newLooks) {
  const n = oldItems.length, m = newLooks.length;
  /* longest common run, filled from the end */
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      L[i][j] = oldItems[i].look === newLooks[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = new Array(m).fill(-1);
  let i = 0, j = 0;
  const oldGap = [], newGap = [];
  const settleGap = () => {   // changed blocks: pair them with the old ones they replaced
    newGap.forEach((nj, t) => { if (t < oldGap.length) out[nj] = oldItems[oldGap[t]].stack; });
    oldGap.length = 0; newGap.length = 0;
  };
  while (i < n && j < m) {
    if (oldItems[i].look === newLooks[j]) { settleGap(); out[j] = oldItems[i].stack; i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) oldGap.push(i++);
    else newGap.push(j++);
  }
  while (i < n) oldGap.push(i++);
  while (j < m) newGap.push(j++);
  settleGap();
  /* new blocks join the stack before them; stacks stay in order */
  let last = 0;
  for (let k = 0; k < m; k++) { if (out[k] < last) out[k] = last; last = out[k]; }
  return out;
}

function restoreLayout(ws, old) {
  if (!old.spots.length) return;
  const items = loose(ws).flatMap(chainOf);
  if (!items.length) return;
  const which = stacksFor(old.items, items.map(lookOf));
  const stacks = old.spots.map(() => []);
  items.forEach((b, k) => stacks[which[k]].push(b));
  /* take every block off its chain (from the bottom, so nothing else moves with it) … */
  for (let i = items.length - 1; i >= 0; i--) {
    const prev = items[i].previousConnection;
    if (prev && prev.isConnected()) prev.disconnect();
  }
  /* … then stack them again where they were */
  stacks.forEach((stack, k) => {
    let { x, y } = old.spots[k], above = null;
    for (const b of stack) {
      if (above && above.nextConnection && b.previousConnection) {
        above.nextConnection.connect(b.previousConnection);
      } else {
        if (above) y = above.getRelativeToSurfaceXY().y + above.getHeightWidth().height + 24;
        b.moveTo(new Blockly.utils.Coordinate(x, y));
      }
      above = b;
    }
  });
}

/* the CSS / JS tab boxes for <style> and <script>: the nth <style>'s box goes back where the nth was */
function boxSpots() {
  const byHtml = new Map(BlockSync.containers().map(c => [c.htmlId, c.containerId]));
  const spots = {};
  for (const type of ['html_style', 'html_script']) {
    const ws = type === 'html_style' ? workspaceCss : workspaceJs;
    spots[type] = workspaceHtml.getAllBlocks(true).filter(b => b.type === type).map(b => {
      const box = ws.getBlockById(byHtml.get(b.id));
      return box ? box.getRelativeToSurfaceXY() : null;
    });
  }
  return spots;
}
function restoreBoxes(spots) {
  const byHtml = new Map(BlockSync.containers().map(c => [c.htmlId, c.containerId]));
  for (const type of ['html_style', 'html_script']) {
    const ws = type === 'html_style' ? workspaceCss : workspaceJs;
    workspaceHtml.getAllBlocks(true).filter(b => b.type === type).forEach((b, i) => {
      const box = ws.getBlockById(byHtml.get(b.id));
      const xy = spots[type][i];
      if (box && xy) box.moveTo(new Blockly.utils.Coordinate(xy.x, xy.y));
    });
  }
}

/* the blocks of one tab, rebuilt from text. false if the text has errors. */
function apply(force) {
  clearTimeout(timer);
  const text = view.state.doc.toString();
  const errors = problemsIn(text, lang).filter(p => p.severity === 'error');
  if (errors.length) { showStatus(); return false; }
  const ws = wsFor(lang);
  if (!ws) return false;
  applying = true;
  Blockly.Events.setGroup(true);
  try {
    const old = layoutOf(ws);
    if (lang === 'html') {
      const spots = boxSpots();
      HTMLImport.load(ws, text, true, true);
      restoreLayout(ws, old);
      /* the old boxes leave when Blockly sends the delete events, just after this */
      setTimeout(() => { Blockly.Events.disable(); try { restoreBoxes(spots); } finally { Blockly.Events.enable(); } }, 0);
    } else {
      /* the CSS / JS tabs: the loose blocks are the code; the <style> and
         <script> containers belong to their HTML blocks and stay */
      ws.getTopBlocks(false).filter(b => !BlockSync.isInternalContainer(b)).forEach(b => b.dispose(false));
      const first = lang === 'css' ? CSSCode.toBlocks(text) : JSCode.toBlocks(text);
      if (first) {
        const placed = ws.getTopBlocks(false).reduce((y, b) => Math.max(y, b.getBoundingRectangle().bottom + 40), 20);
        Blockly.serialization.blocks.append({ ...first, x: 90, y: placed }, ws);
        restoreLayout(ws, old);
      }
    }
    dirty = false;
  } catch (e) {
    console.warn('code → blocks', e);
    showStatus(undefined, 'could not rebuild the blocks');
    return false;
  } finally {
    Blockly.Events.setGroup(false);
    setTimeout(() => { applying = false; }, 0);
  }
  showStatus();
  if (force && window.BlockStudioUI) BlockStudioUI.refresh(true);
  return true;
}

/* ── blocks → code ──────────────────────────────────────── */
function show(code, which) {
  const switched = which !== lang;
  if (switched) {
    if (dirty) apply();                // leave nothing half-done in the old tab
    lang = which;
    dirty = false;
    view.dispatch({ effects: language.reconfigure(LANGS[lang]()) });
  }
  /* never pull the text out from under someone typing */
  if (!switched && (applying || (view.hasFocus && dirty))) return;
  if (!switched && view.hasFocus && Date.now() - lastTyped < 1500) return;
  const now = view.state.doc.toString();
  if (now !== code) {
    const head = Math.min(view.state.selection.main.head, code.length);
    view.dispatch({ changes: { from: 0, to: now.length, insert: code }, selection: { anchor: head }, annotations: fromBlocks.of(true) });
  }
  dirty = false;
  forceLinting(view);
  const n = code ? code.trimEnd().split('\n').length : 0;
  if (lineCount) lineCount.textContent = `${n} line${n !== 1 ? 's' : ''}`;
}

/* Type-over for closing tags. The editor puts </h1> in for you; if you
   type it anyway (habit), each key steps over the one already there instead
   of writing a second. Starting with "<" right before an existing closing
   tag begins it; the first key that does not match puts back what you typed
   and carries on normally (you meant a new tag, such as <b>). */
let over = null;   // { pos, text: '</h1>', typed }
const stepOverClose = Prec.highest(EditorView.inputHandler.of((v, from, to, text) => {
  if (lang !== 'html' || from !== to || text.length !== 1) { over = null; return false; }
  if (over && from === over.pos + over.typed) {
    if (over.text[over.typed] === text) {
      over.typed++;
      v.dispatch({ selection: { anchor: from + 1 }, userEvent: 'select' });
      if (over.typed === over.text.length) over = null;
      return true;
    }
    /* not the closing tag after all: write what was stepped over, then this key */
    const typed = over.text.slice(0, over.typed);
    const at = over.pos;
    over = null;
    v.dispatch({ changes: { from: at, insert: typed + text }, selection: { anchor: at + typed.length + text.length }, userEvent: 'input.type' });
    return true;
  }
  over = null;
  if (text === '<') {
    const m = /^<\/[\w-]+>/.exec(v.state.doc.sliceString(from, from + 40));
    if (m) {
      over = { pos: from, text: m[0], typed: 1 };
      v.dispatch({ selection: { anchor: from + 1 }, userEvent: 'select' });
      return true;
    }
  }
  return false;
}));

/* ── shortcuts ──────────────────────────────────────────── */
const SHORTCUTS = [
  ['Ctrl+Space', 'Suggestions'],
  ['Ctrl+S', 'Update the blocks now'],
  ['Ctrl+Enter', 'Run the page'],
  ['Shift+Alt+F', 'Tidy the code (as the blocks write it)'],
  ['Ctrl+/', 'Comment or uncomment the line'],
  ['Ctrl+F', 'Find and replace'],
  ['Ctrl+D', 'Select the next match too'],
  ['Ctrl+click', 'Another cursor'],
  ['Alt+↑ / Alt+↓', 'Move the line up / down'],
  ['Shift+Alt+↑ / ↓', 'Copy the line up / down'],
  ['Ctrl+Shift+K', 'Delete the line'],
  ['Ctrl+] · Ctrl+[', 'Indent · outdent'],
  ['Ctrl+Shift+[ · ]', 'Fold · unfold'],
  ['Ctrl+Shift+M', 'List the problems'],
  ['F8', 'Next problem'],
  ['Alt+1 · 2 · 3', 'HTML · CSS · JS'],
  ['Ctrl+Z · Ctrl+Y', 'Undo · redo'],
  ['Esc then Tab', 'Leave the editor (Tab indents inside it)'],
  ['F1', 'This list']
];

function showHelp() {
  let dlg = document.getElementById('ide-help');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'ide-help';
    dlg.className = 'studio-sheet pp-receipt';
    dlg.setAttribute('aria-labelledby', 'ide-help-title');
    dlg.innerHTML = `
      <form method="dialog" class="pp-receipt__paper studio-sheet__paper">
        <div class="html-import__bar">
          <h2 id="ide-help-title">Keyboard shortcuts</h2>
          <button type="submit" class="pp-dock-btn pp-plain" data-tip="Close" aria-label="Close">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5.6 3.5 12 9.9l6.4-6.4 2.1 2.1L14.1 12l6.4 6.4-2.1 2.1L12 14.1l-6.4 6.4-2.1-2.1L9.9 12 3.5 5.6z" fill="currentColor"/></svg>
          </button>
        </div>
        <p class="html-import__hint">In the code panel. On a Mac, Cmd for Ctrl and Option for Alt.</p>
        <dl class="ide-keys">${SHORTCUTS.map(([k, w]) => `<dt><kbd>${k}</kbd></dt><dd>${w}</dd>`).join('')}</dl>
      </form>`;
    document.body.appendChild(dlg);
  }
  dlg.showModal();
}

function tidy() {
  if (!apply()) return true;
  const code = lang === 'html' ? generateHTMLCode() : lang === 'css' ? generateCSSCode() : generateJSCode();
  view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code }, annotations: fromBlocks.of(true) });
  dirty = false;
  showStatus();
  return true;
}

const switchTo = which => () => { if (typeof setLangMode === 'function') setLangMode(which); return true; };

const studioKeys = Prec.highest(keymap.of([
  { key: 'Mod-s', run: () => { apply(true); return true; }, preventDefault: true },
  { key: 'Mod-Enter', run: () => { apply(true); if (typeof updatePreview === 'function') updatePreview(); return true; } },
  { key: 'Shift-Alt-f', run: tidy },
  { key: 'Mod-Shift-m', run: openLintPanel },
  { key: 'Alt-1', run: switchTo('html') },
  { key: 'Alt-2', run: switchTo('css') },
  { key: 'Alt-3', run: switchTo('js') },
  { key: 'F1', run: () => { showHelp(); return true; }, preventDefault: true },
  { key: 'Ctrl-Space', run: startCompletion },
  indentWithTab
]));

/* ── colours: tokens of the site's own palette, so dark mode flips them ─ */
const colours = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.operatorKeyword], color: 'var(--ide-keyword)', fontWeight: '600' },
  { tag: [t.string, t.special(t.string), t.attributeValue], color: 'var(--ide-string)' },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit], color: 'var(--ide-number)' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--ide-comment)', fontStyle: 'italic' },
  { tag: [t.tagName, t.angleBracket], color: 'var(--ide-tag)' },
  { tag: [t.attributeName, t.propertyName], color: 'var(--ide-attr)' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: 'var(--ide-fn)' },
  { tag: [t.definition(t.variableName), t.className, t.typeName], color: 'var(--ide-def)' },
  { tag: [t.labelName, t.constant(t.name), t.standard(t.name)], color: 'var(--ide-number)' },
  { tag: [t.operator, t.punctuation, t.bracket], color: 'var(--ide-punct)' },
  { tag: t.invalid, color: 'var(--ide-error)' }
]);

const look = EditorView.theme({
  '&': { height: '100%', fontSize: '0.78rem', backgroundColor: 'transparent', color: 'var(--ink)' },
  '.cm-scroller': { fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)', lineHeight: '1.65' },
  '.cm-content': { caretColor: 'var(--ink)', padding: '12px 0' },
  '.cm-gutters': { backgroundColor: 'var(--surface-secondary)', color: 'var(--text-tertiary)', border: 'none' },
  '.cm-activeLine': { backgroundColor: 'var(--ide-active-line)' },
  '.cm-activeLineGutter': { backgroundColor: 'var(--ide-active-line)', color: 'var(--ink)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-cursor': { borderLeftColor: 'var(--ink)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'var(--ide-selection) !important' },
  '.cm-matchingBracket': { backgroundColor: 'var(--ide-match)', outline: 'none' },
  '.cm-tooltip': { border: 'var(--border-subtle)', backgroundColor: 'var(--surface-primary)', color: 'var(--ink)', borderRadius: '0', boxShadow: '0 6px 18px rgba(42,39,35,.14)' },
  '.cm-tooltip-autocomplete > ul': { fontFamily: 'var(--font-mono, monospace)', fontSize: '0.74rem' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: 'var(--ide-selection)', color: 'var(--ink)' },
  '.cm-completionDetail': { color: 'var(--text-tertiary)', fontStyle: 'normal', marginLeft: '0.8em' },
  '.cm-diagnostic': { fontFamily: 'var(--font-mono, monospace)', fontSize: '0.74rem', padding: '4px 8px' },
  '.cm-panels': { backgroundColor: 'var(--surface-secondary)', color: 'var(--ink)', borderColor: 'transparent' },
  '.cm-panel.cm-search input, .cm-panel.cm-search button': { borderRadius: '0', fontFamily: 'var(--font-mono, monospace)' },
  '.cm-foldPlaceholder': { backgroundColor: 'var(--ide-selection)', border: 'none', borderRadius: '0' }
});

/* ── the editor ─────────────────────────────────────────── */

const view = new EditorView({
  parent: host,
  state: EditorState.create({
    doc: '',
    extensions: [
      studioKeys,
      stepOverClose,
      basicSetup,
      language.of(LANGS.html()),
      syntaxHighlighting(colours),
      look,
      lintGutter(),
      lintSource,
      htmlLanguage.data.of({ autocomplete: htmlSnippets }),
      cssLanguage.data.of({ autocomplete: pageInCss }),
      javascriptLanguage.data.of({ autocomplete: pageInJs }),
      javascriptLanguage.data.of({ autocomplete: jsSnippets }),
      javascriptLanguage.data.of({ autocomplete: scopeCompletionSource(globalThis) }),
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': 'Code: type here and the blocks follow', spellcheck: 'false' }),
      EditorView.updateListener.of(u => {
        if (!u.docChanged || u.transactions.some(tr => tr.annotation(fromBlocks))) return;
        dirty = true;
        lastTyped = Date.now();
        showStatus();
        const n = u.state.doc.toString().trimEnd().split('\n').length;
        if (lineCount) lineCount.textContent = `${n} line${n !== 1 ? 's' : ''}`;
        clearTimeout(timer);
        timer = setTimeout(() => apply(), 700);
      }),
      EditorView.domEventHandlers({ blur: () => { if (dirty) apply(); } })
    ]
  })
});

/* the status line and the help button */
status?.addEventListener('click', () => { openLintPanel(view); view.focus(); });
document.getElementById('btn-ide-help')?.addEventListener('click', showHelp);
/* Alt+1/2/3 and F1 work outside the editor too */
document.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('.cm-editor')) return;
  if (e.altKey && !e.ctrlKey && !e.metaKey && ['1', '2', '3'].includes(e.key)) {
    e.preventDefault();
    switchTo(['html', 'css', 'js'][+e.key - 1])();
  } else if (e.key === 'F1') { e.preventDefault(); showHelp(); }
});

window.StudioIDE = { ready: true, show, apply, view, get lang() { return lang; }, get dirty() { return dirty; } };
if (typeof updateCode === 'function') updateCode();
