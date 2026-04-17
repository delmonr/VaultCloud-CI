/**
 * VaultCloud – Cryptography Engine
 * AES-256 encryption/decryption using CryptoJS
 * PBKDF2 key derivation for master password
 */

const VaultCrypto = (() => {
  // PBKDF2 settings (mirrors real-world bcrypt/PBKDF2 params)
  const SALT_SIZE     = 32;  // bytes
  const ITERATIONS    = 100000;
  const KEY_SIZE      = 256 / 32;  // words (8 words = 256 bits)
  const HASH_ALGO     = CryptoJS.algo.SHA256;

  /**
   * Derive AES-256 encryption key from master password + salt
   */
  function deriveKey(masterPassword, salt) {
    return CryptoJS.PBKDF2(masterPassword, salt, {
      keySize:    KEY_SIZE,
      iterations: ITERATIONS,
      hasher:     HASH_ALGO
    });
  }

  /**
   * Generate a random Base64 salt
   */
  function generateSalt() {
    return CryptoJS.lib.WordArray.random(SALT_SIZE).toString(CryptoJS.enc.Base64);
  }

  /**
   * Encrypt a plaintext string with the user's master key
   * Returns a JSON string: { ct, iv, salt }
   */
  function encrypt(plaintext, masterPassword, existingSalt = null) {
    try {
      const salt = existingSalt || generateSalt();
      const key  = deriveKey(masterPassword, salt);
      const iv   = CryptoJS.lib.WordArray.random(16);
      const ct   = CryptoJS.AES.encrypt(plaintext, key, {
        iv:      iv,
        mode:    CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
      });
      return JSON.stringify({
        ct:   ct.ciphertext.toString(CryptoJS.enc.Base64),
        iv:   iv.toString(CryptoJS.enc.Base64),
        salt: salt
      });
    } catch (e) {
      console.error('[VaultCrypto] Encrypt error:', e);
      return null;
    }
  }

  /**
   * Decrypt a payload from encrypt()
   */
  function decrypt(payload, masterPassword) {
    try {
      const { ct, iv, salt } = JSON.parse(payload);
      const key = deriveKey(masterPassword, salt);
      const decrypted = CryptoJS.AES.decrypt(
        { ciphertext: CryptoJS.enc.Base64.parse(ct) },
        key,
        {
          iv:      CryptoJS.enc.Base64.parse(iv),
          mode:    CryptoJS.mode.CBC,
          padding: CryptoJS.pad.Pkcs7
        }
      );
      const plain = decrypted.toString(CryptoJS.enc.Utf8);
      if (!plain) throw new Error('Decryption produced empty result');
      return plain;
    } catch (e) {
      console.error('[VaultCrypto] Decrypt error:', e);
      return null;
    }
  }

  /**
   * Hash master password for auth verification (bcrypt-style with PBKDF2)
   * Returns { hash, salt }
   */
  function hashMasterPassword(password) {
    const salt = generateSalt();
    const hash = CryptoJS.PBKDF2(password, salt, {
      keySize:    KEY_SIZE,
      iterations: ITERATIONS,
      hasher:     HASH_ALGO
    }).toString();
    return { hash, salt };
  }

  /**
   * Verify a password against stored hash + salt
   */
  function verifyMasterPassword(password, storedHash, storedSalt) {
    const attempt = CryptoJS.PBKDF2(password, storedSalt, {
      keySize:    KEY_SIZE,
      iterations: ITERATIONS,
      hasher:     HASH_ALGO
    }).toString();
    return attempt === storedHash;
  }

  /**
   * SHA-256 hash of a value (for breach checking - k-anonymity model)
   */
  function sha256(value) {
    return CryptoJS.SHA256(value).toString().toUpperCase();
  }

  /**
   * Evaluate password strength (0-4)
   * Returns { score, label, color, percent }
   */
  function evaluateStrength(password) {
    if (!password) return { score: 0, label: 'Enter a password', color: '#475569', percent: 0 };

    let score = 0;
    const checks = {
      length8:   password.length >= 8,
      length12:  password.length >= 12,
      length16:  password.length >= 16,
      upper:     /[A-Z]/.test(password),
      lower:     /[a-z]/.test(password),
      numbers:   /[0-9]/.test(password),
      symbols:   /[^A-Za-z0-9]/.test(password),
      noRepeat:  !/(.)(\1{2,})/.test(password),
      noSequence:!/(?:abc|bcd|cde|def|efg|fgh|ghi|hij|ijk|jkl|klm|lmn|mno|nop|opq|pqr|qrs|rst|stu|tuv|uvw|vwx|wxy|xyz|012|123|234|345|456|567|678|789)/i.test(password)
    };

    if (checks.length8)   score++;
    if (checks.length12)  score++;
    if (checks.length16)  score++;
    if (checks.upper && checks.lower) score++;
    if (checks.numbers)   score++;
    if (checks.symbols)   score++;
    if (checks.noRepeat)  score++;
    if (checks.noSequence) score++;

    const normalized = Math.min(score, 8);

    if (normalized <= 2) return { score: 1, label: 'Very Weak',  color: '#f43f5e', percent: 20,  class: 'strength-very-weak' };
    if (normalized <= 3) return { score: 2, label: 'Weak',       color: '#f97316', percent: 40,  class: 'strength-weak' };
    if (normalized <= 4) return { score: 3, label: 'Fair',       color: '#f59e0b', percent: 60,  class: 'strength-fair' };
    if (normalized <= 6) return { score: 4, label: 'Strong',     color: '#10b981', percent: 80,  class: 'strength-strong' };
    return              { score: 5, label: 'Very Strong', color: '#06b6d4', percent: 100, class: 'strength-very-strong' };
  }

  /**
   * Generate a cryptographically secure random password
   */
  function generateSecurePassword(length = 16, opts = {}) {
    const upper  = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lower  = 'abcdefghijklmnopqrstuvwxyz';
    const nums   = '0123456789';
    const syms   = '!@#$%^&*()_+-=[]{}|;:,.<>?';

    let charset = '';
    if (opts.upper !== false) charset += upper;
    if (opts.lower !== false) charset += lower;
    if (opts.nums  !== false) charset += nums;
    if (opts.syms  !== false) charset += syms;
    if (!charset) charset = lower + nums;

    const array = new Uint32Array(length);
    crypto.getRandomValues(array);
    let password = '';
    for (let i = 0; i < length; i++) {
      password += charset[array[i] % charset.length];
    }

    // Ensure at least one char from each selected class
    let result = password.split('');
    let pos = 0;
    if (opts.upper !== false) result[pos++] = upper[Math.floor(Math.random() * upper.length)];
    if (opts.lower !== false) result[pos++] = lower[Math.floor(Math.random() * lower.length)];
    if (opts.nums  !== false) result[pos++] = nums[Math.floor(Math.random() * nums.length)];
    if (opts.syms  !== false) result[pos++] = syms[Math.floor(Math.random() * syms.length)];

    // Shuffle
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result.join('');
  }

  return {
    encrypt,
    decrypt,
    hashMasterPassword,
    verifyMasterPassword,
    evaluateStrength,
    generateSecurePassword,
    sha256
  };
})();
