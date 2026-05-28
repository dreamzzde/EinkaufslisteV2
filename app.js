'use strict';

// ── Data ──────────────────────────────────────────────────────────────────────
const KEY = 'einkaufsliste-v1';
let db = { categories: [] };
let currentCatId = null;

function load() {
  try { const r = localStorage.getItem(KEY); if (r) db = JSON.parse(r); } catch {}
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {}
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function esc(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Element Refs ──────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);

const viewCats  = $('view-categories');
const viewItems = $('view-items');
const catList   = $('categories-list');
const catEmpty  = $('categories-empty');
const itmList   = $('items-list');
const itmEmpty  = $('items-empty');
const itmTitle  = $('items-title');
const itemInput = $('item-input');
const btnAddItem = $('btn-add-item');

const modal        = $('modal');
const modalTitle   = $('modal-title');
const modalInput   = $('modal-input');
const modalBackdrop = $('modal-backdrop');

const confirmEl    = $('confirm');
const confirmTitle = $('confirm-title');
const confirmMsg   = $('confirm-message');
const confirmBdrop = $('confirm-backdrop');

// ── View Navigation ───────────────────────────────────────────────────────────
function showCategories() {
  itemInput.blur();
  viewItems.classList.remove('active');
  viewCats.classList.remove('slide-out');
  viewCats.classList.add('active');
  currentCatId = null;
  renderCats();
}

function showItems(catId) {
  const cat = db.categories.find(c => c.id === catId);
  if (!cat) return;
  currentCatId = catId;
  itmTitle.textContent = cat.name;
  itemInput.value = '';
  btnAddItem.disabled = true;
  viewCats.classList.add('slide-out');
  viewCats.classList.remove('active');
  viewItems.classList.add('active');
  renderItems();
}

// ── Render Categories ─────────────────────────────────────────────────────────
function renderCats() {
  catList.innerHTML = '';
  if (db.categories.length === 0) {
    catEmpty.classList.remove('hidden');
    return;
  }
  catEmpty.classList.add('hidden');
  db.categories.forEach(cat => catList.appendChild(buildCatRow(cat)));
}

function buildCatRow(cat) {
  const total = cat.items.length;
  const done  = cat.items.filter(i => i.checked).length;
  const badge = total > 0
    ? `<span class="cat-badge">${done}/${total}</span>`
    : '';

  const li = document.createElement('li');
  li.className = 'list-item';
  li.dataset.id = cat.id;
  li.innerHTML = `
    <div class="swipe-bg">
      ${svgTrash()}
      <span>Löschen</span>
    </div>
    <div class="item-content">
      <span class="cat-name">${esc(cat.name)}</span>
      ${badge}
      ${svgChevron()}
    </div>`;

  li.querySelector('.item-content').addEventListener('click', () => showItems(cat.id));
  attachSwipe(li, () => {
    db.categories = db.categories.filter(c => c.id !== cat.id);
    save();
    renderCats();
  });
  return li;
}

// ── Render Items ──────────────────────────────────────────────────────────────
function renderItems() {
  itmList.innerHTML = '';
  const cat = db.categories.find(c => c.id === currentCatId);
  if (!cat) return;

  if (cat.items.length === 0) {
    itmEmpty.classList.remove('hidden');
    return;
  }
  itmEmpty.classList.add('hidden');
  cat.items.forEach(item => itmList.appendChild(buildItemRow(item, cat)));
}

function buildItemRow(item, cat) {
  const li = document.createElement('li');
  li.className = 'list-item';
  li.dataset.id = item.id;
  li.innerHTML = `
    <div class="swipe-bg">
      ${svgTrash()}
      <span>Löschen</span>
    </div>
    <div class="item-content">
      <div class="checkbox ${item.checked ? 'checked' : ''}">
        ${svgCheck()}
      </div>
      <span class="item-name ${item.checked ? 'checked' : ''}">${esc(item.name)}</span>
    </div>`;

  li.querySelector('.item-content').addEventListener('click', () => {
    item.checked = !item.checked;
    save();
    li.querySelector('.checkbox').classList.toggle('checked', item.checked);
    li.querySelector('.item-name').classList.toggle('checked', item.checked);
  });

  attachSwipe(li, () => {
    cat.items = cat.items.filter(i => i.id !== item.id);
    save();
    renderItems();
  });
  return li;
}

// ── Swipe-to-Delete ───────────────────────────────────────────────────────────
function attachSwipe(container, onDelete) {
  const content = container.querySelector('.item-content');
  const bg      = container.querySelector('.swipe-bg');
  let sx = 0, sy = 0, cx = 0;
  let dir = null;   // 'h' | 'v' | null
  let active = false;
  let deleting = false;

  content.addEventListener('touchstart', e => {
    if (deleting) return;
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    cx = 0; dir = null; active = true;
    content.style.transition = 'none';
  }, { passive: true });

  content.addEventListener('touchmove', e => {
    if (!active || deleting) return;
    const dx = e.touches[0].clientX - sx;
    const dy = e.touches[0].clientY - sy;

    if (!dir && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
      dir = Math.abs(dx) > Math.abs(dy) && dx < 0 ? 'h' : 'v';
    }
    if (dir !== 'h') return;

    e.preventDefault();
    cx = Math.max(dx, -container.offsetWidth);
    content.style.transform = `translateX(${Math.min(0, cx)}px)`;

    const threshold = container.offsetWidth * 0.38;
    bg.classList.toggle('armed', Math.abs(cx) >= threshold);
  }, { passive: false });

  const onEnd = () => {
    if (!active || deleting) return;
    active = false;
    if (dir !== 'h') return;

    const threshold = container.offsetWidth * 0.38;

    if (Math.abs(cx) >= threshold) {
      deleting = true;
      content.style.transition = 'transform 0.22s ease';
      content.style.transform  = `translateX(-${container.offsetWidth + 30}px)`;

      setTimeout(() => {
        const h = container.offsetHeight;
        container.style.overflow = 'hidden';
        container.style.height   = h + 'px';

        requestAnimationFrame(() => {
          container.style.transition    = 'height 0.22s ease, opacity 0.22s ease, margin-bottom 0.22s ease';
          requestAnimationFrame(() => {
            container.style.height       = '0';
            container.style.opacity      = '0';
            container.style.marginBottom = '0';
          });
        });

        setTimeout(onDelete, 240);
      }, 230);

    } else {
      bg.classList.remove('armed');
      content.style.transition = 'transform 0.3s cubic-bezier(0.25,0.46,0.45,0.94)';
      content.style.transform  = 'translateX(0)';
    }
  };

  content.addEventListener('touchend',    onEnd);
  content.addEventListener('touchcancel', () => {
    active = false;
    bg.classList.remove('armed');
    content.style.transition = 'transform 0.3s ease';
    content.style.transform  = 'translateX(0)';
  });
}

// ── Modal ─────────────────────────────────────────────────────────────────────
let modalCb = null;

function openModal(title, placeholder, cb) {
  modalTitle.textContent   = title;
  modalInput.placeholder   = placeholder;
  modalInput.value         = '';
  modalCb = cb;
  modal.classList.remove('hidden');
  setTimeout(() => modalInput.focus(), 80);
}
function closeModal() {
  modal.classList.add('hidden');
  modalInput.blur();
  modalCb = null;
}
function submitModal() {
  const v = modalInput.value.trim();
  if (v && modalCb) modalCb(v);
  closeModal();
}

// ── Confirm Dialog ────────────────────────────────────────────────────────────
let confirmCb = null;

function openConfirm(title, msg, cb) {
  confirmTitle.textContent = title;
  confirmMsg.textContent   = msg;
  confirmCb = cb;
  confirmEl.classList.remove('hidden');
}
function closeConfirm() {
  confirmEl.classList.add('hidden');
  confirmCb = null;
}

// ── Inline SVGs ───────────────────────────────────────────────────────────────
function svgTrash() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round">
    <polyline points="3 6 5 6 21 6"/>
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
    <path d="M10 11v6"/><path d="M14 11v6"/>
    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
  </svg>`;
}
function svgCheck() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
    fill="none" stroke="white" stroke-width="3.5"
    stroke-linecap="round" stroke-linejoin="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>`;
}
function svgChevron() {
  return `<svg class="chevron" xmlns="http://www.w3.org/2000/svg" width="18" height="18"
    viewBox="0 0 24 24" fill="none" stroke-width="2.5"
    stroke-linecap="round" stroke-linejoin="round">
    <polyline points="9 18 15 12 9 6"/>
  </svg>`;
}

