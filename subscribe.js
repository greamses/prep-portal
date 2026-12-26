import { PLANS } from "/payment-manager.js";
import { auth } from "/firebase-init.js";
import { heroPaint } from "/utils/components/nav-icons.js";
import { watchProfile } from "/utils/data-service.js";

const PK = "pk_live_f4ddce00cea983792c801c129d875e64086d68da";

// ─── TUTOR PACKAGES ───────────────────────────────────────────
// Price is per hour. Each extra child beyond the first gets 5% off.
// The server charges from its own copy (server/lib/tutor-bookings.js
// PACKAGES) — change a price in both places.
const TUTOR_PACKAGES = [
  {
    id: "math-only",
    name: "Mathematics",
    tagline: "Maths only",
    ratePerHour: 8000,
    features: [
      "All maths topics covered",
      "Algebra, calculus & statistics",
      "WAEC, JAMB & Cambridge prep",
      "Session notes after every class",
    ],
  },
  {
    id: "math-science",
    name: "Maths + Science",
    tagline: "Maths & one Science",
    ratePerHour: 10000,
    features: [
      "Mathematics & one Science subject",
      "Physics, Chemistry or Biology",
      "WAEC, JAMB & Cambridge prep",
      "Session notes after every class",
    ],
  },
  {
    id: "math-english",
    name: "Maths + English",
    tagline: "Maths & English",
    ratePerHour: 12000,
    badge: "Popular",
    features: [
      "Mathematics & English Language",
      "Essay, comprehension & grammar",
      "WAEC & Cambridge prep",
      "Session notes after every class",
    ],
  },
  {
    id: "all-subjects",
    name: "All Subjects",
    tagline: "Maths · English · Science",
    ratePerHour: 15000,
    badge: "Complete",
    features: [
      "Mathematics, English & Science",
      "Full curriculum coverage",
      "Dedicated tutor assignment",
      "Weekly progress reports",
      "Parent updates included",
    ],
  },
];

// ─── HELPERS ────────────────────────────────────────────────
function fmt(n) {
  return n.toLocaleString("en-NG");
}

function loadSDK() {
  return new Promise((resolve) => {
    if (window.PaystackPop) return resolve();
    const s = document.createElement("script");
    s.src = "https://js.paystack.co/v1/inline.js";
    s.onload = resolve;
    document.head.appendChild(s);
  });
}

// POST to our own API as the signed-in user. Resolves to the JSON body, or
// throws an Error carrying the server's message.
async function postApi(path, body) {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in first.");
  const base = window.location.port === "5500" ? "http://127.0.0.1:5000" : "";
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify(body),
    credentials: "include",
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok || d.ok === false) throw new Error(d.error || "Something went wrong.");
  return d;
}

