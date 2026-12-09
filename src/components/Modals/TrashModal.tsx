import React from 'react';
import { X, RotateCcw, Trash2 } from 'lucide-react';
import { useNotion } from '../../context/NotionContext';

export const TrashModal: React.FC = () => {
  const {
    pages,
    isTrashOpen,
    setIsTrashOpen,
    restorePage,
    permanentDeletePage,
  } = useNotion();

  if (!isTrashOpen) return null;

  const archivedPages = pages.filter((p) => p.isArchived);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs"
        onClick={() => setIsTrashOpen(false)}
      />
      <div className="relative w-full max-w-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl p-4 z-10 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-neutral-500" />
            <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
              Trash / Archived Pages
            </h3>
          </div>
          <button
            onClick={() => setIsTrashOpen(false)}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto py-2 space-y-1">
          {archivedPages.map((page) => (
            <div
              key={page.id}
              className="flex items-center justify-between p-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800/60 text-xs border border-transparent hover:border-neutral-200 dark:hover:border-neutral-700 transition-colors"
            >
              <div className="flex items-center gap-2 truncate">
                <span className="text-base">{page.icon || '📄'}</span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200 truncate">
                  {page.title || 'Untitled'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => restorePage(page.id)}
                  title="Restore Page"
                  className="p-1.5 rounded-md hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 transition-colors flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore</span>
                </button>
                <button
                  onClick={() => {
                    if (window.confirm(`Permanently delete "${page.title}"? This cannot be undone.`)) {
                      permanentDeletePage(page.id);
                    }
                  }}
                  title="Delete permanently"
                  className="p-1.5 rounded-md hover:bg-red-100 dark:hover:bg-red-950/60 text-red-600 dark:text-red-400 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}

          {archivedPages.length === 0 && (
            <div className="py-8 text-center text-xs text-neutral-400">
              No pages in trash. All clean!
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
