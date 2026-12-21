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
 * Enforces anti-screenshot, anti-screen-capture, anti-print, and anti-copy protection
 * for all non-admin users and guests across the SNI website.
 */
export default function ContentProtectionGuard() {
  const { currentUser, userProfile } = useAuth();
  const isAdmin = isAdminAccount(currentUser, userProfile);

  const [shieldVisible, setShieldVisible] = useState(false);
  const [noticeText, setNoticeText] = useState('');
  const shieldTimerRef = useRef(null);
  const noticeTimerRef = useRef(null);
  const lastCaptureModifierAtRef = useRef(0);

  const triggerShield = (reason) => {
    setShieldVisible(true);
    setNoticeText(reason || 'Screen capture and content copying are prohibited on SNI.');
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
    clearTimeout(shieldTimerRef.current);
    shieldTimerRef.current = setTimeout(() => {
      setShieldVisible(false);
    }, 3500);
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
      document.body.classList.remove('sni-protected-content');
      return;
    }

    document.body.classList.add('sni-protected-content');

    // Wrap getDisplayMedia to prohibit browser screen sharing/recording
    let originalGetDisplayMedia = null;
    if (navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
      originalGetDisplayMedia = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
      try {
        navigator.mediaDevices.getDisplayMedia = () => {
          triggerShield('Screen recording & capture are prohibited on SNI.');
          return Promise.reject(new DOMException('Screen capture is prohibited on SNI.', 'NotAllowedError'));
        };
      } catch {
        // ignore if read-only in some browsers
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

      if (e.key === 'Meta' || e.key === 'OS' || e.key === 'Shift' || key === 'printscreen') {
        lastCaptureModifierAtRef.current = Date.now();
      }

      // PrintScreen key
      if (key === 'printscreen' || e.keyCode === 44) {
        e.preventDefault();
        e.stopPropagation();
        triggerShield('Screenshots are prohibited on SNI.');
        return;
      }

      // Mac screenshot shortcuts (Cmd+Shift+3/4/5) & Windows/Chrome screenshot shortcuts
      if ((e.metaKey && e.shiftKey && ['3', '4', '5', '6', 's'].includes(key)) || (e.ctrlKey && e.shiftKey && key === 's')) {
        e.preventDefault();
        e.stopPropagation();
        triggerShield('Screen capture is prohibited on SNI.');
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
          triggerShield('Printing & PDF saving are prohibited on SNI.');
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
        triggerShield('Screenshots are prohibited on SNI.');
      }
    };

    const onWindowBlur = () => {
      // Detect snipping tools (e.g. Win+Shift+S, macOS Cmd+Shift+4) immediately taking focus after modifier keys
      if (Date.now() - lastCaptureModifierAtRef.current < 1500) {
        triggerShield('Screen capture detected — content shielded.');
      }
    };

    const onBeforePrint = (e) => {
      e.preventDefault?.();
      triggerShield('Printing & PDF capture are prohibited on SNI.');
    };

    document.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('copy', onCopyOrCut, true);
    document.addEventListener('cut', onCopyOrCut, true);
    document.addEventListener('selectstart', onSelectStart, true);
    document.addEventListener('dragstart', onDragStart, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onWindowBlur, true);
    window.addEventListener('beforeprint', onBeforePrint, true);

    return () => {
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
      window.removeEventListener('beforeprint', onBeforePrint, true);
      clearTimeout(shieldTimerRef.current);
      clearTimeout(noticeTimerRef.current);
    };
  }, [isAdmin]);

  if (isAdmin || typeof document === 'undefined') return null;

  return createPortal(
    <>
      {shieldVisible && (
        <div
          className="fixed inset-0 z-[99999] bg-[#071B3B] text-white flex flex-col items-center justify-center p-6 text-center select-none animate-in fade-in duration-100"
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
            {noticeText || 'Screen capture, screenshots, printing, and content copying are prohibited for all users and guests on SNI.'}
          </p>
        </div>
      )}

      {!shieldVisible && noticeText && (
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
