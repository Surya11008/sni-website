import { useState, useEffect, useRef, useMemo, lazy, Suspense } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth, isAdminAccount } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import { useLongPressReorder } from '../hooks/useLongPressReorder';
import useAutoHideOnScroll from '../hooks/useAutoHideOnScroll';
import { launchEcosystemApp } from '../utils/sso';
import { ECOSYSTEM_APPS } from '../config/ecosystemApps';
import PortalIcon from './PortalIcon';
import InstallAppModal, { usePwaInstall } from './InstallAppModal';
const TeluguFontModal = lazy(() => import('./TeluguFontModal'));
const LoaderStyleModal = lazy(() => import('./LoaderStyleModal'));
import {
  getSavedLoaderId,
  setSavedLoaderId,
  getLoaderById,
} from '../utils/loaderStyles';
import {
  getSavedTeluguFontPref,
  getTeluguFontById,
  applyGlobalTeluguFont,
} from '../utils/teluguFonts';
import {
  Download,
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
  Type,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Search,
  LayoutGrid,
  Pause,
  Play,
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
  const navigate = useNavigate();
  const pageTitle = isTelugu ? page.titleTe || page.titleEn : page.titleEn || page.titleTe;

  const childPages = allPages.filter(
    (p) => (p.parentPageSlug || '').toLowerCase() === (page.pageSlug || '').toLowerCase()
  );
  const hasChildren = childPages.length > 0;

  const handleNavClick = (e, url) => {
    e.preventDefault();
    if (onNavigate) onNavigate();
    navigate(url);
  };

  return (
    <div
      className="flex flex-col"
      onMouseEnter={() => {
        const hasFineHover =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches;
        if (hasFineHover && hasChildren) setIsExpanded(true);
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

export default function Navbar() {
  const {
    currentUser,
    userProfile,
    isAdmin: authIsAdmin,
    updateUserPassword,
    logout,
    isCategoryPermitted,
    isPagePermitted,
    isServicePermitted,
  } = useAuth();
  const { t, isTelugu } = useLanguage();
  const { portalStructure, saveCategoryOrder, getSubpages, pageContents } = usePortal();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [mobileExpandedCat, setMobileExpandedCat] = useState(null);

  // WATV-style Popovers: Whole Service + Search + User Menu
  const [wholeServiceOpen, setWholeServiceOpen] = useState(false);
  const [wholeServiceSearch, setWholeServiceSearch] = useState('');
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const { isStandalone, triggerInstall } = usePwaInstall();
  const scrollHidden = useAutoHideOnScroll({ threshold: 10, topOffset: 48 });

  // Telugu Font & Style Preference (User Account Settings)
  const [teluguFontModalOpen, setTeluguFontModalOpen] = useState(false);
  const [teluguFontPref, setTeluguFontPref] = useState(() => getSavedTeluguFontPref());

  // Sync saved Firestore Telugu font preference when user profile loads
  useEffect(() => {
    const pref = userProfile?.teluguFontPref;
    if (pref?.fontId) {
      setTeluguFontPref({ fontId: pref.fontId, styleId: pref.styleId || 'regular' });
      applyGlobalTeluguFont(pref.fontId, pref.styleId || 'regular', true);
    }
  }, [userProfile?.teluguFontPref]);

  // Keep label synced if changed from another tab/component
  useEffect(() => {
    const onChanged = (ev) => {
      if (ev?.detail?.fontId) {
        setTeluguFontPref({ fontId: ev.detail.fontId, styleId: ev.detail.styleId || 'regular' });
      }
    };
    window.addEventListener('sni-telugu-font-changed', onChanged);
    return () => window.removeEventListener('sni-telugu-font-changed', onChanged);
  }, []);

  const handleSaveTeluguFontPref = async (fontId, styleId) => {
    setTeluguFontPref({ fontId, styleId });
    if (currentUser?.uid) {
      try {
        await updateDoc(doc(db, 'users', currentUser.uid), {
          teluguFontPref: { fontId, styleId },
        });
      } catch (err) {
        console.warn('Could not sync teluguFontPref to Firestore:', err);
      }
    }
  };

  // Loading Animation Style Preference (50 styles — User Account Settings)
  const [loaderModalOpen, setLoaderModalOpen] = useState(false);
  const [loaderStyleId, setLoaderStyleId] = useState(() => getSavedLoaderId());

  useEffect(() => {
    if (userProfile?.loaderStyleId) {
      setLoaderStyleId(userProfile.loaderStyleId);
      setSavedLoaderId(userProfile.loaderStyleId);
    }
  }, [userProfile?.loaderStyleId]);

  useEffect(() => {
    const onChanged = (ev) => {
      if (ev?.detail) setLoaderStyleId(ev.detail);
    };
    window.addEventListener('sni-loader-style-changed', onChanged);
    return () => window.removeEventListener('sni-loader-style-changed', onChanged);
  }, []);

  const handleSaveLoaderStyle = async (nextId) => {
    const valid = setSavedLoaderId(nextId);
    setLoaderStyleId(valid);
    if (currentUser?.uid) {
      try {
        await updateDoc(doc(db, 'users', currentUser.uid), {
          loaderStyleId: valid,
        });
      } catch (err) {
        console.warn('Could not sync loaderStyleId to Firestore:', err);
      }
    }
  };

  const handleInstallAppClick = () => triggerInstall(() => setInstallModalOpen(true));

  // Change Password Modal states
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [adminPendingCount, setAdminPendingCount] = useState(0);

  const effectiveAdmin = Boolean(authIsAdmin) || userProfile?.role === 'admin' || userProfile?.role === 'ADMIN';

  useEffect(() => {
    if (!currentUser || !effectiveAdmin) {
      setAdminPendingCount(0);
      return;
    }
    let usersDocs = new Map();
    let pendingDocs = new Map();
    const recompute = () => {
      const merged = new Map(usersDocs);
      pendingDocs.forEach((p, id) => {
        const ex = merged.get(id) || {};
        merged.set(id, { ...ex, ...p, status: ex.status === 'approved' ? 'approved' : (p.status || 'pending') });
      });
      let count = 0;
      merged.forEach((u, id) => {
        if (isAdminAccount({ id, email: u.email }, u)) return;
        const st = u.status || '';
        const approved = st === 'approved' || u.role === 'ADMIN' || u.role === 'admin' || u.role === 'OS' || u.role === '(D) OS';
        if (approved || st === 'revoked' || st === 'rejected') return;
        count += 1;
      });
      setAdminPendingCount(count);
    };

    const u1 = onSnapshot(collection(db, 'users'), (snap) => {
      usersDocs = new Map();
      snap.forEach((d) => usersDocs.set(d.id, { id: d.id, ...d.data() }));
      recompute();
    }, () => {});
    const u2 = onSnapshot(collection(db, 'pending_registrations'), (snap) => {
      pendingDocs = new Map();
      snap.forEach((d) => pendingDocs.set(d.id, { id: d.id, ...d.data() }));
      recompute();
    }, () => {});

    return () => { u1(); u2(); };
  }, [currentUser, effectiveAdmin]);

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
      if (e.key === 'Escape') {
        setWholeServiceOpen(false);
        setSearchModalOpen(false);
        setUserMenuOpen(false);
        setActiveDropdown(null);
      }
    }
    document.addEventListener('click', handleClickOutside);
    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleClickOutside);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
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
    navigate(url);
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

  const isAdmin = Boolean(authIsAdmin) || userProfile?.role === 'admin' || userProfile?.role === 'ADMIN';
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

  // Live Search index across all permitted categories, pages, and published page_contents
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
    // Live published articles/sermons/posts from page_contents
    for (const item of pageContents || []) {
      if (results.length >= 15) break;
      const itemTitle = item.title || item.titleEn || item.titleTe || '';
      const itemDesc = (item.desc || item.content || '').replace(/<[^>]*>/g, ' ').trim();
      const catSlug = item.categorySlug || 'worship';
      const pgSlug = item.pageSlug || 'sermons';
      const allowed =
        (typeof isCategoryPermitted === 'function' ? isCategoryPermitted(catSlug) : true) &&
        (typeof isPagePermitted === 'function' ? isPagePermitted(catSlug, pgSlug) : true);
      if (!allowed) continue;
      if (itemTitle.toLowerCase().includes(q) || itemDesc.toLowerCase().includes(q)) {
        results.push({
          type: `${catSlug} / ${pgSlug}`,
          title: itemTitle,
          subtitle: itemDesc.slice(0, 90),
          url: `/content/${item.id}`,
          external: false,
          iconName: 'FileText',
        });
      }
    }
    return results.slice(0, 15);
  }, [searchQuery, visibleCategories, pageContents, isTelugu, isCategoryPermitted, isPagePermitted]);

  const ecosystemServices = useMemo(
    () =>
      ECOSYSTEM_APPS.filter((app) =>
        typeof isServicePermitted === 'function' ? isServicePermitted(app.slug) : true
      ).map((app) => ({
        name: app.name,
        url: `/app/${app.slug}`,
        icon: app.icon,
        color: app.color,
        fullBleed: Boolean(app.fullBleed),
        external: false,
      })),
    [isServicePermitted]
  );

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

  const shouldHideHeader =
    scrollHidden &&
    !mobileMenuOpen &&
    !wholeServiceOpen &&
    !searchModalOpen &&
    !userMenuOpen &&
    !activeDropdown;

  return (
    <header
      className={`sticky top-0 z-50 font-sans shadow-xs transition-transform duration-300 ease-out will-change-transform ${
        shouldHideHeader ? '-translate-y-full' : 'translate-y-0'
      }`}
    >
      {/* ================================================================ */}
      {/* TIER 1: WHITE UTILITY HEADER (Brand Left | Whole Service & Search)*/}
      {/* ================================================================ */}
      <div className="bg-white border-b border-slate-200/90">
        <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-10">
          <div className="flex items-center justify-between min-h-11 py-1 gap-2 sm:gap-3">
            {/* Left Brand */}
            <Link
              to="/"
              onClick={(e) => handleNavClick(e, '/')}
              className="flex items-center gap-2 group shrink-0 cursor-pointer"
            >
              <img
                src="/logo.png"
                alt="SNI"
                className="w-6 h-6 object-contain"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/Images/sni-logo.png';
                }}
              />
              <span className="text-[15px] font-black tracking-tight text-slate-950">
                SNI
              </span>
            </Link>

            {/* Right Utility Controls */}
            <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
              {/* Whole Service Dropdown Trigger + Popover Card */}
              <div className="relative" ref={wholeServiceRef}>
                <button
                  type="button"
                  onClick={() => {
                    setWholeServiceOpen((prev) => !prev);
                    setUserMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition cursor-pointer"
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span className="sm:hidden">Services</span>
                  <span className="hidden sm:inline">Whole Service</span>
                  <ChevronDown
                    className={`w-3 h-3 text-slate-400 transition-transform ${
                      wholeServiceOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* WATV-Style White Multi-Column Whole Service Mega-Menu */}
                {wholeServiceOpen && (
                  <div className="fixed inset-x-2 sm:inset-x-4 md:inset-x-auto md:right-6 top-12 sm:top-13 md:w-[min(940px,calc(100vw-32px))] max-h-[calc(100dvh-64px)] flex flex-col rounded-2xl overflow-hidden shadow-[0_24px_60px_rgba(15,41,74,0.22)] border border-slate-200 z-50 animate-in fade-in zoom-in-95 duration-150 bg-[#F8FAFC]">
                    {/* Top Search & Header Row */}
                    <div className="bg-white px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-slate-200 shrink-0">
                      <div className="relative flex-1 w-full sm:max-w-sm">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={wholeServiceSearch}
                          onChange={(e) => setWholeServiceSearch(e.target.value)}
                          placeholder={isTelugu ? 'అన్ని పేజీలు & సర్వీసులలో వెతకండి...' : 'Search all pages, subpages & services...'}
                          className="w-full pl-8 pr-3 py-2 sm:py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-base sm:text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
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
                          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                          title="Close"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Multi-Section Formatted All-Pages & Services Directory */}
                    <div className="p-3.5 sm:p-5 flex-1 overflow-y-auto space-y-5">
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
                              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                                {wholeServiceTree.apps.map((svc) => {
                                  const IconComp = svc.icon;
                                  return (
                                    <button
                                      key={`${svc.name}-${svc.url}`}
                                      type="button"
                                      onClick={() => {
                                        setWholeServiceOpen(false);
                                        launchEcosystemApp(svc.url, currentUser, userProfile, navigate);
                                      }}
                                      className="flex items-center gap-2 p-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/80 hover:border-slate-300 shadow-2xs text-left transition cursor-pointer group"
                                    >
                                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${svc.color}`}>
                                        <IconComp className={svc.fullBleed ? 'w-6 h-6' : 'w-3.5 h-3.5'} />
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

              {/* Install SNI App Button (Visible on Phone & Desktop when not already installed) */}
              {!isStandalone && (
                <button
                  type="button"
                  onClick={handleInstallAppClick}
                  className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-1 rounded-full bg-[#0F294A] hover:bg-[#173B6B] text-white text-[11px] font-bold transition shadow-2xs cursor-pointer"
                  aria-label="Install SNI App"
                  title={isTelugu ? 'ఫోన్‌లో యాప్‌లా ఇన్‌స్టాల్ చేయండి' : 'Install SNI as an App'}
                >
                  <Download className="w-3.5 h-3.5 text-[#F4B942] shrink-0" />
                  <span className="sm:hidden">{isTelugu ? 'యాప్' : 'Install'}</span>
                  <span className="hidden sm:inline">{isTelugu ? 'యాప్ ఇన్‌స్టాల్' : 'Install App'}</span>
                </button>
              )}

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
                  to={adminPendingCount > 0 ? '/admin?tab=users&pending=1' : '/admin'}
                  onClick={(e) => handleNavClick(e, adminPendingCount > 0 ? '/admin?tab=users&pending=1' : '/admin')}
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-[11px] font-bold transition cursor-pointer"
                >
                  <Shield className="w-3 h-3 text-amber-700" />
                  <span>{t('navAdmin')}</span>
                  {adminPendingCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[9px] font-black font-mono animate-pulse">
                      {adminPendingCount}
                    </span>
                  )}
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
                        <button
                          onClick={() => {
                            setUserMenuOpen(false);
                            setTeluguFontModalOpen(true);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-950 hover:bg-slate-100 rounded-lg transition text-left cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Type className="w-4 h-4 text-[#C59B27] shrink-0" />
                            <span className="truncate">Telugu Font</span>
                          </span>
                          <span className="text-[10px] font-bold text-[#0F294A] bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded truncate max-w-[92px]">
                            {getTeluguFontById(teluguFontPref.fontId).name}
                          </span>
                        </button>

                        <button
                          onClick={() => {
                            setUserMenuOpen(false);
                            setLoaderModalOpen(true);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-950 hover:bg-slate-100 rounded-lg transition text-left cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Sparkles className="w-4 h-4 text-[#C59B27] shrink-0" />
                            <span className="truncate">Loading Style</span>
                          </span>
                          <span className="text-[10px] font-bold text-[#0F294A] bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded truncate max-w-[92px]">
                            {getLoaderById(loaderStyleId).name}
                          </span>
                        </button>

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
      {/* TIER 2: DARK CHARCOAL NAVIGATION BAR (WATV Style)                */}
      {/* ================================================================ */}
      <div className="hidden xl:block bg-[#1B1D20] text-white border-b border-white/10">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 flex items-center justify-between h-11 gap-4">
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
                    isDraggingThis ? 'opacity-60 scale-95 ring-2 ring-amber-400/80 rounded-md cursor-grabbing' : 'cursor-pointer'
                  }`}
                  onMouseEnter={() => {
                    const hasFineHover =
                      typeof window !== 'undefined' &&
                      window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches;
                    if (hasFineHover && draggingCatIdx === null) {
                      setActiveDropdown(cat.categorySlug);
                    }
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
                    className={`inline-flex items-center gap-1 px-3.5 h-full text-[13px] font-semibold whitespace-nowrap transition-colors border-b-2 touch-manipulation ${
                      isOpen || isCategoryActive
                        ? 'text-white border-white bg-white/8'
                        : 'text-slate-300 border-transparent hover:text-white hover:bg-white/5'
                    } ${isTelugu ? 'font-telugu' : ''}`}
                  >
                    <span>{catTitle}</span>
                    {isLast && <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />}
                  </Link>

                  {/* Category Hover Dropdown */}
                  {isOpen && (
                    <div className="absolute top-full left-0 pt-1.5 w-[290px] z-50 animate-in fade-in zoom-in-95 duration-150">
                      <div className="absolute -top-2 inset-x-0 h-3 bg-transparent" />
                      <div className="bg-white rounded-xl shadow-2xl border border-slate-200/95 p-2 text-slate-800">
                        <Link
                          to={cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`}
                          onClick={(e) =>
                            handleNavClick(
                              e,
                              cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`
                            )
                          }
                          className="flex items-center justify-between px-2.5 py-2 mb-1.5 border-b border-slate-100 hover:bg-slate-50 rounded-lg group"
                        >
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-md bg-[#1B1D20] text-white flex items-center justify-center">
                              <PortalIcon name={cat.iconName} className="w-3.5 h-3.5" />
                            </div>
                            <span
                              className={`text-xs font-bold text-slate-900 truncate ${
                                isTelugu ? 'font-telugu' : ''
                              }`}
                            >
                              {catTitle}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold text-slate-600 group-hover:text-slate-950 flex items-center gap-0.5">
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
                              onNavigate={() => setActiveDropdown(null)}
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
        </div>
      </div>

      {/* ================================================================ */}
      {/* MOBILE DRAWER MENU                                               */}
      {/* ================================================================ */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-slate-200 bg-white px-3 sm:px-5 pt-3 pb-6 space-y-3 shadow-xl max-h-[calc(100dvh-52px)] overflow-y-auto">
          {!isStandalone && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleInstallAppClick();
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#071B3B] to-[#173B6B] text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#F4B942]" />
              <span>{isTelugu ? 'SNI యాప్‌ని ఫోన్‌లో ఇన్‌స్టాల్ చేయండి' : 'Install SNI App on Your Phone'}</span>
            </button>
          )}

          {/* Mobile & Tablet Quick Options Grid (always accessible < 1280px) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setSearchModalOpen(true);
              }}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <Search className="w-4 h-4 text-slate-600 shrink-0" />
              <span className="truncate">{isTelugu ? 'వెతకండి' : 'Search'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setWholeServiceOpen(true);
              }}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="truncate">Whole Service</span>
            </button>

            {currentUser && isAdmin && (
              <Link
                to={adminPendingCount > 0 ? '/admin?tab=users&pending=1' : '/admin'}
                onClick={(e) => handleNavClick(e, adminPendingCount > 0 ? '/admin?tab=users&pending=1' : '/admin')}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-bold text-amber-900"
              >
                <Shield className="w-4 h-4 text-amber-700 shrink-0" />
                <span className="truncate">{t('navAdmin')}</span>
                {adminPendingCount > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black font-mono">
                    {adminPendingCount}
                  </span>
                )}
              </Link>
            )}
          </div>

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
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-start justify-center pt-12 sm:pt-20 p-3 sm:p-4"
          onClick={() => setSearchModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-xl max-h-[calc(100dvh-4rem)] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 shrink-0">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isTelugu ? 'విభాగాలు & పేజీలను వెతకండి...' : 'What would you like to know? Search categories & pages...'}
                className="flex-1 text-base sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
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
                          navigate(res.url);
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
      <InstallAppModal
        isOpen={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
      />
      {teluguFontModalOpen && (
        <Suspense fallback={null}>
          <TeluguFontModal
            open={teluguFontModalOpen}
            onClose={() => {
              setTeluguFontModalOpen(false);
              // Re-apply last saved preference if user cancelled
              const saved = getSavedTeluguFontPref();
              setTeluguFontPref(saved);
              applyGlobalTeluguFont(saved.fontId, saved.styleId, false);
            }}
            selectedFontId={teluguFontPref.fontId}
            selectedStyleId={teluguFontPref.styleId}
            onSelectSave={handleSaveTeluguFontPref}
          />
        </Suspense>
      )}
      {loaderModalOpen && (
        <Suspense fallback={null}>
          <LoaderStyleModal
            open={loaderModalOpen}
            onClose={() => setLoaderModalOpen(false)}
            selectedLoaderId={loaderStyleId}
            onSelectSave={handleSaveLoaderStyle}
          />
        </Suspense>
      )}
    </header>
  );
}
