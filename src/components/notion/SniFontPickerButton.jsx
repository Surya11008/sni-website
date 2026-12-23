import { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useBlockNoteEditor } from '@blocknote/react';
import { Type, Search, X, ChevronDown, Check } from 'lucide-react';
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

function normalizeFontKey(val = '') {
  return String(val || '')
    .split(',')[0]
    .replace(/['"]/g, '')
    .trim()
    .toLowerCase();
}

function detectActiveFontFromEditor(editor) {
  if (!editor) return '';
  try {
    const styleFont = editor.getActiveStyles?.()?.sniFont;
    if (styleFont) return normalizeFontKey(styleFont);
  } catch {
    // ignore
  }
  try {
    const sel = window.getSelection?.();
    const anchor = sel?.anchorNode;
    const el = anchor?.nodeType === 1 ? anchor : anchor?.parentElement;
    if (el) {
      const tagged = el.closest?.('[data-sni-font]');
      if (tagged) return normalizeFontKey(tagged.getAttribute('data-sni-font'));
      const computed = window.getComputedStyle(el).fontFamily;
      if (computed) return normalizeFontKey(computed);
    }
  } catch {
    // ignore
  }
  return '';
}

export default function SniFontPickerButton() {
  const editor = useBlockNoteEditor();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('telugu'); // 'telugu' | 'english'
  const [search, setSearch] = useState('');
  const [activeFontKey, setActiveFontKey] = useState(() => detectActiveFontFromEditor(editor));
  const [popupPos, setPopupPos] = useState({ top: 80, left: 16 });
  const btnRef = useRef(null);
  const popupRef = useRef(null);

  // Track active font whenever selection changes inside the editor
  useEffect(() => {
    const syncActive = () => {
      setActiveFontKey(detectActiveFontFromEditor(editor));
    };
    syncActive();
    document.addEventListener('selectionchange', syncActive);
    return () => document.removeEventListener('selectionchange', syncActive);
  }, [editor]);

  // Load fonts when popup opens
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

  // Position popup safely outside any overflow container using viewport coordinates
  const updatePopupPos = () => {
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const popupW = Math.min(340, window.innerWidth - 24);
    const popupH = Math.min(420, window.innerHeight - 32);
    let left = rect.right - popupW;
    if (left < 12) left = 12;
    if (left + popupW > window.innerWidth - 12) left = window.innerWidth - popupW - 12;

    let top = rect.bottom + 8;
    if (top + popupH > window.innerHeight - 12) {
      top = Math.max(12, rect.top - popupH - 8);
    }
    setPopupPos({ top: Math.round(top), left: Math.round(left), width: popupW, maxHeight: popupH });
  };

  useEffect(() => {
    if (!open) return undefined;
    updatePopupPos();
    const onOutside = (e) => {
      if (
        btnRef.current &&
        !btnRef.current.contains(e.target) &&
        popupRef.current &&
        !popupRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const onWin = () => updatePopupPos();
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('resize', onWin);
    window.addEventListener('scroll', onWin, true);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('resize', onWin);
      window.removeEventListener('scroll', onWin, true);
    };
  }, [open]);

  const matchedFont = useMemo(() => {
    if (!activeFontKey) return null;
    const all = [
      ...TELUGU_FONTS_CATALOG.map((f) => ({ ...f, kind: 'telugu' })),
      ...ENGLISH_FONTS_CATALOG.map((f) => ({ ...f, kind: 'english' })),
    ];
    return all.find(
      (f) =>
        normalizeFontKey(f.cssFamily) === activeFontKey ||
        normalizeFontKey(f.name) === activeFontKey
    ) || null;
  }, [activeFontKey]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = tab === 'telugu' ? TELUGU_FONTS_CATALOG : ENGLISH_FONTS_CATALOG;
    if (!q) return base;
    return base.filter(
      (f) => f.name.toLowerCase().includes(q) || (f.cssFamily || '').toLowerCase().includes(q)
    );
  }, [tab, search]);

  const handleToggle = () => {
    const nextOpen = !open;
    if (nextOpen) {
      const detected = detectActiveFontFromEditor(editor);
      setActiveFontKey(detected);
      const isTel = TELUGU_FONTS_CATALOG.some(
        (f) => normalizeFontKey(f.cssFamily) === detected || normalizeFontKey(f.name) === detected
      );
      const isEn = ENGLISH_FONTS_CATALOG.some(
        (f) => normalizeFontKey(f.cssFamily) === detected || normalizeFontKey(f.name) === detected
      );
      if (isTel) setTab('telugu');
      else if (isEn) setTab('english');
      updatePopupPos();
    }
    setOpen(nextOpen);
  };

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
      setActiveFontKey(normalizeFontKey(font.cssFamily));
    } catch (err) {
      console.warn('Could not apply font style:', err);
    }
    // Keep popup open so user can easily compare/try multiple fonts and switch Telugu/English tabs!
  };

  const resetFont = () => {
    if (!editor) return;
    try {
      const current = editor.getActiveStyles?.()?.sniFont;
      editor.focus();
      if (current) {
        editor.removeStyles({ sniFont: current });
      }
      setActiveFontKey('');
    } catch {
      // ignore
    }
  };

  const popup = open && typeof document !== 'undefined'
    ? createPortal(
        <div
          ref={popupRef}
          style={{
            position: 'fixed',
            top: `${popupPos.top}px`,
            left: `${popupPos.left}px`,
            width: `${popupPos.width || 320}px`,
            maxHeight: `${popupPos.maxHeight || 400}px`,
            zIndex: 99999,
          }}
          className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Tabs + Close */}
          <div className="flex items-center justify-between gap-1 px-2.5 pt-2.5 pb-2 border-b border-slate-100 bg-slate-50 shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setTab('telugu');
                }}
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
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setTab('english');
                }}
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
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={() => setOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
              aria-label="Close font menu"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Current Selected Font Indicator */}
          {matchedFont && (
            <div className="px-3 py-1.5 bg-amber-50 border-b border-amber-200/80 text-[11px] text-[#0F294A] flex items-center justify-between gap-2 shrink-0">
              <span className="truncate">
                Selected text: <strong>{matchedFont.name}</strong>
              </span>
              <Check className="w-3.5 h-3.5 text-[#C59B27] shrink-0" />
            </div>
          )}

          {/* Search */}
          <div className="p-2 border-b border-slate-100 shrink-0">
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
            {list.map((font, idx) => {
              const isSelected =
                activeFontKey &&
                (normalizeFontKey(font.cssFamily) === activeFontKey ||
                  normalizeFontKey(font.name) === activeFontKey);
              return (
                <button
                  key={font.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFont(font, tab === 'telugu')}
                  className={`w-full px-3 py-2 flex items-center justify-between gap-2 transition text-left cursor-pointer ${
                    isSelected
                      ? 'bg-amber-50 border-l-4 border-[#C59B27]'
                      : 'hover:bg-slate-50 border-l-4 border-transparent'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#0F294A] truncate flex items-center gap-1.5">
                      <span>
                        {tab === 'telugu' ? `${font.number}. ` : `${idx + 1}. `}
                        {font.name}
                      </span>
                      {isSelected && (
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[#C59B27] text-white">
                          Selected
                        </span>
                      )}
                    </div>
                    <div
                      className="text-sm text-slate-700 truncate"
                      style={{ fontFamily: `'${font.cssFamily}', sans-serif` }}
                    >
                      {tab === 'telugu' ? 'మన ప్రేమగల దేవుడు' : 'The quick brown fox jumps'}
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-[#C59B27] shrink-0" />}
                </button>
              );
            })}
          </div>
          {/* Footer */}
          <div className="px-2.5 py-2 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={resetFont}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
            >
              Reset
            </button>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#0F294A] text-[#F4B942] text-[11px] font-bold cursor-pointer"
            >
              <Check className="w-3 h-3" />
              <span>Done</span>
            </button>
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleToggle}
        title="Change Font (43 Telugu & 30 English Fonts)"
        className="inline-flex items-center gap-1 px-2 py-1 h-7 rounded-md text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer whitespace-nowrap max-w-[140px]"
      >
        <Type className="w-3.5 h-3.5 text-[#0F294A] shrink-0" />
        <span className="truncate">{matchedFont ? matchedFont.name : 'Font'}</span>
        <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
      </button>
      {popup}
    </>
  );
}
