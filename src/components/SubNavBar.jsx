/**
 * SubNavBar — Two-level subpage navigation bar that appears below the main Navbar.
 *
 * Level 1 (main pages bar): Shows all subpages of the currently active category.
 *   - Long press (600ms) on any tab to enter drag-reorder mode.
 *   - Drag a tab left/right to reorder; release to save.
 *
 * Level 2 (sub-subpage dropdown): When a subpage is clicked, if it has children
 *   (sub-subpages), a dropdown list opens below the bar. Clicking a child navigates
 *   there; children are also long-press draggable to reorder.
 *
 * Order is persisted to Firestore (collection: portal_order, doc: nav_order).
 */

import { useState, useEffect, useRef, useCallback, forwardRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { usePortal } from '../context/PortalContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import PortalIcon from './PortalIcon';
import { ChevronDown, ExternalLink, GripVertical, ArrowRight } from 'lucide-react';

// ─── Helpers ────────────────────────────────────────────────────────────────

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

// ─── Drag Hook ──────────────────────────────────────────────────────────────
/**
 * Returns props to spread onto each draggable item and the container.
 * Uses pointer events so it works on mobile (long-press) and desktop.
 */
function useDraggableList({ items, onReorder, enabled }) {
  const [draggingIdx, setDraggingIdx] = useState(null);
  const [localItems, setLocalItems] = useState(items);
  const longPressTimer = useRef(null);
  const dragStartX = useRef(0);
  const dragCurrentX = useRef(0);
  const containerRef = useRef(null);
  const isDragging = useRef(false);

  // Sync when parent items change (e.g. after save)
  useEffect(() => {
    setLocalItems(items);
  }, [items]);

  const getItemEls = useCallback(() => {
    if (!containerRef.current) return [];
    return Array.from(containerRef.current.querySelectorAll('[data-drag-item]'));
  }, []);

  const findIndexUnderX = useCallback((clientX) => {
    const els = getItemEls();
    for (let i = 0; i < els.length; i++) {
      const rect = els[i].getBoundingClientRect();
      if (clientX < rect.left + rect.width / 2) return i;
    }
    return els.length - 1;
  }, [getItemEls]);

  const startLongPress = useCallback((e, idx) => {
    if (!enabled) return;
    dragStartX.current = e.touches ? e.touches[0].clientX : e.clientX;
    longPressTimer.current = setTimeout(() => {
      isDragging.current = true;
      setDraggingIdx(idx);
      // Haptic feedback on mobile
      if (navigator.vibrate) navigator.vibrate(40);
    }, 600);
  }, [enabled]);

  const cancelLongPress = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const handlePointerMove = useCallback((e) => {
    if (!isDragging.current || draggingIdx === null) return;
    dragCurrentX.current = e.touches ? e.touches[0].clientX : e.clientX;
    const newIdx = findIndexUnderX(dragCurrentX.current);
    if (newIdx !== draggingIdx) {
      setLocalItems(prev => {
        const next = [...prev];
        const [moved] = next.splice(draggingIdx, 1);
        next.splice(newIdx, 0, moved);
        return next;
      });
      setDraggingIdx(newIdx);
    }
  }, [draggingIdx, findIndexUnderX]);

  const handlePointerUp = useCallback(() => {
    cancelLongPress();
    if (isDragging.current) {
      isDragging.current = false;
      setDraggingIdx(null);
      onReorder(localItems);
    }
  }, [cancelLongPress, onReorder, localItems]);

  return {
    containerRef,
    localItems,
    draggingIdx,
    itemProps: (idx) => ({
      'data-drag-item': true,
      onMouseDown: (e) => startLongPress(e, idx),
      onTouchStart: (e) => startLongPress(e, idx),
      onMouseMove: handlePointerMove,
      onTouchMove: handlePointerMove,
      onMouseUp: handlePointerUp,
      onTouchEnd: handlePointerUp,
      onMouseLeave: cancelLongPress,
    }),
  };
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function SubNavBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { portalStructure, updateCategoryPageOrder } = usePortal();
  const { userProfile, isCategoryPermitted, isPagePermitted } = useAuth();
  const { isTelugu } = useLanguage();

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'ADMIN';

  // Identify which category is active from the URL
  const pathParts = location.pathname.split('/').filter(Boolean);
  // e.g. /page/worship/sermons  → pathParts = ['page', 'worship', 'sermons']
  // e.g. /category/worship      → pathParts = ['category', 'worship']
  let activeCategorySlug = null;
  let activePageSlug = null;

  if (pathParts[0] === 'page' && pathParts[1]) {
    activeCategorySlug = pathParts[1];
    activePageSlug = pathParts[2] || null;
  } else if (pathParts[0] === 'category' && pathParts[1]) {
    activeCategorySlug = pathParts[1];
  } else if (pathParts[0] === 'home' && pathParts[1]) {
    activeCategorySlug = pathParts[1];
    activePageSlug = pathParts[2] || null;
  } else if (pathParts.length === 0 || pathParts[0] === 'home') {
    activeCategorySlug = 'home';
  }

  const activeCategory = portalStructure.find(c => c.categorySlug === activeCategorySlug);
  const rawPages = activeCategory
    ? (activeCategory.pages || []).filter(p =>
        typeof isPagePermitted === 'function' ? isPagePermitted(activeCategorySlug, p) : true
      )
    : [];

  // ── Subpage dropdown (level-2) state ──────────────────────────────────────
  const [openSubMenu, setOpenSubMenu] = useState(null); // pageSlug of the open submenu
  const subMenuRef = useRef(null);

  useEffect(() => {
    setOpenSubMenu(null);
  }, [location.pathname]);

  useEffect(() => {
    function handleOutside(e) {
      if (subMenuRef.current && !subMenuRef.current.contains(e.target)) {
        setOpenSubMenu(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // ── Order state ───────────────────────────────────────────────────────────
  // pageOrder: { [categorySlug]: [pageSlug, ...] }
  const [pageOrder, setPageOrder] = useState({});
  const [saving, setSaving] = useState(false);

  // Load saved order from Firestore once
  useEffect(() => {
    getDoc(doc(db, 'portal_order', 'nav_order'))
      .then(snap => {
        if (snap.exists()) setPageOrder(snap.data() || {});
      })
      .catch(() => {});
  }, []);

  // Apply saved order to current category's pages
  const orderedPages = (() => {
    const savedOrder = pageOrder[activeCategorySlug];
    if (!savedOrder || savedOrder.length === 0) return rawPages;
    const slugSet = new Set(rawPages.map(p => p.pageSlug));
    const ordered = savedOrder
      .filter(s => slugSet.has(s))
      .map(s => rawPages.find(p => p.pageSlug === s))
      .filter(Boolean);
    // Append any new pages not yet in savedOrder
    rawPages.forEach(p => {
      if (!savedOrder.includes(p.pageSlug)) ordered.push(p);
    });
    return ordered;
  })();

  const saveOrder = useCallback(async (catSlug, newOrderedPages) => {
    if (!isAdmin) return;
    const slugs = newOrderedPages.map(p => p.pageSlug);
    const updated = { ...pageOrder, [catSlug]: slugs };
    setPageOrder(updated);
    setSaving(true);
    try {
      await setDoc(doc(db, 'portal_order', 'nav_order'), updated, { merge: true });
    } catch (err) {
      console.error('SubNavBar: Failed to save page order:', err);
    } finally {
      setSaving(false);
    }
  }, [isAdmin, pageOrder]);

  // ── Drag for level-1 pages ─────────────────────────────────────────────────
  const { containerRef, localItems: localPages, draggingIdx, itemProps } = useDraggableList({
    items: orderedPages,
    enabled: isAdmin,
    onReorder: (newPages) => {
      if (activeCategorySlug) saveOrder(activeCategorySlug, newPages);
    },
  });

  // ── Sub-subpage ordering (level-2) ────────────────────────────────────────
  const [subPageOrder, setSubPageOrder] = useState({});

  useEffect(() => {
    getDoc(doc(db, 'portal_order', 'subnav_order'))
      .then(snap => {
        if (snap.exists()) setSubPageOrder(snap.data() || {});
      })
      .catch(() => {});
  }, []);

  const getSubSubpages = (page) => {
    // sub-subpages are items in the same category whose parentPageSlug === page.pageSlug
    return (activeCategory?.pages || []).filter(
      p => p.parentPageSlug === page.pageSlug
    );
  };

  const saveSubOrder = async (pageSlug, newSubs) => {
    if (!isAdmin) return;
    const slugs = newSubs.map(p => p.pageSlug);
    const key = `${activeCategorySlug}__${pageSlug}`;
    const updated = { ...subPageOrder, [key]: slugs };
    setSubPageOrder(updated);
    try {
      await setDoc(doc(db, 'portal_order', 'subnav_order'), updated, { merge: true });
    } catch (err) {
      console.error('SubNavBar: Failed to save subpage order:', err);
    }
  };

  if (!activeCategory || rawPages.length === 0) return null;

  const title = p => isTelugu ? (p.titleTe || p.titleEn) : p.titleEn;

  return (
    <div className="sticky top-14 sm:top-16 z-40 w-full bg-white border-b border-slate-200 shadow-sm">
      {/* ── Level-1: Subpage Tabs ──────────────────────────────────────── */}
      <div
        ref={containerRef}
        className="w-full max-w-[1720px] mx-auto px-3 sm:px-6 overflow-x-auto scrollbar-hide"
      >
        <div className="flex items-center gap-0 min-w-max relative">
          {localPages.map((page, idx) => {
            const isActive = activePageSlug === page.pageSlug;
            const subSubs = getSubSubpages(page);
            const hasChildren = subSubs.length > 0;
            const isOpen = openSubMenu === page.pageSlug;
            const isDraggingThis = draggingIdx === idx;

            return (
              <div
                key={page.pageSlug}
                {...itemProps(idx)}
                className={`relative flex-shrink-0 select-none transition-all duration-150 ${
                  isDraggingThis
                    ? 'opacity-50 scale-95 bg-amber-50 rounded-t-lg'
                    : ''
                }`}
              >
                {/* Drag handle hint (admin only) */}
                {isAdmin && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 text-slate-300 opacity-0 group-hover:opacity-100 pointer-events-none select-none">
                    <GripVertical className="w-3 h-3" />
                  </span>
                )}

                <button
                  onClick={() => {
                    if (isDraggingThis) return;
                    if (hasChildren) {
                      // Toggle sub-submenu
                      setOpenSubMenu(isOpen ? null : page.pageSlug);
                    } else {
                      // Navigate directly
                      setOpenSubMenu(null);
                      if (page.externalUrl) {
                        window.open(page.externalUrl, '_blank', 'noreferrer');
                      } else {
                        navigate(`/page/${activeCategorySlug}/${page.pageSlug}`);
                      }
                    }
                  }}
                  className={`group flex items-center gap-1.5 px-3 sm:px-4 py-2.5 text-[11px] sm:text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                    isActive || isOpen
                      ? 'border-[#C59B27] text-[#0F294A] bg-amber-50/60'
                      : 'border-transparent text-slate-500 hover:text-[#0F294A] hover:border-slate-300'
                  } ${isTelugu ? 'font-telugu' : ''}`}
                >
                  {page.iconName && (
                    <PortalIcon
                      name={page.iconName}
                      className={`w-3.5 h-3.5 shrink-0 ${isActive || isOpen ? 'text-[#C59B27]' : 'text-slate-400 group-hover:text-[#C59B27]'}`}
                    />
                  )}
                  <span>{title(page)}</span>
                  {hasChildren && (
                    <ChevronDown
                      className={`w-3 h-3 ml-0.5 shrink-0 transition-transform ${isOpen ? 'rotate-180 text-[#C59B27]' : 'text-slate-400'}`}
                    />
                  )}
                  {page.externalUrl && (
                    <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
                  )}
                </button>

                {/* ── Level-2: Sub-subpage dropdown ──────────────────── */}
                {hasChildren && isOpen && (
                  <SubSubMenu
                    ref={subMenuRef}
                    subs={subSubs}
                    pageSlug={page.pageSlug}
                    categorySlug={activeCategorySlug}
                    activeSlug={pathParts[3] || null}
                    isAdmin={isAdmin}
                    isTelugu={isTelugu}
                    savedOrder={subPageOrder[`${activeCategorySlug}__${page.pageSlug}`]}
                    onReorder={(newSubs) => saveSubOrder(page.pageSlug, newSubs)}
                    onNavigate={() => setOpenSubMenu(null)}
                  />
                )}
              </div>
            );
          })}

          {saving && (
            <span className="ml-auto pl-3 text-[10px] text-amber-500 font-medium animate-pulse whitespace-nowrap">
              Saving…
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Sub-sub-menu (Level 2 dropdown) ─────────────────────────────────────────

const SubSubMenu = forwardRef(function SubSubMenu(
  { subs, pageSlug, categorySlug, activeSlug, isAdmin, isTelugu, savedOrder, onReorder, onNavigate },
  ref
) {
  const title = p => isTelugu ? (p.titleTe || p.titleEn) : p.titleEn;

  // Apply saved order
  const orderedSubs = (() => {
    if (!savedOrder || savedOrder.length === 0) return subs;
    const slugSet = new Set(subs.map(p => p.pageSlug));
    const ordered = savedOrder
      .filter(s => slugSet.has(s))
      .map(s => subs.find(p => p.pageSlug === s))
      .filter(Boolean);
    subs.forEach(p => { if (!savedOrder.includes(p.pageSlug)) ordered.push(p); });
    return ordered;
  })();

  const { containerRef: dragRef, localItems, draggingIdx, itemProps } = useDraggableList({
    items: orderedSubs,
    enabled: isAdmin,
    onReorder,
  });

  return (
    <div
      ref={ref}
      className="absolute top-full left-0 mt-0 w-56 bg-white border border-slate-200 rounded-b-xl rounded-tr-xl shadow-xl z-50 py-1.5 animate-in fade-in zoom-in-95 duration-100"
    >
      {/* little arrow */}
      <div className="absolute -top-1.5 left-5 w-3 h-3 bg-white border-t border-l border-slate-200 rotate-45" />

      <div ref={dragRef} className="relative pt-0.5">
        {localItems.map((sub, idx) => {
          const isActive = activeSlug === sub.pageSlug;
          const isDraggingThis = draggingIdx === idx;

          return (
            <div
              key={sub.pageSlug}
              {...itemProps(idx)}
              className={`transition-opacity ${isDraggingThis ? 'opacity-50' : ''}`}
            >
              {sub.externalUrl ? (
                <a
                  href={sub.externalUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={onNavigate}
                  className={`flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-amber-50 hover:text-[#0F294A] transition ${isTelugu ? 'font-telugu' : ''}`}
                >
                  {sub.iconName && <PortalIcon name={sub.iconName} className="w-3.5 h-3.5 text-[#C59B27] shrink-0" />}
                  <span className="flex-1 truncate">{title(sub)}</span>
                  <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                </a>
              ) : (
                <Link
                  to={`/page/${categorySlug}/${sub.pageSlug}`}
                  onClick={onNavigate}
                  className={`flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium transition ${
                    isActive
                      ? 'bg-amber-50 text-[#0F294A] font-semibold'
                      : 'text-slate-700 hover:bg-amber-50 hover:text-[#0F294A]'
                  } ${isTelugu ? 'font-telugu' : ''}`}
                >
                  {sub.iconName && (
                    <PortalIcon
                      name={sub.iconName}
                      className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#C59B27]' : 'text-slate-400'}`}
                    />
                  )}
                  <span className="flex-1 truncate">{title(sub)}</span>
                  <ArrowRight className={`w-3 h-3 shrink-0 ${isActive ? 'text-[#C59B27]' : 'text-slate-300'}`} />
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});
