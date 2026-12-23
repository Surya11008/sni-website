import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { collection, onSnapshot, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  DEFAULT_PORTAL_STRUCTURE,
  mergePortalStructure,
  findPageInfo,
  formatSlugToTitle,
  getSubpages as getSubpagesFromStructure,
  getPageBreadcrumbChain as getPageBreadcrumbChainFromStructure,
} from '../config/portalStructure';

const PortalContext = createContext(null);

const CACHE_KEY_CUSTOM_PAGES = 'sni_portal_custom_pages_v1';
const CACHE_KEY_NAV_ORDER = 'sni_portal_nav_order_v1';
const CACHE_KEY_SUBNAV_ORDER = 'sni_portal_subnav_order_v1';
const CACHE_KEY_PAGE_CONTENTS = 'sni_portal_page_contents_v2';
const CACHE_KEY_RECENT_UPDATES = 'sni_home_recent_updates_v2';
const CACHE_KEY_ANNOUNCEMENTS = 'sni_portal_announcements_v1';

// Clean up legacy v1 caches that could get stuck with stale posts/photos on quota errors
try {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem('sni_portal_page_contents_v1');
    window.localStorage.removeItem('sni_home_recent_updates_v1');
  }
} catch {
  // ignore
}

function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts?.toMillis === 'function') return ts.toMillis();
  if (typeof ts?.seconds === 'number') return ts.seconds * 1000 + Math.floor((ts.nanoseconds || 0) / 1e6);
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function sortByNewest(items) {
  return [...items].sort((a, b) => {
    const tA = toMillis(a.createdAt) || toMillis(a.updatedAt);
    const tB = toMillis(b.createdAt) || toMillis(b.updatedAt);
    return tB - tA;
  });
}

function extractCompactImageUrl(item, allowInline = false) {
  const maxDataLen = allowInline ? 150000 : 4000;
  const raw = item?.imageUrl;
  if (typeof raw === 'string' && raw.trim() && !(raw.startsWith('data:') && raw.length > maxDataLen)) {
    return raw.trim();
  }
  const html = item?.content || item?.contentEn || '';
  if (typeof html === 'string' && html) {
    const ytMatch = html.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=))([\w-]{11})/);
    if (ytMatch) return `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`;
    const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (imgMatch && !(imgMatch[1].startsWith('data:') && imgMatch[1].length > maxDataLen)) {
      return imgMatch[1];
    }
  }
  return '';
}

function serializeTimestamp(ts) {
  const ms = toMillis(ts);
  if (!ms) return null;
  return { seconds: Math.floor(ms / 1000), nanoseconds: (ms % 1000) * 1e6 };
}

function buildCompactRecentUpdates(items) {
  return items.slice(0, 8).map((it, idx) => {
    const rawImg = typeof it?.imageUrl === 'string' ? it.imageUrl.trim() : '';
    const compactUrl = extractCompactImageUrl(it, idx < 4);
    const hasPendingImage = !compactUrl && Boolean(rawImg || (typeof it?.content === 'string' && /<img\b/i.test(it.content)));
    return {
      id: it.id,
      title: it.title || it.titleEn || it.titleTe || '',
      titleEn: it.titleEn || '',
      titleTe: it.titleTe || '',
      categorySlug: it.categorySlug || '',
      pageSlug: it.pageSlug || '',
      imageUrl: compactUrl,
      hasPendingImage,
      createdAt: serializeTimestamp(it.createdAt),
      updatedAt: serializeTimestamp(it.updatedAt),
      visible: it.visible !== false,
    };
  });
}

function preloadImages(items) {
  if (typeof window === 'undefined') return;
  items.slice(0, 4).forEach((it) => {
    const url = it?.imageUrl;
    if (url && !url.startsWith('data:')) {
      const img = new window.Image();
      img.decoding = 'async';
      img.src = url;
    }
  });
}

function readJsonCache(key, fallback) {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonCache(key, value) {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota/private mode errors
  }
}

