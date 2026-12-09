import { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import { useTheme } from '../context/ThemeContext';
import { useLongPressReorder } from '../hooks/useLongPressReorder';
import { launchEcosystemApp } from '../utils/sso';
import PortalIcon from './PortalIcon';
import {
  LogIn,
  LogOut,
  Menu,
  X,
  Shield,
  ChevronDown,
  User,
  ArrowRight,
  ArrowUpRight,
  ExternalLink,
  Lock,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Search,
  LayoutGrid,
  Award,
  ClipboardCheck,
  BookOpen,
  Video,
  Sparkles,
  Globe,
  Pause,
  Play,
  FileText,
  PanelLeft,
  Moon,
  Sun,
} from 'lucide-react';

/**
 * Recursive Multi-Level Dropdown Item for Pages & Subpages
 */
function HierarchicalDropdownItem({
  page,
  allPages,
  categorySlug,
  isTelugu,
  onNavigate,
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const pageTitle = isTelugu ? page.titleTe || page.titleEn : page.titleEn || page.titleTe;

  const childPages = allPages.filter(
    (p) => (p.parentPageSlug || '').toLowerCase() === (page.pageSlug || '').toLowerCase()
  );
  const hasChildren = childPages.length > 0;

  const handleNavClick = (e, url) => {
    e.preventDefault();
    if (onNavigate) onNavigate();
    window.location.href = url;
  };

  return (
    <div
      className="flex flex-col"
      onMouseEnter={() => {
        if (hasChildren) setIsExpanded(true);
      }}
      onMouseLeave={() => {
        setIsExpanded(false);
      }}
    >
      <div className="flex items-center justify-between rounded-lg hover:bg-slate-100/90 group text-xs font-medium transition-colors">
        {page.externalUrl ? (
          <a
            href={page.externalUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => {
              setTimeout(() => {
                if (onNavigate) onNavigate();
              }, 0);
            }}
            className="flex items-center gap-2 px-2 py-1.5 flex-1 min-w-0 text-slate-700 hover:text-slate-950"
          >
            <div className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <PortalIcon name={page.iconName} className="w-3 h-3" />
            </div>
            <span className={`truncate flex-1 ${isTelugu ? 'font-telugu' : ''}`}>{pageTitle}</span>
            <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-slate-700 shrink-0" />
          </a>
        ) : (
          <Link
            to={`/page/${categorySlug}/${page.pageSlug}`}
            onClick={(e) => handleNavClick(e, `/page/${categorySlug}/${page.pageSlug}`)}
            className="flex items-center gap-2 px-2 py-1.5 flex-1 min-w-0 text-slate-700 hover:text-slate-950"
          >
            <div className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 group-hover:bg-[#1B1D20] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
              <PortalIcon name={page.iconName} className="w-3 h-3" />
            </div>
            <span className={`truncate flex-1 ${isTelugu ? 'font-telugu' : ''}`}>{pageTitle}</span>
          </Link>
        )}

        {hasChildren && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsExpanded((prev) => !prev);
            }}
            className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-md transition-colors mr-1 cursor-pointer flex items-center gap-0.5 text-[10px] font-bold"
            title={`${isExpanded ? 'Collapse' : 'Expand'} subpages (${childPages.length})`}
          >
            <span className="text-[9px] text-slate-700 bg-slate-200/70 px-1 rounded-sm">
              {childPages.length}
            </span>
            <ChevronDown
              className={`w-3 h-3 transition-transform duration-200 ${
                isExpanded ? 'rotate-180 text-slate-900' : ''
              }`}
            />
          </button>
        )}
      </div>

      {hasChildren && isExpanded && (
        <div className="pl-3.5 pr-1 py-1 my-0.5 border-l-2 border-slate-300 bg-slate-50 rounded-r-lg space-y-0.5 animate-in fade-in duration-150">
          {childPages.map((child) => (
            <HierarchicalDropdownItem
              key={child.pageSlug}
              page={child}
              allPages={allPages}
              categorySlug={categorySlug}
              isTelugu={isTelugu}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function Navbar({ sidebarOpen = true, onToggleSidebar }) {
  const {
    currentUser,
    userProfile,
    updateUserPassword,
    logout,
    isCategoryPermitted,
    isPagePermitted,
  } = useAuth();
  const { t, isTelugu, toggleLanguage } = useLanguage();
  const { portalStructure, saveCategoryOrder, getSubpages } = usePortal();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [mobileExpandedCat, setMobileExpandedCat] = useState(null);

  // WATV-style Popovers: Whole Service + Search + User Menu
  const [wholeServiceOpen, setWholeServiceOpen] = useState(false);
  const [wholeServiceSearch, setWholeServiceSearch] = useState('');
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  // Change Password Modal states
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const dropdownRef = useRef(null);
  const userMenuRef = useRef(null);
  const wholeServiceRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    setActiveDropdown(null);
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
    setWholeServiceOpen(false);
    setSearchModalOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setActiveDropdown(null);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
      if (wholeServiceRef.current && !wholeServiceRef.current.contains(event.target)) {
        setWholeServiceOpen(false);
      }
    }
    function handleResize() {
      if (window.innerWidth >= 1280) {
        setMobileMenuOpen(false);
      }
    }
    function handleKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape') {
        setWholeServiceOpen(false);
        setSearchModalOpen(false);
        setUserMenuOpen(false);
        setActiveDropdown(null);
      }
    }
    function handleOpenSearchEvent() {
      setSearchModalOpen(true);
    }
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('sni-open-search', handleOpenSearchEvent);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('sni-open-search', handleOpenSearchEvent);
    };
  }, []);

  useEffect(() => {
    if (searchModalOpen && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [searchModalOpen]);

  const handleNavClick = (e, url) => {
    if (e && e.preventDefault) e.preventDefault();
    setActiveDropdown(null);
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
    setWholeServiceOpen(false);
    setSearchModalOpen(false);
    window.location.href = url;
  };

  const handleLogout = async () => {
    try {
      setUserMenuOpen(false);
      await logout();
      window.location.href = '/signin';
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (!newPassword || newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    try {
      setPasswordLoading(true);
      await updateUserPassword(newPassword);
      setPasswordSuccess('Password successfully updated!');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setPasswordModalOpen(false);
        setPasswordSuccess('');
      }, 1500);
    } catch (err) {
      console.error('Password update failed:', err);
      setPasswordError(err.message || 'Failed to update password. Please re-login and try again.');
    } finally {
      setPasswordLoading(false);
    }
  };

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'ADMIN';
  const visibleCategories = portalStructure.filter(isCategoryPermitted);

  const {
    containerRef: catNavContainerRef,
    list: localCategories,
    draggingIdx: draggingCatIdx,
    getItemProps: getCatItemProps,
  } = useLongPressReorder({
    items: visibleCategories,
    enabled: isAdmin,
    onReorder: (newList) => {
      if (saveCategoryOrder) saveCategoryOrder(newList);
    },
  });

  // Search index across all permitted categories and pages
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results = [];
    for (const cat of visibleCategories) {
      const catTitle = isTelugu ? cat.titleTe || cat.titleEn : cat.titleEn || cat.titleTe;
      if (catTitle.toLowerCase().includes(q) || (cat.categorySlug || '').toLowerCase().includes(q)) {
        results.push({
          type: 'Category',
          title: catTitle,
          subtitle: isTelugu ? cat.descriptionTe : cat.descriptionEn,
          url: cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`,
          iconName: cat.iconName,
        });
      }
      const pages = (cat.pages || []).filter((p) =>
        typeof isPagePermitted === 'function' ? isPagePermitted(cat.categorySlug, p) : true
      );
      for (const p of pages) {
        const pTitle = isTelugu ? p.titleTe || p.titleEn : p.titleEn || p.titleTe;
        if (pTitle.toLowerCase().includes(q) || (p.pageSlug || '').toLowerCase().includes(q)) {
          results.push({
            type: catTitle,
            title: pTitle,
            subtitle: isTelugu ? p.descTe : p.descEn,
            url: p.externalUrl || `/page/${cat.categorySlug}/${p.pageSlug}`,
            external: Boolean(p.externalUrl),
            iconName: p.iconName,
          });
        }
      }
    }
    return results.slice(0, 10);
  }, [searchQuery, visibleCategories, isTelugu, isPagePermitted]);

  const ecosystemServices = useMemo(() => [
    {
      name: 'Star Galaxy',
      url: 'https://star.sni.org.in',
      icon: Sparkles,
      color: 'text-amber-600 bg-amber-50',
      external: true,
    },
    {
      name: 'Eva Portal',
      url: 'https://eva.sni.org.in',
      icon: Award,
      color: 'text-indigo-600 bg-indigo-50',
      external: true,
    },
    {
      name: 'Evaluation',
      url: '/evaluation/',
      icon: ClipboardCheck,
      color: 'text-emerald-600 bg-emerald-50',
      external: false,
    },
    {
      name: 'Gospel Diary',
      url: '/diary.html',
      icon: BookOpen,
      color: 'text-sky-600 bg-sky-50',
      external: false,
    },
    {
      name: 'Videos Library',
      url: '/videos.html',
      icon: Video,
      color: 'text-rose-600 bg-rose-50',
      external: false,
    },
    {
      name: 'Word Search',
      url: '/wordsearch.html',
      icon: Search,
      color: 'text-violet-600 bg-violet-50',
      external: false,
    },
  ], []);

  const wholeServiceTree = useMemo(() => {
    const q = wholeServiceSearch.trim().toLowerCase();

    const filteredApps = !q
      ? ecosystemServices
      : ecosystemServices.filter((s) => s.name.toLowerCase().includes(q));

    const getOrderedChildren = (catSlug, parentSlug, pool) => {
      if (getSubpages) {
        return getSubpages(catSlug, parentSlug).filter((p) =>
          typeof isPagePermitted === 'function' ? isPagePermitted(catSlug, p) : true
        );
      }
      return pool.filter(
        (p) => (p.parentPageSlug || '').toLowerCase() === (parentSlug || '').toLowerCase()
      );
    };

    const buildNode = (catSlug, page, pool, visited = new Set()) => {
      if (!page?.pageSlug) return null;
      const low = page.pageSlug.toLowerCase();
      if (visited.has(low)) return null;
      const nextVisited = new Set(visited);
      nextVisited.add(low);

      const title = page.title || (isTelugu ? page.titleTe || page.titleEn : page.titleEn || page.titleTe) || page.pageSlug;
      const rawChildren = getOrderedChildren(catSlug, page.pageSlug, pool);
      const childNodes = rawChildren
        .map((c) => buildNode(catSlug, c, pool, nextVisited))
        .filter(Boolean);

      const selfMatches =
        !q ||
        title.toLowerCase().includes(q) ||
        low.includes(q);

      if (!selfMatches && childNodes.length === 0) return null;

      return {
        pageSlug: page.pageSlug,
        title,
        externalUrl: page.externalUrl || null,
        url: page.externalUrl || `/page/${catSlug}/${page.pageSlug}`,
        iconName: page.iconName || 'FileText',
        children: childNodes,
      };
    };

    const countNodes = (nodes) =>
      nodes.reduce((sum, n) => sum + 1 + countNodes(n.children || []), 0);

    let totalPageCount = 0;
    const categoryGroups = [];

    for (const cat of visibleCategories) {
      const catTitle = isTelugu ? cat.titleTe || cat.titleEn : cat.titleEn || cat.titleTe;
      const catAllowedPages = (cat.pages || []).filter((p) =>
        typeof isPagePermitted === 'function' ? isPagePermitted(cat.categorySlug, p) : true
      );
      const rootPages = catAllowedPages.filter((p) => !p.parentPageSlug);
      const treeNodes = rootPages
        .map((rp) => buildNode(cat.categorySlug, rp, catAllowedPages))
        .filter(Boolean);

      const catMatches =
        !q ||
        catTitle.toLowerCase().includes(q) ||
        (cat.categorySlug || '').toLowerCase().includes(q);

      if (!catMatches && treeNodes.length === 0) continue;

      // If category itself matched search with 0 narrowed nodes, show all its root pages
      const finalNodes =
        treeNodes.length === 0 && catMatches && q
          ? rootPages.map((rp) => buildNode(cat.categorySlug, { ...rp }, catAllowedPages)).filter(Boolean)
          : treeNodes;

      totalPageCount += 1 + countNodes(treeNodes);
      categoryGroups.push({
        categorySlug: cat.categorySlug,
        title: catTitle,
        iconName: cat.iconName || 'Folder',
        url: cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`,
        pages: finalNodes.length > 0 ? finalNodes : rootPages.map((rp) => ({
          pageSlug: rp.pageSlug,
          title: rp.title || (isTelugu ? rp.titleTe || rp.titleEn : rp.titleEn || rp.titleTe),
          externalUrl: rp.externalUrl || null,
          url: rp.externalUrl || `/page/${cat.categorySlug}/${rp.pageSlug}`,
          iconName: rp.iconName || 'FileText',
          children: [],
        })),
      });
    }

    return {
      apps: filteredApps,
      categories: categoryGroups,
      totalCount: filteredApps.length + totalPageCount,
    };
  }, [wholeServiceSearch, ecosystemServices, visibleCategories, getSubpages, isPagePermitted, isTelugu]);

  // Build clean live Notion breadcrumbs from current route
  const breadcrumbs = useMemo(() => {
    const parts = location.pathname.split('/').filter(Boolean);
    const items = [{ label: 'SNI Home', to: '/' }];
    if (parts.length === 0) return items;

    if (parts[0] === 'notes') {
      items.push({ label: 'My Notion Notes', to: '/notes' });
      return items;
    }
    if (parts[0] === 'admin') {
      items.push({ label: 'Admin Panel', to: '/admin' });
      return items;
    }
    if (parts[0] === 'category' && parts[1]) {
      const cat = (portalStructure || []).find((c) => c.categorySlug === parts[1]);
      items.push({
        label: cat ? (isTelugu ? cat.titleTe || cat.titleEn : cat.titleEn) : parts[1],
        to: `/category/${parts[1]}`,
      });
      return items;
    }
    if ((parts[0] === 'page' || parts[0].toLowerCase() === 'home') && parts[1]) {
      const cat = (portalStructure || []).find(
        (c) => (c.categorySlug || '').toLowerCase() === parts[1].toLowerCase()
      );
      if (cat) {
        items.push({
          label: isTelugu ? cat.titleTe || cat.titleEn : cat.titleEn,
          to: cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`,
        });
        if (parts[2]) {
          const pg = (cat.pages || []).find(
            (p) => (p.pageSlug || '').toLowerCase() === parts[2].toLowerCase()
          );
          items.push({
            label: pg ? (isTelugu ? pg.titleTe || pg.titleEn : pg.titleEn) : parts[2],
            to: `/page/${cat.categorySlug}/${parts[2]}`,
          });
        }
      }
    }
    return items;
  }, [location.pathname, portalStructure, isTelugu]);

  return (
    <header className="sticky top-0 z-40 font-sans">
      {/* ================================================================ */}
      {/* NOTION TOP BREADCRUMB HEADER (44px clean hairline chrome)       */}
      {/* ================================================================ */}
      <div className="bg-white border-b border-[#E9E9E7]">
        <div className="w-full px-3 sm:px-5">
          <div className="flex items-center justify-between h-11 gap-3">
            {/* Left Sidebar Toggle + Live Notion Breadcrumbs */}
            <div className="flex items-center gap-1.5 min-w-0">
              {currentUser && onToggleSidebar && (
                <button
                  type="button"
                  onClick={onToggleSidebar}
                  className="p-1.5 rounded-md text-[#787774] hover:text-[#37352F] hover:bg-[rgba(55,53,47,0.06)] transition cursor-pointer shrink-0"
                  title={sidebarOpen ? 'Hide Sidebar' : 'Open Sidebar'}
                  aria-label="Toggle workspace sidebar"
                >
                  <PanelLeft className="w-4 h-4" />
                </button>
              )}

              <nav className="flex items-center gap-1 text-[13px] min-w-0 overflow-hidden" aria-label="Breadcrumb">
                {breadcrumbs.map((bc, idx) => {
                  const isLast = idx === breadcrumbs.length - 1;
                  return (
                    <div key={`${bc.to}-${idx}`} className="flex items-center gap-1 min-w-0">
                      {idx > 0 && <span className="text-[#9B9A97] text-xs px-0.5">/</span>}
                      <Link
                        to={bc.to}
                        onClick={(e) => handleNavClick(e, bc.to)}
                        className={`px-1.5 py-0.5 rounded truncate max-w-[140px] sm:max-w-[220px] transition ${
                          isLast
                            ? 'font-semibold text-[#37352F]'
                            : 'text-[#787774] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F]'
                        }`}
                      >
                        {idx === 0 && (
                          <img
                            src="/logo.png"
                            alt=""
                            className="w-4 h-4 object-contain inline-block mr-1.5 -mt-0.5"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = '/Images/sni-logo.png';
                            }}
                          />
                        )}
                        <span>{bc.label}</span>
                      </Link>
                    </div>
                  );
                })}
              </nav>
            </div>

            {/* Right Notion Utility Controls */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleLanguage}
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[#5F5E5B] hover:text-[#37352F] hover:bg-[rgba(55,53,47,0.06)] transition cursor-pointer"
                title="Switch Language"
              >
                <Globe className="w-3.5 h-3.5 text-[#787774]" />
                <span>{isTelugu ? 'తెలుగు' : 'EN'}</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="p-1.5 rounded-md text-[#787774] hover:text-[#37352F] hover:bg-[rgba(55,53,47,0.06)] transition cursor-pointer"
                title={isDark ? 'Switch to Notion Light Mode' : 'Switch to Notion Dark Mode'}
                aria-label="Toggle workspace theme"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>

              {/* Whole Service Directory Trigger */}
              <div className="relative" ref={wholeServiceRef}>
                <button
                  type="button"
                  onClick={() => {
                    setWholeServiceOpen((prev) => !prev);
                    setUserMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition cursor-pointer"
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
                  <span className="hidden sm:inline">Whole Service</span>
                  <ChevronDown
                    className={`w-3 h-3 text-slate-400 transition-transform ${
                      wholeServiceOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* WATV-Style White Multi-Column Whole Service Mega-Menu */}
                {wholeServiceOpen && (
                  <div className="fixed sm:absolute right-2 sm:right-0 top-12 sm:top-full sm:mt-2 w-[calc(100vw-16px)] sm:w-[740px] md:w-[860px] lg:w-[960px] max-w-[96vw] rounded-2xl overflow-hidden shadow-[0_24px_60px_rgba(15,41,74,0.22)] border border-slate-200 z-50 animate-in fade-in zoom-in-95 duration-150 bg-[#F8FAFC]">
                    {/* Top Search & Header Row */}
                    <div className="bg-white px-4 py-3 flex items-center justify-between gap-3 border-b border-slate-200">
                      <div className="relative flex-1 max-w-sm">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={wholeServiceSearch}
                          onChange={(e) => setWholeServiceSearch(e.target.value)}
                          placeholder={isTelugu ? 'అన్ని పేజీలు & సర్వీసులలో వెతకండి...' : 'Search all pages, subpages & services...'}
                          className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                          <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Whole Service</span>
                          <span className="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                            {wholeServiceTree.totalCount}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setWholeServiceOpen(false)}
                          className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                          title="Close"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Multi-Section Formatted All-Pages & Services Directory */}
                    <div className="p-4 sm:p-5 max-h-[72vh] overflow-y-auto space-y-5">
                      {wholeServiceTree.apps.length === 0 && wholeServiceTree.categories.length === 0 ? (
                        <p className="text-center py-10 text-xs text-slate-500">
                          No matching pages or services found.
                        </p>
                      ) : (
                        <>
                          {/* 1. SNI Ecosystem Apps & Portals */}
                          {wholeServiceTree.apps.length > 0 && (
                            <div>
                              <div className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider mb-2.5 px-0.5">
                                {isTelugu ? 'SNI పోర్టల్స్ & టూల్స్' : 'Services & Portals'}
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                                {wholeServiceTree.apps.map((svc) => {
                                  const IconComp = svc.icon;
                                  return (
                                    <button
                                      key={`${svc.name}-${svc.url}`}
                                      type="button"
                                      onClick={() => {
                                        setWholeServiceOpen(false);
                                        launchEcosystemApp(svc.url, currentUser, userProfile);
                                      }}
                                      className="flex items-center gap-2 p-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/80 hover:border-slate-300 shadow-2xs text-left transition cursor-pointer group"
                                    >
                                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${svc.color}`}>
                                        <IconComp className="w-3.5 h-3.5" />
                                      </div>
                                      <span className="text-[11.5px] font-semibold text-slate-800 group-hover:text-slate-950 truncate flex-1">
                                        {svc.name}
                                      </span>
                                      {svc.external && (
                                        <ArrowUpRight className="w-3 h-3 text-slate-400 shrink-0" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 2. Formatted Category & Multi-Level Page Directory */}
                          {wholeServiceTree.categories.length > 0 && (
                            <div>
                              <div className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider mb-2.5 px-0.5">
                                {isTelugu ? 'అన్ని విభాగాలు & పేజీలు' : 'All Categories & Pages'}
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 items-start">
                                {wholeServiceTree.categories.map((cat) => {
                                  const renderTreeNodes = (nodes, depth = 0) => (
                                    <ul className={depth === 0 ? 'space-y-1.5' : 'mt-1 pl-2.5 ml-1 border-l border-slate-200 space-y-1'}>
                                      {nodes.map((node) => (
                                        <li key={node.pageSlug}>
                                          {node.externalUrl ? (
                                            <a
                                              href={node.externalUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              onClick={() => setWholeServiceOpen(false)}
                                              className={`inline-flex items-center gap-1 hover:text-[#0F294A] hover:underline transition leading-snug ${
                                                depth === 0
                                                  ? 'text-xs font-semibold text-slate-800'
                                                  : depth === 1
                                                  ? 'text-[11.5px] font-medium text-slate-600'
                                                  : 'text-[11px] text-slate-500'
                                              }`}
                                            >
                                              <span>{node.title}</span>
                                              <ExternalLink className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                                            </a>
                                          ) : (
                                            <Link
                                              to={node.url}
                                              onClick={(e) => handleNavClick(e, node.url)}
                                              className={`inline-block hover:text-[#0F294A] hover:underline transition leading-snug ${
                                                depth === 0
                                                  ? 'text-xs font-semibold text-slate-800'
                                                  : depth === 1
                                                  ? 'text-[11.5px] font-medium text-slate-600'
                                                  : 'text-[11px] text-slate-500'
                                              }`}
                                            >
                                              {node.title}
                                            </Link>
                                          )}
                                          {node.children && node.children.length > 0 && renderTreeNodes(node.children, depth + 1)}
                                        </li>
                                      ))}
                                    </ul>
                                  );

                                  return (
                                    <div
                                      key={cat.categorySlug}
                                      className="rounded-xl bg-white border border-slate-200/90 p-3.5 shadow-2xs space-y-2.5"
                                    >
                                      <Link
                                        to={cat.url}
                                        onClick={(e) => handleNavClick(e, cat.url)}
                                        className="flex items-center justify-between pb-2 border-b border-slate-100 group"
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <div className="w-6 h-6 rounded-md bg-slate-900 text-white flex items-center justify-center shrink-0">
                                            <PortalIcon name={cat.iconName} className="w-3.5 h-3.5" />
                                          </div>
                                          <span className="text-xs font-bold text-slate-900 group-hover:text-[#0F294A] truncate">
                                            {cat.title}
                                          </span>
                                        </div>
                                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 group-hover:translate-x-0.5 transition shrink-0" />
                                      </Link>

                                      {cat.pages.length > 0 ? (
                                        renderTreeNodes(cat.pages, 0)
                                      ) : (
                                        <p className="text-[11px] text-slate-400 italic">No subpages</p>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Search Trigger */}
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                className="p-1.5 rounded-md text-slate-600 hover:text-slate-950 hover:bg-slate-100 transition cursor-pointer"
                aria-label="Search portal"
                title="Search SNI"
              >
                <Search className="w-4 h-4" />
              </button>

              {/* Admin Panel Link */}
              {currentUser && isAdmin && (
                <Link
                  to="/admin"
                  onClick={(e) => handleNavClick(e, '/admin')}
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-[11px] font-bold transition cursor-pointer"
                >
                  <Shield className="w-3 h-3 text-amber-700" />
                  <span>{t('navAdmin')}</span>
                </Link>
              )}

              {/* User Profile Menu or Sign In */}
              {currentUser ? (
                <div className="relative" ref={userMenuRef}>
                  <button
                    onClick={() => {
                      setUserMenuOpen(!userMenuOpen);
                      setWholeServiceOpen(false);
                    }}
                    className="flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-full hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
                    title="User account settings"
                  >
                    <div className="w-5 h-5 rounded-full bg-[#1B1D20] text-white flex items-center justify-center font-bold text-[10px] uppercase">
                      {userProfile?.displayName ? (
                        userProfile.displayName.charAt(0)
                      ) : (
                        <User className="w-3 h-3" />
                      )}
                    </div>
                    <span className="hidden md:inline text-[11px] font-semibold text-slate-800 max-w-[90px] truncate">
                      {userProfile?.displayName || currentUser.email?.split('@')[0]}
                    </span>
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                  </button>

                  {userMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-2xl border border-slate-200 p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                      <div className="px-3 py-2 border-b border-slate-100">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {userProfile?.displayName || 'User'}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {currentUser.email}
                        </div>
                        <div className="mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 uppercase tracking-wider">
                          {userProfile?.role || 'Member'}
                        </div>
                      </div>

                      <div className="pt-1.5 space-y-1">
                        {isAdmin && (
                          <Link
                            to="/admin"
                            onClick={(e) => handleNavClick(e, '/admin')}
                            className="sm:hidden w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition"
                          >
                            <Shield className="w-4 h-4 text-amber-700" />
                            <span>{t('navAdmin')}</span>
                          </Link>
                        )}
                        <Link
                          to="/notes"
                          onClick={(e) => handleNavClick(e, '/notes')}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-950 hover:bg-slate-100 rounded-lg transition"
                        >
                          <FileText className="w-4 h-4 text-[#0F294A]" />
                          <span>My Notion Notes</span>
                        </Link>
                        <button
                          onClick={() => {
                            setUserMenuOpen(false);
                            setPasswordModalOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-950 hover:bg-slate-100 rounded-lg transition text-left cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4 text-slate-500" />
                          <span>Change Password</span>
                        </button>

                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg transition text-left cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 text-rose-500" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <a
                  href="/signin"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#1B1D20] hover:bg-slate-800 text-white text-[11px] font-bold transition"
                >
                  <LogIn className="w-3 h-3" />
                  <span>{t('navSignIn')}</span>
                </a>
              )}

              {/* Mobile Menu Hamburger */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="xl:hidden p-1.5 rounded-md text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition cursor-pointer"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* COLLAPSED-SIDEBAR QUICK NOTION CATEGORY TABS (Desktop Only)      */}
      {/* ================================================================ */}
      {!sidebarOpen && (
        <div className="hidden xl:block bg-white border-b border-[#E9E9E7] text-[#37352F]">
          <div className="w-full px-5 flex items-center justify-between h-10 gap-4">
            <nav
              ref={(el) => {
                dropdownRef.current = el;
                catNavContainerRef.current = el;
              }}
              className="flex items-center gap-1 h-full relative"
              onMouseLeave={() => setActiveDropdown(null)}
            >
              {localCategories.map((cat, idx) => {
                const catTitle = isTelugu ? cat.titleTe : cat.titleEn;
                const isOpen = activeDropdown === cat.categorySlug;
                const isCategoryActive =
                  location.pathname.startsWith(`/category/${cat.categorySlug}`) ||
                  location.pathname.startsWith(`/page/${cat.categorySlug}`) ||
                  location.pathname.toLowerCase().startsWith(`/home/${cat.categorySlug.toLowerCase()}`) ||
                  (cat.categorySlug === 'home' &&
                    (location.pathname === '/' || location.pathname.toLowerCase() === '/home'));
                const isDraggingThis = draggingCatIdx === idx;

                const catAllowedPages = (cat.pages || []).filter((page) =>
                  typeof isPagePermitted === 'function' ? isPagePermitted(cat.categorySlug, page) : true
                );
                const rootPages = catAllowedPages.filter((p) => !p.parentPageSlug);
                const isLast = idx === localCategories.length - 1;

                return (
                  <div
                    key={cat.categorySlug}
                    {...getCatItemProps(idx)}
                    className={`relative h-full flex items-center select-none transition-all duration-100 ${
                      isDraggingThis ? 'opacity-60 scale-95 ring-2 ring-[#2383E2] rounded-md cursor-grabbing' : 'cursor-pointer'
                    }`}
                    onMouseEnter={() => {
                      if (draggingCatIdx === null) setActiveDropdown(cat.categorySlug);
                    }}
                  >
                    <Link
                      to={cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`}
                      onClick={(e) =>
                        handleNavClick(
                          e,
                          cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`
                        )
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                        isOpen || isCategoryActive
                          ? 'bg-[rgba(55,53,47,0.08)] text-[#37352F] font-semibold'
                          : 'text-[#5F5E5B] hover:text-[#37352F] hover:bg-[rgba(55,53,47,0.05)]'
                      } ${isTelugu ? 'font-telugu' : ''}`}
                    >
                      <span>{catTitle}</span>
                      {isLast && <ArrowUpRight className="w-3 h-3 text-[#9B9A97]" />}
                    </Link>

                    {/* Category Hover Dropdown */}
                    {isOpen && (
                      <div className="absolute top-full left-0 pt-1.5 w-[290px] z-50 animate-in fade-in zoom-in-95 duration-150">
                        <div className="absolute -top-2 inset-x-0 h-3 bg-transparent" />
                        <div className="bg-white rounded-xl shadow-2xl border border-[#E9E9E7] p-2 text-[#37352F]">
                          <Link
                            to={cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`}
                            onClick={(e) =>
                              handleNavClick(
                                e,
                                cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`
                              )
                            }
                            className="flex items-center justify-between px-2.5 py-2 mb-1.5 border-b border-[#E9E9E7] hover:bg-[rgba(55,53,47,0.04)] rounded-lg group"
                          >
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-md bg-[#37352F] text-white flex items-center justify-center">
                                <PortalIcon name={cat.iconName} className="w-3.5 h-3.5" />
                              </div>
                              <span
                                className={`text-xs font-bold text-[#37352F] truncate ${
                                  isTelugu ? 'font-telugu' : ''
                                }`}
                              >
                                {catTitle}
                              </span>
                            </div>
                            <span className="text-[10px] font-bold text-[#787774] group-hover:text-[#37352F] flex items-center gap-0.5">
                              <span>All</span>
                              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                            </span>
                          </Link>

                          <div className="flex flex-col gap-0.5 max-h-[380px] overflow-y-auto pr-0.5">
                            {rootPages.map((page) => (
                              <HierarchicalDropdownItem
                                key={page.pageSlug}
                                page={page}
                                allPages={catAllowedPages}
                                categorySlug={cat.categorySlug}
                                isTelugu={isTelugu}
                                onNavigate={() => setTimeout(() => setActiveDropdown(null), 0)}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            <div className="flex items-center gap-3 text-xs font-medium text-[#787774] shrink-0">
              <Link
                to="/notes"
                onClick={(e) => handleNavClick(e, '/notes')}
                className="hover:text-[#37352F] transition whitespace-nowrap"
              >
                {isTelugu ? 'నోషన్ నోట్స్' : 'My Notes'}
              </Link>
              <a
                href="/videos.html"
                className="hover:text-[#37352F] transition whitespace-nowrap"
              >
                {isTelugu ? 'వీడియోలు' : 'Videos'}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* MOBILE DRAWER MENU                                               */}
      {/* ================================================================ */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-2.5 shadow-xl max-h-[85vh] overflow-y-auto">
          <div className="space-y-1.5">
            {localCategories.map((cat) => {
              const catTitle = isTelugu ? cat.titleTe : cat.titleEn;
              const isExpanded = mobileExpandedCat === cat.categorySlug;

              const catAllowedPages = (cat.pages || []).filter((page) =>
                typeof isPagePermitted === 'function' ? isPagePermitted(cat.categorySlug, page) : true
              );
              const rootPages = catAllowedPages.filter((p) => !p.parentPageSlug);

              return (
                <div
                  key={cat.categorySlug}
                  className="border border-slate-200 rounded-xl overflow-hidden bg-white"
                >
                  <div className="w-full flex items-center justify-between p-2.5 hover:bg-slate-50 text-left font-bold text-xs text-slate-800 transition">
                    <Link
                      to={cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`}
                      onClick={(e) =>
                        handleNavClick(
                          e,
                          cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`
                        )
                      }
                      className="flex items-center gap-2 flex-1 cursor-pointer"
                    >
                      <PortalIcon name={cat.iconName} className="w-4 h-4 text-slate-700" />
                      <span className={isTelugu ? 'font-telugu' : ''}>{catTitle}</span>
                    </Link>
                    <button
                      onClick={() =>
                        setMobileExpandedCat(isExpanded ? null : cat.categorySlug)
                      }
                      className="p-1.5 text-slate-400 hover:text-slate-900"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${
                          isExpanded ? 'rotate-180 text-slate-900' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="p-2 bg-slate-50 space-y-1 border-t border-slate-200">
                      {rootPages.map((page) => (
                        <HierarchicalDropdownItem
                          key={page.pageSlug}
                          page={page}
                          allPages={catAllowedPages}
                          categorySlug={cat.categorySlug}
                          isTelugu={isTelugu}
                          onNavigate={() => setMobileMenuOpen(false)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* QUICK PORTAL SEARCH MODAL                                        */}
      {/* ================================================================ */}
      {searchModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-24 p-4"
          onClick={() => setSearchModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isTelugu ? 'విభాగాలు & పేజీలను వెతకండి...' : 'What would you like to know? Search categories & pages...'}
                className="flex-1 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {!searchQuery.trim() ? (
                <div className="p-4 text-center space-y-3">
                  <p className="text-xs text-slate-500">Popular topics across SNI</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {['Worship', 'Sermons', 'Truth', 'Stars', 'Diary', 'Videos', 'Schedule'].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSearchQuery(tag)}
                        className="px-3 py-1 rounded-full bg-slate-100 hover:bg-[#1B1D20] text-slate-700 hover:text-white text-xs font-semibold transition cursor-pointer"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                </div>
              ) : searchResults.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No matching pages found for &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                <div className="space-y-1">
                  {searchResults.map((res, idx) => (
                    <button
                      key={`${res.url}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSearchModalOpen(false);
                        if (res.external) {
                          window.open(res.url, '_blank', 'noopener,noreferrer');
                        } else {
                          window.location.href = res.url;
                        }
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left transition cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 group-hover:bg-[#1B1D20] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                          <PortalIcon name={res.iconName || 'FileText'} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">{res.title}</div>
                          {res.subtitle && (
                            <div className="text-[11px] text-slate-500 truncate">{res.subtitle}</div>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md shrink-0">
                        {res.type}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* CHANGE PASSWORD MODAL                                            */}
      {/* ================================================================ */}
      {passwordModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => {
                setPasswordModalOpen(false);
                setPasswordError('');
                setPasswordSuccess('');
                setNewPassword('');
                setConfirmPassword('');
              }}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center border border-slate-200">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Change Password</h3>
                <p className="text-xs text-slate-500">Set a new secure password for your account</p>
              </div>
            </div>

            {passwordError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{passwordError}</span>
              </div>
            )}

            {passwordSuccess && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                <span>{passwordSuccess}</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password (min. 6 characters)"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs placeholder-slate-400 focus:outline-none focus:border-slate-900 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs placeholder-slate-400 focus:outline-none focus:border-slate-900 focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPasswordModalOpen(false);
                    setPasswordError('');
                    setPasswordSuccess('');
                    setNewPassword('');
                    setConfirmPassword('');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#1B1D20] hover:bg-slate-800 text-white transition shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {passwordLoading ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
