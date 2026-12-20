// modules/html/more.js
// ─────────────────────────────────────────────────────────────
// The rest of HTML. Loaded after tags.js.
//
//  • Attributes: any attribute by name (a dropdown of the common
//    ones), a yes/no attribute (required, checked, autoplay …) and a
//    free one for data-* / aria-* or anything else.
//  • Blocks that could not say what they needed get their fields:
//    <input type>, <button type>, <meta>, <link rel href>, <a href>,
//    <html lang>.
//  • Comments, special characters, raw HTML, <hr>/<wbr>.
//  • Media: <track>, <embed>, <map>/<area>, <canvas>.
//  • Drawing: <svg> and its shapes.
//  • Forms: <progress>/<meter>. Head: <base>.
//
// A block that already existed keeps its name and its inputs, so a
// saved project still opens; the new fields take their first option.
// ─────────────────────────────────────────────────────────────
(function () {
  if (typeof Blockly === 'undefined') return;

  const PAGE = '#FFB800', LAYOUT = '#AD1457', TEXT = '#FF6000', LINKS = '#00BFA5',
        MEDIA = '#7B1FA2', FORM = '#1565C0', ATTRS = '#00897B',
        INTERACT = '#455A64', DRAW = '#8E24AA';

  const opts = list => list.map(v => Array.isArray(v) ? v : [v, v]);
  const ATTR = { type: 'input_value', name: 'ATTR', check: 'HtmlAttribute' };
  const STMT = { previousStatement: null, nextStatement: null };

  /* ── attributes ─────────────────────────────────────────── */
  const ATTR_NAMES = [
    'alt', 'title', 'name', 'type', 'value', 'placeholder', 'for', 'id', 'class', 'style',
    'href', 'src', 'target', 'rel', 'download', 'width', 'height', 'lang', 'dir',
    'action', 'method', 'enctype', 'autocomplete', 'min', 'max', 'step', 'minlength', 'maxlength',
    'pattern', 'rows', 'cols', 'size', 'list', 'accept', 'form', 'label', 'inputmode',
    'colspan', 'rowspan', 'scope', 'headers', 'span', 'start',
    'datetime', 'cite', 'poster', 'preload', 'loading', 'srcset', 'sizes', 'media',
    'kind', 'srclang', 'usemap', 'shape', 'coords', 'sandbox', 'allow',
    'charset', 'content', 'http-equiv',
    'role', 'aria-label', 'aria-hidden', 'aria-describedby', 'tabindex', 'accesskey',
    'contenteditable', 'draggable', 'spellcheck', 'translate', 'popover', 'popovertarget',
    'onclick', 'oninput', 'onchange', 'onsubmit', 'onload', 'onmouseover', 'onmouseout', 'onkeydown'
  ];
  const FLAG_NAMES = [
    'required', 'disabled', 'checked', 'selected', 'readonly', 'multiple', 'autofocus',
    'hidden', 'open', 'autoplay', 'loop', 'muted', 'controls', 'playsinline',
    'reversed', 'novalidate', 'download', 'defer', 'async', 'inert', 'allowfullscreen'
  ];

  Blockly.defineBlocksWithJsonArray([
    {
      type: 'attr_any',
      colour: ATTRS,
      message0: '%1 = "%2"',
      args0: [
        { type: 'field_dropdown', name: 'NAME', options: opts(ATTR_NAMES) },
        { type: 'field_input', name: 'VALUE', text: '' }
      ],
      output: 'HtmlAttribute',
      tooltip: 'Any attribute: pick its name, type its value. Plug it into a tag, or into the attributes block to add several'
    },
    {
      type: 'attr_flag',
      colour: ATTRS,
      message0: '%1',
      args0: [{ type: 'field_dropdown', name: 'NAME', options: opts(FLAG_NAMES) }],
      output: 'HtmlAttribute',
      tooltip: 'A yes/no attribute: just being there switches it on (required, checked, autoplay, open …)'
    },
    {
      type: 'attr_custom',
      colour: ATTRS,
      message0: '%1 = "%2"',
      args0: [
        { type: 'field_input', name: 'NAME', text: 'data-colour' },
        { type: 'field_input', name: 'VALUE', text: 'blue' }
      ],
      output: 'HtmlAttribute',
      tooltip: 'Type any attribute name yourself: data-anything, aria-anything, or one not in the list. Leave the value empty for a yes/no one'
    }
  ]);

  /* ── page ───────────────────────────────────────────────── */
  const META_DEFAULTS = {
    charset: 'UTF-8',
    viewport: 'width=device-width, initial-scale=1',
    description: 'What this page is about',
    author: 'Your name',
    keywords: 'html, my page',
    'theme-color': '#ffb800',
    robots: 'index, follow',
    refresh: '30'
  };

  Blockly.Blocks['html_meta'] = {
    init() {
      this.jsonInit({
        colour: PAGE,
        message0: '<meta %1 %2 %3 >',
        args0: [
          { type: 'field_dropdown', name: 'KIND', options: opts(Object.keys(META_DEFAULTS)) },
          { type: 'field_input', name: 'CONTENT', text: 'UTF-8' },
          ATTR
        ],
        ...STMT,
        tooltip: 'Page settings for the browser: charset (letters), viewport (phones), description (search engines) …'
      });
      this.getField('KIND').setValidator(v => {
        if (META_DEFAULTS[v] != null) this.setFieldValue(META_DEFAULTS[v], 'CONTENT');
        return v;
      });
    }
  };

  Blockly.Blocks['html_link'] = {
    init() {
      this.jsonInit({
        colour: PAGE,
        message0: '<link rel= %1 href= %2 %3 >',
        args0: [
          { type: 'field_dropdown', name: 'REL', options: opts(['stylesheet', 'icon', 'manifest', 'preconnect', 'preload', 'alternate', 'canonical']) },
          { type: 'field_input', name: 'HREF', text: 'style.css' },
          ATTR
        ],
        ...STMT,
        tooltip: 'Links the page to another file: a stylesheet, the tab icon, a web-app manifest …'
      });
    }
  };

  Blockly.Blocks['html_root'] = {
    init() {
      this.jsonInit({
        colour: PAGE,
        message0: '<html lang= %1 > %2 %3 </html>',
        args0: [
          { type: 'field_input', name: 'LANG', text: 'en' },
          { type: 'input_dummy' },
          { type: 'input_statement', name: 'CONTENT' }
        ],
        tooltip: 'The whole page. lang says what language it is written in (en = English)'
      });
    }
  };

  Blockly.defineBlocksWithJsonArray([
    {
      type: 'html_base',
      colour: PAGE,
      message0: '<base href= %1 %2 >',
      args0: [{ type: 'field_input', name: 'HREF', text: '/' }, ATTR],
      ...STMT,
      tooltip: 'Inside head: the address every short link on the page starts from'
    },
    {
      type: 'html_comment',
      colour: '#607D8B',
      message0: '<!-- %1 -->',
      args0: [{ type: 'field_input', name: 'TEXT', text: 'a note to myself' }],
      ...STMT,
      tooltip: 'A note in the code. The browser never shows it'
    }
  ]);

  /* ── text ───────────────────────────────────────────────── */
  const ENTITIES = [
    ['non-breaking space', '&nbsp;'], ['© copyright', '&copy;'], ['® registered', '&reg;'],
    ['™ trade mark', '&trade;'], ['< less than', '&lt;'], ['> greater than', '&gt;'],
    ['& ampersand', '&amp;'], ['" quote', '&quot;'], ['\' apostrophe', '&apos;'],
    ['… ellipsis', '&hellip;'], ['— long dash', '&mdash;'], ['– short dash', '&ndash;'],
    ['× times', '&times;'], ['÷ divide', '&divide;'], ['± plus-minus', '&plusmn;'],
    ['≠ not equal', '&ne;'], ['≤ at most', '&le;'], ['≥ at least', '&ge;'],
    ['° degree', '&deg;'], ['½ half', '&frac12;'], ['¼ quarter', '&frac14;'], ['¾ three quarters', '&frac34;'],
    ['π pi', '&pi;'], ['√ square root', '&radic;'], ['∞ infinity', '&infin;'],
    ['₦ naira', '&#8358;'], ['£ pound', '&pound;'], ['€ euro', '&euro;'], ['$ dollar', '&#36;'], ['¢ cent', '&cent;'],
    ['← left arrow', '&larr;'], ['→ right arrow', '&rarr;'], ['↑ up arrow', '&uarr;'], ['↓ down arrow', '&darr;'],
    ['♥ heart', '&hearts;'], ['★ star', '&#9733;'], ['✓ tick', '&#10003;'], ['• bullet', '&bull;'],
    ['§ section', '&sect;'], ['¶ paragraph', '&para;']
  ];

  Blockly.defineBlocksWithJsonArray([
    {
      type: 'html_entity',
      colour: TEXT,
      message0: 'symbol %1',
      args0: [{ type: 'field_dropdown', name: 'CODE', options: ENTITIES }],
      ...STMT,
      tooltip: 'A special character written the HTML way, e.g. &copy; for ©. Use it for signs a keyboard does not have, or for < and > in text'
    },
    {
      type: 'html_rule',
      colour: TEXT,
      message0: '<%1 %2 >',
      args0: [
        { type: 'field_dropdown', name: 'TAG', options: [['hr', 'hr'], ['wbr', 'wbr']] },
        ATTR
      ],
      ...STMT,
      tooltip: 'hr draws a line between parts; wbr marks where a very long word may break'
    },
    {
      type: 'html_raw',
      colour: '#607D8B',
      message0: 'raw HTML %1',
      args0: [{ type: 'field_input', name: 'CODE', text: '<em>typed</em> as it is' }],
      ...STMT,
      tooltip: 'HTML you type yourself, copied into the page exactly as written'
    }
  ]);

  /* ── links ──────────────────────────────────────────────── */
  Blockly.Blocks['html_a'] = {
    init() {
      this.jsonInit({
        colour: LINKS,
        message0: '<a href= %1 target= %2 %3 > %4 </a>',
        args0: [
          { type: 'field_input', name: 'HREF', text: 'page.html' },
          { type: 'field_dropdown', name: 'TARGET', options: [['same tab', 'same'], ['_blank (new tab)', '_blank'], ['_self', '_self'], ['_parent', '_parent'], ['_top', '_top']] },
          ATTR,
          { type: 'input_statement', name: 'CONTENT' }
        ],
        ...STMT,
        tooltip: 'A link. href is where it goes: a page, #an-id on this page, mailto:someone@mail.com or tel:+234…'
      });
    }
  };

  /* ── media ──────────────────────────────────────────────── */
  Blockly.defineBlocksWithJsonArray([
    {
      type: 'html_track',
      colour: MEDIA,
      message0: '<track kind= %1 src= %2 srclang= %3 label= %4 %5 >',
      args0: [
        { type: 'field_dropdown', name: 'KIND', options: opts(['captions', 'subtitles', 'descriptions', 'chapters']) },
        { type: 'field_input', name: 'SRC', text: 'captions.vtt' },
        { type: 'field_input', name: 'SRCLANG', text: 'en' },
        { type: 'field_input', name: 'LABEL', text: 'English' },
        ATTR
      ],
      ...STMT,
      tooltip: 'Inside a video: words shown on screen, from a .vtt file'
    },
    {
      type: 'html_embed',
      colour: MEDIA,
      message0: '<embed src= %1 type= %2 %3 >',
      args0: [
        { type: 'field_input', name: 'SRC', text: 'file.pdf' },
        { type: 'field_input', name: 'TYPE', text: 'application/pdf' },
        ATTR
      ],
      ...STMT,
      tooltip: 'Puts another file (a PDF, say) inside the page'
    },
    {
      type: 'html_map',
      colour: MEDIA,
      message0: '<map name= %1 %2 > %3 </map>',
      args0: [
        { type: 'field_input', name: 'NAME', text: 'shapes' },
        ATTR,
        { type: 'input_statement', name: 'CONTENT' }
      ],
      ...STMT,
      tooltip: 'Clickable areas on a picture. Give the img usemap="#shapes", then put area blocks here'
    },
    {
      type: 'html_area',
      colour: MEDIA,
      message0: '<area shape= %1 coords= %2 href= %3 alt= %4 %5 >',
      args0: [
        { type: 'field_dropdown', name: 'SHAPE', options: opts(['rect', 'circle', 'poly', 'default']) },
        { type: 'field_input', name: 'COORDS', text: '0,0,100,100' },
        { type: 'field_input', name: 'HREF', text: 'page.html' },
        { type: 'field_input', name: 'ALT', text: 'a square' },
        ATTR
      ],
      ...STMT,
      tooltip: 'One clickable area of a picture map. rect: left,top,right,bottom · circle: x,y,radius'
    },
    {
      type: 'html_canvas',
      colour: DRAW,
      message0: '<canvas id= %1 width= %2 height= %3 %4 > %5 </canvas>',
      args0: [
        { type: 'field_input', name: 'ID', text: 'board' },
        { type: 'field_number', name: 'W', value: 300, min: 0 },
        { type: 'field_number', name: 'H', value: 150, min: 0 },
        ATTR,
        { type: 'input_statement', name: 'CONTENT' }
      ],
      ...STMT,
      tooltip: 'A blank board a script draws on. Anything inside shows only if the browser cannot draw'
    }
  ]);

  /* ── drawing (svg) ──────────────────────────────────────── */
  const COLOUR = (name, text) => ({ type: 'field_input', name, text });
  const NUM = (name, value) => ({ type: 'field_number', name, value });

  Blockly.defineBlocksWithJsonArray([
    {
      type: 'html_svg',
      colour: DRAW,
      message0: '<svg width= %1 height= %2 viewBox= %3 %4 > %5 </svg>',
      args0: [
        NUM('W', 200), NUM('H', 200),
        { type: 'field_input', name: 'VIEWBOX', text: '0 0 200 200' },
        ATTR,
        { type: 'input_statement', name: 'CONTENT' }
      ],
      ...STMT,
      tooltip: 'A drawing made of shapes. x goes right, y goes DOWN from the top-left corner'
    },
    {
      type: 'svg_rect',
      colour: DRAW,
      message0: '<rect x= %1 y= %2 width= %3 height= %4 fill= %5 %6 >',
      args0: [NUM('X', 10), NUM('Y', 10), NUM('W', 80), NUM('H', 50), COLOUR('FILL', 'tomato'), ATTR],
      ...STMT,
      tooltip: 'A rectangle. x and y are its top-left corner. Add rx for round corners'
    },
    {
      type: 'svg_circle',
      colour: DRAW,
      message0: '<circle cx= %1 cy= %2 r= %3 fill= %4 %5 >',
      args0: [NUM('CX', 100), NUM('CY', 100), NUM('R', 40), COLOUR('FILL', 'gold'), ATTR],
      ...STMT,
      tooltip: 'A circle: its centre (cx, cy) and its radius r'
    },
    {
      type: 'svg_ellipse',
      colour: DRAW,
      message0: '<ellipse cx= %1 cy= %2 rx= %3 ry= %4 fill= %5 %6 >',
      args0: [NUM('CX', 100), NUM('CY', 100), NUM('RX', 60), NUM('RY', 30), COLOUR('FILL', 'skyblue'), ATTR],
      ...STMT,
      tooltip: 'An oval: its centre, how wide (rx) and how tall (ry)'
    },
    {
      type: 'svg_line',
      colour: DRAW,
      message0: '<line x1= %1 y1= %2 x2= %3 y2= %4 stroke= %5 %6 >',
      args0: [NUM('X1', 10), NUM('Y1', 10), NUM('X2', 190), NUM('Y2', 190), COLOUR('STROKE', 'black'), ATTR],
      ...STMT,
      tooltip: 'A straight line from (x1, y1) to (x2, y2). Add stroke-width to make it thicker'
    },
    {
      type: 'svg_poly',
      colour: DRAW,
      message0: '<%1 points= %2 fill= %3 %4 >',
      args0: [
        { type: 'field_dropdown', name: 'TAG', options: opts(['polygon', 'polyline']) },
        { type: 'field_input', name: 'POINTS', text: '100,20 180,180 20,180' },
        COLOUR('FILL', 'seagreen'),
        ATTR
      ],
      ...STMT,
      tooltip: 'Dots joined by straight lines: polygon closes the shape, polyline leaves it open'
    },
    {
      type: 'svg_path',
      colour: DRAW,
      message0: '<path d= %1 fill= %2 %3 >',
      args0: [
        { type: 'field_input', name: 'D', text: 'M 20 100 Q 100 0 180 100' },
        COLOUR('FILL', 'none'),
        ATTR
      ],
      ...STMT,
      tooltip: 'Any shape, written as pen moves: M move, L line, Q curve, Z close'
    },
    {
      type: 'svg_text',
      colour: DRAW,
      message0: '<text x= %1 y= %2 fill= %3 %4 > %5 </text>',
      args0: [NUM('X', 20), NUM('Y', 40), COLOUR('FILL', 'black'), ATTR,
        { type: 'field_input', name: 'TEXT', text: 'Hello' }],
      ...STMT,
      tooltip: 'Words inside a drawing. y is where the bottom of the letters sits'
    },
    {
      type: 'svg_group',
      colour: DRAW,
      message0: '<g %1 > %2 </g>',
      args0: [ATTR, { type: 'input_statement', name: 'CONTENT' }],
      ...STMT,
      tooltip: 'Groups shapes so one fill, stroke or transform works on them all'
    }
  ]);

  /* ── forms ──────────────────────────────────────────────── */
  const INPUT_TYPES = [
    'text', 'email', 'password', 'number', 'range', 'checkbox', 'radio', 'date', 'time',
    'datetime-local', 'month', 'week', 'color', 'file', 'search', 'tel', 'url', 'hidden',
    'submit', 'reset', 'button', 'image'
  ];

  Blockly.Blocks['html_input'] = {
    init() {
      this.jsonInit({
        colour: FORM,
        message0: '<input type= %1 name= %2 %3 >',
        args0: [
          { type: 'field_dropdown', name: 'TYPE', options: opts(INPUT_TYPES) },
          { type: 'field_input', name: 'NAME', text: '' },
          ATTR
        ],
        ...STMT,
        tooltip: 'A box to type or pick in. type says what kind: text, email, number, a slider (range), a tick box, a colour …'
      });
    }
  };

  Blockly.Blocks['html_btn'] = {
    init() {
      this.jsonInit({
        colour: FORM,
        message0: '<button type= %1 %2 > %3 </button>',
        args0: [
          { type: 'field_dropdown', name: 'TYPE', options: opts(['submit', 'button', 'reset']) },
          ATTR,
          { type: 'input_statement', name: 'CONTENT' }
        ],
        ...STMT,
        tooltip: 'A button. submit sends its form, reset clears it, button does only what your script says'
      });
    }
  };

  Blockly.Blocks['html_gauge'] = {
    init() {
      this.jsonInit({
        colour: FORM,
        message0: '<%1 value= %2 max= %3 %4 > %5 </%6>',
        args0: [
          { type: 'field_dropdown', name: 'TAG', options: opts(['progress', 'meter']) },
          NUM('VALUE', 70), NUM('MAX', 100),
          ATTR,
          { type: 'input_statement', name: 'CONTENT' },
          { type: 'field_label_serializable', name: 'CLOSE', text: 'progress' }
        ],
        ...STMT,
        tooltip: 'progress shows how far a job has got; meter shows a level (add low, high, optimum from Attributes)'
      });
      this.getField('TAG').setValidator(v => { this.setFieldValue(v, 'CLOSE'); return v; });
    }
  };

  /* the starter page: a whole page with its head already set up */
  window.HTML_STARTER_PAGE = {
    kind: 'block', type: 'html_root',
    inputs: { CONTENT: { block: {
      type: 'html_part', fields: { TAG: 'head', CLOSE: 'head' },
      inputs: { CONTENT: { block: {
        type: 'html_meta', fields: { KIND: 'charset', CONTENT: 'UTF-8' },
        next: { block: {
          type: 'html_meta', fields: { KIND: 'viewport', CONTENT: 'width=device-width, initial-scale=1' },
          next: { block: {
            type: 'html_title',
            inputs: { CONTENT: { block: { type: 'html_text', fields: { TEXT: 'My page' } } } }
          } }
        } }
      } } },
      next: { block: {
        type: 'html_part', fields: { TAG: 'body', CLOSE: 'body' },
        inputs: { CONTENT: { block: {
          type: 'html_block_text', fields: { TAG: 'h1', CLOSE: 'h1' },
          inputs: { CONTENT: { block: { type: 'html_text', fields: { TEXT: 'Hello!' } } } },
          next: { block: {
            type: 'html_block_text', fields: { TAG: 'p', CLOSE: 'p' },
            inputs: { CONTENT: { block: { type: 'html_text', fields: { TEXT: 'This is my first page.' } } } }
          } }
        } } }
      } }
    } } }
  };
})();
