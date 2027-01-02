// Tamarind Close: a gated lane with a boutique, a toy shop, and a park behind the arch. Everything you see is worked out here, from formulas.
import './boutique/main.js';
import './toys/main.js';
import './park/main.js';
import './home/main.js';
import './beauty/main.js';
import './cars/main.js';
import { HOST, R } from './shared/host.js';
import './shared/turn.js';
import './shared/keys.js';
Object.defineProperty(window, 'shopTest', { get: () => window[HOST.now + 'Test'] }); window.street = { HOST, R };
HOST.opened.then(() => import('./shared/map.js')).then(m => m.startMap(HOST));
HOST.opened.then(() => import('./shared/record.js')).then(m => m.startRecorder(HOST, R));