function buildOrderedStructure(raw, categoryOrder = [], pageOrders = {}, subpageOrders = {}) {
  const findSavedSub = (catSlug, pSlug) => {
    const targetKey = `${(catSlug || '').toLowerCase()}__${(pSlug || '').toLowerCase()}`;
    if (!subpageOrders || typeof subpageOrders !== 'object') return null;
    for (const [k, v] of Object.entries(subpageOrders)) {
      if (k.toLowerCase() === targetKey && Array.isArray(v) && v.length > 0) return v;
    }
    if (subpageOrders.subpageOrders && typeof subpageOrders.subpageOrders === 'object') {
      for (const [k, v] of Object.entries(subpageOrders.subpageOrders)) {
        if (k.toLowerCase() === targetKey && Array.isArray(v) && v.length > 0) return v;
      }
    }
    return null;
  };

  let structured = [...raw];
  if (categoryOrder.length > 0) {
    structured = applyOrdering(structured, categoryOrder, 'categorySlug');
  }
  return structured.map((cat) => {
    const catSlug = cat.categorySlug;
    const allPages = cat.pages || [];
    const rootPages = allPages.filter((p) => !p.parentPageSlug);
    const childPages = allPages.filter((p) => p.parentPageSlug);

    const savedPageOrder = pageOrders[catSlug] || pageOrders[(catSlug || '').toLowerCase()];
    const orderedRoots =
      savedPageOrder && Array.isArray(savedPageOrder) && savedPageOrder.length > 0
        ? applyOrdering(rootPages, savedPageOrder, 'pageSlug')
        : rootPages;

    const orderedChildren = [];
    allPages.forEach((parent) => {
      const directChildren = childPages.filter(
        (c) => (c.parentPageSlug || '').toLowerCase() === parent.pageSlug.toLowerCase()
      );
      if (directChildren.length > 0) {
        const savedSub = findSavedSub(catSlug, parent.pageSlug);
        const orderedSub =
          savedSub && Array.isArray(savedSub) && savedSub.length > 0
            ? applyOrdering(directChildren, savedSub, 'pageSlug')
            : directChildren;
        orderedSub.forEach((c) => {
          if (!orderedChildren.some((x) => x.pageSlug === c.pageSlug)) {
            orderedChildren.push(c);
          }
        });
      }
    });
    childPages.forEach((c) => {
      if (!orderedChildren.some((x) => x.pageSlug === c.pageSlug)) {
        orderedChildren.push(c);
      }
    });
    return { ...cat, pages: [...orderedRoots, ...orderedChildren] };
  });
}

/**
 * Utility to apply saved slug ordering to an array of objects
 */
export function applyOrdering(items = [], savedSlugs = [], slugKey = 'pageSlug') {
  if (!items || items.length === 0) return [];
  if (!savedSlugs || savedSlugs.length === 0) return items;

  const itemMap = new Map();
  items.forEach((it) => {
    const slug = (it[slugKey] || '').toLowerCase();
    if (slug) itemMap.set(slug, it);
  });

  const ordered = [];
  const addedSlugs = new Set();

  for (const s of savedSlugs) {
    const clean = (s || '').toLowerCase();
    if (itemMap.has(clean) && !addedSlugs.has(clean)) {
      ordered.push(itemMap.get(clean));
      addedSlugs.add(clean);
    }
  }

  for (const it of items) {
    const clean = (it[slugKey] || '').toLowerCase();
    if (!addedSlugs.has(clean)) {
      ordered.push(it);
      addedSlugs.add(clean);
    }
  }

  return ordered;
}