function showToast(msg, type = "info") {
  let el = document.getElementById("pm-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "pm-toast";
    el.className = "pm-toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = `pm-toast pm-toast--${type} pm-toast--show`;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("pm-toast--show"), 3500);
}

// ─── SVGs ────────────────────────────────────────────────────
const CHECK = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="12" cy="12" r="9.6" fill="var(--accent-success)"/><path d="M7.4 12.4l3 3 6.2-6.7" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ARROW = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g transform="rotate(90 12 12)"><rect x="10.6" y="9" width="2.8" height="12" rx="1.4" fill="var(--accent-secondary)"/><path d="M12 2.6 19.4 11H4.6z" fill="var(--accent-danger)"/></g></svg>`;
const BACK  = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="14" height="14"><g transform="rotate(270 12 12)"><rect x="10.6" y="9" width="2.8" height="12" rx="1.4" fill="var(--accent-secondary)"/><path d="M12 2.6 19.4 11H4.6z" fill="var(--accent-danger)"/></g></svg>`;
const LOCK  = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="13" height="13"><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" fill="none" stroke="var(--text-tertiary)" stroke-width="2.4" stroke-linecap="round"/><rect x="4" y="10.5" width="16" height="10.4" rx="2.6" fill="var(--accent-primary)"/><circle cx="12" cy="15" r="1.7" fill="#fff"/><rect x="11.2" y="15.6" width="1.6" height="2.6" rx="0.8" fill="#fff"/></svg>`;

// ─── STATE ───────────────────────────────────────────────────
let currentBilling  = "monthly";
let currentChildren = 1;
let currentSessions = 4;

// ─── PRICING HELPERS ─────────────────────────────────────────
function childRate(ratePerHour) {
  return Math.round(ratePerHour * 0.95);
}

function calcTotal(ratePerHour, sessions, children) {
  let total = ratePerHour * sessions;
  for (let i = 1; i < children; i++) total += childRate(ratePerHour) * sessions;
  return total;
}

// ─── THE PLAN THE READER IS ON ───────────────────────────────
// null: not known yet, or nobody is signed in. Otherwise an id of LADDER.
// The profile holds the plan's name as the server wrote it (payments.js PLAN).
const LADDER = ["free", ...Object.values(PLANS).map((p) => p.id)];
let myPlan = null;

function planOf(profile) {
  if (!profile?.isPremium) return "free";
  const name = (profile.planName || "").toLowerCase();
  return LADDER.slice(1).reverse().find((id) => name.includes(id)) || "pro";
}

function watchMyPlan() {
  let stop = null;
  auth.onAuthStateChanged((user) => {
    stop?.();
    stop = null;
    const set = (id) => {
      if (myPlan === id) return;
      myPlan = id;
      document.getElementById("spPlanGrid").innerHTML = buildPlanCards();
      wirePlanCards();
    };
    if (user) stop = watchProfile(user.uid, (profile) => set(planOf(profile)));
    else set(null);
  });
}

// What an account without a plan can do. The daily questions are the server's
// default (server/lib/access.js freeDailyQuestions); the tries are auth/sample.js.
const FREE = {
  id: "free",
  name: "Free",
  tagline: "Start here, no card needed",
  features: [
    "Chapter 1 of every workbook",
    "3 tries of each Premium page",
    "3 PrepBot questions a day",
    "Maths videos and articles",
  ],
};

/** The button at the foot of a plan: what this reader can do about it. */
function planButton(plan, look) {
  const mine = LADDER.indexOf(myPlan), here = LADDER.indexOf(plan.id);
  if (mine === here) return `<p class="sp-mine">${CHECK}<span>Your plan</span></p>`;
  if (mine > here) return `<p class="sp-mine sp-mine--in"><span>Included in your plan</span></p>`;
  if (plan.id === "free") return `<button class="sp-cta" data-join><span>Start free</span>${ARROW}</button>`;
  return `<button class="sp-cta${look}" data-checkout="${plan.id}">
          <span>Get ${plan.name}</span>${ARROW}
        </button>`;
}

function buildFreeCard() {
  return `
      <div class="sp-card">
        <span class="sp-badge sp-badge--ghost"></span>
        <div class="sp-card__paper">
        <div class="sp-card-head">
          <h3 class="sp-card-name">${FREE.name}</h3>
          <p class="sp-card-sub">${FREE.tagline}</p>
        </div>
        <div class="sp-price-block">
          <div class="sp-price-row"><span class="sp-currency">&#8358;</span><span class="sp-amount">0</span></div>
          <p class="sp-billing-note">for as long as you like</p>
        </div>
        <ul class="sp-features">${FREE.features.map((f) => `<li>${CHECK}${f}</li>`).join("")}</ul>
        ${planButton(FREE, "")}
        </div>
      </div>`;
}

// ─── PLAN CARD BUILDER ───────────────────────────────────────
function buildPlanCards() {
  return buildFreeCard() + Object.values(PLANS).map((plan) => {
    const b          = plan[currentBilling];
    const isPopular  = plan.badge === "Most Popular";
    const isEnterprise = plan.badge === "Enterprise";
    const isSaving   = currentBilling === "yearly" && b.saving;

    const badge = plan.badge
      ? `<span class="sp-badge ${isPopular ? "sp-badge--popular" : "sp-badge--enterprise"}">${plan.badge}</span>`
      : `<span class="sp-badge sp-badge--ghost"></span>`;

    return `
      <div class="sp-card${isPopular ? " sp-card--popular" : ""}${isEnterprise ? " sp-card--enterprise" : ""}">
        ${badge}
        <div class="sp-card__paper">
        <div class="sp-card-head">
          <h3 class="sp-card-name">${plan.name}</h3>
          <p class="sp-card-sub">${plan.tagline}</p>
        </div>
        <div class="sp-price-block">
          <div class="sp-price-row">
            <span class="sp-currency">&#8358;</span>
            <span class="sp-amount">${fmt(b.amount)}</span>
            ${isSaving ? `<span class="sp-saving">${b.saving}</span>` : ""}
          </div>
          <p class="sp-billing-note">${currentBilling === "yearly" ? `&#8358;${fmt(b.monthlyEq)}/mo &middot; billed annually` : "per month"}</p>
        </div>
        <ul class="sp-features">
          ${plan.features.map((f) => `<li>${CHECK}${f}</li>`).join("")}
        </ul>
        ${planButton(plan, isPopular ? " sp-cta--popular" : isEnterprise ? " sp-cta--enterprise" : "")}
        </div>
      </div>`;
  }).join("");
}

// ─── TUTOR CARD BUILDER ──────────────────────────────────────
function buildTutorCards() {
  return TUTOR_PACKAGES.map((pkg) => {
    const isPopular = pkg.badge === "Popular";
    const isComplete = pkg.badge === "Complete";
    const hasHighlight = isPopular || isComplete;

    const badge = pkg.badge
      ? `<span class="sp-badge ${isPopular ? "sp-badge--popular" : "sp-badge--enterprise"}">${pkg.badge}</span>`
      : `<span class="sp-badge sp-badge--ghost"></span>`;

    const extraNote = currentChildren > 1
      ? `<p class="sp-billing-note sp-billing-note--discount">Extra children: &#8358;${fmt(childRate(pkg.ratePerHour))}/hr &middot; 5% off each</p>`
      : `<p class="sp-billing-note">per hour &middot; one-to-one</p>`;

    return `
      <div class="sp-card${isPopular ? " sp-card--popular" : isComplete ? " sp-card--enterprise" : ""}">
        ${badge}
        <div class="sp-card__paper">
        <div class="sp-card-head">
          <h3 class="sp-card-name">${pkg.name}</h3>
          <p class="sp-card-sub">${pkg.tagline}</p>
        </div>
        <div class="sp-price-block">
          <div class="sp-price-row">
            <span class="sp-currency">&#8358;</span>
            <span class="sp-amount">${fmt(pkg.ratePerHour)}</span>
            <span class="sp-per-hour">/hr</span>
          </div>
          ${extraNote}
        </div>
        <ul class="sp-features">
          ${pkg.features.map((f) => `<li>${CHECK}${f}</li>`).join("")}
        </ul>
        <button class="sp-cta${isPopular ? " sp-cta--popular" : isComplete ? " sp-cta--enterprise" : ""}" data-tutor-checkout="${pkg.id}">
          <span>Book ${pkg.name}</span>${ARROW}
        </button>
        </div>
      </div>`;
  }).join("");
}

// ─── WIRE PLAN CARDS ────────────────────────────────────────
function wirePlanCards() {
  document.querySelectorAll("[data-checkout]").forEach((btn) => {
    btn.onclick = () => {
      window.PaymentPortal?.checkout(btn.dataset.checkout, currentBilling);
    };
  });
  const join = document.querySelector("[data-join]");
  if (join) join.onclick = () => window.openAuthModal?.("signup");
}

// ─── TUTOR CHECKOUT MODAL ────────────────────────────────────
const tpOverlay = document.getElementById("tp-overlay");
const tpBody    = document.getElementById("tp-body");

function openTutorCheckout(pkg) {
  const user = auth.currentUser;
  if (!user) {
    showToast("Sign in to book a session.", "error");
    window.openAuthModal?.("login");
    return;
  }
  currentSessions = 4;
  tpBody.innerHTML = buildTutorCheckout(pkg, user.email);
  tpOverlay.classList.add("pm-overlay--active");
  document.body.style.overflow = "hidden";

  document.getElementById("tp-back").onclick = closeTutorCheckout;

  document.querySelectorAll(".tp-session-btn").forEach((btn) => {
    btn.onclick = () => {
      currentSessions = parseInt(btn.dataset.sessions);
      document.querySelectorAll(".tp-session-btn").forEach((b) =>
        b.classList.toggle("tp-session-btn--active", b === btn)
      );
      refreshCheckoutTotals(pkg);
    };
  });

  document.getElementById("tp-pay-btn").onclick = () => chargeTutor(pkg);
}

function refreshCheckoutTotals(pkg) {
  const sessions  = currentSessions;
  const children  = currentChildren;
  document.querySelectorAll(".tp-child-row").forEach((row, i) => {
    const rate   = i === 0 ? pkg.ratePerHour : childRate(pkg.ratePerHour);
    const amount = rate * sessions;
    row.querySelector(".tp-child-sessions").textContent = `${sessions} × ₦${fmt(rate)}/hr`;
    row.querySelector(".tp-child-amount").textContent   = `₦${fmt(amount)}`;
  });
  const grandTotal = calcTotal(pkg.ratePerHour, sessions, children);
  document.getElementById("tp-grand-total").textContent = `₦${fmt(grandTotal)}`;
  const btn = document.getElementById("tp-pay-btn");
  if (btn) btn.querySelector("span").textContent = `Pay ₦${fmt(grandTotal)}`;
}

function closeTutorCheckout() {
  tpOverlay.classList.remove("pm-overlay--active");
  document.body.style.overflow = "";
}

document.getElementById("tp-close").onclick = closeTutorCheckout;
tpOverlay.onclick = (e) => { if (e.target === tpOverlay) closeTutorCheckout(); };
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && tpOverlay.classList.contains("pm-overlay--active")) {
    closeTutorCheckout();
  }
});

