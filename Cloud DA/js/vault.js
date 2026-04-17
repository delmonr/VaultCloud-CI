/**
 * VaultCloud – Vault Module
 * CRUD operations for encrypted password entries
 */

const Vault = (() => {
  let _items = [];       // decrypted in-memory items
  let _filtered = [];    // current filtered view

  const CATEGORY_ICONS = {
    social:   '💬',
    banking:  '🏦',
    work:     '💼',
    shopping: '🛍️',
    other:    '🔑'
  };

  // ── Load vault for current user ──────────────────────────
  function load() {
    const user = Auth.getCurrentUser();
    if (!user) return;

    const users = Auth.getUsers();
    const userData = users[user.email];
    if (!userData || !userData.vault) { _items = []; return; }

    _items = [];
    for (const entry of userData.vault) {
      try {
        const decrypted = VaultCrypto.decrypt(entry.encryptedData, user.masterPassword);
        if (decrypted) {
          const data = JSON.parse(decrypted);
          _items.push({
            id:         entry.id,
            site:       data.site,
            username:   data.username,
            password:   data.password,
            url:        data.url || '',
            category:   data.category || 'other',
            notes:      data.notes || '',
            createdAt:  entry.createdAt,
            updatedAt:  entry.updatedAt,
            strength:   VaultCrypto.evaluateStrength(data.password)
          });
        }
      } catch (e) {
        console.warn('[Vault] Could not decrypt entry:', entry.id);
      }
    }

    _filtered = [..._items];
    _render();
    _updateStats();
    _updateCount();
  }

  // ── Save all items back to localStorage ───────────────────
  function _persist() {
    const user = Auth.getCurrentUser();
    if (!user) return;

    const users = Auth.getUsers();
    const userData = users[user.email];
    if (!userData) return;

    userData.vault = _items.map(item => ({
      id: item.id,
      encryptedData: VaultCrypto.encrypt(JSON.stringify({
        site:     item.site,
        username: item.username,
        password: item.password,
        url:      item.url,
        category: item.category,
        notes:    item.notes
      }), user.masterPassword),
      category:  item.category,
      siteHint:  item.site,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt
    }));

    users[user.email] = userData;
    Auth.saveUsers(users);

    // Update cloud sync indicator
    _simulateCloudSync();
  }

  function _simulateCloudSync() {
    const dot = document.querySelector('#cloud-status .status-dot');
    const text = document.querySelector('#cloud-status span:last-child');
    if (!dot || !text) return;
    dot.className = 'status-dot syncing';
    text.textContent = 'Syncing…';
    setTimeout(() => {
      dot.className = 'status-dot online';
      text.textContent = 'Cloud Synced';
    }, 1500);
  }

  // ── Add a new vault item ──────────────────────────────────
  function add(data) {
    const newItem = {
      id:         'vc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
      site:       data.site.trim(),
      username:   data.username.trim(),
      password:   data.password,
      url:        data.url || '',
      category:   data.category || 'other',
      notes:      data.notes || '',
      createdAt:  new Date().toISOString(),
      updatedAt:  new Date().toISOString(),
      strength:   VaultCrypto.evaluateStrength(data.password)
    };

    _items.unshift(newItem);
    _persist();
    _filtered = [..._items];
    _render();
    _updateStats();
    _updateCount();
    ActivityLog.add('vault', `Password added: ${newItem.site}`, newItem.username, 'vault');
    return newItem;
  }

  // ── Update an existing item ───────────────────────────────
  function update(id, data) {
    const idx = _items.findIndex(i => i.id === id);
    if (idx === -1) return false;

    _items[idx] = {
      ..._items[idx],
      site:      data.site.trim(),
      username:  data.username.trim(),
      password:  data.password,
      url:       data.url || '',
      category:  data.category || 'other',
      notes:     data.notes || '',
      updatedAt: new Date().toISOString(),
      strength:  VaultCrypto.evaluateStrength(data.password)
    };

    _persist();
    _filtered = [..._items];
    _render();
    _updateStats();
    ActivityLog.add('vault', `Password updated: ${data.site}`, data.username, 'vault');
    return true;
  }

  // ── Delete an item ────────────────────────────────────────
  function remove(id) {
    const item = _items.find(i => i.id === id);
    _items = _items.filter(i => i.id !== id);
    _persist();
    _filtered = [..._items];
    _render();
    _updateStats();
    _updateCount();
    if (item) ActivityLog.add('vault', `Password deleted: ${item.site}`, item.username, 'vault');
  }

  // ── Delete all ────────────────────────────────────────────
  function deleteAll() {
    _items = [];
    _persist();
    _filtered = [];
    _render();
    _updateStats();
    _updateCount();
    ActivityLog.add('security', 'All passwords deleted', 'Vault cleared', 'security');
  }

  // ── Get item by ID ────────────────────────────────────────
  function getById(id) {
    return _items.find(i => i.id === id) || null;
  }

  // ── All items ─────────────────────────────────────────────
  function getAll() { return [..._items]; }

  // ── Search ────────────────────────────────────────────────
  function search(query) {
    const q = query.toLowerCase().trim();
    if (!q) {
      _filtered = [..._items];
    } else {
      _filtered = _items.filter(i =>
        i.site.toLowerCase().includes(q) ||
        i.username.toLowerCase().includes(q) ||
        (i.url && i.url.toLowerCase().includes(q))
      );
    }
    _render();
  }

  // ── Category filter ───────────────────────────────────────
  function filterByCategory(cat) {
    if (cat === 'all') {
      _filtered = [..._items];
    } else {
      _filtered = _items.filter(i => i.category === cat);
    }
    _render();
  }

  // ── Render vault grid ─────────────────────────────────────
  function _render() {
    const grid  = document.getElementById('vault-grid');
    const empty = document.getElementById('vault-empty');
    if (!grid) return;

    if (_filtered.length === 0) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }
    empty.classList.add('hidden');

    grid.innerHTML = _filtered.map((item, idx) => _cardHTML(item, idx)).join('');
  }

  function _cardHTML(item, idx) {
    const icon    = CATEGORY_ICONS[item.category] || '🔑';
    const catCls  = `cat-${item.category}`;
    const masked  = '•'.repeat(Math.min(item.password.length, 14));
    const favicon = item.url ? `https://www.google.com/s2/favicons?sz=32&domain=${_getDomain(item.url)}` : '';
    const delay   = Math.min(idx * 0.04, 0.4);

    return `
    <div class="vault-card" style="animation-delay:${delay}s" onclick="viewPassword('${item.id}')">
      <div class="enc-badge" title="AES-256 Encrypted">🔒</div>
      <div class="card-header">
        <div class="card-favicon">
          ${favicon
            ? `<img src="${favicon}" onerror="this.parentElement.innerHTML='${icon}'" alt="${item.site}"/>`
            : icon
          }
        </div>
        <div class="card-info">
          <div class="card-site">${_esc(item.site)}</div>
          <div class="card-user">${_esc(item.username)}</div>
        </div>
        <span class="card-category ${catCls}">${item.category}</span>
      </div>

      <div class="card-pw-row" onclick="event.stopPropagation()">
        <span class="card-pw" id="pw-display-${item.id}">${masked}</span>
        <button class="card-btn" onclick="toggleCardPw('${item.id}')" title="Show/Hide">👁</button>
        <button class="card-btn" onclick="copyCardPw('${item.id}')" title="Copy">📋</button>
      </div>

      <div class="card-footer">
        <div class="card-strength strength-label-row">
          <div class="strength-pips ${item.strength.class}">
            <div class="pip"></div>
            <div class="pip"></div>
            <div class="pip"></div>
            <div class="pip"></div>
            <div class="pip"></div>
          </div>
          <span class="strength-text" style="color:${item.strength.color}">${item.strength.label}</span>
        </div>
        <div class="card-actions" onclick="event.stopPropagation()">
          <button class="card-action-btn" onclick="editPassword('${item.id}')" title="Edit">✏️</button>
          <button class="card-action-btn danger" onclick="deletePassword('${item.id}')" title="Delete">🗑</button>
        </div>
      </div>
    </div>`;
  }

  function _getDomain(url) {
    try { return new URL(url).hostname; } catch { return url; }
  }
  function _esc(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  // ── Stats ─────────────────────────────────────────────────
  function _updateStats() {
    const total  = _items.length;
    const strong = _items.filter(i => i.strength.score >= 4).length;
    const weak   = _items.filter(i => i.strength.score <= 2).length;
    _setEl('stat-total',  total);
    _setEl('stat-strong', strong);
    _setEl('stat-weak',   weak);
    _updateCount();
  }

  function _updateCount() {
    _setEl('vault-count', _items.length);
  }

  function _setEl(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  return {
    load,
    add,
    update,
    remove,
    deleteAll,
    getById,
    getAll,
    search,
    filterByCategory
  };
})();

// ── Global card helpers ───────────────────────────────────────
function toggleCardPw(id) {
  const el = document.getElementById(`pw-display-${id}`);
  if (!el) return;
  const item = Vault.getById(id);
  if (!item) return;

  if (el.classList.contains('revealed')) {
    el.textContent = '•'.repeat(Math.min(item.password.length, 14));
    el.classList.remove('revealed');
    ActivityLog.add('vault', `Password hidden: ${item.site}`, '', 'vault');
  } else {
    el.textContent = item.password;
    el.classList.add('revealed');
    ActivityLog.add('vault', `Password revealed: ${item.site}`, item.username, 'vault');
    // Auto-hide after 10s
    setTimeout(() => {
      el.textContent = '•'.repeat(Math.min(item.password.length, 14));
      el.classList.remove('revealed');
    }, 10000);
  }
}

function copyCardPw(id) {
  const item = Vault.getById(id);
  if (!item) return;
  navigator.clipboard.writeText(item.password).then(() => {
    showToast('Password copied to clipboard!', 'success');
    ActivityLog.add('vault', `Password copied: ${item.site}`, item.username, 'vault');
  });
}

function viewPassword(id) {
  const item = Vault.getById(id);
  if (!item) return;

  document.getElementById('view-title').textContent = item.site;
  document.getElementById('view-edit-btn').onclick   = () => { closeViewModal(); editPassword(id); };
  document.getElementById('view-delete-btn').onclick = () => { closeViewModal(); deletePassword(id); };

  const fields = [
    { label: 'Site / App',  value: item.site },
    { label: 'Username',    value: item.username, copy: true },
    { label: 'Password',    value: item.password, copy: true, masked: true },
    { label: 'URL',         value: item.url || '—', link: true },
    { label: 'Category',    value: item.category },
    { label: 'Strength',    value: `${item.strength.label} (${item.strength.percent}%)` },
    { label: 'Created',     value: new Date(item.createdAt).toLocaleString() },
    { label: 'Last Updated', value: new Date(item.updatedAt).toLocaleString() },
    ...(item.notes ? [{ label: 'Notes', value: item.notes }] : [])
  ];

  document.getElementById('view-content').innerHTML = fields.map(f => {
    const display = f.masked
      ? `<span id="view-pw-${id}" class="view-masked">•••••••••••••</span>`
      : (f.link && item.url ? `<a href="${item.url}" target="_blank" rel="noopener">${f.value}</a>` : `<span>${f.value}</span>`);

    const copyBtn  = f.copy ? `<button class="copy-btn" onclick="${f.masked ? `revealViewPw('${id}','${encodeURIComponent(item.password)}')` : `copyField('${encodeURIComponent(f.value)}')`}">${f.masked ? '👁 Reveal' : '📋 Copy'}</button>` : '';
    return `
      <div class="view-field">
        <span class="view-field-label">${f.label}</span>
        <div class="view-field-value">
          ${display}
          ${copyBtn}
        </div>
      </div>`;
  }).join('');

  document.getElementById('view-modal').classList.remove('hidden');
  ActivityLog.add('vault', `Password viewed: ${item.site}`, item.username, 'vault');
}

function revealViewPw(id, encodedPw) {
  const el  = document.getElementById(`view-pw-${id}`);
  const btn = el ? el.nextElementSibling || el.parentElement.querySelector('.copy-btn') : null;
  if (!el) return;
  const pw = decodeURIComponent(encodedPw);
  if (el.classList.contains('view-masked')) {
    el.textContent = pw;
    el.classList.remove('view-masked');
    if (btn) btn.textContent = '📋 Copy';
    if (btn) btn.onclick = () => copyField(encodedPw);
  } else {
    el.textContent = '•••••••••••••';
    el.classList.add('view-masked');
    if (btn) btn.textContent = '👁 Reveal';
    if (btn) btn.onclick = () => revealViewPw(id, encodedPw);
  }
}

function copyField(encodedVal) {
  const val = decodeURIComponent(encodedVal);
  navigator.clipboard.writeText(val).then(() => showToast('Copied to clipboard!', 'success'));
}

function closeViewModal()         { document.getElementById('view-modal').classList.add('hidden'); }
function closeViewOutside(e)      { if (e.target === document.getElementById('view-modal')) closeViewModal(); }
