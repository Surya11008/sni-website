import React, { useState, useEffect } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  Link,
  Palette,
} from 'lucide-react';
import { NOTION_COLORS } from '../../types/notion';

export const FormatToolbar: React.FC = () => {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const [showColorPicker, setShowColorPicker] = useState(false);

  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
        setPosition(null);
        setShowColorPicker(false);
        return;
      }

      const text = selection.toString().trim();
      if (!text) {
        setPosition(null);
        return;
      }

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      // Only show if selection is within editor content
      if (rect.width > 0 && rect.height > 0) {
        setPosition({
          top: rect.top - 46,
          left: Math.max(10, rect.left + rect.width / 2 - 160),
        });
      }
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, []);

  if (!position) return null;

  const exec = (command: string, val: string | undefined = undefined) => {
    document.execCommand(command, false, val);
  };

  const handleLink = () => {
    const url = window.prompt('Enter link URL:');
    if (url) {
      document.execCommand('createLink', false, url);
    }
  };

  return (
    <div
      style={{
        top: `${Math.max(10, position.top)}px`,
        left: `${position.left}px`,
      }}
      className="fixed z-50 flex items-center bg-[#252525] text-white rounded-lg shadow-xl px-1.5 py-1 border border-neutral-700 text-xs animate-in fade-in zoom-in-95 duration-100"
      onMouseDown={(e) => e.preventDefault()} // Prevent losing selection
    >
      <button
        onClick={() => exec('bold')}
        title="Bold (Ctrl+B)"
        className="p-1.5 hover:bg-neutral-700 rounded transition-colors"
      >
        <Bold className="w-3.5 h-3.5" />
      </button>

      <button
        onClick={() => exec('italic')}
        title="Italic (Ctrl+I)"
        className="p-1.5 hover:bg-neutral-700 rounded transition-colors"
      >
        <Italic className="w-3.5 h-3.5" />
      </button>

      <button
        onClick={() => exec('underline')}
        title="Underline (Ctrl+U)"
        className="p-1.5 hover:bg-neutral-700 rounded transition-colors"
      >
        <Underline className="w-3.5 h-3.5" />
      </button>

      <button
        onClick={() => exec('strikeThrough')}
        title="Strikethrough"
        className="p-1.5 hover:bg-neutral-700 rounded transition-colors"
      >
        <Strikethrough className="w-3.5 h-3.5" />
      </button>

      <button
        onClick={() => {
          const selection = window.getSelection();
          if (selection && selection.toString()) {
            document.execCommand('insertHTML', false, `<code style="background: rgba(135,131,120,0.15); color: #eb5757; padding: 2px 4px; border-radius: 3px; font-family: monospace;">${selection.toString()}</code>`);
          }
        }}
        title="Inline Code"
        className="p-1.5 hover:bg-neutral-700 rounded transition-colors"
      >
        <Code className="w-3.5 h-3.5" />
      </button>

      <button
        onClick={handleLink}
        title="Link"
        className="p-1.5 hover:bg-neutral-700 rounded transition-colors"
      >
        <Link className="w-3.5 h-3.5" />
      </button>

      <div className="w-[1px] h-4 bg-neutral-700 mx-1" />

      {/* Color Picker Toggle */}
      <div className="relative">
        <button
          onClick={() => setShowColorPicker(!showColorPicker)}
          title="Color"
          className="flex items-center gap-1 p-1.5 hover:bg-neutral-700 rounded transition-colors"
        >
          <Palette className="w-3.5 h-3.5" />
          <span className="text-[10px] font-bold">A</span>
        </button>

        {showColorPicker && (
          <div className="absolute left-0 top-8 w-48 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl p-2 z-50 text-neutral-800 dark:text-neutral-200 max-h-64 overflow-y-auto">
            <div className="text-[10px] uppercase font-semibold text-neutral-400 px-2 py-1">
              Color
            </div>
            {NOTION_COLORS.map((c) => (
              <button
                key={c.name}
                onClick={() => {
                  document.execCommand('foreColor', false, c.value === 'inherit' ? '#37352f' : c.value);
                  setShowColorPicker(false);
                }}
                className="w-full flex items-center justify-between px-2 py-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs transition-colors"
              >
                <div className="flex items-center gap-2">
                  <div
                    className="w-3.5 h-3.5 rounded border border-neutral-300"
                    style={{ backgroundColor: c.value === 'inherit' ? '#37352f' : c.value }}
                  />
                  <span>{c.label}</span>
                </div>
              </button>
            ))}

            <div className="text-[10px] uppercase font-semibold text-neutral-400 px-2 py-1 mt-2 border-t border-neutral-100 dark:border-neutral-800">
              Highlight
            </div>
            {NOTION_COLORS.filter((c) => c.name !== 'default').map((c) => (
              <button
                key={`bg-${c.name}`}
                onClick={() => {
                  document.execCommand('hiliteColor', false, c.bgValue);
                  setShowColorPicker(false);
                }}
                className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs transition-colors"
              >
                <div
                  className="w-3.5 h-3.5 rounded border border-neutral-300"
                  style={{ backgroundColor: c.bgValue }}
                />
                <span>{c.label} background</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
