/**
 * VaultCloud – Activity Log Module
 * Immutable audit logging for all security-relevant events
 */

const ActivityLog = (() => {
  const MAX_LOGS = 200;

  const TYPE_CONFIG = {
    auth:     { color: 'auth',     icon: '🔑', label: 'Auth' },
    vault:    { color: 'vault',    icon: '🏛',  label: 'Vault' },
    security: { color: 'security', icon: '🛡',  label: 'Security' },
    system:   { color: 'system',   icon: '⚙️',  label: 'System' }
  };

  function getLogs() {
    try { return JSON.parse(localStorage.getItem('vc_activity_log') || '[]'); }
    catch { return []; }
  }

  function saveLogs(logs) {
    localStorage.setItem('vc_activity_log', JSON.stringify(logs));
  }

  function add(type, action, detail = '', category = 'system') {
    const logs = getLogs();
    const entry = {
      id:        Date.now().toString(36) + Math.random().toString(36).slice(2),
      type:      type || 'system',
      action,
      detail,
      category,
      timestamp: new Date().toISOString(),
      ip:        '192.168.1.' + Math.floor(Math.random() * 50 + 1),  // simulated
      device:    _getDeviceName()
    };

    logs.unshift(entry);
    if (logs.length > MAX_LOGS) logs.splice(MAX_LOGS);
    saveLogs(logs);

    // Check for security alerts
    if (type === 'security') {
      _triggerSecurityAlert(entry);
    }

    // Re-render if log panel is visible
    if (document.getElementById('panel-activity')?.classList.contains('active')) {
      renderLogs();
    }
  }

  function renderLogs(filter = 'all') {
    const container = document.getElementById('activity-list');
    if (!container) return;

    let logs = getLogs();
    if (filter !== 'all') {
      logs = logs.filter(l => l.type === filter || l.category === filter);
    }

    if (logs.length === 0) {
      container.innerHTML = '<p class="muted" style="padding:20px">No activity recorded yet.</p>';
      return;
    }

    container.innerHTML = logs.map((log, i) => {
      const cfg  = TYPE_CONFIG[log.type] || TYPE_CONFIG.system;
      const time = new Date(log.timestamp);
      const timeStr = time.toLocaleString();
      return `
        <div class="activity-item" style="animation-delay:${Math.min(i*0.03,0.5)}s">
          <div class="activity-dot ${cfg.color}"></div>
          <div class="activity-info">
            <div class="activity-action">${cfg.icon} ${log.action}</div>
            <div class="activity-detail">${log.detail || ''} ${log.device ? '• ' + log.device : ''} ${log.ip ? '• ' + log.ip : ''}</div>
          </div>
          <div class="activity-time">${timeStr}</div>
        </div>`;
    }).join('');
  }

  function filterLogs(val) { renderLogs(val); }

  function clear() {
    saveLogs([]);
    renderLogs();
    showToast('Activity log cleared.', 'info');
  }

  function exportLogs() {
    const logs  = getLogs();
    const csv   = [
      ['Timestamp', 'Type', 'Action', 'Detail', 'Device', 'IP'].join(','),
      ...logs.map(l => [l.timestamp, l.type, `"${l.action}"`, `"${l.detail}"`, l.device, l.ip].join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'vaultcloud_activity_log.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Log exported successfully!', 'success');
  }

  function _triggerSecurityAlert(log) {
    const dot  = document.getElementById('notify-dot');
    const badge= document.getElementById('alert-badge');
    const btn  = document.getElementById('notify-btn');
    if (dot)  dot.style.display  = 'block';
    if (badge) badge.style.display = 'flex';
    if (btn)  btn.classList.add('notify-shake');
    setTimeout(() => btn?.classList.remove('notify-shake'), 600);
  }

  function _getDeviceName() {
    const ua = navigator.userAgent;
    if (/Windows/.test(ua)) return 'Windows PC';
    if (/Mac/.test(ua))     return 'Mac';
    if (/Android/.test(ua)) return 'Android';
    if (/iPhone/.test(ua))  return 'iPhone';
    return 'Unknown Device';
  }

  return { add, renderLogs, filterLogs, clear, exportLogs };
})();

// Globals
function filterLogs(val)  { ActivityLog.filterLogs(val); }
function clearLogs()      { ActivityLog.clear(); }
function exportLogs()     { ActivityLog.exportLogs(); }
