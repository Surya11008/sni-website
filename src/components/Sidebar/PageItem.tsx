import React, { useState } from 'react';
import { ChevronRight, ChevronDown, Plus, MoreHorizontal, Star, Trash2, Copy } from 'lucide-react';
import type { Page } from '../../types/notion';
import { useNotion } from '../../context/NotionContext';

interface PageItemProps {
  page: Page;
  level?: number;
}

export const PageItem: React.FC<PageItemProps> = ({ page, level = 0 }) => {
  const {
    pages,
    activePageId,
    setActivePageId,
    createPage,
    deletePage,
    duplicatePage,
    toggleFavorite,
  } = useNotion();

  const [isExpanded, setIsExpanded] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  // Subpages of this page
  const subpages = pages.filter((p) => p.parentId === page.id && !p.isArchived);
  const hasSubpages = subpages.length > 0;
  const isActive = activePageId === page.id;

  const handleSelect = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActivePageId(page.id);
  };

  const handleToggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExpanded(!isExpanded);
  };

  const handleAddSubpage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExpanded(true);
    createPage(page.id, 'Untitled Subpage');
  };

  return (
    <div className="select-none">
      <div
        onClick={handleSelect}
        style={{ paddingLeft: `${12 + level * 14}px` }}
        className={`group relative flex items-center justify-between py-1 px-2 rounded-md cursor-pointer text-xs font-medium transition-colors ${
          isActive
            ? 'bg-[#efeeea] text-[#37352f] dark:bg-[#2c2c2c] dark:text-[#ebebeb] font-semibold'
            : 'text-[#5f5e5b] dark:text-[#9b9b9b] hover:bg-[#efeeea] dark:hover:bg-[#2c2c2c] hover:text-[#37352f] dark:hover:text-[#ebebeb]'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {/* Expand/Collapse Chevron */}
          <button
            onClick={handleToggleExpand}
            className={`p-0.5 rounded hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-400 transition-transform ${
              hasSubpages ? 'opacity-100' : 'opacity-0 group-hover:opacity-60'
            }`}
          >
            {isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Page Emoji Icon */}
          <span className="text-base leading-none shrink-0">{page.icon || '📄'}</span>

          {/* Page Title */}
          <span className="truncate text-[13px]">{page.title || 'Untitled'}</span>
        </div>

        {/* Hover Quick Actions */}
        <div
          className={`flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity ${
            showMenu ? '!opacity-100' : ''
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            title="Add subpage"
            onClick={handleAddSubpage}
            className="p-1 rounded hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          <div className="relative">
            <button
              title="More options"
              onClick={() => setShowMenu(!showMenu)}
              className="p-1 rounded hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>

            {/* Context dropdown menu */}
            {showMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowMenu(false)}
                />
                <div className="absolute right-0 top-6 w-44 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg shadow-xl py-1 z-50 text-xs">
                  <button
                    onClick={() => {
                      toggleFavorite(page.id);
                      setShowMenu(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        page.isFavorite ? 'fill-amber-400 text-amber-500' : ''
                      }`}
                    />
                    {page.isFavorite ? 'Remove Favorite' : 'Add to Favorites'}
                  </button>

                  <button
                    onClick={() => {
                      duplicatePage(page.id);
                      setShowMenu(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Duplicate
                  </button>

                  <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />

                  <button
                    onClick={() => {
                      deletePage(page.id);
                      setShowMenu(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Page
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Nested Subpages Tree */}
      {isExpanded && hasSubpages && (
        <div className="space-y-0.5">
          {subpages.map((sub) => (
            <PageItem key={sub.id} page={sub} level={level + 1} />
          ))}
        </div>
      )}
    </div>
  );
};
