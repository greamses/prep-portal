// How strong is this machine? The graphics chip is asked for its name and then given a short piece of work to time. Strong ones, phones too, get the full picture.
// The answer is remembered. If the full picture turns out too much after all, the next visit starts with the lighter one.
const node = typeof document === 'undefined', UA = node ? '' : navigator.userAgent, KEY = 'tamarind-look', TRY = 'tamarind-trying';
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const HEADSET = /Oculus|Quest|Pico/i.test(UA), PHONE = !node && !HEADSET && (/Mobi|Android|iPhone|iPad/i.test(UA) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || ''));
// milliseconds for one round of a fixed sum over a million dots
function test() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('webgl', { powerPreference: 'high-performance', antialias: false, depth: false }); if (!g) return { chip: '', ms: 1e3 };
  const e = g.getExtension('WEBGL_debug_renderer_info'), chip = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); if (/swiftshader|llvmpipe|software|basic render/i.test(chip)) return { chip, ms: 1e3 };
  const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [g.FRAGMENT_SHADER, 'precision highp float;uniform float t;void main(){vec4 a=gl_FragCoord.xyxy*vec4(.001,.0013,.0017,.0011)+t,b=a.wzyx;for(int i=0;i<100;i++){a=a*b+.31;b=b*a.yzwx-.17;a=a*.93+b.zwxy;b=b*.11+a*.07;}gl_FragColor=fract(a+b);}']]) { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); g.attachShader(p, q); } g.linkProgram(p); g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'p'); g.vertexAttribPointer(g.getAttribLocation(p, 'p'), 2, g.FLOAT, false, 0, 0); const u = g.getUniformLocation(p, 't'), px = new Uint8Array(4);
  let ms = 1e3; const t0 = performance.now(); for (let i = 0; i < 40; i++) { const a = performance.now(); for (let k = 0; k < 2; k++) { g.uniform1f(u, i + k * .1); g.drawArrays(g.TRIANGLES, 0, 3); } g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const b = performance.now(); if (i) ms = Math.min(ms, (b - a) / 2); if (b - t0 > 220 && i > 1) break; } // the best of several: a chip needs a moment to wake
  const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return { chip, ms };
}
// chips that are known to be too small for it, whatever the clock says
const small = n => { let m; if (m = /Adreno\D*(\d{3})/i.exec(n)) return +m[1] < 650; if (m = /Mali-(T|G)(\d+)/i.exec(n)) return m[1].toUpperCase() === 'T' || +m[2] < 100 && +m[2] < 77 || +m[2] >= 300 && +m[2] < 700; return /PowerVR|Mali-4/i.test(n); };
export function judge({ chip, ms }, phone = PHONE) { return phone ? !small(chip) && ms < 8 : ms < 45; }
function look() {
  if (node) return 'full'; if (HEADSET) return 'light'; if (get(TRY)) { set(TRY, null); set(KEY, { look: 'light', why: 'stopped' }); return 'light'; }
  const was = get(KEY); if (was && was.look) return was.look; const r = test(), l = judge(r) ? 'full' : 'light'; set(KEY, { look: l, chip: r.chip, ms: Math.round(r.ms * 10) / 10 }); return l;
}
export const LOOK = look(), LITE = LOOK === 'light';
export const lighter = why => set(KEY, { look: 'light', why });
// a phone that runs out of room closes the page without a word: that is noticed the next time
if (PHONE && !LITE) { set(TRY, 1); const ok = () => set(TRY, null); addEventListener('pagehide', ok); setTimeout(ok, 90000); }
