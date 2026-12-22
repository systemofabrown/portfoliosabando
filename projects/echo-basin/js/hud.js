// The in-game screen: clock, weather, menu, map, north arrow, Time & Weather panel, names over the buildings.
import * as THREE from 'three';
import { PRESETS } from './sky.js';
import { RAD } from './config.js';
const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const k in attrs) { if (k === 'on') for (const e in attrs.on) n.addEventListener(e, attrs.on[e]); else if (k in n && k !== 'list') n[k] = attrs[k]; else n.setAttribute(k, attrs[k]); } n.append(...kids.filter(k => k != null)); return n; };
export { $, el };
const MONTHS = 'January February March April May June July August September October November December'.split(' '), LEN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const clockText = (h) => { h = ((h % 24) + 24) % 24; let m = Math.floor(h * 60 + 1e-6), H = Math.floor(m / 60); m %= 60; return [((H + 11) % 12 + 1) + ':' + String(m).padStart(2, '0'), H < 12 ? 'AM' : 'PM']; };
// the pill's list: the ambient weather of the Unreal version
export const PILL = { Clear: 'CLEAR', Fair: 'FAIR', Cloudy: 'CLOUDY', Showers: 'RAIN', Thunderstorm: 'STORM', Flurries: 'FLURRIES', Snow: 'SNOW' };

