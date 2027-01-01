const SERVICES = [
  { id: 'muse', name: 'Muse.ai', url: 'https://muse.ai', color: '#22d3ee' },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app', color: '#818cf8' },
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com', color: '#34d399' },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai', color: '#fb923c' },
  { id: 'perplexity', name: 'Perplexity', url: 'https://www.perplexity.ai', color: '#2dd4bf' },
  { id: 'grok', name: 'Grok', url: 'https://grok.com', color: '#e2e8f0' },
  { id: 'midjourney', name: 'Midjourney', url: 'https://www.midjourney.com', color: '#f472b6' },
  { id: 'elevenlabs', name: 'ElevenLabs', url: 'https://elevenlabs.io', color: '#facc15' },
  { id: 'suno', name: 'Suno', url: 'https://suno.com', color: '#f43f5e' },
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
if (!Array.isArray(state.agents)) state.agents = [];

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
const accountById = (id) => state.accounts.find((a) => a.id === id);
const serviceName = (id) => (SERVICES.find((s) => s.id === id) || {}).name || id;
const partitionOf = (account) => `persist:omniai-${account.id}`;

// Real provider icons bundled with the app (assets/icons/<service>.png).
const PROVIDER_ICONS = ['muse', 'gemini', 'chatgpt', 'claude', 'perplexity', 'grok', 'midjourney', 'elevenlabs', 'suno'];
function providerIcon(serviceId, className) {
  if (!PROVIDER_ICONS.includes(serviceId)) {
    const span = document.createElement('span');
    span.className = className + ' icon-fallback';
    span.textContent = '🌐';
    return span;
  }
  const img = document.createElement('img');
  img.className = className;
  img.src = `../../assets/icons/${serviceId}.png`;
  img.alt = serviceName(serviceId);
  img.draggable = false;
  return img;
}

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
    registerPanels();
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
        <span class="slot-icon-wrap"></span>
        <span class="title"></span>
        <span class="url"></span>
        <button data-act="back" title="Indietro">←</button>
        <button data-act="forward" title="Avanti">→</button>
        <button data-act="reload" title="Ricarica">↻</button>
        <button data-act="agent" title="Copia prompt di migrazione agente">⧉</button>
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
    slot.querySelector('.title').addEventListener('contextmenu', (event) => {
      const account = accountById(state.slots[i]);
      if (!account) return;
      event.preventDefault();
      event.stopPropagation();
      openColorMenu(account, event.clientX, event.clientY);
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
  if (action === 'agent') {
    const agent = state.agents.find((a) => a.accountId === account.id);
    if (agent) copyText(migrationPrompt(agent));
  }
}

function updateSlotHeads() {
  slotEls.forEach((slot, i) => {
    const account = accountById(state.slots[i]);
    const title = slot.querySelector('.title');
    const url = slot.querySelector('.url');
    const iconWrap = slot.querySelector('.slot-icon-wrap');
    const agentBtn = slot.querySelector('[data-act="agent"]');
    if (!account) {
      title.textContent = 'Pannello vuoto';
      url.textContent = '';
      iconWrap.replaceChildren();
      iconWrap.style.boxShadow = 'none';
      if (agentBtn) agentBtn.style.display = 'none';
      return;
    }
    if (agentBtn) {
      agentBtn.style.display = state.agents.some((a) => a.accountId === account.id) ? '' : 'none';
    }
    title.textContent = account.label;
    iconWrap.replaceChildren(providerIcon(account.service, 'slot-icon'));
    iconWrap.style.boxShadow = `0 0 0 2px ${account.color}`;
    title.style.color = account.color;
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
  registerPanels();
}

function registerPanels() {
  const panels = [];
  state.slots.slice(0, state.layout).forEach((id, slot) => {
    const account = accountById(id);
    const view = account && webviews.get(account.id);
    if (!account || !view) return;
    try {
      panels.push({ webContentsId: view.getWebContentsId(), label: account.label, slot });
    } catch { /* webview not ready yet */ }
  });
  window.omniai.registerPanels(panels);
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
    heading.appendChild(providerIcon(service.id, 'group-icon'));
    const headingText = document.createElement('span');
    headingText.textContent = service.name;
    heading.appendChild(headingText);
    group.appendChild(heading);
    for (const account of accounts) {
      const item = document.createElement('button');
      item.className = 'account' + (visibleIds.has(account.id) ? ' visible' : '');
      item.innerHTML = `
        <span class="account-icon-wrap"></span>
        <span class="meta">
          <span class="label"></span><br />
          <span class="service"></span>
        </span>
        <span class="remove" title="Elimina account e sessione">×</span>`;
      item.querySelector('.label').textContent = account.label;
      item.querySelector('.service').textContent = service.name;
      const iconWrap = item.querySelector('.account-icon-wrap');
      iconWrap.replaceChildren(providerIcon(account.service, 'account-icon'));
      iconWrap.style.boxShadow = `0 0 0 2px ${account.color}`;
      iconWrap.classList.toggle('loaded', loaded.has(account.id));
      item.querySelector('.label').style.color = account.color;
      item.addEventListener('click', () => openAccount(account.id));
      item.addEventListener('dblclick', () => renameAccount(account.id));
      item.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        openColorMenu(account, event.clientX, event.clientY);
      });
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


// --- Account color picker (right-click on chat name) ---
const COLOR_PALETTE = [
  '#22d3ee', '#38bdf8', '#818cf8', '#a78bfa', '#e879f9', '#f472b6',
  '#fb7185', '#f87171', '#fb923c', '#facc15', '#a3e635', '#34d399',
  '#2dd4bf', '#e2e8f0', '#94a3b8', '#ffffff'
];
let colorMenuEl = null;

function closeColorMenu() {
  if (colorMenuEl) colorMenuEl.remove();
  colorMenuEl = null;
}

function openColorMenu(account, x, y) {
  closeColorMenu();
  const menu = document.createElement('div');
  menu.className = 'color-menu';
  const heading = document.createElement('div');
  heading.className = 'color-menu-title';
  heading.textContent = `Colore — ${account.label}`;
  menu.appendChild(heading);
  const grid = document.createElement('div');
  grid.className = 'color-grid';
  for (const color of COLOR_PALETTE) {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.className = 'color-swatch' + (account.color === color ? ' selected' : '');
    swatch.style.background = color;
    swatch.title = color;
    swatch.addEventListener('click', () => {
      account.color = color;
      save();
      closeColorMenu();
      renderAll();
    });
    grid.appendChild(swatch);
  }
  menu.appendChild(grid);
  const custom = document.createElement('label');
  custom.className = 'color-custom';
  custom.textContent = 'Personalizzato ';
  const picker = document.createElement('input');
  picker.type = 'color';
  picker.value = account.color;
  picker.addEventListener('input', () => {
    account.color = picker.value;
    save();
    renderAll();
  });
  custom.appendChild(picker);
  menu.appendChild(custom);
  const actions = document.createElement('div');
  actions.className = 'color-menu-actions';
  const rename = document.createElement('button');
  rename.type = 'button';
  rename.textContent = 'Rinomina';
  rename.addEventListener('click', () => { closeColorMenu(); renameAccount(account.id); });
  actions.appendChild(rename);
  const agent = state.agents.find((a) => a.accountId === account.id);
  if (agent) {
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.textContent = 'Copia prompt agente';
    copy.addEventListener('click', () => { closeColorMenu(); copyText(migrationPrompt(agent)); });
    actions.appendChild(copy);
  }
  menu.appendChild(actions);
  document.body.appendChild(menu);
  const rect = menu.getBoundingClientRect();
  menu.style.left = Math.min(x, window.innerWidth - rect.width - 8) + 'px';
  menu.style.top = Math.min(y, window.innerHeight - rect.height - 8) + 'px';
  colorMenuEl = menu;
}

document.addEventListener('mousedown', (event) => {
  if (colorMenuEl && !colorMenuEl.contains(event.target)) closeColorMenu();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeColorMenu();
});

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

// --- Agent migration ---
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

function migrationPrompt(agent) {
  const lines = [
    `Sei ${agent.name}. Da ora assumi questa identità e segui queste istruzioni in ogni risposta, finché non ti dico il contrario.`,
    '',
    '## Istruzioni e personalità',
    agent.instructions || '(nessuna istruzione fornita)'
  ];
  if (agent.memory) lines.push('', '## Memoria e contesto da ricordare', agent.memory);
  lines.push(
    '',
    '## Conferma',
    'Rispondi con un breve riepilogo: chi sei, come ti comporterai e cosa hai memorizzato. Poi resta in attesa del mio primo compito.'
  );
  return lines.join('\n');
}

const migrationDialog = document.getElementById('migration-dialog');
const agentServiceSelect = document.getElementById('agent-service');
for (const service of SERVICES.filter((s) => s.id !== 'custom')) {
  const option = document.createElement('option');
  option.value = service.id;
  option.textContent = service.name;
  agentServiceSelect.appendChild(option);
}

function migrationStatus(message) {
  document.getElementById('migration-status').textContent = message;
}

function readAgentForm() {
  return {
    name: document.getElementById('agent-name').value.trim(),
    service: agentServiceSelect.value,
    instructions: document.getElementById('agent-instructions').value.trim(),
    memory: document.getElementById('agent-memory').value.trim()
  };
}

function renderAgentList() {
  const list = document.getElementById('agent-list');
  list.innerHTML = '';
  if (!state.agents.length) return;
  const heading = document.createElement('h3');
  heading.textContent = 'Agenti migrati';
  list.appendChild(heading);
  for (const agent of state.agents) {
    const row = document.createElement('div');
    row.className = 'agent-row';
    row.innerHTML = '<span class="grow"></span><button type="button">Copia prompt</button><button type="button">Apri pannello</button>';
    row.querySelector('.grow').textContent = `${agent.name} — ${serviceName(agent.service)}`;
    row.children[1].addEventListener('click', async () => {
      migrationStatus(await copyText(migrationPrompt(agent))
        ? `Prompt di ${agent.name} copiato: incollalo nella chat del pannello (tasto destro → Incolla).`
        : 'Copia non riuscita.');
    });
    row.children[2].addEventListener('click', () => {
      migrationDialog.close();
      if (agent.accountId) openAccount(agent.accountId);
    });
    list.appendChild(row);
  }
}

document.getElementById('open-migration').addEventListener('click', () => {
  renderAgentList();
  migrationDialog.showModal();
});

document.getElementById('agent-copy-prompt').addEventListener('click', async () => {
  const agent = readAgentForm();
  if (!agent.name || !agent.instructions) {
    migrationStatus('Servono almeno nome agente e istruzioni.');
    return;
  }
  migrationStatus(await copyText(migrationPrompt(agent))
    ? 'Prompt di migrazione copiato: incollalo nella chat di destinazione (tasto destro → Incolla).'
    : 'Copia non riuscita.');
});

document.getElementById('agent-create').addEventListener('click', async () => {
  const form = readAgentForm();
  if (!form.name || !form.instructions) {
    migrationStatus('Servono almeno nome agente e istruzioni.');
    return;
  }
  const service = SERVICES.find((s) => s.id === form.service);
  const account = {
    id: uid(),
    service: form.service,
    label: form.name,
    url: service.url,
    color: service.color
  };
  state.accounts.push(account);
  state.agents.push({ id: uid(), accountId: account.id, ...form });
  state.slots[state.activeSlot] = account.id;
  save();
  renderAll();
  renderAgentList();
  const copied = await copyText(migrationPrompt(form));
  migrationStatus(
    `Pannello "${form.name}" creato su ${service.name}. ` +
    (copied
      ? 'Prompt copiato: fai login nel pannello, poi tasto destro → Incolla nella chat e invia.'
      : 'Fai login nel pannello e copia il prompt dal pulsante ⧉ nella testata.')
  );
});

document.getElementById('agent-file').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  const text = await file.text();
  let parsed = null;
  if (file.name.toLowerCase().endsWith('.json')) {
    try { parsed = JSON.parse(text); } catch { parsed = null; }
  }
  if (parsed && typeof parsed === 'object') {
    const data = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    document.getElementById('agent-name').value = data.name || file.name.replace(/\.[^.]+$/, '');
    const instructions = [data.description, data.personality, data.system_prompt, data.instructions, data.scenario]
      .filter(Boolean).join('\n\n');
    document.getElementById('agent-instructions').value = instructions || text;
    document.getElementById('agent-memory').value = data.memory || data.first_mes || '';
  } else {
    document.getElementById('agent-name').value = file.name.replace(/\.[^.]+$/, '');
    document.getElementById('agent-instructions').value = text.trim();
  }
  migrationStatus(`Scheda importata da ${file.name}: controlla i campi, poi crea il pannello.`);
  event.target.value = '';
});

// --- Workspace export/import (no sessions, no passwords) ---
document.getElementById('workspace-export').addEventListener('click', () => {
  const payload = {
    app: 'OmniAi',
    format: 1,
    exportedAt: new Date().toISOString(),
    accounts: state.accounts,
    agents: state.agents,
    layout: state.layout,
    slots: state.slots,
    activeSlot: state.activeSlot
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'omniai-workspace.json';
  link.click();
  URL.revokeObjectURL(link.href);
  migrationStatus('Workspace esportato: account, layout e agenti. Le sessioni restano su questo PC.');
});

document.getElementById('workspace-file').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || !Array.isArray(data.accounts)) throw new Error('formato non valido');
    if (!confirm('Importare il workspace? Gli account attuali verranno sostituiti (le sessioni esistenti non vengono toccate, ma servirà login per i nuovi account).')) return;
    const idMap = new Map();
    state.accounts = data.accounts.map((a) => {
      const id = uid();
      idMap.set(a.id, id);
      return { id, service: a.service, label: a.label, url: a.url, color: a.color };
    });
    state.agents = (Array.isArray(data.agents) ? data.agents : []).map((agent) => ({
      ...agent,
      id: uid(),
      accountId: idMap.get(agent.accountId) || null
    }));
    state.layout = [1, 2, 4].includes(data.layout) ? data.layout : 4;
    state.slots = (Array.isArray(data.slots) ? data.slots : []).slice(0, 4)
      .map((id) => idMap.get(id) || null);
    while (state.slots.length < 4) state.slots.push(null);
    state.activeSlot = 0;
    save();
    renderAll();
    renderAgentList();
    migrationStatus('Workspace importato. Fai login una volta per account: le sessioni resteranno salvate.');
  } catch {
    migrationStatus('File workspace non valido.');
  }
  event.target.value = '';
});


