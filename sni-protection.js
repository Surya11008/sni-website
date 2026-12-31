/* SNI Global Screen Capture, Screenshot, Print & Copy Protection Engine
 * Runs synchronously across the entire SNI website (SPA + all standalone portals/pages).
 */
(function initSniGlobalProtection() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__SNI_PROTECTION_ACTIVE__) return;
  window.__SNI_PROTECTION_ACTIVE__ = true;

  var ADMIN_EMAILS = { 'admin11008@gmail.com': true };
  var ADMIN_UIDS = { '2hJsRQTi2CRcUF9krYGj4dcWocs1': true };

  function detectStoredIdentity() {
    try {
      var raw =
        localStorage.getItem('sni_user_session') ||
        localStorage.getItem('sni_current_user') ||
        localStorage.getItem('sni_unified_session');
      if (!raw && document.cookie) {
        var rows = document.cookie.split('; ');
        for (var i = 0; i < rows.length; i++) {
          if (rows[i].indexOf('sni_unified_user=') === 0) {
            raw = decodeURIComponent(rows[i].split('=').slice(1).join('='));
            break;
          }
        }
      }
      if (!raw) return { isAdmin: false, email: '', displayName: '', uid: '' };
      var parsed = JSON.parse(raw);
      var email = String((parsed && parsed.email) || '').trim();
      var emailLower = email.toLowerCase();
      var displayName = String(
        (parsed && (parsed.displayName || parsed.fullName || parsed.name)) || ''
      ).trim();
      var uid = String((parsed && (parsed.userId || parsed.uid || parsed.id)) || '').trim();
      var role = String((parsed && parsed.role) || '').trim().toLowerCase();
      var admin = Boolean(ADMIN_EMAILS[emailLower] || ADMIN_UIDS[uid] || role === 'admin');
      return { isAdmin: admin, email: email, displayName: displayName, uid: uid };
    } catch {
      return { isAdmin: false, email: '', displayName: '', uid: '' };
    }
  }

  var initialIdentity = detectStoredIdentity();
  var isAdmin = initialIdentity.isAdmin;
  var holdUntil = 0;
  var shieldTimer = null;
  var curtainEl = null;
  var curtainTitleEl = null;
  var curtainMsgEl = null;

  // Inject zero-latency global styles immediately
  if (!document.getElementById('sni-protection-styles')) {
    var style = document.createElement('style');
    style.id = 'sni-protection-styles';
    style.textContent = [
      'html.sni-capture-locked body > *:not(#sni-sync-curtain):not(#sni-protection-toast) {',
      '  opacity: 0 !important;',
      '  visibility: hidden !important;',
      '  filter: blur(48px) !important;',
      '  pointer-events: none !important;',
      '}',
      '#sni-sync-curtain {',
      '  display: none;',
      '  position: fixed;',
      '  inset: 0;',
      '  z-index: 2147483647;',
      '  background: #0b1220;',
      '  pointer-events: none;',
      '}',
      'html.sni-capture-locked #sni-sync-curtain {',
      '  display: block !important;',
      '}',
      '#sni-protection-toast {',
      '  display: none !important;',
      '}',
      'body.sni-protected-content, body.sni-protected-content * {',
      '  -webkit-user-select: none !important;',
      '  -moz-user-select: none !important;',
      '  -ms-user-select: none !important;',
      '  user-select: none !important;',
      '  -webkit-touch-callout: none !important;',
      '}',
      'body.sni-protected-content input:not([readonly]),',
      'body.sni-protected-content textarea:not([readonly]),',
      'body.sni-protected-content select,',
      'body.sni-protected-content [contenteditable="true"] {',
      '  -webkit-user-select: text !important;',
      '  -moz-user-select: text !important;',
      '  -ms-user-select: text !important;',
      '  user-select: text !important;',
      '  -webkit-touch-callout: default !important;',
      '}',
      'body.sni-protected-content img, body.sni-protected-content video, body.sni-protected-content canvas {',
      '  -webkit-user-drag: none !important;',
      '  user-drag: none !important;',
      '  -webkit-touch-callout: none !important;',
      '}',
      '#sni-member-watermark {',
      '  position: fixed;',
      '  inset: 0;',
      '  z-index: 2147483640;',
      '  pointer-events: none !important;',
      '  user-select: none !important;',
      '  background-repeat: repeat;',
      '  background-position: 0 0;',
      '  opacity: 0.055;',
      '}',
      '@media print {',
      '  html.sni-protected-html body > *, body.sni-protected-content > * { display: none !important; visibility: hidden !important; }',
      '}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  function ensureOverlayNodes() {
    if (!document.body) return false;
    if (!curtainEl || !document.body.contains(curtainEl)) {
      var existing = document.getElementById('sni-sync-curtain');
      if (existing) existing.remove();

      curtainEl = document.createElement('div');
      curtainEl.id = 'sni-sync-curtain';
      curtainEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(curtainEl);
    }

    var existingToast = document.getElementById('sni-protection-toast');
    if (existingToast) existingToast.remove();
    curtainTitleEl = null;
    curtainMsgEl = null;
    return true;
  }

  function escapeXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var activeIdentity = initialIdentity;

  function ensureWatermarkNode() {
    if (!document.body) return false;
    var existing = document.getElementById('sni-member-watermark');
    if (isAdmin || (!activeIdentity.email && !activeIdentity.uid)) {
      document.documentElement.classList.remove('sni-watermark-active');
      if (existing) existing.remove();
      return true;
    }

    var label = escapeXml(
      (activeIdentity.email || activeIdentity.displayName || 'SNI Member') +
        (activeIdentity.uid ? ' • ' + String(activeIdentity.uid).slice(0, 8) : '')
    );
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="190" viewBox="0 0 320 190">' +
      '<text x="16" y="105" transform="rotate(-24 160 95)" font-family="Inter,Arial,sans-serif" font-size="13" font-weight="600" fill="#0F294A">' +
      label +
      '</text></svg>';
    var bgUrl = 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';

    if (!existing) {
      existing = document.createElement('div');
      existing.id = 'sni-member-watermark';
      existing.setAttribute('aria-hidden', 'true');
      document.body.appendChild(existing);
    }
    existing.style.backgroundImage = bgUrl;
    document.documentElement.classList.add('sni-watermark-active');
    return true;
  }

  var watermarkObserver = null;
  function attachWatermarkGuard() {
    if (watermarkObserver || typeof MutationObserver === 'undefined' || !document.body) return;
    watermarkObserver = new MutationObserver(function () {
      if (!isAdmin && (activeIdentity.email || activeIdentity.uid) && !document.getElementById('sni-member-watermark')) {
        ensureWatermarkNode();
      }
    });
    watermarkObserver.observe(document.body, { childList: true });
  }

  function clearCurtainLock() {
    holdUntil = 0;
    if (shieldTimer) {
      clearTimeout(shieldTimer);
      shieldTimer = null;
    }
    document.documentElement.classList.remove('sni-capture-locked');
  }

  function applyBodyProtectionClass() {
    if (!document.body) return;
    if (isAdmin) {
      document.documentElement.classList.remove('sni-protected-html');
      document.body.classList.remove('sni-protected-content');
      clearCurtainLock();
    } else {
      document.documentElement.classList.add('sni-protected-html');
      document.body.classList.add('sni-protected-content');
    }
    ensureWatermarkNode();
    attachWatermarkGuard();
  }

  function showToast() {
    // Silent background protection: block actions without showing any toast UI
  }

  function engageCurtain(title, msg, holdMs) {
    if (isAdmin) return;
    document.documentElement.classList.add('sni-capture-locked');
    ensureOverlayNodes();
    if (curtainTitleEl && title) curtainTitleEl.textContent = title;
    if (curtainMsgEl && msg) curtainMsgEl.textContent = msg;

    try {
      if (window.getSelection) {
        window.getSelection() && window.getSelection().removeAllRanges();
      }
    } catch {
      // ignore
    }

    if (holdMs && holdMs > 0) {
      holdUntil = Math.max(holdUntil, Date.now() + holdMs);
      clearTimeout(shieldTimer);
      shieldTimer = setTimeout(function () {
        holdUntil = 0;
        if (document.visibilityState === 'visible') {
          document.documentElement.classList.remove('sni-capture-locked');
        }
      }, holdMs);
    }
  }

  function releaseCurtainIfReady() {
    if (Date.now() < holdUntil) return;
    if (document.visibilityState === 'visible') {
      document.documentElement.classList.remove('sni-capture-locked');
    }
  }

  function isEditable(target) {
    if (!target || typeof target.closest !== 'function') return false;
    var el = target.closest('input, textarea, [contenteditable="true"], .wd-rich-editor, .bn-editor');
    if (!el) return false;
    if (el.readOnly || el.disabled) return false;
    return true;
  }

  // Block Screen Sharing / Browser Screen Recording APIs for non-admin users & guests
  try {
    if (navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
      var originalGetDisplayMedia = navigator.mediaDevices.getDisplayMedia.bind(
        navigator.mediaDevices
      );
      navigator.mediaDevices.getDisplayMedia = function () {
        if (isAdmin) {
          return originalGetDisplayMedia.apply(null, arguments);
        }
        engageCurtain(
          'PROHIBITED — Screen Recording Blocked',
          'Screen recording and screen sharing are strictly prohibited on SNI.',
          4000
        );
        return Promise.reject(
          new DOMException('Screen recording is prohibited on SNI.', 'NotAllowedError')
        );
      };
    }
  } catch {
    // ignore
  }

  // Initialize overlay once body is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      applyBodyProtectionClass();
      ensureOverlayNodes();
    });
  } else {
    applyBodyProtectionClass();
    ensureOverlayNodes();
  }

  // Global event guards
  document.addEventListener(
    'contextmenu',
    function (e) {
      if (isAdmin) return;
      if (isEditable(e.target) && !(e.target && e.target.closest && e.target.closest('img, video'))) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      showToast('PROHIBITED — Right-click & saving are disabled on SNI.');
    },
    true
  );

  function handleCopyCut(e) {
    if (isAdmin || isEditable(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      if (e.clipboardData) e.clipboardData.setData('text/plain', '');
      if (window.getSelection) window.getSelection() && window.getSelection().removeAllRanges();
    } catch {
      // ignore
    }
    showToast('PROHIBITED — Copying content is not allowed on SNI.');
  }

  document.addEventListener('copy', handleCopyCut, true);
  document.addEventListener('cut', handleCopyCut, true);

  document.addEventListener(
    'selectstart',
    function (e) {
      if (isAdmin || isEditable(e.target)) return;
      e.preventDefault();
    },
    true
  );

  document.addEventListener(
    'dragstart',
    function (e) {
      if (isAdmin) return;
      var tag = e.target && e.target.tagName;
      if (tag === 'IMG' || tag === 'VIDEO' || !isEditable(e.target)) {
        e.preventDefault();
      }
    },
    true
  );

  // Explicit screenshot / screen capture / print shortcuts trigger for non-admin users & guests
  function handleKeyDown(e) {
    if (isAdmin) return;
    var key = String(e.key || '').toLowerCase();
    var code = String(e.code || '').toLowerCase();
    var hasCtrlOrMeta = e.ctrlKey || e.metaKey;

    // 1. PrintScreen / SysRq -> Trigger PROHIBITED curtain (Users & Guests)
    if (key === 'printscreen' || code === 'printscreen' || e.keyCode === 44 || e.keyCode === 42) {
      e.preventDefault();
      e.stopPropagation();
      engageCurtain(
        'PROHIBITED — Screenshots Not Allowed',
        'Screenshots are strictly prohibited on SNI.',
        3800
      );
      return;
    }

    // 2. Win+Shift+S / Cmd+Shift+3,4,5,6,S / Ctrl+Shift+S (Edge Web Capture) -> Trigger PROHIBITED curtain
    if ((e.metaKey || e.key === 'Meta' || e.key === 'OS') && e.shiftKey) {
      engageCurtain(
        'PROHIBITED — Screen Capture Not Allowed',
        'Screen capture & snipping tools are strictly prohibited on SNI.',
        3800
      );
    }

    if (
      (e.metaKey && e.shiftKey && ['3', '4', '5', '6', 's'].indexOf(key) !== -1) ||
      (e.ctrlKey && e.shiftKey && key === 's')
    ) {
      e.preventDefault();
      e.stopPropagation();
      engageCurtain(
        'PROHIBITED — Screen Capture Not Allowed',
        'Screen capture & screenshots are strictly prohibited on SNI.',
        3800
      );
      return;
    }

    // 3. Print (Ctrl/Cmd + P) -> Trigger PROHIBITED curtain (Users & Guests)
    if (hasCtrlOrMeta && key === 'p') {
      e.preventDefault();
      e.stopPropagation();
      engageCurtain(
        'PROHIBITED — Printing & PDF Capture Blocked',
        'Printing or saving pages as PDF is prohibited on SNI.',
        3500
      );
      return;
    }

    // 4. DevTools & Save/ViewSource (Users & Guests)
    if (e.key === 'F12' || (hasCtrlOrMeta && e.shiftKey && ['i', 'j', 'c'].indexOf(key) !== -1)) {
      e.preventDefault();
      e.stopPropagation();
      showToast('PROHIBITED — Developer tools are disabled for users & guests.');
      return;
    }

    if (hasCtrlOrMeta && (key === 's' || key === 'u')) {
      e.preventDefault();
      e.stopPropagation();
      showToast('PROHIBITED — Saving or viewing source is not allowed.');
      return;
    }

    if (hasCtrlOrMeta && ['c', 'x', 'a'].indexOf(key) !== -1 && !isEditable(e.target)) {
      e.preventDefault();
      e.stopPropagation();
      showToast('PROHIBITED — Copying content is not allowed on SNI.');
    }
  }

  function handleKeyUp(e) {
    if (isAdmin) return;
    var key = String(e.key || '').toLowerCase();
    var code = String(e.code || '').toLowerCase();
    if (key === 'printscreen' || code === 'printscreen' || e.keyCode === 44 || e.keyCode === 42) {
      engageCurtain(
        'PROHIBITED — Screenshots Not Allowed',
        'Screenshots are strictly prohibited on SNI.',
        3800
      );
    }
  }

  window.addEventListener('keydown', handleKeyDown, true);
  window.addEventListener('keyup', handleKeyUp, true);

  // Visibility / pagehide protection for non-admin users & guests
  // Note: Do NOT lock on window 'blur' — mobile keyboards, address bars, OS popups,
  // iframes, and video players trigger blur during normal use and cause false black screens.
  document.addEventListener(
    'visibilitychange',
    function () {
      if (isAdmin) return;
      if (document.visibilityState !== 'visible') {
        engageCurtain(
          'PROHIBITED — Screen Protection Active',
          'Content is hidden when leaving SNI. Screen recording and screenshots are prohibited.',
          0
        );
      } else {
        releaseCurtainIfReady();
        setTimeout(releaseCurtainIfReady, 120);
      }
    },
    true
  );

  window.addEventListener(
    'focus',
    function () {
      releaseCurtainIfReady();
      setTimeout(releaseCurtainIfReady, 120);
    },
    true
  );

  window.addEventListener(
    'pageshow',
    function () {
      clearCurtainLock();
    },
    true
  );

  // Failsafe: if the user interacts with a visible page after any temporary hold expires,
  // ensure the curtain is never stuck black.
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (evtName) {
    window.addEventListener(
      evtName,
      function () {
        if (document.documentElement.classList.contains('sni-capture-locked')) {
          releaseCurtainIfReady();
        }
      },
      { capture: true, passive: true }
    );
  });

  window.addEventListener(
    'pagehide',
    function () {
      if (isAdmin) return;
      engageCurtain(
        'PROHIBITED — Screen Protection Active',
        'Screenshots and screen recording are prohibited on SNI.',
        0
      );
    },
    true
  );

  window.addEventListener(
    'beforeprint',
    function (e) {
      if (isAdmin) return;
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      engageCurtain(
        'PROHIBITED — Printing & PDF Capture Blocked',
        'Printing or saving pages as PDF is prohibited on SNI.',
        3500
      );
    },
    true
  );

  if (typeof window.matchMedia === 'function') {
    var mql = window.matchMedia('print');
    if (mql && typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', function (ev) {
        if (isAdmin) return;
        if (ev.matches) {
          engageCurtain(
            'PROHIBITED — Printing & PDF Capture Blocked',
            'Printing or saving pages as PDF is prohibited on SNI.',
            3500
          );
        }
      });
    }
  }

  window.__SNI_PROTECTION__ = {
    setAdmin: function (nextAdmin) {
      isAdmin = Boolean(nextAdmin);
      applyBodyProtectionClass();
      if (isAdmin) {
        clearCurtainLock();
      }
    },
    setUser: function (info) {
      if (info && typeof info === 'object') {
        isAdmin = Boolean(info.isAdmin);
        activeIdentity = {
          isAdmin: isAdmin,
          email: String(info.email || '').trim(),
          displayName: String(info.displayName || '').trim(),
          uid: String(info.uid || '').trim(),
        };
      } else {
        isAdmin = false;
        activeIdentity = { isAdmin: false, email: '', displayName: '', uid: '' };
      }
      applyBodyProtectionClass();
      if (isAdmin) {
        clearCurtainLock();
      }
    },
    triggerProhibited: function (title, msg, holdMs) {
      if (isAdmin) return;
      engageCurtain(title, msg, holdMs || 3500);
    },
  };
})();
