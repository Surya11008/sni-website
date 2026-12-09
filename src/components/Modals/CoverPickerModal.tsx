import React, { useState } from 'react';
import { X, Image as ImageIcon, Link2 } from 'lucide-react';

interface CoverPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
  onRemove?: () => void;
}

const PRESET_COVERS = [
  {
    title: 'Minimal Gradients',
    images: [
      'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=1600&q=80',
      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1600&q=80',
      'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=1600&q=80',
      'https://images.unsplash.com/photo-1557683316-973673baf926?auto=format&fit=crop&w=1600&q=80',
    ],
  },
  {
    title: 'Nature & Atmosphere',
    images: [
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=80',
      'https://images.unsplash.com/photo-1511497584788-87676104235f?auto=format&fit=crop&w=1600&q=80',
      'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1600&q=80',
      'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1600&q=80',
    ],
  },
  {
    title: 'Workspace & Architecture',
    images: [
      'https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=1600&q=80',
      'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1600&q=80',
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=80',
      'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1600&q=80',
    ],
  },
];

export const CoverPickerModal: React.FC<CoverPickerModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  onRemove,
}) => {
  const [customUrl, setCustomUrl] = useState('');

  if (!isOpen) return null;

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customUrl.trim()) {
      onSelect(customUrl.trim());
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl p-5 z-10 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-neutral-500" />
            <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
              Select Page Cover
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Custom URL Input */}
        <form onSubmit={handleCustomSubmit} className="my-3 flex gap-2">
          <div className="relative flex-1">
            <Link2 className="absolute left-3 top-2.5 w-4 h-4 text-neutral-400" />
            <input
              type="url"
              placeholder="Paste any image URL..."
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/60 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-neutral-200 dark:text-neutral-900 text-xs font-medium rounded-lg transition-colors"
          >
            Apply
          </button>
        </form>

        {/* Gallery */}
        <div className="max-h-80 overflow-y-auto space-y-4 pr-1">
          {PRESET_COVERS.map((section) => (
            <div key={section.title}>
              <h4 className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">
                {section.title}
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {section.images.map((img, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      onSelect(img);
                      onClose();
                    }}
                    className="group relative h-20 rounded-lg overflow-hidden cursor-pointer border border-neutral-200/60 dark:border-neutral-800 shadow-xs hover:ring-2 hover:ring-blue-500 transition-all"
                  >
                    <img
                      src={img}
                      alt="Cover option"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {onRemove && (
          <div className="pt-3 mt-3 border-t border-neutral-100 dark:border-neutral-800 flex justify-end">
            <button
              onClick={() => {
                onRemove();
                onClose();
              }}
              className="text-xs text-red-600 dark:text-red-400 hover:underline"
            >
              Remove Cover
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
