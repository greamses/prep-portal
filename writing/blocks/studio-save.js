// ══════════════════════════════════════════════
//  studio-save.js — the studio keeps its blocks between visits.
//
//  All three canvases (Sentences, Paragraphs, Full Text) are saved to
//  localStorage, under the signed-in learner's id, so two pupils who
//  share a school computer don't open each other's work.
//  Saves ~0.6 s after any edit and again when the page is left.
//
//  The sentence → paragraph → composition hand-over remembers its links
//  in each block's `data` (see main.js), so a restored sentence updates
//  the copy it already made instead of adding a second one.
// ══════════════════════════════════════════════
import { auth } from '/firebase-init.js';

const VERSION = 1;
const SAVE_DELAY = 600;
const CANVASES = {
  sentences: () => window.workspaceSentences,
  paragraphs: () => window.workspaceParagraphs,
  composition: () => window.workspaceComposition,
};
// restore the targets first, so the links from the sentences find them
const RESTORE_ORDER = ['composition', 'paragraphs', 'sentences'];

let storeKey = null;
let timer = null;

async function whoIsHere() {
  try {
    if (auth && typeof auth.authStateReady === 'function') {
      await Promise.race([auth.authStateReady(), new Promise(r => setTimeout(r, 4000))]);
    }
  } catch (e) { /* fall through to guest */ }
  return (auth && auth.currentUser && auth.currentUser.uid) || 'guest';
}

function workspacesReady() {
  return new Promise(resolve => {
    const check = () => {
      if (window.Blockly && Object.values(CANVASES).every(get => get())) resolve();
      else setTimeout(check, 100);
    };
    check();
  });
}

function save() {
  clearTimeout(timer);
  timer = null;
  if (!storeKey) return;
  const state = { v: VERSION, savedAt: Date.now() };
  for (const [name, get] of Object.entries(CANVASES)) {
    const ws = get();
    state[name] = ws ? Blockly.serialization.workspaces.save(ws) : null;
  }
  try {
    localStorage.setItem(storeKey, JSON.stringify(state));
  } catch (e) {
    console.warn('[studio-save] could not save:', e && e.message);
  }
}

function scheduleSave(event) {
  if (!storeKey || event.isUiEvent) return;
  clearTimeout(timer);
  timer = setTimeout(save, SAVE_DELAY);
}

function restore() {
  let state = null;
  try { state = JSON.parse(localStorage.getItem(storeKey) || 'null'); } catch (e) { state = null; }
  if (!state || state.v !== VERSION) return 0;

  let count = 0;
  Blockly.Events.disable(); // no auto hand-over, no save, while blocks arrive
  try {
    for (const name of RESTORE_ORDER) {
      const ws = CANVASES[name]();
      const top = state[name] && state[name].blocks && state[name].blocks.blocks;
      if (!ws || !Array.isArray(top)) continue;
      for (const blockState of top) {
        // append, not load: anything placed in the first second stays too
        try {
          Blockly.serialization.blocks.append(blockState, ws);
          count++;
        } catch (e) {
          console.warn('[studio-save] skipped a block that no longer loads:', blockState && blockState.type, e && e.message);
        }
      }
    }
  } finally {
    Blockly.Events.enable();
  }

  // warnings (fragments, concord…) and the writing panel normally react to
  // events; the restore made none, so run them once by hand
  for (const get of Object.values(CANVASES)) {
    const ws = get();
    if (!ws) continue;
    ws.getAllBlocks(false).forEach(b => {
      if (typeof b.onchange === 'function') {
        try { b.onchange({ type: 'studio_restore' }); } catch (e) { /* a block's own check */ }
      }
    });
  }
  if (typeof updateCode === 'function') try { updateCode(); } catch (e) { /* panel not ready */ }
  if (typeof updatePreview === 'function') try { updatePreview(); } catch (e) { /* panel not ready */ }
  return count;
}

(async function boot() {
  const [uid] = await Promise.all([whoIsHere(), workspacesReady()]);
  storeKey = `pp-sentence-studio-v${VERSION}:${uid}`;
  const restored = restore();
  Object.values(CANVASES).forEach(get => get().addChangeListener(scheduleSave));
  window.addEventListener('pagehide', () => { if (timer) save(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && timer) save(); });
  window.StudioSave = { save, key: () => storeKey, restored };
})();
