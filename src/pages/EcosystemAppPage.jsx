import { useEffect, useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { syncSSOSession } from '../utils/sso';
import { findEcosystemAppBySlug } from '../config/ecosystemApps';
import { updatePageOgMeta, formatRoyalDescription, SITE_ORIGIN, ROYAL_SITE_NAME } from '../utils/shareHelpers';

export default function EcosystemAppPage() {
  const { appSlug } = useParams();
  const location = useLocation();
  const { currentUser, userProfile, isAdmin: authIsAdmin, loading, isServicePermitted } = useAuth();
  const { isTelugu } = useLanguage();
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
    if (app) {
      updatePageOgMeta({
        title: app.name,
        description: formatRoyalDescription({
          badge: 'SNI Ecosystem App',
          excerpt: `Open ${app.name} on SNI Official Portal (sni.org.in).`,
        }),
        url: `${SITE_ORIGIN}/app/${app.slug}/`,
        type: 'website',
        siteName: ROYAL_SITE_NAME,
      });
    }
  }, [appSlug, app, currentUser, userProfile]);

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

  const isAdmin =
    Boolean(authIsAdmin) ||
    userProfile?.role === 'admin' ||
    userProfile?.role === 'ADMIN' ||
    String(currentUser?.email || '').toLowerCase() === 'admin11008@gmail.com' ||
    currentUser?.uid === '2hJsRQTi2CRcUF9krYGj4dcWocs1';

  const params = new URLSearchParams(location.search);
  const isPublicWordSearch =
    app.slug === 'wordsearch' &&
    (params.get('free') === '1' || params.has('fmode') || params.has('mode'));

  if (
    !loading &&
    !isAdmin &&
    !isPublicWordSearch &&
    typeof isServicePermitted === 'function' &&
    !isServicePermitted(app.slug)
  ) {
    return (
      <div className="min-h-[70vh] bg-slate-50 font-sans flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-xl text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800">
            {isTelugu ? 'యాక్సెస్ పరిమితం చేయబడింది' : 'Access Restricted'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isTelugu
              ? `మీ రోల్‌కి "${app.name}" పోర్టల్ చూసే అనుమతి లేదు. దయచేసి నిర్వాహకుడిని సంప్రదించండి.`
              : `You do not have permission to access "${app.name}" under your assigned role. Please contact the administrator if you require access.`}
          </p>
          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0F294A] text-white font-semibold text-sm hover:bg-[#1a3d68] transition shadow"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isTelugu ? 'హోమ్‌కి తిరిగి వెళ్ళండి' : 'Return to Home'}</span>
            </Link>
          </div>
        </div>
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
          allow="camera; microphone; clipboard-write; fullscreen"
        />
      )}
    </div>
  );
}
