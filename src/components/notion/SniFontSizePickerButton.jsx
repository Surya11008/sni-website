import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useBlockNoteEditor } from '@blocknote/react';
import { Minus, Plus, ChevronDown, X, Check } from 'lucide-react';

const MIN_SIZE = 1;
const MAX_SIZE = 500;
const ITEM_H = 34; // px height of each number row in the scroll wheel
const NUMBERS = Array.from({ length: MAX_SIZE - MIN_SIZE + 1 }, (_, i) => MIN_SIZE + i);

function detectActiveSizeFromEditor(editor) {
  if (!editor) return null;
  try {
    const styleSize = editor.getActiveStyles?.()?.sniFontSize;
    if (styleSize) {
      const n = parseInt(String(styleSize), 10);
      if (Number.isFinite(n) && n >= MIN_SIZE && n <= MAX_SIZE) return n;
    }
  } catch {
    // ignore
  }
  try {
    const sel = window.getSelection?.();
    const anchor = sel?.anchorNode;
    const el = anchor?.nodeType === 1 ? anchor : anchor?.parentElement;
    if (el) {
      const tagged = el.closest?.('[data-sni-font-size]');
      if (tagged) {
        const n = parseInt(tagged.getAttribute('data-sni-font-size') || '', 10);
        if (Number.isFinite(n) && n >= MIN_SIZE && n <= MAX_SIZE) return n;
      }
      const computed = parseFloat(window.getComputedStyle(el).fontSize);
      if (Number.isFinite(computed) && computed >= MIN_SIZE && computed <= MAX_SIZE) {
        return Math.round(computed);
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export default function SniFontSizePickerButton() {
  const editor = useBlockNoteEditor();
  const [open, setOpen] = useState(false);
  const [activeSize, setActiveSize] = useState(() => detectActiveSizeFromEditor(editor));
  const [draftSize, setDraftSize] = useState(() => detectActiveSizeFromEditor(editor) || 16);
  const [popupPos, setPopupPos] = useState({ top: 80, left: 16, width: 190 });

  const btnRef = useRef(null);
  const popupRef = useRef(null);
  const listRef = useRef(null);
  const programmaticScrollRef = useRef(false);
  const lastAppliedRef = useRef(null);

  // Track active font size whenever selection changes
  useEffect(() => {
    const sync = () => {
      const detected = detectActiveSizeFromEditor(editor);
      setActiveSize(detected);
    };
    sync();
    document.addEventListener('selectionchange', sync);
    return () => document.removeEventListener('selectionchange', sync);
  }, [editor]);

  const applySizeLive = useCallback(
    (sz) => {
      if (!editor) return;
      const clamped = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(Number(sz) || 16)));
      if (lastAppliedRef.current === clamped) return;
      lastAppliedRef.current = clamped;
      setDraftSize(clamped);
      setActiveSize(clamped);
      try {
        editor.addStyles({ sniFontSize: `${clamped}px` });
      } catch {
        // ignore
      }
    },
    [editor]
  );

  const scrollToSize = useCallback((sz, smooth = false) => {
    const el = listRef.current;
    if (!el) return;
    const clamped = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(sz)));
    const targetTop = (clamped - MIN_SIZE) * ITEM_H;
    programmaticScrollRef.current = true;
    el.scrollTo({ top: targetTop, behavior: smooth ? 'smooth' : 'auto' });
    setTimeout(() => {
      programmaticScrollRef.current = false;
    }, smooth ? 250 : 60);
  }, []);

  const updatePopupPos = () => {
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const popupW = 196;
    const popupH = 330;
    let left = rect.right - popupW;
    if (left < 12) left = 12;
    if (left + popupW > window.innerWidth - 12) left = window.innerWidth - popupW - 12;

    let top = rect.bottom + 8;
    if (top + popupH > window.innerHeight - 12) {
      top = Math.max(12, rect.top - popupH - 8);
    }
    setPopupPos({ top: Math.round(top), left: Math.round(left), width: popupW });
  };

  useEffect(() => {
    if (!open) return undefined;
    updatePopupPos();
    const initial = detectActiveSizeFromEditor(editor) || 16;
    setDraftSize(initial);
    lastAppliedRef.current = initial;
    requestAnimationFrame(() => scrollToSize(initial, false));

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
  }, [open, editor, scrollToSize]);

  const handleListScroll = () => {
    if (programmaticScrollRef.current) return;
    const el = listRef.current;
    if (!el) return;
    const idx = Math.round(el.scrollTop / ITEM_H);
    const sz = Math.min(MAX_SIZE, Math.max(MIN_SIZE, MIN_SIZE + idx));
    applySizeLive(sz);
  };

  const handleStep = (delta) => {
    const next = Math.min(MAX_SIZE, Math.max(MIN_SIZE, draftSize + delta));
    applySizeLive(next);
    scrollToSize(next, true);
  };

  const handleReset = () => {
    if (!editor) return;
    try {
      const current = editor.getActiveStyles?.()?.sniFontSize;
      editor.focus();
      if (current) editor.removeStyles({ sniFontSize: current });
      setActiveSize(null);
      setDraftSize(16);
      lastAppliedRef.current = null;
    } catch {
      // ignore
    }
    setOpen(false);
  };

  const popup =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popupRef}
            style={{
              position: 'fixed',
              top: `${popupPos.top}px`,
              left: `${popupPos.left}px`,
              width: `${popupPos.width}px`,
              zIndex: 99999,
            }}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col select-none"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-[#0F294A] uppercase tracking-wider">
                Font Size (1–500)
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close size picker"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick - / Input / + */}
            <div className="px-2.5 py-2 flex items-center justify-between gap-1.5 border-b border-slate-100 bg-white">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleStep(-1)}
                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#0F294A] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center border border-slate-300 rounded-lg px-2 py-0.5 bg-slate-50 flex-1 justify-center">
                <input
                  type="number"
                  min={MIN_SIZE}
                  max={MAX_SIZE}
                  value={draftSize}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    if (Number.isFinite(v)) {
                      const c = Math.min(MAX_SIZE, Math.max(MIN_SIZE, v));
                      applySizeLive(c);
                      scrollToSize(c, false);
                    }
                  }}
                  className="w-12 text-center font-bold text-xs text-[#0F294A] bg-transparent outline-none tabular-nums"
                />
                <span className="text-[10px] font-bold text-slate-400">px</span>
              </div>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleStep(1)}
                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#0F294A] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Live Scroll Wheel (1 to 500) */}
            <div className="relative h-[170px] bg-white overflow-hidden">
              {/* Center highlight band */}
              <div
                className="pointer-events-none absolute left-2 right-2 top-1/2 -translate-y-1/2 rounded-xl bg-amber-50/90 border border-[#C59B27]/60 z-0"
                style={{ height: `${ITEM_H}px` }}
              />
              {/* Top & bottom fade */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-white to-transparent z-10" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent z-10" />

              <div
                ref={listRef}
                onScroll={handleListScroll}
                className="relative z-10 h-full overflow-y-auto snap-y snap-mandatory scrollbar-none"
                style={{
                  paddingTop: `${(170 - ITEM_H) / 2}px`,
                  paddingBottom: `${(170 - ITEM_H) / 2}px`,
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                {NUMBERS.map((n) => {
                  const isActive = n === draftSize;
                  return (
                    <button
                      key={n}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        applySizeLive(n);
                        scrollToSize(n, true);
                      }}
                      style={{ height: `${ITEM_H}px` }}
                      className={`w-full snap-center flex items-center justify-center text-sm tabular-nums transition cursor-pointer ${
                        isActive
                          ? 'font-black text-[#0F294A] scale-110'
                          : 'font-medium text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      {n} px
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="px-2.5 py-2 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleReset}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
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
        onClick={() => {
          updatePopupPos();
          setOpen((v) => !v);
        }}
        title="Font Size (1 to 500 px — live scroll)"
        className="inline-flex items-center gap-0.5 px-2 py-1 h-7 rounded-md text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer whitespace-nowrap tabular-nums"
      >
        <span>{activeSize ? `${activeSize}px` : 'Size'}</span>
        <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
      </button>
      {popup}
    </>
  );
}
