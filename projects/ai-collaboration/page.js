// Sliders, the large sheets and the glass capsule. The model itself is in js/main.js.
{
  const root = document.documentElement;
  addEventListener('error', () => { if (!root.matches('.live,.pictures')) root.classList.add('pictures'); }); // an old browser that cannot read the model's code gets the pictures
  document.querySelectorAll('.cmp input').forEach((r) => r.addEventListener('input', () => r.parentNode.style.setProperty('--p', r.value + '%')));
  document.querySelectorAll('#labels span').forEach((s) => { s.dataset.t = s.textContent; });
  const fill = () => root.style.setProperty('--at', Math.min(1, scrollY / Math.max(1, root.scrollHeight - innerHeight)).toFixed(4));
  addEventListener('scroll', fill, { passive: true }); addEventListener('resize', fill); fill();
  // where the system has animations switched off the browser would jump from chapter to chapter, so this glides instead
  const less = matchMedia('(prefers-reduced-motion: reduce)'); let ride = 0;
  const glide = (to) => { const from = scrollY, T = Math.min(2400, 800 + Math.abs(to - from) / innerHeight * 170); let t0 = 0; const step = (t) => { t0 = t0 || t; const k = Math.min(1, (t - t0) / T), e = k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2; scrollTo(0, from + (to - from) * e); if (k < 1) ride = requestAnimationFrame(step); }; ride = requestAnimationFrame(step); };
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((n) => addEventListener(n, () => cancelAnimationFrame(ride), { passive: true }));
  document.querySelectorAll('#index a').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const s = document.getElementById(a.dataset.to), top = s.offsetTop + s.offsetHeight * .42; if (less.matches && !root.classList.contains('paused')) glide(top); else scrollTo({ top, behavior: less.matches ? 'auto' : 'smooth' }); }));
  const box = document.getElementById('box'), img = box.querySelector('img'), x = box.querySelector('button'); let from = null;
  const close = () => { box.classList.remove('zoom'); box.hidden = true; root.style.overflow = ''; if (from) from.focus(); };
  document.querySelectorAll('.shot').forEach((b) => b.addEventListener('click', () => { from = b; img.src = b.dataset.full; img.alt = b.textContent; box.hidden = false; root.style.overflow = 'hidden'; x.focus(); }));
  x.addEventListener('click', close); box.addEventListener('click', (e) => { if (e.target === box) close(); }); addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) close(); });
  img.addEventListener('click', (e) => { const r = img.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; if (box.classList.toggle('zoom')) { const q = img.getBoundingClientRect(); box.scrollTo(q.width * fx - innerWidth / 2, q.height * fy - innerHeight / 2); } });
}
