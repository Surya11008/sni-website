import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { syncSSOSession } from '../utils/sso';
import { findEcosystemAppBySlug } from '../config/ecosystemApps';

export default function EcosystemAppPage() {
  const { appSlug } = useParams();
  const { currentUser, userProfile } = useAuth();
  const app = findEcosystemAppBySlug(appSlug);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    syncSSOSession(currentUser, userProfile);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [appSlug, currentUser, userProfile]);

  if (!app) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-sm font-semibold text-slate-600">Requested service could not be found.</p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F294A] text-white text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>
      </div>
    );
  }

  const IconComp = app.icon;

  return (
    <div className="flex flex-col w-full bg-white">
      {/* Compact Service Title Bar inside SNI Shell */}
      <div className="bg-slate-50 border-b border-slate-200 px-3 sm:px-6 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            to="/"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition shrink-0"
            title="Back to Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${app.color}`}>
            <IconComp className="w-4 h-4" />
          </div>
          <h1 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">{app.name}</h1>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition cursor-pointer"
            title="Reload view"
            aria-label="Reload service"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <a
            href={app.standaloneUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-[11px] font-semibold text-slate-700 hover:text-slate-950 transition"
            title="Open in full browser tab"
          >
            <span className="hidden sm:inline">Full Tab</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Embedded Service Container keeping SNI Top Header & Bottom Bar visible */}
      <div className="w-full flex-1 bg-white">
        <iframe
          key={`${app.slug}-${reloadKey}`}
          src={app.iframeSrc}
          title={app.name}
          className="w-full h-[calc(100dvh-146px)] xl:h-[calc(100dvh-132px)] min-h-[520px] border-0 block bg-white"
          allow="camera; microphone; clipboard-read; clipboard-write; fullscreen"
        />
      </div>
    </div>
  );
}
