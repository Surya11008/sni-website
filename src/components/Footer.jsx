import { useState } from 'react';
import { Download } from 'lucide-react';
import InstallAppModal, { usePwaInstall } from './InstallAppModal';
import { useLanguage } from '../context/LanguageContext';

export default function Footer() {
  const { isTelugu } = useLanguage();
  const { isStandalone, triggerInstall } = usePwaInstall();
  const [installModalOpen, setInstallModalOpen] = useState(false);

  const handleInstallClick = () => triggerInstall(() => setInstallModalOpen(true));

  return (
    <footer className="bg-white border-t border-slate-200 pt-4 pb-20 xl:py-4 px-3 sm:px-6 md:px-8 lg:px-12 selection:bg-amber-200 selection:text-[#0F294A]">
      <div className="w-full max-w-[1720px] mx-auto flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-2 text-xs text-slate-500">
        <p className="text-center tracking-wide">
          © 2026 <span className="text-[#0F294A] font-semibold">SNI — Super Natural Intelligence</span>. All Rights Reserved.
        </p>

        {!isStandalone && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-[#0F294A] text-[#0F294A] hover:text-white border border-slate-200 text-[11px] font-bold transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#C59B27]" />
            <span>{isTelugu ? 'యాప్ ఇన్‌స్టాల్ చేయండి' : 'Install SNI App'}</span>
          </button>
        )}
      </div>

      <InstallAppModal
        isOpen={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
      />
    </footer>
  );
}
