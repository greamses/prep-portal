// ══════════════════════════════════════════════
//  ai-check-panel.js — the "AI check" sheet above the .txt listing.
//
//  Sentences:  checks ONLY the Sentence the learner clicks (never the rest).
//  Paragraphs: checks ONLY the Paragraph the learner clicks.
//  Full Text:  checks the whole text, sent to the AI a few paragraphs at a
//              time (BATCH_PARAS / BATCH_CHARS), so a long composition is
//              never one giant request; results fill in batch by batch.
//
//  Sentence checks share grammar-check.js's cache and limit (the blocks'
//  warnings and this sheet never ask twice for the same sentence).
//  Paragraph batches are cached here by their text.
// ══════════════════════════════════════════════
(function () {
  const BATCH_PARAS = 3;
  const BATCH_CHARS = 2400;
  const PARA_PER_MINUTE = 8;

  const HINT = {
    sentences: 'Click a sentence to check it.',
    paragraphs: 'Click a paragraph to check it.',
    composition: 'Click your text to check it.',
  };

  const paraCache = new Map(); // normalised batch text → results array
  const paraSent = [];
  let run = 0;                 // newer clicks win over slower answers
  let current = null;          // what "Check again" re-runs

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const short = (s, n = 70) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

  // ═══════════ LOOK ═══════════
  function injectStyle() {
    if ($('ai-check-style')) return;
    const st = document.createElement('style');
    st.id = 'ai-check-style';
    st.textContent = `
.ai-check{ flex-shrink:0; max-height:48%; display:flex; flex-direction:column; border-bottom:1px dashed var(--border-color, #d9d2c3); font-family:var(--st-mono, 'JetBrains Mono', monospace); font-size:.72rem; color:var(--ink, #2a2723); }
.ai-check__head{ display:flex; align-items:center; gap:8px; padding:8px 14px 6px; }
.ai-check__title{ display:inline-flex; line-height:0; flex-shrink:0; }
.ai-check__link{ display:inline-block; margin-top:4px; font-weight:700; color:var(--ink, #2a2723); background:#f4c95d; padding:2px 8px; text-decoration:none; box-shadow:0 2px 5px rgba(42,39,35,.16); rotate:-1deg; }
.ai-check__target{ flex:1; min-width:0; color:var(--text-secondary, #6b645a); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ai-check__again{ line-height:0; padding:3px; }
.ai-check__again[disabled]{ opacity:.45; }
.ai-check__body{ overflow:auto; padding:0 14px 10px; line-height:1.55; }
.ai-check__body:empty{ display:none; }
.ai-check__para{ margin:6px 0 10px; }
.ai-check__para-n{ font-weight:700; color:var(--text-secondary, #6b645a); margin-bottom:2px; }
.ai-check__item{ margin:4px 0 8px; }
.ai-check__tag{ display:inline-block; font-size:.6rem; font-weight:700; text-transform:uppercase; letter-spacing:.04em; padding:1px 5px; margin-right:6px; color:#2a2723; }
.ai-check__tag[data-k="fragment"]{ background:#f0a8c9; }
.ai-check__tag[data-k="run-on"], .ai-check__tag[data-k="comma splice"]{ background:#f0a868; }
.ai-check__tag[data-k="concord"]{ background:#b8a8e8; }
.ai-check__tag[data-k="ok"]{ background:#7cc47c; }
.ai-check__tag[data-k="note"]{ background:#6fb7e8; }
.ai-check__quote{ font-style:italic; color:var(--text-secondary, #6b645a); }
.ai-check__fix{ display:block; margin-top:1px; }
.ai-check__fix b{ font-weight:700; }
.ai-check__wait, .ai-check__err{ color:var(--text-secondary, #6b645a); margin:4px 0; }
.ai-check__err{ color:#b94a4a; }`;
    document.head.appendChild(st);
  }

  function setTarget(text) { const t = $('ai-check-target'); if (t) t.textContent = text; }
  function setBody(html) { const b = $('ai-check-body'); if (b) b.innerHTML = html; }
  function setAgain(on) { const b = $('ai-check-again'); if (b) b.disabled = !on; }

  const tag = (k, label) => `<span class="ai-check__tag" data-k="${esc(k)}">${esc(label || k)}</span>`;
  function issueHTML(kind, rule, reason, fix, quote) {
    return `<div class="ai-check__item">${tag(kind)}${rule ? `<b>${esc(rule)}</b>` : ''}` +
      (quote ? `<div class="ai-check__quote">“${esc(short(quote, 120))}”</div>` : '') +
      (reason ? `<div>${esc(reason)}</div>` : '') +
      (fix ? `<span class="ai-check__fix"><b>Try:</b> ${esc(fix)}</span>` : '') + `</div>`;
  }
  const okHTML = msg => `<div class="ai-check__item">${tag('ok', 'ok')}${esc(msg)}</div>`;
  const waitHTML = msg => `<div class="ai-check__wait">${esc(msg)}</div>`;
  const errHTML = msg => `<div class="ai-check__err">${esc(msg)}</div>`;

  /** What to say when a check fails: subscribers only / tokens used / anything else. */
  function failHTML(e) {
    if (e && e.premiumRequired) {
      return `<div class="ai-check__err">The AI check is for subscribers. The fragment, run-on and concord warnings on your blocks still work.</div>` +
        `<a class="ai-check__link" href="/subscribe.html">See plans</a>`;
    }
    if (e && e.allowanceUsed) {
      const at = e.resetAt ? new Date(Number(e.resetAt)) : null;
      const when = !at ? 'soon'
        : e.which === 'month' ? `on ${at.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}`
        : `at ${at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
      return `<div class="ai-check__err">You have used ${e.which === 'month' ? "this month's" : 'these 5 hours\''} AI tokens. They come back ${esc(when)}.</div>` +
        `<div class="ai-check__wait">The warnings on your blocks still work without AI.</div>`;
    }
    return errHTML((e && e.message) || 'The check failed.');
  }

  // ═══════════ SENTENCES: the clicked one only ═══════════
  function sentenceOf(block) {
    let b = block;
    while (b && b.type !== 'eng_sentence') b = b.getParent();
    return b;
  }

  async function checkSentence(sentence, force) {
    const id = ++run;
    const text = typeof blockToEngPlain === 'function' ? blockToEngPlain(sentence).trim() : '';
    current = { mode: 'sentences', ws: sentence.workspace, id: sentence.id };
    setAgain(true);
    if (!text) { setTarget('This sentence is empty.'); setBody(''); return; }
    setTarget(`Sentence: “${short(text)}”`);
    setBody(waitHTML('Checking this sentence…'));
    try {
      const v = await GrammarCheck.checkNow(text, { force });
      if (id !== run) return;
      const out = [];
      if (v.complete === false && v.fragment_kind && v.fragment_kind !== 'none') {
        out.push(issueHTML('fragment', v.fragment_kind, v.reason, ''));
      }
      if (v.run_on && v.run_on !== 'none') {
        out.push(issueHTML(v.run_on === 'comma splice' ? 'comma splice' : 'run-on', '', v.run_on_reason, ''));
      }
      if (v.concord_ok === false) out.push(issueHTML('concord', v.concord_rule, v.concord_reason, ''));
      if (out.length && v.fix) out.push(`<span class="ai-check__fix"><b>Try:</b> ${esc(v.fix)}</span>`);
      setBody(out.length ? out.join('') : okHTML(v.reason || 'No fragment, run-on or concord problem found.'));
    } catch (e) {
      if (id === run) { if (window.GrammarCheck) GrammarCheck.noteAIError(e); setBody(failHTML(e)); }
    }
  }

  // ═══════════ PARAGRAPHS: the clicked one only ═══════════
  function paragraphOf(block) {
    let b = block;
    while (b && b.type !== 'eng_paragraph') b = b.getParent();
    return b;
  }

  /** Check paragraphs in batches; `onBatch(startIndex, results)` as each lands. */
  async function checkParagraphs(paras, force, onBatch, isCurrent) {
    const batches = [];
    let cur = [], chars = 0, start = 0;
    paras.forEach((p, i) => {
      if (cur.length && (cur.length >= BATCH_PARAS || chars + p.length > BATCH_CHARS)) {
        batches.push({ start, paras: cur });
        cur = []; chars = 0; start = i;
      }
      cur.push(p); chars += p.length;
    });
    if (cur.length) batches.push({ start, paras: cur });

    for (const batch of batches) {
      if (!isCurrent()) return;
      const key = norm(batch.paras.join('\n\n'));
      let results = !force && paraCache.get(key);
      if (!results) {
        const stop = window.GrammarCheck && GrammarCheck.stopped();
        if (stop) { const err = new Error('stopped'); Object.assign(err, stop); throw err; }
        if (typeof window.GrammarCheckAIParagraphs !== 'function') throw new Error('The AI check is not available. Are you signed in?');
        const now = Date.now();
        while (paraSent.length && now - paraSent[0] > 60000) paraSent.shift();
        if (paraSent.length >= PARA_PER_MINUTE) throw new Error('That is a lot of checks in one minute. Wait a moment and try again.');
        paraSent.push(now);
        results = await window.GrammarCheckAIParagraphs(batch.paras);
        paraCache.set(key, results);
      }
      if (!isCurrent()) return;
      onBatch(batch.start, results, batches.length);
    }
  }

  function paraHTML(result, label) {
    const out = [];
    if (label) out.push(`<div class="ai-check__para-n">${esc(label)}</div>`);
    if (!result) { out.push(waitHTML('Waiting…')); return out.join(''); }
    if (result.issues.length) {
      result.issues.forEach(x => out.push(issueHTML(x.kind, x.rule, x.reason, x.fix, x.sentence)));
    } else {
      out.push(okHTML('No fragment, run-on or concord problems.'));
    }
    if (result.note) out.push(`<div class="ai-check__item">${tag('note', 'structure')}${esc(result.note)}</div>`);
    return `<div class="ai-check__para">${out.join('')}</div>`;
  }

  async function checkParagraph(paragraph, force) {
    const id = ++run;
    const text = typeof blockToEngPlain === 'function' ? blockToEngPlain(paragraph).trim() : '';
    current = { mode: 'paragraphs', ws: paragraph.workspace, id: paragraph.id };
    setAgain(true);
    if (!text) { setTarget('This paragraph is empty.'); setBody(''); return; }
    setTarget(`Paragraph: “${short(text, 60)}”`);
    setBody(waitHTML('Checking this paragraph…'));
    try {
      await checkParagraphs([text], force, (_, results) => setBody(paraHTML(results[0])), () => id === run);
    } catch (e) {
      if (id === run) { if (window.GrammarCheck) GrammarCheck.noteAIError(e); setBody(failHTML(e)); }
    }
  }

  // ═══════════ FULL TEXT: everything, a few paragraphs per request ═══════════
  async function checkFullText(force) {
    const id = ++run;
    current = { mode: 'composition' };
    setAgain(true);
    const text = typeof generateCompositionPlain === 'function' ? generateCompositionPlain().trim() : '';
    const paras = text.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
    if (!paras.length) { setTarget('Your full text is empty.'); setBody(''); return; }
    setTarget(`Full text: ${paras.length} paragraph${paras.length === 1 ? '' : 's'}`);
    const shown = new Array(paras.length).fill(null);
    const draw = (done, total) => {
      const head = done < total ? waitHTML(`Checking… ${done} of ${total} batch${total === 1 ? '' : 'es'} done.`) : '';
      setBody(head + shown.map((r, i) => paraHTML(r, `¶ ${i + 1} · “${short(paras[i], 48)}”`)).join(''));
    };
    let done = 0;
    draw(0, Math.ceil(paras.length / BATCH_PARAS));
    try {
      await checkParagraphs(paras, force, (start, results, total) => {
        results.forEach((r, k) => { shown[start + k] = r; });
        done++;
        draw(done, total);
      }, () => id === run);
    } catch (e) {
      if (id === run) { if (window.GrammarCheck) GrammarCheck.noteAIError(e); setBody(($('ai-check-body').innerHTML || '') + failHTML(e)); }
    }
  }

  // ═══════════ CLICKS ═══════════
  function onSelect(ws, mode, e) {
    if (e.type !== Blockly.Events.SELECTED || !e.newElementId) return;
    const block = ws.getBlockById(e.newElementId);
    if (!block) return;
    if (mode === 'sentences') {
      const s = sentenceOf(block);
      if (s) checkSentence(s, false);
      else { ++run; current = null; setAgain(false); setTarget('That block is not in a Sentence. Click a Sentence (or anything inside one).'); setBody(''); }
    } else if (mode === 'paragraphs') {
      const p = paragraphOf(block);
      if (p) checkParagraph(p, false);
      else { ++run; current = null; setAgain(false); setTarget('That block is not in a Paragraph. Click a Paragraph (or anything inside one).'); setBody(''); }
    } else {
      checkFullText(false);
    }
  }

  function again() {
    if (!current) return;
    if (current.mode === 'composition') return checkFullText(true);
    const b = current.ws && current.ws.getBlockById(current.id);
    if (!b) return;
    if (current.mode === 'sentences') checkSentence(b, true);
    else checkParagraph(b, true);
  }

  function onMode(lang) {
    ++run;
    current = null;
    setAgain(false);
    setTarget(HINT[lang] || HINT.sentences);
    setBody('');
  }

  function boot() {
    if (!window.workspaceSentences || !window.workspaceParagraphs || !window.workspaceComposition) {
      setTimeout(boot, 100);
      return;
    }
    injectStyle();
    workspaceSentences.addChangeListener(e => onSelect(workspaceSentences, 'sentences', e));
    workspaceParagraphs.addChangeListener(e => onSelect(workspaceParagraphs, 'paragraphs', e));
    workspaceComposition.addChangeListener(e => onSelect(workspaceComposition, 'composition', e));
    $('ai-check-again') && $('ai-check-again').addEventListener('click', again);

    // the hint follows the Sentences / Paragraphs / Full Text switch
    const original = window.setLangMode;
    if (typeof original === 'function') {
      window.setLangMode = function (lang) { const r = original.apply(this, arguments); onMode(lang); return r; };
    }
    onMode(window.currentLangMode || 'sentences');
  }

  document.addEventListener('DOMContentLoaded', boot);
  window.AICheckPanel = { again, checkFullText, _paraCache: paraCache };
})();
