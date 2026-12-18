// ══════════════════════════════════════════════
//  studio-save.js — the studio keeps its blocks between visits,
//  on this device AND on the learner's account.
//
//  Device:  all three canvases (Sentences, Paragraphs, Full Text) go to
//           localStorage under the signed-in learner's id ~0.6 s after an
//           edit, so pupils sharing a school computer keep their own work.
//  Account: the same state goes to Firestore users/{uid}/studio/sentence
//           through utils/data-service.js (quota-guarded). Uploads are
//           spaced out — 8 s after editing stops, at most every 45 s while
//           editing goes on, and when the page is hidden or left — so a
//           busy lesson costs a handful of writes, not one per keystroke.
//           The canvases are stored as JSON STRINGS: Firestore refuses maps
//           nested deeper than 20, and block trees nest far deeper.
//  Which wins: the copy with the newer savedAt. On opening, and on coming
//           back to the tab, a newer account copy (made on another device)
//           replaces the canvases unless the learner has edited here since.
//
//  The sentence → paragraph → composition hand-over keeps its links in each
//  block's `data` (see main.js), so restored sentences update their copies.
// ══════════════════════════════════════════════
import { auth } from '/firebase-init.js';
import { getDoc, saveDoc } from '/utils/data-service.js';

const VERSION = 1;
const LOCAL_DELAY = 600;
const CLOUD_IDLE = 8000;
const CLOUD_MAX_WAIT = 45000;
const CLOUD_MAX_CHARS = 900000; // a Firestore doc holds 1 MiB
const NAMES = ['sentences', 'paragraphs', 'composition'];
const CANVASES = {
  sentences: () => window.workspaceSentences,
  paragraphs: () => window.workspaceParagraphs,
  composition: () => window.workspaceComposition,
};
// restore the targets first, so the links from the sentences find them
const RESTORE_ORDER = ['composition', 'paragraphs', 'sentences'];

let uid = null;
let storeKey = null;
let cloudPath = null;
let localTimer = null;
let cloudTimer = null;
let cloudFirstDirtyAt = 0;
let lastUploaded = null;   // the JSON last sent, so an unchanged canvas sends nothing
let editedHere = false;    // the learner changed something since the last restore
let applying = false;      // we are loading blocks ourselves: not an edit
const status = { local: null, cloud: null, cloudError: null, restoredFrom: null };

// ═══════════ WHO, AND WHEN READY ═══════════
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

// ═══════════ STATE ═══════════
/** The canvases now, as { v, savedAt, sentences, paragraphs, composition } (objects). */
function snapshot() {
  const state = { v: VERSION, savedAt: Date.now() };
  for (const name of NAMES) {
    const ws = CANVASES[name]();
    state[name] = ws ? Blockly.serialization.workspaces.save(ws) : null;
  }
  return state;
}

function readLocal() {
  try {
    const s = JSON.parse(localStorage.getItem(storeKey) || 'null');
    return s && s.v === VERSION ? s : null;
  } catch (e) { return null; }
}

function writeLocal(state) {
  try {
    localStorage.setItem(storeKey, JSON.stringify(state));
    status.local = state.savedAt;
  } catch (e) {
    console.warn('[studio-save] could not save on this device:', e && e.message);
  }
}

/** A Firestore doc → the same shape readLocal gives. */
function fromCloud(doc) {
  if (!doc || doc.v !== VERSION) return null;
  const state = { v: VERSION, savedAt: Number(doc.savedAt) || 0 };
  for (const name of NAMES) {
    try { state[name] = doc[name] ? JSON.parse(doc[name]) : null; } catch (e) { state[name] = null; }
  }
  return state;
}

const isEmpty = () => NAMES.every(n => CANVASES[n]().getTopBlocks(false).length === 0);

// ═══════════ PUT BLOCKS ON THE CANVASES ═══════════
/**
 * Load a saved state. `replace` clears the canvases first (a newer copy from
 * the account); otherwise blocks are APPENDED, so anything already placed stays.
 */
