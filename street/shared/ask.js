// Who answers when you write to someone: on Prep Portal its own chat server, on claude.ai Claude itself. No key is ever kept here.
// Where neither can be reached the answer is null, and the phone falls back on its own small rules.
let way = null, rest = 0;
export const site = () => location.pathname.startsWith('/street');
async function find() {
  if (window.claude && claude.use) { const ask = await claude.use('sample').catch(() => null); if (ask) return async (sys, L) => { const M = L.map(q => ({ role: q.role, content: q.content })); while (M.length && M[0].role !== 'user') M.shift(); M[0] = { role: 'user', content: sys + '\n\nThe first message: ' + M[0].content }; return (await ask(M, { cache: false })).text; }; }
  if (site()) { const { auth } = await import('/firebase-init.js'); await auth.authStateReady(); return async (sys, L, o = {}) => { const me = auth.currentUser; if (!me) return null; const r = await fetch('/api/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await me.getIdToken() }, body: JSON.stringify({ system: sys, messages: L, temperature: o.temp ?? .8, max_tokens: o.max || 160 }) }); if (!r.ok) return null; const a = await r.json(); return /premium|disabled/.test(a.provider || '') ? null : a.text; }; }
  return null;
}
// o.max: how long an answer may be, in pieces of words; the lecturer and the marker need more than people in the street
export async function ask(sys, L, o = {}) {
  if (performance.now() < rest) return null;
  try { way ||= find(); const f = await Promise.race([way, new Promise(r => setTimeout(r, 6000, null))]); if (!f) return null;
    const s = await Promise.race([f(sys, L, o), new Promise(r => setTimeout(r, o.max > 600 ? 50000 : 25000, null))]); return s ? String(s).replace(/\*\*|^["\u201c]|["\u201d]$/g, '').trim().slice(0, o.max ? o.max * 6 : 600) || null : null;
  } catch (e) { rest = performance.now() + (e && e.code === 'rate_limited' ? 60000 : 20000); return null; }
}
