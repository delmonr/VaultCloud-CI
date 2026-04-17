/**
 * VaultCloud – Session Management
 * Handles session timeout, auto-lock, and timer display
 */

const Session = (() => {
  let _timer     = null;
  let _remaining = 15 * 60; // default 15 min in seconds
  let _timeout   = 15 * 60;

  function start(timeoutMinutes = 15) {
    _timeout   = timeoutMinutes * 60;
    _remaining = _timeout;
    _tick();
    _resetOnActivity();
  }

  function stop() {
    clearInterval(_timer);
    _timer = null;
  }

  function reset() {
    _remaining = _timeout;
    _updateDisplay();
  }

  function setTimeoutMinutes(minutes) {
    _timeout   = minutes * 60;
    _remaining = _timeout;
    _updateDisplay();
    showToast(`Session timeout updated to ${minutes} minutes.`, 'info');
  }

  function _tick() {
    clearInterval(_timer);
    _timer = setInterval(() => {
      _remaining--;
      _updateDisplay();

      if (_remaining <= 0) {
        _lock();
      } else if (_remaining === 60) {
        showToast('⏱ Session expires in 1 minute!', 'warn');
      }
    }, 1000);
  }

  function _lock() {
    stop();
    ActivityLog.add('auth', 'Session locked due to inactivity', '', 'auth');
    showToast('🔒 Session expired. Please log in again.', 'warn');
    setTimeout(() => {
      Auth.logout();
      window.location.reload();
    }, 2500);
  }

  function _updateDisplay() {
    const el = document.getElementById('timer-display');
    if (!el) return;
    const m = String(Math.floor(_remaining / 60)).padStart(2, '0');
    const s = String(_remaining % 60).padStart(2, '0');
    el.textContent = `${m}:${s}`;

    // Warning style
    const timer = document.getElementById('session-timer');
    if (_remaining <= 60) {
      el.classList.add('timer-warn');
      if (timer) timer.style.borderColor = 'rgba(244,63,94,0.4)';
    } else {
      el.classList.remove('timer-warn');
      if (timer) timer.style.borderColor = '';
    }
  }

  function _resetOnActivity() {
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach(evt => {
      document.addEventListener(evt, () => reset(), { passive: true });
    });
  }

  return { start, stop, reset, setTimeoutMinutes };
})();

// Globals
function updateTimeout(minutes) { Session.setTimeoutMinutes(parseInt(minutes)); }
