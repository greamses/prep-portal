// modules/html/import.js
// ─────────────────────────────────────────────────────────────
// Typed (or pasted) HTML → blocks.
//
// The browser's own parser reads the HTML (DOMParser, or a
// <template> for a piece of a page), and each node becomes the block
// that would have written it:
//
//   element  → its block (family blocks for the tags that share one),
//              with the attributes the block has fields for put in
//              those fields, and every other attribute plugged in as
//              an attribute block (several → the attributes block)
//   text     → a text block (spaces squeezed the way the browser does)
//   comment  → a comment block
//   <style>/<script> with code inside, and any tag with no block
//            → a raw HTML block, so nothing is ever lost
//
// HTMLImport.toBlocks(html) gives Blockly JSON (no workspace needed),
// HTMLImport.open() shows the paste box.
// ─────────────────────────────────────────────────────────────
(function () {
  if (typeof Blockly === 'undefined') return;

  /* tags with a block of their own (not a family) */
  const SINGLE = {
    title: 'html_title', li: 'html_li', table: 'html_table', caption: 'html_caption', colgroup: 'html_colgroup',
    tr: 'html_tr', form: 'html_form', label: 'html_label', textarea: 'html_textarea', select: 'html_select',
    fieldset: 'html_fieldset', legend: 'html_legend', datalist: 'html_datalist', output: 'html_output'
  };
  const VOID_SINGLE = { col: 'html_col', br: 'html_br' };

  const META_KINDS = ['charset', 'viewport', 'description', 'author', 'keywords', 'theme-color', 'robots'];
  const LINK_RELS = ['stylesheet', 'icon', 'manifest', 'preconnect', 'preload', 'alternate', 'canonical'];
  const INPUT_TYPES = ['text', 'email', 'password', 'number', 'range', 'checkbox', 'radio', 'date', 'time',
    'datetime-local', 'month', 'week', 'color', 'file', 'search', 'tel', 'url', 'hidden', 'submit', 'reset', 'button', 'image'];
  const QUICK = ['id', 'class', 'style', 'src', 'href', 'value', 'width', 'height'];
  const FLAGS = new Set(['required', 'disabled', 'checked', 'selected', 'readonly', 'multiple', 'autofocus', 'hidden',
    'open', 'autoplay', 'loop', 'muted', 'controls', 'playsinline', 'reversed', 'novalidate', 'download', 'defer',
    'async', 'nomodule', 'inert', 'allowfullscreen']);
  const REF_NAMES = new Set(['for', 'list']);

  const fieldOptions = (type, field) => {
    try {
      const tmp = new Blockly.Workspace();
      const block = tmp.newBlock(type);
      const opts = block.getField(field).getOptions(false).map(o => o[1]);
      tmp.dispose();
      return opts;
    } catch (e) { return []; }
  };
  let ATTR_NAMES = null;
  const attrNames = () => ATTR_NAMES || (ATTR_NAMES = new Set(fieldOptions('attr_any', 'NAME')));

  /* ── attributes ─────────────────────────────────────────── */
  function attrBlock(name, value) {
    const n = name.toLowerCase();
    if (QUICK.includes(n)) return { type: 'attr_' + n, fields: { VALUE: value } };
    if (REF_NAMES.has(n) && value) return { type: 'attr_ref', fields: { NAME: n, VALUE: value } };
    if (FLAGS.has(n) && value === '') return { type: 'attr_flag', fields: { NAME: n } };
    if (attrNames().has(n)) return { type: 'attr_any', fields: { NAME: n, VALUE: value } };
    return { type: 'attr_custom', fields: { NAME: name, VALUE: value } };
  }

  /* the attributes the block's own fields did not take */
  function attrInput(el, used) {
    const rest = [...el.attributes].filter(a => !used.has(a.name.toLowerCase()));
    if (!rest.length) return null;
    if (rest.length === 1) return { block: attrBlock(rest[0].name, rest[0].value) };
    const inputs = {};
    rest.forEach((a, i) => { inputs['ATTR' + i] = { block: attrBlock(a.name, a.value) }; });
    return { block: { type: 'html_attrs', extraState: `<mutation items="${rest.length}"></mutation>`, inputs } };
  }

  /* ── nodes ──────────────────────────────────────────────── */
  const squeeze = s => s.replace(/\s+/g, ' ');
  const raw = el => ({ type: 'html_raw', fields: { CODE: el.outerHTML } });
  const num = (v, d) => { const n = parseFloat(v); return Number.isFinite(n) && String(n) === String(v).trim() ? n : d; };

  function chain(list) {
    const blocks = list.filter(Boolean);
    for (let i = blocks.length - 2; i >= 0; i--) blocks[i].next = { block: blocks[i + 1] };
    return blocks[0] || null;
  }

  function childrenOf(node, opts = {}) {
    const out = [];
    const kids = [...node.childNodes];
    kids.forEach((k, i) => {
      if (k.nodeType === 3) {
        let text = opts.keepSpaces ? k.textContent : squeeze(k.textContent);
        if (!opts.keepSpaces) text = text.trim();
        if (text) out.push({ type: 'html_text', fields: { TEXT: text } });
      } else if (k.nodeType === 8) {
        out.push({ type: 'html_comment', fields: { TEXT: k.textContent.trim() } });
      } else if (k.nodeType === 1) {
        out.push(elementToBlock(k));
      }
    });
    return out;
  }

  function withContent(json, el, name = 'CONTENT', opts) {
    const first = chain(childrenOf(el, opts));
    if (first) (json.inputs = json.inputs || {})[name] = { block: first };
    return json;
  }

  function finish(json, el, used) {
    const a = attrInput(el, new Set(used));
    if (a) (json.inputs = json.inputs || {}).ATTR = a;
    return json;
  }

  function elementToBlock(el) {
    const tag = el.localName;
    const get = n => el.getAttribute(n) || '';
    const has = n => el.hasAttribute(n);

    switch (tag) {
      case 'html':
        return finish(withContent({ type: 'html_root', fields: { LANG: get('lang') } }, el), el, ['lang']);
      case 'meta': {
        if (has('charset')) return finish({ type: 'html_meta', fields: { KIND: 'charset', CONTENT: get('charset') } }, el, ['charset']);
        const name = get('name').toLowerCase();
        if (META_KINDS.includes(name)) return finish({ type: 'html_meta', fields: { KIND: name, CONTENT: get('content') } }, el, ['name', 'content']);
        if (get('http-equiv').toLowerCase() === 'refresh') return finish({ type: 'html_meta', fields: { KIND: 'refresh', CONTENT: get('content') } }, el, ['http-equiv', 'content']);
        return raw(el);
      }
      case 'link': {
        const rel = get('rel').toLowerCase();
        if (!LINK_RELS.includes(rel)) return raw(el);
        return finish({ type: 'html_link', fields: { REL: rel, HREF: get('href') } }, el, ['rel', 'href']);
      }
      case 'base': return finish({ type: 'html_base', fields: { HREF: get('href') } }, el, ['href']);
      case 'style':
      case 'script': {
        /* the code inside becomes CSS / JS blocks (the CSS / JS tabs show them
           too, see BlockSync.adopt). Code the readers cannot take stays whole. */
        const json = { type: tag === 'style' ? 'html_style' : 'html_script' };
        const code = el.textContent;
        if (code.trim()) {
          const type = (el.getAttribute('type') || '').toLowerCase();
          if (tag === 'script' && type && !/javascript|^module$/.test(type)) return raw(el);
          let first = null;
          try {
            if (tag === 'style' && window.CSSCode) first = CSSCode.toBlocks(code);
            if (tag === 'script' && window.JSCode && JSCode.ready()) first = JSCode.toBlocks(code);
          } catch (e) { return raw(el); }
          if (!first) return raw(el);
          json.inputs = { [tag === 'style' ? 'STYLE' : 'SCRIPT']: { block: first } };
        }
        return finish(json, el, []);
      }
      case 'a': {
        const target = get('target');
        const known = ['_blank', '_self', '_parent', '_top'].includes(target);
        const used = ['href'].concat(known ? ['target'] : []);
        if (target === '_blank' && get('rel') === 'noopener') used.push('rel');
        return finish(withContent({ type: 'html_a', fields: { HREF: get('href'), TARGET: known ? target : 'same' } }, el), el, used);
      }
      case 'img': return finish({ type: 'html_img', fields: { SRC: get('src'), ALT: get('alt') } }, el, ['src', 'alt']);
      case 'video':
      case 'audio':
        return finish(withContent({ type: 'html_av', fields: { TAG: tag, SRC: get('src'), CLOSE: tag, CONTROLS: has('controls') ? 'TRUE' : 'FALSE' } }, el), el, ['src', 'controls']);
      case 'source': return finish({ type: 'html_source', fields: { SRC: get('src') || get('srcset'), TYPE: get('type') } }, el, [has('src') ? 'src' : 'srcset', 'type']);
      case 'track': {
        const kind = get('kind') || 'subtitles';
        return finish({ type: 'html_track', fields: { KIND: ['captions', 'subtitles', 'descriptions', 'chapters'].includes(kind) ? kind : 'captions', SRC: get('src'), SRCLANG: get('srclang'), LABEL: get('label') } }, el, ['kind', 'src', 'srclang', 'label']);
      }
      case 'iframe': return finish(withContent({ type: 'html_iframe', fields: { SRC: get('src') } }, el), el, ['src']);
      case 'embed': return finish({ type: 'html_embed', fields: { SRC: get('src'), TYPE: get('type') } }, el, ['src', 'type']);
      case 'object': return finish(withContent({ type: 'html_object', fields: { DATA: get('data'), TYPE: get('type') } }, el), el, ['data', 'type']);
      case 'param': return { type: 'html_param', fields: { NAME: get('name'), VALUE: get('value') } };
      case 'map': return finish(withContent({ type: 'html_map', fields: { NAME: get('name') } }, el), el, ['name']);
      case 'area': {
        const shape = ['rect', 'circle', 'poly', 'default'].includes(get('shape')) ? get('shape') : 'rect';
        return finish({ type: 'html_area', fields: { SHAPE: shape, COORDS: get('coords'), HREF: get('href'), ALT: get('alt') } }, el, ['shape', 'coords', 'href', 'alt']);
      }
      case 'canvas': {
        const used = ['id'];
        const f = { ID: get('id'), W: 300, H: 150 };
        if (num(get('width'), null) != null) { f.W = num(get('width')); used.push('width'); }
        if (num(get('height'), null) != null) { f.H = num(get('height')); used.push('height'); }
        return finish(withContent({ type: 'html_canvas', fields: f }, el), el, used);
      }
      case 'input': {
        const type = (get('type') || 'text').toLowerCase();
        const known = INPUT_TYPES.includes(type);
        return finish({ type: 'html_input', fields: { TYPE: known ? type : 'text', NAME: get('name') } }, el, (known ? ['type'] : []).concat('name'));
      }
      case 'button': {
        const type = (get('type') || 'submit').toLowerCase();
        return finish(withContent({ type: 'html_btn', fields: { TYPE: ['submit', 'button', 'reset'].includes(type) ? type : 'submit' } }, el), el, ['type']);
      }
      case 'progress':
      case 'meter': {
        const used = [];
        const f = { TAG: tag, CLOSE: tag, VALUE: 0, MAX: tag === 'meter' ? 1 : 1 };
        if (num(get('value'), null) != null) { f.VALUE = num(get('value')); used.push('value'); }
        if (num(get('max'), null) != null) { f.MAX = num(get('max')); used.push('max'); }
        return finish(withContent({ type: 'html_gauge', fields: f }, el), el, used);
      }
      case 'hr':
      case 'wbr':
        return finish({ type: 'html_rule', fields: { TAG: tag } }, el, []);
      case 'pre':
        return finish(withContent({ type: 'html_block_text', fields: { TAG: 'pre', CLOSE: 'pre' } }, el, 'CONTENT', { keepSpaces: true }), el, []);
      case 'svg': return svgBlock(el);
      case 'math': return finish(withMath({ type: 'html_math', fields: { DISPLAY: get('display') === 'block' ? 'block' : 'inline' } }, el, 'CONTENT', el), el, ['display', 'xmlns']);
    }

    if (VOID_SINGLE[tag]) return finish({ type: VOID_SINGLE[tag] }, el, []);
    if (SINGLE[tag]) return finish(withContent({ type: SINGLE[tag] }, el), el, []);
    const family = (window.HTML_FAMILY_OF_TAG || {})[tag];
    if (family) return finish(withContent({ type: family, fields: { TAG: tag, CLOSE: tag } }, el), el, []);
    return raw(el);
  }

  /* ── svg ────────────────────────────────────────────────── */
  const SVG_SHAPES = {
    rect: ['svg_rect', { X: 'x', Y: 'y', W: 'width', H: 'height' }, 'FILL', 'fill'],
    circle: ['svg_circle', { CX: 'cx', CY: 'cy', R: 'r' }, 'FILL', 'fill'],
    ellipse: ['svg_ellipse', { CX: 'cx', CY: 'cy', RX: 'rx', RY: 'ry' }, 'FILL', 'fill'],
    line: ['svg_line', { X1: 'x1', Y1: 'y1', X2: 'x2', Y2: 'y2' }, 'STROKE', 'stroke']
  };

  function numberFields(el, map) {
    const fields = {}, used = [];
    Object.entries(map).forEach(([field, name]) => {
      const n = num(el.getAttribute(name), null);
      fields[field] = n == null ? 0 : n;
      if (n != null) used.push(name);
    });
    return [fields, used];
  }

  function svgBlock(el) {
    const [fields, used] = numberFields(el, { W: 'width', H: 'height' });
    if (!used.includes('width')) fields.W = 300;
    if (!used.includes('height')) fields.H = 150;
    fields.VIEWBOX = el.getAttribute('viewBox') || '';
    return finish(svgContent({ type: 'html_svg', fields }, el), el, used.concat('viewbox', 'xmlns'));
  }

  function svgContent(json, el) {
    const first = chain([...el.children].map(svgChild));
    if (first) (json.inputs = json.inputs || {}).CONTENT = { block: first };
    return json;
  }

  function svgChild(el) {
    const tag = el.localName;
    const shape = SVG_SHAPES[tag];
    if (shape) {
      const [type, map, colourField, colourAttr] = shape;
      const [fields, used] = numberFields(el, map);
      fields[colourField] = el.getAttribute(colourAttr) || '';
      return finish({ type, fields }, el, used.concat(colourAttr));
    }
    if (tag === 'polygon' || tag === 'polyline')
      return finish({ type: 'svg_poly', fields: { TAG: tag, POINTS: el.getAttribute('points') || '', FILL: el.getAttribute('fill') || '' } }, el, ['points', 'fill']);
    if (tag === 'path') return finish({ type: 'svg_path', fields: { D: el.getAttribute('d') || '', FILL: el.getAttribute('fill') || '' } }, el, ['d', 'fill']);
    if (tag === 'g') return finish(svgContent({ type: 'svg_group' }, el), el, []);
    if (tag === 'text' && !el.children.length) {
      const [fields, used] = numberFields(el, { X: 'x', Y: 'y' });
      fields.FILL = el.getAttribute('fill') || '';
      fields.TEXT = squeeze(el.textContent).trim();
      return finish({ type: 'svg_text', fields }, el, used.concat('fill'));
    }
    return raw(el);
  }

  /* ── MathML ─────────────────────────────────────────────── */
  function withMath(json, el, name, from) {
    const first = chain([...from.children].map(mathChild));
    if (first) (json.inputs = json.inputs || {})[name] = { block: first };
    return json;
  }
  /* one child as the content of a slot (an mrow's children are spread) */
  function mathSlot(json, name, child) {
    if (!child) return json;
    if (child.localName === 'mrow') return withMath(json, null, name, child);
    (json.inputs = json.inputs || {})[name] = { block: mathChild(child) };
    return json;
  }
  function mathChild(el) {
    const tag = el.localName;
    const kids = [...el.children];
    if (['mi', 'mn', 'mo', 'mtext'].includes(tag)) return { type: 'math_token', fields: { TAG: tag, TEXT: el.textContent.trim() } };
    if (tag === 'mrow') return withMath({ type: 'math_row' }, el, 'CONTENT', el);
    if (tag === 'mfrac') return mathSlot(mathSlot({ type: 'math_frac' }, 'TOP', kids[0]), 'BOTTOM', kids[1]);
    if (tag === 'msup' || tag === 'msub') return mathSlot(mathSlot({ type: 'math_power', fields: { TAG: tag, WORD: tag === 'msup' ? 'raised' : 'below' } }, 'BASE', kids[0]), 'SCRIPT', kids[1]);
    if (tag === 'msqrt') return withMath({ type: 'math_root', fields: { TAG: 'msqrt' } }, el, 'BASE', el);
    if (tag === 'mroot') return mathSlot(mathSlot({ type: 'math_root', fields: { TAG: 'mroot' } }, 'BASE', kids[0]), 'INDEX', kids[1]);
    return raw(el);
  }

  /* ── HTML → a list of top-level block JSONs ─────────────── */
  function toBlocks(html) {
    const src = String(html || '');
    const whole = /<!doctype|<html[\s>]|<head[\s>]|<body[\s>]/i.test(src);
    if (whole) {
      const doc = new DOMParser().parseFromString(src, 'text/html');
      return [elementToBlock(doc.documentElement)];
    }
    const t = document.createElement('template');
    t.innerHTML = src;
    const first = chain(childrenOf(t.content));
    return first ? [first] : [];
  }

  /* put the blocks on the workspace, below what is there (or instead of it) */
  function load(ws, html, replace, quiet) {
    const tops = toBlocks(html);
    if (!tops.length) return 0;
    Blockly.Events.setGroup(true);
    try {
      if (replace) ws.clear();
      let y = 20;
      if (!replace) ws.getTopBlocks(false).forEach(b => { const r = b.getBoundingRectangle(); y = Math.max(y, r.bottom + 40); });
      let count = 0;
      tops.forEach(json => {
        const b = Blockly.serialization.blocks.append({ ...json, x: 90, y }, ws);   // clear of the drawer rail
        count += b.getDescendants(false).length;
        y = b.getBoundingRectangle().bottom + 40;
      });
      /* filled <style>/<script> blocks hand their blocks to the CSS / JS tabs */
      if (typeof BlockSync !== 'undefined' && BlockSync.adopt)
        ws.getAllBlocks(false).filter(b => b.type === 'html_style' || b.type === 'html_script').forEach(b => BlockSync.adopt(b));
      if (!quiet) ws.scrollCenter();
      return count;
    } finally {
      Blockly.Events.setGroup(false);
    }
  }

  /* ── the paste box ──────────────────────────────────────── */
  let toastTimer = 0;
  function say(text) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  let wsRef = null;
  function open() {
    let dlg = document.getElementById('html-import');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'html-import';
      dlg.className = 'html-import pp-receipt';
      dlg.setAttribute('aria-labelledby', 'html-import-title');
      dlg.innerHTML = `
        <form method="dialog" class="pp-receipt__paper html-import__paper">
          <div class="html-import__bar">
            <h2 id="html-import-title">HTML into blocks</h2>
            <button type="submit" value="cancel" class="pp-dock-btn pp-plain" data-tip="Close" aria-label="Close">
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5.6 3.5 12 9.9l6.4-6.4 2.1 2.1L14.1 12l6.4 6.4-2.1 2.1L12 14.1l-6.4 6.4-2.1-2.1L9.9 12 3.5 5.6z" fill="currentColor"/></svg>
            </button>
          </div>
          <p class="html-import__hint">Type or paste HTML: a whole page or just a piece. Every tag becomes its block.</p>
          <textarea id="html-import-text" spellcheck="false" aria-label="HTML to turn into blocks"
            placeholder="&lt;h1&gt;Hello&lt;/h1&gt;&#10;&lt;p&gt;Click &lt;a href=&quot;#more&quot;&gt;here&lt;/a&gt;.&lt;/p&gt;"></textarea>
          <div class="html-import__actions">
            <button type="submit" value="add">Add to my blocks</button>
            <button type="submit" value="replace">Replace my blocks</button>
          </div>
        </form>`;
      document.body.appendChild(dlg);
      dlg.addEventListener('close', () => {
        const how = dlg.returnValue;
        const text = dlg.querySelector('textarea').value;
        if ((how === 'add' || how === 'replace') && text.trim() && wsRef) {
          const n = load(wsRef, text, how === 'replace');
          say(n ? `${n} block${n === 1 ? '' : 's'} made` : 'No HTML found');
          if (n && typeof setLangMode === 'function' && typeof currentLangMode !== 'undefined' && currentLangMode !== 'html') setLangMode('html');
        }
      });
    }
    dlg.returnValue = '';
    dlg.showModal();
    dlg.querySelector('textarea').focus();
  }

  function attach(ws) {
    wsRef = ws;
    const btn = document.getElementById('btn-import-html');
    if (btn && !btn.dataset.wired) {
      btn.dataset.wired = '1';
      btn.addEventListener('click', open);
    }
  }

  window.HTMLImport = { toBlocks, load, open, attach };
})();
