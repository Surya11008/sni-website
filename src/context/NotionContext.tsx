import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';
import type { Page, Block, BlockType, BoardColumn, WorkspaceSettings } from '../types/notion';
import { initialPages, defaultSettings } from '../utils/initialData';

interface NotionContextType {
  pages: Page[];
  activePageId: string;
  activePage: Page | undefined;
  settings: WorkspaceSettings;
  isSearchOpen: boolean;
  isTrashOpen: boolean;
  isSettingsOpen: boolean;
  isTemplatesOpen: boolean;
  isShareOpen: boolean;
  setActivePageId: (id: string) => void;
  createPage: (parentId?: string | null, title?: string, viewMode?: 'document' | 'board') => string;
  updatePage: (id: string, updates: Partial<Page>) => void;
  deletePage: (id: string) => void;
  restorePage: (id: string) => void;
  permanentDeletePage: (id: string) => void;
  duplicatePage: (id: string) => string;
  toggleFavorite: (id: string) => void;
  updateSettings: (updates: Partial<WorkspaceSettings>) => void;
  addBlock: (pageId: string, afterBlockId: string | null, type?: BlockType, content?: string) => string;
  updateBlock: (pageId: string, blockId: string, updates: Partial<Block>) => void;
  deleteBlock: (pageId: string, blockId: string) => void;
  moveBlock: (pageId: string, blockId: string, direction: 'up' | 'down') => void;
  updateBoardColumns: (pageId: string, columns: BoardColumn[]) => void;
  addBoardCard: (pageId: string, columnId: string, title: string, priority?: 'Low' | 'Medium' | 'High') => void;
  moveBoardCard: (pageId: string, cardId: string, targetColId: string) => void;
  deleteBoardCard: (pageId: string, cardId: string) => void;
  exportPageMarkdown: (pageId: string) => void;
  exportPageJson: (pageId: string) => void;
  setIsSearchOpen: (open: boolean) => void;
  setIsTrashOpen: (open: boolean) => void;
  setIsSettingsOpen: (open: boolean) => void;
  setIsTemplatesOpen: (open: boolean) => void;
  setIsShareOpen: (open: boolean) => void;
  applyTemplate: (template: { title: string; icon: string; blocks: Block[]; viewMode?: 'document' | 'board'; boardColumns?: BoardColumn[] }) => void;
}

const NotionContext = createContext<NotionContextType | undefined>(undefined);

const STORAGE_KEY_PAGES = 'notion_clone_pages_v2';
const STORAGE_KEY_SETTINGS = 'notion_clone_settings_v2';

