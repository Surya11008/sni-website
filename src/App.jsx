import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { PortalProvider } from './context/PortalContext';
import Navbar from './components/Navbar';
import MobileBottomNav from './components/MobileBottomNav';
import Footer from './components/Footer';
import InstallPopupBanner from './components/InstallPopupBanner';
import ProtectedRoute from './components/ProtectedRoute';
import ScrollToTopButton from './components/ScrollToTopButton';
import ContentProtectionGuard from './components/ContentProtectionGuard';
import PushNotificationListener from './components/PushNotificationListener';

// Keep Home eager for instant first paint; lazy-load all other routes and prefetch them on idle
import Home from './pages/Home';
const loadDashboard = () => import('./pages/Dashboard');
const loadAdminPanel = () => import('./pages/AdminPanel');
const loadDynamicPage = () => import('./pages/DynamicPage');
const loadCategoryPage = () => import('./pages/CategoryPage');
const loadContentDetailPage = () => import('./pages/ContentDetailPage');
const loadEcosystemAppPage = () => import('./pages/EcosystemAppPage');
const loadGalleryPage = () => import('./pages/GalleryPage');

const Dashboard = lazy(loadDashboard);
const AdminPanel = lazy(loadAdminPanel);
const DynamicPage = lazy(loadDynamicPage);
const CategoryPage = lazy(loadCategoryPage);
const ContentDetailPage = lazy(loadContentDetailPage);
const EcosystemAppPage = lazy(loadEcosystemAppPage);
const GalleryPage = lazy(loadGalleryPage);

function RouteLoader() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center p-6">
      <div className="w-7 h-7 border-[3px] border-amber-400 border-t-[#0F294A] rounded-full animate-spin" />
    </div>
  );
}

function RedirectToAuthSignIn() {
  useEffect(() => {
    window.location.replace('/signin');
  }, []);

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-slate-600">
      <div className="w-8 h-8 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mb-3"></div>
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
        Opening Sign In page...
      </p>
    </div>
  );
}

function RedirectToAuthJoin() {
  useEffect(() => {
    window.location.replace('/join');
  }, []);

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-slate-600">
      <div className="w-8 h-8 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mb-3"></div>
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
        Opening Join page...
      </p>
    </div>
  );
}

function EcosystemRoute() {
  const { appSlug } = useParams();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const isPublicWordSearch =
    (appSlug || '').toLowerCase().trim() === 'wordsearch' &&
    (params.get('free') === '1' || params.has('fmode') || params.has('mode'));

  if (isPublicWordSearch) {
    return <EcosystemAppPage />;
  }

  return (
    <ProtectedRoute>
      <EcosystemAppPage />
    </ProtectedRoute>
  );
}

