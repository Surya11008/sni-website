import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, Check, RotateCcw, Type } from 'lucide-react';
import {
  TELUGU_FONTS_CATALOG,
  DEFAULT_TELUGU_FONT_ID,
  DEFAULT_TELUGU_STYLE_ID,
  getTeluguFontById,
  getTeluguStyleOption,
  preloadAllGoogleTeluguFonts,
  applyGlobalTeluguFont,
} from '../utils/teluguFonts';

const SAMPLE_TITLE = 'మన ప్రేమగల దేవుడు';
const SAMPLE_TEXT = 'యెహోవా నా కాపరి; నాకు లేమి కలుగదు. ప్రేమ, శాంతి, సంతోషం ఎల్లప్పుడూ మీతో ఉండుగాక.';

export default function TeluguFontModal({
  open,
  onClose,
  selectedFontId,
  selectedStyleId,
  onSelectSave,
}) {
  const [search, setSearch] = useState('');
  const [activeFontId, setActiveFontId] = useState(selectedFontId || DEFAULT_TELUGU_FONT_ID);
  const [activeStyleId, setActiveStyleId] = useState(selectedStyleId || DEFAULT_TELUGU_STYLE_ID);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setActiveFontId(selectedFontId || DEFAULT_TELUGU_FONT_ID);
    setActiveStyleId(selectedStyleId || DEFAULT_TELUGU_STYLE_ID);
    preloadAllGoogleTeluguFonts();
  }, [open, selectedFontId, selectedStyleId]);

  const activeFont = useMemo(() => getTeluguFontById(activeFontId), [activeFontId]);
  const activeStyle = useMemo(
    () => getTeluguStyleOption(activeFont, activeStyleId),
    [activeFont, activeStyleId]
  );

  const filteredFonts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return TELUGU_FONTS_CATALOG;
    return TELUGU_FONTS_CATALOG.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        String(f.number).includes(q) ||
        f.cssFamily.toLowerCase().includes(q)
    );
  }, [search]);

  if (!open) return null;

  const handlePick = async (fontId, styleId) => {
    const font = getTeluguFontById(fontId);
    const style = getTeluguStyleOption(font, styleId);
    setActiveFontId(font.id);
    setActiveStyleId(style.id);
    // Live preview across the entire site instantly!
    await applyGlobalTeluguFont(font.id, style.id, false);
  };

  const handleSaveAndClose = async () => {
    setSaving(true);
    try {
      await applyGlobalTeluguFont(activeFont.id, activeStyle.id, true);
      if (onSelectSave) {
        await onSelectSave(activeFont.id, activeStyle.id);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    await handlePick(DEFAULT_TELUGU_FONT_ID, DEFAULT_TELUGU_STYLE_ID);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Select Telugu Font & Style"
    >
      <div className="w-[96vw] h-[94vh] max-w-[1400px] bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#0F294A] text-[#F4B942] flex items-center justify-center shrink-0">
              <Type className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0F294A] truncate">
                Telugu Font &amp; Style (43 Fonts)
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500">
                Select a font and style — applies to all Telugu words across the entire website.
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
                placeholder="Search font name or #..."
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs w-44 sm:w-60 focus:outline-none focus:ring-2 focus:ring-[#C59B27]/40"
              />
            </div>
            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer transition"
              title="Reset to default (#1 Sree Krushnadevaraya)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Default (#1)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition cursor-pointer"
              aria-label="Close font selector"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Selected Preview Banner */}
        <div className="px-4 sm:px-6 py-3 bg-gradient-to-r from-[#071B3B] to-[#0F294A] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#C59B27]/25 text-[#F4B942] border border-[#C59B27]/40">
                Active: #{activeFont.number} {activeFont.name} • {activeStyle.label}
              </span>
              {!activeFont.google && (
                <span className="text-[10px] text-amber-200/90">
                  (Local/Device font — shows if installed on device)
                </span>
              )}
            </div>
            <div
              className="text-lg sm:text-2xl mt-1 leading-snug truncate"
              style={{
                fontFamily: `'${activeFont.cssFamily}', sans-serif`,
                fontWeight: activeStyle.weight,
                fontStyle: activeStyle.style,
              }}
            >
              {SAMPLE_TITLE} — {SAMPLE_TEXT}
            </div>
          </div>
        </div>

        {/* Scrollable Full Grid of All 43 Fonts */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 bg-slate-50/60">
          {filteredFonts.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500 font-medium">
              No fonts matched &ldquo;{search}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {filteredFonts.map((font) => {
                const isSelectedFont = activeFont.id === font.id;
                const displayStyle = isSelectedFont ? activeStyle : font.styles[0];

                return (
                  <div
                    key={font.id}
                    onClick={() => handlePick(font.id, isSelectedFont ? activeStyle.id : font.styles[0].id)}
                    className={`rounded-2xl p-4 border-2 transition cursor-pointer flex flex-col justify-between gap-3 bg-white shadow-2xs ${
                      isSelectedFont
                        ? 'border-[#C59B27] ring-2 ring-[#C59B27]/25 bg-amber-50/30'
                        : 'border-slate-200 hover:border-[#0F294A]/40'
                    }`}
                  >
                    <div className="space-y-2">
                      {/* Font Name Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 tabular-nums">
                              #{font.number}
                            </span>
                            <span className="text-sm font-bold text-[#0F294A] truncate">
                              {font.name}
                            </span>
                            {font.number === 1 && (
                              <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Default
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {font.google ? 'Web Font (All Devices)' : 'Device / Local Font'}
                          </span>
                        </div>
                        {isSelectedFont && (
                          <span className="w-6 h-6 rounded-full bg-[#C59B27] text-white flex items-center justify-center shrink-0">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>

                      {/* Live Telugu Preview */}
                      <div
                        className="text-xl sm:text-2xl text-slate-900 leading-snug py-1"
                        style={{
                          fontFamily: `'${font.cssFamily}', sans-serif`,
                          fontWeight: displayStyle.weight,
                          fontStyle: displayStyle.style,
                        }}
                      >
                        {SAMPLE_TITLE}
                      </div>
                      <p
                        className="text-sm text-slate-600 leading-relaxed line-clamp-2"
                        style={{
                          fontFamily: `'${font.cssFamily}', sans-serif`,
                          fontWeight: displayStyle.weight,
                          fontStyle: displayStyle.style,
                        }}
                      >
                        {SAMPLE_TEXT}
                      </p>
                    </div>

                    {/* Styles Selector (Regular, Italic, Bold, etc.) */}
                    <div
                      className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {font.styles.map((st) => {
                        const isStyleSelected = isSelectedFont && activeStyle.id === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handlePick(font.id, st.id)}
                            className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border transition cursor-pointer ${
                              isStyleSelected
                                ? 'bg-[#0F294A] text-[#F4B942] border-[#0F294A]'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-[#0F294A]/50 hover:text-[#0F294A]'
                            }`}
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Action Bar */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-600 truncate">
            Selected: <strong className="text-[#0F294A]">{activeFont.name}</strong> ({activeStyle.label})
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
              onClick={handleSaveAndClose}
              className="px-5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-[#F4B942] text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60 transition"
            >
              {saving ? 'Saving...' : 'Save Font & Style'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
