// Tamarind Close: a gated lane with a boutique, a toy shop, and a park behind the arch. Everything you see is worked out here, from formulas.
import './boutique/main.js';
import './toys/main.js';
import './park/main.js';
import { HOST, R } from './shared/host.js';
{ const b = document.getElementById('tune'); b.addEventListener('click', () => { const on = HOST.music.muted; HOST.music.mute(!on); b.setAttribute('aria-pressed', on); }); }
Object.defineProperty(window, 'shopTest', { get: () => window[HOST.now + 'Test'] }); window.street = { HOST, R };
