/**
 * Feature registry + access resolver — the ONE source of truth for gating.
 *
 * The admin Settings page (/admin/settings/) writes each feature's state to
 * config/site via POST /api/config; every gate on the site — client page guards,
 * inline gates AND the server routes (via server/lib/access.js, which imports
 * this same file) — resolves access through resolveAccess() below, so client and
 * server can never disagree on semantics.
 *
 * Each feature has one of three global states (WHO can use it):
 *   "off"     → hidden / blocked for everyone (including admins)
 *   "free"    → available to any signed-in user
 *   "premium" → available only to paying (isPremium) users  ← the default
 *
 * A feature may also declare `parts` (WHICH pieces are included) — boolean
 * sub-settings the admin can check all-or-some of (config/site.featureParts),
 * e.g. the individual games under "games-3d". An absent part entry = enabled.
 *
 * Per-user overrides live on users/{uid}.featureOverrides (admin-written only;
 * listed in firestore.rules protectedUserFields):
 *   { [featureId]: { access?: "grant"|"block", parts?: { [partId]: bool } } }
 * Resolution order: part-disabled → user block → user grant → global state.
 * A grant deliberately beats global "off" (private-beta: off for everyone,
 * granted to testers); a block beats everything, including global "free".
 *
 * ADDING A NEW FEATURE = one entry in FEATURES below. The admin Settings page,
 * the per-user override editor, /api/config validation and the server helper
 * all render/derive from this registry automatically. See docs/feature-flags.md.
 *
 * DEPENDENCY-FREE on purpose: no firebase, no bare import specifiers. That keeps
 * it safe to import from the self-contained premium-guard (which must not rely
 * on a host page's import map) and to dynamically import() from the CJS server.
 */

export const FEATURE_STATES = ["off", "free", "premium"];

