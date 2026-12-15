import { useState, useEffect } from 'react';
import { Download, X } from 'lucide-react';
import InstallAppModal, { usePwaInstall } from './InstallAppModal';
import { useLanguage } from '../context/LanguageContext';

const DISMISS_KEY = 'sni_install_popup_dismissed';

export default function InstallPopupBanner() {
  const { isTelugu } = useLanguage();
  const { isStandalone, triggerInstall } = usePwaInstall();
  const [visible, setVisible] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || isStandalone) {
      setVisible(false);
      return undefined;
    }
    if (window.self !== window.top) return undefined;

    try {
      if (sessionStorage.getItem(DISMISS_KEY) === '1') return undefined;
    } catch {
      // ignore storage errors
    }

    const timer = window.setTimeout(() => {
      setVisible(true);
    }, 900);

    return () => window.clearTimeout(timer);
  }, [isStandalone]);

  if (isStandalone) return null;

  const handleDismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
    setVisible(false);
  };

  const handleInstallClick = () => {
    triggerInstall(() => {
      setModalOpen(true);
    });
  };

  return (
    <>
      {visible && (
        <div
          id="sni-install-popup"
          role="dialog"
          aria-label="Install SNI App"
          className="fixed bottom-[76px] xl:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:w-[350px] z-[60] bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl shadow-[0_14px_40px_rgba(7,27,59,0.22)] p-3 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          <img
            src="/Images/pwa-icon-192.png"
            alt="SNI App Icon"
            className="w-11 h-11 rounded-xl border border-slate-200 bg-[#071B3B] object-cover shrink-0 shadow-xs"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = '/logo.png';
            }}
          />

          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-[#0F294A] leading-tight truncate">
              {isTelugu ? 'SNI యాప్' : 'SNI App'}
            </p>
            <p className="text-[11px] text-slate-500 leading-tight truncate mt-0.5">
              {isTelugu ? 'మీ ఫోన్ / బ్రౌజర్‌లో ఇన్‌స్టాల్ చేయండి' : 'Install for fast app access'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-bold shadow-sm transition shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#F4B942]" />
            <span>{isTelugu ? 'ఇన్‌స్టాల్' : 'Install'}</span>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition shrink-0 cursor-pointer"
            aria-label="Close install popup"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <InstallAppModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
