import React, { useState, useEffect, useRef } from 'react';
import { Search, Plus, ArrowRight, CornerDownLeft } from 'lucide-react';
import { useNotion } from '../../context/NotionContext';

export const CommandPalette: React.FC = () => {
  const {
    pages,
    isSearchOpen,
    setIsSearchOpen,
    setActivePageId,
    createPage,
  } = useNotion();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSearchOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isSearchOpen]);

  if (!isSearchOpen) return null;

  // Filter unarchived pages matching query
  const filteredPages = pages
    .filter((p) => !p.isArchived)
    .filter((p) => {
      const matchTitle = p.title.toLowerCase().includes(query.toLowerCase());
      const matchContent = p.blocks.some((b) =>
        b.content.toLowerCase().includes(query.toLowerCase())
      );
      return matchTitle || matchContent;
    });

  const handleSelectPage = (pageId: string) => {
    setActivePageId(pageId);
    setIsSearchOpen(false);
  };

  const handleCreateNew = () => {
    const newId = createPage(null, query.trim() || 'Untitled');
    setActivePageId(newId);
    setIsSearchOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setIsSearchOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev < filteredPages.length ? prev + 1 : prev
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex < filteredPages.length) {
        handleSelectPage(filteredPages[selectedIndex].id);
      } else {
        handleCreateNew();
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs"
        onClick={() => setIsSearchOpen(false)}
      />
      <div className="relative w-full max-w-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-150">
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 gap-3">
          <Search className="w-5 h-5 text-neutral-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search pages, notes, or blocks... (or type to create)"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            className="w-full bg-transparent text-sm text-neutral-800 dark:text-neutral-200 placeholder-neutral-400 focus:outline-hidden"
          />
          <kbd className="hidden sm:inline-block text-[10px] text-neutral-400 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 px-1.5 py-0.5 rounded font-mono">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filteredPages.map((page, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <div
                key={page.id}
                onClick={() => handleSelectPage(page.id)}
                className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer text-xs transition-colors ${
                  isSelected
                    ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white font-medium'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-base">{page.icon || '📄'}</span>
                  <div className="truncate">
                    <span className="font-medium text-neutral-800 dark:text-neutral-200">
                      {page.title || 'Untitled'}
                    </span>
                    {page.viewMode === 'board' && (
                      <span className="ml-2 text-[10px] bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 px-1.5 py-0.2 rounded font-normal">
                        Board
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 text-[11px] text-neutral-400">
                  <span>Open</span>
                  <ArrowRight className="w-3 h-3" />
                </div>
              </div>
            );
          })}

          {/* Create New Page Action */}
          {query.trim() && (
            <div
              onClick={handleCreateNew}
              className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer text-xs transition-colors ${
                selectedIndex === filteredPages.length
                  ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white font-medium'
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
              }`}
            >
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                <Plus className="w-4 h-4" />
                <span>Create page: "{query}"</span>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-neutral-400">
                <CornerDownLeft className="w-3 h-3" />
              </div>
            </div>
          )}

          {filteredPages.length === 0 && !query.trim() && (
            <div className="p-6 text-center text-xs text-neutral-400">
              Type keywords to search through your entire workspace
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
