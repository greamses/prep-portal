// Settles every garment on the rails, on the mannequins and on the four people once, and stores the folds, so that no phone has to do it while you wait.
import fs from 'fs'; import { ITEMS, BODIES, isSmall, byId } from '../boutique/catalog.js'; import * as C from '../boutique/cloth.js'; import { figures } from '../boutique/stock.js';
C.setDetail(.1); const H = C.hangerBody(BODIES.mid); for (const it of ITEMS) if (!isSmall(it.slot)) C.buildGarment(it, 0, null, H, { shelf: true });
for (const f of figures) if (f.wear.length) { const m = new C.Mannequin(f.body, 0, f.style); for (const w of f.wear) m.put(...w); m.render(); }
const own = { mid: ['tee', 'jean', 'sneak'], broad: ['tee', 'jean', 'sneak'], girl: ['ktee', 'kjean', 'sneak'], boy: ['ktee', 'kjean', 'sneak'] };
for (const body in own) { const m = new C.Mannequin(body, 2, 0); for (const id of own[body]) m.put(id, 0, C.bestSize(byId[id], m.m)); m.render(); }
fs.writeFileSync(new URL('../boutique/assets/folds.bin', import.meta.url), C.savedFolds()); console.log(C.savedFolds().length);