function buildTutorCheckout(pkg, email) {
  const sessions   = currentSessions;
  const children   = currentChildren;
  const grandTotal = calcTotal(pkg.ratePerHour, sessions, children);

  const sessionBtns = [4, 8, 12].map((n) =>
    `<button class="tp-session-btn${n === sessions ? " tp-session-btn--active" : ""}" data-sessions="${n}">${n}</button>`
  ).join("");

  const childRows = Array.from({ length: children }, (_, i) => {
    const rate   = i === 0 ? pkg.ratePerHour : childRate(pkg.ratePerHour);
    const amount = rate * sessions;
    const label  = children === 1
      ? "Per session"
      : i === 0 ? "Child 1 (full rate)" : `Child ${i + 1} (5% off)`;
    return `
      <div class="pm-breakdown-row tp-child-row">
        <span class="tp-child-label">${label}
          <span class="tp-child-sessions">${sessions} &times; &#8358;${fmt(rate)}/hr</span>
        </span>
        <strong class="tp-child-amount">&#8358;${fmt(amount)}</strong>
      </div>`;
  }).join("");

  const topbarTag = children > 1
    ? `<div class="pm-billing-tag pm-billing-tag--yearly">${children} children &middot; 5% off per extra</div>`
    : `<div class="pm-billing-tag pm-billing-tag--monthly">One-to-one</div>`;

  return `
    <div class="pm-checkout">
      <div class="pm-checkout-topbar">
        <button class="pm-back-btn" id="tp-back">${BACK} All packages</button>
        ${topbarTag}
      </div>

      <div class="pm-checkout-header">
        <p class="pm-eyebrow">Order summary</p>
        <div class="pm-checkout-plan-badge">
          <span class="pm-checkout-plan-name">${pkg.name}</span>
          ${pkg.badge ? `<span class="pm-badge pm-badge--popular">${pkg.badge}</span>` : ""}
        </div>
        <p class="pm-plan-tagline">${pkg.tagline} &middot; &#8358;${fmt(pkg.ratePerHour)}/hr</p>
      </div>

      <div class="tp-sessions-row">
        <span class="tp-sessions-label">Sessions per child</span>
        <div class="tp-session-picker">${sessionBtns}</div>
      </div>

      <div class="pm-breakdown">
        ${childRows}
        ${children > 1 ? `
        <div class="pm-breakdown-row pm-breakdown-saving">
          <span>Multi-child discount</span>
          <span class="pm-saving">5% per extra child</span>
        </div>` : ""}
        <div class="pm-breakdown-row pm-breakdown-total">
          <span>Total</span>
          <strong id="tp-grand-total">&#8358;${fmt(grandTotal)}</strong>
        </div>
      </div>

      <div class="pm-checkout-email">
        <span class="pm-checkout-email-label">Paying as</span>
        <span class="pm-checkout-email-value">${email}</span>
      </div>

      <button class="pm-pay-btn" id="tp-pay-btn">
        <span>Pay &#8358;${fmt(grandTotal)}</span>${ARROW}
      </button>

      <p class="pm-secure">
        ${LOCK} Secured by Paystack &middot; Sessions valid for 90 days from purchase
      </p>
    </div>`;
}

