// My Menus (simple): list restaurant menus and add dishes.
// Data format is the same as data/restaurants.json (see docs/data-model.md).
// Edits are kept in this browser (localStorage); "Download JSON" exports them.
'use strict';

const STORE = 'mymenus-simple-v1';
const MINE = 'mymenus-simple-mine-v1'; // ids of dishes added on this device: "rid/itemId"

const ALLERGENS = ['wheat', 'gluten', 'dairy', 'egg', 'fish', 'shellfish', 'peanut',
  'nuts', 'soy', 'sesame', 'mustard'];
const DIETS = ['veg', 'spicy'];
const LABEL = { wheat: 'Wheat', gluten: 'Gluten', dairy: 'Dairy', egg: 'Egg', fish: 'Fish',
  shellfish: 'Shellfish', peanut: 'Peanuts', nuts: 'Tree nuts', soy: 'Soy', sesame: 'Sesame',
  mustard: 'Mustard', veg: 'Vegetarian', spicy: 'Spicy' };
const CATS = ['Breakfast', 'Rice, noodles & bowls', 'Pasta', 'Grills & mains',
  'Burgers & sandwiches', 'Pizza', 'Soups', 'Salads', 'Short eats', 'Sides & extras',
  'Desserts & pastries', 'Gelato', 'Coffee & matcha', 'Tea', 'Juices, shakes & iced drinks',
  'Water & soft drinks', 'Kids menu', 'Other'];
const ISLANDS = ['Malé', 'Hulhumalé', 'Villimalé'];
const NEW_SECTION = '__new__';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
const money = (n) => 'MVR ' + (Number.isInteger(n) ? n : Number(n).toFixed(2));
const sortName = (r) => (r.name || '').replace(/^the\s+/i, '').toLowerCase();

