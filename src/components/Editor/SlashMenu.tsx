import React, { useState, useEffect } from 'react';
import {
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
  Minus,
  Table as TableIcon,
  ChevronRight,
} from 'lucide-react';
import type { BlockType } from '../../types/notion';

interface SlashMenuItem {
  type: BlockType;
  title: string;
  description: string;
  icon: React.ReactNode;
}

const MENU_ITEMS: SlashMenuItem[] = [
  {
    type: 'paragraph',
    title: 'Text',
    description: 'Just start writing with plain text.',
    icon: <Type className="w-4 h-4 text-neutral-500" />,
  },
  {
    type: 'h1',
    title: 'Heading 1',
    description: 'Big section heading.',
    icon: <Heading1 className="w-4 h-4 text-neutral-500" />,
  },
  {
    type: 'h2',
    title: 'Heading 2',
    description: 'Medium section heading.',
    icon: <Heading2 className="w-4 h-4 text-neutral-500" />,
  },
  {
    type: 'h3',
    title: 'Heading 3',
    description: 'Small section heading.',
    icon: <Heading3 className="w-4 h-4 text-neutral-500" />,
  },
  {
    type: 'todo',
    title: 'To-do list',
    description: 'Track tasks with a to-do list.',
    icon: <CheckSquare className="w-4 h-4 text-neutral-500" />,
  },
  {
    type: 'bullet',
    title: 'Bulleted list',
    description: 'Create a simple bulleted list.',
    icon: <List className="w-4 h-4 text-neutral-500" />,
  },
  {
    type: 'number',
    title: 'Numbered list',
    description: 'Create a list with numbering.',
    icon: <ListOrdered className="w-4 h-4 text-neutral-500" />,
  },
  {
    type: 'toggle',
    title: 'Toggle list',
    description: 'Toggles can show and hide content inside.',
    icon: <ChevronRight className="w-4 h-4 text-neutral-500" />,
  },
  {
    type: 'callout',
    title: 'Callout',
    description: 'Make writing stand out with an icon.',
    icon: <AlertCircle className="w-4 h-4 text-neutral-500" />,
  },
  {
    type: 'quote',
    title: 'Quote',
    description: 'Capture a quote or citation.',
    icon: <Quote className="w-4 h-4 text-neutral-500" />,
  },
  {
    type: 'code',
    title: 'Code Block',
    description: 'Capture a code snippet with formatting.',
    icon: <Code className="w-4 h-4 text-neutral-500" />,
  },
  {
    type: 'divider',
    title: 'Divider',
    description: 'Visually divide blocks with a line.',
    icon: <Minus className="w-4 h-4 text-neutral-500" />,
  },
  {
    type: 'table',
    title: 'Table',
    description: 'Simple data table with rows and columns.',
    icon: <TableIcon className="w-4 h-4 text-neutral-500" />,
  },
];

interface SlashMenuProps {
  position: { top: number; left: number };
  query: string;
  onSelect: (type: BlockType) => void;
  onClose: () => void;
}

export const SlashMenu: React.FC<SlashMenuProps> = ({
  position,
  query,
  onSelect,
  onClose,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const filteredItems = MENU_ITEMS.filter(
    (item) =>
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.description.toLowerCase().includes(query.toLowerCase()) ||
      item.type.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev < filteredItems.length - 1 ? prev + 1 : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : filteredItems.length - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredItems[selectedIndex]) {
          onSelect(filteredItems[selectedIndex].type);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredItems, selectedIndex, onSelect, onClose]);

  if (filteredItems.length === 0) return null;

  return (
    <>
      <div className="fixed inset-0 z-30" onClick={onClose} />
      <div
        style={{
          top: `${Math.min(position.top, window.innerHeight - 340)}px`,
          left: `${Math.min(position.left, window.innerWidth - 300)}px`,
        }}
        className="fixed z-40 w-72 max-h-80 overflow-y-auto bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-750 rounded-xl shadow-2xl p-1.5 animate-in fade-in zoom-in-95 duration-100 text-xs"
      >
        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
          Basic Blocks
        </div>
        <div className="space-y-0.5">
          {filteredItems.map((item, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <div
                key={item.type}
                onClick={() => onSelect(item.type)}
                className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white font-medium'
                    : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                }`}
              >
                <div className="w-7 h-7 rounded-md border border-neutral-200 dark:border-neutral-700 flex items-center justify-center shrink-0 bg-white dark:bg-neutral-800 shadow-2xs">
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <div className="font-medium truncate">{item.title}</div>
                  <div className="text-[11px] text-neutral-400 truncate">
                    {item.description}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
};
