import { useState, useRef, useEffect } from 'react';
import {
  Paperclip,
  Calendar,
  Sparkles,
  Link as LinkIcon,
  Type,
  ChevronDown,
  Clock,
  Plus,
  Smile,
  Image as ImageIcon,
  LayoutTemplate,
  User,
  Hash,
  ArrowUpRight,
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
  hasSchedule = false,
  targetPagesCount = 1,
  hasMedia = false,
  fontFamily = 'Inter',
  onFontChange,
  contentFontFamily = '',
  onContentFontChange,
  fontSize = '16px',
  onFontSizeChange,
  authorName = 'SNI Member',
  projectTitle = '',
  docType = '',
  onDocTypeChange,
  onProjectTitleChange,
  onToggleCover,
  comments = [],
  onAddComment,
  titlePlaceholder = 'New doc',
  rightActions = null,
}) {
  const [icon, setIcon] = useState(initialData.icon || '');
  const [title, setTitle] = useState(cleanObjectReplacementChars(initialData.title || initialData.titleEn || ''));
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [showFontPicker, setShowFontPicker] = useState(false);
  const [showFontSizeDropdown, setShowFontSizeDropdown] = useState(false);
  const [fontPickerTarget, setFontPickerTarget] = useState('title'); // 'title' | 'content'
  const [showExtraProperties, setShowExtraProperties] = useState(Boolean(hasSchedule || hasMedia));
  const showIconBadge = Boolean(icon);
  const [commentText, setCommentText] = useState('');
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
    if (incomingIcon !== prevIncoming.icon) setIcon(incomingIcon);
    if (incomingTitle !== prevIncoming.title) setTitle(incomingTitle);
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

  const handleCommentSubmit = (e) => {
    e.preventDefault();
    const val = commentText.trim();
    if (!val || !onAddComment) return;
    onAddComment(val);
    setCommentText('');
  };

  return (
    <div className="pt-4 pb-3 space-y-3 group/header">
      {/* Subtle Hover / Top Action Row: Add icon · Add cover · Customize layout */}
      {editable && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9B9A97]">
          <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowIconPicker((v) => !v)}
              className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F] transition cursor-pointer"
            >
              <Smile className="w-3.5 h-3.5" />
              <span>{showIconBadge && icon ? 'Change icon' : 'Add icon'}</span>
            </button>
            {showIconPicker && (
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

          {onToggleCover && (
            <button
              type="button"
              onClick={onToggleCover}
              className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F] transition cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Add cover</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowExtraProperties((v) => !v)}
            className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F] transition cursor-pointer"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Customize layout</span>
          </button>
          </div>

          {rightActions && <div className="flex items-center gap-2 shrink-0">{rightActions}</div>}
        </div>
      )}

      {/* Optional Icon + Borderless Large Notion Title */}
      <div className="space-y-2">
        {icon && (
          <div className="inline-block">
            {editable ? (
              <button
                type="button"
                onClick={() => setShowIconPicker(!showIconPicker)}
                className="text-4xl sm:text-5xl leading-none hover:scale-105 transition cursor-pointer select-none"
                title="Change icon"
              >
                {icon}
              </button>
            ) : (
              <span className="text-4xl leading-none select-none">{icon}</span>
            )}
          </div>
        )}

        {editable ? (
          <input
            ref={inputRef}
            type="text"
            value={title}
            onChange={handleTitleChange}
            placeholder={titlePlaceholder}
            style={{ fontFamily: `'${fontFamily}', sans-serif` }}
            className="w-full text-3xl sm:text-4xl font-bold text-[#37352F] bg-transparent border-none outline-none focus:ring-0 placeholder:text-[#D3D1CB] py-0.5 leading-tight tracking-tight"
          />
        ) : (
          <h1
            style={{ fontFamily: `'${fontFamily}', sans-serif` }}
            className="text-3xl sm:text-4xl font-bold text-[#37352F] leading-tight tracking-tight py-0.5"
          >
            {title || 'Untitled'}
          </h1>
        )}
      </div>

      {/* Notion 2-Column Property Table (Created by, Type, Project, + Add a property) */}
      <div className="pt-1 space-y-1.5 text-[13px] text-[#37352F]">
        {/* Created by */}
        <div className="flex items-center min-h-[28px]">
          <div className="w-36 shrink-0 flex items-center gap-2 text-[#787774]">
            <User className="w-3.5 h-3.5 text-[#9B9A97]" />
            <span>Created by</span>
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-5 h-5 rounded-full bg-[#E3E2E0] text-[#37352F] text-[10px] font-bold flex items-center justify-center uppercase shrink-0">
              {(authorName || 'S').charAt(0)}
            </span>
            <span className="font-medium text-[#37352F] truncate">{authorName || 'SNI Member'}</span>
          </div>
        </div>

        {/* # Type (Page / Section Tag) */}
        <div className="flex items-center min-h-[28px]">
          <div className="w-36 shrink-0 flex items-center gap-2 text-[#787774]">
            <Hash className="w-3.5 h-3.5 text-[#9B9A97]" />
            <span>Type</span>
          </div>
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {onDocTypeChange && editable ? (
              <input
                type="text"
                value={docType}
                onChange={(e) => onDocTypeChange(e.target.value)}
                placeholder="Empty"
                className="w-full max-w-xs bg-transparent border-none outline-none text-[13px] text-[#37352F] placeholder:text-[#C7C5C0] py-0.5 rounded hover:bg-[rgba(55,53,47,0.04)] px-1.5 -ml-1.5"
              />
            ) : editable && onToggleMultiPage ? (
              <button
                type="button"
                onClick={onToggleMultiPage}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 -ml-1.5 rounded hover:bg-[rgba(55,53,47,0.06)] text-[#37352F] font-medium transition cursor-pointer"
                title="Click to change page / section"
              >
                <span className={primaryPageTitle || pageTitle ? 'text-[#37352F]' : 'text-[#C7C5C0]'}>
                  {primaryPageTitle || pageTitle || 'Empty'}
                </span>
                {targetPagesCount > 1 && (
                  <span className="text-[11px] text-[#787774]">({targetPagesCount} pages)</span>
                )}
              </button>
            ) : (
              <span className={primaryPageTitle || pageTitle ? 'font-medium text-[#37352F]' : 'text-[#C7C5C0]'}>
                {primaryPageTitle || pageTitle || docType || 'Empty'}
              </span>
            )}
          </div>
        </div>

        {/* ↗ Project / Workspace Category */}
        <div className="flex items-center min-h-[28px]">
          <div className="w-36 shrink-0 flex items-center gap-2 text-[#787774]">
            <ArrowUpRight className="w-3.5 h-3.5 text-[#9B9A97]" />
            <span>Project</span>
          </div>
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {onProjectTitleChange && editable ? (
              <input
                type="text"
                value={projectTitle}
                onChange={(e) => onProjectTitleChange(e.target.value)}
                placeholder="Empty"
                className="w-full max-w-xs bg-transparent border-none outline-none text-[13px] text-[#37352F] placeholder:text-[#C7C5C0] py-0.5 rounded hover:bg-[rgba(55,53,47,0.04)] px-1.5 -ml-1.5"
              />
            ) : (
              <span className={projectTitle ? 'font-medium text-[#37352F]' : 'text-[#C7C5C0]'}>
                {projectTitle || 'Empty'}
              </span>
            )}
          </div>
        </div>

        {/* + Add a property Toggle */}
        {editable && (
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => setShowExtraProperties((v) => !v)}
              className="inline-flex items-center gap-2 py-1 px-1.5 -ml-1.5 rounded text-[13px] text-[#9B9A97] hover:text-[#37352F] hover:bg-[rgba(55,53,47,0.05)] transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showExtraProperties ? 'Hide properties' : 'Add a property'}</span>
            </button>
          </div>
        )}

        {/* Expandable Extra Notion Properties (Created time, Typography, Schedule, Media, Embed) */}
        {showExtraProperties && (
          <div className="pt-2 pb-1 space-y-2 border-t border-[#E9E9E7]/70 text-xs">
            <div className="flex items-center gap-2 text-[#787774]">
              <Clock className="w-3.5 h-3.5 text-[#9B9A97]" />
              <span className="w-28 shrink-0">Created time</span>
              <span className="font-medium text-[#37352F]">{createdTimeLabel}</span>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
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
                    hasSchedule
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-slate-100 hover:bg-slate-200 text-[#071B3B]'
                  }`}
                >
                  {hasSchedule ? '📅 Scheduled (Edit)' : '+ Date & Time'}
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
                <Sparkles className="w-3.5 h-3.5 text-[#2383E2]" />
                <button
                  type="button"
                  onClick={onOpenEmbed}
                  className="px-2.5 py-0.5 rounded-md bg-[rgba(35,131,226,0.08)] hover:bg-[rgba(35,131,226,0.14)] text-[#2383E2] font-semibold text-[11px] transition cursor-pointer flex items-center gap-1"
                >
                  <LinkIcon className="w-3 h-3" />
                  <span>+ Embed / Link Preview</span>
                </button>
              </div>
            )}
            </div>
          </div>
        )}
      </div>

      {/* Discussions Row (Matching Notion New doc screenshot) */}
      <div className="pt-3 pb-3 border-y border-[#E9E9E7] space-y-2">
        <div className="text-xs font-semibold text-[#787774]">Discussions</div>
        {Array.isArray(comments) && comments.length > 0 && (
          <div className="space-y-1.5 pb-1">
            {comments.map((c, idx) => (
              <div key={idx} className="flex items-center gap-2 text-xs text-[#37352F]">
                <span className="w-5 h-5 rounded-full bg-[#E3E2E0] text-[#37352F] text-[10px] font-bold flex items-center justify-center uppercase shrink-0">
                  {(c.author || authorName || 'S').charAt(0)}
                </span>
                <span className="font-medium">{c.text}</span>
              </div>
            ))}
          </div>
        )}
        <form onSubmit={handleCommentSubmit} className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-full bg-[#F1F1EF] border border-[#E9E9E7] text-[#787774] text-[10px] font-bold flex items-center justify-center uppercase shrink-0">
            {(authorName || 'G').charAt(0)}
          </span>
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Add a comment..."
            className="flex-1 text-[13px] bg-transparent border-none outline-none text-[#37352F] placeholder:text-[#C7C5C0] py-0.5"
          />
        </form>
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
