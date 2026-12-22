// Gallery, Cinema, Technical Area and Extras, and the viewer for a single drawing or picture.
import { $, el } from './hud.js';
import { GALLERY, FEATURES, FILM, CLIPS, SHEETS, ABOUT } from './config.js';
import { clamp } from './sky.js';
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

export class Pages {
  constructor(on) { this.on = on; this.open = null; addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('viewer').hidden) this.unview(); else if (this.film) this.stop(); else if (this.open) this.close(); else return; e.stopPropagation(); } if (this.film && !/BUTTON|INPUT/.test(e.target.tagName) && e.key === ' ') { e.preventDefault(); this.film.paused ? this.film.play() : this.film.pause(); } if (!$('viewer').hidden && this.set) { if (e.key === 'ArrowRight') this.step(1); if (e.key === 'ArrowLeft') this.step(-1); } }); }
  _page(title, ...body) { const p = $('page'); p.replaceChildren(el('div', { className: 'pg' }, el('div', { className: 'pgh' }, el('h1', { id: 'pgT', textContent: title }), el('div', { className: 'logos' }, el('img', { src: 'logo/asu.webp', alt: 'Arizona State University' }), el('img', { src: 'logo/es.webp', alt: 'Erick Sabando' })), el('button', { className: 'btn x', id: 'pgX', textContent: 'Back to menu', on: { click: () => this.close() } })), ...body)); p.hidden = false; p.scrollTop = 0; $('pgX').focus({ preventScroll: true }); }
  show(id) { this.open = id; ({ gallery: () => this.gallery(), cinema: () => this.cinema(), technical: () => this.technical(), extras: () => this.extras() })[id](); }
  close() { this.stop(); this.unview(); $('page').hidden = true; $('page').replaceChildren(); this.open = null; this.on.closed(); }
  _shot(src, title, line, click, extra, wide) { return el('button', { className: wide ? 'wide' : '', on: { click } }, el('span', { className: 'im' }, el('img', { src, alt: title, loading: 'lazy', decoding: 'async' }), extra || null), el('b', { textContent: title }), line ? el('i', { textContent: line }) : null); }
  gallery() { const set = GALLERY.map(g => ({ src: `gallery/${g[0]}.jpg`, title: g[1], line: g[2] })); this._page('Gallery', el('div', { className: 'shots' }, ...GALLERY.map((g, i) => this._shot(`gallery/${g[0]}${i ? '-s' : ''}.jpg`, g[1], g[2], () => this.view(set, i), null, i === 0)))); }
  technical() {
    const set = SHEETS.map(s => ({ src: `draw/${s[0]}.${s[3]}`, title: s[1], line: s[2], paper: s[0].startsWith('plan') || s[0] === 'perspective-section' })); const live = el('div', { className: 'shots' }, this._shot('gallery/exploded.jpg', 'Live drawings of Serpentine Hall', 'Plans, sections, elevation, axonometric and exploded axonometric, cut through the model as you watch', () => { this.close(); this.on.views(); }, null, true));
    this._page('Technical Area', live, el('h2', { textContent: 'Sheets' }), el('div', { className: 'shots dr' }, ...SHEETS.map((s, i) => this._shot(`draw/${s[0]}-s.jpg`, s[1], s[2], () => this.view(set, i)))));
  }
  extras() { this._page('Extras', el('p', { className: 'lead', textContent: ABOUT.lead }), el('h2', { textContent: 'What makes it different' }), el('div', { className: 'cols' }, ...ABOUT.why.map(t => el('p', { textContent: t }))), el('h2', { textContent: 'Credits' }), el('table', { className: 'cred' }, el('tbody', {}, ...ABOUT.credits.map(([a, b]) => el('tr', {}, el('td', { textContent: a }), el('td', { textContent: b })))))); }
  cinema() {
    const all = FILM.map((f, i) => ({ f, i })), sec = FILM.reduce((s, f) => s + f[2], 0), len = (n) => el('span', { className: 'pl', textContent: mmss(n) });
    this._page('Cinema', el('div', { className: 'shots two' }, ...FEATURES.map((c, i) => this._shot(`film/${c[0]}.jpg`, c[1], c[2], () => this.play(FEATURES, i, false, true), len(c[3])))),
      el('h2', { textContent: 'Fly-throughs' }), el('div', { className: 'shots' }, this._shot('film/24-shot-20.jpg', 'All ' + FILM.length + ' shots, one after the other', 'Straight from the Unreal project', () => this.play(FILM, 0, true), len(sec)), ...all.map(({ f, i }) => this._shot(`film/${f[0]}.jpg`, f[1], '', () => this.play(FILM, i, false), len(f[2])))), el('h2', { textContent: 'Gondolas and weather' }), el('div', { className: 'shots' }, ...CLIPS.map((c, i) => this._shot(`film/${c[0]}.jpg`, c[1], '', () => this.play(CLIPS, i, false), len(c[2])))));
  }
  play(list, i, chain, sound) {
    if (list[i][4] && document.body.dataset.site) return this.tube(list[i]);      // on the website this film comes from YouTube
    this.stop(); const v = el('video', { playsInline: true, muted: !sound, preload: 'auto' }), t = el('b', {}), clock = el('span', { className: 't' }), bar = el('input', { type: 'range', min: 0, max: 1000, value: 0, id: 'filmBar', ariaLabel: 'Position' }), pp = el('button', { className: 'btn', textContent: 'Pause' });
    const mute = sound ? el('button', { className: 'btn', textContent: 'Mute', on: { click: () => { v.muted = !v.muted; mute.textContent = v.muted ? 'Unmute' : 'Mute'; } } }) : null;
    const load = () => { v.src = `film/${list[i][0]}.mp4`; v.poster = `film/${list[i][0]}.jpg`; t.textContent = list[i][1]; const q = v.play(); if (q) q.catch(() => { pp.textContent = 'Play'; }); }, go = (d) => { i = (i + d + list.length) % list.length; load(); };
    pp.onclick = () => v.paused ? v.play() : v.pause(); v.onplay = () => pp.textContent = 'Pause'; v.onpause = () => pp.textContent = 'Play'; v.onclick = () => pp.onclick(); v.ontimeupdate = () => { if (!v.duration) return; clock.textContent = mmss(v.currentTime) + ' / ' + mmss(v.duration); if (!this.seek) bar.value = v.currentTime / v.duration * 1000; }; v.onended = () => { if (chain && i < list.length - 1) go(1); else if (chain || sound) this.stop(); else { v.currentTime = 0; v.play(); } };
    bar.oninput = () => { this.seek = true; if (v.duration) v.currentTime = bar.value / 1000 * v.duration; }; bar.onchange = () => this.seek = false;
    this.filmBox = el('div', { className: 'film' }, v, el('div', { className: 'fbar' }, el('button', { className: 'btn', id: 'filmX', textContent: 'All films', on: { click: () => this.stop() } }), pp, el('button', { className: 'btn', textContent: 'Previous', on: { click: () => go(-1) } }), el('button', { className: 'btn', textContent: 'Next', on: { click: () => go(1) } }), ...(mute ? [mute] : []), bar, clock, t)); $('page').append(this.filmBox); this.film = v; load(); pp.focus({ preventScroll: true });
  }
  tube(c) {
    this.stop(); const f = el('iframe', { title: c[1], allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture', allowFullscreen: true, src: `https://www.youtube.com/embed/${c[4]}?autoplay=1&rel=0&playsinline=1` });
    this.filmBox = el('div', { className: 'film' }, f, el('div', { className: 'fbar' }, el('button', { className: 'btn', id: 'filmX', textContent: 'All films', on: { click: () => this.stop() } }), el('b', { textContent: c[1] }))); $('page').append(this.filmBox); this.film = { pause() { }, removeAttribute() { f.remove(); }, load() { } }; $('filmX').focus({ preventScroll: true });
  }
  stop() { if (!this.film) return; this.film.pause(); this.film.removeAttribute('src'); this.film.load(); this.filmBox.remove(); this.film = null; }
  // one picture or drawing: drag to move, wheel or pinch to zoom
  view(set, i) { this.set = set; this.i = i; this._view(); }
  step(d) { this.i = (this.i + d + this.set.length) % this.set.length; this._view(); }
  unview() { $('viewer').hidden = true; $('viewer').replaceChildren(); this.set = null; }
  _view() {
    const it = this.set[this.i], V = $('viewer'), img = el('img', { src: it.src, alt: it.title, draggable: false }), pan = el('div', { className: 'pan' }, img); V.className = it.paper ? 'paper' : ''; let s = 1, x = 0, y = 0, fit = 1; const P = new Map(); let pd = 0;
    const put = () => { img.style.transform = `translate(${x}px, ${y}px) scale(${s})`; }, home = () => { const W = innerWidth, H = innerHeight - 96, w = img.naturalWidth || 1600, h = img.naturalHeight || 900; fit = Math.min(W / w, H / h) * (it.paper ? .94 : 1); s = fit; x = (W - w * s) / 2; y = (H - h * s) / 2 + (it.paper ? 8 : 0); put(); }, zoom = (f, cx, cy) => { const n = clamp(s * f, fit * .8, Math.max(fit * 10, 3)); x = cx - (cx - x) * n / s; y = cy - (cy - y) * n / s; s = n; put(); };
    img.onload = home; if (img.complete && img.naturalWidth) home(); pan.onwheel = (e) => { e.preventDefault(); zoom(Math.exp(-clamp(e.deltaY, -200, 200) * .0016), e.clientX, e.clientY); }; pan.ondblclick = (e) => s > fit * 1.5 ? home() : zoom(3, e.clientX, e.clientY);
    pan.onpointerdown = (e) => { try { pan.setPointerCapture(e.pointerId); } catch { } P.set(e.pointerId, [e.clientX, e.clientY]); pd = 0; }; pan.onpointermove = (e) => { const q = P.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) { x += dx; y += dy; put(); } else { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) zoom(d / pd, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pd = d; x += dx / 2; y += dy / 2; put(); } }; pan.onpointerup = pan.onpointercancel = (e) => { P.delete(e.pointerId); pd = 0; };
    const b = (t, f, id) => el('button', { className: 'btn', textContent: t, id: id || '', on: { click: f } }), mid = () => [innerWidth / 2, innerHeight / 2 - 40];
    V.replaceChildren(pan, el('div', { className: 'bar2' }, el('div', {}, el('b', { textContent: it.title }), el('span', { textContent: it.line || '' })), ...(this.set.length > 1 ? [b('Previous', () => this.step(-1)), b('Next', () => this.step(1))] : []), b('Zoom in', () => zoom(1.6, ...mid())), b('Zoom out', () => zoom(.62, ...mid())), b('Close', () => this.unview(), 'vX'))); V.hidden = false; $('vX').focus({ preventScroll: true });
  }
}