async function chargeTutor(pkg) {
  const user = auth.currentUser;
  if (!user) return;

  const sessions   = currentSessions;
  const children   = currentChildren;
  const total      = calcTotal(pkg.ratePerHour, sessions, children);

  const btn = document.getElementById("tp-pay-btn");
  const reset = () => {
    const b = document.getElementById("tp-pay-btn");
    if (b) { b.disabled = false; b.innerHTML = `<span>Pay &#8358;${fmt(total)}</span>${ARROW}`; }
  };
  if (btn) { btn.disabled = true; btn.innerHTML = `<span>Opening payment&hellip;</span>`; }

  /* The server prices the booking and hands back the reference to pay; the
     booking itself is written by the server once Paystack confirms the charge
     (here, or by the webhook if this tab is closed first). */
  let order;
  try {
    order = await postApi("/api/payments/tutor/order", { packageId: pkg.id, sessions, children });
  } catch (err) {
    showToast(err.message, "error");
    reset();
    return;
  }

  await loadSDK();

  let paid = false;
  const handler = window.PaystackPop.setup({
    key:      PK,
    email:    order.email || user.email,
    amount:   order.amountKobo,
    currency: "NGN",
    ref:      order.reference,
    metadata: {
      kind: order.kind,
      uid:  user.uid,
      custom_fields: [
        { display_name: "Package",  variable_name: "package",  value: pkg.name },
        { display_name: "Sessions", variable_name: "sessions", value: String(sessions) },
        { display_name: "Children", variable_name: "children", value: String(children) },
      ],
    },
    callback: (response) => {
      paid = true;
      const b = document.getElementById("tp-pay-btn");
      if (b) b.innerHTML = `<span>Payment received &mdash; confirming&hellip;</span>`;
      postApi("/api/payments/tutor/verify", { reference: response.reference })
        .then((r) => {
          closeTutorCheckout();
          const who = r.children > 1 ? `${r.children} children` : "1 child";
          showToast(`Booked! ${r.sessions} sessions × ${who} — ready to schedule.`, "success");
        })
        .catch(() => {
          showToast(`Payment received. Your sessions will appear shortly — quote ${response.reference} to support if they don't.`, "error");
          reset();
        });
    },
    onClose: () => { if (!paid) reset(); },
  });

  handler.openIframe();
}

