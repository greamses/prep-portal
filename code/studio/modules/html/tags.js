// modules/html/tags.js
// ─────────────────────────────────────────────────────────────
// One block per FAMILY of tags, with the tag picked from a
// dropdown: <head|body>, <header|nav|main|section|article|aside|footer>,
// <div|span>, <ul|ol>, <thead|tbody|tfoot>, <td|th> …
// Tags that are written the same way and differ only in their
// name share a block, so the toolbox shows a few blocks a child
// can read instead of a wall of near-twins. The closing tag
// follows the dropdown.
//
// Loaded after the other html modules. The older one-tag blocks
// (html_head, html_div …) stay defined so nothing breaks, but the
// toolbox no longer offers them.
// ─────────────────────────────────────────────────────────────
(function () {
  if (typeof Blockly === 'undefined') return;

  const PAGE = '#FFB800', LAYOUT = '#AD1457', TEXT = '#FF6000',
        MEDIA = '#7B1FA2', LISTS = '#2E7D32', TABLE = '#C62828', FORM = '#1565C0',
        INTERACT = '#455A64';

  /* every family block: <TAG attrs> … </TAG>, closing tag kept in step */
  const FAMILIES = {
    html_part:    { colour: PAGE,   tags: ['head', 'body'],
                    tip: 'The two parts of a page: head (settings, title) and body (what you see)' },
    html_region:  { colour: LAYOUT, tags: ['header', 'nav', 'main', 'section', 'article', 'aside', 'footer', 'hgroup', 'search'],
                    tip: 'A named area of the page: header, nav, main, section, article, aside, footer, hgroup (a heading with its subtitle) or search' },
    html_box:     { colour: LAYOUT, tags: ['div', 'span'],
                    tip: 'A box with no meaning of its own: div starts a new line, span sits inside a line' },
    html_block_text: { colour: TEXT, tags: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'blockquote', 'pre', 'address'],
                    tip: 'A heading (h1 is the biggest), a paragraph, a quote, preformatted text or contact details (address)' },
    html_inline:  { colour: TEXT,   tags: ['strong', 'em', 'b', 'i', 'u', 's', 'mark', 'small', 'sub', 'sup',
                                           'code', 'kbd', 'samp', 'var', 'abbr', 'q', 'cite', 'dfn', 'time',
                                           'data', 'del', 'ins', 'bdi', 'bdo', 'ruby', 'rt', 'rp'],
                    tip: 'Words with a job inside a line: strong, em, mark, code, time, abbr… Other blocks can go inside (a link in bold text)' },
    html_desc:    { colour: LISTS,  tags: ['dl', 'dt', 'dd'],
                    tip: 'A word list: dl holds it, dt is a word, dd is what the word means' },
    html_disclose: { colour: INTERACT, tags: ['details', 'summary', 'dialog'],
                    tip: 'details opens and shuts when you click its summary; dialog is a pop-up box' },
    html_wrapper: { colour: PAGE,   tags: ['noscript', 'template', 'slot'],
                    tip: 'noscript shows only when JavaScript is off; template holds HTML a script copies in later; slot is a gap inside a template that a web component fills' },
    html_list:    { colour: LISTS,  tags: ['ul', 'ol', 'menu'],
                    tip: 'A list: ul has bullets, ol has numbers, menu is a list of commands or buttons. Put li items inside' },
    html_figure_part: { colour: MEDIA, tags: ['figure', 'figcaption', 'picture'],
                    tip: 'figure holds a picture; figcaption is the words under it; picture offers several image files (source blocks, then an img)' },
    html_table_part: { colour: TABLE, tags: ['thead', 'tbody', 'tfoot'],
                    tip: 'The top, middle or bottom rows of a table' },
    html_cell:    { colour: TABLE,  tags: ['td', 'th'],
                    tip: 'A table cell: td holds data, th is a heading cell' },
    html_choice:  { colour: FORM,   tags: ['option', 'optgroup'],
                    tip: 'Inside a select: option is one choice, optgroup gathers choices under a name' }
  };

  function familyBlock(def) {
    return {
      init() {
        this.jsonInit({
          colour: def.colour,
          message0: '<%1 %2 > %3 </%4>',
          args0: [
            { type: 'field_dropdown', name: 'TAG', options: def.tags.map(t => [t, t]) },
            { type: 'input_value', name: 'ATTR', check: 'HtmlAttribute' },
            { type: 'input_statement', name: 'CONTENT' },
            { type: 'field_label_serializable', name: 'CLOSE', text: def.tags[0] }
          ],
          previousStatement: null,
          nextStatement: null,
          tooltip: def.tip
        });
        const tag = this.getField('TAG');
        tag.setValidator(v => { this.setFieldValue(v, 'CLOSE'); return v; });
      }
    };
  }

  Object.entries(FAMILIES).forEach(([type, def]) => { Blockly.Blocks[type] = familyBlock(def); });

  /* audio and video are written alike: a source, controls, fallback inside */
  Blockly.Blocks['html_av'] = {
    init() {
      this.jsonInit({
        colour: MEDIA,
        message0: '<%1 src= %2 %3 controls %4 > %5 </%6>',
        args0: [
          { type: 'field_dropdown', name: 'TAG', options: [['video', 'video'], ['audio', 'audio']] },
          { type: 'field_input', name: 'SRC', text: 'clip.mp4' },
          { type: 'input_value', name: 'ATTR', check: 'HtmlAttribute' },
          { type: 'field_checkbox', name: 'CONTROLS', checked: true },
          { type: 'input_statement', name: 'CONTENT' },
          { type: 'field_label_serializable', name: 'CLOSE', text: 'video' }
        ],
        previousStatement: null,
        nextStatement: null,
        tooltip: 'A video or a sound. Tick controls for the play buttons; add autoplay, loop, muted or poster from the Attributes drawer'
      });
      this.getField('TAG').setValidator(v => { this.setFieldValue(v, 'CLOSE'); return v; });
    }
  };

  /* blocks that moved drawers wear their new drawer's colour */
  const MOVED = { html_text: TEXT, html_format: TEXT, html_br: TEXT, html_style: PAGE, html_script: PAGE };
  Object.keys(MOVED).forEach(type => {
    const b = Blockly.Blocks[type];
    if (!b || !b.init) return;
    const init = b.init;
    b.init = function () { init.call(this); this.setColour(MOVED[type]); };
  });

  window.HTML_FAMILY_TYPES = Object.keys(FAMILIES).concat('html_av');
  /* tag → family block, for turning typed HTML back into blocks (import.js) */
  window.HTML_FAMILY_OF_TAG = {};
  Object.entries(FAMILIES).forEach(([type, def]) => def.tags.forEach(t => { window.HTML_FAMILY_OF_TAG[t] = type; }));
})();
