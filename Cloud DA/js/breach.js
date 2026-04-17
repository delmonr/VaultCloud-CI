/**
 * VaultCloud – Breach Detection Module
 * Simulates HaveIBeenPwned API with k-anonymity model
 */

const BreachDetector = (() => {
  // Simulated known breached emails / password hashes
  const BREACHED_EMAILS = new Set([
    'test@test.com', 'password@test.com', 'admin@admin.com',
    'user@example.com', '123@456.com', 'leaked@hack.com',
    'breach@test.com', 'compromised@email.com'
  ]);

  // Common weak/breached passwords (SHA-256 prefixes for k-anonymity demo)
  const WEAK_PASSWORDS = new Set([
    'password', 'password123', '123456', '123456789', 'qwerty',
    'abc123', 'password1', 'admin', 'letmein', 'welcome',
    'monkey', 'dragon', 'master', '1234567890', 'iloveyou',
    'sunshine', 'princess', 'football', '12345678', 'qwerty123',
    'passw0rd', 'solo', 'batman', 'superman', 'hello123',
    'charlie', 'donald', 'password!', 'shadow', 'michael'
  ]);

  async function checkEmail(email) {
    if (!email) { showToast('Enter an email address.', 'warn'); return; }
    _showLoading('Querying breach databases…');

    await _delay(1500);

    const isBreached = BREACHED_EMAILS.has(email.toLowerCase());
    const result = document.getElementById('breach-result');
    result.classList.remove('hidden', 'safe', 'danger');

    if (isBreached) {
      result.classList.add('danger');
      result.innerHTML = `
        <h4 style="color:#fb7185;margin-bottom:8px">⚠️ Breach Found!</h4>
        <p><strong>${email}</strong> was found in known data breaches.</p>
        <ul style="margin:10px 0 0 16px;font-size:13px;color:var(--text-secondary)">
          <li>Change your password immediately</li>
          <li>Enable 2FA on this account</li>
          <li>Check for unauthorized access</li>
        </ul>`;
      ActivityLog.add('security', `Email breach detected: ${email}`, 'Found in known breaches', 'security');
    } else {
      result.classList.add('safe');
      result.innerHTML = `
        <h4 style="color:#6ee7b7;margin-bottom:8px">✅ No Breaches Found</h4>
        <p><strong>${email}</strong> was not found in known breach databases.</p>
        <p style="font-size:12px;margin-top:8px;color:var(--text-muted)">Continue practicing good security hygiene.</p>`;
      ActivityLog.add('vault', `Email breach check: ${email}`, 'No breaches found', 'vault');
    }
  }

  async function checkPassword(password) {
    if (!password) { showToast('Enter a password to check.', 'warn'); return; }
    _showLoading('Hash-checking via k-anonymity model…');

    // Simulate SHA-256 hash (k-anonymity: only first 5 chars sent to server)
    const hash   = VaultCrypto.sha256(password);
    const prefix = hash.slice(0, 5);

    await _delay(2000);

    const isWeak     = WEAK_PASSWORDS.has(password.toLowerCase());
    const strength   = VaultCrypto.evaluateStrength(password);
    const result     = document.getElementById('breach-result');
    result.classList.remove('hidden', 'safe', 'danger');

    if (isWeak) {
      result.classList.add('danger');
      result.innerHTML = `
        <h4 style="color:#fb7185;margin-bottom:8px">⚠️ Compromised Password!</h4>
        <p>This password has been exposed in <strong>data breaches</strong>.</p>
        <p style="font-size:12px;margin-top:8px;color:var(--text-muted)">Hash prefix checked: <code style="color:var(--cyan)">${prefix}…</code></p>
        <p style="font-size:12px;margin-top:4px;color:var(--text-muted)">Never use this password anywhere.</p>`;
      ActivityLog.add('security', 'Breached password detected', `Hash: ${prefix}…`, 'security');
    } else {
      const color = strength.color;
      result.classList.add('safe');
      result.innerHTML = `
        <h4 style="color:#6ee7b7;margin-bottom:8px">✅ Not Found in Breaches</h4>
        <p>This password was not found in known breach databases.</p>
        <p style="font-size:12px;margin-top:8px">Strength: <strong style="color:${color}">${strength.label}</strong></p>
        <p style="font-size:12px;margin-top:4px;color:var(--text-muted)">Hash prefix checked: <code style="color:var(--cyan)">${prefix}…</code></p>`;
      ActivityLog.add('vault', 'Password breach check completed', 'Not found in breaches', 'vault');
    }
  }

  async function scanVault() {
    const items = Vault.getAll();
    if (!items.length) {
      showToast('Your vault is empty.', 'warn'); return;
    }

    _showLoading(`Scanning ${items.length} passwords…`);
    await _delay(2500);

    const result = document.getElementById('breach-result');
    result.classList.remove('hidden', 'safe', 'danger');

    const compromised = items.filter(i => WEAK_PASSWORDS.has(i.password.toLowerCase()));
    const weak        = items.filter(i => i.strength.score <= 2);
    const reused      = _findReused(items);

    if (compromised.length > 0 || weak.length > 0 || reused.length > 0) {
      result.classList.add('danger');
      result.innerHTML = `
        <h4 style="color:#fb7185;margin-bottom:12px">⚠️ Issues Found in Your Vault</h4>
        ${compromised.length ? `<p>🚨 <strong>${compromised.length}</strong> password(s) found in breach databases: ${compromised.map(i=>`<em>${i.site}</em>`).join(', ')}</p>` : ''}
        ${weak.length ? `<p>⚠️ <strong>${weak.length}</strong> weak password(s): ${weak.map(i=>`<em>${i.site}</em>`).join(', ')}</p>` : ''}
        ${reused.length ? `<p>🔄 <strong>${reused.length}</strong> reused password(s) detected</p>` : ''}
        <p style="font-size:12px;margin-top:10px;color:var(--text-muted)">Use the Password Generator to create strong, unique passwords.</p>`;
      ActivityLog.add('security', `Vault scan: ${compromised.length} breached, ${weak.length} weak`, '', 'security');
    } else {
      result.classList.add('safe');
      result.innerHTML = `
        <h4 style="color:#6ee7b7;margin-bottom:8px">✅ Vault is Secure!</h4>
        <p>All <strong>${items.length}</strong> passwords passed security checks.</p>
        <p style="font-size:12px;margin-top:8px;color:var(--text-muted)">No breaches or weak passwords detected.</p>`;
      ActivityLog.add('vault', `Vault scan complete: ${items.length} passwords checked`, 'All secure', 'vault');
    }
  }

  function _findReused(items) {
    const seen = new Map();
    items.forEach(i => {
      const k = i.password;
      if (!seen.has(k)) seen.set(k, []);
      seen.get(k).push(i.site);
    });
    return [...seen.values()].filter(arr => arr.length > 1).flat();
  }

  function _showLoading(msg) {
    const result = document.getElementById('breach-result');
    result.classList.remove('hidden', 'safe', 'danger');
    result.style.background = 'rgba(99,102,241,0.08)';
    result.style.borderColor = 'rgba(99,102,241,0.2)';
    result.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px">
        <span style="font-size:1.5rem;animation:spin 1s linear infinite;display:inline-block">⟳</span>
        <span>${msg}</span>
      </div>`;
    setTimeout(() => {
      result.style.background = '';
      result.style.borderColor = '';
    }, 2500);
  }

  function _delay(ms) { return new Promise(res => setTimeout(res, ms)); }

  function switchTab(tab) {
    ['email','password','vault'].forEach(t => {
      document.getElementById(`breach-${t}-section`)?.classList.toggle('hidden', t !== tab);
      document.getElementById(`btab-${t}`)?.classList.toggle('active', t === tab);
    });
    document.getElementById('breach-result')?.classList.add('hidden');
  }

  return { checkEmail, checkPassword, scanVault, switchTab };
})();

// Globals
function checkEmailBreach()          { BreachDetector.checkEmail(document.getElementById('breach-email-input').value); }
function checkPasswordBreach()       { BreachDetector.checkPassword(document.getElementById('breach-pw-input').value); }
function scanVaultBreaches()         { BreachDetector.scanVault(); }
function switchBreachTab(tab)        { BreachDetector.switchTab(tab); }
