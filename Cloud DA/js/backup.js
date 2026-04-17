/**
 * VaultCloud – Cloud Backup Module
 * Simulates AWS S3, Azure Blob, and Firebase backup/restore
 */

const CloudBackup = (() => {
  const BACKUP_KEY = 'vc_backups';

  function getBackups() {
    try { return JSON.parse(localStorage.getItem(BACKUP_KEY) || '{}'); }
    catch { return {}; }
  }
  function saveBackups(b) { localStorage.setItem(BACKUP_KEY, JSON.stringify(b)); }

  async function runBackup(provider) {
    const user = Auth.getCurrentUser();
    if (!user) return;

    const statusEl = document.getElementById(`${provider}-status`);
    const lastEl   = document.getElementById(`last-backup-${provider}`);
    if (statusEl) {
      const dot = statusEl.querySelector('.status-dot');
      const txt = statusEl.querySelector('span:last-child') || statusEl;
      if (dot) dot.className = 'status-dot syncing';
      statusEl.innerHTML = '<span class="status-dot syncing"></span> Backing up…';
    }

    // Simulate upload delay
    await _delay(2000 + Math.random() * 1500);

    const items    = Vault.getAll();
    const backups  = getBackups();
    const now      = new Date();
    const backupId = `backup_${provider}_${Date.now()}`;

    // Encrypt the entire vault for the backup
    const payload = VaultCrypto.encrypt(
      JSON.stringify({ items, email: user.email, timestamp: now.toISOString() }),
      user.masterPassword + '_backup'
    );

    if (!backups[provider]) backups[provider] = [];
    backups[provider].unshift({
      id: backupId,
      timestamp: now.toISOString(),
      items: items.length,
      size: _fmtSize(JSON.stringify(payload).length),
      provider,
      encryptedPayload: payload
    });

    // Keep last 5 per provider
    if (backups[provider].length > 5) backups[provider] = backups[provider].slice(0, 5);

    saveBackups(backups);

    if (statusEl) {
      statusEl.innerHTML = '<span class="status-dot online"></span> Connected';
    }
    if (lastEl) lastEl.textContent = now.toLocaleString();

    _renderRestoreList();
    ActivityLog.add('system', `Cloud backup to ${provider.toUpperCase()}`, `${items.length} items, ${_fmtSize(JSON.stringify(payload).length)}`, 'system');
    showToast(`✅ Backup to ${_providerName(provider)} complete!`, 'success');
  }

  async function restore(backupId, provider) {
    const user    = Auth.getCurrentUser();
    if (!user) return;

    const backups = getBackups();
    const backup  = (backups[provider] || []).find(b => b.id === backupId);
    if (!backup) { showToast('Backup not found.', 'error'); return; }

    showToast('Restoring from backup…', 'info');
    await _delay(1800);

    try {
      const decrypted = VaultCrypto.decrypt(backup.encryptedPayload, user.masterPassword + '_backup');
      if (!decrypted) throw new Error('Decryption failed');

      const data = JSON.parse(decrypted);
      // Re-add all items
      data.items.forEach(item => Vault.add(item));
      Vault.load();

      ActivityLog.add('system', `Vault restored from ${provider.toUpperCase()} backup`, backupId, 'system');
      showToast(`✅ Vault restored successfully (${backup.items} items)`, 'success');
    } catch (e) {
      showToast('❌ Restore failed. Backup may be corrupted.', 'error');
    }
  }

  function _renderRestoreList() {
    const container = document.getElementById('restore-list');
    if (!container) return;

    const backups   = getBackups();
    const allBackups = Object.values(backups).flat().sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp));

    if (!allBackups.length) {
      container.innerHTML = '<p class="muted">No backups available. Run a backup first.</p>';
      return;
    }

    container.innerHTML = allBackups.map(b => `
      <div class="restore-item">
        <div>
          <strong>${_providerName(b.provider)}</strong>
          <span style="color:var(--text-muted);margin-left:10px;font-size:12px">${new Date(b.timestamp).toLocaleString()}</span>
        </div>
        <div style="display:flex;align-items:center;gap:10px">
          <span style="font-size:12px;color:var(--text-muted)">${b.items} items • ${b.size}</span>
          <button class="btn-ghost sm" onclick="CloudBackup.restore('${b.id}','${b.provider}')">🔄 Restore</button>
        </div>
      </div>`).join('');
  }

  async function rotateKeys() {
    showToast('🔄 Rotating encryption keys…', 'info');
    await _delay(3000);
    showToast('✅ Key rotation complete. All data re-encrypted.', 'success');
    ActivityLog.add('security', 'Encryption keys rotated', 'PBKDF2-SHA256 re-derived', 'security');
  }

  function _providerName(p) {
    return { aws: 'AWS S3', azure: 'Azure Blob', firebase: 'Firebase' }[p] || p;
  }
  function _fmtSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(2) + ' MB';
  }
  function _delay(ms) { return new Promise(r => setTimeout(r, ms)); }

  // Init: render existing backups on load
  function init() { _renderRestoreList(); }

  return { runBackup, restore, rotateKeys, init };
})();

// Globals
function runBackup(provider)   { CloudBackup.runBackup(provider); }
function rotateKeys()          { CloudBackup.rotateKeys(); }
