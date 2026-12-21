import { useState, useEffect, useCallback } from 'react';
import {
  Smartphone,
  Download,
  Share,
  PlusSquare,
  CheckCircle2,
  X,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

/**
 * Shared hook to track PWA installability and trigger native 1-click install when available.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function usePwaInstall() {
  const [isNativeAndroidApp] = useState(() =>
    typeof window !== 'undefined' ? /SNIAndroidApp/i.test(window.navigator.userAgent || '') : false
  );
  const [isStandalone, setIsStandalone] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      /SNIAndroidApp/i.test(window.navigator.userAgent || '') ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  });
  const [hasPrompt, setHasPrompt] = useState(() =>
    typeof window !== 'undefined' ? Boolean(window.deferredSniInstallPrompt) : false
  );
  const isIOS =
    typeof window !== 'undefined' &&
    /iphone|ipad|ipod/i.test(window.navigator.userAgent || '');

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleInstallable = () => setHasPrompt(true);
    const handleInstalled = () => {
      setHasPrompt(false);
      setIsStandalone(true);
    };

    window.addEventListener('sni-pwa-installable', handleInstallable);
    window.addEventListener('sni-pwa-installed', handleInstalled);

    return () => {
      window.removeEventListener('sni-pwa-installable', handleInstallable);
      window.removeEventListener('sni-pwa-installed', handleInstalled);
    };
  }, []);

  const promptNativeInstall = useCallback(async () => {
    const promptEvent = window.deferredSniInstallPrompt;
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice?.outcome === 'accepted') {
        window.deferredSniInstallPrompt = null;
        setHasPrompt(false);
        setIsStandalone(true);
        return true;
      }
    } catch (err) {
      console.warn('PWA install prompt error:', err);
    }
    return false;
  }, []);

  const triggerInstall = useCallback(
    async (onFallback) => {
      if (hasPrompt) {
        const accepted = await promptNativeInstall();
        if (accepted) return;
      }
      if (onFallback) onFallback();
    },
    [hasPrompt, promptNativeInstall]
  );

  return {
    isStandalone,
    isNativeAndroidApp,
    hasPrompt,
    isIOS,
    promptNativeInstall,
    triggerInstall,
  };
}

export default function InstallAppModal({ isOpen, onClose }) {
  const { isTelugu } = useLanguage();
  const { isStandalone, hasPrompt, isIOS, promptNativeInstall } = usePwaInstall();
  const [activeTab, setActiveTab] = useState(() => (isIOS ? 'ios' : 'android'));

  if (!isOpen) return null;

  const handleNativeInstall = async () => {
    const accepted = await promptNativeInstall();
    if (accepted) {
      setTimeout(() => onClose(), 1000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#071B3B] via-[#0F294A] to-[#173B6B] p-5 text-white flex items-center justify-between relative overflow-hidden">
          <div className="absolute -top-12 -right-12 w-32 h-32 bg-amber-400/20 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center gap-3 relative z-10">
            <img
              src="/Images/pwa-icon-192.png"
              alt="SNI App"
              className="w-11 h-11 rounded-2xl bg-white/10 border border-white/20 object-cover shadow-md"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/logo.png';
              }}
            />
            <div>
              <h3 className="text-base font-extrabold tracking-wide">
                {isTelugu ? 'SNI యాప్ ఇన్‌స్టాల్ చేయండి' : 'Install SNI App'}
              </h3>
              <p className="text-xs text-amber-200 font-medium">
                {isTelugu ? 'మీ ఫోన్ హోమ్ స్క్రీన్‌లో యాప్‌లా సేవ్ చేయండి' : 'Add to your phone home screen'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer relative z-10"
            aria-label="Close install modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-slate-700 text-sm">
          {isStandalone ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 text-emerald-800">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div>
                <strong className="block font-bold text-xs">
                  {isTelugu ? 'SNI యాప్ ఇప్పటికే ఇన్‌స్టాల్ చేయబడింది!' : 'SNI App is Already Installed!'}
                </strong>
                <span className="text-xs text-emerald-700">
                  {isTelugu
                    ? 'మీరు ఇప్పటికే SNI ని ఫుల్‌స్క్రీన్ యాప్ మోడ్‌లో ఉపయోగిస్తున్నారు.'
                    : 'You are currently using SNI in standalone app mode.'}
                </span>
              </div>
            </div>
          ) : (
            <>
              {hasPrompt && (
                <div className="bg-gradient-to-br from-amber-50 to-slate-50 border border-amber-200/80 rounded-2xl p-4 text-center space-y-3">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isTelugu ? '1-క్లిక్ ఇన్‌స్టాల్ అందుబాటులో ఉంది' : '1-Click Install Ready'}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {isTelugu
                      ? 'కింది బటన్ క్లిక్ చేసి మీ ఫోన్ లేదా కంప్యూటర్‌లో SNI యాప్‌ని వెంటనే ఇన్‌స్టాల్ చేయండి.'
                      : 'Tap below to install SNI directly onto your phone or desktop home screen.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleNativeInstall}
                    className="w-full py-3 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#F4B942]" />
                    <span>{isTelugu ? 'ఇప్పుడే యాప్ ఇన్‌స్టాల్ చేయండి' : 'Download & Install SNI App'}</span>
                  </button>
                </div>
              )}

              {/* Platform Switcher */}
              <div className="flex bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setActiveTab('android')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    activeTab === 'android'
                      ? 'bg-white text-[#0F294A] shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Android / Chrome</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ios')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    activeTab === 'ios'
                      ? 'bg-white text-[#0F294A] shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Share className="w-3.5 h-3.5" />
                  <span>iPhone / iPad (Safari)</span>
                </button>
              </div>

              {activeTab === 'android' ? (
                <div className="space-y-3">
                  {/* Direct Protected Android APK Download */}
                  <div className="bg-gradient-to-br from-[#071B3B] to-[#12315b] border border-amber-300/30 rounded-2xl p-4 text-white space-y-2.5 shadow-md">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-bold uppercase tracking-wider">
                        <ShieldCheck className="w-3 h-3" />
                        <span>{isTelugu ? 'అధికారిక Android యాప్ (APK)' : 'Official Android App (APK)'}</span>
                      </span>
                      <span className="text-[10px] font-semibold text-slate-300">Android 7+</span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {isTelugu
                        ? 'స్క్రీన్‌షాట్ & స్క్రీన్ రికార్డింగ్ రక్షణతో నేరుగా Android ఫోన్‌లో SNI యాప్‌ని ఇన్‌స్టాల్ చేయండి.'
                        : 'Install the official protected SNI Android app directly with hardware screenshot & screen recording protection.'}
                    </p>
                    <a
                      href="/downloads/SNI-App.apk"
                      download="SNI-App.apk"
                      className="w-full py-2.5 px-4 rounded-xl bg-[#F4B942] hover:bg-amber-300 text-[#071B3B] font-extrabold text-xs shadow-sm flex items-center justify-center gap-2 transition"
                    >
                      <Download className="w-4 h-4" />
                      <span>{isTelugu ? 'SNI Android APK డౌన్‌లోడ్ చేయండి' : 'Download SNI Android App (.apk)'}</span>
                    </a>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                    <div className="font-bold text-slate-900 text-xs flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-[#0F294A]" />
                      <span>
                        {isTelugu ? 'లేదా Chrome లో ఇన్‌స్టాల్ చేయడం ఎలా:' : 'Or Install via Chrome Browser:'}
                      </span>
                    </div>
                  <ol className="space-y-2.5 text-xs text-slate-600">
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#0F294A] text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                        1
                      </span>
                      <span>
                        {isTelugu ? (
                          <>Chrome బ్రౌజర్ పైన కుడివైపున ఉన్న <strong>3 చుక్కలు (⋮)</strong> మెనూను ట్యాప్ చేయండి.</>
                        ) : (
                          <>Tap the <strong>3 dots (⋮)</strong> menu at the top-right corner of Chrome.</>
                        )}
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#0F294A] text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                        2
                      </span>
                      <span>
                        {isTelugu ? (
                          <><strong>&ldquo;Install app&rdquo;</strong> లేదా <strong>&ldquo;Add to Home screen&rdquo;</strong> పైన ట్యాప్ చేయండి.</>
                        ) : (
                          <>Tap <strong>&ldquo;Install app&rdquo;</strong> or <strong>&ldquo;Add to Home screen&rdquo;</strong>.</>
                        )}
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                        3
                      </span>
                      <span>
                        {isTelugu ? (
                          <><strong>&ldquo;Install&rdquo;</strong> నొక్కండి — SNI యాప్ ఐకాన్ మీ ఫోన్ హోమ్ స్క్రీన్‌పై వస్తుంది!</>
                        ) : (
                          <>Tap <strong>&ldquo;Install&rdquo;</strong> — the SNI icon will appear on your home screen like a real app!</>
                        )}
                      </span>
                    </li>
                  </ol>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="font-bold text-slate-900 text-xs flex items-center gap-2">
                    <Share className="w-4 h-4 text-[#0F294A]" />
                    <span>
                      {isTelugu ? 'iPhone / iPad (Safari) లో ఇన్‌స్టాల్ చేయడం ఎలా:' : 'How to Install on iPhone / iPad (Safari):'}
                    </span>
                  </div>
                  <ol className="space-y-2.5 text-xs text-slate-600">
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#0F294A] text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                        1
                      </span>
                      <span>
                        {isTelugu ? (
                          <>Safari లో కింద ఉన్న <strong>Share (⬆️)</strong> ఐకాన్ పైన ట్యాప్ చేయండి.</>
                        ) : (
                          <>Tap the <strong>Share (⬆️)</strong> button at the bottom of Safari.</>
                        )}
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#0F294A] text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                        2
                      </span>
                      <span className="inline-flex items-center gap-1 flex-wrap">
                        {isTelugu ? (
                          <>కిందికి స్క్రోల్ చేసి <strong>&ldquo;Add to Home Screen&rdquo;</strong> ట్యాప్ చేయండి.</>
                        ) : (
                          <>
                            Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>{' '}
                            <PlusSquare className="w-3.5 h-3.5 text-[#0F294A] inline" />.
                          </>
                        )}
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                        3
                      </span>
                      <span>
                        {isTelugu ? (
                          <>పైన కుడివైపున ఉన్న <strong>&ldquo;Add&rdquo;</strong> ట్యాప్ చేయండి!</>
                        ) : (
                          <>Tap <strong>&ldquo;Add&rdquo;</strong> in the top-right corner.</>
                        )}
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-1">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {isTelugu
                    ? 'బ్రౌజర్ బార్ లేకుండా ఫుల్-స్క్రీన్ యాప్ అనుభవం & వేగవంతమైన యాక్సెస్.'
                    : 'Full-screen app experience with instant launch from your home screen.'}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