// ─── PARTNER REFERRAL CODE ───────────────────────────────────
// A learner attaches a school's redeem code before subscribing; the server
// records it on their profile so the partner earns a commission on payment.
function injectRefStyles() {
  if (document.getElementById("sp-ref-styles")) return;
  const s = document.createElement("style");
  s.id = "sp-ref-styles";
  s.textContent = `
    .sp-ref { max-width: 460px; margin: 0 auto 1.4rem; padding: .9rem 1rem;
      border: var(--border-subtle, 1px solid rgba(42,39,35,.12)); border-radius: 0;
      background: var(--surface-primary, #fffdf8); box-shadow: var(--shadow-sm, 0 2px 5px rgba(42,39,35,.08)); }
    .sp-ref__label { display:block; font-family: var(--font-mono, monospace); font-size: .72rem;
      font-weight: 700; color: var(--ink, #2a2723); margin-bottom: .5rem; }
    .sp-ref__row { display:flex; gap:.5rem; }
    .sp-ref__input { flex:1 1 auto; padding:.55rem .7rem; border-radius:0; text-transform:uppercase;
      border: var(--border-subtle, 1px solid rgba(42,39,35,.14)); background: var(--surface-secondary,#f4f0e8);
      color: var(--ink,#2a2723); font-family: var(--font-mono, monospace); font-size:.8rem; letter-spacing:.08em; }
    .sp-ref__btn { padding:.55rem 1rem; border:none; border-radius:0; cursor:pointer; font-weight:700;
      font-family: var(--font-mono, monospace); font-size:.75rem; background: var(--accent-primary,#f4c95d);
      color: var(--text-on-accent,#2a2723); }
    .sp-ref__btn:disabled { opacity:.6; cursor:default; }
    .sp-ref__status { margin:.5rem 0 0; font-family: var(--font-mono, monospace); font-size:.68rem; min-height:1em; }
    .sp-ref__status--ok  { color: var(--accent-success,#6db58f); }
    .sp-ref__status--err { color: var(--accent-danger,#e07a5f); }`;
  document.head.appendChild(s);
}

async function applyReferral(code, statusEl, btn) {
  const user = auth.currentUser;
  if (!user) {
    showToast("Sign in first to add a school code.", "error");
    window.openAuthModal?.("login");
    return;
  }
  const c = String(code || "").trim().toUpperCase();
  if (!c) return;
  btn.disabled = true;
  try {
    const d = await postApi("/api/payments/apply-code", { code: c });
    statusEl.textContent = `Code ${d.code} applied — your referrer earns when you subscribe.`;
    statusEl.className = "sp-ref__status sp-ref__status--ok";
    try { localStorage.setItem("pp_ref_code", d.code); } catch (_) {}
  } catch (err) {
    statusEl.textContent = err.message === "Failed to fetch" ? "Network error — please try again." : err.message;
    statusEl.className = "sp-ref__status sp-ref__status--err";
  } finally {
    btn.disabled = false;
  }
}

