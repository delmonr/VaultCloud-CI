/**
 * VaultCloud – Password Generator Module
 */

const Generator = (() => {
  let _history = [];
  let _lastGenerated = '';

  function generate() {
    const length = parseInt(document.getElementById('pw-length').value) || 16;
    const opts   = {
      upper: document.getElementById('inc-upper').checked,
      lower: document.getElementById('inc-lower').checked,
      nums:  document.getElementById('inc-nums').checked,
      syms:  document.getElementById('inc-syms').checked
    };

    if (!opts.upper && !opts.lower && !opts.nums && !opts.syms) {
      showToast('Select at least one character type.', 'warn');
      return;
    }

    _lastGenerated = VaultCrypto.generateSecurePassword(length, opts);

    const el = document.getElementById('generated-pw');
    el.textContent = _lastGenerated;

    // Strength indicator
    const strength = VaultCrypto.evaluateStrength(_lastGenerated);
    const row  = document.getElementById('gen-strength-row');
    const bar  = document.getElementById('gen-strength-bar');
    const lbl  = document.getElementById('gen-strength-label');
    row.style.display = 'flex';
    bar.style.width   = strength.percent + '%';
    bar.style.background = strength.color;
    lbl.textContent = strength.label;
    lbl.style.color = strength.color;

    // Show save btn
    document.getElementById('save-generated-btn').style.display = 'flex';

    // Add to history (max 10)
    _history.unshift({ password: _lastGenerated, time: new Date(), strength });
    if (_history.length > 10) _history.pop();
    _renderHistory();

    ActivityLog.add('vault', 'Password generated', `Length: ${length}`, 'system');
    showToast('Secure password generated!', 'success');
  }

  function copyGenerated() {
    const pw = document.getElementById('generated-pw').textContent;
    if (!pw || pw.includes('Click')) {
      showToast('Generate a password first.', 'warn');
      return;
    }
    navigator.clipboard.writeText(pw).then(() => showToast('Password copied!', 'success'));
  }

  function saveGenerated() {
    if (!_lastGenerated) { showToast('Generate a password first.', 'warn'); return; }
    // Pre-fill the add modal with the generated password
    openAddModal();
    setTimeout(() => {
      document.getElementById('pw-password').value = _lastGenerated;
      checkModalStrength(_lastGenerated);
    }, 100);
  }

  function fillGenerated() {
    const pw = _lastGenerated || VaultCrypto.generateSecurePassword(16, { upper: true, lower: true, nums: true, syms: true });
    document.getElementById('pw-password').value = pw;
    checkModalStrength(pw);
  }

  function _renderHistory() {
    const container = document.getElementById('gen-history-list');
    if (!container) return;
    if (_history.length === 0) {
      container.innerHTML = '<p class="muted">No passwords generated yet.</p>';
      return;
    }
    container.innerHTML = _history.map(h => `
      <div class="gen-hist-item">
        <span style="color:${h.strength.color}">${h.password}</span>
        <button class="copy-btn" onclick="navigator.clipboard.writeText('${h.password}').then(()=>showToast('Copied!','success'))">📋</button>
      </div>
    `).join('');
  }

  return { generate, copyGenerated, saveGenerated, fillGenerated };
})();

// Globals referenced from HTML
function generatePassword()        { Generator.generate(); }
function copyGenerated()           { Generator.copyGenerated(); }
function saveGeneratedPassword()   { Generator.saveGenerated(); }
function fillGenerated()           { Generator.fillGenerated(); }
