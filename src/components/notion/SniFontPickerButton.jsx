import { useState, useRef, useEffect, useMemo } from 'react';
import { useBlockNoteEditor } from '@blocknote/react';
import { Type, Search, X, ChevronDown } from 'lucide-react';
import { TELUGU_FONTS_CATALOG, loadTeluguGoogleFont } from '../../utils/teluguFonts';

export const ENGLISH_FONTS_CATALOG = [
  { id: 'inter', name: 'Inter', cssFamily: 'Inter', googleFamily: 'Inter:wght@400;600;700' },
  { id: 'roboto', name: 'Roboto', cssFamily: 'Roboto', googleFamily: 'Roboto:wght@400;500;700' },
  { id: 'poppins', name: 'Poppins', cssFamily: 'Poppins', googleFamily: 'Poppins:wght@400;600;700' },
  { id: 'montserrat', name: 'Montserrat', cssFamily: 'Montserrat', googleFamily: 'Montserrat:wght@400;600;700' },
  { id: 'open-sans', name: 'Open Sans', cssFamily: 'Open Sans', googleFamily: 'Open Sans:wght@400;600;700' },
  { id: 'lato', name: 'Lato', cssFamily: 'Lato', googleFamily: 'Lato:wght@400;700' },
  { id: 'nunito', name: 'Nunito', cssFamily: 'Nunito', googleFamily: 'Nunito:wght@400;600;700' },
  { id: 'raleway', name: 'Raleway', cssFamily: 'Raleway', googleFamily: 'Raleway:wght@400;600;700' },
  { id: 'work-sans', name: 'Work Sans', cssFamily: 'Work Sans', googleFamily: 'Work Sans:wght@400;600;700' },
  { id: 'dm-sans', name: 'DM Sans', cssFamily: 'DM Sans', googleFamily: 'DM Sans:wght@400;600;700' },
  { id: 'plus-jakarta-sans', name: 'Plus Jakarta Sans', cssFamily: 'Plus Jakarta Sans', googleFamily: 'Plus Jakarta Sans:wght@400;600;700' },
  { id: 'source-sans-3', name: 'Source Sans 3', cssFamily: 'Source Sans 3', googleFamily: 'Source Sans 3:wght@400;600;700' },
  { id: 'ubuntu', name: 'Ubuntu', cssFamily: 'Ubuntu', googleFamily: 'Ubuntu:wght@400;700' },
  { id: 'oswald', name: 'Oswald', cssFamily: 'Oswald', googleFamily: 'Oswald:wght@400;600;700' },
  { id: 'bebas-neue', name: 'Bebas Neue', cssFamily: 'Bebas Neue', googleFamily: 'Bebas Neue' },
  { id: 'playfair-display', name: 'Playfair Display', cssFamily: 'Playfair Display', googleFamily: 'Playfair Display:wght@400;600;700' },
  { id: 'merriweather', name: 'Merriweather', cssFamily: 'Merriweather', googleFamily: 'Merriweather:wght@400;700' },
  { id: 'lora', name: 'Lora', cssFamily: 'Lora', googleFamily: 'Lora:wght@400;600;700' },
  { id: 'libre-baskerville', name: 'Libre Baskerville', cssFamily: 'Libre Baskerville', googleFamily: 'Libre Baskerville:wght@400;700' },
  { id: 'crimson-text', name: 'Crimson Text', cssFamily: 'Crimson Text', googleFamily: 'Crimson Text:wght@400;600;700' },
  { id: 'cinzel', name: 'Cinzel', cssFamily: 'Cinzel', googleFamily: 'Cinzel:wght@400;600;700' },
  { id: 'cormorant-garamond', name: 'Cormorant Garamond', cssFamily: 'Cormorant Garamond', googleFamily: 'Cormorant Garamond:wght@400;600;700' },
  { id: 'dancing-script', name: 'Dancing Script', cssFamily: 'Dancing Script', googleFamily: 'Dancing Script:wght@400;700' },
  { id: 'pacifico', name: 'Pacifico', cssFamily: 'Pacifico', googleFamily: 'Pacifico' },
  { id: 'caveat', name: 'Caveat', cssFamily: 'Caveat', googleFamily: 'Caveat:wght@400;700' },
  { id: 'great-vibes', name: 'Great Vibes', cssFamily: 'Great Vibes', googleFamily: 'Great Vibes' },
  { id: 'jetbrains-mono', name: 'JetBrains Mono', cssFamily: 'JetBrains Mono', googleFamily: 'JetBrains Mono:wght@400;700' },
  { id: 'fira-code', name: 'Fira Code', cssFamily: 'Fira Code', googleFamily: 'Fira Code:wght@400;700' },
  { id: 'georgia', name: 'Georgia', cssFamily: 'Georgia', googleFamily: null },
  { id: 'times-new-roman', name: 'Times New Roman', cssFamily: 'Times New Roman', googleFamily: null },
];