// The catalogue of everything an admin can gate. `paths` lets the page-level
// premium-guard resolve which feature a URL belongs to; a part may carry its
// own `path` (e.g. each 3D game's folder) so a page can resolve to a sub-part.
// Inline-gated features (PrepBot, CBT written answers) have no paths and are
// looked up by id. `usesAiGenerate` marks features allowed to call
// POST /api/ai/generate (the server validates the claimed feature against it);
// `usesImageGen` does the same for POST /api/ai/image, which draws on
// Cloudflare's neuron allocation rather than the LLM token pool.
export const FEATURES = [
  {
    id: "virtual-lab",
    label: "Virtual Lab",
    desc: "The 3D chemistry lab, the Anatomy Atlas and MotorLab",
    group: "Learning Labs",
    default: "premium",
    paths: ["/virtual-lab"],
  },
  {
    // The bench and its practicals are free. PrepBot on it is the "prepbot"
    // feature's "bench" part; refills of its stock bottles are sold in packs
    // (server/lib/bench-refills.js).
    id: "chemistry-bench",
    label: "Chemistry Bench",
    desc: "The 2D bench and its practicals (PrepBot on it and bottle refills are gated separately)",
    group: "Learning Labs",
    default: "free",
    paths: ["/virtual-lab/chemistry-2d"],
  },
  {
    id: "theory",
    label: "Theory Practice",
    desc: "AI-graded long-form theory answers",
    group: "Learning Labs",
    default: "premium",
    paths: ["/theory-page"],
    usesAiGenerate: true,
  },
  {
    id: "writing",
    label: "Writing Trainer",
    desc: "Guided essay & composition coach",
    group: "Learning Labs",
    default: "premium",
    // "/w/" is the short task link (vercel.json rewrites /w/<code> to the same
    // page). It carries the trailing slash so it cannot also swallow /writing —
    // the longest matching prefix wins, but a bare "/w" would match every path
    // beginning with a w, and a page resolving to the wrong feature resolves to
    // the wrong admin switch.
    paths: ["/writing", "/w/"],
    usesAiGenerate: true,
  },
  {
    id: "activities",
    label: "Activities",
    desc: "Teacher-authored interactive activities",
    group: "Learning Labs",
    default: "premium",
    paths: ["/activity.html"],
    usesAiGenerate: true,
    parts: [
      { id: "author", label: "Authoring (teachers create & edit)" },
      { id: "attempt", label: "Attempting (students open & submit)" },
    ],
  },
  {
    id: "flashcards",
    label: "AI Flashcards",
    desc: "AI-printed spaced-repetition flashcard decks",
    group: "Learning Labs",
    default: "premium",
    paths: ["/flashcards"],
    usesAiGenerate: true,
    usesImageGen: true, // card illustrations
  },
  {
    id: "english-workbooks",
    label: "English Workbooks",
    desc: "The printable English workbooks: grammar, comprehension, writing, vocabulary, spelling",
    group: "Learning Labs",
    default: "premium",
    paths: ["/english/activity"],
    /* Turning one off here also stops it PRINTING: /api/workbooks/pass asks
       this same part before it clears a subscriber's pages
       (server/routes/workbooks.js). */
    parts: [
      { id: "grammar-workbook", label: "Grammar Workbook (printable — the jobs words do in a sentence)", path: "/english/activity/grammar-workbook" },
      { id: "comprehension-workbook", label: "Comprehension Workbook (printable — numbered passages, and the line each answer came from)", path: "/english/activity/comprehension-workbook" },
      { id: "writing-workbook", label: "Writing Workbook (printable — building a sentence, and punctuating it)", path: "/english/activity/writing-workbook" },
      { id: "vocabulary-workbook", label: "Vocabulary Workbook (printable — opposites made with a prefix)", path: "/english/activity/vocabulary-workbook" },
      { id: "spelling-workbook", label: "Spelling Workbook (printable — adding -ing and -ed)", path: "/english/activity/spelling-workbook" },
    ],
  },
  {
    id: "prep-math-activities",
    label: "Prep-Math Activities",
    desc: "Interactive math studios (Cartesian Art, fractions, angles…)",
    group: "Learning Labs",
    default: "premium",
    paths: ["/prep-math/activity"],
    parts: [
      { id: "algebra-moves", label: "Algebra Moves (name the move, the equation rearranges)", path: "/prep-math/activity/algebra-moves" },
      { id: "base-blocks", label: "Manipulatives (blocks, abacus, tiles, grids)", path: "/prep-math/activity/base-blocks" },
      { id: "cartesian-art", label: "Cartesian Art", path: "/prep-math/activity/cartesian-art" },
      { id: "equivalent-fractions", label: "Equivalent Fractions", path: "/prep-math/activity/equivalent-fractions" },
      /* The printable workbooks. Turning one off here also stops it
         printing: /api/workbooks/pass asks this same part before it clears a
         subscriber's pages (server/routes/workbooks.js). */
      { id: "maths-workbook", label: "Maths Workbook (printable — place value, words, sums, remainders, fractions, time, multiplying)", path: "/prep-math/activity/maths-workbook" },
      { id: "exam-maker", label: "Paper Test Builder (printable exam paper — multiple choice, subjective and theory questions written by hand or by the models, school header, colour print layout, maths and SVG diagrams)", path: "/prep-math/activity/exam-maker" },
      { id: "geometry-workbook", label: "Geometry Workbook (printable — lines and angles through to parts of a circle)", path: "/prep-math/activity/geometry-workbook" },
      { id: "algebra-workbook", label: "Algebra Workbook (printable — basic concepts, the bar model, the balance scale, the remainder theorem, properties and identities, functions, graphs, completing the square, simultaneous equations incl. Cramer and Gaussian elimination)", path: "/prep-math/activity/algebra-workbook" },
      { id: "statistics-workbook", label: "Statistics Workbook (printable — pictograms: sorting, tallies, keys, building one, problems)", path: "/prep-math/activity/statistics-workbook" },
      { id: "js-workbook", label: "JavaScript Workbook (printable — data types and variables, with an editor and a console that runs the programs)", path: "/prep-math/activity/js-workbook" },
      { id: "vedic-maths-workbook", label: "Mental Maths Workbook (printable — skill development or 5-second drills: complements, doubles, no-regrouping take-aways, × 11, vertically and crosswise, six squaring tricks, roots, ÷ 9, casting out nines, Trachtenberg)", path: "/prep-math/activity/vedic-maths-workbook" },
      { id: "word-problems-workbook", label: "Competition Word Problems (printable — ages, alligation and mixture, HCF and LCM, compound and squared ratios, algebraic fractions, systems, sequences, arrangements and selections, probability trees, percentages, remainders and cycles)", path: "/prep-math/activity/word-problems-workbook" },
      { id: "polygon-angles", label: "Polygon Angles", path: "/prep-math/activity/polygon-angles" },
      { id: "pythagoras", label: "Pythagoras (squares on the sides)", path: "/prep-math/activity/pythagoras" },
      { id: "surface-area", label: "Surface Area", path: "/prep-math/activity/surface-area" },
      { id: "circle-theorems", label: "Circle Theorems (drag the points, see why, find the angle)", path: "/prep-math/activity/circle-theorems" },
      { id: "transversals", label: "Transversals", path: "/prep-math/activity/transversals" },
      { id: "number-match", label: "Number Match (match every way of writing a number to the numeral)", path: "/prep-math/activity/number-match" },
      { id: "fruit-sums", label: "Fruit Sums (picture equations: each fruit is a number; letters on or off; four levels)", path: "/prep-math/activity/fruit-sums" },
      { id: "toy-shop", label: "The Prep Toy Shop (fill a basket, work out the bill, the discount, the tax and the change)", path: "/prep-math/activity/toy-shop" },
      { id: "card-tricks", label: "Card Tricks (a real pack on a table; 27 cards in base 3, Eleven, Any Number, The Final Three, The Odd One Out)", path: "/prep-math/activity/card-tricks" },
    ],
  },
  {
    id: "studios",
    label: "Block Studios",
    desc: "Building things out of blocks: writing in the Sentence Studio, a web page and a game in the Game Studio",
    group: "Learning Labs",
    default: "premium",
    /* No feature-level paths: the two studios live in different trees and the
       PARTS carry the paths. A feature path of the same length as its part's
       would win the longest-prefix match and hide which studio was asked for. */
    parts: [
      { id: "writeblock", label: "Sentence Studio (words → sentences → paragraphs → a whole composition)", path: "/writing/blocks" },
      { id: "game-studio", label: "Game Studio (HTML, CSS, JavaScript and Phaser, built out of blocks)", path: "/code/studio" },
    ],
  },
  {
    id: "games-3d",
    label: "3D Games",
    desc: "Immersive 3D practice games (Grand Chess, Free Throw, Speed Cube)",
    group: "Games",
    default: "premium",
    paths: [],
    parts: [
      { id: "chess", label: "Grand Chess", path: "/home/games/chess" },
      { id: "free-throw", label: "Free Throw", path: "/home/games/free-throw" },
      { id: "rubiks-cube", label: "Speed Cube", path: "/home/games/rubiks-cube" },
    ],
  },
  {
    // Being tested: "off" still lets the admin in, and whoever is granted it in the
    // Users panel. The page opens its own door (street/door.js) and stays shut otherwise.
    id: "street",
    label: "Tamarind Close",
    desc: "The 3D street and city. Off: only the admin, and people you grant it to",
    group: "Games",
    default: "off",
    paths: ["/street"],
  },
  {
    id: "street-grown",
    label: "Tamarind Close: adults' section",
    desc: "The adults' clothes shelves. Keep this off and grant it to adults one by one",
    group: "Games",
    default: "off",
    paths: [],
  },
  {
    id: "whiteboard",
    label: "PrepBoard",
    desc: "Live whiteboard tutor: PrepBot talks while it draws each step",
    group: "AI Assistant",
    // off = admin and granted users only, while it is being tried out
    default: "off",
    paths: ["/prepbot-board"],
    usesImageGen: true, // pictures PrepBot draws on the board (picture op)
  },
  {
    id: "prepbot",
    label: "PrepBot AI",
    desc: "AI study-assistant chat launcher",
    group: "AI Assistant",
    default: "premium",
    paths: [], // inline gate (prepbot.js) + server gate (/api/ai/chat, /api/tts)
    usesImageGen: true, // the avatar picker's "draw my character" tile
    parts: [
      { id: "chat", label: "Chat" },
      { id: "voice", label: "Voice (ElevenLabs read-aloud)" },
      { id: "images", label: "Character images (PrepBot draws your avatar)" },
      { id: "bench", label: "Chemistry Bench tutor (demonstrations, set-ups and help)" },
    ],
  },
  {
    id: "cbt-written",
    label: "CBT Written Answers",
    desc: "Short-answer & theory questions inside CBT quizzes",
    group: "CBT",
    default: "premium",
    paths: [], // inline gate (quiz-engine.js)
    parts: [
      { id: "short", label: "Short answers" },
      { id: "theory", label: "Theory (long-form)" },
    ],
  },
  {
    id: "classroom",
    label: "Classroom",
    desc: "Teacher classes: create a class & students join with a code",
    group: "Classroom",
    default: "premium",
    paths: [], // server gate (/api/classroom)
  },
  {
    id: "calendar",
    label: "Calendar",
    desc: "Site events calendar (viewing; editing stays admin-only)",
    group: "Classroom",
    default: "free",
    paths: [], // server gate (/api/calendar)
  },
];

