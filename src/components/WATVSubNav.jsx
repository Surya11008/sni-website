import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, GripVertical, ChevronRight, ChevronDown, Folder, FolderOpen } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal, applyOrdering } from '../context/PortalContext';
import { useLongPressReorder } from '../hooks/useLongPressReorder';
import AddSubpageModal from './common/AddSubpageModal';
import PortalIcon from './PortalIcon';

/**
 * WATVSubNav
 * Authentic multi-tier horizontal sub-navigation bar as seen on watv.org.
 *
 * Hierarchy:
 * - Tier 1: Main Category Root Pages (All | Orders | Prayers | Sermons | Sabbath School ...) + Add Page
 * - Tier 2: Subpages of active root page (SUBPAGES: Overview | 26-May | 26-Nov | 26-Sep ...) + Add Subpage
 * - Tier 3: Child pages of active subpage (CHILD PAGES: Overview | Lesson 1 | Lesson 2 ...) + Add Child Page
 *
 * Rearranging:
 * - All tiers support long-press (> 400ms) drag-and-drop to reorder for Admin.
 * - Changes are saved directly to Firestore and synchronized in real-time.
 */
export default function WATVSubNav({
  categorySlug = '',
  activePageSlug = '',
  className = '',
}) {
  const { isTelugu } = useLanguage();
  const { isPagePermitted, userProfile, currentUser } = useAuth();
  const {
    portalStructure,
    pageOrders,
    subpageOrders,
    savePageOrder,
    saveSubpageOrder,
    getPageBreadcrumbChain,
  } = usePortal();
  const navigate = useNavigate();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  // Use direct href navigation to guarantee page content updates on every click.
  // React Router SPA navigation was silently failing to trigger re-renders;
  // window.location.href forces a full page load which always works correctly.
  const handleItemClick = (e, url) => {
    e.preventDefault();
    window.location.href = url;
  };
  const [modalParentSlug, setModalParentSlug] = useState('');
  const [modalParentTitle, setModalParentTitle] = useState('');
  const [hoveredRootSlug, setHoveredRootSlug] = useState(null);
  const [hoveredTier2Slug, setHoveredTier2Slug] = useState(null);

  const isAdmin =
    userProfile?.role === 'admin' ||
    userProfile?.role === 'ADMIN' ||
    currentUser?.email === 'surya11008@sni.org.in' ||
    currentUser?.email === 'admin@sni.org.in' ||
    currentUser?.email?.startsWith('surya');

  const category = (portalStructure || []).find(
    (c) => (c.categorySlug || '').toLowerCase() === (categorySlug || '').toLowerCase()
  );

  const allowedPages = (category?.pages || []).filter((sp) =>
    typeof isPagePermitted === 'function' ? isPagePermitted(categorySlug, sp.pageSlug) : true
  );

  // Compute full ancestry chain of active page: [rootPage, subpage, subSubpage]
  const breadcrumbChain = useMemo(() => {
    if (!activePageSlug || activePageSlug === 'all') return [];
    return getPageBreadcrumbChain(categorySlug, activePageSlug);
  }, [categorySlug, activePageSlug, getPageBreadcrumbChain]);

  // Current active page object
  const currentPage = useMemo(() => {
    return allowedPages.find(
      (p) => (p.pageSlug || '').toLowerCase() === (activePageSlug || '').toLowerCase()
    );
  }, [allowedPages, activePageSlug]);

  // Active root page slug (Tier 1 active)
  const activeRootSlug = useMemo(() => {
    if (breadcrumbChain.length > 0) return breadcrumbChain[0].pageSlug;
    if (currentPage?.parentPageSlug) {
      // Walk up parents
      let curr = currentPage;
      const visited = new Set();
      while (curr?.parentPageSlug && !visited.has(curr.pageSlug)) {
        visited.add(curr.pageSlug);
        const parent = allowedPages.find(
          (p) => (p.pageSlug || '').toLowerCase() === curr.parentPageSlug.toLowerCase()
        );
        if (!parent) break;
        curr = parent;
      }
      return curr.pageSlug;
    }
    return activePageSlug;
  }, [breadcrumbChain, currentPage, allowedPages, activePageSlug]);

  // ─── TIER 1: Root pages (pages without parentPageSlug) ─────────────────────
  const rawRootPages = useMemo(() => {
    return allowedPages.filter((sp) => !sp.parentPageSlug);
  }, [allowedPages]);

  const orderedRootPages = useMemo(() => {
    const saved = pageOrders[categorySlug];
    return applyOrdering(rawRootPages, saved, 'pageSlug');
  }, [rawRootPages, pageOrders, categorySlug]);

  const {
    containerRef: rootContainerRef,
    list: rootPagesList,
    draggingIdx: draggingRootIdx,
    getItemProps: getRootItemProps,
    getHandleProps: getRootHandleProps,
  } = useLongPressReorder({
    items: orderedRootPages,
    enabled: isAdmin,
    onReorder: (newList) => {
      savePageOrder(categorySlug, newList);
    },
  });

  // ─── TIER 2: Subpages of the active root page ──────────────────────────────
  const tier2ParentSlug = useMemo(() => {
    if (breadcrumbChain.length >= 2) return breadcrumbChain[0].pageSlug;
    if (activeRootSlug && activeRootSlug !== 'all') return activeRootSlug;
    return null;
  }, [breadcrumbChain, activeRootSlug]);

  const rawTier2Subpages = useMemo(() => {
    if (!tier2ParentSlug) return [];
    return allowedPages.filter(
      (sp) => (sp.parentPageSlug || '').toLowerCase() === tier2ParentSlug.toLowerCase()
    );
  }, [allowedPages, tier2ParentSlug]);

  const orderedTier2Subpages = useMemo(() => {
    if (!tier2ParentSlug) return [];
    const key = `${categorySlug}__${tier2ParentSlug}`;
    const saved = subpageOrders[key] || (subpageOrders.subpageOrders && subpageOrders.subpageOrders[key]);
    return applyOrdering(rawTier2Subpages, saved, 'pageSlug');
  }, [rawTier2Subpages, subpageOrders, categorySlug, tier2ParentSlug]);

  const {
    containerRef: tier2ContainerRef,
    list: tier2List,
    draggingIdx: draggingTier2Idx,
    getItemProps: getTier2ItemProps,
    getHandleProps: getTier2HandleProps,
  } = useLongPressReorder({
    items: orderedTier2Subpages,
    enabled: isAdmin,
    onReorder: (newList) => {
      if (tier2ParentSlug) saveSubpageOrder(categorySlug, tier2ParentSlug, newList);
    },
  });

  // Active slug in Tier 2
  const activeTier2Slug = useMemo(() => {
    if (breadcrumbChain.length >= 2) return breadcrumbChain[1].pageSlug;
    if (currentPage && currentPage.parentPageSlug === tier2ParentSlug) {
      return currentPage.pageSlug;
    }
    return activePageSlug;
  }, [breadcrumbChain, currentPage, tier2ParentSlug, activePageSlug]);

  const showTier2Row =
    tier2List.length > 0 || (tier2ParentSlug && tier2ParentSlug !== 'all' && isAdmin);

  // ─── TIER 3: Child pages of the active subpage ─────────────────────────────
  const tier3ParentSlug = useMemo(() => {
    if (breadcrumbChain.length >= 3) return breadcrumbChain[1].pageSlug;
    // Or if currently active page is in tier 2 and has children
    if (activeTier2Slug && activeTier2Slug !== tier2ParentSlug) {
      const hasChildren = allowedPages.some(
        (sp) => (sp.parentPageSlug || '').toLowerCase() === activeTier2Slug.toLowerCase()
      );
      if (hasChildren) return activeTier2Slug;
    }
    return null;
  }, [breadcrumbChain, activeTier2Slug, tier2ParentSlug, allowedPages]);

  const rawTier3Subpages = useMemo(() => {
    if (!tier3ParentSlug) return [];
    return allowedPages.filter(
      (sp) => (sp.parentPageSlug || '').toLowerCase() === tier3ParentSlug.toLowerCase()
    );
  }, [allowedPages, tier3ParentSlug]);

  const orderedTier3Subpages = useMemo(() => {
    if (!tier3ParentSlug) return [];
    const key = `${categorySlug}__${tier3ParentSlug}`;
    const saved = subpageOrders[key] || (subpageOrders.subpageOrders && subpageOrders.subpageOrders[key]);
    return applyOrdering(rawTier3Subpages, saved, 'pageSlug');
  }, [rawTier3Subpages, subpageOrders, categorySlug, tier3ParentSlug]);

  const {
    containerRef: tier3ContainerRef,
    list: tier3List,
    draggingIdx: draggingTier3Idx,
    getItemProps: getTier3ItemProps,
    getHandleProps: getTier3HandleProps,
  } = useLongPressReorder({
    items: orderedTier3Subpages,
    enabled: isAdmin,
    onReorder: (newList) => {
      if (tier3ParentSlug) saveSubpageOrder(categorySlug, tier3ParentSlug, newList);
    },
  });

  const activeTier3Slug = useMemo(() => {
    if (breadcrumbChain.length >= 3) return breadcrumbChain[2].pageSlug;
    if (currentPage && currentPage.parentPageSlug === tier3ParentSlug) {
      return currentPage.pageSlug;
    }
    return activePageSlug;
  }, [breadcrumbChain, currentPage, tier3ParentSlug, activePageSlug]);

  const showTier3Row =
    tier3List.length > 0 || (tier3ParentSlug && isAdmin);

  if (!category || allowedPages.length === 0) {
    return null;
  }

  const isAllActive = !activePageSlug || activePageSlug === 'all';

  return (
    <div className={`bg-white border-b border-slate-200/90 sticky top-[56px] sm:top-[64px] z-30 shadow-2xs font-sans ${className}`}>
      {/* ════════════════════════════════════════════════════════════════════
          TIER 1: Root / Parent Pages Bar
          ════════════════════════════════════════════════════════════════════ */}
      <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 md:px-8">
        <nav
          ref={rootContainerRef}
          className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto py-2 scrollbar-none text-xs sm:text-[13px] select-none"
        >
          {/* "All" Link */}
          <Link
            to={`/category/${categorySlug}`}
            onClick={(e) => handleItemClick(e, `/category/${categorySlug}`)}
            className={`px-3 py-1.5 whitespace-nowrap transition-all font-semibold rounded-md shrink-0 ${
              isAllActive
                ? 'text-[#071B3B] font-extrabold border-b-2 border-[#071B3B] bg-slate-100/60'
                : 'text-slate-600 hover:text-[#071B3B] hover:bg-slate-50'
            }`}
          >
            {isTelugu ? 'అన్ని' : 'All'}
          </Link>

          {/* Root Pages Links with Clean Native Click & Admin Drag Handle */}
          {rootPagesList.map((sp, idx) => {
            const isActive =
              (activePageSlug === sp.pageSlug || activeRootSlug === sp.pageSlug) && !isAllActive;
            const title = sp.title || (isTelugu ? sp.titleTe : sp.titleEn);
            const isDraggingThis = draggingRootIdx === idx;

            // Check if this root page has subpages
            const subpagesOfThisRoot = allowedPages.filter(
              (p) => (p.parentPageSlug || '').toLowerCase() === (sp.pageSlug || '').toLowerCase()
            );
            const hasSubpages = subpagesOfThisRoot.length > 0;
            const isHovered = hoveredRootSlug === sp.pageSlug;

            return (
              <div
                key={sp.pageSlug}
                {...getRootItemProps(idx)}
                onMouseEnter={() => {
                  if (hasSubpages) setHoveredRootSlug(sp.pageSlug);
                }}
                onMouseLeave={() => {
                  setHoveredRootSlug(null);
                }}
                className={`relative flex items-center shrink-0 rounded-md transition-all ${
                  isDraggingThis
                    ? 'opacity-50 scale-95 ring-2 ring-amber-400 bg-amber-50 z-20'
                    : ''
                }`}
              >
                {isAdmin && (
                  <button
                    type="button"
                    {...getRootHandleProps(idx)}
                    className="p-1 -mr-1.5 text-slate-300 hover:text-amber-600 hover:bg-slate-100 rounded cursor-grab active:cursor-grabbing transition shrink-0"
                    title="Drag to reorder"
                  >
                    <GripVertical className="w-3 h-3" />
                  </button>
                )}
                <Link
                  to={`/page/${categorySlug}/${sp.pageSlug}`}
                  onClick={(e) => handleItemClick(e, `/page/${categorySlug}/${sp.pageSlug}`)}
                  className={`px-3 py-1.5 whitespace-nowrap transition-all font-medium rounded-md flex items-center gap-1 cursor-pointer select-none ${
                    isActive
                      ? 'text-[#071B3B] font-extrabold border-b-2 border-[#071B3B] bg-slate-100/60 shadow-2xs'
                      : 'text-slate-600 hover:text-[#071B3B] hover:bg-slate-50'
                  }`}
                >
                  <span>{title}</span>
                  {hasSubpages && (
                    <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${isHovered ? 'rotate-180 text-amber-600' : ''}`} />
                  )}
                </Link>

                {/* Hover Flyout Dropdown for Subpages */}
                {hasSubpages && isHovered && (
                  <div
                    className="absolute top-full left-0 mt-1 min-w-[220px] max-w-[320px] z-50 animate-in fade-in zoom-in-95 duration-150"
                    onMouseEnter={() => setHoveredRootSlug(sp.pageSlug)}
                    onMouseLeave={() => setHoveredRootSlug(null)}
                  >
                    {/* Hover Bridge */}
                    <div className="absolute -top-2 inset-x-0 h-3 bg-transparent" />
                    <div className="bg-white rounded-2xl shadow-2xl border border-slate-200/95 p-2 text-slate-800">
                      {/* Header */}
                      <div className="flex items-center justify-between px-2.5 py-1.5 mb-1 border-b border-slate-100 bg-amber-50/70 rounded-xl">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <FolderOpen className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="text-[11px] font-black text-slate-800 truncate">
                            {title}
                          </span>
                        </div>
                        <Link
                          to={`/page/${categorySlug}/${sp.pageSlug}`}
                          onClick={(e) => handleItemClick(e, `/page/${categorySlug}/${sp.pageSlug}`)}
                          className="text-[10px] font-bold text-amber-800 hover:text-amber-950 underline shrink-0"
                        >
                          Overview
                        </Link>
                      </div>

                      {/* Subpages list */}
                      <div className="flex flex-col gap-0.5 max-h-[280px] overflow-y-auto pr-0.5">
                        {subpagesOfThisRoot.map((child) => {
                          const childTitle = child.title || (isTelugu ? child.titleTe : child.titleEn);
                          const grandChildren = allowedPages.filter(
                            (g) => (g.parentPageSlug || '').toLowerCase() === (child.pageSlug || '').toLowerCase()
                          );
                          return (
                            <Link
                              key={child.pageSlug}
                              to={`/page/${categorySlug}/${child.pageSlug}`}
                              onClick={(e) => handleItemClick(e, `/page/${categorySlug}/${child.pageSlug}`)}
                              className="flex items-center justify-between px-2.5 py-1.5 rounded-xl hover:bg-slate-100 text-xs font-semibold text-slate-700 hover:text-[#0F294A] transition-colors group"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-5 h-5 rounded-lg bg-slate-100 group-hover:bg-amber-100 text-slate-600 group-hover:text-amber-800 flex items-center justify-center shrink-0 transition-colors">
                                  <PortalIcon name={child.iconName || 'FileText'} className="w-3 h-3" />
                                </div>
                                <span className="truncate">{childTitle}</span>
                              </div>
                              {grandChildren.length > 0 && (
                                <span className="text-[9.5px] font-bold text-amber-700 bg-amber-100/70 px-1.5 py-0.5 rounded-md shrink-0">
                                  {grandChildren.length}
                                </span>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* In-place Quick + Add Page button for Admin */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setModalParentSlug('');
                setModalParentTitle('');
                setIsAddModalOpen(true);
              }}
              className="px-2.5 py-1 whitespace-nowrap text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-md border border-amber-300 transition flex items-center gap-1 shrink-0 ml-1 shadow-2xs cursor-pointer"
              title={`Add new page under ${category.titleEn || categorySlug}`}
            >
              <Plus className="w-3.5 h-3.5 stroke-[3] text-amber-600" />
              <span>+ Add Page</span>
            </button>
          )}
        </nav>
      </div>

      {/* ════════════════════════════════════════════════════════════════════
          TIER 2: Subpages of Active Root Page (SUBPAGES: Overview | 26-May ...)
          ════════════════════════════════════════════════════════════════════ */}
      {showTier2Row && (
        <div className="bg-slate-50/95 border-t border-slate-100 py-1.5 px-3 sm:px-6 md:px-8 select-none">
          <div
            ref={tier2ContainerRef}
            className="w-full max-w-[1440px] mx-auto flex items-center gap-1.5 overflow-x-auto scrollbar-none text-[12px]"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0 select-none">
              SUBPAGES:
            </span>

            {/* Overview tab (links directly to the parent root page) */}
            <Link
              to={`/page/${categorySlug}/${tier2ParentSlug}`}
              onClick={(e) => handleItemClick(e, `/page/${categorySlug}/${tier2ParentSlug}`)}
              className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap transition shrink-0 ${
                activePageSlug === tier2ParentSlug
                  ? 'bg-amber-100 text-amber-950 font-extrabold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              Overview
            </Link>

            {/* Subpages with Clean Native Click & Admin Drag Handle */}
            {tier2List.map((sp, idx) => {
              const isActive = activeTier2Slug === sp.pageSlug;
              const title = sp.title || (isTelugu ? sp.titleTe : sp.titleEn);
              const isDraggingThis = draggingTier2Idx === idx;

              // Check if this subpage has children
              const childrenOfThisSubpage = allowedPages.filter(
                (p) => (p.parentPageSlug || '').toLowerCase() === (sp.pageSlug || '').toLowerCase()
              );
              const hasChildren = childrenOfThisSubpage.length > 0;
              const isHoveredTier2 = hoveredTier2Slug === sp.pageSlug;

              return (
                <div
                  key={sp.pageSlug}
                  {...getTier2ItemProps(idx)}
                  onMouseEnter={() => {
                    if (hasChildren) setHoveredTier2Slug(sp.pageSlug);
                  }}
                  onMouseLeave={() => {
                    setHoveredTier2Slug(null);
                  }}
                  className={`relative flex items-center shrink-0 rounded-md transition-all ${
                    isDraggingThis
                      ? 'opacity-50 scale-95 ring-2 ring-amber-400 bg-amber-50 z-20'
                      : ''
                  }`}
                >
                  {isAdmin && (
                    <button
                      type="button"
                      {...getTier2HandleProps(idx)}
                      className="p-0.5 -mr-0.5 text-slate-300 hover:text-amber-600 hover:bg-slate-200/60 rounded cursor-grab active:cursor-grabbing transition shrink-0"
                      title="Drag to reorder"
                    >
                      <GripVertical className="w-2.5 h-2.5" />
                    </button>
                  )}
                  <Link
                    to={`/page/${categorySlug}/${sp.pageSlug}`}
                    onClick={(e) => handleItemClick(e, `/page/${categorySlug}/${sp.pageSlug}`)}
                    className={`px-2.5 py-1 rounded-md whitespace-nowrap font-medium transition flex items-center gap-1 cursor-pointer select-none ${
                      isActive
                        ? 'bg-amber-100 text-amber-950 font-bold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                  >
                    <span>{title}</span>
                    {hasChildren && (
                      <ChevronDown className={`w-2.5 h-2.5 text-slate-400 transition-transform ${isHoveredTier2 ? 'rotate-180 text-amber-600' : ''}`} />
                    )}
                  </Link>

                  {/* Hover Dropdown for Child Pages */}
                  {hasChildren && isHoveredTier2 && (
                    <div
                      className="absolute top-full left-0 mt-1 min-w-[200px] max-w-[280px] z-50 animate-in fade-in zoom-in-95 duration-150"
                      onMouseEnter={() => setHoveredTier2Slug(sp.pageSlug)}
                      onMouseLeave={() => setHoveredTier2Slug(null)}
                    >
                      {/* Hover Bridge */}
                      <div className="absolute -top-2 inset-x-0 h-3 bg-transparent" />
                      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200/95 p-2 text-slate-800">
                        <div className="flex items-center justify-between px-2.5 py-1 mb-1 border-b border-slate-100 bg-amber-50/70 rounded-xl">
                          <span className="text-[10.5px] font-black text-slate-800 truncate">
                            {title}
                          </span>
                          <span className="text-[9.5px] font-bold text-amber-700 bg-amber-100/80 px-1.5 py-0.2 rounded-md">
                            {childrenOfThisSubpage.length}
                          </span>
                        </div>
                        <div className="flex flex-col gap-0.5 max-h-[240px] overflow-y-auto pr-0.5">
                          {childrenOfThisSubpage.map((child) => {
                            const childTitle = child.title || (isTelugu ? child.titleTe : child.titleEn);
                            return (
                              <Link
                                key={child.pageSlug}
                                to={`/page/${categorySlug}/${child.pageSlug}`}
                                onClick={(e) => handleItemClick(e, `/page/${categorySlug}/${child.pageSlug}`)}
                                className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-slate-100 text-xs font-semibold text-slate-700 hover:text-[#0F294A] transition-colors"
                              >
                                <div className="w-4 h-4 rounded-md bg-amber-50 text-amber-800 flex items-center justify-center shrink-0">
                                  <PortalIcon name={child.iconName || 'FileText'} className="w-2.5 h-2.5" />
                                </div>
                                <span className="truncate">{childTitle}</span>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Quick + Add Subpage button directly beside subpages list */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  const targetParent = tier2ParentSlug || activePageSlug;
                  const pObj = allowedPages.find((p) => p.pageSlug === targetParent);
                  setModalParentSlug(targetParent);
                  setModalParentTitle(pObj?.title || pObj?.titleEn || targetParent);
                  setIsAddModalOpen(true);
                }}
                className="px-2 py-0.5 whitespace-nowrap text-[11px] font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 rounded-md border border-amber-300 transition flex items-center gap-1 shrink-0 ml-1.5 cursor-pointer shadow-2xs"
                title={`Add new subpage under ${tier2ParentSlug}`}
              >
                <Plus className="w-3 h-3 stroke-[3] text-amber-700" />
                <span>+ Add Subpage</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════
          TIER 3: Child Pages of Active Subpage (SUBPAGES: Overview | Lesson 1 ...)
          ════════════════════════════════════════════════════════════════════ */}
      {showTier3Row && (
        <div className="bg-amber-50/40 border-t border-amber-100/70 py-1.5 px-3 sm:px-6 md:px-8 select-none">
          <div
            ref={tier3ContainerRef}
            className="w-full max-w-[1440px] mx-auto flex items-center gap-1.5 overflow-x-auto scrollbar-none text-[11px]"
          >
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-amber-700/80 mr-1 shrink-0 select-none">
              SUBPAGES:
            </span>

            {/* Overview link back to Tier 2 subpage */}
            <Link
              to={`/page/${categorySlug}/${tier3ParentSlug}`}
              onClick={(e) => handleItemClick(e, `/page/${categorySlug}/${tier3ParentSlug}`)}
              className={`px-2 py-0.5 rounded-md font-semibold whitespace-nowrap transition shrink-0 ${
                activePageSlug === tier3ParentSlug
                  ? 'bg-amber-200/90 text-amber-950 font-extrabold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-amber-100/60'
              }`}
            >
              Overview
            </Link>

            {/* Tier 3 child pages with Clean Native Click & Admin Drag Handle */}
            {tier3List.map((sp, idx) => {
              const isActive = activeTier3Slug === sp.pageSlug;
              const title = sp.title || (isTelugu ? sp.titleTe : sp.titleEn);
              const isDraggingThis = draggingTier3Idx === idx;

              return (
                <div
                  key={sp.pageSlug}
                  {...getTier3ItemProps(idx)}
                  className={`relative flex items-center shrink-0 rounded-md transition-all ${
                    isDraggingThis
                      ? 'opacity-50 scale-95 ring-2 ring-amber-400 bg-amber-50 z-20'
                      : ''
                  }`}
                >
                  {isAdmin && (
                    <button
                      type="button"
                      {...getTier3HandleProps(idx)}
                      className="p-0.5 -mr-0.5 text-amber-300 hover:text-amber-700 hover:bg-amber-100 rounded cursor-grab active:cursor-grabbing transition shrink-0"
                      title="Drag to reorder"
                    >
                      <GripVertical className="w-2.5 h-2.5" />
                    </button>
                  )}
                  <Link
                    to={`/page/${categorySlug}/${sp.pageSlug}`}
                    onClick={(e) => handleItemClick(e, `/page/${categorySlug}/${sp.pageSlug}`)}
                    className={`px-2 py-0.5 rounded-md whitespace-nowrap font-medium transition flex items-center gap-1 cursor-pointer select-none ${
                      isActive
                        ? 'bg-amber-200/90 text-amber-950 font-bold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-amber-100/60'
                    }`}
                  >
                    <span>{title}</span>
                  </Link>
                </div>
              );
            })}

            {/* Quick + Add Child Page button for Admin */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  const targetParent = tier3ParentSlug;
                  const pObj = allowedPages.find((p) => p.pageSlug === targetParent);
                  setModalParentSlug(targetParent);
                  setModalParentTitle(pObj?.title || pObj?.titleEn || targetParent);
                  setIsAddModalOpen(true);
                }}
                className="px-2 py-0.5 whitespace-nowrap text-[10.5px] font-bold text-amber-900 bg-white hover:bg-amber-100 rounded-md border border-amber-300 transition flex items-center gap-1 shrink-0 ml-1.5 cursor-pointer shadow-2xs"
                title={`Add new child page under ${tier3ParentSlug}`}
              >
                <Plus className="w-3 h-3 stroke-[3] text-amber-700" />
                <span>+ Add Child Page</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* In-place Add Page / Add Subpage Modal */}
      <AddSubpageModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        categorySlug={categorySlug}
        categoryTitle={category.titleEn || categorySlug}
        parentPageSlug={modalParentSlug}
        parentPageTitle={modalParentTitle}
        onSuccess={(created) => {
          setIsAddModalOpen(false);
          window.location.href = `/page/${categorySlug}/${created.pageSlug}`;
        }}
      />
    </div>
  );
}
