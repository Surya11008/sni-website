import { useEffect, useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { syncSSOSession } from '../utils/sso';
import { findEcosystemAppBySlug } from '../config/ecosystemApps';

export default function EcosystemAppPage() {
  const { appSlug } = useParams();
  const location = useLocation();
  const { currentUser, userProfile } = useAuth();
  const app = findEcosystemAppBySlug(appSlug);
  const [iframeViewportHeight, setIframeViewportHeight] = useState(null);
  const [probeState, setProbeState] = useState({
    key: '',
    useFallback: false,
    ready: true,
  });

  useEffect(() => {
    syncSSOSession(currentUser, userProfile);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [appSlug, currentUser, userProfile]);

  useEffect(() => {
    if (!app?.healthCheckUrl || !app?.fallbackIframeSrc) {
      setProbeState({ key: app?.slug || '', useFallback: false, ready: true });
      return;
    }

    let cancelled = false;
    const probeKey = `${app.slug}:${app.healthCheckUrl}`;
    setProbeState({ key: probeKey, useFallback: false, ready: false });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);

    fetch(app.healthCheckUrl, { mode: 'cors', cache: 'no-store', signal: controller.signal })
      .then((res) => {
        clearTimeout(timer);
        if (!cancelled) {
          setProbeState({ key: probeKey, useFallback: !res.ok, ready: true });
        }
      })
      .catch(() => {
        clearTimeout(timer);
        if (!cancelled) {
          setProbeState({ key: probeKey, useFallback: true, ready: true });
        }
      });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [app?.slug, app?.healthCheckUrl, app?.fallbackIframeSrc]);

  useEffect(() => {
    const updateIframeHeight = () => {
      const vv = window.visualViewport;
      if (!vv) {
        setIframeViewportHeight(null);
        return;
      }
      const navOffset = window.innerWidth >= 1280 ? 132 : 116;
      const available = Math.max(180, Math.floor(vv.height - (vv.height < window.innerHeight * 0.85 ? 64 : navOffset)));
      setIframeViewportHeight(vv.height < window.innerHeight * 0.85 ? available : null);
    };

    updateIframeHeight();
    window.addEventListener('resize', updateIframeHeight);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', updateIframeHeight);
      window.visualViewport.addEventListener('scroll', updateIframeHeight);
    }
    return () => {
      window.removeEventListener('resize', updateIframeHeight);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', updateIframeHeight);
        window.visualViewport.removeEventListener('scroll', updateIframeHeight);
      }
    };
  }, []);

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

  const needsProbe = Boolean(app.healthCheckUrl && app.fallbackIframeSrc);
  const currentProbeKey = needsProbe ? `${app.slug}:${app.healthCheckUrl}` : app.slug;
  const isProbeReady = !needsProbe || (probeState.key === currentProbeKey && probeState.ready);
  const activeBaseSrc = needsProbe && probeState.key === currentProbeKey && probeState.useFallback
    ? app.fallbackIframeSrc
    : app.iframeSrc;

  let resolvedIframeSrc = activeBaseSrc;
  if (!app.isExternalHost || app.forwardQueryParams) {
    const [basePath, baseQuery = ''] = activeBaseSrc.split('?');
    const merged = new URLSearchParams(baseQuery);
    if (location.search) {
      const incoming = new URLSearchParams(location.search);
      incoming.forEach((val, key) => merged.set(key, val));
    }
    const isFallbackLocal = needsProbe && probeState.key === currentProbeKey && probeState.useFallback;
    if ((!app.isExternalHost || isFallbackLocal) && typeof __SNI_BUILD_VERSION__ !== 'undefined' && !merged.has('v')) {
      merged.set('v', __SNI_BUILD_VERSION__);
    }
    const qs = merged.toString();
    resolvedIframeSrc = qs ? `${basePath}?${qs}` : basePath;
  }

  return (
    <div className="w-full bg-white">
      {!isProbeReady ? (
        <div className="w-full h-[calc(100dvh-116px)] xl:h-[calc(100dvh-132px)] min-h-[180px] flex flex-col items-center justify-center bg-[#090d16] text-slate-300">
          <div className="w-8 h-8 border-4 border-indigo-400 border-t-transparent rounded-full animate-spin mb-3"></div>
          <p className="text-xs font-semibold tracking-wider uppercase text-slate-400">Loading {app.name}...</p>
        </div>
      ) : (
        <iframe
          key={`${app.slug}:${activeBaseSrc}:${location.search}`}
          src={resolvedIframeSrc}
          title={app.name}
          style={iframeViewportHeight ? { height: `${iframeViewportHeight}px` } : undefined}
          className="w-full h-[calc(100dvh-116px)] xl:h-[calc(100dvh-132px)] min-h-[180px] border-0 block bg-white"
          allow="camera; microphone; clipboard-read; clipboard-write; fullscreen"
        />
      )}
    </div>
  );
}
