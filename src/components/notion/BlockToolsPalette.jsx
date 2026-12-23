import { useMemo, useState } from 'react';
import { Search, X, Sparkles } from 'lucide-react';
import { TOOL_CATEGORIES, getBlockToolsCatalog } from './blockToolsCatalog';

export default function BlockToolsPalette({ open, onClose, onSelectTool }) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');

  const tools = useMemo(() => (open ? getBlockToolsCatalog() : []), [open]);

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tools.filter((t) => {
      if (activeCategory !== 'all' && t.category !== activeCategory) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.keywords || []).some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [tools, query, activeCategory]);

  if (!open) return null;

  return (
    <div
      className="mt-2 rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden animate-in fade-in duration-150"
      role="dialog"
      aria-label="Block Tools Palette"
    >
      {/* Header & Search */}
      <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#0F294A] to-[#173B6B] text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-[#F4B942] shrink-0" />
          <span className="text-xs font-extrabold tracking-wide truncate">
            Free-Note Block Tools ({tools.length}+ Useful Tools)
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-white/15 text-white/80 hover:text-white transition cursor-pointer"
          aria-label="Close tools palette"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 border-b border-slate-100 space-y-2.5 bg-slate-50/70">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 118+ tools (e.g. table, bible, sermon, youtube, code, todo, template, export)..."
            className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20"
            autoFocus
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
          {TOOL_CATEGORIES.map((cat) => {
            const count =
              cat.id === 'all'
                ? tools.length
                : tools.filter((t) => t.category === cat.id).length;
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer border ${
                  active
                    ? 'bg-[#0F294A] text-white border-[#0F294A] shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`text-[10px] px-1 rounded-full ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tool Grid */}
      <div className="p-3 max-h-[320px] overflow-y-auto">
        {filteredTools.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No tools matched “{query}”. Try another keyword.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {filteredTools.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool)}
                className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200/80 bg-white hover:bg-amber-50/70 hover:border-[#C59B27]/60 text-left transition cursor-pointer group"
              >
                <span className="w-8 h-8 rounded-lg bg-slate-100 group-hover:bg-amber-100 flex items-center justify-center text-sm font-bold text-[#0F294A] shrink-0">
                  {tool.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800 group-hover:text-[#0F294A] truncate">
                    {tool.title}
                  </div>
                  <div className="text-[10.5px] text-slate-500 line-clamp-1 mt-0.5">
                    {tool.description}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[10.5px] text-slate-500">
        <span>Showing {filteredTools.length} of {tools.length} working tools</span>
        <span>Tip: You can also type <kbd className="px-1 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">/</kbd> anywhere in the note</span>
      </div>
    </div>
  );
}