function AppRoutes() {
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] font-sans text-slate-900 antialiased selection:bg-amber-200 selection:text-[#0F294A]">
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<RouteLoader />}>
        <Routes location={location}>
          {/* Authentication Routes */}
          <Route path="/signin" element={<RedirectToAuthSignIn />} />
          <Route path="/signin.html" element={<RedirectToAuthSignIn />} />
          <Route path="/login" element={<RedirectToAuthSignIn />} />
          <Route path="/login.html" element={<RedirectToAuthSignIn />} />
          <Route path="/auth" element={<RedirectToAuthSignIn />} />
          <Route path="/auth.html" element={<RedirectToAuthSignIn />} />
          <Route path="/join" element={<RedirectToAuthJoin />} />
          <Route path="/join.html" element={<RedirectToAuthJoin />} />

          {/* Gated Behind Login */}
          <Route
            path="/"
            element={<ProtectedRoute><Home /></ProtectedRoute>}
          />
          <Route
            path="/home"
            element={<ProtectedRoute><Home /></ProtectedRoute>}
          />
          <Route
            path="/Home"
            element={<ProtectedRoute><Home /></ProtectedRoute>}
          />
          <Route
            path="/category/:categorySlug"
            element={<ProtectedRoute><CategoryPage /></ProtectedRoute>}
          />
          <Route
            path="/Home/:categorySlug"
            element={<ProtectedRoute><CategoryPage /></ProtectedRoute>}
          />
          <Route
            path="/home/:categorySlug"
            element={<ProtectedRoute><CategoryPage /></ProtectedRoute>}
          />

          {/* DynamicPage — keyed by full pathname so React fully remounts on every slug change */}
          <Route
            path="/page/:categorySlug/:pageSlug"
            element={
              <ProtectedRoute key={location.pathname}>
                <DynamicPage key={location.pathname} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/Home/:categorySlug/:pageSlug"
            element={
              <ProtectedRoute key={location.pathname}>
                <DynamicPage key={location.pathname} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/home/:categorySlug/:pageSlug"
            element={
              <ProtectedRoute key={location.pathname}>
                <DynamicPage key={location.pathname} />
              </ProtectedRoute>
            }
          />

          <Route
            path="/program/stars"
            element={<Navigate to="/page/program/stars" replace />}
          />
          <Route
            path="/app/:appSlug"
            element={<EcosystemRoute />}
          />
          <Route
            path="/content/:contentId"
            element={<ProtectedRoute><ContentDetailPage /></ProtectedRoute>}
          />
          <Route
            path="/Home/:categorySlug/:pageSlug/:contentId"
            element={<ProtectedRoute><ContentDetailPage /></ProtectedRoute>}
          />
          <Route
            path="/home/:categorySlug/:pageSlug/:contentId"
            element={<ProtectedRoute><ContentDetailPage /></ProtectedRoute>}
          />

          {/* Protected Member Route */}
          <Route
            path="/dashboard"
            element={<ProtectedRoute><Dashboard /></ProtectedRoute>}
          />

          {/* Protected Admin Route */}
          <Route
            path="/admin"
            element={<ProtectedRoute requiredRole="admin"><AdminPanel /></ProtectedRoute>}
          />
          <Route path="/admin.html" element={<Navigate to="/admin" replace />} />

          {/* Public Visual Gallery & Deep-Linked Share Viewer (Protected from Copy & Screen Capture) */}
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/gallery/*" element={<GalleryPage />} />
          <Route path="/g/*" element={<GalleryPage />} />

          {/* Fallback Catch-All */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </main>
      <ScrollToTopButton />
      <Footer />
      <MobileBottomNav />
      <InstallPopupBanner />
      <ContentProtectionGuard />
      <PushNotificationListener />
    </div>
  );
}

export default function App() {
  useEffect(() => {
    // Clear any previous Google Translate cookies so translation is deactivated
    try {
      document.cookie = 'googtrans=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC;';
      document.cookie = `googtrans=; path=/; domain=.${window.location.hostname}; expires=Thu, 01 Jan 1970 00:00:00 UTC;`;
      const script = document.getElementById('google-translate-script');
      if (script) script.remove();
    } catch {
      // ignore
    }
  }, []);

  // Silently prefetch main route chunks on idle so clicking ANY page opens at 0ms
  useEffect(() => {
    const prefetchAll = () => {
      loadDynamicPage().catch(() => {});
      loadCategoryPage().catch(() => {});
      loadContentDetailPage().catch(() => {});
      loadGalleryPage().catch(() => {});
      loadDashboard().catch(() => {});
      loadEcosystemAppPage().catch(() => {});
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(prefetchAll, { timeout: 1500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const t = setTimeout(prefetchAll, 800);
    return () => clearTimeout(t);
  }, []);

  // Automatically detect newly published website builds and hot-reload stale tabs/PWAs cleanly
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    // eslint-disable-next-line no-undef
    const currentBuild = typeof __SNI_BUILD_VERSION__ !== 'undefined' ? __SNI_BUILD_VERSION__ : '';
    if (!currentBuild) return;

    let checking = false;
    const checkLatestBuild = async () => {
      if (checking) return;
      checking = true;
      try {
        const res = await fetch(`/version.json?_t=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
        });
        if (!res.ok) return;
        const data = await res.json();
        const remoteVersion = data?.version;
        if (remoteVersion && remoteVersion !== currentBuild) {
          const alreadyReloadedFor = sessionStorage.getItem('sni_live_reloaded_version');
          if (alreadyReloadedFor === remoteVersion) return;
          sessionStorage.setItem('sni_live_reloaded_version', remoteVersion);

          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
          if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg) await reg.update().catch(() => {});
          }
          window.location.reload();
        }
      } catch {
        // Offline or transient network error — skip silently
      } finally {
        checking = false;
      }
    };

    const initialTimer = setTimeout(checkLatestBuild, 10000);
    const interval = setInterval(checkLatestBuild, 300000);
    const onFocus = () => checkLatestBuild();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkLatestBuild();
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <LanguageProvider>
      <AuthProvider>
        <PortalProvider>
          <BrowserRouter useTransitions={false}>
            <AppRoutes />
          </BrowserRouter>
        </PortalProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
