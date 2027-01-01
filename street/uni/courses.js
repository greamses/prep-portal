// The courses of each country, and what is taught in them. The words themselves are in nigeria.js, kenya.js and britain.js, fetched only when somebody studies there.
// How a unit is written:   @ KEY | name | what it is about | what it leads to      # title of a unit      > outcome; outcome; outcome
//   - Heading: what is taught     = worked example | its answer     * Term: meaning     ? question | answer     ! assignment     + what earns marks :: words that show it
import { CITY } from '../shared/city.js';
export const LANDS = {
  ng: { name: 'Nigeria', file: 'nigeria', L: [['LAW', 'Law', '#7a2f2a'], ['MED', 'Medicine and Surgery', '#b3342a'], ['PET', 'Petroleum Engineering', '#3a3340'], ['CSC', 'Computer Science', '#1f5f9a'], ['ACC', 'Accounting', '#2f6b4a'], ['AGR', 'Agriculture', '#5c7a24'], ['MCM', 'Mass Communication', '#a3541c']], marks: [[70, 'A'], [60, 'B'], [50, 'C'], [45, 'D'], [40, 'E'], [0, 'F']], pass: 40 },
  ke: { name: 'Kenya', file: 'kenya', L: [['WLD', 'Wildlife Conservation', '#6b5a1e'], ['NRG', 'Renewable Energy Engineering', '#2f6b8a'], ['TOU', 'Tourism and Hospitality', '#b5532e'], ['FTC', 'Financial Technology', '#2b7a4b'], ['PUB', 'Public Health', '#a8323f'], ['SPO', 'Sports Science', '#34559a'], ['GEO', 'Land Surveying and Mapping', '#5d4a7a']], marks: [[70, 'A'], [60, 'B'], [50, 'C'], [40, 'D'], [0, 'E']], pass: 40 },
  uk: { name: 'the United Kingdom', file: 'britain', L: [['ARC', 'Architecture', '#4a5560'], ['ECO', 'Economics', '#23507a'], ['LIT', 'English Literature', '#7a3a52'], ['HIS', 'History', '#7a5a24'], ['DAT', 'Data Science and AI', '#2c5f6b'], ['FLM', 'Film and Theatre', '#5b2f6b'], ['AER', 'Aerospace Engineering', '#2a47a8']], marks: [[70, 'First'], [60, '2:1'], [50, '2:2'], [40, 'Third'], [0, 'Fail']], pass: 40 } };
// the classes of the school, and what each country calls them
export const CLASSES = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'J1', 'J2', 'J3', 'S1', 'S2', 'S3'], CCOL = ['#c8452f', '#c9781e', '#a88a12', '#3f8a3c', '#1f7f86', '#2f6fc4'], className = (id, l = landOf()) => { const n = CLASSES.indexOf(id) + 1; return l === 'ke' ? 'Grade ' + n : l === 'uk' ? 'Year ' + n : n < 7 ? 'Primary ' + n : (id[0] === 'J' ? 'JSS ' : 'SS ') + id[1]; };
export const landOf = (k = CITY.key) => k === 'nairobi' ? 'ke' : k === 'london' ? 'uk' : 'ng', landWith = id => CLASSES.includes(id) ? landOf() : Object.keys(LANDS).find(l => LANDS[l].L.some(c => c[0] === id));
export const nameOf = id => CLASSES.includes(id) ? className(id) : LANDS[landWith(id)].L.find(c => c[0] === id)[1], colorOf = id => CLASSES.includes(id) ? CCOL[CLASSES.indexOf(id) % 6] : LANDS[landWith(id)].L.find(c => c[0] === id)[2];
// LAW 101 and LAW 102 in the first year, LAW 201 in the second
export const codeOf = (id, i) => `${id} ${Math.floor(i / 2) + 1}0${i % 2 + 1}`, grade = (land, n) => LANDS[land].marks.find(m => n >= m[0])[1];
const cut = (s, by = '|') => { const i = s.indexOf(by); return i < 0 ? [s.trim(), ''] : [s.slice(0, i).trim(), s.slice(i + by.length).trim()]; };
export function read(text) { const C = {}; let c = null, u = null; for (const row of text.split('\n')) { const k = row[0], s = row.slice(2).trim(); if (!s) continue;
    if (k === '@') { const [id, name, about, to] = s.split('|').map(q => q.trim()); c = C[id] = { id, name, about, to, units: [] }; }
    else if (k === '#') c.units.push(u = { id: c.id, i: c.units.length, code: codeOf(c.id, c.units.length), t: s, aims: [], parts: [], terms: [], points: [] });
    else if (k === '>') u.aims = s.split(';').map(q => q.trim()); else if (k === '-') u.parts.push(cut(s, ':')); else if (k === '=') u.ex = cut(s); else if (k === '*') u.terms.push(cut(s, ':')); else if (k === '?') u.ask = cut(s); else if (k === '!') u.task = s;
    else if (k === '+') { const [p, w] = cut(s, '::'); u.points.push({ p, keys: w.split(',').map(q => q.trim().toLowerCase()).filter(Boolean) }); } } return C; }
const got = {}; export const land = l => got[l] ||= import(`./${LANDS[l].file}.js`).then(m => read(m.default)).catch(e => { got[l] = null; throw e; }); let sch = null; export const classes = () => sch ||= import('./schools.js').then(m => { const C = read(m.default); for (const c of Object.values(C)) for (const u of c.units) [u.code, u.t] = cut(u.t, ':'); return C; }).catch(e => { sch = null; throw e; });
export const course = async id => CLASSES.includes(id) ? { ...(await classes())[id], name: className(id) } : (await land(landWith(id)))[id];
// sentences, for saying one after the other
export const sentences = s => s.replace(/([.!?])\s+(?=[A-Z'"\d(])/g, '$1\n').split('\n').map(q => q.trim()).filter(Boolean);