function load(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

let restaurants = [];
let mine = new Set(load(MINE, []));
let current = null; // restaurant id

function islandRank(island) {
  const i = ISLANDS.indexOf(island);
  if (i >= 0) return i;
  return island ? ISLANDS.length : ISLANDS.length + 1; // free text next, "not set" last
}
function sorted() {
  return [...restaurants].sort((a, b) =>
    islandRank(a.island) - islandRank(b.island) ||
    (a.island || '').localeCompare(b.island || '') ||
    sortName(a).localeCompare(sortName(b)));
}
const rest = () => restaurants.find((r) => r.id === current);

function renderPicker() {
  const groups = new Map();
  for (const r of sorted()) {
    const g = r.island || 'Island not set';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(r);
  }
  $('pick').innerHTML = [...groups].map(([g, rs]) =>
    `<optgroup label="${esc(g)}">${rs.map((r) =>
      `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</optgroup>`).join('');
  $('pick').value = current;
}

function renderMenu() {
  const r = rest();
  if (!r) { $('menu').innerHTML = '<p class="empty">No restaurants loaded.</p>'; return; }
  const count = r.sections.reduce((n, s) => n + s.items.length, 0);
  $('meta').textContent = `${r.island ? '📍 ' + r.island + ' · ' : ''}${count} dishes · ${r.sections.length} sections`;
  $('note').textContent = r.note || (r.tax?.mode === 'exclusive'
    ? `Prices exclude ${r.tax.sc ?? 10}% service charge and ${r.tax.gst ?? 8}% GST.`
    : 'All prices in MVR, inclusive of taxes.');

  const q = $('q').value.trim().toLowerCase();
  const match = (it) => !q || [it.n, it.d, ...(it.ing || [])].join(' ').toLowerCase().includes(q);

  const html = r.sections.map((s) => {
    const items = s.items.filter(match);
    if (!items.length) return '';
    return `<section>
      <h2 class="sec">${esc(s.name)}</h2>
      ${s.note ? `<p class="sec-note">${esc(s.note)}</p>` : ''}
      ${items.map((it) => dishHtml(r, it)).join('')}
    </section>`;
  }).join('');
  $('menu').innerHTML = html || `<p class="empty">${q ? 'No dishes match your search.' : 'This menu has no dishes yet.'}</p>`;
}

function dishHtml(r, it) {
  const isMine = mine.has(`${r.id}/${it.id}`);
  const variants = (it.v || []).map((v) => `${esc(v.n)} ${esc(money(v.p))}`).join(' · ');
  const tags = [
    ...(it.dt || []).map((t) => `<span class="tag diet">${esc(LABEL[t] || t)}</span>`),
    ...(it.al || []).map((a) => `<span class="tag">${esc(LABEL[a] || a)}</span>`),
    isMine ? `<span class="tag mine">Added by you</span>
      <button class="btn small ghost" type="button" data-del="${esc(it.id)}">Remove</button>` : '',
  ].join('');
  return `<article class="dish">
    <div class="dish-head">
      <span class="dish-name">${esc(it.n)}</span>
      <span class="price">${esc(money(it.p))}</span>
    </div>
    ${it.d ? `<p class="desc">${esc(it.d)}</p>` : ''}
    ${variants ? `<p class="desc">${variants}</p>` : ''}
    ${tags.trim() ? `<div class="tags">${tags}</div>` : ''}
  </article>`;
}

function setStatus(text) { $('status').textContent = text; }

function persist() {
  const ok = save(STORE, restaurants) && save(MINE, [...mine]);
  setStatus(ok ? `Saved in this browser · ${mine.size} dish${mine.size === 1 ? '' : 'es'} added by you`
    : 'Could not save in this browser (private mode?). Use Download JSON to keep your changes.');
}

// ---- Add dish form ----
function checks(el, keys, name) {
  el.innerHTML = keys.map((k) =>
    `<label><input type="checkbox" name="${name}" value="${esc(k)}"> ${esc(LABEL[k])}</label>`).join('');
}

function openForm() {
  const r = rest();
  if (!r) return;
  $('formFor').textContent = r.name;
  $('fSection').innerHTML = r.sections.map((s) =>
    `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('') +
    `<option value="${NEW_SECTION}">+ New section…</option>`;
  $('fSecCat').innerHTML = CATS.map((c) => `<option>${esc(c)}</option>`).join('');
  $('fSecCat').value = 'Other';
  $('form').reset();
  if (!r.sections.length) $('fSection').value = NEW_SECTION;
  toggleNewSection();
  $('formErr').hidden = true;
  $('dlg').showModal();
  $('fName').focus();
}

function toggleNewSection() {
  const isNew = $('fSection').value === NEW_SECTION;
  $('newSection').hidden = !isNew;
  $('fSecName').required = isNew;
}

function uniqueId(base, taken) {
  let id = base, n = 2;
  while (taken.has(id)) id = `${base}-${n++}`;
  return id;
}

function saveDish(e) {
  e.preventDefault();
  const r = rest();
  const err = (m) => { $('formErr').textContent = m; $('formErr').hidden = false; };
  const name = $('fName').value.trim();
  const price = Number($('fPrice').value);
  if (!name) return err('Please enter a dish name.');
  if ($('fPrice').value === '' || !Number.isFinite(price) || price < 0) return err('Please enter a valid price.');

  let section;
  if ($('fSection').value === NEW_SECTION) {
    const secName = $('fSecName').value.trim();
    if (!secName) return err('Please name the new section.');
    section = r.sections.find((s) => s.name.toLowerCase() === secName.toLowerCase());
    if (!section) {
      section = { id: uniqueId(slug(secName), new Set(r.sections.map((s) => s.id))),
        name: secName, k: $('fSecCat').value, items: [] };
      r.sections.push(section);
    }
  } else {
    section = r.sections.find((s) => s.id === $('fSection').value);
  }

  const taken = new Set(r.sections.flatMap((s) => s.items.map((it) => it.id)));
  const picked = (n) => [...document.querySelectorAll(`input[name="${n}"]:checked`)].map((i) => i.value);
  const item = {
    id: uniqueId(`${section.id}-${slug(name)}`, taken),
    n: name,
    p: Math.round(price * 100) / 100,
    d: $('fDesc').value.trim(),
    ing: $('fIng').value.split(',').map((s) => s.trim()).filter(Boolean),
    al: picked('al'),
    dt: picked('dt'),
    g: 'new',
  };
  section.items.push(item);
  r.updated = new Date().toISOString().slice(0, 10);
  mine.add(`${r.id}/${item.id}`);
  persist();
  $('dlg').close();
  $('q').value = '';
  renderMenu();
}

function removeDish(itemId) {
  const r = rest();
  const it = r.sections.flatMap((s) => s.items).find((x) => x.id === itemId);
  if (!it || !confirm(`Remove “${it.n}”?`)) return;
  for (const s of r.sections) s.items = s.items.filter((x) => x.id !== itemId);
  mine.delete(`${r.id}/${itemId}`);
  persist();
  renderMenu();
}

// ---- Export / reset ----
function exportJson() {
  const data = { app: 'my-menus', version: 1, exported: new Date().toISOString(),
    source: 'my-menus simple page', restaurants };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `my-menus-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function reset() {
  if (!confirm('Remove every dish you added and go back to the built-in menus?')) return;
  try { localStorage.removeItem(STORE); localStorage.removeItem(MINE); } catch {}
  mine = new Set();
  await start(true);
}

async function start(fresh) {
  const stored = fresh ? null : load(STORE, null);
  if (Array.isArray(stored) && stored.length) {
    restaurants = stored;
    setStatus(`Saved in this browser · ${mine.size} dish${mine.size === 1 ? '' : 'es'} added by you`);
  } else {
    try {
      const res = await fetch('menus.json', { cache: 'no-cache' });
      restaurants = (await res.json()).restaurants || [];
      setStatus(`${restaurants.length} restaurants · built-in menus`);
    } catch {
      restaurants = [];
      setStatus('Could not load menus.json. Serve this folder over http (see README).');
    }
  }
  for (const r of restaurants) r.sections = r.sections || [];
  if (!restaurants.some((r) => r.id === current)) current = sorted()[0]?.id ?? null;
  renderPicker();
  renderMenu();
}

$('pick').addEventListener('change', (e) => { current = e.target.value; $('q').value = ''; renderMenu(); });
$('q').addEventListener('input', renderMenu);
$('addBtn').addEventListener('click', openForm);
$('cancelBtn').addEventListener('click', () => $('dlg').close());
$('fSection').addEventListener('change', toggleNewSection);
$('form').addEventListener('submit', saveDish);
$('menu').addEventListener('click', (e) => {
  const b = e.target.closest('[data-del]');
  if (b) removeDish(b.dataset.del);
});
$('exportBtn').addEventListener('click', exportJson);
$('resetBtn').addEventListener('click', reset);
checks($('fAl'), ALLERGENS, 'al');
checks($('fDt'), DIETS, 'dt');
start(false);
