/**
 * VaultCloud – UI Helpers
 * Toast notifications, modal management, canvas particles
 */

// ── Toast Notifications ───────────────────────────────────────
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast     = document.createElement('div');
  const icons     = { success: '✅', error: '❌', info: 'ℹ️', warn: '⚠️' };

  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => { toast.remove(); }, 3100);
}

// ── Password Strength UI ──────────────────────────────────────
function checkPasswordStrength(val) {
  const result = VaultCrypto.evaluateStrength(val);
  const bar    = document.getElementById('strength-bar');
  const label  = document.getElementById('strength-label');
  if (bar) { bar.style.width = result.percent + '%'; bar.style.background = result.color; }
  if (label) { label.textContent = result.label; label.style.color = result.color; }
}

function checkModalStrength(val) {
  const result = VaultCrypto.evaluateStrength(val);
  const bar    = document.getElementById('modal-strength-bar');
  const label  = document.getElementById('modal-strength-label');
  if (bar) { bar.style.width = result.percent + '%'; bar.style.background = result.color; }
  if (label) { label.textContent = result.label; label.style.color = result.color; }
}

// ── Password Visibility Toggle ────────────────────────────────
function togglePwVis(fieldId, btn) {
  const input = document.getElementById(fieldId);
  if (!input) return;
  const isHidden = input.type === 'password';
  input.type = isHidden ? 'text' : 'password';
  btn.textContent = isHidden ? '🙈' : '👁';
}

// ── Auth Tab Switching ────────────────────────────────────────
function switchAuthTab(tab) {
  const isLogin = tab === 'login';
  document.getElementById('login-form').classList.toggle('hidden', !isLogin);
  document.getElementById('signup-form').classList.toggle('hidden', isLogin);
  document.getElementById('tab-login').classList.toggle('active', isLogin);
  document.getElementById('tab-signup').classList.toggle('active', !isLogin);
}

// ── Panel Navigation ──────────────────────────────────────────
function showPanel(name, navEl) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const panel = document.getElementById(`panel-${name}`);
  if (panel) panel.classList.add('active');
  if (navEl) navEl.classList.add('active');

  // On-demand renders
  if (name === 'activity') ActivityLog.renderLogs();
  if (name === 'backup')   CloudBackup.init();

  // Close sidebar on mobile
  if (window.innerWidth <= 700) {
    document.getElementById('sidebar').classList.remove('open');
  }
}

// ── Sidebar Toggle (mobile) ───────────────────────────────────
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ── Search ────────────────────────────────────────────────────
function searchVault(q) { Vault.search(q); }

// ── Category Filter ───────────────────────────────────────────
function filterCat(cat, btn) {
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  Vault.filterByCategory(cat);
}

// ── Add/Edit Modal ────────────────────────────────────────────
function openAddModal() {
  document.getElementById('modal-title').textContent  = 'Add Password';
  document.getElementById('pw-edit-id').value         = '';
  document.getElementById('pw-form').reset();
  document.getElementById('modal-strength-bar').style.width = '0%';
  document.getElementById('modal-strength-label').textContent = '';
  document.getElementById('pw-modal').classList.remove('hidden');
}

function editPassword(id) {
  const item = Vault.getById(id);
  if (!item) return;

  document.getElementById('modal-title').textContent  = 'Edit Password';
  document.getElementById('pw-edit-id').value         = id;
  document.getElementById('pw-site').value            = item.site;
  document.getElementById('pw-username').value        = item.username;
  document.getElementById('pw-password').value        = item.password;
  document.getElementById('pw-url').value             = item.url;
  document.getElementById('pw-category').value        = item.category;
  document.getElementById('pw-notes').value           = item.notes;
  checkModalStrength(item.password);
  document.getElementById('pw-modal').classList.remove('hidden');
}

function closeModal() { document.getElementById('pw-modal').classList.add('hidden'); }
function closeModalOutside(e) { if (e.target.id === 'pw-modal') closeModal(); }

// ── Notifications Toggle ──────────────────────────────────────
function toggleNotifications() {
  const dot  = document.getElementById('notify-dot');
  const badge= document.getElementById('alert-badge');
  if (dot)  dot.style.display  = 'none';
  if (badge) badge.style.display = 'none';
  showToast('All notifications cleared.', 'info');
}

