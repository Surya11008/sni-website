import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import { useTheme } from '../context/ThemeContext';
import { launchEcosystemApp } from '../utils/sso';
import PortalIcon from './PortalIcon';
import {
  Award,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Home as HomeIcon,
  Moon,
  PanelLeftClose,
  Search,
  Shield,
  SquarePen,
  Sun,
  Video,
  X,
} from 'lucide-react';

function SidebarPageTree({
  page,
  allPages,
  categorySlug,
  isTelugu,
  currentPath,
  onNavigateMobile,
  depth = 0,
}) {
  const lowSlug = (page.pageSlug || '').toLowerCase();
  const children = allPages.filter(
    (p) => (p.parentPageSlug || '').toLowerCase() === lowSlug
  );
  const targetUrl = page.externalUrl || `/page/${categorySlug}/${page.pageSlug}`;
  const isActive =
    !page.externalUrl && currentPath.toLowerCase() === targetUrl.toLowerCase();
  const hasActiveDescendant = children.some((c) =>
    currentPath.toLowerCase().includes(`/${(c.pageSlug || '').toLowerCase()}`)
  );
  const [expanded, setExpanded] = useState(isActive || hasActiveDescendant);

  const label =
    page.title ||
    (isTelugu ? page.titleTe || page.titleEn : page.titleEn || page.titleTe) ||
    page.pageSlug;

  return (
    <div>
      <div
        className={`group flex items-center gap-1 pr-2 py-1 rounded-md text-[13px] transition-colors cursor-pointer ${
          isActive
            ? 'bg-[rgba(55,53,47,0.08)] text-[#37352F] font-semibold'
            : 'text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.05)] hover:text-[#37352F]'
        }`}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
      >
        {children.length > 0 ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setExpanded((prev) => !prev);
            }}
            className="w-4 h-4 rounded flex items-center justify-center text-[#9B9A97] hover:bg-[rgba(55,53,47,0.08)] shrink-0 cursor-pointer"
            aria-label={expanded ? 'Collapse page' : 'Expand page'}
          >
            {expanded ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
          </button>
        ) : (
          <span className="w-4 shrink-0" />
        )}

        <FileText className="w-3.5 h-3.5 text-[#9B9A97] shrink-0" />

        {page.externalUrl ? (
          <a
            href={page.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onNavigateMobile}
            className="flex-1 truncate py-0.5"
          >
            {label}
          </a>
        ) : (
          <Link
            to={targetUrl}
            onClick={onNavigateMobile}
            className="flex-1 truncate py-0.5"
          >
            {label}
          </Link>
        )}
      </div>

      {children.length > 0 && expanded && (
        <div className="space-y-0.5">
          {children.map((child) => (
            <SidebarPageTree
              key={child.pageSlug}
              page={child}
              allPages={allPages}
              categorySlug={categorySlug}
              isTelugu={isTelugu}
              currentPath={currentPath}
              onNavigateMobile={onNavigateMobile}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function NotionSidebar({ isOpen, onClose, onToggleDesktop }) {
  const { currentUser, userProfile, isCategoryPermitted, isPagePermitted } = useAuth();
  const { isTelugu } = useLanguage();
  const { portalStructure } = usePortal();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();

  const [expandedCats, setExpandedCats] = useState({});

  const isAdmin =
    (userProfile?.role === 'admin' || userProfile?.role === 'ADMIN') &&
    (String(currentUser?.uid || userProfile?.uid || '').toLowerCase() === 'surya11008' ||
      currentUser?.email === 'surya11008@sni.org.in' ||
      currentUser?.email === 'admin@sni.org.in' ||
      userProfile?.email === 'surya11008@sni.org.in' ||
      userProfile?.email === 'admin@sni.org.in');

  const visibleCategories = (portalStructure || []).filter(isCategoryPermitted);

  const toggleCat = (slug) => {
    setExpandedCats((prev) => ({
      ...prev,
      [slug]: prev[slug] === undefined ? false : !prev[slug],
    }));
  };

  const openSearch = () => {
    window.dispatchEvent(new CustomEvent('sni-open-search'));
  };

  const handleMobileClose = () => {
    if (window.innerWidth < 1024 && onClose) {
      onClose();
    }
  };

  const apps = [
    { name: 'Star Galaxy', url: 'https://star.sni.org.in', external: true, icon: Award },
    { name: 'Eva Portal', url: 'https://eva.sni.org.in', external: true, icon: ClipboardCheck },
    { name: 'Gospel Diary', url: '/diary.html', external: false, icon: BookOpen },
    { name: 'Videos Library', url: '/videos.html', external: false, icon: Video },
  ];

  if (!currentUser) return null;

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/35 z-40 lg:hidden backdrop-blur-[1px]"
        />
      )}

      {/* Notion Sidebar Panel */}
      <aside
        aria-label="Workspace Sidebar"
        className={`fixed lg:sticky top-0 left-0 z-50 lg:z-30 h-screen shrink-0 transition-all duration-200 border-r select-none flex flex-col justify-between overflow-hidden ${
          isDark
            ? 'bg-[#202020] border-white/10 text-slate-200'
            : 'bg-[#FBFBFA] border-[#E9E9E7] text-[#37352F]'
        } ${
          isOpen
            ? 'w-[252px] translate-x-0'
            : 'w-[252px] -translate-x-full lg:w-0 lg:border-r-0 lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col flex-1 min-h-0">
          {/* 1. Workspace Header Row */}
          <div className="h-11 px-3 flex items-center justify-between gap-2 shrink-0">
            <Link
              to="/"
              onClick={handleMobileClose}
              className="flex items-center gap-2 px-1.5 py-1 rounded-md hover:bg-[rgba(55,53,47,0.06)] transition min-w-0"
            >
              <img
                src="/logo.png"
                alt="SNI"
                className="w-5 h-5 object-contain shrink-0 rounded"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/Images/sni-logo.png';
                }}
              />
              <span className="text-[13.5px] font-bold tracking-tight truncate">
                SNI Workspace
              </span>
            </Link>

            <div className="flex items-center gap-0.5 shrink-0">
              <Link
                to="/notes"
                onClick={handleMobileClose}
                title="New Notion Note"
                className="p-1.5 rounded-md text-[#787774] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F] transition"
              >
                <SquarePen className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={onToggleDesktop}
                title="Collapse sidebar"
                className="hidden lg:flex p-1.5 rounded-md text-[#787774] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F] transition cursor-pointer"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                title="Close menu"
                className="lg:hidden p-1.5 rounded-md text-[#787774] hover:bg-[rgba(55,53,47,0.06)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 2. Quick Actions (Search, Home, My Notes, Admin) */}
          <div className="px-2 pb-2 space-y-0.5 shrink-0">
            <button
              type="button"
              onClick={openSearch}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[13px] font-medium text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F] transition cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Search className="w-4 h-4 text-[#787774]" />
                <span>{isTelugu ? 'వెతకండి' : 'Search'}</span>
              </span>
              <kbd className="text-[10px] font-mono text-[#9B9A97] px-1 rounded border border-[#E9E9E7]">
                ⌘K
              </kbd>
            </button>

            <Link
              to="/"
              onClick={handleMobileClose}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] font-medium transition ${
                location.pathname === '/'
                  ? 'bg-[rgba(55,53,47,0.08)] text-[#37352F] font-semibold'
                  : 'text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F]'
              }`}
            >
              <HomeIcon className="w-4 h-4 text-[#787774]" />
              <span>{isTelugu ? 'హోమ్' : 'Home'}</span>
            </Link>

            <Link
              to="/notes"
              onClick={handleMobileClose}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] font-medium transition ${
                location.pathname === '/notes'
                  ? 'bg-[rgba(55,53,47,0.08)] text-[#37352F] font-semibold'
                  : 'text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F]'
              }`}
            >
              <FileText className="w-4 h-4 text-[#787774]" />
              <span>{isTelugu ? 'నా నోషన్ నోట్స్' : 'My Notion Notes'}</span>
            </Link>
          </div>

          {/* 3. Scrollable Teamspaces Tree (Live Categories -> Pages -> Subpages) */}
          <div className="flex-1 overflow-y-auto px-2 py-2 space-y-4">
            <div>
              <div className="px-2.5 pb-1 text-[11px] font-semibold text-[#9B9A97] tracking-wide">
                {isTelugu ? 'టీమ్‌స్పేస్ విభాగాలు' : 'Teamspaces'}
              </div>
              <div className="space-y-0.5">
                {visibleCategories.map((cat) => {
                  const catTitle = isTelugu ? cat.titleTe || cat.titleEn : cat.titleEn || cat.titleTe;
                  const allowedPages = (cat.pages || []).filter((p) =>
                    typeof isPagePermitted === 'function' ? isPagePermitted(cat.categorySlug, p) : true
                  );
                  const rootPages = allowedPages.filter((p) => !p.parentPageSlug);
                  const catUrl =
                    cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`;
                  const routeInCategory =
                    location.pathname.startsWith(`/category/${cat.categorySlug}`) ||
                    location.pathname.startsWith(`/page/${cat.categorySlug}`);
                  const isExpanded =
                    expandedCats[cat.categorySlug] !== undefined
                      ? expandedCats[cat.categorySlug]
                      : routeInCategory;

                  return (
                    <div key={cat.categorySlug}>
                      <div
                        className={`group flex items-center gap-1 pr-2 py-1 rounded-md text-[13px] transition ${
                          location.pathname === catUrl
                            ? 'bg-[rgba(55,53,47,0.08)] font-semibold text-[#37352F]'
                            : 'text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.05)] hover:text-[#37352F]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleCat(cat.categorySlug)}
                          className="w-5 h-5 rounded flex items-center justify-center text-[#9B9A97] hover:bg-[rgba(55,53,47,0.08)] shrink-0 cursor-pointer"
                          aria-label={`Toggle ${catTitle}`}
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <PortalIcon name={cat.iconName || 'Folder'} className="w-3.5 h-3.5 text-[#787774] shrink-0" />

                        <Link
                          to={catUrl}
                          onClick={handleMobileClose}
                          className="flex-1 truncate py-0.5 ml-1 font-medium"
                        >
                          {catTitle}
                        </Link>
                      </div>

                      {isExpanded && rootPages.length > 0 && (
                        <div className="space-y-0.5 mt-0.5">
                          {rootPages.map((rp) => (
                            <SidebarPageTree
                              key={rp.pageSlug}
                              page={rp}
                              allPages={allowedPages}
                              categorySlug={cat.categorySlug}
                              isTelugu={isTelugu}
                              currentPath={location.pathname}
                              onNavigateMobile={handleMobileClose}
                              depth={1}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4. Connected Ecosystem Apps */}
            <div>
              <div className="px-2.5 pb-1 text-[11px] font-semibold text-[#9B9A97] tracking-wide">
                {isTelugu ? 'అనుసంధానిత యాప్‌లు' : 'Connected Apps'}
              </div>
              <div className="space-y-0.5">
                {apps.map((app) => {
                  const IconComp = app.icon;
                  if (app.external) {
                    return (
                      <button
                        key={app.name}
                        type="button"
                        onClick={() => launchEcosystemApp(app.url, currentUser, userProfile)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-1 rounded-md text-[13px] text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F] transition cursor-pointer text-left"
                      >
                        <IconComp className="w-3.5 h-3.5 text-[#787774] shrink-0" />
                        <span className="truncate">{app.name}</span>
                      </button>
                    );
                  }
                  return (
                    <a
                      key={app.name}
                      href={app.url}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1 rounded-md text-[13px] text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F] transition"
                    >
                      <IconComp className="w-3.5 h-3.5 text-[#787774] shrink-0" />
                      <span className="truncate">{app.name}</span>
                    </a>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* 5. Bottom Sidebar Footer: Admin + Theme Toggle */}
        <div className={`px-2 py-2.5 border-t space-y-1 shrink-0 ${isDark ? 'border-white/10' : 'border-[#E9E9E7]'}`}>
          {isAdmin && (
            <Link
              to="/admin"
              onClick={handleMobileClose}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] font-medium transition ${
                location.pathname === '/admin'
                  ? 'bg-[rgba(55,53,47,0.08)] font-semibold'
                  : 'text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.06)]'
              }`}
            >
              <Shield className="w-4 h-4 text-[#2383E2]" />
              <span>Admin Panel</span>
            </Link>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[13px] font-medium text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.06)] transition cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#787774]" />}
              <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded border border-[#E9E9E7] text-[#9B9A97]">
              {isDark ? 'Dark' : 'Light'}
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
