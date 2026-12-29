// Sliders, the large sheets and the glass capsule. The model itself is in js/main.js.
{
  const root = document.documentElement;
  document.querySelectorAll('.cmp input').forEach((r) => r.addEventListener('input', () => r.parentNode.style.setProperty('--p', r.value + '%')));
  document.querySelectorAll('#labels span').forEach((s) => { s.dataset.t = s.textContent; });
  const fill = () => root.style.setProperty('--at', Math.min(1, scrollY / Math.max(1, root.scrollHeight - innerHeight)).toFixed(4));
  addEventListener('scroll', fill, { passive: true }); addEventListener('resize', fill); fill();
  document.querySelectorAll('#index a').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const s = document.getElementById(a.dataset.to); scrollTo({ top: s.offsetTop + s.offsetHeight * .42, behavior: 'smooth' }); }));
  const box = document.getElementById('box'), img = box.querySelector('img'), x = box.querySelector('button'); let from = null;
  const close = () => { box.classList.remove('zoom'); box.hidden = true; root.style.overflow = ''; if (from) from.focus(); };
  document.querySelectorAll('.shot').forEach((b) => b.addEventListener('click', () => { from = b; img.src = b.dataset.full; img.alt = b.textContent; box.hidden = false; root.style.overflow = 'hidden'; x.focus(); }));
  x.addEventListener('click', close); box.addEventListener('click', (e) => { if (e.target === box) close(); }); addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) close(); });
  img.addEventListener('click', (e) => { const r = img.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; if (box.classList.toggle('zoom')) { const q = img.getBoundingClientRect(); box.scrollTo(q.width * fx - innerWidth / 2, q.height * fy - innerHeight / 2); } });
}
