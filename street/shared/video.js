// Moving pictures on the television and the phone. YouTube plays inside, through its own player. The paid services do not let anyone show them
// inside another page, so those open by themselves, where you are signed in with your own subscription.
const up = id => 'UU' + id.slice(2);
export const CHANNELS = [['NASA', 'UCLA_DiR1FfKNvjuUpBHmylQ'], ['TED', 'UCAuUUnT6oDeKwE6v1NGQxug'], ['Kurzgesagt', 'UCsXVk37bltHxD1rDPwtNM8Q'], ['CrashCourse', 'UCX6b17PVsYBQ0ip5gyeme-Q'], ['National Geographic', 'UCpVm7bg6pXKo1Pr6k5kxG9A'], ['Khan Academy', 'UC4a-Gbdw7vOaccHmFo40b9g'], ['Channels Television', 'UCEXGDNclvmg6RW0vipJYsTQ'], ['FIFA', 'UCpcTrCXblq78GZrTUTLWeBw'], ['Mark Rober', 'UCY1kMZp36IQSyNx_9h4mpCg'], ['Veritasium', 'UCHnyfMqiRRG1u-2MsSQLbXA'], ['TED-Ed', 'UCsooa4yRKGN_zEE8iknghZA'], ['BBC Earth', 'UCwmZiChSryoWQCZMIQezgTg'], ['3Blue1Brown', 'UCYO_jab_esuFRV4b17AJtAw'], ['Premier League', 'UCG5qGWdu8nIRZqJ_GgDwQ-w']].map(([name, id]) => ({ name, list: up(id) }));
export const APPS = [['Netflix', 'https://www.netflix.com/browse', '#000', '#e50914', 'N'], ['Prime Video', 'https://www.primevideo.com/', '#0f79af', '#fff', 'prime'], ['Showmax', 'https://www.showmax.com/', '#14101f', '#ff4f8b', 'S'], ['Disney+', 'https://www.disneyplus.com/', '#0b2f6b', '#fff', 'D+'], ['YouTube', 'https://www.youtube.com/', '#fff', '#f00', '\u25b6']];
export const go = url => window.open(url, '_blank', 'noopener');
// any way a YouTube address is written, or the address of a film file
export function parse(s) { s = (s || '').trim(); let u; try { u = new URL(/^https?:/i.test(s) ? s : 'https://' + s); } catch { return null; } const h = u.hostname.replace(/^(www|m|music)\./, ''), ok = v => /^[\w-]{11}$/.test(v || ''), L = u.searchParams.get('list'), list = /^[\w-]{12,60}$/.test(L || '') ? L : null; let v = null;
  if (h === 'youtu.be') v = u.pathname.slice(1, 12); else if (h === 'youtube.com' || h === 'youtube-nocookie.com') v = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/) || [])[1]; else return u.protocol === 'https:' && /\.(mp4|webm|m4v)$/i.test(u.pathname) ? { name: 'Film', file: u.href } : null;
  return ok(v) ? { name: 'YouTube', id: v, list } : list ? { name: 'YouTube', list } : null; }
let shut = false; addEventListener('securitypolicyviolation', e => { if (/frame|child|media/.test(e.effectiveDirective || '') && /youtube/.test(e.blockedURI || '')) { shut = true; for (const p of alive) p.sorry(); } }); const alive = new Set();
export class Player {
  constructor(box) { this.box = box; this.loud = 60; }
  show(src) { this.off(); this.src = src; alive.add(this); if (shut && !src.file) return this.sorry(); let f;
    if (src.file) { f = document.createElement('video'); f.src = src.file; f.autoplay = f.controls = f.playsInline = true; f.volume = this.loud / 100; }
    else { const q = new URLSearchParams({ autoplay: 1, playsinline: 1, rel: 0, enablejsapi: 1 }); if (/^https?:/.test(location.origin)) q.set('origin', location.origin); if (src.list) q.set('list', src.list); f = document.createElement('iframe'); f.src = 'https://www.youtube-nocookie.com/embed/' + (src.id || 'videoseries') + '?' + q; f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.title = src.name; f.onload = () => setTimeout(() => this.volume(this.loud), 900); }
    this.f = f; this.playing = true; this.box.replaceChildren(f); }
  // where the page may not show YouTube, say so and offer the way to it
  sorry() { if (!this.src || this.src.file) return; const s = this.src, d = document.createElement('div'), b = document.createElement('button'); d.className = 'sorry'; d.textContent = 'YouTube cannot play inside this page. It plays on the website.'; b.type = 'button'; b.textContent = 'Open it here'; b.onclick = () => go(s.id ? 'https://www.youtube.com/watch?v=' + s.id : 'https://www.youtube.com/playlist?list=' + s.list); d.append(b); this.f = null; this.box.replaceChildren(d); }
  say(func, ...args) { if (this.f && this.f.contentWindow) this.f.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube-nocookie.com'); }
  volume(v) { this.loud = Math.min(100, Math.max(0, v)); if (this.f && this.f.tagName === 'VIDEO') this.f.volume = this.loud / 100; else this.say('setVolume', this.loud); }
  pause() { if (!this.f) return; this.playing = !this.playing; if (this.f.tagName === 'VIDEO') this.playing ? this.f.play() : this.f.pause(); else this.say(this.playing ? 'playVideo' : 'pauseVideo'); }
  next(d) { if (this.src && this.src.list) this.say(d > 0 ? 'nextVideo' : 'previousVideo'); }
  off() { alive.delete(this); this.src = this.f = null; this.box.replaceChildren(); }
}
