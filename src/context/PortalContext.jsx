import React, { createContext, useContext, useState, useEffect } from 'react';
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

export function PortalProvider({ children }) {
  const [rawStructure, setRawStructure] = useState(DEFAULT_PORTAL_STRUCTURE);
  const [portalStructure, setPortalStructure] = useState(DEFAULT_PORTAL_STRUCTURE);
  const [customPages, setCustomPages] = useState([]);
  const [loading, setLoading] = useState(true);
  // Category order saved in Firestore (portal_order/nav_order field: categoryOrder)
  const [categoryOrder, setCategoryOrder] = useState([]);

  // Load saved category order from Firestore
  useEffect(() => {
    import('firebase/firestore').then(({ doc, getDoc }) => {
      getDoc(doc(db, 'portal_order', 'nav_order'))
        .then(snap => {
          if (snap.exists() && snap.data().categoryOrder) {
            setCategoryOrder(snap.data().categoryOrder);
          }
        })
        .catch(() => {});
    });
  }, []);

  // Apply category order to structure
  useEffect(() => {
    if (categoryOrder.length === 0) {
      setPortalStructure(rawStructure);
      return;
    }
    const slugSet = new Set(rawStructure.map(c => c.categorySlug));
    const ordered = categoryOrder
      .filter(s => slugSet.has(s))
      .map(s => rawStructure.find(c => c.categorySlug === s))
      .filter(Boolean);
    // Append any new categories not yet in savedOrder
    rawStructure.forEach(c => {
      if (!categoryOrder.includes(c.categorySlug)) ordered.push(c);
    });
    setPortalStructure(ordered);
  }, [categoryOrder, rawStructure]);

  // Save category order to Firestore (called by Navbar drag handler)
  const saveCategoryOrder = async (newOrder) => {
    const slugs = newOrder.map(c => c.categorySlug);
    setCategoryOrder(slugs);
    try {
      const { doc, setDoc } = await import('firebase/firestore');
      await setDoc(doc(db, 'portal_order', 'nav_order'), { categoryOrder: slugs }, { merge: true });
    } catch (err) {
      console.error('PortalContext: Failed to save category order:', err);
    }
  };

  useEffect(() => {
    try {
      const unsub = onSnapshot(
        collection(db, 'portal_pages'),
        (snapshot) => {
          const pages = [];
          snapshot.forEach((doc) => {
            pages.push({ id: doc.id, ...doc.data() });
          });
          setCustomPages(pages);
          setRawStructure(mergePortalStructure(pages));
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

  // Helper to find category and page info
  const getPageInfo = (categorySlug, pageSlug) => {
    return findPageInfo(portalStructure, categorySlug, pageSlug);
  };

  // Helper to get all direct subpages under any page
  const getSubpages = (categorySlug, pageSlug) => {
    return getSubpagesFromStructure(portalStructure, categorySlug, pageSlug);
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
        loading,
        getPageInfo,
        getPageTitle,
        getSubpages,
        getPageBreadcrumbChain,
        allAvailablePages,
        saveCategoryOrder,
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
