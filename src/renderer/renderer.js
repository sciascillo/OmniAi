const SERVICES = [
  { id: 'muse', name: 'Muse.ai', url: 'https://muse.ai', color: '#22d3ee' },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app', color: '#818cf8' },
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com', color: '#34d399' },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai', color: '#fb923c' },
  { id: 'perplexity', name: 'Perplexity', url: 'https://www.perplexity.ai', color: '#2dd4bf' },
  { id: 'grok', name: 'Grok', url: 'https://grok.com', color: '#e2e8f0' },
  { id: 'midjourney', name: 'Midjourney', url: 'https://www.midjourney.com', color: '#f472b6' },
  { id: 'elevenlabs', name: 'ElevenLabs', url: 'https://elevenlabs.io', color: '#facc15' },
  { id: 'custom', name: 'Personalizzato', url: '', color: '#94a3b8' }
];

const STORAGE_KEY = 'omniai-state-v1';
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

const defaultState = () => {
  const accounts = [
    { id: uid(), service: 'muse', label: 'Muse — Account 1', url: 'https://muse.ai', color: '#22d3ee' },
    { id: uid(), service: 'muse', label: 'Muse — Account 2', url: 'https://muse.ai', color: '#38bdf8' },
    { id: uid(), service: 'gemini', label: 'Gemini — Account 1', url: 'https://gemini.google.com/app', color: '#818cf8' },
    { id: uid(), service: 'gemini', label: 'Gemini — Account 2', url: 'https://gemini.google.com/app', color: '#a78bfa' }
  ];
  return { accounts, layout: 4, slots: accounts.map((a) => a.id), activeSlot: 0 };
};

let state;
try {
  state = JSON.parse(localStorage.getItem(STORAGE_KEY)) || defaultState();
} catch {
  state = defaultState();
}
if (!Array.isArray(state.slots) || state.slots.length !== 4) state.slots = [null, null, null, null];

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
const accountById = (id) => state.accounts.find((a) => a.id === id);
const serviceName = (id) => (SERVICES.find((s) => s.id === id) || {}).name || id;
const partitionOf = (account) => `persist:omniai-${account.id}`;

// Present a plain Chrome user agent (drop the Electron/app tokens) so service
// login pages treat the panel like a normal browser window.
const cleanUserAgent = navigator.userAgent
  .replace(/\sElectron\/[\d.]+/, '')
  .replace(/\sOmniAi\/[\d.]+/, '');

const webviews = new Map(); // accountId -> <webview>
const loaded = new Set();

function getWebview(account) {
  let view = webviews.get(account.id);
  if (view) return view;
  view = document.createElement('webview');
  view.setAttribute('partition', partitionOf(account));
  view.setAttribute('allowpopups', '');
  view.setAttribute('useragent', cleanUserAgent);
  view.src = account.url;
  window.omniai.prepareSession(partitionOf(account));
  view.addEventListener('dom-ready', () => {
    loaded.add(account.id);
    renderSidebar();
    updateSlotHeads();
  });
  view.addEventListener('did-navigate', updateSlotHeads);
  view.addEventListener('did-navigate-in-page', updateSlotHeads);
  webviews.set(account.id, view);
  return view;
}

const matrixEl = document.getElementById('matrix');
const poolEl = document.getElementById('pool');
const slotEls = [];

function buildSlots() {
  matrixEl.innerHTML = '';
  slotEls.length = 0;
  for (let i = 0; i < 4; i++) {
    const slot = document.createElement('section');
    slot.className = 'slot';
    slot.innerHTML = `
      <div class="slot-head">
        <span class="swatch"></span>
        <span class="title"></span>
        <span class="url"></span>
        <button data-act="back" title="Indietro">←</button>
        <button data-act="forward" title="Avanti">→</button>
        <button data-act="reload" title="Ricarica">↻</button>
        <button data-act="external" title="Apri nel browser">↗</button>
        <button data-act="close" title="Chiudi pannello">×</button>
      </div>
      <div class="slot-body"></div>`;
    slot.addEventListener('mousedown', () => {
      if (state.activeSlot !== i) {
        state.activeSlot = i;
        save();
        renderMatrix();
      }
    });
    slot.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        slotAction(i, btn.dataset.act);
      });
    });
    matrixEl.appendChild(slot);
    slotEls.push(slot);
  }
}

function slotAction(index, action) {
  const account = accountById(state.slots[index]);
  if (action === 'close') {
    state.slots[index] = null;
    save();
    renderAll();
    return;
  }
  if (!account) return;
  const view = getWebview(account);
  if (action === 'back' && view.canGoBack()) view.goBack();
  if (action === 'forward' && view.canGoForward()) view.goForward();
  if (action === 'reload') view.reload();
  if (action === 'external') window.omniai.openExternal(view.getURL() || account.url);
}

function updateSlotHeads() {
  slotEls.forEach((slot, i) => {
    const account = accountById(state.slots[i]);
    const title = slot.querySelector('.title');
    const url = slot.querySelector('.url');
    const swatch = slot.querySelector('.swatch');
    if (!account) {
      title.textContent = 'Pannello vuoto';
      url.textContent = '';
      swatch.style.background = '#334155';
      return;
    }
    title.textContent = account.label;
    swatch.style.background = account.color;
    const view = webviews.get(account.id);
    try {
      url.textContent = view ? view.getURL() : account.url;
    } catch {
      url.textContent = account.url;
    }
  });
}

