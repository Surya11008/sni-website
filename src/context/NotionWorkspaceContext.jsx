import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from './AuthContext';

const NotionWorkspaceContext = createContext(null);

const DEFAULT_PAGE_PROPERTIES = [
  { id: 'type', name: 'Type', kind: 'tag', value: '' },
  { id: 'project', name: 'Project', kind: 'text', value: '' },
];

export function NotionWorkspaceProvider({ children }) {
  const { currentUser, userProfile } = useAuth();
  const [allPages, setAllPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const seededRef = useRef(false);

  const authorName =
    userProfile?.displayName ||
    currentUser?.displayName ||
    currentUser?.email?.split('@')[0] ||
    'SNI Member';
  const authorEmail = currentUser?.email || '';
  const userMetaRef = useRef({ uid: currentUser?.uid, authorName, authorEmail });

  useEffect(() => {
    userMetaRef.current = { uid: currentUser?.uid, authorName, authorEmail };
  }, [currentUser?.uid, authorName, authorEmail]);

  useEffect(() => {
    const colRef = collection(db, 'notion_pages');
    const unsub = onSnapshot(
      colRef,
      async (snapshot) => {
        const list = [];
        snapshot.forEach((d) => {
          list.push({ id: d.id, ...d.data() });
        });

        list.sort((a, b) => {
          const orderA = typeof a.order === 'number' ? a.order : 0;
          const orderB = typeof b.order === 'number' ? b.order : 0;
          if (orderA !== orderB) return orderA - orderB;
          const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : a.createdAt?.seconds || 0;
          const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : b.createdAt?.seconds || 0;
          return tA - tB;
        });

        setAllPages(list);
        setLoading(false);

        // Bootstrap one clean starter Notion page when workspace is completely empty
        if (list.length === 0 && userMetaRef.current.uid && !seededRef.current) {
          seededRef.current = true;
          try {
            await addDoc(colRef, {
              parentId: null,
              title: 'Getting Started',
              icon: '',
              coverUrl: '',
              content: '',
              isDatabase: false,
              databaseView: 'table',
              fullWidth: false,
              isFavorite: false,
              isDeleted: false,
              properties: DEFAULT_PAGE_PROPERTIES,
              comments: [],
              authorName: userMetaRef.current.authorName,
              authorEmail: userMetaRef.current.authorEmail,
              order: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            console.warn('Could not seed initial Notion page:', err);
          }
        }
      },
      (err) => {
        console.warn('NotionWorkspace listener error:', err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const pages = useMemo(
    () => allPages.filter((p) => !p.isDeleted),
    [allPages]
  );

  const trashedPages = useMemo(
    () => allPages.filter((p) => Boolean(p.isDeleted)),
    [allPages]
  );

  const createPage = useCallback(
    async ({
      parentId = null,
      title = '',
      icon = '',
      coverUrl = '',
      content = '',
      isDatabase = false,
      databaseView = 'table',
      properties = null,
    } = {}) => {
      const siblingCount = pages.filter((p) => (p.parentId || null) === (parentId || null)).length;
      const docRef = await addDoc(collection(db, 'notion_pages'), {
        parentId: parentId || null,
        title,
        icon,
        coverUrl,
        content,
        isDatabase: Boolean(isDatabase),
        databaseView,
        fullWidth: false,
        isFavorite: false,
        isDeleted: false,
        properties:
          Array.isArray(properties) && properties.length > 0
            ? properties
            : [
                { id: 'type', name: 'Type', kind: 'tag', value: '' },
                { id: 'project', name: 'Project', kind: 'text', value: '' },
              ],
        comments: [],
        authorName,
        authorEmail,
        order: siblingCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return docRef.id;
    },
    [pages, authorName, authorEmail]
  );

  const updatePage = useCallback(async (pageId, updates) => {
    if (!pageId) return;
    await updateDoc(doc(db, 'notion_pages', pageId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  }, []);

  const toggleFavorite = useCallback(
    async (pageId) => {
      const target = allPages.find((p) => p.id === pageId);
      if (!target) return;
      await updateDoc(doc(db, 'notion_pages', pageId), {
        isFavorite: !target.isFavorite,
      });
    },
    [allPages]
  );

  const moveToTrash = useCallback(
    async (pageId) => {
      if (!pageId) return;
      // Soft-delete page and any descendants
      const toDelete = new Set([pageId]);
      let added = true;
      while (added) {
        added = false;
        allPages.forEach((p) => {
          if (p.parentId && toDelete.has(p.parentId) && !toDelete.has(p.id)) {
            toDelete.add(p.id);
            added = true;
          }
        });
      }
      await Promise.all(
        Array.from(toDelete).map((id) =>
          updateDoc(doc(db, 'notion_pages', id), {
            isDeleted: true,
            isFavorite: false,
            updatedAt: serverTimestamp(),
          })
        )
      );
    },
    [allPages]
  );

  const restorePage = useCallback(
    async (pageId) => {
      const target = allPages.find((p) => p.id === pageId);
      if (!target) return;
      // If parent is still in trash or deleted, detach to workspace root cleanly
      const parentAlive = target.parentId
        ? pages.some((p) => p.id === target.parentId)
        : true;
      await updateDoc(doc(db, 'notion_pages', pageId), {
        isDeleted: false,
        parentId: parentAlive ? target.parentId : null,
        updatedAt: serverTimestamp(),
      });
    },
    [allPages, pages]
  );

  const deleteForever = useCallback(async (pageId) => {
    if (!pageId) return;
    await deleteDoc(doc(db, 'notion_pages', pageId));
  }, []);

  const duplicatePage = useCallback(
    async (pageId) => {
      const src = allPages.find((p) => p.id === pageId);
      if (!src) return null;
      return createPage({
        parentId: src.parentId || null,
        title: src.title ? `${src.title} (Copy)` : 'Untitled (Copy)',
        icon: src.icon || '',
        coverUrl: src.coverUrl || '',
        content: src.content || '',
        isDatabase: Boolean(src.isDatabase),
        databaseView: src.databaseView || 'table',
        properties: Array.isArray(src.properties) ? src.properties : undefined,
      });
    },
    [allPages, createPage]
  );

  const getPageById = useCallback(
    (pageId) => pages.find((p) => p.id === pageId) || null,
    [pages]
  );

  const getChildPages = useCallback(
    (parentId = null) =>
      pages.filter((p) => (p.parentId || null) === (parentId || null)),
    [pages]
  );

  const getBreadcrumbs = useCallback(
    (pageId) => {
      const chain = [];
      const visited = new Set();
      let curr = pages.find((p) => p.id === pageId);
      while (curr && !visited.has(curr.id)) {
        visited.add(curr.id);
        chain.unshift(curr);
        curr = curr.parentId ? pages.find((p) => p.id === curr.parentId) : null;
      }
      return chain;
    },
    [pages]
  );

  const value = useMemo(
    () => ({
      pages,
      allPages,
      trashedPages,
      loading,
      authorName,
      authorEmail,
      createPage,
      updatePage,
      toggleFavorite,
      moveToTrash,
      restorePage,
      deleteForever,
      duplicatePage,
      getPageById,
      getChildPages,
      getBreadcrumbs,
    }),
    [
      pages,
      allPages,
      trashedPages,
      loading,
      authorName,
      authorEmail,
      createPage,
      updatePage,
      toggleFavorite,
      moveToTrash,
      restorePage,
      deleteForever,
      duplicatePage,
      getPageById,
      getChildPages,
      getBreadcrumbs,
    ]
  );

  return (
    <NotionWorkspaceContext.Provider value={value}>
      {children}
    </NotionWorkspaceContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNotionWorkspace() {
  const ctx = useContext(NotionWorkspaceContext);
  if (!ctx) {
    throw new Error('useNotionWorkspace must be used inside NotionWorkspaceProvider');
  }
  return ctx;
}
