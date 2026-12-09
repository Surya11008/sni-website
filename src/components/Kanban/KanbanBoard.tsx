import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import type { Page, BoardColumn } from '../../types/notion';
import { useNotion } from '../../context/NotionContext';

interface KanbanBoardProps {
  page: Page;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({ page }) => {
  const {
    updateBoardColumns,
    addBoardCard,
    moveBoardCard,
    deleteBoardCard,
    settings,
  } = useNotion();

  const [newCardTitles, setNewCardTitles] = useState<{ [colId: string]: string }>({});
  const [activeNewCardCol, setActiveNewCardCol] = useState<string | null>(null);
  const [newColTitle, setNewColTitle] = useState('');
  const [isAddingCol, setIsAddingCol] = useState(false);

  const columns: BoardColumn[] = page.boardColumns || [
    { id: 'col-todo', title: 'To Do 📌', color: '#6366f1', items: [] },
    { id: 'col-progress', title: 'In Progress ⏳', color: '#f59e0b', items: [] },
    { id: 'col-done', title: 'Done ✅', color: '#10b981', items: [] },
  ];

  const handleAddCard = (colId: string) => {
    const title = newCardTitles[colId]?.trim();
    if (!title) return;
    addBoardCard(page.id, colId, title, 'Medium');
    setNewCardTitles((prev) => ({ ...prev, [colId]: '' }));
    setActiveNewCardCol(null);
  };

  const handleAddColumn = () => {
    if (!newColTitle.trim()) return;
    const newCol: BoardColumn = {
      id: `col-${Date.now()}`,
      title: newColTitle.trim(),
      color: '#8b5cf6',
      items: [],
    };
    updateBoardColumns(page.id, [...columns, newCol]);
    setNewColTitle('');
    setIsAddingCol(false);
  };

  const handleDeleteColumn = (colId: string) => {
    if (window.confirm('Delete this column and all its cards?')) {
      updateBoardColumns(page.id, columns.filter((c) => c.id !== colId));
    }
  };

  return (
    <div
      className={`mx-auto px-6 sm:px-12 py-6 pb-24 transition-all overflow-x-auto ${
        settings.fullWidth ? 'max-w-full' : 'max-w-6xl'
      }`}
    >
      <div className="flex items-start gap-4 pb-8 min-w-max">
        {columns.map((column, colIdx) => (
          <div
            key={column.id}
            className="w-72 sm:w-80 bg-neutral-50/80 dark:bg-[#202020] rounded-xl p-3 border border-neutral-200/70 dark:border-neutral-800 shrink-0 flex flex-col max-h-[calc(100vh-220px)] shadow-2xs"
          >
            {/* Column Header */}
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-neutral-200/60 dark:border-neutral-800">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: column.color }}
                />
                <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  {column.title}
                </h3>
                <span className="text-[11px] font-mono text-neutral-400 bg-neutral-200/60 dark:bg-neutral-800 px-1.5 py-0.2 rounded-full">
                  {column.items.length}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => setActiveNewCardCol(column.id)}
                  className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDeleteColumn(column.id)}
                  title="Delete Column"
                  className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-400 hover:text-red-500"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Cards List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {column.items.map((card) => (
                <div
                  key={card.id}
                  className="group relative bg-white dark:bg-[#282828] border border-neutral-200/80 dark:border-neutral-750 p-3 rounded-lg shadow-2xs hover:shadow-md transition-all text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-neutral-800 dark:text-neutral-100 text-[13px] leading-snug">
                      {card.title}
                    </span>
                    <button
                      onClick={() => deleteBoardCard(page.id, card.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-neutral-400 hover:text-red-500 transition-opacity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  {card.description && (
                    <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400 leading-normal line-clamp-2">
                      {card.description}
                    </p>
                  )}

                  {/* Priority & Tags */}
                  <div className="mt-3 flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-neutral-800/80 text-[10px]">
                    <div className="flex items-center gap-1.5">
                      {card.priority && (
                        <span
                          className={`px-1.5 py-0.5 rounded font-medium ${
                            card.priority === 'High'
                              ? 'bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400'
                              : card.priority === 'Medium'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                              : 'bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                          }`}
                        >
                          {card.priority}
                        </span>
                      )}
                      {(card.tags || []).map((tag, tIdx) => (
                        <span
                          key={tIdx}
                          className="bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 px-1.5 py-0.5 rounded"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>

                    {/* Move Column Arrows */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {colIdx > 0 && (
                        <button
                          title={`Move to ${columns[colIdx - 1].title}`}
                          onClick={() => moveBoardCard(page.id, card.id, columns[colIdx - 1].id)}
                          className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-400 hover:text-neutral-700"
                        >
                          <ArrowLeft className="w-3 h-3" />
                        </button>
                      )}
                      {colIdx < columns.length - 1 && (
                        <button
                          title={`Move to ${columns[colIdx + 1].title}`}
                          onClick={() => moveBoardCard(page.id, card.id, columns[colIdx + 1].id)}
                          className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-400 hover:text-neutral-700"
                        >
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {/* Add Card Form or Button */}
              {activeNewCardCol === column.id ? (
                <div className="bg-white dark:bg-[#282828] border border-blue-400 rounded-lg p-2.5 shadow-xs">
                  <textarea
                    autoFocus
                    placeholder="What needs to be done?"
                    value={newCardTitles[column.id] || ''}
                    onChange={(e) =>
                      setNewCardTitles((prev) => ({
                        ...prev,
                        [column.id]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleAddCard(column.id);
                      }
                      if (e.key === 'Escape') setActiveNewCardCol(null);
                    }}
                    className="w-full text-xs bg-transparent text-neutral-800 dark:text-neutral-200 placeholder-neutral-400 outline-hidden resize-none h-14"
                  />
                  <div className="flex items-center justify-between mt-2 pt-1 border-t border-neutral-100 dark:border-neutral-800">
                    <button
                      onClick={() => handleAddCard(column.id)}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-medium transition-colors"
                    >
                      Add Card
                    </button>
                    <button
                      onClick={() => setActiveNewCardCol(null)}
                      className="text-xs text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setActiveNewCardCol(column.id)}
                  className="w-full py-1.5 px-2 rounded-lg text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200 hover:bg-neutral-200/50 dark:hover:bg-neutral-800 transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add a card</span>
                </button>
              )}
            </div>
          </div>
        ))}

        {/* Add New Column Button / Box */}
        {isAddingCol ? (
          <div className="w-72 bg-neutral-100 dark:bg-neutral-800/80 rounded-xl p-3 border border-neutral-200 dark:border-neutral-700 shrink-0">
            <input
              autoFocus
              type="text"
              placeholder="Column title..."
              value={newColTitle}
              onChange={(e) => setNewColTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddColumn();
                if (e.key === 'Escape') setIsAddingCol(false);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-white outline-hidden mb-2"
            />
            <div className="flex gap-2">
              <button
                onClick={handleAddColumn}
                className="px-3 py-1 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 rounded text-xs font-medium"
              >
                Create
              </button>
              <button
                onClick={() => setIsAddingCol(false)}
                className="px-2 py-1 text-xs text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setIsAddingCol(true)}
            className="w-72 h-12 bg-neutral-100/60 dark:bg-[#202020]/60 hover:bg-neutral-200/60 dark:hover:bg-neutral-800/80 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add another column</span>
          </button>
        )}
      </div>
    </div>
  );
};
