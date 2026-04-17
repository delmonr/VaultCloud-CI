/**
 * VaultCloud – Authentication Module
 * Handles login, signup, MFA (TOTP simulation), and session management
 */

const Auth = (() => {
  let _pendingUser = null;
  let _currentMFACode = null;

  // ── Helpers ──────────────────────────────────────────────
  function getUsers() {
    try { return JSON.parse(localStorage.getItem('vc_users') || '{}'); }
    catch { return {}; }
  }

  function saveUsers(users) {
    localStorage.setItem('vc_users', JSON.stringify(users));
  }

  function getCurrentUser() {
    try { return JSON.parse(sessionStorage.getItem('vc_current_user') || 'null'); }
    catch { return null; }
  }

  function setCurrentUser(user) {
    sessionStorage.setItem('vc_current_user', JSON.stringify(user));
  }

  function clearCurrentUser() {
    sessionStorage.removeItem('vc_current_user');
  }

  // ── Sign Up ───────────────────────────────────────────────
  function signup(name, email, password) {
    const users = getUsers();
    email = email.toLowerCase().trim();

    if (users[email]) {
      return { success: false, error: 'An account with this email already exists.' };
    }

    const pwCheck = VaultCrypto.evaluateStrength(password);
    if (pwCheck.score < 2) {
      return { success: false, error: 'Master password is too weak. Use at least 8 characters with mixed case, numbers, and symbols.' };
    }

    const { hash, salt } = VaultCrypto.hashMasterPassword(password);

    users[email] = {
      name,
      email,
      hash,
      salt,
      mfaEnabled: true,
      createdAt: new Date().toISOString(),
      vault: [],   // encrypted vault items stored per-user
      role: 'admin',
      devices: []
    };

    saveUsers(users);
    ActivityLog.add('auth', `Account created for ${email}`, 'User Registration', 'system');
    return { success: true };
  }

  // ── Login ─────────────────────────────────────────────────
  function login(email, password) {
    email = email.toLowerCase().trim();
    const users = getUsers();

    // Demo account auto-creation
    if (email === 'demo@vaultcloud.io' && password === 'Demo@1234') {
      if (!users[email]) {
        _createDemoAccount(users);
        saveUsers(users);
      }
    }

    const user = users[email];
    if (!user) {
      ActivityLog.add('security', `Failed login attempt for ${email}`, 'Unknown email', 'security');
      return { success: false, error: 'Invalid email or password.' };
    }

    const valid = VaultCrypto.verifyMasterPassword(password, user.hash, user.salt);
    if (!valid) {
      ActivityLog.add('security', `Failed login attempt for ${email}`, 'Incorrect password', 'security');
      return { success: false, error: 'Invalid email or password.' };
    }

    // Track device
    const device = _getDeviceInfo();
    if (!user.devices.find(d => d.id === device.id)) {
      user.devices.push({ ...device, firstSeen: new Date().toISOString() });
      users[email] = user;
      saveUsers(users);
      ActivityLog.add('security', `New device login: ${device.name}`, email, 'security');
    }

    if (user.mfaEnabled) {
      _pendingUser = { email, password };
      _currentMFACode = _generateMFACode();
      return { success: true, requiresMFA: true, mfaCode: _currentMFACode, email };
    }

    // No MFA → complete login
    return _completeLogin(email, password, users);
  }

  // ── MFA Verification ──────────────────────────────────────
  function verifyMFA(code) {
    if (!_pendingUser) return { success: false, error: 'No pending authentication.' };
    if (code !== _currentMFACode) {
      ActivityLog.add('security', 'MFA verification failed', _pendingUser.email, 'security');
      return { success: false, error: 'Invalid code. Please try again.' };
    }
    const users = getUsers();
    const result = _completeLogin(_pendingUser.email, _pendingUser.password, users);
    _pendingUser = null;
    _currentMFACode = null;
    return result;
  }

  function _completeLogin(email, password, users) {
    const user = users[email];
    const sessionUser = {
      email,
      name: user.name,
      role: user.role,
      masterPassword: password,  // stored in memory only (sessionStorage), used for crypto ops
      loginAt: new Date().toISOString()
    };
    setCurrentUser(sessionUser);
    ActivityLog.add('auth', `Successful login: ${email}`, 'Session started', 'auth');
    return { success: true, user: sessionUser };
  }

  function logout() {
    const user = getCurrentUser();
    if (user) ActivityLog.add('auth', `Logout: ${user.email}`, 'Session ended', 'auth');
    clearCurrentUser();
    Session.stop();
  }

  // ── MFA Code Generation (TOTP-like) ───────────────────────
  function _generateMFACode() {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  function resendMFA() {
    _currentMFACode = _generateMFACode();
    return _currentMFACode;
  }

  // ── Device Detection ──────────────────────────────────────
  function _getDeviceInfo() {
    const ua = navigator.userAgent;
    let name = 'Unknown Device';
    if (/Windows/.test(ua))       name = 'Windows PC';
    else if (/Mac/.test(ua))      name = 'Mac';
    else if (/Android/.test(ua))  name = 'Android Device';
    else if (/iPhone|iPad/.test(ua)) name = 'iOS Device';
    else if (/Linux/.test(ua))    name = 'Linux PC';

    return {
      id: btoa(navigator.userAgent).slice(0, 16),
      name,
      browser: _detectBrowser(),
      lastSeen: new Date().toISOString()
    };
  }

  function _detectBrowser() {
    const ua = navigator.userAgent;
    if (ua.includes('Chrome') && !ua.includes('Edge')) return 'Chrome';
    if (ua.includes('Firefox')) return 'Firefox';
    if (ua.includes('Safari') && !ua.includes('Chrome')) return 'Safari';
    if (ua.includes('Edge')) return 'Edge';
    return 'Unknown';
  }

  // ── Demo Account ──────────────────────────────────────────
  function _createDemoAccount(users) {
    const email = 'demo@vaultcloud.io';
    const password = 'Demo@1234';
    const { hash, salt } = VaultCrypto.hashMasterPassword(password);

    // Pre-seeded encrypted demo items
    const demoItems = [
      { site: 'Google', username: 'demo@gmail.com',          password: 'G00gl3@Secure!',    url: 'https://google.com',    category: 'work',     notes: 'Primary Google account' },
      { site: 'GitHub', username: 'demodev',                 password: 'GitHub#Pr0j3ct$',   url: 'https://github.com',    category: 'work',     notes: 'Developer account' },
      { site: 'Netflix', username: 'demo@gmail.com',         password: 'Netfl!x2024$Stream', url: 'https://netflix.com',   category: 'social',   notes: '' },
      { site: 'Chase Bank', username: 'demo.user@chase.com', password: 'Cha$e@Bank!2024',   url: 'https://chase.com',     category: 'banking',  notes: 'Main checking account' },
      { site: 'Amazon', username: 'demo@amazon.com',         password: 'Am@z0n#Shop2024',   url: 'https://amazon.com',    category: 'shopping', notes: 'Prime account' },
      { site: 'Twitter/X', username: '@demouser',           password: 'Tw!tt3r@X2024',     url: 'https://x.com',         category: 'social',   notes: '' },
      { site: 'LinkedIn', username: 'demo@linkedin.com',     password: 'L!nk3dIn#Pro',      url: 'https://linkedin.com',  category: 'work',     notes: 'Professional profile' },
      { site: 'PayPal', username: 'demo@paypal.com',         password: 'P@yP@l$2024!',      url: 'https://paypal.com',    category: 'banking',  notes: '' },
    ];

    const encryptedVault = demoItems.map(item => _encryptVaultItem(item, password));

    users[email] = {
      name: 'Demo User',
      email,
      hash,
      salt,
      mfaEnabled: true,
      createdAt: new Date().toISOString(),
      vault: encryptedVault,
      role: 'admin',
      devices: []
    };
  }

  function _encryptVaultItem(item, masterPassword) {
    return {
      id: _genId(),
      encryptedData: VaultCrypto.encrypt(JSON.stringify(item), masterPassword),
      category: item.category,
      siteHint: item.site,  // site name stored unencrypted for display
      createdAt: new Date(Date.now() - Math.random() * 30 * 24 * 3600 * 1000).toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  function _genId() {
    return 'vc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  return {
    signup,
    login,
    verifyMFA,
    resendMFA,
    logout,
    getCurrentUser,
    getUsers,
    saveUsers
  };
})();
