// modules/html/lint.js
// ─────────────────────────────────────────────────────────────
// HTMLLint.lint(text) → problems in typed HTML, each with where it
// is: { from, to, severity: 'error' | 'warning' | 'info', message }.
//
// Errors are what changes the page behind your back (a tag never
// closed, a closing tag with nothing to close, a quote or comment left
// open). While there is one, the code panel does not rebuild the
// blocks. Warnings are good-HTML tips. CSS inside <style> and JS inside
// <script> are checked by CSSCode / JSCode, in place.
// ─────────────────────────────────────────────────────────────
(function () {
  const VOID = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
  /* tags whose end the browser works out for itself */
  const OPTIONAL_END = new Set('p li dt dd tr td th thead tbody tfoot option optgroup rt rp html head body colgroup caption'.split(' '));
  const RAW_TEXT = new Set(['script', 'style', 'textarea', 'title']);
  const KNOWN = new Set(('html head body title meta link base style script noscript template slot main header footer nav section ' +
    'article aside hgroup search address h1 h2 h3 h4 h5 h6 p hr pre blockquote ol ul menu li dl dt dd figure figcaption div ' +
    'a em strong small s cite q dfn abbr ruby rt rp data time code var samp kbd sub sup i b u mark bdi bdo span br wbr ' +
    'ins del picture source img iframe embed object param video audio track map area table caption colgroup col tbody ' +
    'thead tfoot tr td th form label input button select datalist optgroup option textarea output progress meter ' +
    'fieldset legend details summary dialog canvas svg math center font marquee ' +
    /* svg and MathML pieces */
    'g rect circle ellipse line polyline polygon path text tspan defs use symbol lineargradient radialgradient stop ' +
    'clippath mask pattern image filter foreignobject marker desc ' +
    'mi mn mo ms mtext mrow mfrac msqrt mroot msup msub msubsup munder mover munderover mtable mtr mtd mspace mstyle ' +
    'semantics annotation mpadded mphantom menclose').split(' '));
  const OLD = { center: 'Use CSS text-align: center instead.', font: 'Use CSS (color, font-family) instead.', marquee: 'It no longer belongs in HTML; use a CSS animation.' };

  function lint(text) {
    const out = [];
    const add = (from, to, severity, message) => out.push({ from, to: Math.max(to, from + 1), severity, message });
    const stack = [];
    const ids = new Map();
    const n = text.length;
    let i = 0;

    const closeTo = (k, at) => {
      /* everything opened after stack[k] was left open */
      for (let j = stack.length - 1; j > k; j--) {
        const t = stack[j];
        if (!OPTIONAL_END.has(t.name)) add(t.start, t.end, 'error', `<${t.name}> is never closed: add </${t.name}> before ${at}.`);
      }
      stack.length = Math.max(0, k);
    };

    while (i < n) {
      const lt = text.indexOf('<', i);
      if (lt < 0) break;
      i = lt;
      if (text.startsWith('<!--', i)) {
        const e = text.indexOf('-->', i + 4);
        if (e < 0) { add(i, i + 4, 'error', 'This comment is never closed: end it with -->'); break; }
        i = e + 3; continue;
      }
      if (text[i + 1] === '!' || text[i + 1] === '?') { const e = text.indexOf('>', i); i = e < 0 ? n : e + 1; continue; }

      const close = /^<\/([a-zA-Z][\w:-]*)\s*>/.exec(text.slice(i, i + 80));
      if (close) {
        const name = close[1].toLowerCase();
        const k = stack.map(t => t.name).lastIndexOf(name);
        if (k < 0) {
          if (!VOID.has(name)) add(i, i + close[0].length, 'error', `</${name}> has no <${name}> to close.`);
          else add(i, i + close[0].length, 'warning', `<${name}> never has a closing tag: delete </${name}>.`);
        } else closeTo(k, `</${name}>`);
        i += close[0].length; continue;
      }

      const open = /^<([a-zA-Z][\w:-]*)/.exec(text.slice(i, i + 80));
      if (!open) {
        if (/^<[\s\d=<]/.test(text.slice(i, i + 2)) || i + 1 >= n)
          add(i, i + 1, 'warning', 'A < in text: write &lt; so the browser does not take it for a tag.');
        i++; continue;
      }

      /* an opening tag: read its attributes one by one */
      const name = open[1].toLowerCase();
      const start = i;
      let j = i + open[0].length;
      const seen = new Set();
      const attrs = {};
      let ended = false, selfClose = false;
      while (j < n) {
        while (j < n && /\s/.test(text[j])) j++;
        if (text[j] === '>') { j++; ended = true; break; }
        if (text.startsWith('/>', j)) { j += 2; ended = true; selfClose = true; break; }
        if (text[j] === '<') break;   // a new tag started: this one lost its >
        const an = /^[^\s"'>\/=<]+/.exec(text.slice(j, j + 100));
        if (!an) { add(j, j + 1, 'error', `"${text[j]}" does not belong inside a tag.`); j++; continue; }
        const aname = an[0].toLowerCase(), astart = j;
        j += an[0].length;
        while (j < n && /\s/.test(text[j])) j++;
        let value = '';
        if (text[j] === '=') {
          j++;
          while (j < n && /\s/.test(text[j])) j++;
          const q = text[j];
          if (q === '"' || q === "'") {
            const e = text.indexOf(q, j + 1);
            const gt = text.indexOf('>', j + 1);
            if (e < 0) { add(astart, j + 1, 'error', `The ${q} after ${aname}= is never closed.`); j = n; break; }
            if (gt >= 0 && gt < e && /\n/.test(text.slice(j, e)))
              add(astart, j + 1, 'error', `The ${q} after ${aname}= is never closed on this line.`);
            value = text.slice(j + 1, e);
            j = e + 1;
          } else {
            const v = /^[^\s>]*/.exec(text.slice(j))[0];
            value = v;
            j += v.length;
          }
        }
        if (seen.has(aname)) add(astart, astart + aname.length, 'warning', `${aname} is written twice on this <${name}>: the browser keeps only the first.`);
        seen.add(aname);
        attrs[aname] = { value, start: astart, end: j };
      }
      const tagEnd = j;
      if (!ended) add(start, start + open[0].length, 'error', `<${name}> is missing its closing >.`);

      if (!KNOWN.has(name) && !name.includes('-')) add(start + 1, start + 1 + name.length, 'warning', `<${name}> is not an HTML tag. A typo?`);
      if (OLD[name]) add(start + 1, start + 1 + name.length, 'warning', `<${name}> is old HTML. ${OLD[name]}`);
      if (name === 'img' && !attrs.alt) add(start, tagEnd, 'warning', 'Add alt="…" describing the picture, for screen readers and broken links.');
      if (attrs.id) {
        const v = attrs.id.value;
        if (/\s/.test(v)) add(attrs.id.start, attrs.id.end, 'warning', 'An id cannot have spaces.');
        if (ids.has(v)) add(attrs.id.start, attrs.id.end, 'warning', `id="${v}" is already used. An id belongs to one element only.`);
        ids.set(v, true);
      }

      if (VOID.has(name) || selfClose) { i = tagEnd; continue; }

      if (RAW_TEXT.has(name)) {
        const endRe = new RegExp(`</${name}\\s*>`, 'i');
        const m = endRe.exec(text.slice(tagEnd));
        const contentEnd = m ? tagEnd + m.index : n;
        const content = text.slice(tagEnd, contentEnd);
        if (!m) add(start, tagEnd, 'error', `<${name}> is never closed: add </${name}>.`);
        if (name === 'style' && window.CSSCode) out.push(...CSSCode.lint(content, tagEnd));
        if (name === 'script' && !attrs.src && window.JSCode) {
          const type = (attrs.type ? attrs.type.value : '').toLowerCase();
          if (!type || /javascript|^module$/.test(type)) out.push(...JSCode.lint(content, tagEnd));
        }
        if (name === 'script' && attrs.src && content.trim()) add(tagEnd, contentEnd, 'warning', 'A script with src ignores the code inside it.');
        i = m ? contentEnd + m[0].length : n;
        continue;
      }
      stack.push({ name, start, end: tagEnd });
      i = tagEnd;
    }
    closeTo(-1, 'the end');
    return out;
  }

  window.HTMLLint = { lint };
})();