function apply(state, { replace = false } = {}) {
  if (!state) return 0;
  let count = 0;
  applying = true;
  Blockly.Events.disable(); // no auto hand-over and no save while blocks arrive
  try {
    if (replace) NAMES.forEach(n => CANVASES[n]().clear());
    for (const name of RESTORE_ORDER) {
      const ws = CANVASES[name]();
      const top = state[name] && state[name].blocks && state[name].blocks.blocks;
      if (!ws || !Array.isArray(top)) continue;
      for (const blockState of top) {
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
    applying = false;
  }

  // warnings (fragments, concord…) and the writing panel normally react to
  // events; the restore made none, so run them once by hand
  for (const name of NAMES) {
    CANVASES[name]().getAllBlocks(false).forEach(b => {
      if (typeof b.onchange === 'function') {
        try { b.onchange({ type: 'studio_restore' }); } catch (e) { /* a block's own check */ }
      }
    });
  }
  if (typeof updateCode === 'function') try { updateCode(); } catch (e) { /* panel not ready */ }
  if (typeof updatePreview === 'function') try { updatePreview(); } catch (e) { /* panel not ready */ }
  // restored blocks must not open behind the category rail (ui.js)
  if (count && typeof revealBlocks === 'function') {
    requestAnimationFrame(() => { try { revealBlocks(currentWorkspace()); } catch (e) { /* layout not ready */ } });
  }
  return count;
}

// ═══════════ SAVING ═══════════
function saveLocalNow() {
  clearTimeout(localTimer);
  localTimer = null;
  if (!storeKey) return null;
  const state = snapshot();
  writeLocal(state);
  return state;
}

async function uploadNow() {
  clearTimeout(cloudTimer);
  cloudTimer = null;
  cloudFirstDirtyAt = 0;
  if (!cloudPath) return false;
  const state = readLocal() || saveLocalNow();
  if (!state) return false;
  const doc = { v: VERSION, savedAt: state.savedAt };
  let size = 0;
  for (const name of NAMES) {
    doc[name] = JSON.stringify(state[name] || null);
    size += doc[name].length;
  }
  const body = NAMES.map(n => doc[n]).join('\u0000');
  if (body === lastUploaded) return false;
  if (size > CLOUD_MAX_CHARS) {
    status.cloudError = 'too big to sync — saved on this device only';
    console.warn('[studio-save] the studio is too big to sync to your account; it stays saved on this device.');
    return false;
  }
  try {
    await saveDoc(cloudPath, doc, { merge: false });
    lastUploaded = body;
    status.cloud = state.savedAt;
    // everything edited here is on the account now, so a newer copy from
    // another device may replace it when this tab is opened again
    if (!localTimer && !cloudTimer) editedHere = false;
    status.cloudError = null;
    return true;
  } catch (e) {
    // offline, quota, rules… the device copy still has it; try again on the next edit
    status.cloudError = (e && e.message) || 'sync failed';
    console.warn('[studio-save] could not sync to your account:', status.cloudError);
    return false;
  }
}

function scheduleCloud() {
  if (!cloudPath) return;
  const now = Date.now();
  if (!cloudFirstDirtyAt) cloudFirstDirtyAt = now;
  clearTimeout(cloudTimer);
  const wait = Math.max(0, Math.min(CLOUD_IDLE, cloudFirstDirtyAt + CLOUD_MAX_WAIT - now));
  cloudTimer = setTimeout(uploadNow, wait);
}

function onWorkspaceEvent(event) {
  if (!storeKey || applying || event.isUiEvent) return;
  editedHere = true;
  clearTimeout(localTimer);
  localTimer = setTimeout(saveLocalNow, LOCAL_DELAY);
  scheduleCloud();
}

function flush() {
  if (localTimer) saveLocalNow();
  if (cloudTimer) uploadNow(); // Firestore queues it offline if the page goes first
}

// ═══════════ THE ACCOUNT COPY ═══════════
/** Bring in the account copy if it is newer than what this device has. */
async function pullCloud({ onOpen = false } = {}) {
  if (!cloudPath) return false;
  let doc = null;
  try {
    doc = await getDoc(cloudPath, { force: true });
  } catch (e) {
    status.cloudError = (e && e.message) || 'could not read your account copy';
    return false;
  }
  const cloud = fromCloud(doc);
  if (!cloud) {
    // nothing on the account yet: send this device's work up
    if (onOpen && readLocal()) scheduleCloud();
    return false;
  }
  lastUploaded = lastUploaded || NAMES.map(n => JSON.stringify(cloud[n] || null)).join('\u0000');
  status.cloud = cloud.savedAt;
  const local = readLocal();
  const localAt = (local && local.savedAt) || 0;
  if (cloud.savedAt > localAt && (!editedHere || isEmpty())) {
    apply(cloud, { replace: true });
    writeLocal(cloud);
    editedHere = false;
    status.restoredFrom = 'account';
    return true;
  }
  if (localAt > cloud.savedAt) scheduleCloud(); // this device is ahead (e.g. edited offline)
  return false;
}

// ═══════════ BOOT ═══════════
(async function boot() {
  const [who] = await Promise.all([whoIsHere(), workspacesReady()]);
  uid = who;
  storeKey = `pp-sentence-studio-v${VERSION}:${uid}`;
  cloudPath = uid === 'guest' ? null : `users/${uid}/studio/sentence`;

  // this device's copy first: it is instant and works offline
  const local = readLocal();
  const restored = apply(local);
  if (restored) status.restoredFrom = 'device';

  Object.values(CANVASES).forEach(get => get().addChangeListener(onWorkspaceEvent));
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
    else pullCloud(); // back from another device? pick up its work
  });

  window.StudioSave = {
    save: () => { saveLocalNow(); return uploadNow(); },
    pull: () => pullCloud(),
    key: () => storeKey,
    path: () => cloudPath,
    status,
    restored,
    ready: pullCloud({ onOpen: true }),
  };
})();
