import { useState, useRef, useEffect } from 'react';
import {
  Tag,
  Paperclip,
  Calendar,
  Sparkles,
  Link as LinkIcon,
  Type,
  ChevronDown,
  Clock,
  Plus,
} from 'lucide-react';
import AllEmojisPicker from '../common/AllEmojisPicker';
import FontPickerModal from '../common/FontPickerModal';
import { cleanObjectReplacementChars, loadGoogleFont } from '../../utils/fontManager';

export function NotionToolbar({
  initialData = {},
  onTitleChange,
  onIconChange,
  pageTitle = '',
  primaryPageTitle = '',
  editable = true,
  onToggleMedia,
  onToggleMultiPage,
  onOpenEmbed,
  onToggleSchedule,
  isScheduleOpen = false,
  hasSchedule = false,
  targetPagesCount = 1,
  hasMedia = false,
  fontFamily = 'Inter',
  onFontChange,
  contentFontFamily = '',
  onContentFontChange,
  fontSize = '16px',
  onFontSizeChange,
}) {
  const [icon, setIcon] = useState(initialData.icon || '📖');
  const [title, setTitle] = useState(cleanObjectReplacementChars(initialData.title || initialData.titleEn || ''));
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [showFontPicker, setShowFontPicker] = useState(false);
  const [showFontSizeDropdown, setShowFontSizeDropdown] = useState(false);
  const [fontPickerTarget, setFontPickerTarget] = useState('title'); // 'title' | 'content'
  const [showExtraProperties, setShowExtraProperties] = useState(Boolean(hasSchedule || hasMedia));
  const [createdTimeLabel] = useState(() => {
    try {
      return new Date().toLocaleString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    } catch {
      return 'Today';
    }
  });
  const inputRef = useRef(null);
  const fontSizeDropdownRef = useRef(null);

  const FONT_SIZE_STEPS = ['12px', '13px', '14px', '15px', '16px', '18px', '20px', '22px', '24px', '26px', '28px', '32px', '36px', '40px', '48px'];

  const handleStepFontSize = (delta) => {
    const current = fontSize || '16px';
    const idx = FONT_SIZE_STEPS.indexOf(current);
    let nextIdx = idx !== -1 ? idx + delta : 4 + delta;
    if (nextIdx < 0) nextIdx = 0;
    if (nextIdx >= FONT_SIZE_STEPS.length) nextIdx = FONT_SIZE_STEPS.length - 1;
    const newSize = FONT_SIZE_STEPS[nextIdx];
    if (onFontSizeChange) onFontSizeChange(newSize);
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (fontSizeDropdownRef.current && !fontSizeDropdownRef.current.contains(e.target)) {
        setShowFontSizeDropdown(false);
      }
    };
    if (showFontSizeDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showFontSizeDropdown]);

  const incomingIcon = initialData.icon || '';
  const incomingTitle = cleanObjectReplacementChars(initialData.title || initialData.titleEn || '');
  const [prevIncoming, setPrevIncoming] = useState({ icon: incomingIcon, title: incomingTitle });
  if (incomingIcon !== prevIncoming.icon || incomingTitle !== prevIncoming.title) {
    setPrevIncoming({ icon: incomingIcon, title: incomingTitle });
    if (incomingIcon) setIcon(incomingIcon);
    if (incomingTitle) setTitle(incomingTitle);
  }

  useEffect(() => {
    if (fontFamily) {
      loadGoogleFont(fontFamily);
    }
    if (contentFontFamily) {
      loadGoogleFont(contentFontFamily);
    }
  }, [fontFamily, contentFontFamily]);

  const handleTitleChange = (e) => {
    const val = cleanObjectReplacementChars(e.target.value);
    setTitle(val);
    if (onTitleChange) onTitleChange(val);
  };

  const handleSelectIcon = (em) => {
    setIcon(em);
    setShowIconPicker(false);
    if (onIconChange) onIconChange(em);
  };

  const handleSelectFont = (fName) => {
    if (fontPickerTarget === 'title') {
      if (onFontChange) onFontChange(fName);
      // Synchronize content font if matching or unset so both change smoothly
      if (onContentFontChange && (!contentFontFamily || contentFontFamily === fontFamily)) {
        onContentFontChange(fName);
      }
    } else {
      if (onContentFontChange) onContentFontChange(fName);
    }
    setShowFontPicker(false);
  };

  return (
    <div className="pl-6 md:pl-12 pr-6 md:pr-12 pt-4 pb-2 space-y-3">
      {/* Icon Badge */}
      <div className="relative inline-block z-20">
        {editable ? (
          <button
            type="button"
            onClick={() => setShowIconPicker(!showIconPicker)}
            className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-white shadow-xl border-4 border-white flex items-center justify-center text-3xl sm:text-4xl cursor-pointer hover:scale-105 transition select-none"
            title="Change icon"
          >
            <span>{icon}</span>
          </button>
        ) : (
          <div className="w-16 h-16 rounded-2xl bg-white shadow-md border-2 border-slate-100 flex items-center justify-center text-3xl">
            {icon}
          </div>
        )}

        {/* All Emojis Picker Popover */}
        {showIconPicker && editable && (
          <div className="absolute left-0 top-full mt-2 z-50">
            <AllEmojisPicker
              selectedEmoji={icon}
              onSelectEmoji={handleSelectIcon}
              onClose={() => setShowIconPicker(false)}
              title="Select Page Icon / Emoji"
            />
          </div>
        )}
      </div>

      {/* Borderless Large Notion Title with selected Font */}
      <div>
        {editable ? (
          <input
            ref={inputRef}
            type="text"
            value={title}
            onChange={handleTitleChange}
            placeholder="New note"
            style={{ fontFamily: `'${fontFamily}', sans-serif` }}
            className="w-full text-3xl sm:text-4xl md:text-5xl font-black text-[#071B3B] bg-transparent border-none outline-none focus:ring-0 placeholder:text-slate-300 py-1 leading-tight"
          />
        ) : (
          <h1
            style={{ fontFamily: `'${fontFamily}', sans-serif` }}
            className="text-3xl sm:text-4xl md:text-5xl font-black text-[#071B3B] leading-tight py-1"
          >
            {title || 'Untitled'}
          </h1>
        )}
      </div>

      {/* Notion-style Metadata Rows (New note properties + collapsible tools) */}
      <div className="space-y-2 pb-2 border-b border-slate-100 text-xs text-slate-600">
        {/* Clean Created Time & Page row */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 py-0.5">
          <div className="flex items-center gap-2 text-slate-500">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-medium w-24 text-slate-400">Created time</span>
            <span className="font-medium text-slate-700">{createdTimeLabel}</span>
          </div>

          <div className="flex items-center gap-2">
            <Tag className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-medium text-slate-400">Page</span>
            {editable ? (
              <button
                type="button"
                onClick={onToggleMultiPage}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 text-[#071B3B] font-semibold border border-amber-200 transition cursor-pointer group"
                title="Click to shift or change destination page"
              >
                <span>{primaryPageTitle || pageTitle || 'General'}</span>
                <ChevronDown className="w-3 h-3 text-[#C59B27]" />
              </button>
            ) : (
              <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-[#071B3B] font-semibold">
                {primaryPageTitle || pageTitle || 'General'}
              </span>
            )}
            {editable && onToggleMultiPage && (
              <button
                type="button"
                onClick={onToggleMultiPage}
                className="text-[11px] font-semibold text-[#C59B27] hover:underline cursor-pointer"
              >
                {targetPagesCount > 1 ? `(${targetPagesCount} pages)` : '+ Tag'}
              </button>
            )}
          </div>
        </div>

        {/* + Add a property / Formatting & Tools Toggle */}
        {editable && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowExtraProperties((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium text-slate-400 hover:text-slate-700 hover:bg-slate-100/80 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showExtraProperties ? 'Hide properties' : 'Add a property'}</span>
            </button>
            {!showExtraProperties && (
              <button
                type="button"
                onClick={() => setShowExtraProperties(true)}
                className="text-[11px] text-slate-400 hover:text-slate-600 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/80 cursor-pointer"
              >
                {fontFamily} · {fontSize || '16px'} · Media
              </button>
            )}
            {onToggleSchedule && (
              <button
                type="button"
                onClick={onToggleSchedule}
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                  isScheduleOpen || hasSchedule
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-slate-50 hover:bg-amber-50 text-slate-600 hover:text-amber-900 border-slate-200 hover:border-amber-200'
                }`}
              >
                <Calendar className="w-3 h-3 text-[#C59B27]" />
                <span>
                  {isScheduleOpen
                    ? 'Hide Schedule & Calendar'
                    : hasSchedule
                    ? '📅 Schedule & Calendar (Set)'
                    : '+ Schedule & Calendar'}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Expandable Typography, Schedule, Media & Embed Controls */}
        {(showExtraProperties || !editable) && (
          <div className="pt-2 flex flex-wrap items-center gap-3">
            {/* Title Font Selector */}
            <div className="flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-indigo-600" />
              <span className="font-semibold text-slate-500">Title Font:</span>
              {editable ? (
                <button
                  type="button"
                  onClick={() => {
                    setFontPickerTarget('title');
                    setShowFontPicker(true);
                  }}
                  className="px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-indigo-50 hover:border-indigo-300 text-[#071B3B] font-bold text-[11px] transition cursor-pointer flex items-center gap-1.5 border border-slate-200"
                  title="Change title font or add from Google Fonts"
                >
                  <span style={{ fontFamily: `'${fontFamily}', sans-serif` }}>{fontFamily}</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
              ) : (
                <span
                  className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[#071B3B] font-bold text-[11px]"
                  style={{ fontFamily: `'${fontFamily}', sans-serif` }}
                >
                  {fontFamily}
                </span>
              )}
            </div>

            {/* Content Font Selector */}
            <div className="flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-amber-600" />
              <span className="font-semibold text-slate-500">Content Font:</span>
              {editable ? (
                <button
                  type="button"
                  onClick={() => {
                    setFontPickerTarget('content');
                    setShowFontPicker(true);
                  }}
                  className="px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-amber-50 hover:border-amber-300 text-[#071B3B] font-bold text-[11px] transition cursor-pointer flex items-center gap-1.5 border border-slate-200"
                  title="Change body/content font or add from Google Fonts"
                >
                  <span style={{ fontFamily: `'${contentFontFamily || fontFamily}', sans-serif` }}>
                    {contentFontFamily || fontFamily}
                  </span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
              ) : (
                <span
                  className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[#071B3B] font-bold text-[11px]"
                  style={{ fontFamily: `'${contentFontFamily || fontFamily}', sans-serif` }}
                >
                  {contentFontFamily || fontFamily}
                </span>
              )}
            </div>

            {/* Text Size Stepper (- / +) */}
            <div className="relative flex items-center gap-1.5" ref={fontSizeDropdownRef}>
              <span className="font-semibold text-slate-500 text-[11px]">Size:</span>
              {editable ? (
                <div className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 p-0.5 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => handleStepFontSize(-1)}
                    className="w-6 h-6 rounded-full flex items-center justify-center font-black text-slate-700 hover:bg-white hover:text-amber-600 hover:shadow-xs transition active:scale-95 cursor-pointer"
                    title="Decrease Text Size (A-)"
                  >
                    <span className="text-[11px] leading-none">A-</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFontSizeDropdown(!showFontSizeDropdown)}
                    className="px-2 text-[11px] font-bold text-[#071B3B] hover:text-[#C59B27] cursor-pointer"
                    title="Click to select specific font size"
                  >
                    {fontSize || '16px'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepFontSize(1)}
                    className="w-6 h-6 rounded-full flex items-center justify-center font-black text-slate-700 hover:bg-white hover:text-amber-600 hover:shadow-xs transition active:scale-95 cursor-pointer"
                    title="Increase Text Size (A+)"
                  >
                    <span className="text-[11px] leading-none">A+</span>
                  </button>
                </div>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[#071B3B] font-bold text-[11px]">
                  {fontSize || '16px'}
                </span>
              )}

              {/* Quick Font Size Dropdown Popover */}
              {showFontSizeDropdown && editable && (
                <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 w-32 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 max-h-48 overflow-y-auto">
                  <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Select Size
                  </div>
                  {FONT_SIZE_STEPS.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        if (onFontSizeChange) onFontSizeChange(sz);
                        setShowFontSizeDropdown(false);
                      }}
                      className={`w-full text-left px-3 py-1 text-xs flex items-center justify-between hover:bg-amber-50 ${
                        fontSize === sz ? 'font-bold text-[#C59B27] bg-amber-50/60' : 'text-slate-700'
                      }`}
                    >
                      <span>{sz}</span>
                      {fontSize === sz && <span className="text-amber-600 font-bold">✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Schedule */}
            {editable && onToggleSchedule && (
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#C59B27]" />
                <span className="font-semibold text-slate-500">Schedule:</span>
                <button
                  type="button"
                  onClick={onToggleSchedule}
                  className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] transition cursor-pointer flex items-center gap-1 ${
                    isScheduleOpen || hasSchedule
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-slate-100 hover:bg-slate-200 text-[#071B3B]'
                  }`}
                >
                  {isScheduleOpen ? 'Hide Schedule' : hasSchedule ? '📅 Scheduled (Edit)' : '+ Date & Time'}
                </button>
              </div>
            )}

            {/* Media Attachments */}
            {editable && onToggleMedia && (
              <div className="flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-semibold text-slate-500">Media:</span>
                <button
                  type="button"
                  onClick={onToggleMedia}
                  className="px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#071B3B] font-bold text-[11px] transition cursor-pointer flex items-center gap-1"
                >
                  {hasMedia ? 'Attached (View)' : '+ Attach Media'}
                </button>
              </div>
            )}

            {/* Embed / Link Preview */}
            {editable && onOpenEmbed && (
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#C59B27]" />
                <button
                  type="button"
                  onClick={onOpenEmbed}
                  className="px-2.5 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 text-[#071B3B] border border-[#C59B27]/40 font-bold text-[11px] transition cursor-pointer flex items-center gap-1 shadow-2xs"
                >
                  <LinkIcon className="w-3 h-3 text-[#C59B27]" />
                  <span>+ Embed / Link Preview</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Font Picker Modal */}
      {showFontPicker && editable && (
        <FontPickerModal
          selectedFont={fontPickerTarget === 'title' ? fontFamily : (contentFontFamily || fontFamily)}
          onSelectFont={handleSelectFont}
          onClose={() => setShowFontPicker(false)}
          title={fontPickerTarget === 'title' ? 'Select Title Font & Google Fonts' : 'Select Content Font & Google Fonts'}
        />
      )}
    </div>
  );
}
