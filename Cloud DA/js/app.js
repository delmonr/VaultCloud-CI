/**
 * VaultCloud – Main Application Controller
 * Orchestrates all modules, loading screen, auth flow, and event handlers
 */

// ── Loading Screen ────────────────────────────────────────────
const LOADING_STEPS = [
  { pct: 15, msg: 'Loading cryptographic engine…' },
  { pct: 35, msg: 'Initializing AES-256 encryption…' },
  { pct: 55, msg: 'Establishing secure cloud connection…' },
  { pct: 70, msg: 'Verifying security certificates…' },
  { pct: 85, msg: 'Checking session integrity…' },
  { pct: 100, msg: 'Ready.' }
];

async function runLoadingSequence() {
  const bar    = document.getElementById('loading-bar');
  const status = document.getElementById('loading-status');

  for (const step of LOADING_STEPS) {
    await _delay(350 + Math.random() * 250);
    bar.style.width    = step.pct + '%';
    status.textContent = step.msg;
  }

  await _delay(400);

  // Check for existing session
  const user = Auth.getCurrentUser();
  document.getElementById('loading-screen').classList.add('hidden');

  if (user) {
    _initMainApp(user);
  } else {
    document.getElementById('auth-screen').classList.remove('hidden');
    initParticleCanvas();
  }
}

// ── Auth Handlers ─────────────────────────────────────────────
async function handleLogin(e) {
  e.preventDefault();
  const email  = document.getElementById('login-email').value;
  const master = document.getElementById('login-master').value;
  const btn    = document.getElementById('login-btn');
  const errEl  = document.getElementById('login-error');

  btn.querySelector('.btn-text').classList.add('hidden');
  btn.querySelector('.btn-loader').classList.remove('hidden');
  errEl.classList.add('hidden');

  await _delay(800);  // Simulate auth latency

  const result = Auth.login(email, master);

  btn.querySelector('.btn-text').classList.remove('hidden');
  btn.querySelector('.btn-loader').classList.add('hidden');

  if (!result.success) {
    errEl.textContent = result.error;
    errEl.classList.remove('hidden');
    _shakeForm('login-form');
    return;
  }

  if (result.requiresMFA) {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('mfa-screen').classList.remove('hidden');
    document.getElementById('mfa-email-display').textContent = result.email;
    document.getElementById('mfa-code-hint').textContent = result.mfaCode;
    document.getElementById('otp-0').focus();
    return;
  }

  document.getElementById('auth-screen').classList.add('hidden');
  _initMainApp(result.user);
}

async function handleSignup(e) {
  e.preventDefault();
  const name    = document.getElementById('signup-name').value;
  const email   = document.getElementById('signup-email').value;
  const master  = document.getElementById('signup-master').value;
  const confirm = document.getElementById('signup-confirm').value;
  const errEl   = document.getElementById('signup-error');

  errEl.classList.add('hidden');

  if (master !== confirm) {
    errEl.textContent = 'Passwords do not match.';
    errEl.classList.remove('hidden');
    return;
  }

  await _delay(600);

  const result = Auth.signup(name, email, master);
  if (!result.success) {
    errEl.textContent = result.error;
    errEl.classList.remove('hidden');
    return;
  }

  showToast('Account created! Please sign in.', 'success');
  switchAuthTab('login');
  document.getElementById('login-email').value = email;
}

function verifyMFA() {
  const code = [...Array(6)].map((_,i) => document.getElementById(`otp-${i}`)?.value || '').join('');
  const errEl = document.getElementById('mfa-error');
  errEl.classList.add('hidden');

  if (code.length !== 6) {
    showToast('Enter the 6-digit code.', 'warn'); return;
  }

  const result = Auth.verifyMFA(code);
  if (!result.success) {
    errEl.textContent = result.error;
    errEl.classList.remove('hidden');
    // Clear inputs
    [...Array(6)].forEach((_,i) => { const el = document.getElementById(`otp-${i}`); if(el) { el.value = ''; el.classList.remove('filled'); } });
    document.getElementById('otp-0').focus();
    return;
  }

  document.getElementById('mfa-screen').classList.add('hidden');
  _initMainApp(result.user);
}

function resendOTP() {
  const newCode = Auth.resendMFA();
  document.getElementById('mfa-code-hint').textContent = newCode;
  showToast('New code sent!', 'info');
  [...Array(6)].forEach((_,i) => { const el = document.getElementById(`otp-${i}`); if(el) { el.value = ''; el.classList.remove('filled'); } });
  document.getElementById('otp-0').focus();
}

function logout() {
  showConfirm('Sign Out', 'Are you sure you want to sign out?', () => {
    Auth.logout();
    window.location.reload();
  });
}

// ── Main App Init ──────────────────────────────────────────────
function _initMainApp(user) {
  document.getElementById('main-app').classList.remove('hidden');

  // Populate user info
  const name   = user.name || user.email.split('@')[0];
  const initials = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0,2);
  const avatarEl = document.getElementById('sidebar-avatar');
  const nameEl   = document.getElementById('sidebar-name');
  if (avatarEl) avatarEl.textContent = initials;
  if (nameEl)   nameEl.textContent   = name;

  // Load vault
  Vault.load();

  // Start session timer
  Session.start(15);

  // Boot backup
  CloudBackup.init();

  // Log boot
  ActivityLog.add('system', 'VaultCloud initialized', `User: ${user.email}`, 'system');

  // Welcome toast
  showToast(`Welcome back, ${name.split(' ')[0]}! 🔐`, 'success');
}

// ── Save Password (Add/Edit) ───────────────────────────────────
function savePassword(e) {
  e.preventDefault();
  const id = document.getElementById('pw-edit-id').value;
  const data = {
    site:     document.getElementById('pw-site').value,
    username: document.getElementById('pw-username').value,
    password: document.getElementById('pw-password').value,
    url:      document.getElementById('pw-url').value,
    category: document.getElementById('pw-category').value,
    notes:    document.getElementById('pw-notes').value
  };

  if (id) {
    Vault.update(id, data);
    showToast('Password updated securely!', 'success');
  } else {
    Vault.add(data);
    showToast('Password saved with AES-256 encryption!', 'success');
  }

  closeModal();
}

// ── Delete Password ────────────────────────────────────────────
function deletePassword(id) {
  const item = Vault.getById(id);
  if (!item) return;
  showConfirm('Delete Password', `Delete the password for "${item.site}"? This cannot be undone.`, () => {
    Vault.remove(id);
    showToast('Password deleted.', 'info');
  });
}

// ── Helpers ────────────────────────────────────────────────────
function _delay(ms) { return new Promise(r => setTimeout(r, ms)); }

function _shakeForm(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  form.style.animation = 'shake 0.4s ease';
  setTimeout(() => { form.style.animation = ''; }, 450);
}

// ── Bootstrap ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Add shake keyframes if not already there
  if (!document.getElementById('shake-style')) {
    const s = document.createElement('style');
    s.id = 'shake-style';
    s.textContent = `
      @keyframes shake {
        0%,100%{transform:translateX(0)}
        20%{transform:translateX(-8px)}
        40%{transform:translateX(8px)}
        60%{transform:translateX(-5px)}
        80%{transform:translateX(5px)}
      }`;
    document.head.appendChild(s);
  }
  runLoadingSequence();
});