const loadedEnLinks = new Set();

function loadEnglishFont(font) {
  if (!font?.googleFamily || typeof document === 'undefined') return;
  const key = font.id;
  if (loadedEnLinks.has(key)) return;
  loadedEnLinks.add(key);
  const linkId = `sni-gf-en-${font.id}`;
  if (document.getElementById(linkId)) return;
  const link = document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${font.googleFamily.replace(/\s+/g, '+')}&display=swap`;
  document.head.appendChild(link);
}

export default function SniFontPickerButton() {
  const editor = useBlockNoteEditor();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('telugu'); // 'telugu' | 'english'
  const [search, setSearch] = useState('');
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    if (tab === 'telugu') {
      TELUGU_FONTS_CATALOG.forEach((f) => {
        if (f.google) loadTeluguGoogleFont(f);
      });
    } else {
      ENGLISH_FONTS_CATALOG.forEach(loadEnglishFont);
    }
  }, [open, tab]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = tab === 'telugu' ? TELUGU_FONTS_CATALOG : ENGLISH_FONTS_CATALOG;
    if (!q) return base;
    return base.filter(
      (f) => f.name.toLowerCase().includes(q) || (f.cssFamily || '').toLowerCase().includes(q)
    );
  }, [tab, search]);

  const applyFont = (font, isTeluguFont) => {
    if (!editor) return;
    if (isTeluguFont) {
      loadTeluguGoogleFont(font);
    } else {
      loadEnglishFont(font);
    }
    try {
      editor.focus();
      editor.addStyles({ sniFont: font.cssFamily });
    } catch (err) {
      console.warn('Could not apply font style:', err);
    }
    setOpen(false);
  };

  const resetFont = () => {
    if (!editor) return;
    try {
      const current = editor.getActiveStyles?.()?.sniFont;
      editor.focus();
      if (current) {
        editor.removeStyles({ sniFont: current });
      }
    } catch {
      // ignore
    }
    setOpen(false);
  };

  return (
    <div className="relative flex items-center" ref={wrapRef}>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((v) => !v)}
        title="Change Font (43 Telugu & 30 English Fonts)"
        className="inline-flex items-center gap-1 px-2 py-1 h-7 rounded-md text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer whitespace-nowrap"
      >
        <Type className="w-3.5 h-3.5 text-[#0F294A]" />
        <span>Font</span>
        <ChevronDown className="w-3 h-3 text-slate-400" />
      </button>

      {open && (
        <div
          className="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 z-[200] overflow-hidden flex flex-col max-h-[380px]"
          onMouseDown={(e) => e.stopPropagation()}
        >
          {/* Tabs + Close */}
          <div className="flex items-center justify-between gap-1 px-2.5 pt-2.5 pb-2 border-b border-slate-100 bg-slate-50">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTab('telugu')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  tab === 'telugu'
                    ? 'bg-[#0F294A] text-[#F4B942]'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Telugu ({TELUGU_FONTS_CATALOG.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('english')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  tab === 'english'
                    ? 'bg-[#0F294A] text-[#F4B942]'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                English ({ENGLISH_FONTS_CATALOG.length})
              </button>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
              aria-label="Close font menu"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Search */}
          <div className="p-2 border-b border-slate-100">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${tab} fonts...`}
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30"
              />
            </div>
          </div>

          {/* Font List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={resetFont}
              className="w-full px-3 py-2 text-left text-[11px] font-bold text-slate-500 hover:bg-slate-50 hover:text-[#0F294A] cursor-pointer"
            >
              ↺ Default Font
            </button>
            {list.map((font, idx) => (
              <button
                key={font.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyFont(font, tab === 'telugu')}
                className="w-full px-3 py-2 flex items-center justify-between gap-2 hover:bg-amber-50/70 transition text-left cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#0F294A] truncate">
                    {tab === 'telugu' ? `${font.number}. ` : `${idx + 1}. `}
                    {font.name}
                  </div>
                  <div
                    className="text-sm text-slate-700 truncate"
                    style={{ fontFamily: `'${font.cssFamily}', sans-serif` }}
                  >
                    {tab === 'telugu' ? 'మన ప్రేమగల దేవుడు' : 'The quick brown fox jumps'}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
