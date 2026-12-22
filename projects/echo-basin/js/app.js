// Echo Basin Interactive in the browser: starts everything, and moves between the menu and the experiences.
import { $, Hud, Menu, clockText } from './hud.js';
import { Pages } from './pages.js';
import { CARDS, BUILDINGS, TOWN, U, RAD } from './config.js';

const S = { mode: 'boot', b: null, sel: null, card: 0, live: false, townPose: null, time: 0, paused: false, auto: 45, sound: false };
const step = (t, k) => { $('ldS').textContent = t; $('ldB').style.transform = `scaleX(${k})`; };
const pages = new Pages({ closed: () => { if (S.mode === 'page') backToMenu(); }, views: () => enter('hall-views') });
let W = null;                                              // the live world, once it is ready

const full = () => { const d = document; if (d.fullscreenElement) d.exitFullscreen?.(); else d.documentElement.requestFullscreen?.().catch(() => { $('mFull').textContent = 'Not available here'; }); };
const menu = new Menu(CARDS, { card: showCard, pick: (c) => enter(c.id), full });

function still(src, move = 'in') {                         // a picture behind the menu, always creeping one way
  const s = $('still'); if (!src) { s.classList.remove('on'); return; } if (S.stillSrc === src) { s.classList.add('on'); return; } S.stillSrc = src; const i = new Image();
  i.onload = () => { if (S.stillSrc !== src) return; const b = document.createElement('i'); b.className = move; b.style.backgroundImage = `url("${src}")`; if (!s.classList.contains('on')) s.replaceChildren(); s.append(b); s.classList.add('on'); setTimeout(() => { while (s.firstChild && s.firstChild !== b && s.contains(b)) s.firstChild.remove(); }, 1000); }; i.src = src;
}
function showCard(i, c, first) { S.card = i; clearInterval(S.poll); const live = W && c.cam && W.ready(c); if (!live && c.cam) S.poll = setInterval(() => { if (S.mode !== 'menu' || S.card !== i) clearInterval(S.poll); else if (W && W.ready(c)) showCard(i, c); }, 700);   // the still gives way to the live picture as soon as it is loaded
  if (live) { S.stillSrc = null; W.card(c, first); setTimeout(() => still(null), 60); } else { still(c.still || 'gallery/town.jpg', c.move); if (W) W.hold(true); } }

function backToMenu(i) { S.mode = 'menu'; document.body.dataset.mode = 'menu'; if (W) W.leave(); hudOff(); menu.show(i ?? S.card); }
function hudOff() { if (W) W.hud.show(false); else { $('hud').hidden = true; } }

async function enter(id) {
  const c = CARDS.find(k => k.id === id); if (['gallery', 'cinema', 'technical', 'extras'].includes(id)) { S.mode = 'page'; document.body.dataset.mode = 'page'; menu.hide(); if (W) W.hold(true); pages.show(id); return; }
  if (!W) { $('mGo').textContent = S.noGL ? 'Needs WebGL 2' : 'Still loading'; setTimeout(() => $('mGo').textContent = 'Select', 1800); return; }
  menu.hide(); S.stillSrc = null; document.body.dataset.mode = 'play'; W.enter(id, () => still(null));
}

addEventListener('keydown', e => { if (S.mode !== 'menu' || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (menu.key(k)) e.preventDefault(); });

async function boot() {
  const c = document.createElement('canvas'), gl = c.getContext('webgl2'); if (!gl) { S.noGL = true; $('load').classList.add('off'); setTimeout(() => $('load')?.remove(), 900); backToMenu(3); return; }
  step('Reading the terrain', .06); const { World } = await import('./world.js');
  W = await new World($('view'), S, { step, menu: () => backToMenu(), page: (id) => { S.mode = 'page'; W.leave(); hudOff(); pages.show(id); }, full, sheet: (s) => pages.view([{ src: `draw/${s[0]}.${s[3]}`, title: s[1], line: s[2], paper: s[3] === 'png' || s[0] === 'perspective-section' }], 0) }).load();
  window.__eb = W; step('Ready', 1); S.mode = 'menu'; document.body.dataset.mode = 'menu'; menu.show(0); W.start(); setTimeout(() => W.preload(), 2500); requestAnimationFrame(() => { $('load').classList.add('off'); setTimeout(() => $('load')?.remove(), 1000); window.__ready = true; });
}
boot().catch(e => { console.error(e); S.noGL = true; $('ldS').textContent = 'The live 3D could not start on this device. The pictures, films and drawings still work.'; setTimeout(() => { $('load').classList.add('off'); setTimeout(() => $('load').remove(), 900); W = null; backToMenu(3); }, 2600); });
