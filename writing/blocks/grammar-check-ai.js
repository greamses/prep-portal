// ══════════════════════════════════════════════
//  grammar-check-ai.js — the prompt for Sentence Studio's grammar check.
//  The call itself goes through the site's one AI layer (utils/ai-client.js);
//  grammar-check.js decides WHEN to ask, caches answers and shows them.
// ══════════════════════════════════════════════
import { groqGenerate, groqText } from '/utils/ai-client.js';

const SYSTEM = `You check ONE English sentence written by a secondary-school student (Nigerian WAEC/NECO syllabus) for exactly three things: fragments, run-ons and concord. Ignore style, spelling, word choice, capitals and missing commas elsewhere.

Reply with JSON only:
{
 "complete": true|false,            // is it a complete sentence (a finished thought with a main clause)?
 "fragment_kind": "none"|"dependent clause"|"missing subject"|"missing verb"|"phrase",
 "run_on": "none"|"comma splice"|"fused",
 "run_on_reason": "",
 "concord_ok": true|false,
 "concord_rule": "",                // the rule broken, named as taught: e.g. "Grammatical concord", "Proximity concord", "Notional concord (collective nouns)", "Concord with 'as well as'", "Indefinite pronouns", "'One of the…'", "Each, every, either, neither", "Uncountable nouns", "Pronoun–antecedent concord"
 "concord_reason": "",
 "reason": "",                      // ONE short sentence a 12-year-old understands, about the main problem (or why it is complete)
 "fix": ""                          // the corrected sentence, changing as little as possible; "" if nothing is wrong
}

Rules:
- Commands are complete ("Close the door." — the subject "you" is understood). Short exclamations ("Wow!", "Good morning!") count as complete.
- A sentence starting with because/although/when/if/since/while… is a fragment UNLESS a main clause follows.
- "-ing" or "to…" phrases with no finite verb ("Running to school.") are fragments (missing verb).
- Collective nouns (team, committee, family, government…) may take a singular OR plural verb; only flag them when the sentence contradicts itself (e.g. "The team is… their…" is fine; "The jury are divided in its opinion" is not).
- Do not flag singular "they/their" after everyone/each student: it is accepted.
- With either/neither…or/nor the verb agrees with the nearer subject. "As well as", "together with", "along with" do not change the subject. "One of the…", "each", "every", "everyone", "the number of" are singular; "a number of" is plural.
- Keep "reason", "run_on_reason" and "concord_reason" under 25 words each. Quote the words you mean.`;

window.GrammarCheckAI = async function (sentence) {
  const data = await groqGenerate({
    system: SYSTEM,
    prompt: `Sentence: ${JSON.stringify(sentence)}`,
    json: true,
    temperature: 0,
    maxTokens: 400,
  });
  const raw = groqText(data);
  const v = JSON.parse(raw);
  // normalise, so the studio never has to guard against odd answers
  return {
    complete: v.complete !== false,
    fragment_kind: String(v.fragment_kind || 'none').toLowerCase(),
    run_on: String(v.run_on || 'none').toLowerCase(),
    run_on_reason: String(v.run_on_reason || ''),
    concord_ok: v.concord_ok !== false,
    concord_rule: String(v.concord_rule || ''),
    concord_reason: String(v.concord_reason || ''),
    reason: String(v.reason || ''),
    fix: String(v.fix || '').trim(),
  };
};

// ══════════════════════════════════════════════
//  Paragraph check — one paragraph (Paragraphs canvas) or a BATCH of a few
//  paragraphs at a time (Full Text), so a long composition never goes to
//  the model in one piece. ai-check-panel.js decides the batches.
// ══════════════════════════════════════════════
const PARA_SYSTEM = `You check paragraphs written by a secondary-school student (Nigerian WAEC/NECO syllabus). For EACH paragraph you are given, look at every sentence for exactly three problems: fragments, run-ons/comma splices, and concord (subject–verb and pronoun–antecedent). Ignore spelling, style and word choice. Then give ONE short note on the paragraph's structure: does it have a clear topic sentence, supporting sentences and a closing or linking sentence?

Reply with JSON only:
{"paragraphs":[{"n":1,"issues":[{"sentence":"the exact sentence, copied","kind":"fragment"|"run-on"|"comma splice"|"concord","rule":"rule name as taught, e.g. Proximity concord","reason":"under 20 words, simple","fix":"the corrected sentence"}],"note":"under 25 words"}]}

Rules: one entry per paragraph, numbered as given. "issues" is [] when a paragraph has none — never invent problems. Commands and short exclamations are complete sentences. Collective nouns may take a singular or plural verb. Do not flag singular "they/their" after everyone/each. Quote words you mean.`;

window.GrammarCheckAIParagraphs = async function (paragraphs) {
  const list = paragraphs.map((p, i) => `Paragraph ${i + 1}:\n${p}`).join('\n\n');
  const data = await groqGenerate({
    system: PARA_SYSTEM,
    prompt: list,
    json: true,
    temperature: 0,
    maxTokens: 1800,
  });
  const v = JSON.parse(groqText(data));
  const got = Array.isArray(v.paragraphs) ? v.paragraphs : [];
  return paragraphs.map((_, i) => {
    const r = got.find(x => Number(x.n) === i + 1) || got[i] || {};
    return {
      issues: (Array.isArray(r.issues) ? r.issues : []).map(x => ({
        sentence: String(x.sentence || ''),
        kind: String(x.kind || '').toLowerCase(),
        rule: String(x.rule || ''),
        reason: String(x.reason || ''),
        fix: String(x.fix || ''),
      })).filter(x => x.kind),
      note: String(r.note || ''),
    };
  });
};