// --- Download notifications (files land in the Downloads folder) ---
let downloadToast = null;
let downloadToastTimer = null;
function showDownloadToast(message, filePath) {
  if (!downloadToast) {
    downloadToast = document.createElement('div');
    downloadToast.className = 'download-toast';
    document.body.appendChild(downloadToast);
  }
  downloadToast.innerHTML = '';
  const text = document.createElement('span');
  text.textContent = message;
  downloadToast.appendChild(text);
  if (filePath) {
    const show = document.createElement('button');
    show.type = 'button';
    show.textContent = 'Mostra nella cartella';
    show.addEventListener('click', () => window.omniai.showDownload(filePath));
    downloadToast.appendChild(show);
  }
  const open = document.createElement('button');
  open.type = 'button';
  open.textContent = 'Apri Download';
  open.addEventListener('click', () => window.omniai.openDownloads());
  downloadToast.appendChild(open);
  downloadToast.classList.add('visible');
  clearTimeout(downloadToastTimer);
  downloadToastTimer = setTimeout(() => downloadToast.classList.remove('visible'), 8000);
}

window.omniai.onDownloadStatus(({ state, filename, path: filePath }) => {
  if (state === 'started') showDownloadToast(`Download in corso: ${filename}`);
  else if (state === 'completed') showDownloadToast(`Scaricato in Download: ${filename}`, filePath);
  else if (state === 'cancelled') showDownloadToast(`Download annullato: ${filename}`);
  else showDownloadToast(`Download non riuscito: ${filename}`);
});


buildSlots();
renderAll();
