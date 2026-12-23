import { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, Check, RotateCcw, Sparkles } from 'lucide-react';
import {
  LOADER_STYLES,
  LOADER_CATEGORIES,
  DEFAULT_LOADER_ID,
  getLoaderById,
  setSavedLoaderId,
} from '../utils/loaderStyles';
import SniLoader from './SniLoader';

export default function LoaderStyleModal({ open, onClose, selectedLoaderId, onSelectSave }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [activeId, setActiveId] = useState(selectedLoaderId || DEFAULT_LOADER_ID);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setActiveId(selectedLoaderId || DEFAULT_LOADER_ID);
    }
  }, [open, selectedLoaderId]);

  const activeLoader = useMemo(() => getLoaderById(activeId), [activeId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return LOADER_STYLES.filter((l) => {
      if (category !== 'All' && l.cat !== category) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.cat.toLowerCase().includes(q) ||
        String(l.num).includes(q)
      );
    });
  }, [search, category]);

  if (!open) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      setSavedLoaderId(activeLoader.id);
      if (onSelectSave) {
        await onSelectSave(activeLoader.id);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Choose Loading Animation Style"
    >
      <div className="w-[96vw] h-[94vh] max-w-[1400px] bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#0F294A] text-[#F4B942] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0F294A] truncate">
                Loading Animation Styles ({LOADER_STYLES.length} Types)
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500">
                Choose the loading animation you want to see across the entire SNI website.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search 50 loaders..."
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs w-44 sm:w-56 focus:outline-none focus:ring-2 focus:ring-[#C59B27]/40"
              />
            </div>
            <button
              type="button"
              onClick={() => setActiveId(DEFAULT_LOADER_ID)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Default (#1)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition cursor-pointer"
              aria-label="Close loader picker"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Selected Preview Banner */}
        <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-[#071B3B] to-[#0F294A] text-white flex items-center justify-between gap-4 shrink-0">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#C59B27]/25 text-[#F4B942] border border-[#C59B27]/40">
              Preview: #{activeLoader.num} {activeLoader.name}
            </span>
            <p className="text-xs text-slate-200 mt-1">
              Category: {activeLoader.cat} — this animation plays whenever pages or content load.
            </p>
          </div>
          <div className="bg-white rounded-2xl px-4 py-3 shadow-lg shrink-0 w-44 sm:w-72 overflow-hidden">
            <SniLoader styleId={activeLoader.id} size="md" />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
          {LOADER_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                category === cat
                  ? 'bg-[#0F294A] text-[#F4B942]'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Scrollable 50 Live Loaders Grid */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 bg-slate-50/60">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {filtered.map((item) => {
              const isSelected = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className={`relative rounded-2xl p-4 border-2 transition cursor-pointer flex flex-col items-center justify-between gap-3 bg-white shadow-2xs ${
                    isSelected
                      ? 'border-[#C59B27] ring-2 ring-[#C59B27]/25 bg-amber-50/40'
                      : 'border-slate-200 hover:border-[#0F294A]/40'
                  }`}
                >
                  <div className="w-full flex items-center justify-between">
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 tabular-nums">
                      #{item.num}
                    </span>
                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-[#C59B27] text-white flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <div className="py-2 flex items-center justify-center">
                    <SniLoader styleId={item.id} size="sm" />
                  </div>
                  <div className="text-center">
                    <div className="text-xs font-bold text-[#0F294A] line-clamp-1">
                      {item.name}
                    </div>
                    <div className="text-[10px] text-slate-400">{item.cat}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-600 truncate">
            Selected: <strong className="text-[#0F294A]">#{activeLoader.num} {activeLoader.name}</strong>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer transition"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-[#F4B942] text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60 transition"
            >
              {saving ? 'Saving...' : 'Save Loader Style'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