export const NotionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [pages, setPages] = useState<Page[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PAGES);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to load pages from localStorage', e);
    }
    return initialPages;
  });

  const [settings, setSettings] = useState<WorkspaceSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (saved) return { ...defaultSettings, ...JSON.parse(saved) };
    } catch (e) {
      console.error('Failed to load settings from localStorage', e);
    }
    return defaultSettings;
  });

  const [activePageId, setActivePageId] = useState<string>(() => {
    return pages.length > 0 ? pages[0].id : '';
  });

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isTrashOpen, setIsTrashOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);

  const cloudHydratedRef = useRef(false);
  const lastCloudSnapshotRef = useRef('');

  // Load workspace from Firebase Firestore and stay in sync
  useEffect(() => {
    const wsRef = doc(db, 'notion_workspace', 'sni_main');
    const unsub = onSnapshot(
      wsRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          try {
            const nextPages: Page[] = data.pagesJson ? JSON.parse(data.pagesJson) : initialPages;
            const nextSettings: WorkspaceSettings = data.settingsJson
              ? { ...defaultSettings, ...JSON.parse(data.settingsJson) }
              : defaultSettings;
            const incomingSnapshot = JSON.stringify({ pages: nextPages, settings: nextSettings });
            if (incomingSnapshot !== lastCloudSnapshotRef.current) {
              lastCloudSnapshotRef.current = incomingSnapshot;
              setPages(nextPages);
              setSettings(nextSettings);
              setActivePageId((prevId) =>
                nextPages.some((p) => p.id === prevId && !p.isArchived)
                  ? prevId
                  : nextPages.find((p) => !p.isArchived)?.id || ''
              );
            }
          } catch (err) {
            console.warn('Workspace cloud parse fallback:', err);
          }
        }
        cloudHydratedRef.current = true;
      },
      (err) => {
        console.warn('Firestore workspace sync offline fallback:', err);
        cloudHydratedRef.current = true;
      }
    );
    return () => unsub();
  }, []);

  // Sync to localStorage & debounced Firestore persistence
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PAGES, JSON.stringify(pages));
    } catch {
      // ignore
    }
  }, [pages]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    } catch {
      // ignore
    }
    if (settings.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings]);

  useEffect(() => {
    if (!cloudHydratedRef.current) return;
    const snapshot = JSON.stringify({ pages, settings });
    if (snapshot === lastCloudSnapshotRef.current) return;

    const timer = setTimeout(async () => {
      try {
        lastCloudSnapshotRef.current = snapshot;
        await setDoc(
          doc(db, 'notion_workspace', 'sni_main'),
          {
            pagesJson: JSON.stringify(pages),
            settingsJson: JSON.stringify(settings),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        console.warn('Workspace Firestore save skipped:', err);
      }
    }, 900);

    return () => clearTimeout(timer);
  }, [pages, settings]);

  // Keyboard shortcut Ctrl/Cmd + K for search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const activePage = pages.find((p) => p.id === activePageId);

  const updateSettings = (updates: Partial<WorkspaceSettings>) => {
    setSettings((prev) => ({ ...prev, ...updates }));
  };

  const createPage = (
    parentId: string | null = null,
    title: string = 'Untitled',
    viewMode: 'document' | 'board' = 'document'
  ): string => {
    const newId = `page-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newPage: Page = {
      id: newId,
      title: title || 'Untitled',
      icon: viewMode === 'board' ? '📋' : '📄',
      coverImage: null,
      parentId,
      isFavorite: false,
      isArchived: false,
      viewMode,
      smallText: false,
      fullWidth: false,
      isLocked: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      blocks: [
        {
          id: `block-${Date.now()}`,
          type: 'paragraph',
          content: '',
        },
      ],
      boardColumns: viewMode === 'board' ? [
        { id: `col-1-${Date.now()}`, title: 'To Do 📌', color: '#6366f1', items: [] },
        { id: `col-2-${Date.now()}`, title: 'In Progress ⏳', color: '#f59e0b', items: [] },
        { id: `col-3-${Date.now()}`, title: 'Done ✅', color: '#10b981', items: [] },
      ] : undefined,
    };

    setPages((prev) => [newPage, ...prev]);
    setActivePageId(newId);
    return newId;
  };

  const applyTemplate = (template: {
    title: string;
    icon: string;
    blocks: Block[];
    viewMode?: 'document' | 'board';
    boardColumns?: BoardColumn[];
  }) => {
    const newId = `page-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newPage: Page = {
      id: newId,
      title: template.title,
      icon: template.icon,
      coverImage: null,
      parentId: null,
      isFavorite: false,
      isArchived: false,
      viewMode: template.viewMode || 'document',
      smallText: false,
      fullWidth: false,
      isLocked: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      blocks: template.blocks.map((b) => ({
        ...b,
        id: `block-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      })),
      boardColumns: template.boardColumns,
    };
    setPages((prev) => [newPage, ...prev]);
    setActivePageId(newId);
  };

  const updatePage = (id: string, updates: Partial<Page>) => {
    setPages((prev) =>
      prev.map((page) => (page.id === id ? { ...page, ...updates, updatedAt: Date.now() } : page))
    );
  };

  const deletePage = (id: string) => {
    setPages((prev) =>
      prev.map((page) => (page.id === id ? { ...page, isArchived: true } : page))
    );
    if (activePageId === id) {
      const remaining = pages.filter((p) => p.id !== id && !p.isArchived);
      if (remaining.length > 0) {
        setActivePageId(remaining[0].id);
      }
    }
  };

  const restorePage = (id: string) => {
    setPages((prev) =>
      prev.map((page) => (page.id === id ? { ...page, isArchived: false } : page))
    );
    setActivePageId(id);
  };

  const permanentDeletePage = (id: string) => {
    setPages((prev) => prev.filter((page) => page.id !== id));
  };

  const duplicatePage = (id: string): string => {
    const target = pages.find((p) => p.id === id);
    if (!target) return '';
    const newId = `page-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const cloned: Page = {
      ...target,
      id: newId,
      title: `${target.title} (Copy)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      blocks: target.blocks.map((b) => ({
        ...b,
        id: `block-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      })),
    };
    setPages((prev) => [cloned, ...prev]);
    setActivePageId(newId);
    return newId;
  };

  const toggleFavorite = (id: string) => {
    setPages((prev) =>
      prev.map((page) => (page.id === id ? { ...page, isFavorite: !page.isFavorite } : page))
    );
  };

  // Block manipulations
  const addBlock = (
    pageId: string,
    afterBlockId: string | null,
    type: BlockType = 'paragraph',
    content: string = ''
  ): string => {
    const newBlockId = `block-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newBlock: Block = {
      id: newBlockId,
      type,
      content,
      checked: type === 'todo' ? false : undefined,
      isExpanded: type === 'toggle' ? true : undefined,
      calloutIcon: type === 'callout' ? '💡' : undefined,
      calloutBg: type === 'callout' ? '#fbf3db' : undefined,
      tableData: type === 'table' ? [
        ['Column 1', 'Column 2', 'Column 3'],
        ['Data 1', 'Data 2', 'Data 3'],
        ['Data 4', 'Data 5', 'Data 6'],
      ] : undefined,
    };

    setPages((prev) =>
      prev.map((page) => {
        if (page.id !== pageId) return page;
        if (!afterBlockId) {
          return { ...page, blocks: [...page.blocks, newBlock], updatedAt: Date.now() };
        }
        const index = page.blocks.findIndex((b) => b.id === afterBlockId);
        if (index === -1) {
          return { ...page, blocks: [...page.blocks, newBlock], updatedAt: Date.now() };
        }
        const newBlocks = [...page.blocks];
        newBlocks.splice(index + 1, 0, newBlock);
        return { ...page, blocks: newBlocks, updatedAt: Date.now() };
      })
    );

    return newBlockId;
  };

  const updateBlock = (pageId: string, blockId: string, updates: Partial<Block>) => {
    setPages((prev) =>
      prev.map((page) => {
        if (page.id !== pageId) return page;
        return {
          ...page,
          blocks: page.blocks.map((b) => (b.id === blockId ? { ...b, ...updates } : b)),
          updatedAt: Date.now(),
        };
      })
    );
  };

  const deleteBlock = (pageId: string, blockId: string) => {
    setPages((prev) =>
      prev.map((page) => {
        if (page.id !== pageId) return page;
        if (page.blocks.length <= 1) {
          return {
            ...page,
            blocks: [{ id: `block-${Date.now()}`, type: 'paragraph', content: '' }],
            updatedAt: Date.now(),
          };
        }
        return {
          ...page,
          blocks: page.blocks.filter((b) => b.id !== blockId),
          updatedAt: Date.now(),
        };
      })
    );
  };

  const moveBlock = (pageId: string, blockId: string, direction: 'up' | 'down') => {
    setPages((prev) =>
      prev.map((page) => {
        if (page.id !== pageId) return page;
        const index = page.blocks.findIndex((b) => b.id === blockId);
        if (index === -1) return page;
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= page.blocks.length) return page;

        const newBlocks = [...page.blocks];
        const [moved] = newBlocks.splice(index, 1);
        newBlocks.splice(targetIndex, 0, moved);
        return { ...page, blocks: newBlocks, updatedAt: Date.now() };
      })
    );
  };

  // Kanban operations
  const updateBoardColumns = (pageId: string, columns: BoardColumn[]) => {
    setPages((prev) =>
      prev.map((page) => (page.id === pageId ? { ...page, boardColumns: columns, updatedAt: Date.now() } : page))
    );
  };

  const addBoardCard = (pageId: string, columnId: string, title: string, priority: 'Low' | 'Medium' | 'High' = 'Medium') => {
    const cardId = `card-${Date.now()}`;
    setPages((prev) =>
      prev.map((page) => {
        if (page.id !== pageId || !page.boardColumns) return page;
        return {
          ...page,
          boardColumns: page.boardColumns.map((col) => {
            if (col.id !== columnId) return col;
            return {
              ...col,
              items: [
                ...col.items,
                { id: cardId, title, priority, tags: ['Task'] },
              ],
            };
          }),
          updatedAt: Date.now(),
        };
      })
    );
  };

  const moveBoardCard = (pageId: string, cardId: string, targetColId: string) => {
    setPages((prev) =>
      prev.map((page) => {
        if (page.id !== pageId || !page.boardColumns) return page;
        let cardToMove: any = null;
        const cleanedColumns = page.boardColumns.map((col) => {
          const found = col.items.find((item) => item.id === cardId);
          if (found) cardToMove = found;
          return {
            ...col,
            items: col.items.filter((item) => item.id !== cardId),
          };
        });

        if (!cardToMove) return page;

        const updatedColumns = cleanedColumns.map((col) => {
          if (col.id !== targetColId) return col;
          return {
            ...col,
            items: [...col.items, cardToMove],
          };
        });

        return { ...page, boardColumns: updatedColumns, updatedAt: Date.now() };
      })
    );
  };

  const deleteBoardCard = (pageId: string, cardId: string) => {
    setPages((prev) =>
      prev.map((page) => {
        if (page.id !== pageId || !page.boardColumns) return page;
        return {
          ...page,
          boardColumns: page.boardColumns.map((col) => ({
            ...col,
            items: col.items.filter((i) => i.id !== cardId),
          })),
        };
      })
    );
  };

  // Export functions
  const exportPageMarkdown = (pageId: string) => {
    const page = pages.find((p) => p.id === pageId);
    if (!page) return;
    let md = `# ${page.icon} ${page.title}\n\n`;
    page.blocks.forEach((b) => {
      if (b.type === 'h1') md += `# ${b.content}\n\n`;
      else if (b.type === 'h2') md += `## ${b.content}\n\n`;
      else if (b.type === 'h3') md += `### ${b.content}\n\n`;
      else if (b.type === 'todo') md += `- [${b.checked ? 'x' : ' '}] ${b.content}\n`;
      else if (b.type === 'bullet') md += `- ${b.content}\n`;
      else if (b.type === 'number') md += `1. ${b.content}\n`;
      else if (b.type === 'toggle') md += `<details><summary>${b.content}</summary></details>\n\n`;
      else if (b.type === 'callout') md += `> 💡 ${b.content}\n\n`;
      else if (b.type === 'quote') md += `> ${b.content}\n\n`;
      else if (b.type === 'code') md += `\`\`\`${b.language || ''}\n${b.content}\n\`\`\`\n\n`;
      else if (b.type === 'divider') md += `---\n\n`;
      else md += `${b.content}\n\n`;
    });

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${page.title.toLowerCase().replace(/[^a-z0-9]/gi, '_')}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportPageJson = (pageId: string) => {
    const page = pages.find((p) => p.id === pageId);
    if (!page) return;
    const blob = new Blob([JSON.stringify(page, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${page.title.toLowerCase().replace(/[^a-z0-9]/gi, '_')}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <NotionContext.Provider
      value={{
        pages,
        activePageId,
        activePage,
        settings,
        isSearchOpen,
        isTrashOpen,
        isSettingsOpen,
        isTemplatesOpen,
        isShareOpen,
        setActivePageId,
        createPage,
        updatePage,
        deletePage,
        restorePage,
        permanentDeletePage,
        duplicatePage,
        toggleFavorite,
        updateSettings,
        addBlock,
        updateBlock,
        deleteBlock,
        moveBlock,
        updateBoardColumns,
        addBoardCard,
        moveBoardCard,
        deleteBoardCard,
        exportPageMarkdown,
        exportPageJson,
        setIsSearchOpen,
        setIsTrashOpen,
        setIsSettingsOpen,
        setIsTemplatesOpen,
        setIsShareOpen,
        applyTemplate,
      }}
    >
      {children}
    </NotionContext.Provider>
  );
};

export const useNotion = () => {
  const context = useContext(NotionContext);
  if (!context) throw new Error('useNotion must be used within a NotionProvider');
  return context;
};
