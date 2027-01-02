import { useState, useMemo, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { X, ChevronRight, ArrowRight, ExternalLink, Home as HomeIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import PortalIcon from './PortalIcon';
import useAutoHideOnScroll from '../hooks/useAutoHideOnScroll';

/**
 * MobileBottomNav
 * App-style bottom tab bar + slide-up pages list sheet for Phone & Tablet (< 1280px).
 * Displays all header categories as bottom tabs; tapping a tab opens a clean,
 * one-tap list of all pages and nested subpages in that category.
 */
export default function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser, isCategoryPermitted, isPagePermitted } = useAuth();
  const { isTelugu } = useLanguage();
  const { portalStructure, getSubpages } = usePortal();

  const [openCategorySlug, setOpenCategorySlug] = useState(null);
  const scrollHidden = useAutoHideOnScroll({ threshold: 10, topOffset: 48 });

  // Close sheet automatically on route change or Escape
  useEffect(() => {
    setOpenCategorySlug(null);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpenCategorySlug(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleCategories = useMemo(
    () => (portalStructure || []).filter(isCategoryPermitted),
    [portalStructure, isCategoryPermitted]
  );

  // Detect active category & active page slug from URL
  const { activeCatSlug, activePageSlug } = useMemo(() => {
    const path = (location.pathname || '/').toLowerCase();
    if (path === '/' || path === '/home') {
      return { activeCatSlug: 'home', activePageSlug: '' };
    }
    const parts = path.split('/').filter(Boolean);
    if ((parts[0] === 'category' || parts[0] === 'home') && parts[1] && parts.length === 2) {
      return { activeCatSlug: parts[1], activePageSlug: '' };
    }
    if ((parts[0] === 'page' || parts[0] === 'home') && parts[1] && parts[2]) {
      return { activeCatSlug: parts[1], activePageSlug: parts[2] };
    }
    return { activeCatSlug: '', activePageSlug: '' };
  }, [location.pathname]);

  const activeSheetCategory = useMemo(
    () => visibleCategories.find((c) => c.categorySlug === openCategorySlug) || null,
    [visibleCategories, openCategorySlug]
  );

  // Build hierarchical root pages + nested subpages for the currently open category sheet
  const sheetPageTree = useMemo(() => {
    if (!activeSheetCategory) return [];
    const catSlug = activeSheetCategory.categorySlug;
    const allAllowed = (activeSheetCategory.pages || []).filter((p) =>
      typeof isPagePermitted === 'function' ? isPagePermitted(catSlug, p) : true
    );
    const rootPages = allAllowed.filter((p) => !p.parentPageSlug);

    const collectDescendants = (parentSlug, depth = 1, visited = new Set()) => {
      const children = getSubpages
        ? getSubpages(catSlug, parentSlug).filter((p) =>
            typeof isPagePermitted === 'function' ? isPagePermitted(catSlug, p) : true
          )
        : allAllowed.filter(
            (p) => (p.parentPageSlug || '').toLowerCase() === (parentSlug || '').toLowerCase()
          );

      const flat = [];
      for (const child of children) {
        const low = (child.pageSlug || '').toLowerCase();
        if (!low || visited.has(low)) continue;
        const nextVisited = new Set(visited);
        nextVisited.add(low);
        flat.push({ ...child, depth });
        flat.push(...collectDescendants(child.pageSlug, depth + 1, nextVisited));
      }
      return flat;
    };

    return rootPages.map((rp) => ({
      ...rp,
      subItems: collectDescendants(rp.pageSlug, 1, new Set([(rp.pageSlug || '').toLowerCase()])),
    }));
  }, [activeSheetCategory, isPagePermitted, getSubpages]);

  // Only show when user is signed in and has visible categories
  if (!currentUser || visibleCategories.length === 0) return null;

  const navigateTo = (url, isExternal = false) => {
    setOpenCategorySlug(null);
    if (isExternal) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      navigate(url);
    }
  };

  const handleTabTap = (cat) => {
    const slug = (cat.categorySlug || '').toLowerCase();
    const targetUrl = slug === 'home' ? '/' : `/category/${cat.categorySlug}`;

    // Single tap on Home always navigates directly home when coming from another page
    if (slug === 'home' && activeCatSlug !== 'home') {
      navigateTo('/');
      return;
    }

    // If this tab's pages list sheet is already open, tapping it again navigates to the tab's main page
    if (openCategorySlug === cat.categorySlug) {
      navigateTo(targetUrl);
      return;
    }

    setOpenCategorySlug(cat.categorySlug);
  };

  return (
    <>
      {/* ================================================================= */}
      {/* SLIDE-UP APP PAGES LIST SHEET (Phone & Tablet < 1280px)           */}
      {/* ================================================================= */}
      {activeSheetCategory && (
        <div
          className="fixed inset-0 z-40 xl:hidden bg-slate-950/45 backdrop-blur-xs flex flex-col justify-end animate-in fade-in duration-150"
          onClick={() => setOpenCategorySlug(null)}
        >
          <div
            className="bg-white rounded-t-3xl shadow-[0_-16px_48px_rgba(15,41,74,0.25)] border-t border-slate-200 max-h-[75dvh] flex flex-col mb-[62px] pb-[env(safe-area-inset-bottom)] animate-in slide-in-from-bottom-4 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div className="flex justify-center pt-2.5 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-slate-300" />
            </div>

            {/* Sheet Header */}
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#0F294A] text-white flex items-center justify-center shrink-0 shadow-xs">
                  <PortalIcon name={activeSheetCategory.iconName || 'Folder'} className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className={`text-sm font-black text-slate-900 truncate ${isTelugu ? 'font-telugu' : ''}`}>
                    {isTelugu
                      ? activeSheetCategory.titleTe || activeSheetCategory.titleEn
                      : activeSheetCategory.titleEn || activeSheetCategory.titleTe}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isTelugu ? 'పేజీని ఎంచుకోండి' : `Select a page (${sheetPageTree.length})`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    navigateTo(
                      activeSheetCategory.categorySlug === 'home'
                        ? '/'
                        : `/category/${activeSheetCategory.categorySlug}`
                    )
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-[#0F294A] text-[#0F294A] hover:text-white text-[11px] font-bold transition cursor-pointer"
                >
                  {activeSheetCategory.categorySlug === 'home' ? (
                    <>
                      <HomeIcon className="w-3 h-3" />
                      <span>{isTelugu ? 'హోమ్' : 'Go Home'}</span>
                    </>
                  ) : (
                    <>
                      <span>{isTelugu ? 'అన్నీ చూడండి' : 'View All'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setOpenCategorySlug(null)}
                  className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                  aria-label="Close pages list"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Clean Tappable Pages & Subpages List */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
              {sheetPageTree.length === 0 ? (
                <p className="text-center py-8 text-xs text-slate-500">
                  {isTelugu ? 'ఈ విభాగంలో పేజీలు లేవు.' : 'No pages available in this section.'}
                </p>
              ) : (
                sheetPageTree.map((page) => {
                  const pageTitle =
                    page.title ||
                    (isTelugu ? page.titleTe || page.titleEn : page.titleEn || page.titleTe) ||
                    page.pageSlug;
                  const pageDesc = isTelugu ? page.descTe || page.descEn : page.descEn || page.descTe;
                  const isCurrentPage =
                    activePageSlug === (page.pageSlug || '').toLowerCase();
                  const pageUrl = page.externalUrl || `/page/${activeSheetCategory.categorySlug}/${page.pageSlug}`;

                  return (
                    <div
                      key={page.pageSlug}
                      className={`rounded-2xl border overflow-hidden transition ${
                        isCurrentPage
                          ? 'border-[#0F294A] bg-slate-50'
                          : 'border-slate-200/90 bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => navigateTo(pageUrl, Boolean(page.externalUrl))}
                        className="w-full flex items-center justify-between gap-3 px-3.5 py-3 text-left hover:bg-slate-50 active:bg-slate-100 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              isCurrentPage
                                ? 'bg-[#0F294A] text-white'
                                : 'bg-slate-100 text-[#0F294A]'
                            }`}
                          >
                            <PortalIcon name={page.iconName || 'FileText'} className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-[13.5px] font-bold text-slate-900 truncate ${
                                isTelugu ? 'font-telugu' : ''
                              }`}
                            >
                              {pageTitle}
                            </div>
                            {pageDesc && (
                              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                {pageDesc}
                              </div>
                            )}
                          </div>
                        </div>

                        {page.externalUrl ? (
                          <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </button>

                      {/* Nested Subpages displayed cleanly inside the same list card */}
                      {page.subItems && page.subItems.length > 0 && (
                        <div className="bg-slate-50/90 border-t border-slate-100 px-3 py-2 flex flex-wrap gap-1.5">
                          {page.subItems.map((sub) => {
                            const subTitle =
                              sub.title ||
                              (isTelugu ? sub.titleTe || sub.titleEn : sub.titleEn || sub.titleTe) ||
                              sub.pageSlug;
                            const isSubActive =
                              activePageSlug === (sub.pageSlug || '').toLowerCase();
                            const subUrl =
                              sub.externalUrl ||
                              `/page/${activeSheetCategory.categorySlug}/${sub.pageSlug}`;

                            return (
                              <button
                                key={sub.pageSlug}
                                type="button"
                                onClick={() => navigateTo(subUrl, Boolean(sub.externalUrl))}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                                  isSubActive
                                    ? 'bg-[#0F294A] text-white border-[#0F294A]'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                                }`}
                              >
                                <PortalIcon name={sub.iconName || 'FileText'} className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[180px]">{subTitle}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* FIXED BOTTOM APP TAB BAR (Phone & Tablet < 1280px)                */}
      {/* ================================================================= */}
      <nav
        aria-label="Mobile App Navigation"
        className={`fixed bottom-0 inset-x-0 z-50 xl:hidden bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-6px_24px_rgba(15,41,74,0.08)] pb-[env(safe-area-inset-bottom)] transition-transform duration-300 ease-out will-change-transform ${
          scrollHidden && !openCategorySlug ? 'translate-y-full' : 'translate-y-0'
        }`}
      >
        <div className="flex items-center justify-start sm:justify-around overflow-x-auto scrollbar-none px-1.5 py-1 gap-0.5">
          {visibleCategories.map((cat) => {
            const catTitle = isTelugu
              ? cat.titleTe || cat.titleEn
              : cat.titleEn || cat.titleTe;
            const isSheetOpen = openCategorySlug === cat.categorySlug;
            const isActive =
              isSheetOpen ||
              (activeCatSlug && activeCatSlug === (cat.categorySlug || '').toLowerCase());

            return (
              <button
                key={cat.categorySlug}
                type="button"
                onClick={() => handleTabTap(cat)}
                className={`relative flex flex-col items-center justify-center min-w-[64px] sm:min-w-[74px] px-2 py-1 rounded-xl transition cursor-pointer shrink-0 touch-manipulation select-none ${
                  isActive
                    ? 'text-[#0F294A]'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 w-6 h-0.5 rounded-full bg-[#0F294A]" />
                )}
                <div
                  className={`w-8 h-6 rounded-full flex items-center justify-center transition ${
                    isSheetOpen
                      ? 'bg-[#0F294A] text-white'
                      : isActive
                      ? 'bg-[#0F294A]/10 text-[#0F294A]'
                      : 'text-slate-500'
                  }`}
                >
                  <PortalIcon name={cat.iconName || 'Folder'} className="w-4 h-4" />
                </div>
                <span
                  className={`text-[10px] mt-0.5 whitespace-nowrap leading-tight ${
                    isActive ? 'font-extrabold' : 'font-semibold'
                  } ${isTelugu ? 'font-telugu' : ''}`}
                >
                  {catTitle}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
