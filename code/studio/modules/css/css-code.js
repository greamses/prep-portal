// modules/css/css-code.js
// ─────────────────────────────────────────────────────────────
// CSS as text, both ways:
//
//   CSSCode.parse(text)    → rules, at-rules and comments, with where
//                            each piece sits in the text
//   CSSCode.lint(text)     → problems: errors (the browser would throw
//                            the rule away) and warnings (it would
//                            ignore one line, or it is not quite right)
//   CSSCode.toBlocks(text) → Blockly JSON for the CSS blocks, each
//                            property on its own block where one exists
//                            and on the "property: value" block if not;
//                            @media, @keyframes … become raw CSS blocks
//
// The browser judges properties, values and selectors (CSS.supports),
// so the linter knows exactly what this browser knows.
// ─────────────────────────────────────────────────────────────
(function () {
  if (typeof Blockly === 'undefined') return;

  /* two blocks for what the other blocks cannot say */
  Blockly.defineBlocksWithJsonArray([
    {
      type: 'css_selector_raw',
      message0: 'selector %1',
      args0: [{ type: 'field_input', name: 'SEL', text: 'nav a:hover' }],
      output: 'CSS_SELECTOR',
      colour: '#E91E63',
      tooltip: 'Any selector, typed: nav a:hover, .card > p, h1, h2, input[type="text"] …'
    },
    {
      type: 'css_raw',
      message0: 'raw CSS %1',
      args0: [{ type: 'field_input', name: 'CSS', text: '@media (max-width: 600px) { body { font-size: 14px; } }' }],
      previousStatement: null,
      nextStatement: null,
      colour: '#607D8B',
      tooltip: 'CSS you type yourself, copied exactly: @media, @keyframes, @import, comments …'
    }
  ]);

  /* ── reading CSS ───────────────────────────────────────── */
  function parse(text) {
    const items = [], problems = [];
    const n = text.length;
    let i = 0;
    const err = (from, to, message) => problems.push({ from, to: Math.max(to, from + 1), severity: 'error', message });

    const skipString = (j) => { const q = text[j]; j++; while (j < n && text[j] !== q) { if (text[j] === '\\') j++; j++; } return j + 1; };
    /* from an opening brace, the index after its closing brace (or -1) */
    const matchBrace = (j) => {
      let depth = 0;
      for (; j < n; j++) {
        const c = text[j];
        if (c === '"' || c === "'") { j = skipString(j) - 1; continue; }
        if (c === '/' && text[j + 1] === '*') { const e = text.indexOf('*/', j + 2); if (e < 0) return -1; j = e + 1; continue; }
        if (c === '{') depth++;
        else if (c === '}') { depth--; if (depth === 0) return j + 1; }
      }
      return -1;
    };

    while (i < n) {
      const c = text[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && text[i + 1] === '*') {
        const e = text.indexOf('*/', i + 2);
        if (e < 0) { err(i, n, 'This comment is never closed: end it with */'); break; }
        items.push({ kind: 'comment', text: text.slice(i, e + 2), start: i, end: e + 2 });
        i = e + 2; continue;
      }
      if (c === '}') { err(i, i + 1, 'This } has no { to close.'); i++; continue; }
      if (c === '@') {
        let j = i;
        while (j < n && text[j] !== ';' && text[j] !== '{') { if (text[j] === '"' || text[j] === "'") j = skipString(j); else j++; }
        let end;
        if (text[j] === '{') {
          end = matchBrace(j);
          if (end < 0) { err(i, j + 1, 'This { is never closed: add a } at the end.'); end = n; }
        } else end = Math.min(n, j + 1);
        items.push({ kind: 'raw', text: text.slice(i, end).trim(), start: i, end });
        i = end; continue;
      }
      /* a rule: selector { declarations } */
      let j = i;
      while (j < n && text[j] !== '{' && text[j] !== '}') {
        if (text[j] === '"' || text[j] === "'") j = skipString(j);
        else if (text[j] === '/' && text[j + 1] === '*') { const e = text.indexOf('*/', j + 2); j = e < 0 ? n : e + 2; }
        else j++;
      }
      const selector = text.slice(i, j).replace(/\/\*[\s\S]*?\*\//g, '').trim();
      if (text[j] !== '{') {
        err(i, j, `"${selector.slice(0, 30)}" needs { … } after it, with properties inside.`);
        i = j; continue;
      }
      const close = matchBrace(j);
      const bodyEnd = close < 0 ? n : close - 1;
      if (close < 0) err(j, j + 1, 'This { is never closed: add a } after the last property.');
      const body = text.slice(j + 1, bodyEnd);
      if (/[{}]/.test(body.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(["'])(?:\\.|(?!\1).)*\1/g, ''))) {
        /* nested rules: keep the whole thing as it is */
        items.push({ kind: 'raw', text: text.slice(i, close < 0 ? n : close).trim(), start: i, end: close < 0 ? n : close, selector, selStart: i });
      } else {
        items.push({ kind: 'rule', selector, selStart: i, selEnd: i + text.slice(i, j).trimEnd().length, decls: declarations(body, j + 1), start: i, end: close < 0 ? n : close });
      }
      i = close < 0 ? n : close;
    }
    return { items, problems };
  }

  /* "a: b; c: d" → [{prop, value, start, end, ...}] (positions in the whole text) */
  function declarations(body, offset) {
    const out = [];
    let start = 0, depth = 0;
    const push = (end) => {
      const raw = body.slice(start, end);
      const clean = raw.replace(/\/\*[\s\S]*?\*\//g, '');
      if (clean.trim()) {
        const lead = raw.length - raw.trimStart().length;
        const colon = clean.indexOf(':');
        const s = offset + start + lead, e = offset + start + raw.trimEnd().length;
        if (colon < 0) out.push({ bad: true, text: clean.trim(), start: s, end: e });
        else out.push({ prop: clean.slice(0, colon).trim(), value: clean.slice(colon + 1).trim(), start: s, end: e });
      }
      start = end + 1;
    };
    for (let k = 0; k < body.length; k++) {
      const c = body[k];
      if (c === '"' || c === "'") { const q = c; k++; while (k < body.length && body[k] !== q) { if (body[k] === '\\') k++; k++; } continue; }
      if (c === '/' && body[k + 1] === '*') { const e = body.indexOf('*/', k + 2); k = e < 0 ? body.length : e + 1; continue; }
      if (c === '(') depth++;
      else if (c === ')') depth--;
      else if (c === ';' && depth <= 0) push(k);
    }
    push(body.length);
    return out;
  }

  /* ── checking CSS ──────────────────────────────────────── */
  const supports = (a, b) => { try { return b === undefined ? CSS.supports(a) : CSS.supports(a, b); } catch (e) { return true; } };
  const known = prop => prop.startsWith('--') || /^-(webkit|moz|ms|o)-/.test(prop) || supports(prop, 'inherit');

  function lint(text, offset = 0) {
    const { items, problems } = parse(text);
    items.forEach(it => {
      if (it.kind === 'rule' || (it.kind === 'raw' && it.selector)) {
        const sel = it.selector;
        if (!sel) problems.push({ from: it.start, to: it.start + 1, severity: 'error', message: 'This rule has no selector: say what it styles, e.g. p or .card' });
        else if (typeof CSS !== 'undefined' && CSS.supports && !supports(`selector(${sel})`))
          problems.push({ from: it.selStart, to: it.selStart + sel.length, severity: 'error', message: `The browser cannot read the selector "${sel}", so it will skip this whole rule.` });
      }
      if (it.kind !== 'rule') return;
      it.decls.forEach(d => {
        if (d.bad) { problems.push({ from: d.start, to: d.end, severity: 'error', message: `"${d.text}" needs a colon: property: value;` }); return; }
        if (!d.prop) { problems.push({ from: d.start, to: d.end, severity: 'error', message: 'A value with no property in front of it.' }); return; }
        const value = d.value.replace(/\s*!important\s*$/i, '');
        if (/\n\s*-?[a-z-]+\s*:/i.test(value)) {
          problems.push({ from: d.start, to: d.end, severity: 'error', message: `A ; is missing after "${d.prop}: ${value.split('\n')[0].trim()}". Every property ends with ;` });
          return;
        }
        if (!known(d.prop)) {
          problems.push({ from: d.start, to: d.start + d.prop.length, severity: 'warning', message: `"${d.prop}" is not a CSS property this browser knows. A typo?` });
          return;
        }
        if (!value) { problems.push({ from: d.start, to: d.end, severity: 'error', message: `"${d.prop}" has no value.` }); return; }
        if (!d.prop.startsWith('--') && !/var\(|env\(|attr\(/.test(value) && !supports(d.prop, value))
          problems.push({ from: d.start, to: d.end, severity: 'warning', message: `"${value}" is not a value ${d.prop} can take, so the browser will ignore this line.` });
      });
    });
    problems.forEach(p => { p.from += offset; p.to += offset; });
    return problems;
  }

  /* ── CSS → blocks ──────────────────────────────────────── */
  const optionsOf = (type, field) => {
    try {
      const ws = new Blockly.Workspace();
      const o = ws.newBlock(type).getField(field).getOptions(false).map(x => x[1]);
      ws.dispose();
      return o;
    } catch (e) { return []; }
  };
  let OPT = null;
  const opts = () => OPT || (OPT = {
    tag: optionsOf('css_selector_tag', 'TAG'), named: optionsOf('css_color_value_named', 'COLOR'),
    display: optionsOf('css_display', 'VAL'), border: optionsOf('css_border', 'STYLE')
  });

  function selectorBlock(sel) {
    const s = sel.trim();
    if (opts().tag.includes(s)) return { type: 'css_selector_tag', fields: { TAG: s } };
    if (/^\.[\w-]+$/.test(s)) return { type: 'css_selector_class', fields: { CLASS: s.slice(1) } };
    if (/^#[\w-]+$/.test(s)) return { type: 'css_selector_id', fields: { ID: s.slice(1) } };
    return { type: 'css_selector_raw', fields: { SEL: s.replace(/\s+/g, ' ') } };
  }

  function colourBlock(v) {
    const s = v.trim();
    if (opts().named.includes(s.toLowerCase())) return { type: 'css_color_value_named', fields: { COLOR: s.toLowerCase() } };
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return { type: 'css_color_value_hex', fields: { HEX: s.slice(1) } };
    const rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(s);
    if (rgb) return { type: 'css_color_value_rgb', fields: { R: +rgb[1], G: +rgb[2], B: +rgb[3] } };
    return { type: 'css_color_value_picker', fields: { COLOR: s } };
  }

  function declBlock(prop, value) {
    const p = prop.toLowerCase(), v = value.trim();
    if (/!important/i.test(v)) return { type: 'css_custom', fields: { PROP: prop, VAL: v } };
    if (p === 'display' && opts().display.includes(v)) return { type: 'css_display', fields: { VAL: v } };
    if (p === 'margin' || p === 'padding') return { type: 'css_box_model', fields: { PROP: p, VAL: v } };
    if (p === 'width' || p === 'height') return { type: 'css_size', fields: { PROP: p, VAL: v } };
    if (p === 'color') return { type: 'css_color', inputs: { VAL: { block: colourBlock(v) } } };
    if (p === 'background-color') return { type: 'css_bg_color', inputs: { VAL: { block: colourBlock(v) } } };
    if (p === 'transition') return { type: 'css_transition', fields: { VAL: v } };
    if (p === 'transform') return { type: 'css_transform', fields: { VAL: v } };
    if (p === 'border') {
      const parts = v.split(/\s+/);
      if (parts.length === 3 && /^\d/.test(parts[0]) && opts().border.includes(parts[1]))
        return { type: 'css_border', fields: { WIDTH: parts[0], STYLE: parts[1] }, inputs: { COLOR: { block: colourBlock(parts[2]) } } };
    }
    return { type: 'css_custom', fields: { PROP: prop, VAL: v } };
  }

  const chain = list => {
    const b = list.filter(Boolean);
    for (let k = b.length - 2; k >= 0; k--) b[k].next = { block: b[k + 1] };
    return b[0] || null;
  };

  /* → the first block of a chain of rules (or null) */
  function toBlocks(text) {
    const { items } = parse(String(text || ''));
    return chain(items.map(it => {
      if (it.kind === 'comment' || it.kind === 'raw') return { type: 'css_raw', fields: { CSS: it.text } };
      const props = chain(it.decls.filter(d => !d.bad && d.prop).map(d => declBlock(d.prop, d.value)));
      return { type: 'css_rule', inputs: { SELECTOR: { block: selectorBlock(it.selector) }, ...(props ? { PROPS: { block: props } } : {}) } };
    }));
  }

  window.CSSCode = { parse, lint, toBlocks };
})();
