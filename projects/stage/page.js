// The large pictures, sliders, chapter links and the glass capsule. The clay stage itself is in stage.js.
{
  const root = document.documentElement;
  addEventListener('error', () => { if (!root.matches('.live,.pictures')) root.classList.add('pictures'); }); // an old browser that cannot read the model's code gets the pictures
  document.querySelectorAll('.cmp input').forEach((r) => r.addEventListener('input', () => r.parentNode.style.setProperty('--p', r.value + '%')));
  const fill = () => root.style.setProperty('--at', Math.min(1, scrollY / Math.max(1, root.scrollHeight - innerHeight)).toFixed(4));
  addEventListener('scroll', fill, { passive: true }); addEventListener('resize', fill); fill();
  // where the system has animations switched off the browser would jump from chapter to chapter, so this glides instead
  const less = matchMedia('(prefers-reduced-motion: reduce)'); let ride = 0;
  const glide = (to) => { const from = scrollY, T = Math.min(2400, 800 + Math.abs(to - from) / innerHeight * 170); let t0 = 0; const step = (t) => { t0 = t0 || t; const k = Math.min(1, (t - t0) / T), e = k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2; scrollTo(0, from + (to - from) * e); if (k < 1) ride = requestAnimationFrame(step); }; ride = requestAnimationFrame(step); };
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((n) => addEventListener(n, () => cancelAnimationFrame(ride), { passive: true }));
  const travel = window.travel = (top) => { if (less.matches && !root.classList.contains('paused')) glide(top); else scrollTo({ top, behavior: less.matches ? 'auto' : 'smooth' }); };
  document.querySelectorAll('a[data-to]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const s = document.querySelectorAll('[data-chapter]')[a.dataset.to], next = s.nextElementSibling, top = s.offsetTop + (s.offsetHeight - (next && next.matches('.rest') ? innerHeight : 0)) * (+s.dataset.stop || .42); if (a.hash.length > 1) try { history.replaceState(null, '', a.hash); } catch { /* the address stays as it is */ } travel(top); }));
  // films start in place, only when asked for
  document.querySelectorAll('.play[data-yt]').forEach((b) => b.addEventListener('click', () => { const f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0&playsinline=1`; f.title = b.getAttribute('aria-label').replace('Play ', ''); f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; b.replaceWith(f); f.focus(); }));
  const box = document.getElementById('box'), img = box.querySelector('img'), x = box.querySelector('button'); let from = null;
  const ring = { f: [], i: 0, x: null }, show = (i) => { const n = ring.f.length; if (!n) return; ring.i = ((i % n) + n) % n; img.src = ring.f[ring.i].src; };
  const close = () => { ring.f = []; box.classList.remove('zoom', 'ring'); box.hidden = true; root.style.overflow = ''; if (from) from.focus(); };
  document.querySelectorAll('button.shot').forEach((b) => b.addEventListener('click', () => { from = b; const t = b.dataset.turntable; if (t) { ring.f = Array.from({ length: +b.dataset.frames }, (_, i) => { const m = new Image(); m.src = `${t}/${String(i + 1).padStart(2, '0')}.jpg`; return m; }); show(0); box.classList.add('ring'); } else img.src = b.dataset.full; img.alt = b.dataset.alt || b.textContent.trim(); box.hidden = false; root.style.overflow = 'hidden'; x.focus(); }));
  x.addEventListener('click', close); box.addEventListener('click', (e) => { if (e.target === box) close(); }); addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) close(); });
  // the turntables: drag or scroll to spin
  img.addEventListener('pointerdown', (e) => { if (!ring.f.length) return; ring.x = e.clientX; ring.s = ring.i; img.setPointerCapture(e.pointerId); e.preventDefault(); }); img.addEventListener('pointermove', (e) => { if (ring.x !== null && ring.f.length) show(ring.s + Math.round((e.clientX - ring.x) / 12)); }); ['pointerup', 'pointercancel'].forEach((n) => img.addEventListener(n, () => { ring.x = null; }));
  box.addEventListener('wheel', (e) => { if (!ring.f.length) return; e.preventDefault(); show(ring.i + Math.sign(e.deltaY) * Math.max(1, Math.round(Math.abs(e.deltaY) / 60))); }, { passive: false });
  img.addEventListener('click', (e) => { if (ring.f.length) return; const r = img.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; if (box.classList.toggle('zoom')) { const q = img.getBoundingClientRect(); box.scrollTo(q.width * fx - innerWidth / 2, q.height * fy - innerHeight / 2); } });
}