// ── Confirm Dialog ────────────────────────────────────────────
let _confirmCallback = null;
function showConfirm(title, msg, onConfirm) {
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-msg').textContent   = msg;
  _confirmCallback = onConfirm;
  document.getElementById('confirm-overlay').classList.remove('hidden');
}
function confirmCancel()  { document.getElementById('confirm-overlay').classList.add('hidden'); _confirmCallback = null; }
function confirmOK()      { document.getElementById('confirm-overlay').classList.add('hidden'); if (_confirmCallback) _confirmCallback(); _confirmCallback = null; }
document.addEventListener('DOMContentLoaded', () => {
  const okBtn = document.getElementById('confirm-ok-btn');
  if (okBtn) okBtn.onclick = confirmOK;
});

// ── MFA OTP Input Helpers ─────────────────────────────────────
function otpMove(input, nextIdx) {
  input.classList.toggle('filled', !!input.value);
  if (input.value && nextIdx <= 5) {
    document.getElementById(`otp-${nextIdx}`)?.focus();
  }
}
function otpBack(input, event, idx) {
  if (event.key === 'Backspace' && !input.value && idx > 0) {
    document.getElementById(`otp-${idx - 1}`)?.focus();
  }
}
function otpComplete() {
  const code = [...Array(6)].map((_,i) => document.getElementById(`otp-${i}`)?.value || '').join('');
  if (code.length === 6) setTimeout(() => verifyMFA(), 200);
}

// ── Auth Screen Particle Canvas ───────────────────────────────
function initParticleCanvas() {
  const canvas = document.getElementById('auth-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;

  const particles = Array.from({ length: 60 }, () => ({
    x:  Math.random() * canvas.width,
    y:  Math.random() * canvas.height,
    r:  Math.random() * 1.8 + 0.4,
    vx: (Math.random() - 0.5) * 0.4,
    vy: (Math.random() - 0.5) * 0.4,
    alpha: Math.random() * 0.5 + 0.1
  }));

  function drawFrame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x = canvas.width;
      if (p.x > canvas.width) p.x = 0;
      if (p.y < 0) p.y = canvas.height;
      if (p.y > canvas.height) p.y = 0;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(99,102,241,${p.alpha})`;
      ctx.fill();
    });

    // Draw connecting lines for nearby particles
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx   = particles[i].x - particles[j].x;
        const dy   = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < 100) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(99,102,241,${0.08 * (1 - dist/100)})`;
          ctx.lineWidth   = 0.5;
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(drawFrame);
  }
  drawFrame();

  window.addEventListener('resize', () => {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  });
}

// ── Vault Export ──────────────────────────────────────────────
function exportVault() {
  const items = Vault.getAll();
  if (!items.length) { showToast('Vault is empty.', 'warn'); return; }

  const user = Auth.getCurrentUser();
  const encryptedExport = VaultCrypto.encrypt(
    JSON.stringify({ items, exportedAt: new Date().toISOString(), email: user?.email }),
    user.masterPassword + '_export'
  );

  const blob = new Blob([encryptedExport], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `vaultcloud_export_${Date.now()}.enc`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Encrypted vault exported!', 'success');
  ActivityLog.add('security', 'Vault exported', `${items.length} items`, 'security');
}

// ── MFA Toggle ────────────────────────────────────────────────
function toggleMFA(checkbox) {
  const user  = Auth.getCurrentUser();
  if (!user) return;
  const users = Auth.getUsers();
  if (users[user.email]) {
    users[user.email].mfaEnabled = checkbox.checked;
    Auth.saveUsers(users);
    showToast(`MFA ${checkbox.checked ? 'enabled' : 'disabled'}.`, checkbox.checked ? 'success' : 'warn');
    ActivityLog.add('security', `MFA ${checkbox.checked ? 'enabled' : 'disabled'}`, user.email, 'security');
  }
}

// ── Delete All Confirm ────────────────────────────────────────
function confirmDeleteAll() {
  showConfirm('Delete All Passwords', 'This will permanently delete all stored passwords. This action cannot be undone.', () => {
    Vault.deleteAll();
    showToast('All passwords deleted.', 'success');
  });
}
