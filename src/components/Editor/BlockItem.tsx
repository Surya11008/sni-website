import React, { useRef, useState, useEffect } from 'react';
import {
  GripVertical,
  Plus,
  Trash2,
  Copy,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  Check,
  RefreshCw,
  Palette,
  Type,
  Heading1,
  Heading2,
  Heading3,
  CheckSquare,
  List,
  ListOrdered,
  AlertCircle,
  Quote,
  Code,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { Block, BlockType } from '../../types/notion';
import { NOTION_COLORS } from '../../types/notion';
import { useNotion } from '../../context/NotionContext';

interface BlockItemProps {
  block: Block;
  pageId: string;
  index: number;
  onOpenSlashMenu: (rect: DOMRect, query: string, blockId: string) => void;
  onCloseSlashMenu: () => void;
  onFocusNext: (currentId: string) => void;
  onFocusPrev: (currentId: string) => void;
}

export const BlockItem: React.FC<BlockItemProps> = ({
  block,
  pageId,
  index,
  onOpenSlashMenu,
  onCloseSlashMenu,
  onFocusNext,
  onFocusPrev,
}) => {
  const { addBlock, updateBlock, deleteBlock, moveBlock } = useNotion();
  const [showMenu, setShowMenu] = useState(false);
  const [activeSubMenu, setActiveSubMenu] = useState<'turnInto' | 'color' | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (contentRef.current && contentRef.current.innerText !== block.content) {
      if (document.activeElement !== contentRef.current) {
        contentRef.current.innerText = block.content;
      }
    }
  }, [block.content]);

  const handleInput = () => {
    if (!contentRef.current) return;
    const text = contentRef.current.innerText;

    if (text.startsWith('/')) {
      const rect = contentRef.current.getBoundingClientRect();
      const query = text.slice(1);
      onOpenSlashMenu(rect, query, block.id);
    } else {
      onCloseSlashMenu();
    }

    updateBlock(pageId, block.id, { content: text });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onCloseSlashMenu();
      const newType = block.type === 'todo' ? 'todo' : block.type === 'bullet' ? 'bullet' : block.type === 'number' ? 'number' : 'paragraph';
      const newId = addBlock(pageId, block.id, newType, '');
      setTimeout(() => {
        document.getElementById(`block-content-${newId}`)?.focus();
      }, 20);
    } else if (e.key === 'Backspace' && (!block.content || block.content.trim() === '')) {
      if (block.type !== 'paragraph') {
        e.preventDefault();
        updateBlock(pageId, block.id, { type: 'paragraph' });
      } else {
        e.preventDefault();
        onFocusPrev(block.id);
        deleteBlock(pageId, block.id);
      }
    } else if (e.key === 'ArrowUp') {
      const selection = window.getSelection();
      if (selection && selection.focusOffset === 0) {
        onFocusPrev(block.id);
      }
    } else if (e.key === 'ArrowDown') {
      const selection = window.getSelection();
      if (selection && contentRef.current && selection.focusOffset >= contentRef.current.innerText.length) {
        onFocusNext(block.id);
      }
    }
  };

  const handleTodoToggle = () => {
    const nextChecked = !block.checked;
    updateBlock(pageId, block.id, { checked: nextChecked });
    if (nextChecked) {
      confetti({
        particleCount: 40,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#10b981', '#3b82f6', '#f59e0b'],
      });
    }
  };

  const handleToggleAccordion = () => {
    updateBlock(pageId, block.id, { isExpanded: !block.isExpanded });
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(block.content);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1500);
  };

  // Table functions
  const handleTableCellChange = (rIdx: number, cIdx: number, val: string) => {
    const current = block.tableData ? [...block.tableData.map((row) => [...row])] : [['', '']];
    if (current[rIdx]) {
      current[rIdx][cIdx] = val;
      updateBlock(pageId, block.id, { tableData: current });
    }
  };

  const handleAddTableRow = () => {
    const current = block.tableData ? [...block.tableData.map((row) => [...row])] : [['', '']];
    const cols = current[0]?.length || 2;
    current.push(new Array(cols).fill(''));
    updateBlock(pageId, block.id, { tableData: current });
  };

  const handleAddTableCol = () => {
    const current = block.tableData ? [...block.tableData.map((row) => [...row])] : [['', '']];
    const updated = current.map((row) => [...row, '']);
    updateBlock(pageId, block.id, { tableData: updated });
  };

  const turnIntoOptions: { type: BlockType; label: string; icon: React.ReactNode }[] = [
    { type: 'paragraph', label: 'Text', icon: <Type className="w-3.5 h-3.5" /> },
    { type: 'h1', label: 'Heading 1', icon: <Heading1 className="w-3.5 h-3.5" /> },
    { type: 'h2', label: 'Heading 2', icon: <Heading2 className="w-3.5 h-3.5" /> },
    { type: 'h3', label: 'Heading 3', icon: <Heading3 className="w-3.5 h-3.5" /> },
    { type: 'todo', label: 'To-do list', icon: <CheckSquare className="w-3.5 h-3.5" /> },
    { type: 'bullet', label: 'Bulleted list', icon: <List className="w-3.5 h-3.5" /> },
    { type: 'number', label: 'Numbered list', icon: <ListOrdered className="w-3.5 h-3.5" /> },
    { type: 'toggle', label: 'Toggle list', icon: <ChevronRight className="w-3.5 h-3.5" /> },
    { type: 'quote', label: 'Quote', icon: <Quote className="w-3.5 h-3.5" /> },
    { type: 'callout', label: 'Callout', icon: <AlertCircle className="w-3.5 h-3.5" /> },
    { type: 'code', label: 'Code', icon: <Code className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      style={{
        color: block.textColor || undefined,
        backgroundColor: block.bgColor || undefined,
      }}
      className="group relative flex items-start gap-1 py-1 hover:bg-neutral-50/50 dark:hover:bg-neutral-800/25 rounded-lg px-2 -mx-2 transition-colors"
    >
      {/* Left Gutter: Notion's + and :: Handles */}
      <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity mt-1 select-none shrink-0 text-neutral-400">
        <button
          onClick={() => {
            const newId = addBlock(pageId, block.id, 'paragraph', '');
            setTimeout(() => {
              document.getElementById(`block-content-${newId}`)?.focus();
            }, 20);
          }}
          title="Add a block below (+)"
          className="p-0.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 hover:text-neutral-700 dark:hover:text-neutral-200"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        <div className="relative">
          <button
            onClick={() => {
              setShowMenu(!showMenu);
              setActiveSubMenu(null);
            }}
            title="Drag to move or click for options (::)"
            className="p-0.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-grab"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </button>

          {/* Notion's Exact Block Options Menu */}
          {showMenu && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => {
                  setShowMenu(false);
                  setActiveSubMenu(null);
                }}
              />
              <div className="absolute left-6 top-0 w-48 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl py-1.5 z-40 text-xs">
                {/* Delete */}
                <button
                  onClick={() => {
                    deleteBlock(pageId, block.id);
                    setShowMenu(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400"
                >
                  <div className="flex items-center gap-2">
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </div>
                  <span className="text-[10px] text-neutral-400 font-mono">Del</span>
                </button>

                {/* Duplicate */}
                <button
                  onClick={() => {
                    addBlock(pageId, block.id, block.type, block.content);
                    setShowMenu(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                >
                  <div className="flex items-center gap-2">
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplicate</span>
                  </div>
                  <span className="text-[10px] text-neutral-400 font-mono">Ctrl+D</span>
                </button>

                {/* Turn into */}
                <div className="relative">
                  <button
                    onClick={() => setActiveSubMenu(activeSubMenu === 'turnInto' ? null : 'turnInto')}
                    className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                  >
                    <div className="flex items-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Turn into</span>
                    </div>
                    <ChevronRight className="w-3 h-3 text-neutral-400" />
                  </button>

                  {/* Submenu for Turn Into */}
                  {activeSubMenu === 'turnInto' && (
                    <div className="absolute left-full top-0 ml-1 w-44 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl py-1 z-50 max-h-60 overflow-y-auto">
                      {turnIntoOptions.map((opt) => (
                        <button
                          key={opt.type}
                          onClick={() => {
                            updateBlock(pageId, block.id, { type: opt.type });
                            setShowMenu(false);
                            setActiveSubMenu(null);
                          }}
                          className={`w-full flex items-center gap-2 px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs ${
                            block.type === opt.type ? 'font-bold text-blue-600' : 'text-neutral-700 dark:text-neutral-300'
                          }`}
                        >
                          {opt.icon}
                          <span>{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Color */}
                <div className="relative">
                  <button
                    onClick={() => setActiveSubMenu(activeSubMenu === 'color' ? null : 'color')}
                    className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                  >
                    <div className="flex items-center gap-2">
                      <Palette className="w-3.5 h-3.5" />
                      <span>Color</span>
                    </div>
                    <ChevronRight className="w-3 h-3 text-neutral-400" />
                  </button>

                  {/* Submenu for Colors */}
                  {activeSubMenu === 'color' && (
                    <div className="absolute left-full top-0 ml-1 w-48 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl py-1.5 z-50 max-h-64 overflow-y-auto">
                      <div className="text-[10px] uppercase font-semibold text-neutral-400 px-3 py-1">
                        Text Color
                      </div>
                      {NOTION_COLORS.map((col) => (
                        <button
                          key={col.name}
                          onClick={() => {
                            updateBlock(pageId, block.id, { textColor: col.value === 'inherit' ? undefined : col.value });
                            setShowMenu(false);
                            setActiveSubMenu(null);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs text-neutral-700 dark:text-neutral-300"
                        >
                          <div
                            className="w-3.5 h-3.5 rounded border border-neutral-300"
                            style={{ backgroundColor: col.value === 'inherit' ? '#37352f' : col.value }}
                          />
                          <span>{col.label}</span>
                        </button>
                      ))}

                      <div className="text-[10px] uppercase font-semibold text-neutral-400 px-3 py-1 mt-1 border-t border-neutral-100 dark:border-neutral-800">
                        Background
                      </div>
                      {NOTION_COLORS.map((col) => (
                        <button
                          key={`bg-${col.name}`}
                          onClick={() => {
                            updateBlock(pageId, block.id, { bgColor: col.bgValue === 'transparent' ? undefined : col.bgValue });
                            setShowMenu(false);
                            setActiveSubMenu(null);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs text-neutral-700 dark:text-neutral-300"
                        >
                          <div
                            className="w-3.5 h-3.5 rounded border border-neutral-300"
                            style={{ backgroundColor: col.bgValue }}
                          />
                          <span>{col.label} background</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />

                <button
                  onClick={() => {
                    moveBlock(pageId, block.id, 'up');
                    setShowMenu(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Move Up</span>
                </button>

                <button
                  onClick={() => {
                    moveBlock(pageId, block.id, 'down');
                    setShowMenu(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Move Down</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Main Block Content */}
      <div className="flex-1 min-w-0">
        {/* Paragraph */}
        {block.type === 'paragraph' && (
          <div
            id={`block-content-${block.id}`}
            ref={contentRef}
            contentEditable
            suppressContentEditableWarning
            onInput={handleInput}
            onKeyDown={handleKeyDown}
            data-placeholder="Type '/' for commands..."
            className="text-[15px] leading-relaxed outline-hidden min-h-[1.5em]"
          />
        )}

        {/* Heading 1 */}
        {block.type === 'h1' && (
          <div
            id={`block-content-${block.id}`}
            ref={contentRef}
            contentEditable
            suppressContentEditableWarning
            onInput={handleInput}
            onKeyDown={handleKeyDown}
            data-placeholder="Heading 1"
            className="text-2xl sm:text-3xl font-bold tracking-tight outline-hidden mt-3 mb-1 min-h-[1.4em]"
          />
        )}

        {/* Heading 2 */}
        {block.type === 'h2' && (
          <div
            id={`block-content-${block.id}`}
            ref={contentRef}
            contentEditable
            suppressContentEditableWarning
            onInput={handleInput}
            onKeyDown={handleKeyDown}
            data-placeholder="Heading 2"
            className="text-xl sm:text-2xl font-semibold tracking-tight outline-hidden mt-2 mb-1 min-h-[1.4em]"
          />
        )}

        {/* Heading 3 */}
        {block.type === 'h3' && (
          <div
            id={`block-content-${block.id}`}
            ref={contentRef}
            contentEditable
            suppressContentEditableWarning
            onInput={handleInput}
            onKeyDown={handleKeyDown}
            data-placeholder="Heading 3"
            className="text-lg sm:text-xl font-medium tracking-tight outline-hidden mt-1.5 mb-0.5 min-h-[1.4em]"
          />
        )}

        {/* To-Do List */}
        {block.type === 'todo' && (
          <div className="flex items-start gap-2.5">
            <input
              type="checkbox"
              checked={!!block.checked}
              onChange={handleTodoToggle}
              className="mt-1 w-4 h-4 rounded border-neutral-300 dark:border-neutral-600 text-blue-600 focus:ring-blue-500 cursor-pointer accent-blue-600"
            />
            <div
              id={`block-content-${block.id}`}
              ref={contentRef}
              contentEditable
              suppressContentEditableWarning
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              data-placeholder="To-do item"
              className={`flex-1 text-[15px] leading-relaxed outline-hidden min-h-[1.5em] ${
                block.checked
                  ? 'line-through text-neutral-400 dark:text-neutral-500'
                  : ''
              }`}
            />
          </div>
        )}

        {/* Bulleted List */}
        {block.type === 'bullet' && (
          <div className="flex items-start gap-2.5">
            <span className="text-xl leading-none mt-0.5 text-neutral-400 select-none">•</span>
            <div
              id={`block-content-${block.id}`}
              ref={contentRef}
              contentEditable
              suppressContentEditableWarning
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              data-placeholder="List item"
              className="flex-1 text-[15px] leading-relaxed outline-hidden min-h-[1.5em]"
            />
          </div>
        )}

        {/* Numbered List */}
        {block.type === 'number' && (
          <div className="flex items-start gap-2">
            <span className="text-sm font-medium text-neutral-400 min-w-[1.2rem] mt-0.5 select-none">
              {index + 1}.
            </span>
            <div
              id={`block-content-${block.id}`}
              ref={contentRef}
              contentEditable
              suppressContentEditableWarning
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              data-placeholder="List item"
              className="flex-1 text-[15px] leading-relaxed outline-hidden min-h-[1.5em]"
            />
          </div>
        )}

        {/* Toggle List (Notion Accordion) */}
        {block.type === 'toggle' && (
          <div>
            <div className="flex items-start gap-1.5">
              <button
                onClick={handleToggleAccordion}
                className="mt-1 p-0.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-500 transition-transform select-none"
              >
                <ChevronRight
                  className={`w-3.5 h-3.5 transition-transform ${
                    block.isExpanded ? 'rotate-90' : ''
                  }`}
                />
              </button>
              <div
                id={`block-content-${block.id}`}
                ref={contentRef}
                contentEditable
                suppressContentEditableWarning
                onInput={handleInput}
                onKeyDown={handleKeyDown}
                data-placeholder="Toggle heading..."
                className="flex-1 text-[15px] font-medium leading-relaxed outline-hidden min-h-[1.5em]"
              />
            </div>
            {block.isExpanded && (
              <div className="pl-6 pt-1 text-sm text-neutral-500 italic">
                (Type inside or add sub-blocks under this toggle)
              </div>
            )}
          </div>
        )}

        {/* Callout Box */}
        {block.type === 'callout' && (
          <div
            style={{ backgroundColor: block.calloutBg || '#fbf3db' }}
            className="flex items-start gap-3 p-3.5 rounded-xl border border-black/5 dark:border-white/5 text-neutral-800 dark:text-neutral-100 shadow-2xs"
          >
            <span className="text-xl leading-none select-none cursor-pointer" title="Click to change icon">
              {block.calloutIcon || '💡'}
            </span>
            <div
              id={`block-content-${block.id}`}
              ref={contentRef}
              contentEditable
              suppressContentEditableWarning
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              data-placeholder="Callout text..."
              className="flex-1 text-[14px] leading-relaxed outline-hidden min-h-[1.5em]"
            />
          </div>
        )}

        {/* Quote */}
        {block.type === 'quote' && (
          <div className="border-l-3 border-neutral-900 dark:border-neutral-100 pl-4 py-1 italic">
            <div
              id={`block-content-${block.id}`}
              ref={contentRef}
              contentEditable
              suppressContentEditableWarning
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              data-placeholder="Empty quote"
              className="text-[15px] outline-hidden min-h-[1.5em]"
            />
          </div>
        )}

        {/* Code Block */}
        {block.type === 'code' && (
          <div className="relative group/code rounded-xl bg-[#1e1e1e] text-neutral-200 p-4 font-mono text-xs my-2 shadow-xs">
            <button
              onClick={handleCopyCode}
              className="absolute right-3 top-3 p-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 opacity-0 group-hover/code:opacity-100 transition-opacity flex items-center gap-1 text-[11px]"
            >
              {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedCode ? 'Copied' : 'Copy'}</span>
            </button>
            <div
              id={`block-content-${block.id}`}
              ref={contentRef}
              contentEditable
              suppressContentEditableWarning
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              data-placeholder="// Write code here..."
              className="outline-hidden whitespace-pre-wrap min-h-[2em]"
            />
          </div>
        )}

        {/* Divider */}
        {block.type === 'divider' && (
          <div className="py-2.5">
            <hr className="border-neutral-200 dark:border-neutral-800" />
          </div>
        )}

        {/* Interactive Table */}
        {block.type === 'table' && (
          <div className="my-2 overflow-x-auto">
            <table className="w-full border-collapse border border-neutral-200 dark:border-neutral-800 text-xs">
              <tbody>
                {(block.tableData || [['', '']]).map((row, rIdx) => (
                  <tr key={rIdx} className={rIdx === 0 ? 'bg-neutral-100/70 dark:bg-neutral-800/80 font-semibold' : ''}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="border border-neutral-200 dark:border-neutral-800 p-2 min-w-[120px]">
                        <input
                          type="text"
                          value={cell}
                          onChange={(e) => handleTableCellChange(rIdx, cIdx, e.target.value)}
                          placeholder="Empty cell..."
                          className="w-full bg-transparent outline-hidden placeholder-neutral-400"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex gap-2 mt-2">
              <button
                onClick={handleAddTableRow}
                className="px-2.5 py-1 text-[11px] rounded bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 transition-colors"
              >
                + Row
              </button>
              <button
                onClick={handleAddTableCol}
                className="px-2.5 py-1 text-[11px] rounded bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 transition-colors"
              >
                + Column
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