const BY_ID = Object.fromEntries(FEATURES.map((f) => [f.id, f]));

/** Built-in default state for every feature (used before/without a fetch). */
export function defaultStates() {
  return Object.fromEntries(FEATURES.map((f) => [f.id, f.default]));
}

/**
 * Resolve which feature — and, when a part declares its own path, which part —
 * a pathname belongs to. Longest matching prefix wins across feature paths AND
 * part paths, so /home/games/rubiks-cube beats nothing else and yields
 * { featureId: "games-3d", partId: "rubiks-cube" }.
 */
export function featureAndPartForPath(pathname) {
  const p = String(pathname || "").toLowerCase();
  let best = { featureId: null, partId: null };
  let bestLen = -1;
  const consider = (pre, featureId, partId) => {
    const pl = String(pre).toLowerCase();
    if ((p === pl || p.startsWith(pl)) && pl.length > bestLen) {
      best = { featureId, partId };
      bestLen = pl.length;
    }
  };
  for (const f of FEATURES) {
    for (const pre of f.paths || []) consider(pre, f.id, null);
    for (const part of f.parts || []) {
      if (part.path) consider(part.path, f.id, part.id);
    }
  }
  return best;
}

/** Back-compat: just the feature id for a pathname (parts included). */
export function featureForPath(pathname) {
  return featureAndPartForPath(pathname).featureId;
}