export class Hud {
  constructor(sky, on) {
    this.sky = sky; this.on = on; this.last = ''; this.playing = true; this._weatherList(); this._panel(); this._menu();
    $('clock').onclick = $('twBtn').onclick = () => this.panel($('wxPanel').hidden);
    $('helpBtn').onclick = () => this.help($('help').hidden); $('backTown').onclick = () => on.back();
    $('map').addEventListener('click', e => { const r = $('map').getBoundingClientRect(); on.map((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); });
    addEventListener('pointerdown', e => { for (const [btn, box, f] of [['menuBtn', 'menuList', 'menu'], ['wxBtn', 'wxList', 'wlist'], ['helpBtn', 'help', 'help']]) if (!$(box).hidden && !$(box).contains(e.target) && !$(btn).contains(e.target)) this[f](false); }, true);
  }
  show(on) { const h = $('hud'); if (on) { h.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => h.classList.add('on'))); } else { h.classList.remove('on'); h.hidden = true; } $('tags').hidden = !on; }
  title(t, sub = '', logo = false) { $('title').textContent = t; this.st = sub; $('sub').textContent = sub; $('tlogo').hidden = !logo; }
  sub(t) { if (this.st !== t) { this.st = t; $('sub').textContent = t; } }
  // the switch between the ways through the walkthrough
  ways(list, pick) { this.wl = list; $('modes').replaceChildren(...list.map(([id, name, short]) => el('button', { ariaLabel: name, 'data-w': id, on: { click: (e) => { e.currentTarget.blur(); pick(id); } } }, el('span', { className: 'lg', textContent: name }), el('span', { className: 'sm', textContent: short }))), el('kbd', { textContent: 'V' })); }
  way(id) { for (const b of $('modes').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.w === id); $('touch').hidden = !(matchMedia('(pointer: coarse)').matches && (id === 'drone' || id === 'bird')); }
  waysOn(on) { $('modes').hidden = !on; if (!on) { $('touch').hidden = true; this.hint(''); } }
  // how to move, for a moment, under the switch
  hint(t) { if (this.ht === t) return; this.ht = t; const h = $('mhint'); if (t) { h.textContent = t; h.hidden = false; requestAnimationFrame(() => h.classList.add('on')); } else { h.classList.remove('on'); setTimeout(() => { if (!this.ht) h.hidden = true; }, 600); } }
  _toggle(btn, box, on) { $(box).hidden = !on; $(btn).setAttribute('aria-expanded', on); }
  menu(on) { this._toggle('menuBtn', 'menuList', on); } wlist(on) { this._toggle('wxBtn', 'wxList', on); } help(on) { this._toggle('helpBtn', 'help', on); }
  panel(on) { this._toggle('twBtn', 'wxPanel', on); if (on) this.sync(true); if (this.on.panel) this.on.panel(on); }
  setHelp(title, rows) { const h = $('help'); h.replaceChildren(el('h2', { textContent: title }), el('dl', {}, ...rows.flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })]))); }
  _menu() { $('menuBtn').onclick = () => this.menu($('menuList').hidden); }
  setMenu(items) { $('menuList').replaceChildren(...items.map(([t, f]) => el('button', { textContent: t, on: { click: () => { this.menu(false); f(); } } }))); }
  _weatherList() {
    $('wxBtn').onclick = () => this.wlist($('wxList').hidden);
    const pick = (name) => { this.wlist(false); this.sky.auto = !name; if (name) this.sky.setWeather(PILL[name], 6); this.on.weather(name); this.sync(true); };
    $('wxList').replaceChildren(el('button', { textContent: 'Auto', on: { click: () => pick(null) } }), ...Object.keys(PILL).map(n => el('button', { textContent: n, on: { click: () => pick(n) } })));
  }
  _panel() {
    const s = this.sky, P = $('wxPanel'), hours = el('input', { type: 'range', min: 0, max: 24, step: .02, id: 'inH', ariaLabel: 'Time of day' }), date = el('input', { type: 'range', min: 1, max: 366, step: 1, id: 'inD', ariaLabel: 'Date' });
    this.now = el('span', {}); this.dateT = el('h3', {}); this.play = el('button', { id: 'btPlay', on: { click: () => { this.playing = !this.playing; this.sync(true); } } });
    hours.oninput = () => { this.playing = false; s.hour = +hours.value % 24; this.sync(true); };
    date.oninput = () => { let d = +date.value, m = 0; while (d > LEN[m]) d -= LEN[m++]; s.month = m + 1; s.day = d; this.sync(true); };
    this.hours = hours; this.date = date; this.pre = {};
    const btn = (k, label) => this.pre[k] = el('button', { textContent: label, on: { click: () => { s.auto = false; s.setWeather(k, 3); this.on.weather(null, k); this.sync(true); } } });
    const names = { CLEAR: 'Clear', CLOUDY: 'Cloudy', OVERCAST: 'Overcast', RAIN: 'Rain', STORM: 'Storm', DUST: 'Dust', FLURRIES: 'Flurries', SNOW: 'Snow', BLIZZARD: 'Blizzard', 'RAINBOW AM': 'Rainbow AM', 'RAINBOW PM': 'Rainbow PM', FAIR: 'Fair' };
    this.names = names; this.sl = {};
    const slider = (key, label) => { const o = el('output', {}), i = el('input', { type: 'range', min: 0, max: 1, step: .01, id: 'in' + key, ariaLabel: label }); i.oninput = () => { s.auto = false; s.tweak(key, +i.value); if (key === 'clouds') s.tweak('over', Math.max(0, (+i.value - .6) * 1.6)); this.sync(true); }; this.sl[key] = [i, o]; return el('label', { className: 'sl' }, el('span', { textContent: label }), i, o); };
    P.replaceChildren(el('h2', {}, 'Time & Weather', el('button', { textContent: '\u00d7', ariaLabel: 'Close', on: { click: () => this.panel(false) } })), el('div', { className: 'now' }, this.now, this.play), hours, el('div', { className: 'ticks' }, ...['12 AM', '6 AM', 'Noon', '6 PM', '12 AM'].map(t => el('span', { textContent: t }))), this.dateT, date, el('h3', { textContent: 'Weather' }), el('div', { className: 'wxg' }, ...Object.keys(names).map(k => btn(k, names[k]))), el('div', { style: 'height:10px' }), slider('clouds', 'Clouds'), slider('rain', 'Rain'), slider('fog', 'Fog'), slider('wind', 'Wind'));
  }
  sync(force) {
    const s = this.sky, [t, a] = clockText(s.hour), key = t + a + s.kind + s.auto; if (!force && key === this.last) return; this.last = key;
    $('ck').textContent = t; $('ap').textContent = a; const cw = $('clock').offsetWidth; if (cw) document.body.style.setProperty('--ck', cw + 20 + 'px'); const nm = Object.keys(PILL).find(k => PILL[k] === s.kind) || this.names[s.kind] || s.kind; $('wxName').textContent = nm; $('wxAuto').textContent = s.auto ? 'auto' : '';
    if ($('wxPanel').hidden) return; this.now.textContent = t + ' ' + a; this.play.textContent = this.playing ? 'Pause' : 'Play'; this.play.setAttribute('aria-pressed', this.playing); if (document.activeElement !== this.hours || this.playing) this.hours.value = s.hour;
    let d = s.day; for (let i = 0; i < s.month - 1; i++) d += LEN[i]; this.date.value = d; this.dateT.textContent = 'Date: ' + MONTHS[s.month - 1] + ' ' + s.day;
    for (const k in this.pre) this.pre[k].setAttribute('aria-pressed', !s.auto && s.kind === k); for (const k in this.sl) { const v = s.w[k]; if (document.activeElement !== this.sl[k][0]) this.sl[k][0].value = v; this.sl[k][1].textContent = Math.round(v * 100) + '%'; }
  }
  // names over buildings
  tag(id, title, line, kind = '') { let t = document.getElementById('tag-' + id); if (!t) { t = el('div', { className: 'tag ' + kind, id: 'tag-' + id }, el('b', { textContent: title }), line ? el('i', { textContent: line }) : null); $('tags').append(t); } return t; }
  place(t, x, y, on) { t.classList.toggle('on', on); if (on) t.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; }
  prompt(title, line, buttons = [], list = false) { const p = $('prompt'); if (!title) { p.hidden = true; this.pk = ''; return; } const k = title + '|' + line + '|' + buttons.map(b => b[0]).join(); if (k === this.pk) return; this.pk = k; p.hidden = false; p.className = list ? 'list' : ''; p.style.pointerEvents = 'none'; p.replaceChildren(el('b', { textContent: title }), el('span', { textContent: line || '' }), buttons.length ? el('div', { className: 'row' }, ...buttons.map(([t, f, q]) => el('button', { textContent: t, className: q ? 'q' : '', style: 'pointer-events:auto', on: { click: f } }))) : ''); }
  // the north arrow: a small block arrow lying flat, seen from the camera
  dart(yaw, pitch) {
    const c = $('dart'), x = c.getContext('2d'), p = Math.min(-48, Math.max(-80, pitch)) * RAD, y = yaw * RAD, S = 34, H = .22; x.clearRect(0, 0, 96, 76);
    const V = [[0, -1], [.62, .85], [0, .48], [-.62, .85]], pr = (a, b, h) => { const X = a * -Math.sin(y) + b * Math.cos(y), D = a * Math.cos(y) + b * Math.sin(y); return [48 + X * S, 38 - (D * Math.sin(-p) + h * Math.cos(p)) * S]; };
    const F = [[[0, 1, 2], .98], [[0, 2, 3], .74]]; x.lineJoin = 'round';
    for (let i = 0; i < 4; i++) { const a = V[i], b = V[(i + 1) % 4], q = [pr(...a, 0), pr(...b, 0), pr(...b, H), pr(...a, H)]; x.fillStyle = 'rgba(150,146,140,.95)'; x.beginPath(); q.forEach((k, j) => j ? x.lineTo(...k) : x.moveTo(...k)); x.fill(); }
    for (const [f, l] of F) { x.fillStyle = `rgb(${247 * l | 0},${245 * l | 0},${241 * l | 0})`; x.beginPath(); f.forEach((i, j) => { const k = pr(...V[i], H); j ? x.lineTo(...k) : x.moveTo(...k); }); x.fill(); }
  }
  // the map: contours of the real site, north up, with the camera on it
  setMap(img, box, places) { this.img = img; this.box = box; this.places = places; }
  // the way the camera looks is up; the arrow above the map keeps pointing north
  map(o, here, movers = []) {                             // {x, z: middle, S: metres across, yaw, fov, cx, cz: the camera}
    const c = $('mapC'), x = c.getContext('2d'), W = c.width, B = this.box; if (!B) return; const r = (-90 - o.yaw) * RAD, C = Math.cos(r), N = Math.sin(r), k = W / o.S; this.view = { ...o, C, N };
    const at = (a, b) => { const dx = a - o.x, dz = b - o.z; return [W / 2 + (dx * C - dz * N) * k, W / 2 + (dx * N + dz * C) * k]; };
    x.clearRect(0, 0, W, W); if (this.img) { x.save(); x.translate(W / 2, W / 2); x.rotate(r); x.scale(k, k); x.globalAlpha = .95; x.imageSmoothingQuality = 'high'; x.drawImage(this.img, B[0] - o.x, B[1] - o.z, B[2], B[3]); x.restore(); }
    let [px, py] = at(o.cx, o.cz); px = Math.min(W - 26, Math.max(26, px)); py = Math.min(W - 26, Math.max(26, py)); const f = Math.min(o.fov, 80) * RAD / 2, R = W * .62, g = x.createRadialGradient(px, py, 4, px, py, R); g.addColorStop(0, 'rgba(233,200,177,.62)'); g.addColorStop(1, 'rgba(233,200,177,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(px, py); x.arc(px, py, R, -Math.PI / 2 - f, -Math.PI / 2 + f); x.fill();
    for (const m of movers) { const q = at(...m); x.fillStyle = '#e9c8b1'; x.beginPath(); x.arc(...q, 4, 0, 7); x.fill(); }
    for (const p of this.places) { const q = at(p.x, p.z), on = p.id === here; x.fillStyle = on ? '#e0523d' : '#f7f5f1'; x.beginPath(); x.arc(...q, on ? 9 : 6.5, 0, 7); x.fill(); }
    x.fillStyle = '#e9c8b1'; x.strokeStyle = '#0b0e0f'; x.lineWidth = 3; x.beginPath(); x.arc(px, py, 7, 0, 7); x.stroke(); x.fill();
  }
  mapToWorld(u, v) { const q = this.view; if (!q) return null; const a = (u - .5) * q.S, b = (v - .5) * q.S; return [q.x + a * q.C + b * q.N, q.z - a * q.N + b * q.C]; }
}

