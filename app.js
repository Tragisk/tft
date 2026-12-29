// TFT Guides – swipe mellem setups. Data i Supabase (tabel tft_setups, bucket tft).
const SB = 'https://jmkicrzqmzbetzzjoqtd.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impta2ljcnpxbXpiZXR6empvcXRkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI1MzY1NDUsImV4cCI6MjEwODExMjU0NX0.BHSSKBFBVZ0qESq-LFkUccpCFRsbhq50DQi4bxK6jx4';
const AUTH = { apikey: KEY, Authorization: 'Bearer ' + KEY };
const BUCKET = 'tft';
const DEFAULT_SPLIT = 0.49;

const $ = s => document.querySelector(s);
const track = $('#track'), titleEl = $('#title'), countEl = $('#count');
const favBtn = $('#favBtn'), editBtn = $('#editBtn'), modeBtn = $('#modeBtn');
const list = $('#list'), grid = $('#grid'), chips = $('#chips'), q = $('#q');
const sheet = $('#sheet'), form = $('#form'), fileIn = $('#file');
const zoom = $('#zoom'), zimg = $('#zoom img'), toastEl = $('#toast');

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let toastT;
function toast(msg) { toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => toastEl.hidden = true, 2600); }

// ---------- Data ----------
async function api(path, opt = {}) {
  const r = await fetch(SB + '/rest/v1/' + path, { ...opt, headers: { ...AUTH, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
  if (!r.ok) throw new Error(await r.text());
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const patchRow = (id, fields) => api('tft_setups?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(fields) });

let all = [], deck = [], idx = 0, lockUntil = 0, reorder = false;
let view = {};
try { view = JSON.parse(store.get('tft.view') || '{}') || {}; } catch (e) {}

const sorted = () => [...all].sort((a, b) => (a.sort_order - b.sort_order) || String(a.created_at).localeCompare(String(b.created_at)));
const matches = s => (!view.fav || s.favorite) && (!view.patch || (s.patch || '') === view.patch);
function buildDeck() { deck = sorted().filter(matches); }
const cur = () => deck[idx];
const byId = id => all.find(s => s.id === id);
function saveCache() { store.set('tft.cache', JSON.stringify(all)); }
function saveView() { store.set('tft.view', JSON.stringify(view)); }

function init() {
  try { all = JSON.parse(store.get('tft.cache') || '[]') || []; } catch (e) { all = []; }
  buildDeck(); render(store.get('tft.last'));
  refresh();
}
// Henter fra Supabase og tegner kun igen, hvis noget har ændret sig
async function refresh() {
  try {
    const fresh = await api('tft_setups?select=*&order=sort_order.asc,created_at.asc');
    if (JSON.stringify(fresh) !== JSON.stringify(all)) {
      const keep = cur()?.id || store.get('tft.last');
      all = fresh; saveCache(); buildDeck(); render(keep);
    }
  } catch (e) { if (!all.length) toast('Kunne ikke hente guides'); }
}

// ---------- Visning ----------
function setSplit(on) {
  document.body.classList.toggle('split', on);
  modeBtn.textContent = on ? 'Hel' : 'Delt';
  store.set('tft.split', on ? '1' : '0');
  lock(); requestAnimationFrame(() => { track.scrollLeft = idx * track.clientWidth; });
}
modeBtn.onclick = () => setSplit(!document.body.classList.contains('split'));
setSplit(store.get('tft.split') !== '0');

function render(keepId) {
  if (!deck.length) {
    const filtered = all.length && (view.fav || view.patch);
    track.innerHTML = `<div class="empty">${filtered ? 'Ingen guides i dette filter' : 'Ingen guides endnu'}<br>
      <button class="pill acc" id="emptyBtn">${filtered ? 'Vis alle' : '+ Tilføj guide'}</button></div>`;
    $('#emptyBtn').onclick = () => { if (filtered) { view = {}; saveView(); buildDeck(); render(keepId); } else fileIn.click(); };
    idx = 0; updateBar();
    return;
  }
  track.innerHTML = deck.map(s => `
    <section class="slide${s.split === 0 ? ' nosplit' : ''}" data-id="${esc(s.id)}">
      <div class="pv"><img class="full" src="${esc(s.image)}" alt="${esc(s.title)}" decoding="async">${s.notes ? `<div class="note">${esc(s.notes)}</div>` : ''}</div>
      <div class="halves"><div class="half top"></div><div class="half bot"></div></div>
    </section>`).join('');

  track.querySelectorAll('.slide').forEach(slide => {
    const s = byId(slide.dataset.id);
    const img = slide.querySelector('.full');
    const ready = () => {
      const sp = s.split || DEFAULT_SPLIT, W = img.naturalWidth, H = img.naturalHeight;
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

  const i = Math.max(0, deck.findIndex(s => s.id === keepId));
  requestAnimationFrame(() => go(i, false));
}

function updateBar() {
  const s = cur();
  const f = view.fav ? '★ ' : view.patch ? view.patch + ' · ' : '';
  titleEl.textContent = s ? s.title : 'TFT Guides';
  countEl.textContent = s ? `${f}${idx + 1}/${deck.length}` : f.trim();
  favBtn.textContent = s && s.favorite ? '★' : '☆';
  favBtn.classList.toggle('on', !!(s && s.favorite));
  favBtn.disabled = editBtn.disabled = !s;
  editBtn.classList.toggle('note', !!(s && s.notes));
  if (s) store.set('tft.last', s.id);
}

function go(i, smooth) {
  if (!deck.length) return;
  idx = Math.max(0, Math.min(deck.length - 1, i));
  if (!smooth) lock();
  track.scrollTo({ left: idx * track.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  updateBar();
}
function lock() { lockUntil = Date.now() + 300; }

let raf = 0;
track.addEventListener('scroll', () => {
  if (Date.now() < lockUntil) return;
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    const i = Math.round(track.scrollLeft / track.clientWidth);
    if (i !== idx && deck[i]) { idx = i; updateBar(); }
  });
}, { passive: true });

// Behold samme guide ved rotation
new ResizeObserver(() => { lock(); track.scrollLeft = idx * track.clientWidth; }).observe(track);
window.addEventListener('orientationchange', lock);

// ---------- Favorit ----------
favBtn.onclick = async () => {
  const s = cur(); if (!s) return;
  s.favorite = !s.favorite; updateBar(); saveCache();
  try { await patchRow(s.id, { favorite: s.favorite }); }
  catch (e) { s.favorite = !s.favorite; updateBar(); saveCache(); toast('Kunne ikke gemme'); }
};

// ---------- Oversigt, filtre og rækkefølge ----------
function renderChips() {
  const patches = [...new Set(all.map(s => s.patch).filter(Boolean))].sort().reverse();
  chips.innerHTML =
    `<button class="chip ${!view.fav && !view.patch ? 'on' : ''}" data-c="all">Alle</button>` +
    `<button class="chip ${view.fav ? 'on' : ''}" data-c="fav">★ Favoritter</button>` +
    patches.map(p => `<button class="chip ${view.patch === p ? 'on' : ''}" data-c="p" data-p="${esc(p)}">${esc(p)}</button>`).join('') +
    `<button class="chip right ${reorder ? 'on' : ''}" data-c="order">↕ ${reorder ? 'Færdig' : 'Rækkefølge'}</button>`;
  $('#patches').innerHTML = patches.map(p => `<option value="${esc(p)}">`).join('');
}
chips.onclick = e => {
  const c = e.target.closest('.chip'); if (!c) return;
  const keep = cur()?.id;
  if (c.dataset.c === 'all') view = {};
  else if (c.dataset.c === 'fav') view.fav = !view.fav;
  else if (c.dataset.c === 'p') view.patch = view.patch === c.dataset.p ? '' : c.dataset.p;
  else if (c.dataset.c === 'order') { reorder = !reorder; if (!reorder) q.value = ''; }
  saveView(); buildDeck(); render(keep); renderList();
};

function gridHits() {
  const t = q.value.trim().toLowerCase();
  return deck.filter(s => !t || [s.title, s.patch, s.notes, ...(s.champions || []), ...(s.traits || []), ...(s.tags || [])].join(' ').toLowerCase().includes(t));
}
function renderList() {
  renderChips();
  const hits = gridHits(), c = cur();
  grid.innerHTML = hits.map((s, i) => `
    <div class="card${c && s.id === c.id ? ' cur' : ''}" data-id="${esc(s.id)}">
      <img src="${esc(s.image)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
      <b>${s.favorite ? '<span class="star">★</span> ' : ''}${esc(s.title)}</b>
      <small>${esc([s.patch, ...(s.traits || [])].filter(Boolean).join(' · '))}</small>
      ${reorder ? `<div class="mv"><button data-mv="-1" ${i === 0 ? 'disabled' : ''}>◀</button><button data-mv="1" ${i === hits.length - 1 ? 'disabled' : ''}>▶</button></div>` : ''}
    </div>`).join('') || `<p class="none">${all.length ? 'Ingen match' : 'Ingen guides endnu – tryk + Ny'}</p>`;
}
$('#listBtn').onclick = () => { q.value = ''; reorder = false; renderList(); list.hidden = false; grid.scrollTop = 0; };
$('#closeList').onclick = () => { list.hidden = true; reorder = false; };
q.oninput = renderList;
grid.onclick = e => {
  const card = e.target.closest('.card'); if (!card) return;
  const mv = e.target.closest('[data-mv]');
  if (mv) { move(card.dataset.id, +mv.dataset.mv); return; }
  if (reorder) return;
  list.hidden = true;
  go(deck.findIndex(s => s.id === card.dataset.id), false);
};

async function move(id, dir) {
  const vis = gridHits(), j = vis.findIndex(s => s.id === id), k = j + dir;
  if (j < 0 || k < 0 || k >= vis.length) return;
  const changed = new Map();
  // Ens sorteringsværdier? Nummerér alle først
  const nums = all.map(s => s.sort_order);
  if (new Set(nums).size !== nums.length) sorted().forEach((s, i) => { if (s.sort_order !== (i + 1) * 10) { s.sort_order = (i + 1) * 10; changed.set(s.id, s); } });
  const a = vis[j], b = vis[k];
  [a.sort_order, b.sort_order] = [b.sort_order, a.sort_order];
  changed.set(a.id, a); changed.set(b.id, b);
  const keep = cur()?.id;
  buildDeck(); render(keep); renderList(); saveCache();
  try { await Promise.all([...changed.values()].map(s => patchRow(s.id, { sort_order: s.sort_order }))); }
  catch (e) { toast('Rækkefølgen blev ikke gemt'); }
}

// ---------- Ny guide / rediger ----------
let editing = null, newFile = null, prevUrl = null;
const F = { split: $('#fSplit'), title: $('#fTitle'), patch: $('#fPatch'), notes: $('#fNotes'), fav: $('#fFav') };
const prevImg = $('#prevImg'), splitLine = $('#splitLine');
F.split.oninput = () => splitLine.style.setProperty('--s', F.split.value);

function openSheet(s, file) {
  editing = s || null; newFile = file || null;
  renderChips();
  if (prevUrl) { URL.revokeObjectURL(prevUrl); prevUrl = null; }
  prevImg.src = file ? (prevUrl = URL.createObjectURL(file)) : s.image;
  $('#sheetTitle').textContent = s ? 'Rediger guide' : 'Ny guide';
  F.title.value = s ? s.title : '';
  F.patch.value = s ? (s.patch || '') : (store.get('tft.lastPatch') || '');
  F.notes.value = s ? s.notes : '';
  F.fav.checked = s ? s.favorite : false;
  F.split.value = s ? (s.split || DEFAULT_SPLIT) : DEFAULT_SPLIT;
  F.split.oninput();
  F.split.closest('label').hidden = !!(s && s.split === 0);
  $('#delBtn').hidden = !s;
  $('#saveBtn').disabled = false; $('#saveBtn').textContent = 'Gem';
  sheet.hidden = false; sheet.scrollTop = 0;
}
function closeSheet() { sheet.hidden = true; editing = null; newFile = null; }
$('#cancelBtn').onclick = closeSheet;
editBtn.onclick = () => { const s = cur(); if (s) openSheet(s); };
$('#addBtn').onclick = () => fileIn.click();
fileIn.onchange = () => { const f = fileIn.files[0]; fileIn.value = ''; if (f) { list.hidden = true; openSheet(null, f); } };

async function toImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / bmp.width);
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = t => new Promise(r => c.toBlob(r, t, t === 'image/webp' ? 0.85 : 0.88));
  const webp = await blob('image/webp');
  if (webp && webp.type === 'image/webp') return { blob: webp, ext: 'webp' };
  return { blob: await blob('image/jpeg'), ext: 'jpg' };
}

form.onsubmit = async e => {
  e.preventDefault();
  const fields = {
    title: F.title.value.trim(),
    patch: F.patch.value.trim() || null,
    notes: F.notes.value.trim(),
    favorite: F.fav.checked,
    split: editing && editing.split === 0 ? 0 : Math.round(+F.split.value * 1000) / 1000
  };
  if (!fields.title) return F.title.focus();
  const btn = $('#saveBtn'); btn.disabled = true; btn.textContent = 'Gemmer…';
  if (fields.patch) store.set('tft.lastPatch', fields.patch);
  try {
    let id;
    if (editing) {
      await patchRow(editing.id, fields);
      Object.assign(editing, fields); id = editing.id;
    } else {
      const { blob, ext } = await toImage(newFile);
      const path = `${crypto.randomUUID()}.${ext}`;
      const up = await fetch(`${SB}/storage/v1/object/${BUCKET}/${path}`, { method: 'POST', headers: { ...AUTH, 'Content-Type': blob.type }, body: blob });
      if (!up.ok) throw new Error(await up.text());
      const max = all.reduce((m, s) => Math.max(m, s.sort_order || 0), 0);
      const [row] = await api('tft_setups', {
        method: 'POST', headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ ...fields, image: `${SB}/storage/v1/object/public/${BUCKET}/${path}`, sort_order: max + 10 })
      });
      all.push(row); id = row.id;
      if (!matches(row)) { view = {}; saveView(); }
    }
    saveCache(); buildDeck(); render(id); closeSheet();
  } catch (err) {
    btn.disabled = false; btn.textContent = 'Gem';
    toast('Kunne ikke gemme – prøv igen');
  }
};

$('#delBtn').onclick = async () => {
  const s = editing; if (!s || !confirm(`Slet "${s.title}"?`)) return;
  try {
    await api('tft_setups?id=eq.' + encodeURIComponent(s.id), { method: 'DELETE' });
    const marker = `/storage/v1/object/public/${BUCKET}/`;
    if (s.image.includes(marker)) {
      fetch(`${SB}/storage/v1/object/${BUCKET}/${s.image.split(marker)[1]}`, { method: 'DELETE', headers: AUTH }).catch(() => {});
    }
    const pos = deck.findIndex(x => x.id === s.id);
    all = all.filter(x => x.id !== s.id); saveCache(); buildDeck();
    render(deck[Math.min(pos, deck.length - 1)]?.id); closeSheet();
  } catch (e) { toast('Kunne ikke slette'); }
};

// ---------- Zoom: tryk på billedet, tryk igen for at lukke ----------
track.addEventListener('click', e => {
  const el = e.target.closest('.full, .half'); if (!el) return;
  const s = byId(el.closest('.slide').dataset.id); if (!s) return;
  const r = el.getBoundingClientRect();
  const fx = (e.clientX - r.left) / r.width;
  let fy = (e.clientY - r.top) / r.height;
  if (el.classList.contains('half')) {
    const sp = s.split || DEFAULT_SPLIT;
    fy = el.classList.contains('top') ? fy * sp : sp + fy * (1 - sp);
  }
  zimg.onload = null; zimg.src = s.image; zoom.hidden = false;
  const place = () => {
    zoom.scrollLeft = fx * zimg.offsetWidth - zoom.clientWidth / 2;
    zoom.scrollTop = fy * zimg.offsetHeight - zoom.clientHeight / 2;
  };
  if (zimg.complete && zimg.naturalWidth) place(); else zimg.onload = place;
});
zoom.onclick = () => { zoom.hidden = true; };

// ---------- Tastatur (desktop) ----------
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { zoom.hidden = true; list.hidden = true; if (!sheet.hidden) closeSheet(); return; }
  if (/INPUT|TEXTAREA/.test(e.target.tagName) || !sheet.hidden || !list.hidden) return;
  if (e.key === 'ArrowRight') go(idx + 1, true);
  else if (e.key === 'ArrowLeft') go(idx - 1, true);
});

// Hent nye ændringer når appen kommer frem igen (fx når du skifter tilbage fra TFT)
document.addEventListener('visibilitychange', () => { if (!document.hidden && sheet.hidden) refresh(); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

init();