export function PortalProvider({ children }) {
  // Synchronously hydrate custom pages & saved orders from localStorage (0ms instant load!)
  const [initialCache] = useState(() => {
    const cachedPages = readJsonCache(CACHE_KEY_CUSTOM_PAGES, []);
    const validPages = Array.isArray(cachedPages) ? cachedPages : [];
    const cachedNav = readJsonCache(CACHE_KEY_NAV_ORDER, {});
    const catOrder = Array.isArray(cachedNav?.categoryOrder) ? cachedNav.categoryOrder : [];
    const pgOrders = cachedNav?.pageOrders && typeof cachedNav.pageOrders === 'object' ? cachedNav.pageOrders : {};
    const subOrders = readJsonCache(CACHE_KEY_SUBNAV_ORDER, {});
    const validSubOrders = subOrders && typeof subOrders === 'object' ? subOrders : {};
    const mergedRaw = validPages.length > 0 ? mergePortalStructure(validPages) : DEFAULT_PORTAL_STRUCTURE;
    const ordered = buildOrderedStructure(mergedRaw, catOrder, pgOrders, validSubOrders);
    const cachedContents = readJsonCache(CACHE_KEY_PAGE_CONTENTS, []);
    const validContents = Array.isArray(cachedContents) ? sortByNewest(cachedContents) : [];
    const cachedRecent = readJsonCache(CACHE_KEY_RECENT_UPDATES, []);
    const validRecent = Array.isArray(cachedRecent) && cachedRecent.length > 0
      ? sortByNewest(cachedRecent)
      : buildCompactRecentUpdates(validContents);
    const cachedAnnouncements = readJsonCache(CACHE_KEY_ANNOUNCEMENTS, []);
    const validAnnouncements = Array.isArray(cachedAnnouncements) ? cachedAnnouncements : [];
    return {
      customPages: validPages,
      rawStructure: mergedRaw,
      portalStructure: ordered,
      categoryOrder: catOrder,
      pageOrders: pgOrders,
      subpageOrders: validSubOrders,
      pageContents: validContents,
      homeRecentUpdates: validRecent,
      announcements: validAnnouncements,
    };
  });

  const [rawStructure, setRawStructure] = useState(initialCache.rawStructure);
  const [portalStructure, setPortalStructure] = useState(initialCache.portalStructure);
  const [customPages, setCustomPages] = useState(initialCache.customPages);
  const [pageContents, setPageContents] = useState(initialCache.pageContents);
  const [homeRecentUpdates, setHomeRecentUpdates] = useState(initialCache.homeRecentUpdates);
  const [pageContentsLoading, setPageContentsLoading] = useState(
    initialCache.pageContents.length === 0 && initialCache.homeRecentUpdates.length === 0
  );
  const [announcements, setAnnouncements] = useState(initialCache.announcements);
  const [announcementsLoading, setAnnouncementsLoading] = useState(initialCache.announcements.length === 0);
  const [loading, setLoading] = useState(initialCache.customPages.length === 0);

  // Category and page order states
  const [categoryOrder, setCategoryOrder] = useState(initialCache.categoryOrder);
  const [pageOrders, setPageOrders] = useState(initialCache.pageOrders);
  const [subpageOrders, setSubpageOrders] = useState(initialCache.subpageOrders);

  // 1. Listen to portal_order/nav_order in real-time
  useEffect(() => {
    try {
      const unsub = onSnapshot(
        doc(db, 'portal_order', 'nav_order'),
        (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data();
            const nextCatOrder = Array.isArray(data.categoryOrder) ? data.categoryOrder : [];
            const nextPageOrders =
              data.pageOrders && typeof data.pageOrders === 'object' ? data.pageOrders : {};
            if (Array.isArray(data.categoryOrder)) {
              setCategoryOrder(nextCatOrder);
            }
            if (data.pageOrders && typeof data.pageOrders === 'object') {
              setPageOrders(nextPageOrders);
            }
            writeJsonCache(CACHE_KEY_NAV_ORDER, {
              categoryOrder: nextCatOrder,
              pageOrders: nextPageOrders,
            });
          }
        },
        (err) => {
          console.warn('PortalProvider: nav_order error/offline:', err);
        }
      );
      return () => unsub();
    } catch (err) {
      console.warn('PortalProvider: error setting up nav_order listener:', err);
    }
  }, []);

  // 2. Listen to portal_order/subnav_order in real-time
  useEffect(() => {
    try {
      const unsub = onSnapshot(
        doc(db, 'portal_order', 'subnav_order'),
        (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data();
            const nextSub =
              data.subpageOrders && typeof data.subpageOrders === 'object'
                ? data.subpageOrders
                : data;
            setSubpageOrders(nextSub);
            writeJsonCache(CACHE_KEY_SUBNAV_ORDER, nextSub);
          }
        },
        (err) => {
          console.warn('PortalProvider: subnav_order error/offline:', err);
        }
      );
      return () => unsub();
    } catch (err) {
      console.warn('PortalProvider: error setting up subnav_order listener:', err);
    }
  }, []);

  // 3. Listen to portal_pages custom pages collection
  useEffect(() => {
    try {
      const unsub = onSnapshot(
        collection(db, 'portal_pages'),
        (snapshot) => {
          const pages = [];
          snapshot.forEach((d) => {
            pages.push({ id: d.id, ...d.data() });
          });
          setCustomPages(pages);
          setRawStructure(mergePortalStructure(pages));
          writeJsonCache(CACHE_KEY_CUSTOM_PAGES, pages);
          setLoading(false);
        },
        (error) => {
          console.warn('PortalProvider: Firestore offline or error, using default structure:', error);
          setRawStructure(DEFAULT_PORTAL_STRUCTURE);
          setLoading(false);
        }
      );
      return () => unsub();
    } catch (err) {
      console.warn('PortalProvider listener setup error:', err);
      setRawStructure(DEFAULT_PORTAL_STRUCTURE);
      setLoading(false);
    }
  }, []);

  // 3b. Listen to page_contents collection in real-time across the whole portal
  useEffect(() => {
    try {
      const unsub = onSnapshot(
        collection(db, 'page_contents'),
        (snapshot) => {
          const items = [];
          snapshot.forEach((d) => items.push({ id: d.id, ...d.data() }));
          const sortedItems = sortByNewest(items);
          setPageContents(sortedItems);
          const compactRecent = buildCompactRecentUpdates(sortedItems);
          // Keep full untouched documents in memory so photos NEVER fall back to stock images
          setHomeRecentUpdates(sortedItems.slice(0, 8));
          preloadImages(compactRecent);
          try {
            window.localStorage.setItem(CACHE_KEY_RECENT_UPDATES, JSON.stringify(compactRecent));
          } catch {
            // Fallback without inline data URLs if storage quota is tight
            try {
              const ultraLight = compactRecent.map((it) => ({
                ...it,
                imageUrl: it.imageUrl && it.imageUrl.startsWith('data:') ? '' : it.imageUrl,
              }));
              window.localStorage.setItem(CACHE_KEY_RECENT_UPDATES, JSON.stringify(ultraLight));
            } catch {
              try {
                window.localStorage.removeItem(CACHE_KEY_RECENT_UPDATES);
              } catch {
                // ignore
              }
            }
          }
          try {
            // Keep compact cacheable snapshot (strip huge inline base64 strings if any)
            const compact = sortedItems.slice(0, 250).map((it) => {
              const safe = { ...it };
              if (typeof safe.imageUrl === 'string' && safe.imageUrl.length > 50000 && safe.imageUrl.startsWith('data:')) {
                safe.imageUrl = '';
              }
              if (safe.createdAt) safe.createdAt = serializeTimestamp(safe.createdAt);
              if (safe.updatedAt) safe.updatedAt = serializeTimestamp(safe.updatedAt);
              return safe;
            });
            window.localStorage.setItem(CACHE_KEY_PAGE_CONTENTS, JSON.stringify(compact));
          } catch {
            // Prevent a stuck stale cache from flashing old items on refresh
            try {
              window.localStorage.removeItem(CACHE_KEY_PAGE_CONTENTS);
            } catch {
              // ignore
            }
          }
          setPageContentsLoading(false);
        },
        (err) => {
          console.warn('PortalProvider: page_contents listener error/offline:', err);
          setPageContentsLoading(false);
        }
      );
      return () => unsub();
    } catch (err) {
      console.warn('PortalProvider: page_contents setup error:', err);
      setPageContentsLoading(false);
    }
  }, []);

  // 3c. Listen to announcements collection in real-time
  useEffect(() => {
    try {
      const unsub = onSnapshot(
        collection(db, 'announcements'),
        (snapshot) => {
          const items = [];
          snapshot.forEach((d) => items.push({ id: d.id, ...d.data() }));
          items.sort((a, b) => {
            const dA = a.date ? new Date(a.date).getTime() : (a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0));
            const dB = b.date ? new Date(b.date).getTime() : (b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0));
            return (Number.isNaN(dB) ? 0 : dB) - (Number.isNaN(dA) ? 0 : dA);
          });
          setAnnouncements(items);
          try {
            const compact = items.slice(0, 100).map((it) => {
              const safe = { ...it };
              if (safe.createdAt?.seconds) {
                safe.createdAt = { seconds: safe.createdAt.seconds, nanoseconds: safe.createdAt.nanoseconds || 0 };
              }
              return safe;
            });
            writeJsonCache(CACHE_KEY_ANNOUNCEMENTS, compact);
          } catch {
            // ignore
          }
          setAnnouncementsLoading(false);
        },
        (err) => {
          console.warn('PortalProvider: announcements listener error/offline:', err);
          setAnnouncementsLoading(false);
        }
      );
      return () => unsub();
    } catch (err) {
      console.warn('PortalProvider: announcements setup error:', err);
      setAnnouncementsLoading(false);
    }
  }, []);

  // Helper to find saved subpage order case-insensitively
  const findSavedSubOrder = useCallback((catSlug, pSlug) => {
    const targetKey = `${(catSlug || '').toLowerCase()}__${(pSlug || '').toLowerCase()}`;
    if (!subpageOrders || typeof subpageOrders !== 'object') return null;

    for (const [k, v] of Object.entries(subpageOrders)) {
      if (k.toLowerCase() === targetKey && Array.isArray(v) && v.length > 0) return v;
    }
    if (subpageOrders.subpageOrders && typeof subpageOrders.subpageOrders === 'object') {
      for (const [k, v] of Object.entries(subpageOrders.subpageOrders)) {
        if (k.toLowerCase() === targetKey && Array.isArray(v) && v.length > 0) return v;
      }
    }
    return null;
  }, [subpageOrders]);

  // 4. Compute portalStructure by applying categoryOrder, pageOrders, AND subpageOrders
  useEffect(() => {
    let structured = [...rawStructure];

    // Apply category order
    if (categoryOrder.length > 0) {
      structured = applyOrdering(structured, categoryOrder, 'categorySlug');
    }

    // Apply root page order AND subpage orders per category
    structured = structured.map((cat) => {
      const catSlug = cat.categorySlug;
      const allPages = cat.pages || [];
      const rootPages = allPages.filter((p) => !p.parentPageSlug);
      const childPages = allPages.filter((p) => p.parentPageSlug);

      // Order root pages
      const savedPageOrder = pageOrders[catSlug] || pageOrders[(catSlug || '').toLowerCase()];
      const orderedRoots = (savedPageOrder && Array.isArray(savedPageOrder) && savedPageOrder.length > 0)
        ? applyOrdering(rootPages, savedPageOrder, 'pageSlug')
        : rootPages;

      // Group and order child pages per parent
      const orderedChildren = [];

      allPages.forEach((parent) => {
        const directChildren = childPages.filter(
          (c) => (c.parentPageSlug || '').toLowerCase() === parent.pageSlug.toLowerCase()
        );
        if (directChildren.length > 0) {
          const savedSub = findSavedSubOrder(catSlug, parent.pageSlug);
          const orderedSub = (savedSub && Array.isArray(savedSub) && savedSub.length > 0)
            ? applyOrdering(directChildren, savedSub, 'pageSlug')
            : directChildren;
          orderedSub.forEach((c) => {
            if (!orderedChildren.some((x) => x.pageSlug === c.pageSlug)) {
              orderedChildren.push(c);
            }
          });
        }
      });

      // Any remaining child pages not captured
      childPages.forEach((c) => {
        if (!orderedChildren.some((x) => x.pageSlug === c.pageSlug)) {
          orderedChildren.push(c);
        }
      });

      return {
        ...cat,
        pages: [...orderedRoots, ...orderedChildren],
      };
    });

    setPortalStructure(structured);
  }, [categoryOrder, pageOrders, subpageOrders, rawStructure, findSavedSubOrder]);

  // Save category order
  const saveCategoryOrder = useCallback(async (newOrder) => {
    const slugs = newOrder.map((c) => (typeof c === 'string' ? c : c.categorySlug));
    setCategoryOrder(slugs);
    try {
      await setDoc(doc(db, 'portal_order', 'nav_order'), { categoryOrder: slugs }, { merge: true });
    } catch (err) {
      console.error('PortalContext: Failed to save category order:', err);
    }
  }, []);

  // Save parent page order under a category
  const savePageOrder = useCallback(async (categorySlug, newPages) => {
    const slugs = newPages.map((p) => (typeof p === 'string' ? p : p.pageSlug));
    const updated = { ...pageOrders, [categorySlug]: slugs };
    setPageOrders(updated);
    try {
      await setDoc(doc(db, 'portal_order', 'nav_order'), { pageOrders: updated }, { merge: true });
    } catch (err) {
      console.error('PortalContext: Failed to save page order:', err);
    }
  }, [pageOrders]);

  // Save subpage order under a parent page
  const saveSubpageOrder = useCallback(async (categorySlug, parentPageSlug, newSubs) => {
    const slugs = newSubs.map((p) => (typeof p === 'string' ? p : p.pageSlug));
    const key = `${categorySlug}__${parentPageSlug}`;
    const updated = { ...subpageOrders, [key]: slugs };
    setSubpageOrders(updated);
    try {
      await setDoc(
        doc(db, 'portal_order', 'subnav_order'),
        { subpageOrders: updated, [key]: slugs },
        { merge: true }
      );
    } catch (err) {
      console.error('PortalContext: Failed to save subpage order:', err);
    }
  }, [subpageOrders]);

  // Helper to find category and page info
  const getPageInfo = (categorySlug, pageSlug) => {
    return findPageInfo(portalStructure, categorySlug, pageSlug);
  };

  // Helper to get all direct subpages under any page (with saved subpageOrder applied)
  const getSubpages = (categorySlug, pageSlug) => {
    const subs = getSubpagesFromStructure(portalStructure, categorySlug, pageSlug);
    const saved = findSavedSubOrder(categorySlug, pageSlug);
    if (saved && Array.isArray(saved) && saved.length > 0) {
      return applyOrdering(subs, saved, 'pageSlug');
    }
    return subs;
  };

  // Helper to get full breadcrumb chain from root page to current subpage
  const getPageBreadcrumbChain = (categorySlug, pageSlug) => {
    return getPageBreadcrumbChainFromStructure(portalStructure, categorySlug, pageSlug);
  };

  // Helper to get formatted or typed page title
  const getPageTitle = (categorySlug, pageSlug, isTelugu = false) => {
    const { page } = findPageInfo(portalStructure, categorySlug, pageSlug);
    if (page) {
      return page.title || (isTelugu ? page.titleTe : page.titleEn) || page.titleEn || page.titleTe || '';
    }
    return formatSlugToTitle(pageSlug);
  };

  // Flattened list of all available pages and subpages across all categories
  const allAvailablePages = portalStructure.flatMap((cat) =>
    (cat.pages || []).map((p) => ({
      pageSlug: p.pageSlug,
      parentPageSlug: p.parentPageSlug || null,
      title: p.title || p.titleEn || formatSlugToTitle(p.pageSlug),
      categorySlug: cat.categorySlug,
      categoryTitle: cat.titleEn,
      iconName: p.iconName || 'FileText',
      iconEmoji: p.iconEmoji || null,
      isCustom: Boolean(p.isCustom),
    }))
  );

  return (
    <PortalContext.Provider
      value={{
        portalStructure,
        customPages,
        pageContents,
        homeRecentUpdates,
        pageContentsLoading,
        announcements,
        announcementsLoading,
        loading,
        categoryOrder,
        pageOrders,
        subpageOrders,
        saveCategoryOrder,
        savePageOrder,
        saveSubpageOrder,
        getPageInfo,
        getPageTitle,
        getSubpages,
        getPageBreadcrumbChain,
        allAvailablePages,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
}

export function usePortal() {
  const context = useContext(PortalContext);
  if (!context) {
    throw new Error('usePortal must be used within a PortalProvider');
  }
  return context;
}
