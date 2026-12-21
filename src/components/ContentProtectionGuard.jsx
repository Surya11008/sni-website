import { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ShieldAlert, Lock } from 'lucide-react';
import { useAuth, isAdminAccount } from '../context/AuthContext';

function isEditableElement(target) {
  if (!target || typeof target.closest !== 'function') return false;
  const el = target.closest('input, textarea, [contenteditable="true"], .wd-rich-editor, .bn-editor');
  if (!el) return false;
  if (el.readOnly || el.disabled) return false;
  return true;
}

/**
 * Enforces synchronous anti-screenshot, anti-screen-capture, anti-print, and anti-copy protection
 * for all non-admin users and guests across the SNI website.
 */
export default function ContentProtectionGuard() {
  const { currentUser, userProfile } = useAuth();
  const isAdmin = isAdminAccount(currentUser, userProfile);

  const [shieldMessage, setShieldMessage] = useState(
    'Screen capture, screenshots, printing, and content copying are prohibited for all users and guests on SNI.'
  );
  const [noticeText, setNoticeText] = useState('');
  const shieldTimerRef = useRef(null);
  const noticeTimerRef = useRef(null);
  const hotkeyHoldUntilRef = useRef(0);

  const engageSyncCurtain = (reason, holdMs = 0) => {
    // Synchronously apply DOM class before React state updates so OS/browser snips see black curtain in 0ms
    document.documentElement.classList.add('sni-capture-locked');
    if (reason) setShieldMessage(reason);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText('').catch(() => {});
    }
    if (window.getSelection) {
      try {
        window.getSelection()?.removeAllRanges();
      } catch {
        // ignore
      }
    }
    if (holdMs > 0) {
      hotkeyHoldUntilRef.current = Date.now() + holdMs;
      clearTimeout(shieldTimerRef.current);
      shieldTimerRef.current = setTimeout(() => {
        if (document.hasFocus() && document.visibilityState === 'visible') {
          document.documentElement.classList.remove('sni-capture-locked');
        }
      }, holdMs);
    }
  };

  const releaseSyncCurtain = () => {
    if (Date.now() < hotkeyHoldUntilRef.current) return;
    if (document.visibilityState === 'visible' && document.hasFocus()) {
      document.documentElement.classList.remove('sni-capture-locked');
    }
  };

  const triggerNotice = (msg) => {
    setNoticeText(msg || 'Copying & saving content is not allowed.');
    clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => {
      setNoticeText('');
    }, 2400);
  };

  useEffect(() => {
    if (isAdmin) {
      document.documentElement.classList.remove('sni-capture-locked', 'sni-protected-html');
      document.body.classList.remove('sni-protected-content');
      return;
    }

    document.documentElement.classList.add('sni-protected-html');
    document.body.classList.add('sni-protected-content');

    // Guard getDisplayMedia to prohibit browser screen sharing/recording
    let originalGetDisplayMedia = null;
    if (navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
      originalGetDisplayMedia = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
      try {
        navigator.mediaDevices.getDisplayMedia = () => {
          engageSyncCurtain('Screen recording & capture are prohibited on SNI.', 3800);
          return Promise.reject(new DOMException('Screen capture is prohibited on SNI.', 'NotAllowedError'));
        };
      } catch {
        // ignore
      }
    }

    const onContextMenu = (e) => {
      if (isEditableElement(e.target) && !e.target?.closest?.('img, video')) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      triggerNotice('Right-click & saving are disabled on SNI.');
    };

    const onCopyOrCut = (e) => {
      if (isEditableElement(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.clipboardData) {
        try {
          e.clipboardData.setData('text/plain', '');
        } catch {
          // ignore
        }
      }
      if (window.getSelection) {
        try {
          window.getSelection()?.removeAllRanges();
        } catch {
          // ignore
        }
      }
      triggerNotice('Copying content is prohibited on SNI.');
    };

    const onSelectStart = (e) => {
      if (isEditableElement(e.target)) return;
      e.preventDefault();
    };

    const onDragStart = (e) => {
      if (e.target?.tagName === 'IMG' || e.target?.tagName === 'VIDEO' || !isEditableElement(e.target)) {
        e.preventDefault();
      }
    };

    const onKeyDown = (e) => {
      const key = String(e.key || '').toLowerCase();
      const hasCtrlOrMeta = e.ctrlKey || e.metaKey;

      // PrintScreen key
      if (key === 'printscreen' || e.keyCode === 44) {
        e.preventDefault();
        e.stopPropagation();
        engageSyncCurtain('Screenshots are prohibited on SNI.', 3800);
        return;
      }

      // Immediately engage shield on Win/Meta+Shift or Mac Cmd+Shift screenshot combos
      if ((e.metaKey || e.key === 'Meta' || e.key === 'OS') && e.shiftKey) {
        engageSyncCurtain('Screen capture shortcuts are prohibited on SNI.', 3800);
      }

      if ((e.metaKey && e.shiftKey && ['3', '4', '5', '6', 's'].includes(key)) || (e.ctrlKey && e.shiftKey && key === 's')) {
        e.preventDefault();
        e.stopPropagation();
        engageSyncCurtain('Screen capture is prohibited on SNI.', 3800);
        return;
      }

      // DevTools shortcuts
      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(key))
      ) {
        e.preventDefault();
        e.stopPropagation();
        triggerNotice('Developer inspection is disabled for users & guests.');
        return;
      }

      // Save, Print, View Source
      if (hasCtrlOrMeta && ['s', 'p', 'u'].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        if (key === 'p') {
          engageSyncCurtain('Printing & PDF saving are prohibited on SNI.', 3500);
        } else {
          triggerNotice('Saving or viewing source is prohibited on SNI.');
        }
        return;
      }

      // Copy, Cut, Select All outside editable fields
      if (hasCtrlOrMeta && ['c', 'x', 'a'].includes(key) && !isEditableElement(e.target)) {
        e.preventDefault();
        e.stopPropagation();
        triggerNotice('Copying content is prohibited on SNI.');
      }
    };

    const onKeyUp = (e) => {
      const key = String(e.key || '').toLowerCase();
      if (key === 'printscreen' || e.keyCode === 44) {
        engageSyncCurtain('Screenshots are prohibited on SNI.', 3800);
      }
    };

    const onWindowBlur = () => {
      // Allow interacting with embedded video players / native select dropdowns inside page
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'IFRAME' || activeTag === 'SELECT') return;
      engageSyncCurtain('Content hidden while window is inactive — screenshots & screen capture are prohibited.');
    };

    const onWindowFocus = () => {
      setTimeout(releaseSyncCurtain, 120);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        engageSyncCurtain('Content hidden — screen capture is prohibited on SNI.');
      } else {
        setTimeout(releaseSyncCurtain, 120);
      }
    };

    const onBeforePrint = (e) => {
      e.preventDefault?.();
      engageSyncCurtain('Printing & PDF capture are prohibited on SNI.', 3500);
    };

    const printMql = typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
    const onPrintMediaChange = (mql) => {
      if (mql.matches) {
        engageSyncCurtain('Printing & PDF capture are prohibited on SNI.', 3500);
      }
    };

    document.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('copy', onCopyOrCut, true);
    document.addEventListener('cut', onCopyOrCut, true);
    document.addEventListener('selectstart', onSelectStart, true);
    document.addEventListener('dragstart', onDragStart, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onWindowBlur, true);
    window.addEventListener('focus', onWindowFocus, true);
    document.addEventListener('visibilitychange', onVisibilityChange, true);
    window.addEventListener('beforeprint', onBeforePrint, true);
    printMql?.addEventListener?.('change', onPrintMediaChange);

    return () => {
      document.documentElement.classList.remove('sni-capture-locked', 'sni-protected-html');
      document.body.classList.remove('sni-protected-content');
      if (originalGetDisplayMedia && navigator.mediaDevices) {
        try {
          navigator.mediaDevices.getDisplayMedia = originalGetDisplayMedia;
        } catch {
          // ignore
        }
      }
      document.removeEventListener('contextmenu', onContextMenu, true);
      document.removeEventListener('copy', onCopyOrCut, true);
      document.removeEventListener('cut', onCopyOrCut, true);
      document.removeEventListener('selectstart', onSelectStart, true);
      document.removeEventListener('dragstart', onDragStart, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onWindowBlur, true);
      window.removeEventListener('focus', onWindowFocus, true);
      document.removeEventListener('visibilitychange', onVisibilityChange, true);
      window.removeEventListener('beforeprint', onBeforePrint, true);
      printMql?.removeEventListener?.('change', onPrintMediaChange);
      clearTimeout(shieldTimerRef.current);
      clearTimeout(noticeTimerRef.current);
    };
  }, [isAdmin]);

  if (isAdmin || typeof document === 'undefined') return null;

  return createPortal(
    <>
      <div
        id="sni-sync-curtain"
        className="fixed inset-0 z-[99999] bg-[#071B3B] text-white flex-col items-center justify-center p-6 text-center select-none"
        role="alertdialog"
        aria-live="assertive"
      >
        <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center mb-4">
          <Lock className="w-8 h-8 text-[#F4B942]" />
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight mb-2">
          Protected Content — Action Prohibited
        </h2>
        <p className="text-sm text-slate-300 max-w-md leading-relaxed">
          {shieldMessage}
        </p>
      </div>

      {noticeText && (
        <div
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[99998] px-4 py-2.5 rounded-2xl bg-[#071B3B]/95 text-white border border-amber-400/40 shadow-2xl flex items-center gap-2 text-xs font-bold whitespace-nowrap pointer-events-none animate-in fade-in duration-150"
          role="status"
        >
          <ShieldAlert className="w-4 h-4 text-[#F4B942] shrink-0" />
          <span>{noticeText}</span>
        </div>
      )}
    </>,
    document.body
  );
}