function renderMatrix() {
  matrixEl.className = `layout-${state.layout}`;
  document.querySelectorAll('.layout-switch button').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.layout) === state.layout);
  });
  const visibleCount = state.layout;
  const inUse = new Set();
  slotEls.forEach((slot, i) => {
    slot.classList.toggle('hidden-slot', i >= visibleCount);
    slot.classList.toggle('active', i === state.activeSlot);
    const body = slot.querySelector('.slot-body');
    const account = accountById(state.slots[i]);
    if (account && i < visibleCount) {
      inUse.add(account.id);
      const view = getWebview(account);
      if (view.parentElement !== body) body.replaceChildren(view);
    } else if (!account) {
      body.innerHTML = '<div class="empty-slot">Seleziona un account dalla barra laterale<br/>per aprirlo in questo pannello.</div>';
    }
  });
  // Park webviews that are not on screen so their sessions stay alive.
  webviews.forEach((view, id) => {
    if (!inUse.has(id) && view.parentElement !== poolEl) poolEl.appendChild(view);
  });
  updateSlotHeads();
}

function renderSidebar() {
  const nav = document.getElementById('accounts');
  const query = document.getElementById('search').value.trim().toLowerCase();
  nav.innerHTML = '';
  const visibleIds = new Set(state.slots.slice(0, state.layout));
  for (const service of SERVICES) {
    const accounts = state.accounts.filter(
      (a) => a.service === service.id &&
        (!query || a.label.toLowerCase().includes(query) || service.name.toLowerCase().includes(query))
    );
    if (!accounts.length) continue;
    const group = document.createElement('div');
    const heading = document.createElement('div');
    heading.className = 'group-title';
    heading.textContent = service.name;
    group.appendChild(heading);
    for (const account of accounts) {
      const item = document.createElement('button');
      item.className = 'account' + (visibleIds.has(account.id) ? ' visible' : '');
      item.innerHTML = `
        <span class="dot ${loaded.has(account.id) ? 'loaded' : ''}"></span>
        <span class="meta">
          <span class="label"></span><br />
          <span class="service"></span>
        </span>
        <span class="remove" title="Elimina account e sessione">×</span>`;
      item.querySelector('.label').textContent = account.label;
      item.querySelector('.service').textContent = service.name;
      item.querySelector('.dot').style.boxShadow = loaded.has(account.id) ? '' : 'none';
      item.addEventListener('click', () => openAccount(account.id));
      item.addEventListener('dblclick', () => renameAccount(account.id));
      item.querySelector('.remove').addEventListener('click', (event) => {
        event.stopPropagation();
        removeAccount(account.id);
      });
      group.appendChild(item);
    }
    nav.appendChild(group);
  }
}

function openAccount(id) {
  const existing = state.slots.indexOf(id);
  if (existing >= 0 && existing < state.layout) {
    state.activeSlot = existing;
  } else {
    if (existing >= 0) state.slots[existing] = null;
    state.slots[state.activeSlot] = id;
  }
  save();
  renderAll();
}

function renameAccount(id) {
  const account = accountById(id);
  if (!account) return;
  const label = prompt('Nome account', account.label);
  if (label && label.trim()) {
    account.label = label.trim();
    save();
    renderAll();
  }
}

async function removeAccount(id) {
  const account = accountById(id);
  if (!account) return;
  if (!confirm(`Eliminare "${account.label}" e la sua sessione salvata?`)) return;
  state.accounts = state.accounts.filter((a) => a.id !== id);
  state.slots = state.slots.map((slot) => (slot === id ? null : slot));
  const view = webviews.get(id);
  if (view) view.remove();
  webviews.delete(id);
  loaded.delete(id);
  await window.omniai.clearSession(partitionOf(account));
  save();
  renderAll();
}

function renderAll() {
  renderSidebar();
  renderMatrix();
}

document.querySelectorAll('.layout-switch button').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.layout = Number(btn.dataset.layout);
    if (state.activeSlot >= state.layout) state.activeSlot = 0;
    save();
    renderAll();
  });
});

document.getElementById('search').addEventListener('input', renderSidebar);

// --- Add account dialog ---
const dialog = document.getElementById('account-dialog');
const serviceSelect = document.getElementById('field-service');
const labelField = document.getElementById('field-label');
const urlField = document.getElementById('field-url');
const colorField = document.getElementById('field-color');

for (const service of SERVICES) {
  const option = document.createElement('option');
  option.value = service.id;
  option.textContent = service.name;
  serviceSelect.appendChild(option);
}

function syncServiceFields() {
  const service = SERVICES.find((s) => s.id === serviceSelect.value);
  urlField.value = service.url;
  colorField.value = service.color;
  const count = state.accounts.filter((a) => a.service === service.id).length + 1;
  labelField.value = service.id === 'custom' ? '' : `${service.name} — Account ${count}`;
}
serviceSelect.addEventListener('change', syncServiceFields);

document.getElementById('add-account').addEventListener('click', () => {
  syncServiceFields();
  dialog.showModal();
});

document.getElementById('account-form').addEventListener('submit', (event) => {
  if (event.submitter && event.submitter.value !== 'save') return;
  const url = urlField.value.trim();
  const label = labelField.value.trim();
  if (!label || !/^https?:\/\//i.test(url)) {
    event.preventDefault();
    return;
  }
  const account = {
    id: uid(),
    service: serviceSelect.value,
    label,
    url,
    color: colorField.value
  };
  state.accounts.push(account);
  state.slots[state.activeSlot] = account.id;
  save();
  renderAll();
});

// --- Auto-update UI ---
window.omniai.getVersion().then((version) => {
  document.getElementById('app-version').textContent = `OmniAi v${version}`;
});
window.omniai.onUpdateStatus((message) => {
  document.getElementById('update-status').textContent = message;
});
document.getElementById('check-updates').addEventListener('click', () => {
  document.getElementById('update-status').textContent = 'Controllo aggiornamenti…';
  window.omniai.checkForUpdates();
});

buildSlots();
renderAll();
