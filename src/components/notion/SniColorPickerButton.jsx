import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useBlockNoteEditor } from '@blocknote/react';
import { Pipette, Plus, X, Check, Droplet } from 'lucide-react';

// Exact Google Docs-style 8 x 10 (80 colors) palette
const COLOR_ROWS = [
  // Row 1: Grayscale
  ['#000000', '#434343', '#666666', '#999999', '#b7b7b7', '#cccccc', '#d9d9d9', '#efefef', '#f3f3f3', '#ffffff'],
  // Row 2: Vivid base colors
  ['#980000', '#ff0000', '#ff9900', '#ffff00', '#00ff00', '#00ffff', '#4a86e8', '#0000ff', '#9900ff', '#ff00ff'],
  // Row 3: Tint 3 (lightest)
  ['#e6b8af', '#f4cccc', '#fce5cd', '#fff2cc', '#d9ead3', '#d0e0e3', '#c9daf8', '#cfe2f3', '#d9d2e9', '#ead1dc'],
  // Row 4: Tint 2
  ['#dd7e6b', '#ea9999', '#f9cb9c', '#ffe599', '#b6d7a8', '#a2c4c9', '#a4c2f4', '#9fc5e8', '#b4a7d6', '#d5a6bd'],
  // Row 5: Tint 1
  ['#cc4125', '#e06666', '#f6b26b', '#ffd966', '#93c47d', '#76a5af', '#6d9eeb', '#6fa8dc', '#8e7cc3', '#c27ba0'],
  // Row 6: Shade 1
  ['#a61c00', '#cc0000', '#e69138', '#f1c232', '#6aa84f', '#45818e', '#3c78d8', '#3d85c6', '#674ea7', '#a64d79'],
  // Row 7: Shade 2
  ['#85200c', '#990000', '#b45f06', '#bf9000', '#38761d', '#134f5c', '#1155cc', '#0b5394', '#351c75', '#741b47'],
  // Row 8: Shade 3 (darkest)
  ['#5b0f00', '#660000', '#783f04', '#7f6000', '#274e13', '#0c343d', '#1c4587', '#073763', '#20124d', '#4c1130'],
];

const CUSTOM_COLORS_KEY = 'sni_editor_custom_colors';

