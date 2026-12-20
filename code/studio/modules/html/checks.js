// modules/html/checks.js
// ─────────────────────────────────────────────────────────────
// Friendly warnings on the HTML blocks, shown as Blockly's warning
// icon on the block itself:
//
//  • PLACEMENT: a block in a place HTML does not allow, e.g. an li
//    outside a list, a td outside a row, a title outside head, a div
//    inside a p, a link inside a link.
//  • GOOD HTML: a picture with no alt, a box to type in with no
//    label, two things with one id, a for/list/#link that points at
//    no id, a link with no address or no words, a heading that skips
//    a level, a page with no title.
//
// It never stops anything: the code is still written and run. The
// warnings are there to teach.
// ─────────────────────────────────────────────────────────────
(function () {
  if (typeof Blockly === 'undefined') return;

  const FIXED = {
    html_root: 'html', html_title: 'title', html_meta: 'meta', html_link: 'link', html_base: 'base',
    html_style: 'style', html_script: 'script', html_a: 'a', html_nav_a: 'a', html_img: 'img',
    html_source: 'source', html_track: 'track', html_iframe: 'iframe', html_embed: 'embed',
    html_object: 'object', html_param: 'param', html_map: 'map', html_area: 'area', html_canvas: 'canvas',
    html_li: 'li', html_table: 'table', html_caption: 'caption', html_colgroup: 'colgroup', html_col: 'col',
    html_tr: 'tr', html_form: 'form', html_label: 'label', html_input: 'input', html_textarea: 'textarea',
    html_btn: 'button', html_select: 'select', html_fieldset: 'fieldset', html_legend: 'legend',
    html_datalist: 'datalist', html_output: 'output', html_svg: 'svg', svg_rect: 'rect', svg_circle: 'circle',
    svg_ellipse: 'ellipse', svg_line: 'line', svg_path: 'path', svg_text: 'text', svg_group: 'g',
    html_math: 'math', html_br: 'br', html_text: '#text', html_entity: '#text', html_comment: '#comment',
    html_raw: '#raw',
    /* the older one-tag blocks, still found in saved projects */
    html_head: 'head', html_body: 'body', html_header: 'header', html_main: 'main', html_footer: 'footer',
    html_nav: 'nav', html_div: 'div', html_span: 'span', html_ul: 'ul', html_ol: 'ol', html_thead: 'thead',
    html_tbody: 'tbody', html_tfoot: 'tfoot', html_td: 'td', html_th: 'th', html_figure: 'figure',
    html_figcaption: 'figcaption', html_audio: 'audio', html_video: 'video', html_option: 'option',
    html_optgroup: 'optgroup'
  };

  function tagOf(b) {
    if (!b) return '';
    if (b.type.startsWith('math_')) return '#math';
    if (FIXED[b.type]) return FIXED[b.type];
    return b.getField && b.getField('TAG') ? String(b.getFieldValue('TAG')) : '';
  }

  const parentOf = b => b.getSurroundParent();

  /* where a tag may go: the tags of the block it sits inside */
  const BELONGS = {
    li: ['ul', 'ol', 'menu'], dt: ['dl', 'div'], dd: ['dl', 'div'],
    tr: ['table', 'thead', 'tbody', 'tfoot'], td: ['tr'], th: ['tr'],
    thead: ['table'], tbody: ['table'], tfoot: ['table'], caption: ['table'], colgroup: ['table'], col: ['colgroup'],
    title: ['head'], meta: ['head'], link: ['head'], base: ['head'],
    head: ['html'], body: ['html'],
    option: ['select', 'datalist', 'optgroup'], optgroup: ['select'],
    figcaption: ['figure'], summary: ['details'], legend: ['fieldset'],
    source: ['video', 'audio', 'picture'], track: ['video', 'audio'],
    area: ['map'], param: ['object'],
    rect: ['svg', 'g'], circle: ['svg', 'g'], ellipse: ['svg', 'g'], line: ['svg', 'g'],
    polygon: ['svg', 'g'], polyline: ['svg', 'g'], path: ['svg', 'g'], text: ['svg', 'g'], g: ['svg', 'g'],
    '#math': ['math', '#math'], rt: ['ruby'], rp: ['ruby']
  };
  const HEAD_OK = new Set(['title', 'meta', 'link', 'base', 'style', 'script', 'noscript', 'template', '#comment', '#raw']);
  const BLOCK_LEVEL = new Set(['div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'menu', 'dl', 'table',
    'form', 'section', 'article', 'aside', 'header', 'footer', 'nav', 'main', 'figure', 'blockquote', 'pre',
    'hr', 'address', 'fieldset', 'details', 'hgroup', 'search']);
  const TEXT_ONLY = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
  const INTERACTIVE = new Set(['a', 'button', 'select', 'textarea', 'input', 'details', 'iframe', 'label']);
  const NEEDS_NO_LABEL = new Set(['hidden', 'submit', 'reset', 'button', 'image']);

  const pairsOf = b => {
    const input = b.getInput && b.getInput('ATTR');
    return input && typeof attributePairs === 'function' ? attributePairs(b.getInputTargetBlock('ATTR')) : [];
  };
  const attr = (b, name) => {
    const p = pairsOf(b).find(([n]) => n.toLowerCase() === name);
    return p ? (p[1] == null ? '' : p[1]) : undefined;
  };
  const idOf = b => {
    const own = attr(b, 'id');
    if (own !== undefined) return own;
    if (b.type === 'html_canvas') return b.getFieldValue('ID') || undefined;
    return undefined;
  };

  /* every id on the page (for the id picker, and the checks) */
  function idsIn(ws) {
    if (!ws) return [];
    const ids = [];
    ws.getAllBlocks(false).forEach(b => { const id = idOf(b); if (id) ids.push(id); });
    return [...new Set(ids)];
  }

  /* every attribute that points at an id: [block, name, id] */
  function pointersIn(ws) {
    const out = [];
    ws.getAllBlocks(false).forEach(b => {
      pairsOf(b).forEach(([n, v]) => {
        if (v == null) return;
        const name = n.toLowerCase();
        if (['for', 'list', 'form', 'aria-describedby', 'aria-labelledby', 'popovertarget'].includes(name))
          v.split(/\s+/).filter(Boolean).forEach(id => out.push([b, name, id]));
        else if ((name === 'href' || name === 'usemap') && /^#./.test(v)) out.push([b, name, v.slice(1)]);
      });
      if (b.type === 'html_nav_a' && /^#./.test(b.getFieldValue('HREF') || '')) out.push([b, 'href', b.getFieldValue('HREF').slice(1)]);
    });
    return out;
  }

  function check(ws) {
    const blocks = ws.getAllBlocks(true);
    const notes = new Map(blocks.map(b => [b, []]));
    const say = (b, text) => notes.get(b) && notes.get(b).push(text);

    const ids = new Map();
    blocks.forEach(b => { const id = idOf(b); if (id) ids.set(id, (ids.get(id) || []).concat(b)); });
    const labelled = new Set(pointersIn(ws).filter(([, n]) => n === 'for').map(([, , id]) => id));

    let lastHeading = 0;
    blocks.forEach(b => {
      const tag = tagOf(b);
      if (!tag) return;
      const parent = parentOf(b);
      const ptag = tagOf(parent);

      /* ── placement ── */
      const homes = BELONGS[tag];
      /* a page started from <body> alone is common and harmless */
      if (homes && !homes.includes(ptag) && !(!parent && (tag === 'head' || tag === 'body'))) {
        const where = homes.filter(h => !h.startsWith('#')).map(h => `<${h}>`).join(' or ');
        say(b, tag === '#math' ? 'This maths piece goes inside a <math> block.' : `<${tag}> goes inside ${where}.`);
      }
      if (tag === 'html' && parent) say(b, '<html> is the whole page: it goes at the very top, not inside anything.');
      if (ptag === 'head' && !HEAD_OK.has(tag) && tag !== '#text')
        say(b, `<${tag}> is something you see, so it goes in <body>, not <head>.`);
      if (ptag === 'head' && tag === '#text') say(b, 'Words in <head> are not shown. Put them in <title> or in <body>.');
      if (TEXT_ONLY.has(ptag) && BLOCK_LEVEL.has(tag))
        say(b, `A <${tag}> cannot go inside a <${ptag}>: the browser would break the <${ptag}> in two. Put it after the <${ptag}> instead.`);
      if ((tag === 'a' || tag === 'button') && hasAncestor(b, t => t === 'a' || t === 'button') && tag !== 'label')
        say(b, `A <${tag}> cannot go inside a link or a button: clicking would mean two things.`);
      if (tag === 'form' && hasAncestor(b, t => t === 'form')) say(b, 'A form cannot go inside another form.');
      if (ptag === 'ul' || ptag === 'ol' || ptag === 'menu') {
        if (tag !== 'li' && tag !== '#comment' && tag !== 'script' && tag !== 'template')
          say(b, `Only <li> goes straight inside a <${ptag}>. Put this inside an <li>.`);
      }
      if (ptag === 'tr' && tag !== 'td' && tag !== 'th' && tag !== '#comment')
        say(b, 'Only <td> and <th> cells go straight inside a <tr>.');
      if (ptag === 'table' && ['#text', 'p', 'div', 'td', 'th'].includes(tag))
        say(b, `<${tag === '#text' ? 'words' : tag}> cannot go straight inside a <table>: use a row (<tr>) and cells.`);

      /* ── good HTML ── */
      if (tag === 'img' && !(b.getFieldValue('ALT') || '').trim() && attr(b, 'role') !== 'presentation')
        say(b, 'Describe the picture in alt. Screen readers read it out, and it shows if the picture does not load.');
      if (tag === 'area' && !(b.getFieldValue('ALT') || '').trim()) say(b, 'Say what this area is in alt.');
      if (tag === 'iframe' && attr(b, 'title') === undefined) say(b, 'Give the iframe a title (Attributes), so screen readers can say what it is.');
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        const type = tag === 'input' ? (attr(b, 'type') || b.getFieldValue('TYPE') || 'text') : '';
        const id = idOf(b);
        const named = hasAncestor(b, t => t === 'label') || (id && labelled.has(id))
          || attr(b, 'aria-label') !== undefined || attr(b, 'aria-labelledby') !== undefined || attr(b, 'title') !== undefined;
        if (!NEEDS_NO_LABEL.has(type) && !named)
          say(b, `Give this a label: put a <label> with for = "${id || 'its id'}" next to it${id ? '' : ' (and give it an id)'}, or put it inside the label.`);
      }
      if (tag === 'a') {
        const href = b.type === 'html_nav_a' ? b.getFieldValue('HREF') : (attr(b, 'href') ?? b.getFieldValue('HREF'));
        if (!(href || '').trim()) say(b, 'This link goes nowhere: fill in href.');
        const empty = b.type === 'html_nav_a' ? !(b.getFieldValue('TEXT') || '').trim() : !b.getInputTargetBlock('CONTENT');
        if (empty) say(b, 'This link has no words to click. Put some text inside it.');
      }
      if (tag === 'button' && !b.getInputTargetBlock('CONTENT') && attr(b, 'aria-label') === undefined)
        say(b, 'This button has no words. Put some text inside it.');
      const h = /^h([1-6])$/.exec(tag);
      if (h) {
        const level = +h[1];
        if (lastHeading && level > lastHeading + 1) say(b, `This jumps from <h${lastHeading}> to <h${level}>. Headings go down one step at a time, like chapters and sections.`);
        lastHeading = level;
      }
      if (tag === 'head' && !b.getDescendants(false).some(d => tagOf(d) === 'title'))
        say(b, 'Every page needs a <title>: it is the name on the browser tab.');
    });

    ids.forEach((list, id) => {
      if (list.length > 1) list.forEach(b => say(b, `The id "${id}" is used ${list.length} times. An id must belong to one thing only.`));
    });
    pointersIn(ws).forEach(([b, name, id]) => {
      if (!ids.has(id)) say(b, `${name} points at "${id}", but nothing on the page has id = "${id}".`);
    });

    notes.forEach((list, b) => {
      if (b.isDisposed && b.isDisposed()) return;
      const text = list.length ? [...new Set(list)].join('\n') : null;
      if ((b.getWarningText ? b.getWarningText() : null) !== text) b.setWarningText(text);
    });
    return [...notes.values()].reduce((n, l) => n + (l.length ? 1 : 0), 0);
  }

  function hasAncestor(b, test) {
    let p = parentOf(b);
    while (p) { if (test(tagOf(p))) return true; p = parentOf(p); }
    return false;
  }

  let timer = 0;
  function attach(ws) {
    ws.addChangeListener(e => {
      if (e.isUiEvent) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        Blockly.Events.disable();
        try { check(ws); } finally { Blockly.Events.enable(); }
      }, 200);
    });
  }

  window.HTMLChecks = { attach, check, idsIn, tagOf };
})();