// The start menu: one card at a time, by keys, wheel, swipe or the arrows
export class Menu {
  constructor(cards, on) {
    this.cards = cards; this.on = on; this.i = 0; this.open = false; const m = $('menu'); let sx = null, wheel = 0;
    $('mPrev').onclick = () => this.go(this.i - 1); $('mNext').onclick = () => this.go(this.i + 1); $('mGo').onclick = () => this.pick(); $('mFull').onclick = () => on.full();
    $('mDots').replaceChildren(...cards.map((c, k) => el('button', { ariaLabel: c.title, on: { click: () => this.go(k) } })));
    m.addEventListener('pointerdown', e => { if (!e.target.closest('button')) sx = e.clientX; }); m.addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 46) this.go(this.i + (e.clientX < sx ? 1 : -1)); sx = null; });
    m.addEventListener('wheel', e => { const t = performance.now(); if (t - wheel < 650) return; const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX; if (Math.abs(d) > 8) { wheel = t; this.go(this.i + Math.sign(d)); } }, { passive: true });
  }
  show(i = this.i) { this.open = true; const m = $('menu'); m.hidden = false; m.classList.remove('out'); this.i = -1; this.go(i, true); }
  hide() { this.open = false; const m = $('menu'); m.classList.add('out'); setTimeout(() => { if (!this.open) m.hidden = true; }, 520); }
  go(i, first) {
    const n = this.cards.length; i = (i + n) % n; if (i === this.i) return; const dir = first ? 0 : ((i - this.i + n) % n) <= n / 2 ? 1 : -1; this.i = i; const c = this.cards[i], box = $('mCard'), put = () => { $('mTitle').textContent = c.title; $('mLine').textContent = c.line; $('mGo').textContent = c.go || 'Select'; };
    if (dir) { box.className = dir > 0 ? 'l' : 'r'; setTimeout(() => { put(); box.style.transition = 'none'; box.className = dir > 0 ? 'r' : 'l'; void box.offsetWidth; box.style.transition = ''; box.className = ''; }, 260); } else put();
    $('mNum').textContent = String(i + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0'); [...$('mDots').children].forEach((d, k) => d.setAttribute('aria-current', k === i)); this.on.card(i, c, first);
  }
  key(k) { if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'd' || k === 'PageDown') this.go(this.i + 1); else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'a' || k === 'PageUp') this.go(this.i - 1); else if (k >= '1' && k <= String(this.cards.length)) this.go(+k - 1); else if (k === 'Enter' && document.activeElement?.tagName !== 'BUTTON') this.pick(); else return false; return true; }
  pick() { this.on.pick(this.cards[this.i], this.i); }
}
