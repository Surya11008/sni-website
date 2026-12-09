import React from 'react';
import { X } from 'lucide-react';

interface EmojiPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (emoji: string) => void;
  onRemove?: () => void;
}

const EMOJI_CATEGORIES = [
  {
    name: 'Popular & Work',
    emojis: ['📄', '📝', '📋', '🎯', '🚀', '💡', '🔥', '✨', '⚡', '📌', '📊', '💼', '📅', '⏰', '🎉', '🌟'],
  },
  {
    name: 'Tech & Code',
    emojis: ['💻', '🖥️', '⌨️', '📱', '🤖', '📐', '⚙️', '🔧', '📦', '🗄️', '🔒', '🔑', '🏷️', '🌐', '📡', '🔋'],
  },
  {
    name: 'Smileys & Expressions',
    emojis: ['😀', '😎', '🤓', '🥳', '🤔', '🙌', '👍', '✌️', '💪', '❤️', '🧡', '💛', '💚', '💙', '💜', '🌈'],
  },
  {
    name: 'Nature & Places',
    emojis: ['🌱', '🌲', '🌴', '🌸', '🌊', '☀️', '🌙', '⭐', '☕', '🍕', '🏠', '🚀', '✈️', '🏝️', '🎨', '📚'],
  },
];

export const EmojiPickerModal: React.FC<EmojiPickerModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  onRemove,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl p-4 z-10 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
            Choose an Emoji Icon
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto py-2 space-y-3">
          {EMOJI_CATEGORIES.map((cat) => (
            <div key={cat.name}>
              <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">
                {cat.name}
              </div>
              <div className="grid grid-cols-8 gap-1.5">
                {cat.emojis.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => {
                      onSelect(emoji);
                      onClose();
                    }}
                    className="h-9 w-9 text-xl flex items-center justify-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {onRemove && (
          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex justify-end">
            <button
              onClick={() => {
                onRemove();
                onClose();
              }}
              className="text-xs text-red-600 dark:text-red-400 hover:underline"
            >
              Remove Icon
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