// ── Event Wiring ──────────────────────────────────────────────────────────────
$('btn-add-category').addEventListener('click', () => {
  openModal('Neue Kategorie', 'z.B. Supermarkt, Drogerie …', name => {
    db.categories.push({ id: uid(), name, items: [] });
    save();
    renderCats();
  });
});

$('btn-clear-all').addEventListener('click', () => {
  if (!db.categories.length) return;
  openConfirm(
    'Alles löschen?',
    'Alle Kategorien und Artikel werden unwiderruflich gelöscht.',
    () => { db.categories = []; save(); renderCats(); }
  );
});

$('btn-back').addEventListener('click', showCategories);

// ── Inline item input ─────────────────────────────────────────────────────────
function submitItemInput() {
  const name = itemInput.value.trim();
  if (!name) return;
  const cat = db.categories.find(c => c.id === currentCatId);
  if (!cat) return;
  cat.items.push({ id: uid(), name, checked: false });
  save();
  renderItems();
  itemInput.value = '';
  btnAddItem.disabled = true;
  itemInput.focus();
}

itemInput.addEventListener('input', () => {
  btnAddItem.disabled = itemInput.value.trim().length === 0;
});
itemInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); submitItemInput(); }
});
btnAddItem.addEventListener('click', submitItemInput);

$('btn-clear-category').addEventListener('click', () => {
  const cat = db.categories.find(c => c.id === currentCatId);
  if (!cat || !cat.items.length) return;
  openConfirm(
    `„${cat.name}" leeren?`,
    'Alle Artikel dieser Kategorie werden gelöscht.',
    () => { cat.items = []; save(); renderItems(); }
  );
});

$('btn-modal-cancel').addEventListener('click', closeModal);
$('btn-modal-ok').addEventListener('click', submitModal);
modalBackdrop.addEventListener('click', closeModal);
modalInput.addEventListener('keydown', e => {
  if (e.key === 'Enter')  submitModal();
  if (e.key === 'Escape') closeModal();
});

$('btn-confirm-cancel').addEventListener('click', closeConfirm);
$('btn-confirm-ok').addEventListener('click', () => {
  if (confirmCb) confirmCb();
  closeConfirm();
});
confirmBdrop.addEventListener('click', closeConfirm);

// Prevent pull-to-refresh on body
document.addEventListener('touchmove', e => {
  if (e.target === document.body) e.preventDefault();
}, { passive: false });

// ── Service Worker ────────────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

// ── Boot ──────────────────────────────────────────────────────────────────────
load();
showCategories();