/**
 * THE canonical access decision — pure data in, verdict out. Shared verbatim by
 * every client gate and by the server (server/lib/access.js), so the semantics
 * can never drift. All inputs are plain data; no I/O here.
 *
 * @param {object} q
 * @param {string}  q.featureId    registry feature id
 * @param {string}  [q.partId]     sub-part being used (omit for "the feature")
 * @param {string}  q.state        global "off"|"free"|"premium" for the feature
 * @param {object}  [q.globalParts]  config/site.featureParts[featureId]
 * @param {object}  [q.override]     users/{uid}.featureOverrides[featureId]
 * @param {boolean} q.isPremium    caller-computed (server treats ADMIN_EMAIL as premium)
 * @param {boolean} [q.isAdmin]    the site's admin: EVERY feature and part, whatever its state
 * @returns {{allowed: boolean, reason: string}}
 */
export function resolveAccess({ featureId, partId, state, globalParts, override, isPremium, isAdmin = false }) {
  void featureId; // part of the call signature for logging/symmetry; unused here
  /* 0. The admin always gets in — including to a feature switched "off" for
     everyone, which is how a new feature is tried out before it is opened. */
  if (isAdmin) return { allowed: true, reason: "admin" };
  // 1. Which parts apply: an override with a parts map defines them outright;
  //    a grant without parts means "all parts"; otherwise the global parts map
  //    (absent entry ⇒ enabled).
  const parts =
    override && override.parts ? override.parts
    : override && override.access === "grant" ? null // grant w/o parts = all
    : globalParts || null;
  if (partId && parts && parts[partId] === false) {
    return { allowed: false, reason: "part-disabled" };
  }
  // 2. Per-user block beats everything (incl. global free / grant).
  if (override && override.access === "block") {
    return { allowed: false, reason: "override-block" };
  }
  // 3. Per-user grant beats global state INCLUDING "off" — a deliberate, named
  //    exception the admin chose (enables private betas). Block already won above.
  if (override && override.access === "grant") {
    return { allowed: true, reason: "override-grant" };
  }
  // 4. Global three-state (unchanged semantics: off blocks admins too).
  if (state === "off") return { allowed: false, reason: "off" };
  if (state === "free") return { allowed: true, reason: "free" };
  return isPremium
    ? { allowed: true, reason: "premium" }
    : { allowed: false, reason: "premium-required" };
}

