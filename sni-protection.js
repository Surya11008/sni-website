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
  var currentUserMeta = {
    email: initialIdentity.email,
    displayName: initialIdentity.displayName,
    uid: initialIdentity.uid,
  };
  var holdUntil = 0;
  var shieldTimer = null;
  var toastTimer = null;
  var curtainEl = null;
  var curtainTitleEl = null;
  var curtainMsgEl = null;
  var curtainDismissBtn = null;
  var toastEl = null;
  var toastTextEl = null;
  var watermarkEl = null;
  var observedWatermarkEl = null;
  var watermarkObserver = null;
  var isSyncingWatermark = false;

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
      '  background: radial-gradient(circle at top, #12315b 0%, #071B3B 65%, #040f24 100%);',
      '  color: #ffffff;',
      '  flex-direction: column;',
      '  align-items: center;',
      '  justify-content: center;',
      '  padding: 24px;',
      '  text-align: center;',
      '  font-family: Inter, system-ui, -apple-system, sans-serif;',
      '  user-select: none;',
      '  -webkit-user-select: none;',
      '}',
      'html.sni-capture-locked #sni-sync-curtain {',
      '  display: flex !important;',
      '}',
      '#sni-protection-toast {',
      '  display: none;',
      '  position: fixed;',
      '  bottom: 76px;',
      '  left: 50%;',
      '  transform: translateX(-50%);',
      '  z-index: 2147483646;',
      '  background: rgba(7, 27, 59, 0.96);',
      '  color: #ffffff;',
      '  border: 1px solid rgba(244, 185, 66, 0.55);',
      '  border-radius: 16px;',
      '  padding: 10px 18px;',
      '  font-family: Inter, system-ui, -apple-system, sans-serif;',
      '  font-size: 12px;',
      '  font-weight: 700;',
      '  box-shadow: 0 18px 40px rgba(0,0,0,0.45);',
      '  align-items: center;',
      '  gap: 8px;',
      '  max-width: calc(100vw - 32px);',
      '  pointer-events: none;',
      '}',
      '#sni-protection-toast.sni-toast-visible {',
      '  display: flex !important;',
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
      '  display: none;',
      '  position: fixed !important;',
      '  inset: 0 !important;',
      '  width: 100vw !important;',
      '  height: 100vh !important;',
      '  z-index: 2147483640 !important;',
      '  pointer-events: none !important;',
      '  user-select: none !important;',
      '  -webkit-user-select: none !important;',
      '  background-repeat: repeat !important;',
      '  background-position: 0 0 !important;',
      '  opacity: 1 !important;',
      '  visibility: visible !important;',
      '  transform: translateZ(0) !important;',
      '  will-change: transform !important;',
      '}',
      'html.sni-watermark-active #sni-member-watermark {',
      '  display: block !important;',
      '}',
      '@media print {',
      '  body > * { display: none !important; visibility: hidden !important; }',
      '  body::before {',
      '    content: "PROHIBITED — Screenshots, Screen Recording & Printing Are Not Allowed on SNI.";',
      '    display: block !important;',
      '    padding: 48px 24px;',
      '    font-size: 22px;',
      '    font-weight: 800;',
      '    text-align: center;',
      '    color: #991b1b;',
      '  }',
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
      curtainEl.setAttribute('role', 'alertdialog');
      curtainEl.setAttribute('aria-live', 'assertive');

      curtainEl.innerHTML =
        '<div style="width:68px;height:68px;border-radius:18px;background:rgba(239,68,68,0.16);border:1.5px solid rgba(248,113,113,0.55);display:flex;align-items:center;justify-content:center;margin-bottom:16px;">' +
        '  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#F87171" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m14.5 9.5-5 5"/><path d="m9.5 9.5 5 5"/></svg>' +
        '</div>' +
        '<div style="display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;background:rgba(239,68,68,0.18);border:1px solid rgba(248,113,113,0.45);color:#FCA5A5;font-size:11px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;margin-bottom:10px;">' +
        '  <span>PROHIBITED ACTION</span>' +
        '</div>' +
        '<h2 id="sni-curtain-title" style="margin:0 0 8px 0;font-size:22px;font-weight:800;line-height:1.25;color:#FFFFFF;">' +
        '  Screenshot &amp; Screen Recording Prohibited' +
        '</h2>' +
        '<p id="sni-curtain-msg" style="margin:0 0 18px 0;max-width:440px;font-size:14px;line-height:1.6;color:#CBD5E1;">' +
        '  Screen capture, screenshots, screen recording, printing, and content copying are prohibited on SNI.' +
        '</p>' +
        '<button type="button" id="sni-curtain-dismiss" style="padding:10px 22px;border-radius:12px;border:1px solid rgba(244,185,66,0.55);background:#F4B942;color:#071B3B;font-size:12px;font-weight:800;letter-spacing:0.5px;text-transform:uppercase;cursor:pointer;">' +
        '  Return to Page' +
        '</button>';

      document.body.appendChild(curtainEl);
      curtainTitleEl = document.getElementById('sni-curtain-title');
      curtainMsgEl = document.getElementById('sni-curtain-msg');
      curtainDismissBtn = document.getElementById('sni-curtain-dismiss');
      if (curtainDismissBtn) {
        curtainDismissBtn.addEventListener('click', function () {
          holdUntil = 0;
          document.documentElement.classList.remove('sni-capture-locked');
        });
      }
    }

    if (!toastEl || !document.body.contains(toastEl)) {
      var existingToast = document.getElementById('sni-protection-toast');
      if (existingToast) existingToast.remove();

      toastEl = document.createElement('div');
      toastEl.id = 'sni-protection-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.innerHTML =
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F87171" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/></svg>' +
        '<span id="sni-protection-toast-text">PROHIBITED — Action Not Allowed on SNI</span>';
      document.body.appendChild(toastEl);
      toastTextEl = document.getElementById('sni-protection-toast-text');
    }
    return true;
  }

  function escapeSvgText(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getWatermarkLines() {
    var who = currentUserMeta.email || currentUserMeta.displayName || 'GUEST VIEWER';
    if (who.length > 34) who = who.slice(0, 31) + '...';
    var shortUid = currentUserMeta.uid ? currentUserMeta.uid.slice(0, 6).toUpperCase() : '';
    var today;
    try {
      today = new Date().toISOString().slice(0, 10);
    } catch {
      today = '';
    }
    var line1 = 'SNI PROTECTED • ' + who.toUpperCase();
    var line2 = 'NO SCREENSHOT / RECORDING' + (today ? ' • ' + today : '') + (shortUid ? ' • #' + shortUid : '');
    return { line1: line1, line2: line2 };
  }

  function buildWatermarkUrl() {
    var lines = getWatermarkLines();
    try {
      var tileW = 340;
      var tileH = 210;
      var canvas = document.createElement('canvas');
      canvas.width = tileW;
      canvas.height = tileH;
      var ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.translate(tileW / 2, tileH / 2);
        ctx.rotate((-24 * Math.PI) / 180);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.font = '800 11.5px Inter, Arial, sans-serif';
        ctx.fillStyle = 'rgba(15, 41, 74, 0.14)';
        ctx.fillText(lines.line1, 0, -14);

        ctx.font = '700 9.5px Inter, Arial, sans-serif';
        ctx.fillStyle = 'rgba(15, 41, 74, 0.11)';
        ctx.fillText(lines.line2, 0, 3);

        ctx.font = '700 10.5px Inter, Arial, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.fillText(lines.line1, 0, 22);

        ctx.restore();
        return 'url("' + canvas.toDataURL('image/png') + '")';
      }
    } catch {
      // fallback to SVG data URI
    }

    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="340" height="210" viewBox="0 0 340 210">' +
      '<g transform="translate(170 105) rotate(-24)">' +
      '<text x="0" y="-6" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="12" font-weight="bold" fill="#0f294a" fill-opacity="0.16">' +
      escapeSvgText(lines.line1) +
      '</text>' +
      '<text x="0" y="13" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="10" font-weight="bold" fill="#0f294a" fill-opacity="0.13">' +
      escapeSvgText(lines.line2) +
      '</text>' +
      '</g>' +
      '</svg>';
    return 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';
  }

  function ensureWatermarkNode() {
    if (!document.body) return false;
    isSyncingWatermark = true;
    try {
      if (isAdmin) {
        document.documentElement.classList.remove('sni-watermark-active');
        var stale = document.getElementById('sni-member-watermark');
        if (stale) stale.remove();
        watermarkEl = null;
        return true;
      }

      document.documentElement.classList.add('sni-watermark-active');
      if (!watermarkEl || !document.body.contains(watermarkEl)) {
        var existingWm = document.getElementById('sni-member-watermark');
        if (existingWm) existingWm.remove();
        watermarkEl = document.createElement('div');
        watermarkEl.id = 'sni-member-watermark';
        watermarkEl.setAttribute('aria-hidden', 'true');
        watermarkEl.setAttribute('data-sni-watermark', '1');
        document.body.appendChild(watermarkEl);
      }

      watermarkEl.style.backgroundImage = buildWatermarkUrl();
      watermarkEl.style.backgroundSize = '340px 210px';
      watermarkEl.style.backgroundRepeat = 'repeat';
      watermarkEl.style.pointerEvents = 'none';
      watermarkEl.style.position = 'fixed';
      watermarkEl.style.inset = '0';
      watermarkEl.style.zIndex = '2147483640';
      if (watermarkObserver && watermarkEl !== observedWatermarkEl) {
        observedWatermarkEl = watermarkEl;
        watermarkObserver.observe(watermarkEl, { attributes: true });
      }
      return true;
    } finally {
      isSyncingWatermark = false;
    }
  }

  function attachWatermarkGuard() {
    if (watermarkObserver || typeof MutationObserver !== 'function' || !document.body) return;
    watermarkObserver = new MutationObserver(function () {
      if (isSyncingWatermark || isAdmin) return;
      if (
        !document.documentElement.classList.contains('sni-watermark-active') ||
        !watermarkEl ||
        !document.body.contains(watermarkEl) ||
        watermarkEl.style.display === 'none' ||
        watermarkEl.style.visibility === 'hidden' ||
        watermarkEl.style.opacity === '0'
      ) {
        ensureWatermarkNode();
      }
    });
    watermarkObserver.observe(document.body, {
      childList: true,
      attributes: false,
      subtree: false,
    });
    if (watermarkEl && watermarkEl !== observedWatermarkEl) {
      observedWatermarkEl = watermarkEl;
      watermarkObserver.observe(watermarkEl, { attributes: true });
    }
  }

  function applyBodyProtectionClass() {
    if (!document.body) return;
    if (isAdmin) {
      document.documentElement.classList.remove('sni-protected-html');
      document.body.classList.remove('sni-protected-content');
    } else {
      document.documentElement.classList.add('sni-protected-html');
      document.body.classList.add('sni-protected-content');
    }
    ensureWatermarkNode();
    attachWatermarkGuard();
  }

  function showToast(msg) {
    ensureOverlayNodes();
    if (toastEl && toastTextEl) {
      toastTextEl.textContent = msg || 'PROHIBITED — Action Not Allowed on SNI.';
      toastEl.classList.add('sni-toast-visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        if (toastEl) toastEl.classList.remove('sni-toast-visible');
      }, 2800);
    }
  }

  function engageCurtain(title, msg, holdMs) {
    document.documentElement.classList.add('sni-capture-locked');
    ensureOverlayNodes();
    if (curtainTitleEl && title) curtainTitleEl.textContent = title;
    if (curtainMsgEl && msg) curtainMsgEl.textContent = msg;

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText('').catch(function () {});
      }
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
        if (document.hasFocus() && document.visibilityState === 'visible') {
          holdUntil = 0;
          document.documentElement.classList.remove('sni-capture-locked');
        }
      }, holdMs);
    }
  }

  function releaseCurtainIfReady() {
    if (Date.now() < holdUntil) return;
    if (document.visibilityState === 'visible' && document.hasFocus()) {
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

  // Block Screen Sharing / Browser Screen Recording APIs across the entire website for everyone
  try {
    if (navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
      navigator.mediaDevices.getDisplayMedia = function () {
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

  // Explicit screenshot / screen capture / print shortcuts trigger for EVERYONE (including testing)
  function handleKeyDown(e) {
    var key = String(e.key || '').toLowerCase();
    var code = String(e.code || '').toLowerCase();
    var hasCtrlOrMeta = e.ctrlKey || e.metaKey;

    // 1. PrintScreen / SysRq -> Trigger PROHIBITED curtain for everyone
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

    // 3. Print (Ctrl/Cmd + P) -> Trigger PROHIBITED curtain for everyone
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

    if (isAdmin) return;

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

  // Focus / visibility / pagehide locking for non-admin users & guests
  window.addEventListener(
    'blur',
    function () {
      if (isAdmin) return;
      var activeTag = document.activeElement && document.activeElement.tagName;
      if (activeTag === 'IFRAME' || activeTag === 'SELECT') return;
      engageCurtain(
        'PROHIBITED — Screen Protection Active',
        'Content is hidden while window/app is inactive. Screenshots and screen recording are prohibited on SNI.',
        0
      );
    },
    true
  );

  window.addEventListener(
    'focus',
    function () {
      setTimeout(releaseCurtainIfReady, 140);
    },
    true
  );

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
        setTimeout(releaseCurtainIfReady, 140);
      }
    },
    true
  );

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
      if (isAdmin && Date.now() >= holdUntil) {
        document.documentElement.classList.remove('sni-capture-locked');
      }
    },
    setUser: function (info) {
      if (info && typeof info === 'object') {
        isAdmin = Boolean(info.isAdmin);
        currentUserMeta = {
          email: String(info.email || '').trim(),
          displayName: String(info.displayName || '').trim(),
          uid: String(info.uid || '').trim(),
        };
      } else {
        isAdmin = false;
        currentUserMeta = { email: '', displayName: '', uid: '' };
      }
      applyBodyProtectionClass();
      if (isAdmin && Date.now() >= holdUntil) {
        document.documentElement.classList.remove('sni-capture-locked');
      }
    },
    triggerProhibited: function (title, msg, holdMs) {
      engageCurtain(title, msg, holdMs || 3500);
    },
  };
})();