function mountReferralBox() {
  const grid = document.getElementById("spPlanGrid");
  if (!grid || document.getElementById("sp-ref")) return;
  injectRefStyles();
  const box = document.createElement("div");
  box.id = "sp-ref";
  box.className = "sp-ref";
  box.innerHTML =
    '<label class="sp-ref__label" for="sp-ref-input">Have a school redeem code?</label>' +
    '<div class="sp-ref__row">' +
      '<input id="sp-ref-input" class="sp-ref__input" type="text" placeholder="e.g. LAGS7K2P" autocomplete="off" spellcheck="false" maxlength="16" />' +
      '<button id="sp-ref-apply" class="sp-ref__btn" type="button">Apply</button>' +
    '</div>' +
    '<p id="sp-ref-status" class="sp-ref__status"></p>';
  grid.parentNode.insertBefore(box, grid);
  const input = box.querySelector("#sp-ref-input");
  const btn = box.querySelector("#sp-ref-apply");
  const status = box.querySelector("#sp-ref-status");
  try { const saved = localStorage.getItem("pp_ref_code"); if (saved) input.value = saved; } catch (_) {}
  btn.onclick = () => applyReferral(input.value, status, btn);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") btn.click(); });
}

// ─── INIT ────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  const paint = document.querySelector(".sp-paint");
  if (paint) paint.innerHTML = heroPaint();

  document.getElementById("spPlanGrid").innerHTML  = buildPlanCards();
  document.getElementById("spTutorGrid").innerHTML = buildTutorCards();
  wirePlanCards();
  wireTutorCards();
  mountReferralBox();
  watchMyPlan();

  // Children counter
  const minusBtn = document.getElementById("spChildMinus");
  const plusBtn  = document.getElementById("spChildPlus");
  const countEl  = document.getElementById("spChildCount");
  const hintEl   = document.getElementById("spChildHint");

  function refreshChildrenUI() {
    countEl.textContent  = currentChildren;
    minusBtn.disabled    = currentChildren <= 1;
    const extra = currentChildren - 1;
    hintEl.textContent   = extra > 0
      ? `${extra} extra child${extra > 1 ? "ren" : ""} · 5% off each`
      : "";
    document.getElementById("spTutorGrid").innerHTML = buildTutorCards();
    wireTutorCards();
  }

  minusBtn.addEventListener("click", () => {
    if (currentChildren > 1) { currentChildren--; refreshChildrenUI(); }
  });
  plusBtn.addEventListener("click", () => {
    if (currentChildren < 10) { currentChildren++; refreshChildrenUI(); }
  });

  // Billing toggle
  document.getElementById("spBillingToggle").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-billing]");
    if (!btn) return;
    currentBilling = btn.dataset.billing;
    document.querySelectorAll(".sp-billing-btn").forEach((b) =>
      b.classList.toggle("sp-billing-btn--active", b.dataset.billing === currentBilling)
    );
    document.getElementById("spPlanGrid").innerHTML = buildPlanCards();
    wirePlanCards();
  });

  // Kind tabs switch between Platform Plans and Book a Tutor (plans show first).
  const kindtabs = document.querySelectorAll(".sp-kindtab[data-go]");
  const showKind = (which) => {
    if (which !== "plans" && which !== "tutor") return;
    document.querySelectorAll(".sp-section").forEach((s) =>
      s.classList.toggle("sp-section--hidden", s.id !== `sp-${which}`)
    );
    kindtabs.forEach((t) =>
      t.classList.toggle("sp-kindtab--active", t.dataset.go === which)
    );
  };
  kindtabs.forEach((tab) =>
    tab.addEventListener("click", () => showKind(tab.dataset.go))
  );

  // Deep link: /subscribe.html#plans or #tutor opens that kind directly.
  const hash = location.hash.replace("#", "");
  if (hash === "plans" || hash === "tutor") showKind(hash);
});

function wireTutorCards() {
  document.querySelectorAll("[data-tutor-checkout]").forEach((btn) => {
    btn.onclick = () => {
      const pkg = TUTOR_PACKAGES.find((p) => p.id === btn.dataset.tutorCheckout);
      if (pkg) openTutorCheckout(pkg);
    };
  });
}
