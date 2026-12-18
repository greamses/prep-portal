// ══════════════════════════════════════════════
//  grammar-check.js — fragments, run-ons and concord
//
//  Two layers, one verdict on the block:
//   1. RULES (instant, free): read the blocks the learner built.
//      A Clause block names its subject and its verb, so concord can
//      be checked without guessing which word is the subject.
//   2. AI (confirms): the finished sentence goes to the site's one AI
//      layer (grammar-check-ai.js → utils/ai-client.js) once the
//      learner stops editing. Answers are cached by sentence text.
//
//  Rules win where they speak; the AI fills in what rules can't see
//  (typed-in sentences, collective nouns, missing verbs).
//
//  Also home of the verb inflector the Verb block's tense uses.
// ══════════════════════════════════════════════
(function () {

  // ═══════════ WORD LISTS ═══════════
  // base: [past, past participle]
  const IRREGULAR = {
    be: ['was', 'been'], have: ['had', 'had'], do: ['did', 'done'], go: ['went', 'gone'],
    say: ['said', 'said'], make: ['made', 'made'], get: ['got', 'got'], know: ['knew', 'known'],
    think: ['thought', 'thought'], take: ['took', 'taken'], see: ['saw', 'seen'], come: ['came', 'come'],
    give: ['gave', 'given'], find: ['found', 'found'], tell: ['told', 'told'], become: ['became', 'become'],
    leave: ['left', 'left'], feel: ['felt', 'felt'], bring: ['brought', 'brought'], begin: ['began', 'begun'],
    keep: ['kept', 'kept'], hold: ['held', 'held'], write: ['wrote', 'written'], stand: ['stood', 'stood'],
    hear: ['heard', 'heard'], let: ['let', 'let'], mean: ['meant', 'meant'], set: ['set', 'set'],
    meet: ['met', 'met'], run: ['ran', 'run'], pay: ['paid', 'paid'], sit: ['sat', 'sat'],
    speak: ['spoke', 'spoken'], lie: ['lay', 'lain'], lead: ['led', 'led'], read: ['read', 'read'],
    grow: ['grew', 'grown'], lose: ['lost', 'lost'], fall: ['fell', 'fallen'], send: ['sent', 'sent'],
    build: ['built', 'built'], understand: ['understood', 'understood'], draw: ['drew', 'drawn'],
    break: ['broke', 'broken'], spend: ['spent', 'spent'], cut: ['cut', 'cut'], rise: ['rose', 'risen'],
    drive: ['drove', 'driven'], buy: ['bought', 'bought'], wear: ['wore', 'worn'], choose: ['chose', 'chosen'],
    eat: ['ate', 'eaten'], drink: ['drank', 'drunk'], sing: ['sang', 'sung'], swim: ['swam', 'swum'],
    fly: ['flew', 'flown'], forget: ['forgot', 'forgotten'], sleep: ['slept', 'slept'], teach: ['taught', 'taught'],
    catch: ['caught', 'caught'], fight: ['fought', 'fought'], throw: ['threw', 'thrown'], win: ['won', 'won'],
    sell: ['sold', 'sold'], put: ['put', 'put'], hit: ['hit', 'hit'], shut: ['shut', 'shut'],
    hurt: ['hurt', 'hurt'], cost: ['cost', 'cost'], ring: ['rang', 'rung'], steal: ['stole', 'stolen'],
    shake: ['shook', 'shaken'], wake: ['woke', 'woken'], ride: ['rode', 'ridden'], hide: ['hid', 'hidden'],
    bite: ['bit', 'bitten'], blow: ['blew', 'blown'], feed: ['fed', 'fed'], light: ['lit', 'lit'],
    jump: ['jumped', 'jumped'], beat: ['beat', 'beaten'], bend: ['bent', 'bent'], dig: ['dug', 'dug'],
    freeze: ['froze', 'frozen'], hang: ['hung', 'hung'], shoot: ['shot', 'shot'], shine: ['shone', 'shone'],
    sink: ['sank', 'sunk'], stick: ['stuck', 'stuck'], sweep: ['swept', 'swept'], swing: ['swung', 'swung'],
    tear: ['tore', 'torn'], weep: ['wept', 'wept'], forgive: ['forgave', 'forgiven'], show: ['showed', 'shown'],
    spread: ['spread', 'spread'], quit: ['quit', 'quit'], bleed: ['bled', 'bled'], creep: ['crept', 'crept'],
  };
  // every irregular past / participle → its base (also the -s forms of be/have/do/go)
  const TO_BASE = { is: 'be', am: 'be', are: 'be', were: 'be', being: 'be', has: 'have', does: 'do', goes: 'go' };
  Object.keys(IRREGULAR).forEach(b => IRREGULAR[b].forEach(f => { if (f !== b && !TO_BASE[f]) TO_BASE[f] = b; }));
  // past forms that are spelt like the base: cut, put, hit… (can't tell tense)
  const SAME_PAST = new Set(Object.keys(IRREGULAR).filter(b => IRREGULAR[b][0] === b));
  const PAST_FORMS = new Set(Object.values(IRREGULAR).map(v => v[0]));

  const MODALS = new Set(['will', 'would', 'can', 'could', 'shall', 'should', 'may', 'might', 'must', 'ought', 'need', 'dare', "won't", "can't", "couldn't", "wouldn't", "shouldn't", 'cannot']);
  const ADVERBS = new Set(['always', 'never', 'often', 'also', 'still', 'just', 'usually', 'sometimes', 'rarely', 'seldom', 'already', 'even', 'only', 'really', 'not', 'hardly', 'nearly', 'almost', 'ever', 'frequently', 'generally']);
  const S_BASES = new Set(['focus', 'bias', 'canvas', 'gas', 'bus', 'chorus', 'atlas', 'access', 'boss', 'guess', 'kiss', 'miss', 'pass', 'press', 'cross', 'dress', 'toss', 'bless', 'discuss', 'process', 'address', 'confess', 'possess', 'stress', 'express', 'impress', 'harass']);

  const ING_BASES = new Set(['sting', 'cling', 'fling', 'spring', 'string', 'wring', 'sling', 'bring', 'ring', 'sing', 'swing', 'king']);

  const SUBORDINATORS = ['because', 'although', 'though', 'even though', 'when', 'whenever', 'while', 'whilst', 'if', 'unless', 'since', 'after', 'before', 'until', 'till', 'as soon as', 'as long as', 'whereas', 'so that', 'once', 'wherever', 'whether', 'in order that', 'provided that', 'as if', 'as though'];

  const SINGULAR_S = new Set(['news', 'mathematics', 'physics', 'economics', 'politics', 'measles', 'mumps', 'athletics', 'civics', 'linguistics', 'ethics', 'gymnastics', 'phonetics', 'genetics', 'electronics', 'billiards', 'darts', 'draughts', 'checkers', 'rabies', 'diabetes']);
  const ALWAYS_PLURAL = new Set(['people', 'police', 'cattle', 'children', 'men', 'women', 'feet', 'teeth', 'mice', 'geese', 'oxen', 'scissors', 'trousers', 'pliers', 'tongs', 'shorts', 'jeans', 'pants', 'spectacles', 'clothes', 'goods', 'premises', 'riches', 'thanks', 'alms', 'criteria', 'phenomena', 'vermin', 'clergy', 'poultry', 'personnel', 'outskirts', 'surroundings', 'congratulations', 'wages', 'earnings', 'savings']);
  const UNCOUNTABLE = new Set(['information', 'furniture', 'equipment', 'luggage', 'baggage', 'advice', 'money', 'water', 'rice', 'bread', 'sugar', 'salt', 'homework', 'knowledge', 'traffic', 'weather', 'music', 'evidence', 'research', 'machinery', 'scenery', 'jewellery', 'jewelry', 'stationery', 'mail', 'garbage', 'rubbish', 'progress', 'news', 'food', 'blood', 'air', 'oil', 'milk', 'sand', 'dust', 'health', 'happiness', 'wealth', 'poverty', 'behaviour', 'behavior', 'vocabulary', 'grammar', 'slang', 'cutlery', 'clothing', 'footwear', 'software', 'hardware', 'luck', 'fun', 'bravery', 'courage', 'damage', 'staff']);
  const NO_PLURAL = { informations: 'information', furnitures: 'furniture', equipments: 'equipment', luggages: 'luggage', baggages: 'baggage', advices: 'advice', knowledges: 'knowledge', evidences: 'evidence', machineries: 'machinery', sceneries: 'scenery', stationeries: 'stationery', jewelleries: 'jewellery', vocabularies: 'vocabulary', cutleries: 'cutlery', behaviours: 'behaviour', progresses: 'progress', homeworks: 'homework', slangs: 'slang', offsprings: 'offspring', aircrafts: 'aircraft', equipmentss: 'equipment' };
  const COLLECTIVE = new Set(['committee', 'team', 'jury', 'family', 'government', 'audience', 'class', 'crew', 'band', 'board', 'club', 'council', 'crowd', 'group', 'public', 'army', 'panel', 'choir', 'herd', 'flock', 'parliament', 'senate', 'assembly', 'congregation', 'gang', 'majority', 'minority', 'orchestra', 'party', 'press', 'school', 'company', 'firm', 'department', 'faculty', 'management', 'union', 'association', 'community', 'society', 'cabinet', 'tribe', 'mob', 'squad', 'troop', 'fleet', 'navy', 'generation', 'population', 'electorate']);
  const BOTH_NUMBERS = new Set(['sheep', 'deer', 'fish', 'series', 'species', 'means', 'aircraft', 'offspring', 'data', 'media', 'swine', 'salmon', 'trout', 'headquarters', 'barracks', 'crossroads', 'gallows', 'works']);
  const S_SINGULAR_NOUNS = new Set(['bus', 'gas', 'lens', 'atlas', 'canvas', 'virus', 'campus', 'status', 'chorus', 'bonus', 'census', 'circus', 'genius', 'octopus', 'cactus', 'focus', 'apparatus', 'prospectus', 'syllabus', 'stimulus', 'thesis', 'crisis', 'analysis', 'basis', 'oasis', 'axis', 'tennis', 'iris', 'chaos', 'bias', 'yes', 'boss', 'glass', 'class', 'grass', 'dress', 'address', 'business', 'kindness', 'illness', 'process', 'success', 'access', 'princess', 'witness', 'mattress', 'compass', 'fortress', 'bliss', 'loss', 'moss', 'cross', 'press', 'chess', 'mess', 'guess', 'kiss', 'actress', 'hostess', 'goddess', 'waitress', 'christmas', 'lettuce']);

  const INDEF_SG = new Set(['everyone', 'everybody', 'everything', 'someone', 'somebody', 'something', 'anyone', 'anybody', 'anything', 'nobody', 'nothing', 'no one', 'one', 'each', 'either', 'neither', 'another', 'much', 'whoever', 'whatever', 'this', 'that']);
  const INDEF_PL = new Set(['both', 'few', 'many', 'several', 'others', 'these', 'those']);
  const DET_SG = new Set(['a', 'an', 'this', 'that', 'another', 'each', 'every', 'one', 'either', 'neither', 'much']);
  const DET_PL = new Set(['these', 'those', 'many', 'several', 'few', 'both', 'various', 'numerous', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'twenty', 'hundred', 'thousand', 'million']);
  const QUANTITY_OF = ['a lot of', 'lots of', 'plenty of', 'all of', 'some of', 'most of', 'half of', 'part of', 'the rest of', 'the majority of', 'a majority of', 'any of', 'none of', 'a third of', 'a quarter of', 'percent of', 'per cent of', 'the bulk of'];
  const NOT_SUBJECT_ADDERS = ['as well as', 'together with', 'along with', 'in addition to', 'accompanied by', 'including', 'besides', 'rather than', 'coupled with', 'no less than', 'and not', 'but not', 'like'];
  const SG_PAIRS = ['bread and butter', 'rice and beans', 'rice and stew', 'law and order', 'fish and chips', 'bacon and eggs', 'trial and error', 'the bread and butter', 'research and development', 'pounded yam and egusi', 'eba and soup'];
  const CUT_AFTER_HEAD = /\s(of|in|on|at|with|from|for|to|by|under|near|behind|beside|inside|outside|among|between|about|around|across|over|after|during|without|within|who|which|that|whose|whom|where)\s.*$/;

  // ═══════════ SMALL HELPERS ═══════════
  const norm = s => String(s || '').toLowerCase().replace(/[“”"]/g, '').replace(/[.,!?;:…]+/g, ' ').replace(/\s+/g, ' ').trim();
  const isVowel = c => 'aeiou'.includes(c);
  const startsWithAny = (t, list) => list.find(p => t === p || t.startsWith(p + ' '));
  const quote = s => `“${s}”`;

  // ═══════════ VERB FORMS ═══════════
  function base(word) {
    const w = String(word || '').toLowerCase();
    return TO_BASE[w] || w;
  }
  function doublesFinal(w) {
    // one vowel group then one consonant: stop, plan, sit (not visit, open, rain)
    return /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(w);
  }
  function sForm(b) {
    if (b === 'be') return 'is';
    if (b === 'have') return 'has';
    if (b === 'do') return 'does';
    if (b === 'go') return 'goes';
    if (/(s|sh|ch|x|z|o)$/.test(b)) return b + 'es';
    if (/[^aeiou]y$/.test(b)) return b.slice(0, -1) + 'ies';
    return b + 's';
  }
  function pastForm(b) {
    if (IRREGULAR[b]) return IRREGULAR[b][0];
    if (b.endsWith('e')) return b + 'd';
    if (/[^aeiou]y$/.test(b)) return b.slice(0, -1) + 'ied';
    if (doublesFinal(b)) return b + b.slice(-1) + 'ed';
    return b + 'ed';
  }
  function participle(b) {
    return IRREGULAR[b] ? IRREGULAR[b][1] : pastForm(b);
  }
  function ingForm(b) {
    if (b === 'be') return 'being';
    if (b.endsWith('ie')) return b.slice(0, -2) + 'ying';
    if (b.endsWith('e') && !/(ee|ye|oe)$/.test(b)) return b.slice(0, -1) + 'ing';
    if (doublesFinal(b)) return b + b.slice(-1) + 'ing';
    return b + 'ing';
  }
  const BE_PRESENT = { '1sg': 'am', '2': 'are', '3sg': 'is', pl: 'are' };
  const BE_PAST = { '1sg': 'was', '2': 'were', '3sg': 'was', pl: 'were' };

  /**
   * Write a verb in a tense for a subject. `text` is what the learner put in
   * the Verb block (base form expected: go, eat, play). Multi-word verbs
   * ("give up") change only their first word. `num` is '1sg' | '2' | '3sg' | 'pl'.
   */
  function inflect(text, tense, num) {
    const words = String(text || '').trim().split(/\s+/);
    if (!words[0]) return '';
    const lead = words[0];
    const rest = words.slice(1).join(' ');
    const b = base(lead);
    const n = num || '3sg';
    let out;
    switch (tense) {
      case 'present':
        out = b === 'be' ? BE_PRESENT[n] : (n === '3sg' ? sForm(b) : b);
        break;
      case 'past':
        out = b === 'be' ? BE_PAST[n] : pastForm(b);
        break;
      case 'future':
        out = 'will ' + b;
        break;
      case 'continuous':
        out = BE_PRESENT[n] + ' ' + ingForm(b);
        break;
      case 'past_continuous':
        out = BE_PAST[n] + ' ' + ingForm(b);
        break;
      case 'perfect':
        out = (n === '3sg' ? 'has' : 'have') + ' ' + participle(b);
        break;
      default:
        return String(text).trim();
    }
    // keep a capital if the learner typed one
    if (/^[A-Z]/.test(lead)) out = out.charAt(0).toUpperCase() + out.slice(1);
    return rest ? out + ' ' + rest : out;
  }

  // ═══════════ SUBJECT: singular or plural? ═══════════
  /**
   * → { num: '1sg'|'2'|'3sg'|'pl'|'coll'|null, rule, head, why }
   * num null = the rules can't tell (the AI will look).
   */
  function subjectInfo(raw) {
    const original = String(raw || '').trim();
    let t = norm(original);
    if (!t) return { num: null };
    const R = (num, rule, head, why) => ({ num, rule, head, why });

    // pronouns
    if (t === 'i') return R('1sg', 'Pronoun concord', 'I', '“I” takes am / was / have and the plain verb.');
    if (t === 'you') return R('2', 'Pronoun concord', 'you', '“You” always takes the plural form: are, were, have, go.');
    if (['he', 'she', 'it'].includes(t)) return R('3sg', 'Pronoun concord', t, `“${t}” is singular.`);
    if (['we', 'they'].includes(t)) return R('pl', 'Pronoun concord', t, `“${t}” is plural.`);

    // fixed pairs that name one thing
    if (SG_PAIRS.includes(t)) return R('3sg', 'One idea joined by “and”', t, `“${t}” names one thing, so it is singular.`);

    // either…or / neither…nor / not only…but also / plain or, nor → the nearer subject
    if (/\b(nor|or)\b/.test(t) || /^not only\b.*\bbut( also)?\b/.test(t)) {
      const parts = t.split(/\b(?:nor|or|but also|but)\b/);
      const near = parts[parts.length - 1].trim();
      if (near) {
        const inner = subjectInfo(near);
        if (inner.num && inner.num !== 'coll') {
          const num = inner.num === '1sg' ? '1sg' : inner.num;
          return R(num, 'Proximity concord', inner.head || near,
            `With either/neither…or/nor, the verb agrees with the subject NEARER to it: ${quote(near)}.`);
        }
      }
      return { num: null };
    }

    // "X as well as Y", "X together with Y" → X
    for (const adder of NOT_SUBJECT_ADDERS) {
      const i = t.indexOf(' ' + adder + ' ');
      if (i > 0) {
        const head = subjectInfo(t.slice(0, i));
        if (head.num && head.num !== 'coll') {
          return R(head.num, `Concord with “${adder}”`, head.head,
            `“${adder}” does not add to the subject. The verb follows ${quote(t.slice(0, i))}.`);
        }
        return head;
      }
    }

    // "one of the boys", "each of the girls", "neither of them"
    if (/^(one|each|every one|either|neither|not one) of\b/.test(t)) {
      const w = t.split(' of')[0];
      return R('3sg', w === 'one' || w === 'not one' ? '“One of the…”' : 'Each, every, either, neither',
        w, `The subject is ${quote(w)}, not the plural noun after “of”, so it is singular.`);
    }
    if (/^the number of\b/.test(t)) return R('3sg', '“The number of” / “A number of”', 'number', '“The number of…” is ONE number, so it is singular.');
    if (/^a (large |great |small )?number of\b/.test(t)) return R('pl', '“The number of” / “A number of”', 'number', '“A number of…” means “many”, so it is plural.');
    if (/^many a\b/.test(t)) return R('3sg', '“Many a…”', 'many a', '“Many a” is followed by a singular verb.');

    // "a lot of / some of / most of X" → X decides
    const q = QUANTITY_OF.find(p => t.startsWith(p + ' ') || t.includes(' ' + p + ' '));
    if (q) {
      const after = t.slice(t.indexOf(q) + q.length).trim();
      const inner = subjectInfo(after);
      if (inner.num && inner.num !== 'coll') {
        return R(inner.num === '1sg' ? '3sg' : inner.num, 'Quantity words', inner.head,
          `With ${quote(q)}, the verb follows the noun after it: ${quote(after)}.`);
      }
      return { num: null };
    }

    // "each/every X and Y" → singular; otherwise "and" makes plural
    if (/\band\b/.test(t)) {
      if (/^(each|every)\b/.test(t)) return R('3sg', 'Each, every, either, neither', t.split(' ')[0], '“Each” and “every” keep the subject singular, even with “and”.');
      return R('pl', 'Compound subject (“and”)', t, 'Two subjects joined by “and” make a plural subject.');
    }

    // indefinite pronouns alone
    if (INDEF_SG.has(t)) return R('3sg', 'Indefinite pronouns', t, `${quote(t)} is singular.`);
    if (INDEF_PL.has(t)) return R('pl', 'Indefinite pronouns', t, `${quote(t)} is plural.`);
    if (['all', 'some', 'most', 'none', 'any', 'more', 'half'].includes(t)) return { num: null };

    // noun phrase: find the head noun (cut "of the school", "who came", …)
    const np = t.replace(CUT_AFTER_HEAD, '').trim();
    const words = np.split(' ');
    const head = words[words.length - 1];
    const det = words.length > 1 ? words[0] : '';

    if (/^(each|every)$/.test(det)) return R('3sg', 'Each, every, either, neither', head, `“${det}” makes the subject singular.`);
    if (NO_PLURAL[head]) return R('3sg', 'Nouns with no plural', NO_PLURAL[head], `${quote(NO_PLURAL[head])} has no plural, so it is singular.`);
    if (SINGULAR_S.has(head)) return R('3sg', 'Singular nouns ending in -s', head, `${quote(head)} ends in -s but it is singular.`);
    if (ALWAYS_PLURAL.has(head)) return R('pl', 'Plural nouns', head, `${quote(head)} is plural.`);
    if (BOTH_NUMBERS.has(head)) return { num: null, head };
    if (COLLECTIVE.has(head)) return R('coll', 'Collective nouns', head, `${quote(head)} is a collective noun.`);
    if (UNCOUNTABLE.has(head)) return R('3sg', 'Uncountable nouns', head, `${quote(head)} is uncountable, so it is singular.`);
    if (DET_SG.has(det)) return R('3sg', 'Grammatical concord', head, `${quote(np)} is singular.`);
    if (DET_PL.has(det) || /^\d+$/.test(det) && det !== '1') return R('pl', 'Grammatical concord', head, `${quote(np)} is plural.`);

    // -s plurals (not boss, bus, crisis, a name like "James")
    if (/s$/.test(head) && !/(ss|us|is|ous)$/.test(head) && !S_SINGULAR_NOUNS.has(head)) {
      const lone = words.length === 1 && /^[A-Z]/.test(original);
      if (lone) return { num: null, head };
      return R('pl', 'Grammatical concord', head, `${quote(head)} is plural.`);
    }
    // -ing word as subject ("Swimming") or an ordinary singular noun
    return R('3sg', 'Grammatical concord', head, `${quote(head)} is singular.`);
  }

  // ═══════════ VERB: which form did the learner write? ═══════════
  /** → { form: 'sg'|'pl'|'am'|'neutral', lead, index, words } */
  function verbInfo(raw) {
    const words = String(raw || '').trim().split(/\s+/).filter(Boolean);
    let i = 0;
    while (i < words.length - 1 && (ADVERBS.has(words[i].toLowerCase()) || /ly$/i.test(words[i]))) i++;
    const lead = (words[i] || '').toLowerCase().replace(/[^a-z']/g, '');
    const out = form => ({ form, lead, index: i, words });
    if (!lead) return out('neutral');
    if (lead === 'am') return out('am');
    if (['is', 'was', 'has', 'does', "isn't", "wasn't", "hasn't", "doesn't"].includes(lead)) return out('sg');
    if (['are', 'were', 'have', 'do', "aren't", "weren't", "haven't", "don't"].includes(lead)) return out('pl');
    if (MODALS.has(lead)) return out('neutral');
    if (lead.endsWith('ed') || (PAST_FORMS.has(lead) && !IRREGULAR[lead]) || SAME_PAST.has(lead)) return out('neutral');
    if (lead.endsWith('ing') && !IRREGULAR[lead] && !ING_BASES.has(lead)) return out('neutral');
    if (/s$/.test(lead) && !S_BASES.has(lead) && !/ss$/.test(lead)) return out('sg');
    return out('pl'); // the plain form: go, eat, play
  }

  // what the lead verb should be for this subject (null = it already agrees)
  const AUX_FOR = {
    '3sg': { am: 'is', are: 'is', were: 'was', have: 'has', do: 'does', "aren't": "isn't", "weren't": "wasn't", "haven't": "hasn't", "don't": "doesn't" },
    pl: { am: 'are', is: 'are', was: 'were', has: 'have', does: 'do', "isn't": "aren't", "wasn't": "weren't", "hasn't": "haven't", "doesn't": "don't" },
    '1sg': { is: 'am', are: 'am', were: 'was', has: 'have', does: 'do', "isn't": 'am not', "aren't": 'am not', "weren't": "wasn't", "hasn't": "haven't", "doesn't": "don't" },
  };
  AUX_FOR['2'] = AUX_FOR.pl;

  function agreeLead(lead, num, conditional) {
    const v = lead.toLowerCase();
    if (conditional && v === 'were') return null; // "If I were you" (subjunctive)
    const aux = AUX_FOR[num] && AUX_FOR[num][v];
    if (aux) return aux;
    if (['be', 'am', 'is', 'are', 'was', 'were', 'has', 'have', 'does', 'do'].includes(v)) return null;
    const info = verbInfo(v);
    if (num === '3sg' && info.form === 'pl') return sForm(base(v));
    if ((num === 'pl' || num === '2' || num === '1sg') && info.form === 'sg') {
      // "goes" → "go", "plays" → "play", "cries" → "cry", "watches" → "watch"
      if (TO_BASE[v]) return TO_BASE[v];
      if (/ies$/.test(v)) return v.slice(0, -3) + 'y';
      if (/(sses|shes|ches|xes|zes|oes)$/.test(v)) return v.slice(0, -2);
      return v.slice(0, -1);
    }
    return null;
  }

  /**
   * Concord between a Clause block's subject and verb texts.
   * → null when they agree (or the rules can't tell), else
   *   { rule, message, fixLead, verbText, fixedVerb }
   */
  function concord(subjectText, verbText, opts = {}) {
    const s = subjectInfo(subjectText);
    const extra = [];
    const headWord = norm(subjectText).replace(CUT_AFTER_HEAD, '').split(' ').pop();
    if (NO_PLURAL[headWord]) {
      extra.push(`${quote(headWord)} has no plural. Write ${quote(NO_PLURAL[headWord])}.`);
    }
    if (!s.num || s.num === 'coll') {
      return extra.length ? { rule: 'Nouns with no plural', message: extra.join('\n') } : null;
    }
    const v = verbInfo(verbText);
    if (!v.lead || v.form === 'neutral') {
      return extra.length ? { rule: 'Nouns with no plural', message: extra.join('\n') } : null;
    }
    const fix = agreeLead(v.lead, s.num, opts.conditional);
    if (!fix) return extra.length ? { rule: 'Nouns with no plural', message: extra.join('\n') } : null;

    const words = v.words.slice();
    const keepCap = /^[A-Z]/.test(words[v.index]);
    words[v.index] = keepCap ? fix.charAt(0).toUpperCase() + fix.slice(1) : fix;
    const fixedVerb = words.join(' ');
    const number = s.num === 'pl' ? 'plural' : s.num === '2' ? 'you' : s.num === '1sg' ? '“I”' : 'singular';
    const lines = [
      `Concord · ${s.rule}`,
      s.why || '',
      `Subject ${quote(subjectText.trim())} is ${number}: write ${quote(fixedVerb)}, not ${quote(String(verbText).trim())}.`,
      ...extra,
    ].filter(Boolean);
    return { rule: s.rule, message: lines.join('\n'), fixLead: fix, verbText, fixedVerb };
  }

  // ═══════════ SENTENCE-LEVEL RULES ═══════════
  function chain(block, input) {
    const out = [];
    let c = block.getInputTargetBlock(input);
    while (c) { out.push(c); c = c.getNextBlock(); }
    return out;
  }
  function clauseComplete(c) {
    return c.type === 'eng_clause' && c.getInputTargetBlock('SUBJECT') && c.getInputTargetBlock('VERB');
  }

  /**
   * Rule checks for a Sentence block. → [{ kind: 'fragment'|'runon', message }]
   */
  function sentenceRules(block, text) {
    const found = [];
    const kids = chain(block, 'CONTENT');
    const clauses = kids.filter(k => k.type === 'eng_clause');
    const mains = clauses.filter(c => clauseComplete(c) && c.getFieldValue('TYPE') === 'independent');
    const hasOtherWords = kids.some(k => ['eng_free', 'eng_predicate', 'eng_phrase', 'eng_simile', 'eng_metaphor', 'eng_personification', 'eng_hyperbole', 'eng_idiom', 'eng_alliteration'].includes(k.type));
    const punct = block.getFieldValue('PUNCTUATION');

    // only dependent clauses, nothing to hang them on
    if (clauses.length && !mains.length && !hasOtherWords && clauses.every(clauseComplete)) {
      found.push({ kind: 'fragment', message: 'Fragment · dependent clause\nEvery clause here is dependent. A dependent clause cannot stand alone: add an INDEPENDENT clause, e.g. “…, we stayed indoors.”' });
    }

    // two main clauses back to back: run-on / comma splice
    for (let i = 0; i < kids.length; i++) {
      if (!(kids[i].type === 'eng_clause' && clauseComplete(kids[i]) && kids[i].getFieldValue('TYPE') === 'independent')) continue;
      let j = i + 1;
      const between = [];
      while (j < kids.length && kids[j].type !== 'eng_clause') { between.push(kids[j]); j++; }
      if (j >= kids.length) break;
      const next = kids[j];
      if (!(clauseComplete(next) && next.getFieldValue('TYPE') === 'independent')) continue;
      const joiners = between.filter(b => b.type === 'eng_conjunction' || (b.type === 'eng_punctuation' && [';', ':', '—', '-'].includes(b.getFieldValue('MARK'))));
      if (joiners.length) continue;
      const comma = between.some(b => b.type === 'eng_punctuation' && b.getFieldValue('MARK') === ',');
      found.push(comma
        ? { kind: 'runon', message: 'Comma splice\nTwo complete sentences are joined by only a comma. Use a full stop, a semicolon (;), or a comma + and/but/so.' }
        : { kind: 'runon', message: 'Run-on sentence\nTwo complete sentences run together with nothing between them. Add a full stop, a semicolon (;), or a joining word like and/but/so.' });
      break;
    }

    // typed text that opens with because/although/when… and never finishes
    if (!clauses.length && punct !== '?') {
      const t = norm(text);
      const sub = startsWithAny(t, SUBORDINATORS);
      if (sub && !/,/.test(text) && t.split(' ').length >= 2) {
        found.push({ kind: 'fragment', message: `Fragment · dependent clause\nIt starts with ${quote(sub)}, so it needs a main clause to finish the thought, e.g. “${cap(text.replace(/[.!?…]+$/, ''))}, …”` });
      }
    }
    return found;
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // ═══════════ AI CONFIRMATION (cached, debounced, rate-limited) ═══════════
  const cache = new Map();   // key → { status, result, at, waiters:Set }
  const timers = new Map();  // blockId → timeout
  const sent = [];           // timestamps of AI calls in the last minute
  const PER_MINUTE = 10;
  const IDLE_MS = 1500;

  function wordCount(t) { return norm(t).split(' ').filter(Boolean).length; }

  // The server says no for the learner, not for one sentence: not subscribed,
  // or this window's / month's tokens are used. Stop asking until it resets.
  let aiStop = null; // { premiumRequired?, allowanceUsed?, which?, resetAt?, until }
  function noteAIError(err) {
    if (!err) return;
    if (err.premiumRequired) aiStop = { premiumRequired: true, until: Infinity };
    else if (err.allowanceUsed) {
      const until = Number(err.resetAt) || Date.now() + 5 * 60 * 1000;
      aiStop = { allowanceUsed: true, which: err.which || 'window', resetAt: until, until };
    }
  }
  function stopped() {
    if (aiStop && Date.now() >= aiStop.until) aiStop = null;
    return aiStop;
  }
  function stopError() {
    const s = stopped();
    const e = new Error(s.premiumRequired ? 'The AI check is for subscribers.' : 'Your AI tokens are used up for now.');
    Object.assign(e, s);
    return e;
  }

  /**
   * The AI's verdict for this text if we have it; otherwise schedule a check
   * and return null. When the answer lands, the block's onchange runs again.
   */
  function aiVerdict(block, text) {
    if (!text || wordCount(text) < 2 || stopped()) return null;
    const key = norm(text);
    const c = cache.get(key);
    if (c && c.status === 'done') return c.result;
    if (c && c.status === 'pending') { c.waiters.add(waiterOf(block)); return null; }
    if (c && c.status === 'error' && Date.now() - c.at < 60000) return null;
    clearTimeout(timers.get(block.id));
    timers.set(block.id, setTimeout(() => fire(key, text, waiterOf(block)), IDLE_MS));
    return null;
  }
  function waiterOf(block) { return { ws: block.workspace, id: block.id }; }

  function fire(key, text, waiter) {
    if (typeof window.GrammarCheckAI !== 'function') return; // AI layer not loaded (or signed out)
    if (stopped()) return;
    const now = Date.now();
    while (sent.length && now - sent[0] > 60000) sent.shift();
    if (sent.length >= PER_MINUTE) { setTimeout(() => fire(key, text, waiter), 8000); return; }
    const existing = cache.get(key);
    if (existing && existing.status !== 'error') { if (waiter && existing.waiters) existing.waiters.add(waiter); return; }
    sent.push(now);
    const entry = { status: 'pending', result: null, at: now, waiters: new Set(waiter ? [waiter] : []) };
    cache.set(key, entry);
    entry.promise = window.GrammarCheckAI(text).then(result => {
      entry.status = 'done';
      entry.result = result;
    }).catch(err => {
      console.warn('[grammar-check] AI check failed:', err && err.message);
      noteAIError(err);
      entry.error = err;
      entry.status = 'error';
      entry.at = Date.now();
    }).finally(() => {
      entry.waiters.forEach(w => {
        if (!w) return;
        const b = w.ws && w.ws.getBlockById && w.ws.getBlockById(w.id);
        if (b && typeof b.onchange === 'function') b.onchange({ type: 'grammar_check' });
      });
      entry.waiters.clear();
      // the Preview shows the AI's word suggestions (sentence-marks.js)
      if (typeof updatePreview === 'function') try { updatePreview(); } catch (e) { /* panel not ready */ }
    });
  }

  function recheck(block, text) {
    cache.delete(norm(text));
    fire(norm(text), text, waiterOf(block));
  }

  // ═══════════ VERDICTS ON THE BLOCKS ═══════════
  function aiMessages(v, skip = {}) {
    if (!v) return [];
    const out = [];
    if (!skip.fragment && v.complete === false && v.fragment_kind && v.fragment_kind !== 'none') {
      out.push(`Fragment · ${v.fragment_kind}\n${v.reason || 'This is not a complete thought yet.'}`);
    }
    if (!skip.runon && v.run_on && v.run_on !== 'none') {
      out.push(`${v.run_on === 'comma splice' ? 'Comma splice' : 'Run-on sentence'}\n${v.run_on_reason || 'Two complete sentences are joined without a full stop, semicolon or joining word.'}`);
    }
    if (!skip.concord && v.concord_ok === false) {
      out.push(`Concord${v.concord_rule ? ' · ' + v.concord_rule : ''}\n${v.concord_reason || ''}`.trim());
    }
    if (out.length && v.fix) out.push(`Try: “${v.fix}”`);
    return out;
  }

  /** Sentence block: rules + AI, composed into one warning. */
  function sentenceWarnings(block) {
    const text = typeof blockToEngPlain === 'function' ? blockToEngPlain(block) : '';
    if (!text) return [];
    const rules = sentenceRules(block, text);
    const kids = chain(block, 'CONTENT');
    const hasFragmentBlock = kids.some(k => k.type === 'eng_fragment');
    const clauseConcord = kids.some(k => k.type === 'eng_clause' && k.__concord);
    const v = aiVerdict(block, text);
    const ai = aiMessages(v, {
      fragment: hasFragmentBlock || rules.some(r => r.kind === 'fragment'),
      runon: rules.some(r => r.kind === 'runon'),
      concord: clauseConcord,
    });
    return [...rules.map(r => r.message), ...ai];
  }

  /** Fragment block: confirm the learner's label, or say it's really a sentence. */
  function fragmentWarning(block, text) {
    const v = aiVerdict(block, text);
    const t = norm(text);
    const sub = startsWithAny(t, SUBORDINATORS);
    if (v && v.complete === true && v.fragment_kind === 'none' && !sub) {
      return `Check: this is a COMPLETE sentence, not a fragment.\n${v.reason || 'It has a subject and a verb and the thought is finished.'}\nUse a Clause block for it instead.`;
    }
    if (v && v.complete === false) {
      const lines = [`Confirmed fragment · ${v.fragment_kind || 'incomplete thought'}`, v.reason || ''];
      if (v.fix) lines.push(`Fixed: “${v.fix}”`);
      return lines.filter(Boolean).join('\n');
    }
    if (sub) {
      return `Fragment · dependent clause\nIt starts with ${quote(sub)}. Join it to a main clause to finish the thought.`;
    }
    return 'Fragments are incomplete thoughts and usually need to be joined to a full clause. Checking…';
  }

  /** Clause block: concord between its subject and verb. */
  function clauseConcord(block) {
    const subj = block.getInputTargetBlock('SUBJECT');
    const verb = block.getInputTargetBlock('VERB');
    if (!subj || !verb || typeof engValueText !== 'function') return null;
    // a verb in a chosen tense is written to agree already; check what was TYPED
    if (verb.type === 'eng_verb' && verb.getFieldValue('TENSE') !== 'typed') return null;
    const st = engValueText(subj);
    const vt = engValueText(verb);
    if (!st || !vt) return null;
    const type = block.getFieldValue('TYPE');
    return concord(st, vt, { conditional: type === 'conditional' });
  }

  /** Put the fixed verb into the block the learner typed it in. */
  function applyConcordFix(clause) {
    const result = clauseConcord(clause);
    if (!result || !result.fixLead) return false;
    const verb = clause.getInputTargetBlock('VERB');
    let leaf = verb && verb.getInputTargetBlock('WORDS');
    while (leaf && leaf.getField && !leaf.getField('TEXT')) {
      if (leaf.getFieldValue('MODE') === 'custom') leaf = leaf.getInputTargetBlock('CUSTOM_INPUT');
      else if (leaf.getInputTargetBlock('WORD')) leaf = leaf.getInputTargetBlock('WORD');
      else break;
    }
    Blockly.Events.setGroup(true);
    try {
      if (leaf && leaf.getField && leaf.getField('TEXT') && norm(leaf.getFieldValue('TEXT')) === norm(result.verbText)) {
        leaf.setFieldValue(result.fixedVerb, 'TEXT');
      } else if (verb && verb.type === 'eng_verb') {
        // a picked word (run, eat…): let the present tense write the agreeing form
        verb.setFieldValue('present', 'TENSE');
      } else {
        return false;
      }
    } finally {
      Blockly.Events.setGroup(false);
    }
    return true;
  }

  /** Number of a subject for the Verb block's tenses ('3sg' when unsure). */
  function numberFor(subjectText) {
    const s = subjectInfo(subjectText);
    if (!s.num || s.num === 'coll') return '3sg';
    return s.num;
  }

  /**
   * Ask now (the AI check panel): the same cache and the same 10-a-minute
   * limit as the checks on the blocks. Resolves with the verdict.
   */
  function checkNow(text, { force = false } = {}) {
    const key = norm(text);
    if (!key) return Promise.reject(new Error('Nothing to check yet.'));
    if (typeof window.GrammarCheckAI !== 'function') return Promise.reject(new Error('The AI check is not available. Are you signed in?'));
    if (stopped()) return Promise.reject(stopError());
    if (force) cache.delete(key);
    const c = cache.get(key);
    if (c && c.status === 'done') return Promise.resolve(c.result);
    if (c && c.status === 'pending' && c.promise) return c.promise.then(() => checkResult(key));
    const now = Date.now();
    while (sent.length && now - sent[0] > 60000) sent.shift();
    if (sent.length >= PER_MINUTE) return Promise.reject(new Error('That is a lot of checks in one minute. Wait a moment and try again.'));
    cache.delete(key);
    fire(key, text, null);
    const entry = cache.get(key);
    return entry && entry.promise ? entry.promise.then(() => checkResult(key)) : Promise.reject(new Error('The check could not start.'));
  }
  function checkResult(key) {
    const c = cache.get(key);
    if (c && c.status === 'done') return c.result;
    throw (c && c.error) || new Error('The AI check failed. Try again in a moment.');
  }

  /** The AI's answer for this text if it has already come back (never asks). */
  function cachedVerdict(text) {
    const c = cache.get(norm(text));
    return c && c.status === 'done' ? c.result : null;
  }

  window.GrammarCheck = {
    cachedVerdict, checkNow, noteAIError, stopped,
    inflect, numberFor, subjectInfo, verbInfo, concord,
    sentenceRules, sentenceWarnings, fragmentWarning, clauseConcord, applyConcordFix,
    aiVerdict, recheck,
  };
})();
