/**
 * Free PrepBot questions — a signed-in learner without a plan may ask PrepBot
 * a few questions a day (config/site.aiQuota.freeDailyQuestions, default 3).
 *
 * Premium learners never come here: routes/ai.js asks lib/access first, and
 * only a "premium-required" verdict falls back to this allowance. The count is
 * kept on the server, in `aiAllowance/{uid}` = { day: "YYYY-MM-DD", used }, so
 * the browser can neither grant itself more nor reset it. The day turns over at
 * midnight in Lagos (UTC+1, no daylight saving), which is when a Nigerian
 * learner expects "tomorrow" to start.
 */

const admin = require("firebase-admin");
const access = require("./access");

const DEFAULT_LIMIT = 3;

const db = () => admin.firestore();
const ref = (uid) => db().collection("aiAllowance").doc(uid);

/** Today's date in Lagos, as YYYY-MM-DD. */
function today(now = Date.now()) {
  return new Date(now + 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function limit() {
  try {
    const q = await access.getAiQuota();
    const n = Number(q && q.freeDailyQuestions);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : DEFAULT_LIMIT;
  } catch (_) {
    return DEFAULT_LIMIT;
  }
}

/** How many free questions are left today, without spending one. */
async function peek(uid) {
  const max = await limit();
  if (!uid) return { limit: max, used: 0, left: 0 };
  try {
    const snap = await ref(uid).get();
    const d = (snap.exists && snap.data()) || {};
    const used = d.day === today() ? Number(d.used) || 0 : 0;
    return { limit: max, used, left: Math.max(0, max - used) };
  } catch (_) {
    return { limit: max, used: 0, left: max };
  }
}

/**
 * Spend one free question. Resolves { ok, limit, used, left }: ok is false when
 * today's are gone. Atomic, so two tabs asking at once cannot both get the last.
 */
async function take(uid) {
  const max = await limit();
  if (!uid || max <= 0) return { ok: false, limit: max, used: 0, left: 0 };
  const day = today();
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref(uid));
    const d = (snap.exists && snap.data()) || {};
    const used = d.day === day ? Number(d.used) || 0 : 0;
    if (used >= max) return { ok: false, limit: max, used, left: 0 };
    tx.set(ref(uid), { day, used: used + 1, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
    return { ok: true, limit: max, used: used + 1, left: max - used - 1 };
  });
}

module.exports = { peek, take, today, DEFAULT_LIMIT };
