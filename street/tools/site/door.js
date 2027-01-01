// The door of the street on Prep Portal. While it is being tested only the admin comes in, and whoever the admin grants "street" in the Users panel.
// It stays shut unless the answer is a clear yes: no answer, no game. The underwear has a key of its own, "street-grown".
import { auth, db } from '/firebase-init.js';
import { resolveUserAccess, isAdminUser } from '/utils/features.js';
const late = (p, ms) => Promise.race([p, new Promise((_, n) => setTimeout(n, ms, new Error('late')))]);
async function keys() {
  await late(auth.authStateReady(), 12000); const me = auth.currentUser; if (!me) return null; let profile = null;
  try { const { doc, getDocFromServer } = await import('firebase/firestore'); const s = await late(getDocFromServer(doc(db, 'users', me.uid)), 10000); profile = s.exists() ? s.data() : null; } catch {}
  const may = async featureId => { try { return (await late(resolveUserAccess({ featureId, profile, email: me.email }), 10000)).allowed === true; } catch { return false; } };
  return { boss: isAdminUser({ email: me.email, profile }), in: await may('street'), grown: await may('street-grown') };
}
let k = null; try { k = await keys(); } catch {}
// the maker of the game has unlimited money from the start, on any device (shared/hud.js, 'maker')
if (k && k.in && k.boss) try { if (localStorage.getItem('tamarind-maker') === null) localStorage.setItem('tamarind-maker', '1'); } catch {}
if (k && k.in) { const H = document.documentElement; if (k.grown) delete H.dataset.grown; delete H.dataset.shut; document.querySelectorAll('link[rel=later]').forEach(l => { l.rel = 'modulepreload'; }); import('/street/main.js'); }
else location.replace('/');
