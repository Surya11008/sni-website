import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Settings,
  Trash2,
  Plus,
  Sun,
  Moon,
  ChevronLeft,
  Star,
  LayoutTemplate,
  Sparkles,
} from 'lucide-react';
import { useNotion } from '../../context/NotionContext';
import { PageItem } from './PageItem';

export const Sidebar: React.FC = () => {
  const {
    pages,
    settings,
    updateSettings,
    createPage,
    setIsSearchOpen,
    setIsTrashOpen,
    setIsSettingsOpen,
    setIsTemplatesOpen,
  } = useNotion();

  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);

  // Root pages (no parent) and unarchived
  const rootPages = pages.filter((p) => p.parentId === null && !p.isArchived);
  const favoritePages = pages.filter((p) => p.isFavorite && !p.isArchived);
  const archivedPagesCount = pages.filter((p) => p.isArchived).length;

  // Handle Drag to Resize Sidebar Width
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = Math.min(Math.max(200, e.clientX), 480);
      updateSettings({ sidebarWidth: newWidth });
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, updateSettings]);

  if (!settings.sidebarOpen) {
    return null;
  }

  const sidebarWidth = settings.sidebarWidth || 240;

  return (
    <aside
      ref={sidebarRef}
      style={{ width: `${sidebarWidth}px` }}
      className="relative h-screen bg-[#f7f6f3] dark:bg-[#202020] border-r border-[#e9e9e8] dark:border-[#2f2f2f] flex flex-col justify-between shrink-0 select-none transition-none"
    >
      {/* Top Workspace Header */}
      <div className="flex flex-col min-h-0 flex-1">
        {/* Workspace Dropdown */}
        <div className="p-3 pb-2 flex items-center justify-between group">
          <div className="flex items-center gap-2 hover:bg-[#efeeea] dark:hover:bg-[#2a2a2a] p-1.5 rounded-md cursor-pointer flex-1 min-w-0 transition-colors">
            <span className="text-xl leading-none">{settings.icon}</span>
            <div className="truncate">
              <span className="text-xs font-semibold text-[#37352f] dark:text-[#ebebeb] truncate block">
                {settings.name}
              </span>
              <span className="text-[10px] text-neutral-400 truncate block">Free Plan</span>
            </div>
          </div>

          <button
            title="Collapse sidebar (Ctrl+\)"
            onClick={() => updateSettings({ sidebarOpen: false })}
            className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-[#efeeea] dark:hover:bg-[#2a2a2a] transition-colors opacity-0 group-hover:opacity-100"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Action Navigation */}
        <div className="px-2 space-y-0.5 text-xs text-[#5f5e5b] dark:text-[#9b9b9b] font-medium">
          <button
            onClick={() => setIsSearchOpen(true)}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-[#efeeea] dark:hover:bg-[#2a2a2a] hover:text-[#37352f] dark:hover:text-[#ebebeb] transition-colors"
          >
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4" />
              <span>Search</span>
            </div>
            <span className="text-[10px] text-neutral-400 font-mono bg-neutral-200/50 dark:bg-neutral-800 px-1.5 py-0.5 rounded">
              Ctrl+K
            </span>
          </button>

          <button
            onClick={() => setIsSettingsOpen(true)}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[#efeeea] dark:hover:bg-[#2a2a2a] hover:text-[#37352f] dark:hover:text-[#ebebeb] transition-colors"
          >
            <Settings className="w-4 h-4" />
            <span>Settings & Members</span>
          </button>

          <button
            onClick={() => setIsTemplatesOpen(true)}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-[#efeeea] dark:hover:bg-[#2a2a2a] hover:text-[#37352f] dark:hover:text-[#ebebeb] transition-colors text-blue-600 dark:text-blue-400"
          >
            <div className="flex items-center gap-2">
              <LayoutTemplate className="w-4 h-4" />
              <span>Templates</span>
            </div>
            <Sparkles className="w-3 h-3 text-amber-500" />
          </button>

          <button
            onClick={() => setIsTrashOpen(true)}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-[#efeeea] dark:hover:bg-[#2a2a2a] hover:text-[#37352f] dark:hover:text-[#ebebeb] transition-colors"
          >
            <div className="flex items-center gap-2">
              <Trash2 className="w-4 h-4" />
              <span>Trash</span>
            </div>
            {archivedPagesCount > 0 && (
              <span className="text-[11px] bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 px-1.5 rounded-full font-bold">
                {archivedPagesCount}
              </span>
            )}
          </button>
        </div>

        <div className="my-2 border-t border-[#e9e9e8] dark:border-[#2f2f2f] mx-3" />

        {/* Scrollable Pages Section */}
        <div className="flex-1 overflow-y-auto px-2 space-y-4">
          {/* Favorites */}
          {favoritePages.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[11px] font-semibold text-[#787774] dark:text-[#9b9b9b] flex items-center gap-1.5">
                <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                <span>Favorites</span>
              </div>
              <div className="space-y-0.5 mt-0.5">
                {favoritePages.map((page) => (
                  <PageItem key={`fav-${page.id}`} page={page} />
                ))}
              </div>
            </div>
          )}

          {/* All Workspace Pages */}
          <div>
            <div className="px-2 py-1 text-[11px] font-semibold text-[#787774] dark:text-[#9b9b9b] flex items-center justify-between">
              <span>Pages</span>
              <button
                onClick={() => createPage(null, 'Untitled')}
                title="Add Page"
                className="hover:text-neutral-700 dark:hover:text-neutral-200"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-0.5 mt-0.5">
              {rootPages.map((page) => (
                <PageItem key={page.id} page={page} />
              ))}
            </div>

            {rootPages.length === 0 && (
              <p className="px-3 py-2 text-xs text-neutral-400 italic">No pages yet</p>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Footer Actions */}
      <div className="p-2 border-t border-[#e9e9e8] dark:border-[#2f2f2f] space-y-1">
        <button
          onClick={() => createPage(null, 'Untitled', 'document')}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#5f5e5b] dark:text-[#9b9b9b] hover:bg-[#efeeea] dark:hover:bg-[#2a2a2a] hover:text-[#37352f] dark:hover:text-[#ebebeb] transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>New page</span>
        </button>

        <div className="flex items-center justify-between pt-1 border-t border-[#e9e9e8] dark:border-[#2f2f2f] px-2 text-xs text-neutral-500">
          <span className="text-[11px]">Dark Mode</span>
          <button
            onClick={() => updateSettings({ darkMode: !settings.darkMode })}
            className="p-1 rounded-md hover:bg-neutral-200/70 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 transition-colors"
            title="Toggle Dark/Light Mode"
          >
            {settings.darkMode ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Resizable Sidebar Right Handle */}
      <div
        onMouseDown={() => setIsResizing(true)}
        className="absolute top-0 right-0 w-1.5 h-full cursor-col-resize hover:bg-blue-400/50 active:bg-blue-600 transition-colors select-none"
      />
    </aside>
  );
};
