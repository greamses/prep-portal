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
  const wrap = (tag, attrs) => `${pad}<${tag}${attrs}>\n${stmt('CONTENT', indent + 1)}${pad}</${tag}>\n`;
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
      return `<!DOCTYPE html>\n<html${processAttributes(null, [['lang', opt('LANG')]])}>\n${stmt('CONTENT', 1)}</html>\n`;
    case 'html_head':
      return `${pad}<head${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</head>\n`;
    case 'html_body':
      return `${pad}<body${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</body>\n`;
    case 'html_title':
      return `${pad}<title${getAttrs()}>${stmt('CONTENT', 0).trim()}</title>\n`;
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
    case 'html_gauge':
      return wrap(f('TAG'), getAttrs(['value', f('VALUE')], ['max', f('MAX')]));
    case 'html_header':
      return `${pad}<header${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</header>\n`;
    case 'html_main':
      return `${pad}<main${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</main>\n`;
    case 'html_footer':
      return `${pad}<footer${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</footer>\n`;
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
      const tag = f('TAG');
      const attrs = getAttrs();
      const content = stmt('CONTENT', indent + 1);
      return `${pad}<${tag}${attrs}>\n${content}${pad}</${tag}>\n`;
    }
    case 'html_br':
      return `${pad}<br${getAttrs()}>\n`;
    case 'html_a':
      return wrap('a', getAttrs(['href', opt('HREF')], ['target', f('TARGET') && f('TARGET') !== 'same' ? f('TARGET') : undefined],
        ['rel', f('TARGET') === '_blank' ? 'noopener' : undefined]));
    case 'html_nav':
      return `${pad}<nav${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</nav>\n`;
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
      return `${pad}<figure${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</figure>\n`;
    case 'html_figcaption':
      return `${pad}<figcaption${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</figcaption>\n`;
    case 'html_ul':
      return `${pad}<ul${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</ul>\n`;
    case 'html_ol':
      return `${pad}<ol${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</ol>\n`;
    case 'html_li':
      return `${pad}<li${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</li>\n`;
    case 'html_table':
      return `${pad}<table${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</table>\n`;
    case 'html_caption':
      return `${pad}<caption${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</caption>\n`;
    case 'html_colgroup':
      return `${pad}<colgroup${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</colgroup>\n`;
    case 'html_col':
      return `${pad}<col${getAttrs()}>\n`;
    case 'html_thead':
      return `${pad}<thead${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</thead>\n`;
    case 'html_tbody':
      return `${pad}<tbody${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</tbody>\n`;
    case 'html_tfoot':
      return `${pad}<tfoot${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</tfoot>\n`;
    case 'html_tr':
      return `${pad}<tr${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</tr>\n`;
    case 'html_td':
      return `${pad}<td${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</td>\n`;
    case 'html_th':
      return `${pad}<th${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</th>\n`;
    case 'html_form':
      return `${pad}<form${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</form>\n`;
    case 'html_label':
      return `${pad}<label${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</label>\n`;
    case 'html_input':
      return `${pad}<input${getAttrs(['type', opt('TYPE')], ['name', opt('NAME')])}>\n`;
    case 'html_textarea':
      /* textarea keeps every space and newline inside it, so no indenting */
      return `${pad}<textarea${getAttrs()}>${stmt('CONTENT', 0).trim()}</textarea>\n`;
    case 'html_btn':
      return wrap('button', getAttrs(['type', opt('TYPE')]));
    case 'html_select':
      return `${pad}<select${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</select>\n`;
    case 'html_optgroup':
      return `${pad}<optgroup${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</optgroup>\n`;
    case 'html_option':
      return `${pad}<option${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</option>\n`;
    case 'html_fieldset':
      return `${pad}<fieldset${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</fieldset>\n`;
    case 'html_legend':
      return `${pad}<legend${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</legend>\n`;
    case 'html_datalist':
      return `${pad}<datalist${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</datalist>\n`;
    case 'html_output':
      return `${pad}<output${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</output>\n`;
    case 'html_div':
      return `${pad}<div${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</div>\n`;
    case 'html_span':
      return `${pad}<span${getAttrs()}>\n${stmt('CONTENT', indent + 1)}${pad}</span>\n`;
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

