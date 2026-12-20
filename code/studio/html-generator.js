// ══════════════════════════════════════════════
//  html-generator.js – HTML block → code
// ══════════════════════════════════════════════

/* one attribute block → [name, value] pairs; value null = a yes/no attribute */
function attributePairs(attrBlock, out = []) {
  if (!attrBlock) return out;
  const t = attrBlock.type || '';
  const v = n => { const x = attrBlock.getFieldValue(n); return x == null ? '' : String(x); };
  if (t === 'html_attrs') {
    let i = 0;
    while (attrBlock.getInput('ATTR' + i)) {
      attributePairs(attrBlock.getInputTargetBlock('ATTR' + i), out);
      i++;
    }
  } else if (t === 'attr_any') {
    out.push([v('NAME'), v('VALUE')]);
  } else if (t === 'attr_ref') {
    const name = v('NAME');
    out.push([name, (name === 'href' || name === 'usemap') ? '#' + v('VALUE') : v('VALUE')]);
  } else if (t === 'attr_flag') {
    out.push([v('NAME'), null]);
  } else if (t === 'attr_custom') {
    const name = v('NAME').trim().replace(/[\s"'<>\/=]+/g, '-');
    if (name) out.push([name, v('VALUE') === '' ? null : v('VALUE')]);
  } else if (t.startsWith('attr_')) {
    out.push([t.replace('attr_', ''), v('VALUE')]);
  }
  return out;
}

const escapeAttr = s => String(s).replace(/&(?![a-z]+;|#\d+;|#x[0-9a-f]+;)/gi, '&amp;').replace(/"/g, '&quot;');

/* fixed: attributes the block itself sets, written first. One the
   learner also plugged in wins, so no attribute is written twice. */
function processAttributes(attrBlock, fixed = []) {
  const own = attributePairs(attrBlock);
  const taken = new Set(own.map(([n]) => n.toLowerCase()));
  const all = fixed.filter(([n, val]) => val !== undefined && !taken.has(n.toLowerCase())).concat(own);
  const parts = all.map(([n, val]) => val === null ? n : `${n}="${escapeAttr(val)}"`);
  return parts.length ? ` ${parts.join(' ')}` : '';
}

/* text typed into a block is text: < and > are shown, not read as tags
   (an &entity; typed on purpose still works) */
const escapeText = s => String(s).replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ── inline text ──────────────────────────────────────────────
   Words, links, bold, code… sit inside a line. Written one per line
   they would gain a space ("here ." before a full stop), so a run of
   them is written on one line, a space between pieces except before
   punctuation, after an opening bracket, and around <br>. */
const INLINE_TAGS = new Set(['a', 'strong', 'em', 'b', 'i', 'u', 's', 'mark', 'small', 'sub', 'sup',
  'code', 'kbd', 'samp', 'var', 'abbr', 'q', 'cite', 'dfn', 'time', 'data', 'del', 'ins', 'bdi', 'bdo',
  'ruby', 'rt', 'rp', 'span', 'math']);
const INLINE_LEAVES = new Set(['html_text', 'html_entity', 'html_format', 'html_nav_a', 'html_br', 'math_token']);
const MATH_TYPES = new Set(['html_math', 'math_token', 'math_frac', 'math_power', 'math_root', 'math_row']);

function contentBlocks(block, name = 'CONTENT') {
  const out = [];
  let c = block && block.getInputTargetBlock(name);
  while (c) { out.push(c); c = c.getNextBlock(); }
  return out;
}

function isInlineBlock(b) {
  if (!b) return false;
  if (INLINE_LEAVES.has(b.type)) return true;
  if (MATH_TYPES.has(b.type)) return true;
  const tag = b.type === 'html_a' ? 'a' : (b.getField('TAG') ? b.getFieldValue('TAG') : '');
  const container = b.type === 'html_a' || ((window.HTML_FAMILY_TYPES || []).includes(b.type) && INLINE_TAGS.has(tag));
  return container && contentBlocks(b).every(isInlineBlock);
}

function joinInline(parts) {
  let out = '';
  parts.forEach(p => {
    if (!p) return;
    const glue = out && !/^[.,;:!?)\]}%…]/.test(p) && !/[(\[{]$/.test(out)
      && !/<br>$/.test(out) && !/^<br[ >]/.test(p) && p !== '&nbsp;' && !/&nbsp;$/.test(out);
    out += (glue ? ' ' : '') + p;
  });
  return out;
}

function blockToHTML(block, indent = 0) {
  if (!block) return '';
  const pad = '  '.repeat(indent);
  const f = n => { const x = block.getFieldValue(n); return x == null ? '' : String(x); };
  /* fixed pairs: [name, value]; value undefined = leave out, null = yes/no */
  const getAttrs = (...fixed) => processAttributes(block.getInput('ATTR') ? block.getInputTargetBlock('ATTR') : null, fixed);
  const stmt = (name, ind) => {
    let child = block.getInputTargetBlock(name);
    let out = '';
    while (child) {
      out += blockToHTML(child, ind);
      child = child.getNextBlock();
    }
    return out;
  };
  /* children: runs of inline blocks become one line each */
  const kids = (name, ind) => {
    const list = contentBlocks(block, name);
    let out = '', run = [];
    const flush = () => { if (run.length) out += '  '.repeat(ind) + joinInline(run) + '\n'; run = []; };
    list.forEach(c => {
      if (isInlineBlock(c)) run.push(blockToHTML(c, 0).trim());
      else { flush(); out += blockToHTML(c, ind); }
    });
    flush();
    return out;
  };
  const inlineKids = name => joinInline(contentBlocks(block, name).map(c => blockToHTML(c, 0).trim()));
  const wrap = (tag, attrs, name = 'CONTENT') => {
    const list = contentBlocks(block, name);
    const open = `${pad}<${tag}${attrs}>`;
    if (tag === 'pre') return `${open}${list.map(c => blockToHTML(c, 0).trim()).join('\n')}</${tag}>\n`;
    if (list.every(isInlineBlock)) {
      const line = `${open}${inlineKids(name)}</${tag}>`;
      if (INLINE_TAGS.has(tag) || line.length <= 100) return line + '\n';
    }
    return `${open}\n${kids(name, indent + 1)}${pad}</${tag}>\n`;
  };
  const mathPart = name => { const k = contentBlocks(block, name); return k.length === 1 ? blockToHTML(k[0], 0).trim() : `<mrow>${k.map(c => blockToHTML(c, 0).trim()).join('')}</mrow>`; };
  const opt = n => f(n) === '' ? undefined : f(n);

  /* the family blocks (modules/html/tags.js): the tag comes from the dropdown */
  if (block.type === 'html_av') {
    const controls = block.getField('CONTROLS') ? block.getFieldValue('CONTROLS') === 'TRUE' : true;
    return wrap(f('TAG'), getAttrs(['src', f('SRC')], ['controls', controls ? null : undefined]));
  }
  if ((window.HTML_FAMILY_TYPES || []).includes(block.type) && f('TAG'))
    return wrap(f('TAG'), getAttrs());

  switch (block.type) {
    case 'html_root':
      return `<!DOCTYPE html>\n<html${processAttributes(null, [['lang', opt('LANG')]])}>\n${kids('CONTENT', 1)}</html>\n`;
    case 'html_head':
      return wrap('head', getAttrs());
    case 'html_body':
      return wrap('body', getAttrs());
    case 'html_title':
      return `${pad}<title${getAttrs()}>${inlineKids('CONTENT')}</title>\n`;
    case 'html_meta': {
      const kind = f('KIND');
      if (!kind) return `${pad}<meta${getAttrs()}>\n`;
      if (kind === 'charset') return `${pad}<meta${getAttrs(['charset', f('CONTENT') || 'UTF-8'])}>\n`;
      if (kind === 'refresh') return `${pad}<meta${getAttrs(['http-equiv', 'refresh'], ['content', f('CONTENT')])}>\n`;
      return `${pad}<meta${getAttrs(['name', kind], ['content', f('CONTENT')])}>\n`;
    }
    case 'html_link':
      return `${pad}<link${getAttrs(['rel', opt('REL')], ['href', opt('HREF')])}>\n`;
    case 'html_base':
      return `${pad}<base${getAttrs(['href', f('HREF')])}>\n`;
    case 'html_comment':
      return `${pad}<!-- ${f('TEXT').replace(/--/g, '- -')} -->\n`;
    case 'html_entity':
      return `${pad}${f('CODE')}\n`;
    case 'html_raw':
      return `${pad}${f('CODE')}\n`;
    case 'html_rule':
      return `${pad}<${f('TAG') || 'hr'}${getAttrs()}>\n`;
    case 'html_track':
      return `${pad}<track${getAttrs(['kind', f('KIND')], ['src', f('SRC')], ['srclang', opt('SRCLANG')], ['label', opt('LABEL')])}>\n`;
    case 'html_embed':
      return `${pad}<embed${getAttrs(['src', f('SRC')], ['type', opt('TYPE')])}>\n`;
    case 'html_map':
      return wrap('map', getAttrs(['name', f('NAME')]));
    case 'html_area':
      return `${pad}<area${getAttrs(['shape', f('SHAPE')], ['coords', f('SHAPE') === 'default' ? undefined : f('COORDS')], ['href', opt('HREF')], ['alt', f('ALT')])}>\n`;
    case 'html_canvas':
      return wrap('canvas', getAttrs(['id', opt('ID')], ['width', f('W')], ['height', f('H')]));
    case 'html_svg':
      return wrap('svg', getAttrs(['xmlns', 'http://www.w3.org/2000/svg'], ['width', f('W')], ['height', f('H')], ['viewBox', opt('VIEWBOX')]));
    case 'svg_rect':
      return `${pad}<rect${getAttrs(['x', f('X')], ['y', f('Y')], ['width', f('W')], ['height', f('H')], ['fill', opt('FILL')])} />\n`;
    case 'svg_circle':
      return `${pad}<circle${getAttrs(['cx', f('CX')], ['cy', f('CY')], ['r', f('R')], ['fill', opt('FILL')])} />\n`;
    case 'svg_ellipse':
      return `${pad}<ellipse${getAttrs(['cx', f('CX')], ['cy', f('CY')], ['rx', f('RX')], ['ry', f('RY')], ['fill', opt('FILL')])} />\n`;
    case 'svg_line':
      return `${pad}<line${getAttrs(['x1', f('X1')], ['y1', f('Y1')], ['x2', f('X2')], ['y2', f('Y2')], ['stroke', opt('STROKE')])} />\n`;
    case 'svg_poly':
      return `${pad}<${f('TAG')}${getAttrs(['points', f('POINTS')], ['fill', opt('FILL')])} />\n`;
    case 'svg_path':
      return `${pad}<path${getAttrs(['d', f('D')], ['fill', opt('FILL')])} />\n`;
    case 'svg_text':
      return `${pad}<text${getAttrs(['x', f('X')], ['y', f('Y')], ['fill', opt('FILL')])}>${escapeText(f('TEXT'))}</text>\n`;
    case 'svg_group':
      return wrap('g', getAttrs());
    case 'html_object':
      return wrap('object', getAttrs(['data', f('DATA')], ['type', opt('TYPE')]));
    case 'html_param':
      return `${pad}<param${getAttrs(['name', f('NAME')], ['value', f('VALUE')])}>\n`;
    case 'html_math':
      return `${pad}<math${getAttrs(['display', f('DISPLAY') === 'block' ? 'block' : undefined])}>${contentBlocks(block).map(c => blockToHTML(c, 0).trim()).join('')}</math>\n`;
    case 'math_token':
      return `${pad}<${f('TAG')}>${escapeText(f('TEXT'))}</${f('TAG')}>\n`;
    case 'math_frac':
      return `${pad}<mfrac>${mathPart('TOP')}${mathPart('BOTTOM')}</mfrac>\n`;
    case 'math_power':
      return `${pad}<${f('TAG')}>${mathPart('BASE')}${mathPart('SCRIPT')}</${f('TAG')}>\n`;
    case 'math_root':
      return f('TAG') === 'mroot'
        ? `${pad}<mroot>${mathPart('BASE')}${mathPart('INDEX')}</mroot>\n`
        : `${pad}<msqrt>${contentBlocks(block, 'BASE').map(c => blockToHTML(c, 0).trim()).join('')}</msqrt>\n`;
    case 'math_row':
      return `${pad}<mrow>${contentBlocks(block).map(c => blockToHTML(c, 0).trim()).join('')}</mrow>\n`;
    case 'html_gauge':
      return wrap(f('TAG'), getAttrs(['value', f('VALUE')], ['max', f('MAX')]));
    case 'html_header':
      return wrap('header', getAttrs());
    case 'html_main':
      return wrap('main', getAttrs());
    case 'html_footer':
      return wrap('footer', getAttrs());
    case 'html_style': {
      let child = block.getInputTargetBlock('STYLE');
      let cssContent = '';
      while (child) {
        cssContent += blockToCSS(child, indent + 1);
        child = child.getNextBlock();
      }
      return `${pad}<style${getAttrs()}>\n${cssContent}${pad}</style>\n`;
    }
    case 'html_script': {
      let child = block.getInputTargetBlock('SCRIPT');
      let jsContent = '';
      while (child) {
        jsContent += blockToJS(child, indent + 1);
        child = child.getNextBlock();
      }
      return `${pad}<script${getAttrs()}>\n${jsContent}${pad}</script>\n`;
    }
    case 'html_element': {
      return wrap(f('TAG'), getAttrs());
    }
    case 'html_br':
      return `${pad}<br${getAttrs()}>\n`;
    case 'html_a':
      return wrap('a', getAttrs(['href', opt('HREF')], ['target', f('TARGET') && f('TARGET') !== 'same' ? f('TARGET') : undefined],
        ['rel', f('TARGET') === '_blank' ? 'noopener' : undefined]));
    case 'html_nav':
      return wrap('nav', getAttrs());
    case 'html_nav_a':
      /* a quick one-line link: goes inside a <nav> (Layout drawer) or anywhere */
      return `${pad}<a href="${escapeAttr(f('HREF'))}">${escapeText(f('TEXT'))}</a>\n`;
    case 'html_img':
      return `${pad}<img${getAttrs(['src', f('SRC')], ['alt', f('ALT')])}>\n`;
    case 'html_audio':
      return `${pad}<audio src="${f('SRC')}"${getAttrs()} controls>\n${stmt('CONTENT', indent + 1)}${pad}</audio>\n`;
    case 'html_video':
      return `${pad}<video src="${f('SRC')}"${getAttrs()} controls>\n${stmt('CONTENT', indent + 1)}${pad}</video>\n`;
    case 'html_source':
      return `${pad}<source${getAttrs(['src', f('SRC')], ['type', opt('TYPE')])}>\n`;
    case 'html_iframe':
      return wrap('iframe', getAttrs(['src', f('SRC')]));
    case 'html_figure':
      return wrap('figure', getAttrs());
    case 'html_figcaption':
      return wrap('figcaption', getAttrs());
    case 'html_ul':
      return wrap('ul', getAttrs());
    case 'html_ol':
      return wrap('ol', getAttrs());
    case 'html_li':
      return wrap('li', getAttrs());
    case 'html_table':
      return wrap('table', getAttrs());
    case 'html_caption':
      return wrap('caption', getAttrs());
    case 'html_colgroup':
      return wrap('colgroup', getAttrs());
    case 'html_col':
      return `${pad}<col${getAttrs()}>\n`;
    case 'html_thead':
      return wrap('thead', getAttrs());
    case 'html_tbody':
      return wrap('tbody', getAttrs());
    case 'html_tfoot':
      return wrap('tfoot', getAttrs());
    case 'html_tr':
      return wrap('tr', getAttrs());
    case 'html_td':
      return wrap('td', getAttrs());
    case 'html_th':
      return wrap('th', getAttrs());
    case 'html_form':
      return wrap('form', getAttrs());
    case 'html_label':
      return wrap('label', getAttrs());
    case 'html_input':
      return `${pad}<input${getAttrs(['type', opt('TYPE')], ['name', opt('NAME')])}>\n`;
    case 'html_textarea':
      /* textarea keeps every space and newline inside it, so no indenting */
      return `${pad}<textarea${getAttrs()}>${contentBlocks(block).map(c => blockToHTML(c, 0).trim()).join('\n')}</textarea>\n`;
    case 'html_btn':
      return wrap('button', getAttrs(['type', opt('TYPE')]));
    case 'html_select':
      return wrap('select', getAttrs());
    case 'html_optgroup':
      return wrap('optgroup', getAttrs());
    case 'html_option':
      return wrap('option', getAttrs());
    case 'html_fieldset':
      return wrap('fieldset', getAttrs());
    case 'html_legend':
      return wrap('legend', getAttrs());
    case 'html_datalist':
      return wrap('datalist', getAttrs());
    case 'html_output':
      return wrap('output', getAttrs());
    case 'html_div':
      return wrap('div', getAttrs());
    case 'html_span':
      return wrap('span', getAttrs());
    case 'html_text':
      return `${pad}${escapeText(f('TEXT'))}\n`;
    case 'html_format':
      return `${pad}<${f('TAG')}${getAttrs()}>${escapeText(f('TEXT'))}</${f('TAG')}>\n`;
    default:
      return '';
  }
}

function generateHTMLCode() {
  if (!workspaceHtml) return '';
  let out = '';
  workspaceHtml.getTopBlocks(true).forEach(b => {
    let curr = b;
    while (curr) {
      out += blockToHTML(curr, 0);
      curr = curr.getNextBlock();
    }
  });
  return out;
}

function highlightHTML(raw) {
  if (!raw || !raw.trim()) return '<span class="empty">&lt;!-- Place blocks to generate HTML --&gt;</span>';
  let s = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  s = s.replace(/(&lt;!DOCTYPE[^&]*&gt;)/gi, '<span class="cc">$1</span>');
  s = s.replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span class="cc">$1</span>');
  const VAL = '&quot;(?:(?!&quot;).)*?&quot;';
  const tagRe = new RegExp(`(&lt;\\/?[\\w-]+)((?:\\s+[\\w:-]+(?:=${VAL})?)*)\\s*(\\/?)(&gt;)`, 'g');
  s = s.replace(tagRe, (m, tag, attrs, sl, gt) => {
    const aHL = attrs.replace(new RegExp(`([\\w:-]+)=(${VAL})`, 'g'), '<span class="ca">$1</span>=<span class="cv">$2</span>');
    return `<span class="ct">${tag}${aHL}${sl}${gt}</span>`;
  });
  return s;
}

