// TFT Guides – swipe mellem setups
const $ = s => document.querySelector(s);
const track = $('#track'), titleEl = $('#title'), countEl = $('#count');
const list = $('#list'), grid = $('#grid'), q = $('#q');
const zoom = $('#zoom'), zimg = $('#zoom img'), modeBtn = $('#modeBtn');
const DEFAULT_SPLIT = 0.49;

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let setups = [], idx = 0, lockUntil = 0;

// Visning i liggende format: delt (tavle | items) eller hele billedet
function setSplit(on) {
  document.body.classList.toggle('split', on);
  modeBtn.textContent = on ? 'Hel' : 'Delt';
  store.set('tft.split', on ? '1' : '0');
  lock(); requestAnimationFrame(() => { track.scrollLeft = idx * track.clientWidth; });
}
modeBtn.onclick = () => setSplit(!document.body.classList.contains('split'));
setSplit(store.get('tft.split') !== '0');

async function load() {
  try {
    const r = await fetch('setups.json');
    setups = await r.json();
  } catch (e) { setups = []; }
  render(store.get('tft.last'));
}

function render(keepId) {
  if (!setups.length) {
    track.innerHTML = '<div class="empty">Ingen setups endnu</div>';
    titleEl.textContent = 'TFT Guides'; countEl.textContent = '';
    return;
  }
  track.innerHTML = setups.map((s, i) => `
    <section class="slide" data-i="${i}">
      <img class="full" src="${esc(s.image)}" alt="${esc(s.title)}" decoding="async">
      <div class="halves"><div class="half top"></div><div class="half bot"></div></div>
    </section>`).join('');

  track.querySelectorAll('.slide').forEach(slide => {
    const s = setups[+slide.dataset.i];
    const img = slide.querySelector('.full');
    const ready = () => {
      const sp = s.split ?? DEFAULT_SPLIT, W = img.naturalWidth, H = img.naturalHeight;
      if (!W || !H) return;
      slide.style.setProperty('--ar1', W / (H * sp));
      slide.style.setProperty('--ar2', W / (H * (1 - sp)));
      const url = `url("${img.currentSrc || img.src}")`;
      slide.querySelector('.top').style.backgroundImage = url;
      slide.querySelector('.bot').style.backgroundImage = url;
    };
    if (img.complete && img.naturalWidth) ready(); else img.addEventListener('load', ready);
    img.addEventListener('error', () => slide.classList.add('missing'));
  });

  const i = Math.max(0, setups.findIndex(s => s.id === keepId));
  requestAnimationFrame(() => go(i, false));
}

function update() {
  const s = setups[idx]; if (!s) return;
  titleEl.textContent = s.title;
  countEl.textContent = `${idx + 1}/${setups.length}`;
  store.set('tft.last', s.id);
}

function go(i, smooth) {
  if (!setups.length) return;
  idx = Math.max(0, Math.min(setups.length - 1, i));
  if (!smooth) lock();
  track.scrollTo({ left: idx * track.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  update();
}

function lock() { lockUntil = Date.now() + 300; }

let raf = 0;
track.addEventListener('scroll', () => {
  if (Date.now() < lockUntil) return;
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    const i = Math.round(track.scrollLeft / track.clientWidth);
    if (i !== idx && setups[i]) { idx = i; update(); }
  });
}, { passive: true });

// Behold samme setup ved rotation / ændret størrelse
new ResizeObserver(() => { lock(); track.scrollLeft = idx * track.clientWidth; }).observe(track);
window.addEventListener('orientationchange', lock);

// Oversigt + søgning
function renderGrid() {
  const t = q.value.trim().toLowerCase();
  const hits = setups.map((s, i) => ({ s, i })).filter(({ s }) =>
    !t || [s.title, ...(s.champions || []), ...(s.traits || []), ...(s.tags || [])].join(' ').toLowerCase().includes(t));
  grid.innerHTML = hits.map(({ s, i }) => `
    <button class="card${i === idx ? ' cur' : ''}" data-i="${i}">
      <img src="${esc(s.image)}" alt="" loading="lazy">
      <b>${esc(s.title)}</b>
      <small>${esc((s.traits || []).join(' · '))}</small>
    </button>`).join('') || '<p class="none">Ingen match</p>';
}
$('#listBtn').onclick = () => { q.value = ''; renderGrid(); list.hidden = false; grid.scrollTop = 0; };
$('#closeList').onclick = () => { list.hidden = true; };
q.oninput = renderGrid;
grid.onclick = e => {
  const b = e.target.closest('.card'); if (!b) return;
  list.hidden = true; go(+b.dataset.i, false);
};

// Tryk på billedet = zoom ind dér, tryk igen = luk
track.addEventListener('click', e => {
  const el = e.target.closest('.full, .half'); if (!el) return;
  const s = setups[+el.closest('.slide').dataset.i];
  const r = el.getBoundingClientRect();
  const fx = (e.clientX - r.left) / r.width;
  let fy = (e.clientY - r.top) / r.height;
  if (el.classList.contains('half')) {
    const sp = s.split ?? DEFAULT_SPLIT;
    fy = el.classList.contains('top') ? fy * sp : sp + fy * (1 - sp);
  }
  zimg.onload = null;
  zimg.src = s.image;
  zoom.hidden = false;
  const place = () => {
    zoom.scrollLeft = fx * zimg.offsetWidth - zoom.clientWidth / 2;
    zoom.scrollTop = fy * zimg.offsetHeight - zoom.clientHeight / 2;
  };
  if (zimg.complete && zimg.naturalWidth) place(); else zimg.onload = place;
});
zoom.onclick = () => { zoom.hidden = true; };

// Tastatur (desktop)
document.addEventListener('keydown', e => {
  if (e.target === q) { if (e.key === 'Escape') list.hidden = true; return; }
  if (e.key === 'Escape') { zoom.hidden = true; list.hidden = true; }
  else if (e.key === 'ArrowRight') go(idx + 1, true);
  else if (e.key === 'ArrowLeft') go(idx - 1, true);
});

// Offline + hurtig opstart
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', async e => {
    if (e.data !== 'setups-updated') return;
    const cur = setups[idx]?.id;
    try { setups = await (await fetch('setups.json')).json(); render(cur); } catch (err) {}
  });
}

load();
