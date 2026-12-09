import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { NotionWorkspaceProvider, useNotionWorkspace } from './context/NotionWorkspaceContext';
import NotionSidebar from './components/NotionSidebar';
import { NotionTopBar } from './components/notion/NotionTopBar';
import ProtectedRoute from './components/ProtectedRoute';

import NotionHomePage from './pages/NotionHomePage';
import NotionPageView from './pages/NotionPageView';
import AdminPanel from './pages/AdminPanel';

function RedirectToAuth({ path }) {
  useEffect(() => {
    window.location.replace(path);
  }, [path]);

  return (
    <div className="min-h-screen flex items-center justify-center text-xs text-[#9B9A97]">
      Redirecting...
    </div>
  );
}

function NotionAppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const {
    getPageById,
    getBreadcrumbs,
    toggleFavorite,
    updatePage,
    duplicatePage,
    moveToTrash,
  } = useNotionWorkspace();

  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth >= 1024;
  });
  const [saveStatus, setSaveStatus] = useState('idle');

  const activePageId = location.pathname.startsWith('/page/')
    ? location.pathname.replace('/page/', '').split('/')[0]
    : null;
  const currentPage = activePageId ? getPageById(activePageId) : null;
  const breadcrumbs = activePageId ? getBreadcrumbs(activePageId) : [];

  const isAuthPage = ['/signin', '/signin.html', '/login', '/login.html', '/auth', '/auth.html', '/join', '/join.html'].includes(
    location.pathname
  );

  if (isAuthPage) {
    return (
      <Routes location={location}>
        <Route path="/signin" element={<RedirectToAuth path="/signin" />} />
        <Route path="/signin.html" element={<RedirectToAuth path="/signin" />} />
        <Route path="/login" element={<RedirectToAuth path="/signin" />} />
        <Route path="/login.html" element={<RedirectToAuth path="/signin" />} />
        <Route path="/auth" element={<RedirectToAuth path="/signin" />} />
        <Route path="/auth.html" element={<RedirectToAuth path="/signin" />} />
        <Route path="/join" element={<RedirectToAuth path="/join" />} />
        <Route path="/join.html" element={<RedirectToAuth path="/join" />} />
      </Routes>
    );
  }

  return (
    <div
      className={`min-h-screen flex font-sans antialiased transition-colors ${
        isDark
          ? 'bg-[#191919] text-[#EDEDEC] selection:bg-[#2383E2]/30'
          : 'bg-white text-[#37352F] selection:bg-[#2383E2]/20'
      }`}
    >
      <NotionSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onToggleDesktop={() => setSidebarOpen((prev) => !prev)}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <NotionTopBar
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen(true)}
          breadcrumbs={breadcrumbs}
          currentPage={currentPage}
          saveStatus={saveStatus}
          onToggleFavorite={
            currentPage ? () => toggleFavorite(currentPage.id) : undefined
          }
          onToggleFullWidth={
            currentPage
              ? () => updatePage(currentPage.id, { fullWidth: !currentPage.fullWidth })
              : undefined
          }
          onToggleDatabase={
            currentPage
              ? () => updatePage(currentPage.id, { isDatabase: !currentPage.isDatabase })
              : undefined
          }
          onDuplicate={
            currentPage ? () => duplicatePage(currentPage.id) : undefined
          }
          onMoveToTrash={
            currentPage
              ? async () => {
                  await moveToTrash(currentPage.id);
                  navigate('/');
                }
              : undefined
          }
        />

        <main className="flex-1 min-w-0">
          <Routes location={location}>
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <NotionHomePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/home"
              element={<Navigate to="/" replace />}
            />
            <Route
              path="/page/:pageId"
              element={
                <ProtectedRoute>
                  <NotionPageView onSaveStatusChange={setSaveStatus} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AdminPanel />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NotionWorkspaceProvider>
          <BrowserRouter>
            <NotionAppShell />
          </BrowserRouter>
        </NotionWorkspaceProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