// Cache the admin's config briefly so navigating across gated pages / re-checking
// within a quiz doesn't hammer /api/config. A short TTL keeps a flag change from
// lingering. The verdict is not security-sensitive: the server enforces access
// on its own routes through the same registry.
let _cache = null;
let _cacheAt = 0;
const TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Fetch the feature config: every feature's current state merged over the
 * built-in defaults, plus the global parts map. Fails OPEN to defaults (feature
 * stays at its default state, all parts enabled) so a config/network blip never
 * hard-blocks a page.
 * @returns {Promise<{states: object, parts: object}>}
 */
export async function fetchFeatureConfig(apiBase = "") {
  if (_cache && Date.now() - _cacheAt < TTL) return _cache;
  const merged = { states: defaultStates(), parts: {} };
  try {
    const r = await fetch(`${apiBase}/api/config`, { cache: "no-store" });
    if (r.ok) {
      const d = await r.json();
      const f = (d && d.features) || {};
      for (const k in f) {
        if (k in merged.states && FEATURE_STATES.includes(f[k])) merged.states[k] = f[k];
      }
      const fp = (d && d.featureParts) || {};
      for (const k in fp) {
        if (k in BY_ID && fp[k] && typeof fp[k] === "object") merged.parts[k] = fp[k];
      }
      _cache = merged;
      _cacheAt = Date.now();
    }
  } catch (_) {
    /* fail open to defaults */
  }
  return merged;
}

/** Back-compat: map of featureId → state. */
export async function fetchFeatureStates(apiBase = "") {
  return (await fetchFeatureConfig(apiBase)).states;
}

/** State for a single feature id ("off" | "free" | "premium"). */
export async function getFeatureState(id, apiBase = "") {
  const states = await fetchFeatureStates(apiBase);
  return states[id] || (BY_ID[id] && BY_ID[id].default) || "premium";
}

/**
 * Convenience for client gates: resolve a feature/part for a user profile in
 * one call. `profile` is the users/{uid} doc data (or null) — supplies both
 * isPremium and featureOverrides.
 */
/** The site's admin account (the server reads the same from process.env.ADMIN_EMAIL). */
export const ADMIN_EMAIL = "eemadanyel@gmail.com";
/** Is this signed-in user the admin? (the email, or a profile marked role "admin") */
export const isAdminUser = ({ email, profile } = {}) =>
  (!!email && email === ADMIN_EMAIL) || (!!profile && (profile.email === ADMIN_EMAIL || profile.role === "admin"));

export async function resolveUserAccess({ featureId, partId, profile, email = null, apiBase = "" }) {
  const cfg = await fetchFeatureConfig(apiBase);
  const state = cfg.states[featureId] || (BY_ID[featureId] && BY_ID[featureId].default) || "premium";
  return resolveAccess({
    featureId,
    partId,
    state,
    globalParts: cfg.parts[featureId],
    override: profile && profile.featureOverrides && profile.featureOverrides[featureId],
    isPremium: !!(profile && profile.isPremium),
    isAdmin: isAdminUser({ email, profile }),
  });
}