function loadSavedCustomColors() {
  try {
    const raw = localStorage.getItem(CUSTOM_COLORS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export default function SniColorPickerButton() {
  const editor = useBlockNoteEditor();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('text'); // 'text' | 'bg'
  const [activeTextColor, setActiveTextColor] = useState('');
  const [activeBgColor, setActiveBgColor] = useState('');
  const [customColors, setCustomColors] = useState(() => loadSavedCustomColors());
  const [popupPos, setPopupPos] = useState({ top: 80, left: 16 });

  const btnRef = useRef(null);
  const popupRef = useRef(null);
  const colorInputRef = useRef(null);

  const syncActiveColors = () => {
    if (!editor) return;
    try {
      const styles = editor.getActiveStyles?.() || {};
      const nextText =
        (styles.textColor && styles.textColor !== 'default' ? styles.textColor : '') ||
        styles.sniTextColor ||
        '';
      const nextBg =
        (styles.backgroundColor && styles.backgroundColor !== 'default' ? styles.backgroundColor : '') ||
        styles.sniBgColor ||
        '';
      setActiveTextColor(nextText);
      setActiveBgColor(nextBg);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    syncActiveColors();
    document.addEventListener('selectionchange', syncActiveColors);
    return () => document.removeEventListener('selectionchange', syncActiveColors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  const updatePopupPos = () => {
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const popupW = 304;
    const popupH = 385;
    let left = rect.left;
    if (left + popupW > window.innerWidth - 12) left = window.innerWidth - popupW - 12;
    if (left < 12) left = 12;

    let top = rect.bottom + 8;
    if (top + popupH > window.innerHeight - 12) {
      top = Math.max(12, rect.top - popupH - 8);
    }
    setPopupPos({ top: Math.round(top), left: Math.round(left) });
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

  const applyColor = (hex) => {
    if (!editor) return;
    try {
      editor.focus();
      const styles = editor.getActiveStyles?.() || {};
      if (mode === 'text') {
        if (!hex) {
          if (styles.sniTextColor) editor.removeStyles({ sniTextColor: styles.sniTextColor });
          if (styles.textColor) editor.removeStyles({ textColor: styles.textColor });
          setActiveTextColor('');
        } else {
          if (styles.sniTextColor) editor.removeStyles({ sniTextColor: styles.sniTextColor });
          editor.addStyles({ textColor: hex });
          setActiveTextColor(hex);
        }
      } else {
        if (!hex) {
          if (styles.sniBgColor) editor.removeStyles({ sniBgColor: styles.sniBgColor });
          if (styles.backgroundColor) editor.removeStyles({ backgroundColor: styles.backgroundColor });
          setActiveBgColor('');
        } else {
          if (styles.sniBgColor) editor.removeStyles({ sniBgColor: styles.sniBgColor });
          editor.addStyles({ backgroundColor: hex });
          setActiveBgColor(hex);
        }
      }
    } catch (err) {
      console.warn('Color apply error:', err);
    }
  };

  const saveCustomColor = (hex) => {
    if (!hex) return;
    const normalized = hex.toLowerCase();
    const next = [normalized, ...customColors.filter((c) => c !== normalized)].slice(0, 10);
    setCustomColors(next);
    try {
      localStorage.setItem(CUSTOM_COLORS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    applyColor(normalized);
  };

  const handleEyeDropper = async () => {
    if (typeof window === 'undefined' || !('EyeDropper' in window)) {
      colorInputRef.current?.click();
      return;
    }
    try {
      const eyeDropper = new window.EyeDropper();
      const result = await eyeDropper.open();
      if (result?.sRGBHex) {
        saveCustomColor(result.sRGBHex);
      }
    } catch {
      // user cancelled eyedropper
    }
  };

  const currentColor = mode === 'text' ? activeTextColor : activeBgColor;

  const popup =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popupRef}
            style={{
              position: 'fixed',
              top: `${popupPos.top}px`,
              left: `${popupPos.left}px`,
              width: '304px',
              zIndex: 99999,
            }}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 space-y-2.5 select-none"
            onMouseDown={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mode Tabs: Text Color / Background */}
            <div className="flex items-center justify-between gap-1 border-b border-slate-100 pb-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onClick={() => setMode('text')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    mode === 'text'
                      ? 'bg-[#0F294A] text-[#F4B942]'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Text Color
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onClick={() => setMode('bg')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    mode === 'bg'
                      ? 'bg-[#0F294A] text-[#F4B942]'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Highlight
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
                aria-label="Close color picker"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* None / Clear button */}
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={() => applyColor('')}
              className="w-full flex items-center gap-2 px-2 py-1 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <Droplet className="w-4 h-4 text-slate-500" />
              <span>None</span>
            </button>

            {/* 8 x 10 Circular Swatches Grid (80 colors) */}
            <div className="space-y-1.5">
              {COLOR_ROWS.map((row, rIdx) => (
                <div key={rIdx} className="grid grid-cols-10 gap-1.5">
                  {row.map((hex) => {
                    const isPicked = currentColor?.toLowerCase() === hex.toLowerCase();
                    const isLight = rIdx === 0 && hex !== '#000000' && hex !== '#434343';
                    return (
                      <button
                        key={hex}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onClick={() => applyColor(hex)}
                        title={hex.toUpperCase()}
                        style={{ backgroundColor: hex }}
                        className={`w-6 h-6 rounded-full flex items-center justify-center transition hover:scale-115 cursor-pointer border ${
                          isPicked
                            ? 'ring-2 ring-offset-1 ring-[#0F294A] border-[#0F294A]'
                            : hex === '#ffffff' || hex === '#f3f3f3' || hex === '#efefef'
                            ? 'border-slate-300'
                            : 'border-black/10'
                        }`}
                      >
                        {isPicked && (
                          <Check
                            className={`w-3 h-3 stroke-[3] ${
                              isLight || rIdx === 2 || hex === '#ffff00' || hex === '#00ff00' || hex === '#00ffff'
                                ? 'text-slate-900'
                                : 'text-white'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* CUSTOM Row (+ Picker & Eyedropper + Saved Custom Swatches) */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold tracking-wider uppercase text-slate-500">
                  Custom
                </span>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#0F294A] text-[#F4B942] text-[10.5px] font-bold cursor-pointer"
                >
                  <Check className="w-3 h-3" />
                  <span>Done</span>
                </button>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onClick={() => colorInputRef.current?.click()}
                  title="Pick any custom color"
                  className="w-6 h-6 rounded-full border border-slate-400 hover:border-[#0F294A] hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <input
                  ref={colorInputRef}
                  type="color"
                  className="sr-only"
                  onChange={(e) => saveCustomColor(e.target.value)}
                />
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onClick={handleEyeDropper}
                  title="Pick color from screen (Eyedropper)"
                  className="w-6 h-6 rounded-full border border-slate-400 hover:border-[#0F294A] hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                >
                  <Pipette className="w-3.5 h-3.5" />
                </button>
                {customColors.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onClick={() => applyColor(hex)}
                    title={hex.toUpperCase()}
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-full border border-black/15 cursor-pointer hover:scale-110 transition ${
                      currentColor?.toLowerCase() === hex ? 'ring-2 ring-offset-1 ring-[#0F294A]' : ''
                    }`}
                  />
                ))}
              </div>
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
        onClick={() => {
          syncActiveColors();
          updatePopupPos();
          setOpen((v) => !v);
        }}
        title="Text & Highlight Colors (80+ Colors + Custom Picker)"
        className="inline-flex flex-col items-center justify-center px-1.5 h-7 rounded-md hover:bg-slate-100 transition cursor-pointer"
      >
        <span
          className="text-xs font-extrabold leading-none"
          style={{
            color: activeTextColor || '#0F294A',
            backgroundColor: activeBgColor || 'transparent',
            padding: activeBgColor ? '0 3px' : '0',
            borderRadius: '3px',
          }}
        >
          A
        </span>
        <span
          className="w-3.5 h-[3px] rounded-full mt-[1px]"
          style={{ backgroundColor: activeTextColor || '#d44c47' }}
        />
      </button>
      {popup}
    </>
  );
}
