// ══════════════════════════════════════════════
//  sentence-marks.js — the sentence as the learner reads it in Preview:
//
//  • every part wears the colour of the block that wrote it
//    (Subject, Verb, Object, Phrase, a word pill…), like a highlighter;
//  • where the studio changed a learner's word — a verb tense writing a
//    new form, a concord fix, a word the AI corrected — the learner's own
//    word stays in the line and the new word sits ABOVE it, with a tick to
//    accept (the block itself is changed) and a cross to reject.
//
//  The Preview is a sandboxed frame, so its ticks postMessage here.
// ══════════════════════════════════════════════
(function () {

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const low = s => String(s || '').toLowerCase();

  let registry = new Map();       // id → what accepting/rejecting does (rebuilt each render)
  let nextId = 1;
  const dismissed = new Set();    // suggestions the learner rejected this visit

  // ═══════════ THE PARTS OF A SENTENCE ═══════════
  /** The colour units of one block in a Sentence's chain, in reading order. */
  function unitsOf(block) {
    if (!block) return [];
    if (block.type === 'eng_clause') {
      const out = [];
      ['SUBJECT', 'VERB', 'OBJECT'].forEach(n => {
        const t = block.getInputTargetBlock(n);
        if (t) out.push(unit(t));
      });
      let c = block.getInputTargetBlock('EXTRA');
      while (c) { out.push(...unitsOf(c)); c = c.getNextBlock(); }
      return out;
    }
    if (block.type === 'eng_free') {
      const pill = block.getInputTargetBlock('PILL');
      return pill ? [unit(pill)] : [];
    }
    return [unit(block)];
  }
  function unit(b) {
    const text = String(engValueText(b) || blockToEngPlain(b) || '').trim();
    return { block: b, text, colour: b.getColour() };
  }

  /**
   * Lay the units over the real sentence text (the one the Writing panel and
   * the paragraph get), so spacing, capitals and punctuation stay exactly as
   * written. → { text, pieces: [{ text, unit? , start }] }
   */
  function layout(sentence) {
    const text = blockToEngPlain(sentence);
    if (!text) return null;
    const units = [];
    let c = sentence.getInputTargetBlock('CONTENT');
    while (c) { units.push(...unitsOf(c)); c = c.getNextBlock(); }

    const hay = low(text);
    const pieces = [];
    let at = 0;
    for (const u of units) {
      if (!u.text) continue;
      const i = hay.indexOf(low(u.text), at);
      if (i < 0) continue; // a part we can't place: it stays plain
      if (i > at) pieces.push({ text: text.slice(at, i), start: at });
      pieces.push({ text: text.slice(i, i + u.text.length), unit: u, start: i });
      at = i + u.text.length;
    }
    if (at < text.length) pieces.push({ text: text.slice(at), start: at });
    return { text, pieces };
  }

  // ═══════════ THE WORD BLOCKS UNDER A PART ═══════════
  function wordLeaves(b, out = []) {
    if (!b) return out;
    if (b.type === 'eng_word') { out.push(b); return out; }
    b.inputList.forEach(input => {
      const t = input.connection && input.connection.targetBlock();
      if (t) {
        let n = t;
        while (n) { wordLeaves(n, out); n = input.type === Blockly.inputs.inputTypes.STATEMENT ? n.getNextBlock() : null; }
      }
    });
    return out;
  }

  /** Replace `from` with `to` in the first word block under `b` that holds it. */
  function rewrite(b, from, to) {
    const re = new RegExp('(^|[^A-Za-z\'])(' + from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![A-Za-z\'])', 'i');
    for (const leaf of wordLeaves(b)) {
      const t = leaf.getFieldValue('TEXT') || '';
      const m = t.match(re);
      if (!m) continue;
      const found = m[2];
      const fixed = /^[A-Z]/.test(found) ? to.charAt(0).toUpperCase() + to.slice(1) : to;
      leaf.setFieldValue(t.slice(0, m.index + m[1].length) + fixed + t.slice(m.index + m[0].length), 'TEXT');
      return true;
    }
    return false;
  }

  /** A picked word (dropdown) can't take new text: switch it to typed, holding `text`. */
  function pickToTyped(pill, text) {
    if (!pill || !pill.getField('MODE')) return false;
    pill.setFieldValue('custom', 'MODE');
    if (typeof pill.updateShape_ === 'function') pill.updateShape_();
    const input = pill.getInput('CUSTOM_INPUT');
    if (!input) return false;
    const w = pill.workspace.newBlock('eng_word');
    w.setFieldValue(text, 'TEXT');
    w.initSvg(); w.render();
    input.connection.connect(w.outputConnection);
    return true;
  }

  // ═══════════ THE ADJUSTMENTS ═══════════
  function adjustmentsFor(sentence, lay) {
    const found = [];
    const key = (a) => `${low(lay.text)}|${low(a.original)}→${low(a.adjusted)}`;

    lay.pieces.forEach((p, idx) => {
      const u = p.unit;
      if (!u || u.block.type !== 'eng_verb') return;
      const verb = u.block;
      const typed = String(engValueText(verb.getInputTargetBlock('WORDS')) || '').trim();
      if (!typed) return;
      if (verb.getFieldValue('TENSE') !== 'typed') {
        // the tense wrote a new form of the learner's verb
        if (low(typed) !== low(u.text)) {
          found.push({ kind: 'tense', piece: idx, from: 0, to: p.text.length, original: typed, adjusted: p.text,
            why: `The ${verb.getField('TENSE').getText()} form for this subject`, verb });
        }
        return;
      }
      const clause = verb.getParent();
      const c = clause && window.GrammarCheck && GrammarCheck.clauseConcord(clause);
      if (c && c.fixedVerb && low(c.fixedVerb) !== low(p.text)) {
        found.push({ kind: 'concord', piece: idx, from: 0, to: p.text.length, original: p.text, adjusted: c.fixedVerb,
          why: `Concord · ${c.rule}`, clause });
      }
    });

    // words the AI's corrected sentence changed
    const v = window.GrammarCheck && GrammarCheck.cachedVerdict && GrammarCheck.cachedVerdict(lay.text);
    if (v && v.fix) {
      diffWords(lay.text, v.fix).forEach(h => {
        const pi = lay.pieces.findIndex(p => p.unit && h.start >= p.start && h.end <= p.start + p.text.length);
        if (pi < 0) return;
        if (found.some(a => a.piece === pi)) return; // the verb already carries a suggestion
        const p = lay.pieces[pi];
        found.push({ kind: 'ai', piece: pi, from: h.start - p.start, to: h.end - p.start,
          original: lay.text.slice(h.start, h.end), adjusted: h.replacement, why: 'Suggested by the grammar check' });
      });
    }

    return found.filter(a => !dismissed.has(key(a))).map(a => {
      const id = 'adj' + (nextId++);
      registry.set(id, { ...a, key: key(a), ws: sentence.workspace, sentenceId: sentence.id, unitId: lay.pieces[a.piece].unit.block.id });
      return { ...a, id };
    });
  }

  /**
   * Word-level differences between the learner's sentence and a corrected one.
   * → [{ start, end, replacement }] as character ranges in `a`. Pure
   * insertions are folded into the word before them ("home" → "home, and").
   */
  function diffWords(a, b) {
    const tok = s => { const out = []; s.replace(/\S+/g, (w, i) => { out.push({ w, i }); return w; }); return out; };
    const A = tok(a), B = tok(b);
    const same = (x, y, last) => {
      let p = low(x), q = low(y);
      if (last) { p = p.replace(/[.!?…]+$/, ''); q = q.replace(/[.!?…]+$/, ''); }
      return p === q;
    };
    const n = A.length, m = B.length;
    const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
      L[i][j] = same(A[i].w, B[j].w, i === n - 1 && j === m - 1) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    }
    const hunks = [];
    let i = 0, j = 0, ai = -1, bi = -1;
    const close = (ie, je) => {
      if (ai < 0) return;
      let s = ai, e = ie;
      let rep = B.slice(bi, je).map(t => t.w);
      if (e === s) { // insertion: attach to the word before
        if (s === 0) { ai = bi = -1; return; }
        s = s - 1;
        rep = [A[s].w, ...rep];
        e = s + 1;
      }
      const start = A[s].i;
      const end = A[e - 1].i + A[e - 1].w.length;
      const replacement = rep.join(' ');
      if (low(replacement).replace(/[.!?…]+$/, '') !== low(a.slice(start, end)).replace(/[.!?…]+$/, '')) {
        hunks.push({ start, end, replacement: replacement.replace(/[.!?…]+$/, e === n ? '' : '$&') });
      }
      ai = bi = -1;
    };
    while (i < n || j < m) {
      if (i < n && j < m && same(A[i].w, B[j].w, i === n - 1 && j === m - 1)) { close(i, j); i++; j++; continue; }
      if (ai < 0) { ai = i; bi = j; }
      if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) j++; else i++;
    }
    close(i, j);
    return hunks;
  }

  // ═══════════ ACCEPT / REJECT ═══════════
  function handle(id, act) {
    const a = registry.get(id);
    if (!a) return false;
    const block = a.ws && a.ws.getBlockById(a.unitId);
    if (act === 'reject') {
      if (a.kind === 'tense' && block) {
        block.setFieldValue('typed', 'TENSE'); // keep the learner's word as written
      } else {
        dismissed.add(a.key);
        if (typeof updatePreview === 'function') updatePreview();
      }
      return true;
    }
    if (!block) return false;
    Blockly.Events.setGroup(true);
    try {
      if (a.kind === 'concord') {
        const clause = block.getParent();
        if (!(clause && GrammarCheck.applyConcordFix(clause))) return false;
      } else if (a.kind === 'tense') {
        // the new form becomes the learner's own word, written as typed
        if (!rewrite(block, a.original, a.adjusted)) {
          if (!pickToTyped(block.getInputTargetBlock('WORDS'), a.adjusted)) return false;
        }
        block.setFieldValue('typed', 'TENSE');
      } else {
        if (!rewrite(block, a.original, a.adjusted)) {
          // a picked word: hold the corrected word as typed text instead
          const pill = block.getField('MODE') ? block : null;
          if (!pickToTyped(pill, a.adjusted)) { dismissed.add(a.key); if (typeof updatePreview === 'function') updatePreview(); return false; }
        }
      }
    } finally {
      Blockly.Events.setGroup(false);
    }
    return true;
  }

  // ═══════════ HTML ═══════════
  const TICK = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#7cc47c"/><path d="M6.8 12.4l3.4 3.4 7-7.2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CROSS = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#f07a7a"/><path d="M8 8l8 8M16 8l-8 8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>';

  function adjHTML(a, oldText) {
    return `<span class="adj" data-kind="${a.kind}">` +
      `<span class="adj-new" title="${esc(a.why)}">${esc(a.adjusted || '(remove)')}` +
      `<button type="button" class="adj-btn" data-id="${a.id}" data-act="accept" title="Accept: use “${esc(a.adjusted)}”" aria-label="Accept ${esc(a.adjusted)}">${TICK}</button>` +
      `<button type="button" class="adj-btn" data-id="${a.id}" data-act="reject" title="Reject: keep “${esc(a.original)}”" aria-label="Reject, keep ${esc(a.original)}">${CROSS}</button>` +
      `</span><span class="adj-old">${esc(oldText)}</span></span>`;
  }

  /** One Sentence block → coloured HTML with its adjustments. */
  function sentenceHTML(sentence) {
    const lay = layout(sentence);
    if (!lay) return '';
    const adjs = adjustmentsFor(sentence, lay);
    return '<span class="sentence">' + lay.pieces.map((p, idx) => {
      const a = adjs.find(x => x.piece === idx);
      let inner;
      if (!a) inner = esc(p.text);
      else if (a.kind === 'tense') {
        // the line shows what the learner wrote; the tense's form goes above
        const cap = /^[A-Z]/.test(p.text) ? a.original.charAt(0).toUpperCase() + a.original.slice(1) : a.original;
        inner = adjHTML(a, cap);
      } else {
        inner = esc(p.text.slice(0, a.from)) + adjHTML(a, p.text.slice(a.from, a.to)) + esc(p.text.slice(a.to));
      }
      if (!p.unit) return inner;
      const name = p.unit.block.type.replace(/^eng_/, '').replace(/_/g, ' ');
      return `<span class="part" style="--part:${esc(p.unit.colour)}" title="${esc(name)}">${inner}</span>`;
    }).join('') + '</span>';
  }

  /** The whole Sentences canvas as Preview HTML (null when it has nothing). */
  function sentencesHTML(ws) {
    if (!ws) return '';
    registry = new Map();
    const out = [];
    ws.getTopBlocks(true).forEach(top => {
      let b = top;
      while (b) {
        if (b.type === 'eng_sentence') {
          let html = '';
          try { html = sentenceHTML(b); } catch (e) { console.warn('[sentence-marks]', e); html = esc(blockToEngPlain(b)); }
          if (html) out.push(html);
        } else {
          const t = String(blockToEngPlain(b) || '').trim();
          if (t) out.push(`<span class="sentence">${esc(t)}</span>`);
        }
        b = b.getNextBlock();
      }
    });
    return out.join(' ');
  }

  const CSS = `
.sentences-block{ line-height:3.4; padding-top:.6em; }
.part{ background:var(--part); background:color-mix(in srgb, var(--part) 70%, #fff); box-shadow:0 1px 0 rgba(42,39,35,.12); padding:2px 3px; -webkit-box-decoration-break:clone; box-decoration-break:clone; }
.adj{ position:relative; display:inline-block; line-height:1.25; }
.adj-old{ text-decoration:underline dotted #f07a7a 2px; text-underline-offset:3px; }
.adj-new{ position:absolute; bottom:100%; left:50%; translate:-50% -1px; display:inline-flex; align-items:center; gap:3px; font-family:'JetBrains Mono',monospace; font-size:.72em; line-height:1.4; color:#2a2723; background:#fff3c4; padding:1px 4px; box-shadow:0 2px 5px rgba(42,39,35,.16); rotate:-1.5deg; white-space:nowrap; z-index:1; }
.adj[data-kind="ai"] .adj-new{ background:#e5dcfb; }
.adj-btn{ border:0; padding:0; margin:0; background:transparent; cursor:pointer; line-height:0; border-radius:50%; }
.adj-btn:hover{ translate:0 -1px; }
.adj-btn:focus-visible{ outline:2px solid #2a2723; outline-offset:1px; }`;

  // the frame's clicks come back here
  const SCRIPT = `<script>document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('button[data-id]');if(!b)return;parent.postMessage({source:'pp-sentence-marks',id:b.getAttribute('data-id'),act:b.getAttribute('data-act')},'*');});<\/script>`;

  window.addEventListener('message', e => {
    const frame = document.getElementById('preview-iframe');
    if (!frame || e.source !== frame.contentWindow) return;
    const d = e.data;
    if (!d || d.source !== 'pp-sentence-marks' || !['accept', 'reject'].includes(d.act)) return;
    handle(String(d.id), d.act);
  });

  window.SentenceMarks = { sentencesHTML, layout, diffWords, handle, CSS, SCRIPT, _registry: () => registry };
})();
