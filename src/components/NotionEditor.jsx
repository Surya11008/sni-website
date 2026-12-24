import { useEffect, useState, useRef, useImperativeHandle, forwardRef, useCallback, useId } from 'react';
import {
  useCreateBlockNote,
  createReactBlockSpec,
  createReactInlineContentSpec,
  createReactStyleSpec,
  SuggestionMenuController,
  FormattingToolbarController,
  FormattingToolbar,
  getFormattingToolbarItems,
  TextAlignButton,
  getDefaultReactSlashMenuItems,
} from '@blocknote/react';
import SniFontPickerButton from './notion/SniFontPickerButton';
import SniFontSizePickerButton from './notion/SniFontSizePickerButton';
import SniColorPickerButton from './notion/SniColorPickerButton';
import {
  BlockNoteSchema,
  COLORS_DEFAULT,
  createStyleSpec,
  filterSuggestionItems,
  insertOrUpdateBlockForSlashMenu,
} from '@blocknote/core';
import { en } from '@blocknote/core/locales';
import {
  withMultiColumn,
  multiColumnDropCursor,
  getMultiColumnSlashMenuItems,
  insertColumnList,
  locales as multiColumnLocales,
} from '@blocknote/xl-multi-column';
import { BlockNoteView } from '@blocknote/mantine';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import {
  Image as ImageIcon,
  Link as LinkIcon,
  Play,
  Upload,
  X,
  Globe,
  Bookmark,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  ExternalLink,
  Maximize2,
  FileText,
  Sparkles,
  Table as TableIcon,
  CheckSquare,
  Minus,
  AtSign,
  BookOpen,
  CalendarDays,
  Video,
  Paperclip,
  Download,
  Loader2,
} from 'lucide-react';
import NotionEmbed from './notion/NotionEmbed';
import NotionLinkPreview from './notion/NotionLinkPreview';
import BlockToolsPalette from './notion/BlockToolsPalette';
import { cleanObjectReplacementChars, loadGoogleFont } from '../utils/fontManager';
import { uploadToSniDriveOrFallback } from '../utils/googleDriveUpload';
import { uploadEditorFile, classifyFile } from '../utils/editorFileUpload';

function compressImageFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (!dataUrl || typeof dataUrl !== 'string' || file.type === 'image/svg+xml' || dataUrl.length < 450000) {
        resolve(dataUrl);
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        const maxW = 1280;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

// URL detection helpers
function isYouTubeUrl(url) {
  return /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([\w-]{11})/.test(url);
}
function isVimeoUrl(url) {
  return /vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)/.test(url);
}
function isAudioUrl(url) {
  return /\.(mp3|wav|ogg|m4a|aac|flac)([?#].*)?$/i.test(url);
}
function isVideoUrl(url) {
  return /\.(mp4|webm|ogg|mov|m4v)([?#].*)?$/i.test(url);
}
function isImageUrl(url) {
  return /^data:image\//i.test(url) || /\.(png|jpe?g|gif|webp|svg|avif|bmp)([?#].*)?$/i.test(url);
}
function isSpotifyUrl(url) {
  return /open\.spotify\.com\/(track|album|playlist|episode|show)\//.test(url);
}
function isVideoLikeUrl(url) {
  return isYouTubeUrl(url) || isVimeoUrl(url) || isVideoUrl(url);
}

function formatMentionLabel(rawUrl) {
  try {
    const u = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = u.hostname.replace(/^www\./, '');
    if (isYouTubeUrl(rawUrl)) {
      const shortPath = u.pathname.includes('/shorts/') ? 'YouTube Short' : 'YouTube Video';
      return `${shortPath} · ${host}`;
    }
    const path = u.pathname && u.pathname !== '/' ? u.pathname.slice(0, 26) : '';
    return `${host}${path}${u.pathname.length > 26 ? '…' : ''}`;
  } catch {
    return rawUrl.slice(0, 36);
  }
}

function getHostnameSafe(rawUrl) {
  try {
    return new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`).hostname.replace(/^www\./, '');
  } catch {
    return 'link';
  }
}

/**
 * Upgrade legacy `[video](url)`, `[embed](url)`, `[bookmark](url)` paragraphs
 * into structured `data-sni-embed` elements so editing renders live resizable blocks.
 */
function upgradeLegacyHtmlForEditor(htmlString) {
  if (!htmlString || typeof window === 'undefined') return htmlString;
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlString, 'text/html');
    let changed = false;
    doc.body.querySelectorAll('p').forEach((p) => {
      const txt = (p.textContent || '').trim();
      const embMatch = txt.match(/^\[(?:embed|video)\]\((https?:\/\/[^\s)]+)\)$/i);
      if (embMatch) {
        const div = doc.createElement('div');
        div.setAttribute('data-sni-embed', 'embed');
        div.setAttribute('data-url', embMatch[1]);
        div.setAttribute('data-width', '');
        div.setAttribute('data-align', 'center');
        p.replaceWith(div);
        changed = true;
        return;
      }
      const bmkMatch = txt.match(/^\[(?:bookmark|link)\]\((https?:\/\/[^\s)]+)\)$/i);
      if (bmkMatch) {
        const div = doc.createElement('div');
        div.setAttribute('data-sni-embed', 'bookmark');
        div.setAttribute('data-url', bmkMatch[1]);
        div.setAttribute('data-width', '');
        div.setAttribute('data-align', 'left');
        p.replaceWith(div);
        changed = true;
      }
    });
    // Upgrade legacy <font color="..."> tags (from execCommand) into <span style="color:..." data-text-color="...">
    doc.body.querySelectorAll('font[color]').forEach((fontEl) => {
      const col = (fontEl.getAttribute('color') || '').trim();
      if (!col) return;
      const span = doc.createElement('span');
      span.style.color = col;
      span.setAttribute('data-text-color', col);
      while (fontEl.firstChild) span.appendChild(fontEl.firstChild);
      fontEl.replaceWith(span);
      changed = true;
    });
    // Ensure any legacy data-sni-text-color / data-sni-bg-color spans carry standard data-text-color / data-background-color
    doc.body.querySelectorAll('[data-sni-text-color]').forEach((el) => {
      const col = (el.getAttribute('data-sni-text-color') || '').trim();
      if (col && col !== 'default') {
        if (!el.style.color) el.style.color = col;
        if (!el.getAttribute('data-text-color')) el.setAttribute('data-text-color', col);
        changed = true;
      }
    });
    doc.body.querySelectorAll('[data-sni-bg-color]').forEach((el) => {
      const bg = (el.getAttribute('data-sni-bg-color') || '').trim();
      if (bg && bg !== 'default') {
        if (!el.style.backgroundColor) el.style.backgroundColor = bg;
        if (!el.getAttribute('data-background-color')) el.setAttribute('data-background-color', bg);
        changed = true;
      }
    });
    return changed ? doc.body.innerHTML : htmlString;
  } catch {
    return htmlString;
  }
}

function isEditorDocEmpty(blocks) {
  if (!Array.isArray(blocks) || blocks.length === 0) return true;
  if (blocks.length > 1) return false;
  const first = blocks[0];
  if (first.type !== 'paragraph') return false;
  if (Array.isArray(first.children) && first.children.length > 0) return false;
  if (!Array.isArray(first.content) || first.content.length === 0) return true;
  return first.content.every((c) => c.type === 'text' && !(c.text || '').trim());
}

/**
 * Reusable interactive resize wrapper for custom Notion Embed / Bookmark blocks
 */
function ResizableNotionFrame({
  block,
  editor,
  isBookmark = false,
  children,
}) {
  const frameRef = useRef(null);
  const [liveWidthPx, setLiveWidthPx] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const savedWidth = block.props.width || '';
  const align = block.props.align || (isBookmark ? 'left' : 'center');
  const activeWidth = liveWidthPx ? `${liveWidthPx}px` : savedWidth;

  const updateProps = (nextProps) => {
    try {
      editor.updateBlock(block, {
        props: {
          ...block.props,
          ...nextProps,
        },
      });
    } catch (e) {
      console.warn('Could not update block props:', e);
    }
  };

  const handleResizeStart = (side, e) => {
    e.preventDefault();
    e.stopPropagation();
    const target = frameRef.current;
    if (!target) return;

    const startX = e.clientX;
    const startRect = target.getBoundingClientRect();
    const startW = startRect.width;
    const parentW = target.parentElement?.getBoundingClientRect().width || 860;
    let latestW = Math.round(startW);

    setIsDragging(true);
    setLiveWidthPx(latestW);

    const onMove = (moveEvt) => {
      const dx = moveEvt.clientX - startX;
      // If centered, dragging either edge expands symmetrically feels natural;
      // multiply by 1.5 when centered so drag tracks cursor cleanly
      const factor = align === 'center' ? 1.5 : 1;
      const signedDelta = side === 'left' ? -dx : dx;
      const next = Math.max(240, Math.min(Math.round(parentW), Math.round(startW + signedDelta * factor)));
      latestW = next;
      setLiveWidthPx(next);
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      setIsDragging(false);
      setLiveWidthPx(null);
      updateProps({ width: `${latestW}px` });
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleConvertMode = () => {
    try {
      editor.updateBlock(block, {
        type: isBookmark ? 'sniEmbed' : 'sniBookmark',
        props: {
          url: block.props.url,
          width: block.props.width || '',
          align: isBookmark ? 'center' : 'left',
        },
      });
    } catch (e) {
      console.warn('Error converting embed mode:', e);
    }
  };

  const handleRemove = () => {
    try {
      editor.removeBlocks([block]);
    } catch (e) {
      console.warn('Error removing block:', e);
    }
  };

  const alignWrapperClass =
    align === 'left' ? 'mr-auto ml-0' : align === 'right' ? 'ml-auto mr-0' : 'mx-auto';

  return (
    <div
      contentEditable={false}
      className="sni-custom-block-ui w-full my-2 select-none"
      data-url={block.props.url}
    >
      <div
        ref={frameRef}
        style={activeWidth ? { width: activeWidth, maxWidth: '100%' } : undefined}
        className={`group/embed relative rounded-2xl transition-shadow ${
          activeWidth ? 'max-w-full' : 'w-full'
        } ${alignWrapperClass} ${
          isDragging ? 'ring-2 ring-blue-500 shadow-lg' : 'hover:ring-2 hover:ring-blue-400/70'
        }`}
      >
        {/* Notion-style Top-Right Quick Action & Size Bar */}
        {editor.isEditable && (
          <div
            className={`absolute -top-9 right-2 z-30 flex items-center gap-1 px-2 py-1 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-lg text-[11px] font-semibold text-slate-700 transition-opacity ${
              isDragging ? 'opacity-100' : 'opacity-0 group-hover/embed:opacity-100'
            }`}
          >
            {/* Width Presets */}
            <span className="text-[10px] uppercase tracking-wider text-slate-400 px-1 hidden sm:inline">
              Size
            </span>
            {[
              { label: 'Natural', val: '' },
              { label: '50%', val: '50%' },
              { label: '75%', val: '75%' },
              { label: 'Full', val: '100%' },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => updateProps({ width: preset.val })}
                className={`px-1.5 py-0.5 rounded-md cursor-pointer transition ${
                  savedWidth === preset.val && !liveWidthPx
                    ? 'bg-[#0F294A] text-white'
                    : 'hover:bg-slate-100 text-slate-600'
                }`}
              >
                {preset.label}
              </button>
            ))}
            {activeWidth && (
              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-mono text-[10px]">
                {activeWidth}
              </span>
            )}

            <div className="w-px h-3.5 bg-slate-200 mx-0.5" />

            {/* Alignment Controls */}
            <button
              type="button"
              onClick={() => updateProps({ align: 'left' })}
              className={`p-1 rounded cursor-pointer ${align === 'left' ? 'bg-slate-200 text-slate-900' : 'hover:bg-slate-100 text-slate-500'}`}
              title="Align Left"
            >
              <AlignLeft className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => updateProps({ align: 'center' })}
              className={`p-1 rounded cursor-pointer ${align === 'center' ? 'bg-slate-200 text-slate-900' : 'hover:bg-slate-100 text-slate-500'}`}
              title="Align Center"
            >
              <AlignCenter className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => updateProps({ align: 'right' })}
              className={`p-1 rounded cursor-pointer ${align === 'right' ? 'bg-slate-200 text-slate-900' : 'hover:bg-slate-100 text-slate-500'}`}
              title="Align Right"
            >
              <AlignRight className="w-3 h-3" />
            </button>

            <div className="w-px h-3.5 bg-slate-200 mx-0.5" />

            {/* Convert Embed <-> Bookmark */}
            <button
              type="button"
              onClick={handleConvertMode}
              className="px-1.5 py-0.5 rounded-md hover:bg-slate-100 text-slate-600 cursor-pointer flex items-center gap-1"
              title={isBookmark ? 'Switch to Live Embed' : 'Switch to Link Bookmark Card'}
            >
              {isBookmark ? <Maximize2 className="w-3 h-3" /> : <Bookmark className="w-3 h-3" />}
              <span className="hidden md:inline">{isBookmark ? 'Embed' : 'Card'}</span>
            </button>

            {/* Open Link */}
            <a
              href={block.props.url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1 rounded hover:bg-slate-100 text-slate-500"
              title="Open original link"
            >
              <ExternalLink className="w-3 h-3" />
            </a>

            {/* Delete */}
            <button
              type="button"
              onClick={handleRemove}
              className="p-1 rounded hover:bg-rose-50 text-rose-500 cursor-pointer"
              title="Remove block"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Content body (disable iframe pointer capture only during resize drag) */}
        <div className={isDragging ? 'pointer-events-none' : ''}>
          {children({ activeWidth, align })}
        </div>

        {/* Left & Right Drag-to-Resize Notion Pill Handles */}
        {editor.isEditable && (
          <>
            <div
              onMouseDown={(e) => handleResizeStart('left', e)}
              title="Drag to resize width"
              className={`absolute left-1.5 top-1/2 -translate-y-1/2 w-2 h-14 rounded-full bg-white/90 border border-slate-300 shadow cursor-ew-resize z-20 flex items-center justify-center transition-opacity ${
                isDragging ? 'opacity-100' : 'opacity-0 group-hover/embed:opacity-100'
              }`}
            >
              <span className="w-0.5 h-6 rounded-full bg-slate-500" />
            </div>
            <div
              onMouseDown={(e) => handleResizeStart('right', e)}
              title="Drag to resize width"
              className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-2 h-14 rounded-full bg-white/90 border border-slate-300 shadow cursor-ew-resize z-20 flex items-center justify-center transition-opacity ${
                isDragging ? 'opacity-100' : 'opacity-0 group-hover/embed:opacity-100'
              }`}
            >
              <span className="w-0.5 h-6 rounded-full bg-slate-500" />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// 1. Custom Resizable Embed Block (YouTube, Vimeo, Shorts, MP4, Audio, Spotify, Docs, Webpage)
const createSniEmbed = createReactBlockSpec(
  {
    type: 'sniEmbed',
    propSchema: {
      url: { default: '' },
      width: { default: '' },
      align: { default: 'center', values: ['left', 'center', 'right'] },
    },
    content: 'none',
  },
  {
    render: ({ block, editor }) => (
      <ResizableNotionFrame block={block} editor={editor} isBookmark={false}>
        {({ activeWidth, align }) => (
          <NotionEmbed
            url={block.props.url}
            customWidth={activeWidth ? '100%' : ''}
            align={align}
            className="!my-0"
          />
        )}
      </ResizableNotionFrame>
    ),
    parse: (element) => {
      if (element?.getAttribute?.('data-sni-embed') === 'embed') {
        return {
          url: element.getAttribute('data-url') || '',
          width: element.getAttribute('data-width') || '',
          align: element.getAttribute('data-align') || 'center',
        };
      }
      return undefined;
    },
    toExternalHTML: ({ block }) => (
      <div
        data-sni-embed="embed"
        data-url={block.props.url}
        data-width={block.props.width || ''}
        data-align={block.props.align || 'center'}
      >
        <a href={block.props.url}>{`[embed](${block.props.url})`}</a>
      </div>
    ),
  }
);

// 2. Custom Resizable Bookmark Card Block
const createSniBookmark = createReactBlockSpec(
  {
    type: 'sniBookmark',
    propSchema: {
      url: { default: '' },
      width: { default: '' },
      align: { default: 'left', values: ['left', 'center', 'right'] },
    },
    content: 'none',
  },
  {
    render: ({ block, editor }) => (
      <ResizableNotionFrame block={block} editor={editor} isBookmark>
        {() => <NotionLinkPreview url={block.props.url} className="!my-0" />}
      </ResizableNotionFrame>
    ),
    parse: (element) => {
      if (element?.getAttribute?.('data-sni-embed') === 'bookmark') {
        return {
          url: element.getAttribute('data-url') || '',
          width: element.getAttribute('data-width') || '',
          align: element.getAttribute('data-align') || 'left',
        };
      }
      return undefined;
    },
    toExternalHTML: ({ block }) => (
      <div
        data-sni-embed="bookmark"
        data-url={block.props.url}
        data-width={block.props.width || ''}
        data-align={block.props.align || 'left'}
      >
        <a href={block.props.url}>{`[bookmark](${block.props.url})`}</a>
      </div>
    ),
  }
);

// 3. Custom Notion Callout Block (`/callout`)
const CALLOUT_ICONS = ['💡', '📌', '🙏', '📖', '✨', '⚠️'];
const CALLOUT_TONES = {
  slate: 'bg-slate-50 border-slate-200',
  blue: 'bg-sky-50/90 border-sky-200',
  amber: 'bg-amber-50/90 border-amber-200',
  emerald: 'bg-emerald-50/90 border-emerald-200',
  rose: 'bg-rose-50/90 border-rose-200',
};

const createSniCallout = createReactBlockSpec(
  {
    type: 'sniCallout',
    propSchema: {
      icon: { default: '💡' },
      tone: { default: 'slate', values: ['slate', 'blue', 'amber', 'emerald', 'rose'] },
    },
    content: 'inline',
  },
  {
    render: ({ block, editor, contentRef }) => {
      const cycleIcon = () => {
        const idx = CALLOUT_ICONS.indexOf(block.props.icon);
        const nextIcon = CALLOUT_ICONS[(idx + 1) % CALLOUT_ICONS.length];
        editor.updateBlock(block, { props: { ...block.props, icon: nextIcon } });
      };
      const cycleTone = () => {
        const keys = Object.keys(CALLOUT_TONES);
        const idx = keys.indexOf(block.props.tone);
        const nextTone = keys[(idx + 1) % keys.length];
        editor.updateBlock(block, { props: { ...block.props, tone: nextTone } });
      };

      return (
        <div
          className={`my-1.5 flex items-start gap-3 px-4 py-3 rounded-xl border ${
            CALLOUT_TONES[block.props.tone] || CALLOUT_TONES.slate
          }`}
        >
          <button
            type="button"
            contentEditable={false}
            onClick={cycleIcon}
            title="Click to switch icon"
            className="text-xl leading-none select-none shrink-0 mt-0.5 cursor-pointer hover:scale-110 transition-transform"
          >
            {block.props.icon}
          </button>
          <div className="flex-1 min-w-0" ref={contentRef} />
          {editor.isEditable && (
            <button
              type="button"
              contentEditable={false}
              onClick={cycleTone}
              title="Change callout color"
              className="w-3.5 h-3.5 rounded-full border border-slate-300 bg-white/80 shrink-0 mt-1 cursor-pointer hover:scale-110 transition"
            />
          )}
        </div>
      );
    },
    parse: (element) => {
      if (element?.hasAttribute?.('data-sni-callout')) {
        return {
          icon: element.getAttribute('data-icon') || '💡',
          tone: element.getAttribute('data-tone') || 'slate',
        };
      }
      return undefined;
    },
    toExternalHTML: ({ block, contentRef }) => (
      <blockquote
        data-sni-callout="true"
        data-icon={block.props.icon || '💡'}
        data-tone={block.props.tone || 'slate'}
        ref={contentRef}
      />
    ),
  }
);

// 4. Custom Uploaded File Attachment Block (PDF, Word, Excel, PPT, ZIP, TXT, CSV, APK, etc.)
const createSniFile = createReactBlockSpec(
  {
    type: 'sniFile',
    propSchema: {
      url: { default: '' },
      downloadUrl: { default: '' },
      name: { default: 'Attached File' },
      sizeLabel: { default: '' },
      typeLabel: { default: 'FILE' },
      mimeType: { default: '' },
    },
    content: 'none',
  },
  {
    render: ({ block, editor }) => {
      const info = classifyFile({
        name: block.props.name,
        mimeType: block.props.mimeType,
      });
      const openHref = block.props.url || '#';
      const downloadHref = block.props.downloadUrl || block.props.url || '#';
      return (
        <div
          contentEditable={false}
          data-sni-file="true"
          className="sni-custom-block-ui my-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/90 hover:border-amber-300/80 transition select-none"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-center justify-center text-xl shrink-0">
              {info.icon}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#0F294A] truncate">
                {block.props.name || 'Attached File'}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 mt-0.5">
                <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[#0F294A] text-[10px] font-bold">
                  {block.props.typeLabel || info.label}
                </span>
                {block.props.sizeLabel && <span>{block.props.sizeLabel}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={openHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[#0F294A] text-xs font-bold no-underline transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open</span>
            </a>
            <a
              href={downloadHref}
              target="_blank"
              rel="noopener noreferrer"
              download={block.props.name || 'file'}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-bold no-underline transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
            {editor.isEditable && (
              <button
                type="button"
                onClick={() => {
                  try {
                    editor.removeBlocks([block]);
                  } catch (e) {
                    console.warn('Could not remove file block:', e);
                  }
                }}
                className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500 cursor-pointer transition"
                title="Remove file"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      );
    },
    parse: (element) => {
      if (element?.hasAttribute?.('data-sni-file')) {
        return {
          url: element.getAttribute('data-url') || '',
          downloadUrl: element.getAttribute('data-download-url') || element.getAttribute('data-url') || '',
          name: element.getAttribute('data-name') || 'Attached File',
          sizeLabel: element.getAttribute('data-size') || '',
          typeLabel: element.getAttribute('data-type') || 'FILE',
          mimeType: element.getAttribute('data-mime') || '',
        };
      }
      return undefined;
    },
    toExternalHTML: ({ block }) => (
      <div
        data-sni-file="true"
        data-url={block.props.url}
        data-download-url={block.props.downloadUrl || block.props.url}
        data-name={block.props.name}
        data-size={block.props.sizeLabel || ''}
        data-type={block.props.typeLabel || 'FILE'}
        data-mime={block.props.mimeType || ''}
      >
        <a href={block.props.url} target="_blank" rel="noopener noreferrer">
          {`${block.props.name || 'Attached File'}${block.props.sizeLabel ? ` (${block.props.sizeLabel})` : ''}`}
        </a>
      </div>
    ),
  }
);

// 5. Custom Inline Notion Mention Chip (`Paste as -> Mention`)
const createSniMention = createReactInlineContentSpec(
  {
    type: 'sniMention',
    propSchema: {
      url: { default: '' },
      label: { default: '' },
    },
    content: 'none',
  },
  {
    render: ({ inlineContent }) => {
      const url = inlineContent.props.url || '';
      const label = inlineContent.props.label || formatMentionLabel(url);
      const isVid = isVideoLikeUrl(url);
      return (
        <a
          data-sni-mention="true"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          contentEditable={false}
          className="inline-flex items-center gap-1.5 px-2 py-0.5 mx-0.5 rounded-md bg-slate-100 hover:bg-slate-200/80 border border-slate-200/90 text-[#0F294A] text-[0.9em] font-semibold no-underline align-baseline transition"
        >
          {isVid ? (
            <Play className="w-3 h-3 text-rose-600 fill-rose-600 shrink-0" />
          ) : (
            <Globe className="w-3 h-3 text-slate-500 shrink-0" />
          )}
          <span className="truncate max-w-[260px]">{label}</span>
        </a>
      );
    },
    parse: (element) => {
      if (element?.hasAttribute?.('data-sni-mention')) {
        const href = element.getAttribute('href') || '';
        return {
          url: href,
          label: (element.textContent || '').trim() || formatMentionLabel(href),
        };
      }
      return undefined;
    },
    toExternalHTML: ({ inlineContent }) => (
      <a
        data-sni-mention="true"
        href={inlineContent.props.url}
        target="_blank"
        rel="noreferrer"
      >
        {inlineContent.props.label || formatMentionLabel(inlineContent.props.url)}
      </a>
    ),
  }
);

// Custom inline font-family style spec so users can apply any of the 43 Telugu + 30 English fonts to selected text
const createSniFontStyle = createReactStyleSpec(
  {
    type: 'sniFont',
    propSchema: 'string',
  },
  {
    render: (props) => (
      <span
        data-sni-font={props.value}
        style={{ fontFamily: `'${props.value}', sans-serif` }}
        ref={props.contentRef}
      />
    ),
  }
);

// Custom inline font-size style spec (1px to 500px) with live scroll wheel preview
const createSniFontSizeStyle = createReactStyleSpec(
  {
    type: 'sniFontSize',
    propSchema: 'string',
  },
  {
    render: (props) => (
      <span
        data-sni-font-size={props.value}
        style={{ fontSize: props.value, lineHeight: 1.35 }}
        ref={props.contentRef}
      />
    ),
  }
);

// Custom inline text color & background highlight style specs (80+ palette + custom hex + eyedropper)
const createSniTextColorStyle = createReactStyleSpec(
  {
    type: 'sniTextColor',
    propSchema: 'string',
  },
  {
    render: (props) => (
      <span
        data-sni-text-color={props.value}
        style={{ color: props.value }}
        ref={props.contentRef}
      />
    ),
  }
);

const createSniBgColorStyle = createReactStyleSpec(
  {
    type: 'sniBgColor',
    propSchema: 'string',
  },
  {
    render: (props) => (
      <span
        data-sni-bg-color={props.value}
        style={{ backgroundColor: props.value, borderRadius: '3px', padding: '0 2px' }}
        ref={props.contentRef}
      />
    ),
  }
);

const BLOCK_TAGS_FOR_COLOR = new Set([
  'P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'LI', 'UL', 'OL', 'BLOCKQUOTE', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'SECTION', 'ARTICLE',
]);

// Override BlockNote's built-in textColor & backgroundColor specs so hex/rgb colors
// (from SniColorPickerButton, Google Docs paste, execCommand <font color>, or saved posts)
// always render inline inside the editor and survive save/reload cycles.
const customTextColorStyle = createStyleSpec(
  {
    type: 'textColor',
    propSchema: 'string',
  },
  {
    render: (value) => {
      const dom = document.createElement('span');
      if (value && value !== 'default') {
        dom.setAttribute('data-text-color', value);
        dom.style.color = COLORS_DEFAULT?.[value]?.text || value;
      }
      return { dom, contentDOM: dom };
    },
    toExternalHTML: (value) => {
      const dom = document.createElement('span');
      if (value && value !== 'default') {
        dom.setAttribute('data-text-color', value);
        dom.style.color = COLORS_DEFAULT?.[value]?.text || value;
      }
      return { dom, contentDOM: dom };
    },
    parse: (element) => {
      const tag = (element.tagName || '').toUpperCase();
      if (BLOCK_TAGS_FOR_COLOR.has(tag)) return undefined;
      const attrColor =
        element.getAttribute('data-sni-text-color') ||
        element.getAttribute('data-text-color') ||
        (tag === 'FONT' ? element.getAttribute('color') : '');
      if (attrColor && attrColor !== 'default') return attrColor;
      if (element.style?.color) return element.style.color;
      return undefined;
    },
  }
);

const customBgColorStyle = createStyleSpec(
  {
    type: 'backgroundColor',
    propSchema: 'string',
  },
  {
    render: (value) => {
      const dom = document.createElement('span');
      if (value && value !== 'default') {
        dom.setAttribute('data-background-color', value);
        dom.style.backgroundColor = COLORS_DEFAULT?.[value]?.background || value;
        dom.style.borderRadius = '3px';
        dom.style.padding = '0 2px';
      }
      return { dom, contentDOM: dom };
    },
    toExternalHTML: (value) => {
      const dom = document.createElement('span');
      if (value && value !== 'default') {
        dom.setAttribute('data-background-color', value);
        dom.style.backgroundColor = COLORS_DEFAULT?.[value]?.background || value;
        dom.style.borderRadius = '3px';
        dom.style.padding = '0 2px';
      }
      return { dom, contentDOM: dom };
    },
    parse: (element) => {
      const tag = (element.tagName || '').toUpperCase();
      if (BLOCK_TAGS_FOR_COLOR.has(tag)) return undefined;
      const attrBg =
        element.getAttribute('data-sni-bg-color') || element.getAttribute('data-background-color');
      if (attrBg && attrBg !== 'default') return attrBg;
      const styleBg = element.style?.backgroundColor;
      if (styleBg && styleBg !== 'transparent' && styleBg !== 'rgba(0, 0, 0, 0)') {
        return styleBg;
      }
      return undefined;
    },
  }
);

// Full BlockNote Schema supporting default Notion blocks + Multi-Column Drag + SNI Resizable Embeds/Bookmarks/Callouts/Mentions + Font, Size & Color Styles
const sniSchema = withMultiColumn(
  BlockNoteSchema.create().extend({
    blockSpecs: {
      sniEmbed: createSniEmbed(),
      sniBookmark: createSniBookmark(),
      sniCallout: createSniCallout(),
      sniFile: createSniFile(),
    },
    inlineContentSpecs: {
      sniMention: createSniMention,
    },
    styleSpecs: {
      textColor: customTextColorStyle,
      backgroundColor: customBgColorStyle,
      sniFont: createSniFontStyle,
      sniFontSize: createSniFontSizeStyle,
      sniTextColor: createSniTextColorStyle,
      sniBgColor: createSniBgColorStyle,
    },
  })
);

const STARTER_TEMPLATES = [
  {
    id: 'sermon',
    label: 'Sermon Outline',
    icon: BookOpen,
    blocks: [
      { type: 'heading', props: { level: 2 }, content: 'Key Scripture & Theme' },
      {
        type: 'sniCallout',
        props: { icon: '📖', tone: 'amber' },
        content: 'Write your focal scripture reference and central message here...',
      },
      { type: 'heading', props: { level: 2 }, content: 'Main Points' },
      { type: 'bulletListItem', content: 'First point...' },
      { type: 'bulletListItem', content: 'Second point...' },
      { type: 'heading', props: { level: 2 }, content: 'Prayer & Reflection' },
      { type: 'paragraph', content: '' },
    ],
  },
  {
    id: 'study',
    label: 'Bible Study Note',
    icon: Sparkles,
    blocks: [
      { type: 'heading', props: { level: 2 }, content: 'Study Passage & Context' },
      { type: 'quote', content: 'Paste key verses or commentary quote here...' },
      { type: 'heading', props: { level: 2 }, content: 'Takeaways & Action Steps' },
      { type: 'checkListItem', content: 'Key insight to meditate on this week' },
      { type: 'checkListItem', content: 'Verse to memorize' },
      { type: 'paragraph', content: '' },
    ],
  },
  {
    id: 'schedule',
    label: 'Weekly Notice / Schedule',
    icon: CalendarDays,
    blocks: [
      { type: 'heading', props: { level: 2 }, content: 'Upcoming Gathering Details' },
      {
        type: 'sniCallout',
        props: { icon: '📌', tone: 'blue' },
        content: 'Date, time, and location details for fellowship members...',
      },
      { type: 'bulletListItem', content: 'Topic / Worship Order' },
      { type: 'bulletListItem', content: 'Special Announcements' },
      { type: 'paragraph', content: '' },
    ],
  },
  {
    id: 'video',
    label: 'Video & Notes',
    icon: Video,
    blocks: [
      {
        type: 'sniCallout',
        props: { icon: '🎬', tone: 'slate' },
        content: 'Paste any YouTube or Vimeo link below and choose "Embed video" to watch & resize directly inside your note.',
      },
      { type: 'paragraph', content: '' },
    ],
  },
];

/**
 * NotionEditor - Full free-writing Notion-style BlockNote canvas with:
 * - Resizable live Video / Webpage Embeds (`sniEmbed`) + Drag handles & Size presets
 * - Resizable Web Bookmark Cards (`sniBookmark`)
 * - Interactive `Paste as` menu (`Mention`, `Embed video / webpage`, `Bookmark`, `URL`)
 * - Notion Callout blocks, `/ Slash Commands`, Empty-page Templates, Image Upload & Typography
 */
const NotionEditor = forwardRef(function NotionEditor(
  {
    initialContent = '',
    onChange,
    editable = true,
    fontFamily = 'Inter',
    contentFontFamily = '',
    contentFontSize = '16px',
  },
  ref
) {
  const [ready, setReady] = useState(false);
  const [activePopover, setActivePopover] = useState(null); // 'image' | 'video' | 'link' | null
  const [toolsOpen, setToolsOpen] = useState(false);
  const [toolbarHidden, setToolbarHidden] = useState(false);
  const [toolNotice, setToolNotice] = useState('');
  const [linkMode, setLinkMode] = useState('bookmark'); // 'bookmark' | 'embed'
  const [inputUrl, setInputUrl] = useState('');
  const [isEmptyCanvas, setIsEmptyCanvas] = useState(false);
  const [dismissedTemplates, setDismissedTemplates] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const [dragSelectMode, setDragSelectMode] = useState(false);
  const [selectedBlockIds, setSelectedBlockIds] = useState([]);
  const [marqueeRect, setMarqueeRect] = useState(null);
  const marqueeStartRef = useRef(null);

  // Floating Notion-style "Paste as" menu state when pasting URLs
  const [pasteMenu, setPasteMenu] = useState(null);
  // shape: { url, blockId, isVideo, isImage, isAudio, top, left, activeIndex }

  const imageFileInputRef = useRef(null);
  const videoFileInputRef = useRef(null);
  const allFileInputRef = useRef(null);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [uploadErrorText, setUploadErrorText] = useState('');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const containerRef = useRef(null);
  const pasteMenuRef = useRef(null);
  const rawEditorId = useId();
  const editorId = `notion-editor-${rawEditorId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const editorRef = useRef(null);

  const activeFont = contentFontFamily || fontFamily || 'Inter';
  const activeFontSize = contentFontSize || '16px';

  // Initialize BlockNote with our extended Notion schema + Side-by-side Multi-Column drag
  const editor = useCreateBlockNote({
    schema: sniSchema,
    dropCursor: multiColumnDropCursor,
    dictionary: {
      ...en,
      multi_column: multiColumnLocales.en,
    },
    domAttributes: {
      editor: {
        class: 'notion-blocknote-editor',
      },
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  useEffect(() => {
    if (activeFont) {
      loadGoogleFont(activeFont);
    }
  }, [activeFont]);

  const showToolNotice = useCallback((msg) => {
    setToolNotice(msg);
    window.clearTimeout(window.__sniToolNoticeTimer);
    window.__sniToolNoticeTimer = window.setTimeout(() => setToolNotice(''), 3200);
  }, []);

  const extractPlainTextFromBlocks = useCallback((blocks = []) => {
    const walk = (arr) =>
      arr
        .map((b) => {
          let text = '';
          if (Array.isArray(b.content)) {
            text = b.content
              .map((c) => (c.type === 'text' ? c.text || '' : c.type === 'link' ? (c.content || []).map((x) => x.text || '').join('') : ''))
              .join('');
          } else if (b.content?.type === 'tableContent' && Array.isArray(b.content.rows)) {
            text = b.content.rows
              .map((r) =>
                (r.cells || [])
                  .map((cell) =>
                    Array.isArray(cell)
                      ? cell.map((p) => (typeof p === 'string' ? p : p?.text || '')).join('')
                      : ''
                  )
                  .join(' | ')
              )
              .join('\n');
          }
          const childText = Array.isArray(b.children) && b.children.length ? '\n' + walk(b.children) : '';
          return text + childText;
        })
        .join('\n');
    return walk(blocks).trim();
  }, []);

  const syncHtmlOutput = useCallback(async (ed) => {
    const targetEd = ed || editorRef.current;
    if (!targetEd) return;
    const topBlocks = targetEd.topLevelBlocks || [];
    setIsEmptyCanvas(isEditorDocEmpty(topBlocks));
    try {
      const plain = extractPlainTextFromBlocks(topBlocks);
      setWordCount(plain ? plain.split(/\s+/).filter(Boolean).length : 0);
    } catch {
      // ignore
    }
    if (!onChange) return;
    try {
      const html = typeof targetEd.blocksToFullHTML === 'function'
        ? await targetEd.blocksToFullHTML(targetEd.topLevelBlocks)
        : await targetEd.blocksToHTMLLossy(targetEd.topLevelBlocks);
      const cleaned = cleanObjectReplacementChars(html);
      onChange(cleaned);
    } catch (e) {
      console.warn('Error syncing BlockNote HTML:', e);
    }
  }, [onChange]);

  const insertBlockAtCursor = useCallback((blockToInsert) => {
    const ed = editorRef.current;
    if (!ed) return;
    setDismissedTemplates(true);
    try {
      const currentBlock = ed.getTextCursorPosition()?.block;
      const blocks = ed.topLevelBlocks;
      const anchor = currentBlock || blocks[blocks.length - 1];
      if (anchor) {
        // If current block is empty paragraph, replace it cleanly with the new block
        const anchorIsEmptyPara =
          anchor.type === 'paragraph' &&
          (!anchor.content || anchor.content.length === 0) &&
          (!anchor.children || anchor.children.length === 0);
        if (anchorIsEmptyPara) {
          ed.replaceBlocks([anchor], [blockToInsert]);
        } else {
          ed.insertBlocks([blockToInsert], anchor, 'after');
        }
      } else {
        ed.replaceBlocks(ed.topLevelBlocks, [blockToInsert]);
      }
      setTimeout(() => {
        syncHtmlOutput(ed);
      }, 40);
    } catch (err) {
      console.warn('Error inserting block:', err);
    }
  }, [syncHtmlOutput]);

  const insertImage = useCallback((url, caption = '') => {
    const trimmed = (url || '').trim();
    if (!trimmed) return;
    insertBlockAtCursor({
      type: 'image',
      props: {
        url: trimmed,
        caption: caption || '',
        showPreview: true,
      },
    });
  }, [insertBlockAtCursor]);

  const insertVideo = useCallback((url) => {
    const trimmed = (url || '').trim();
    if (!trimmed) return;
    insertBlockAtCursor({
      type: 'sniEmbed',
      props: {
        url: trimmed,
        width: '',
        align: 'center',
      },
    });
  }, [insertBlockAtCursor]);

  const insertEmbed = useCallback((url, mode = 'embed') => {
    const trimmed = (url || '').trim();
    if (!trimmed) return;
    if (mode === 'image' || isImageUrl(trimmed)) {
      insertImage(trimmed);
      return;
    }
    if (mode === 'bookmark') {
      insertBlockAtCursor({
        type: 'sniBookmark',
        props: {
          url: trimmed,
          width: '',
          align: 'left',
        },
      });
      return;
    }
    insertBlockAtCursor({
      type: 'sniEmbed',
      props: {
        url: trimmed,
        width: '',
        align: 'center',
      },
    });
  }, [insertBlockAtCursor, insertImage]);

  const insertBlocksAtCursor = useCallback(
    (blocksArr) => {
      const ed = editorRef.current;
      if (!ed || !Array.isArray(blocksArr) || blocksArr.length === 0) return;
      try {
        setDismissedTemplates(true);
        const curBlock = ed.getTextCursorPosition()?.block || ed.topLevelBlocks[ed.topLevelBlocks.length - 1];
        if (!curBlock) {
          ed.insertBlocks(blocksArr, ed.topLevelBlocks[0], 'after');
        } else if (
          curBlock.type === 'paragraph' &&
          (!curBlock.content || curBlock.content.length === 0)
        ) {
          ed.replaceBlocks([curBlock], blocksArr);
        } else {
          ed.insertBlocks(blocksArr, curBlock, 'after');
        }
        ed.focus();
        syncHtmlOutput(ed);
      } catch (e) {
        console.warn('insertBlocksAtCursor error:', e);
      }
    },
    [syncHtmlOutput]
  );

  const insertFileBlock = useCallback((meta) => {
    if (!meta?.url) return;
    if (meta.kind === 'image') {
      insertImage(meta.url, '');
      return;
    }
    if (meta.kind === 'video' || meta.kind === 'audio' || meta.kind === 'pdf') {
      insertBlockAtCursor({
        type: 'sniEmbed',
        props: {
          url: meta.url,
          width: '',
          align: 'center',
        },
      });
      return;
    }
    insertBlockAtCursor({
      type: 'sniFile',
      props: {
        url: meta.url,
        downloadUrl: meta.downloadUrl || meta.url,
        name: meta.name || 'Attached File',
        sizeLabel: meta.sizeLabel || '',
        typeLabel: meta.typeLabel || 'FILE',
        mimeType: meta.mimeType || '',
      },
    });
  }, [insertBlockAtCursor, insertImage]);

  const handleUploadAnyFiles = useCallback(async (fileList) => {
    const files = Array.from(fileList || []).filter(Boolean);
    if (!files.length) return;
    setIsUploadingFile(true);
    setUploadErrorText('');
    let successCount = 0;
    let lastError = '';
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        setUploadStatusText(
          files.length > 1
            ? `Uploading (${i + 1}/${files.length}): ${f.name}...`
            : `Uploading: ${f.name}...`
        );
        try {
          const meta = await uploadEditorFile(f, { subFolder: 'Articles' });
          insertFileBlock(meta);
          successCount += 1;
        } catch (err) {
          lastError = err?.message || `Failed to upload ${f.name}`;
        }
      }
      if (successCount > 0) {
        showToolNotice(
          successCount === 1
            ? `Uploaded & inserted 1 file`
            : `Uploaded & inserted ${successCount} files`
        );
        setActivePopover(null);
      } else if (lastError) {
        setUploadErrorText(lastError);
        showToolNotice(lastError);
      }
    } finally {
      setIsUploadingFile(false);
      setUploadStatusText('');
    }
  }, [insertFileBlock, showToolNotice]);

  const handleSelectTool = useCallback(
    async (tool) => {
      const ed = editorRef.current;
      if (!ed || !tool) return;
      try {
        if (tool.kind === 'popover') {
          setToolsOpen(false);
          if (tool.payload === 'image') {
            setActivePopover('image');
          } else if (tool.payload === 'video') {
            setActivePopover('video');
          } else if (tool.payload === 'file') {
            setActivePopover('file');
          } else if (tool.payload === 'link-bookmark') {
            setLinkMode('bookmark');
            setActivePopover('link');
          } else {
            setLinkMode('embed');
            setActivePopover('link');
          }
          setInputUrl('');
          return;
        }

        if (tool.kind === 'style') {
          const { type, key, value } = tool.payload || {};
          if (type === 'toggle') {
            ed.toggleStyles({ [key]: true });
          } else if (type === 'set') {
            ed.addStyles({ [key]: value });
          }
          ed.focus();
          showToolNotice(`Applied: ${tool.title}`);
          return;
        }

        if (tool.kind === 'block') {
          const blk = typeof tool.payload === 'function' ? tool.payload() : tool.payload;
          insertBlocksAtCursor([blk]);
          setToolsOpen(false);
          showToolNotice(`Inserted: ${tool.title}`);
          return;
        }

        if (tool.kind === 'blocks') {
          const blks = typeof tool.payload === 'function' ? tool.payload() : tool.payload;
          insertBlocksAtCursor(Array.isArray(blks) ? blks : [blks]);
          setToolsOpen(false);
          showToolNotice(`Inserted: ${tool.title}`);
          return;
        }

        if (tool.kind === 'utility') {
          const action = tool.payload;
          const topBlocks = ed.topLevelBlocks || [];

          if (action === 'stats') {
            const plain = extractPlainTextFromBlocks(topBlocks);
            const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
            const chars = plain.length;
            const mins = Math.max(1, Math.ceil(words / 200));
            showToolNotice(`📊 ${words} words · ${chars} chars · ${topBlocks.length} blocks · ~${mins} min read`);
            return;
          }

          if (action === 'uppercase' || action === 'lowercase' || action === 'titlecase') {
            const cur = ed.getTextCursorPosition()?.block;
            if (!cur || !Array.isArray(cur.content)) return;
            const transform = (s) =>
              action === 'uppercase'
                ? s.toUpperCase()
                : action === 'lowercase'
                  ? s.toLowerCase()
                  : s.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
            const nextContent = cur.content.map((c) =>
              c.type === 'text' ? { ...c, text: transform(c.text || '') } : c
            );
            ed.updateBlock(cur, { content: nextContent });
            syncHtmlOutput(ed);
            showToolNotice(`Updated text case: ${tool.title}`);
            return;
          }

          if (action === 'removeEmpty') {
            const empties = topBlocks.filter(
              (b) =>
                b.type === 'paragraph' &&
                (!b.children || b.children.length === 0) &&
                (!b.content || b.content.length === 0 || b.content.every((c) => c.type === 'text' && !(c.text || '').trim()))
            );
            if (empties.length > 0 && empties.length < topBlocks.length) {
              ed.removeBlocks(empties);
              syncHtmlOutput(ed);
              showToolNotice(`Removed ${empties.length} empty block(s)`);
            } else {
              showToolNotice('No extra empty blocks found');
            }
            return;
          }

          if (action === 'sortLists') {
            const listTypes = new Set(['bulletListItem', 'checkListItem', 'numberedListItem']);
            const cur = ed.getTextCursorPosition()?.block;
            if (!cur || !listTypes.has(cur.type)) {
              showToolNotice('Place cursor inside a bullet/todo list first');
              return;
            }
            const group = topBlocks.filter((b) => b.type === cur.type);
            if (group.length < 2) {
              showToolNotice('Add at least 2 list items to sort');
              return;
            }
            const textOf = (b) =>
              Array.isArray(b.content) ? b.content.map((c) => c.text || '').join('').toLowerCase() : '';
            const sorted = [...group].sort((a, b) => textOf(a).localeCompare(textOf(b)));
            ed.replaceBlocks(
              group,
              sorted.map((b) => ({ type: b.type, props: b.props, content: b.content }))
            );
            syncHtmlOutput(ed);
            showToolNotice(`Sorted ${group.length} list items A–Z`);
            return;
          }

          if (action === 'copyPlainText') {
            const plain = extractPlainTextFromBlocks(topBlocks);
            await navigator.clipboard?.writeText(plain);
            showToolNotice('Copied plain text to clipboard');
            return;
          }

          if (action === 'copyMarkdown') {
            const md = await ed.blocksToMarkdownLossy(topBlocks);
            await navigator.clipboard?.writeText(md);
            showToolNotice('Copied Markdown to clipboard');
            return;
          }

          if (action === 'downloadHtml') {
            const html = typeof ed.blocksToFullHTML === 'function'
              ? await ed.blocksToFullHTML(topBlocks)
              : await ed.blocksToHTMLLossy(topBlocks);
            const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `sni-note-${new Date().toISOString().slice(0, 10)}.html`;
            a.click();
            URL.revokeObjectURL(url);
            showToolNotice('Downloaded HTML note');
            return;
          }

          if (action === 'downloadMarkdown') {
            const md = await ed.blocksToMarkdownLossy(topBlocks);
            const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `sni-note-${new Date().toISOString().slice(0, 10)}.md`;
            a.click();
            URL.revokeObjectURL(url);
            showToolNotice('Downloaded Markdown note');
            return;
          }
        }
      } catch (e) {
        console.warn('Tool execution error:', e);
        showToolNotice('Could not run tool here. Try clicking inside the note first.');
      }
    },
    [extractPlainTextFromBlocks, insertBlocksAtCursor, showToolNotice, syncHtmlOutput]
  );

  useImperativeHandle(
    ref,
    () => ({
      insertImage,
      insertVideo,
      insertEmbed,
      openTools: () => setToolsOpen(true),
      runTool: handleSelectTool,
      getHTML: async () => {
        const ed = editorRef.current;
        if (!ed) return '';
        if (isEditorDocEmpty(ed.topLevelBlocks)) return '';
        const html = typeof ed.blocksToFullHTML === 'function'
          ? await ed.blocksToFullHTML(ed.topLevelBlocks)
          : await ed.blocksToHTMLLossy(ed.topLevelBlocks);
        return cleanObjectReplacementChars(html || '');
      },
    }),
    [insertImage, insertVideo, insertEmbed, handleSelectTool]
  );

  // Apply chosen option from Notion "Paste as" popover
  const handleApplyPasteChoice = useCallback((choice) => {
    if (!pasteMenu) return;
    const { url, blockId } = pasteMenu;
    const ed = editorRef.current;
    setPasteMenu(null);
    if (!ed || choice === 'url') {
      return;
    }

    try {
      const targetBlock = (blockId && ed.getBlock(blockId)) || ed.getTextCursorPosition()?.block;
      const targetText =
        targetBlock && Array.isArray(targetBlock.content)
          ? targetBlock.content
              .map((item) => (item.type === 'text' ? item.text : item.type === 'link' ? item.href : ''))
              .join('')
              .trim()
          : '';

      if (choice === 'mention') {
        if (targetBlock && Array.isArray(targetBlock.content)) {
          const nextContent = [];
          let replaced = false;
          for (const item of targetBlock.content) {
            if (!replaced && item.type === 'link' && item.href === url) {
              nextContent.push({
                type: 'sniMention',
                props: { url, label: formatMentionLabel(url) },
              });
              nextContent.push({ type: 'text', text: ' ', styles: {} });
              replaced = true;
            } else if (!replaced && item.type === 'text' && (item.text || '').includes(url)) {
              const parts = item.text.split(url);
              if (parts[0]) nextContent.push({ type: 'text', text: parts[0], styles: item.styles || {} });
              nextContent.push({
                type: 'sniMention',
                props: { url, label: formatMentionLabel(url) },
              });
              nextContent.push({
                type: 'text',
                text: parts.slice(1).join(url) || ' ',
                styles: item.styles || {},
              });
              replaced = true;
            } else {
              nextContent.push(item);
            }
          }
          if (!replaced) {
            nextContent.push({
              type: 'sniMention',
              props: { url, label: formatMentionLabel(url) },
            });
          }
          ed.updateBlock(targetBlock, { content: nextContent });
        } else {
          ed.insertInlineContent([
            { type: 'sniMention', props: { url, label: formatMentionLabel(url) } },
            ' ',
          ]);
        }
        setTimeout(() => syncHtmlOutput(ed), 40);
        return;
      }

      let replacementBlock = null;
      if (choice === 'embed') {
        if (isImageUrl(url)) {
          replacementBlock = { type: 'image', props: { url, showPreview: true } };
        } else {
          replacementBlock = {
            type: 'sniEmbed',
            props: { url, width: '', align: 'center' },
          };
        }
      } else if (choice === 'bookmark') {
        replacementBlock = {
          type: 'sniBookmark',
          props: { url, width: '', align: 'left' },
        };
      }

      if (replacementBlock) {
        if (targetBlock && targetText === url) {
          ed.replaceBlocks([targetBlock], [replacementBlock]);
        } else if (targetBlock) {
          // Strip pasted URL if it was just appended inline, then insert block cleanly after
          if (Array.isArray(targetBlock.content)) {
            const stripped = targetBlock.content
              .filter((item) => !(item.type === 'link' && item.href === url))
              .map((item) =>
                item.type === 'text' && (item.text || '').includes(url)
                  ? { ...item, text: item.text.replace(url, '').trimEnd() }
                  : item
              )
              .filter((item) => item.type !== 'text' || item.text.length > 0);
            ed.updateBlock(targetBlock, { content: stripped });
          }
          ed.insertBlocks([replacementBlock], targetBlock, 'after');
        } else {
          insertBlockAtCursor(replacementBlock);
        }
      }
      setTimeout(() => syncHtmlOutput(ed), 40);
    } catch (err) {
      console.warn('Error applying Paste As option:', err);
    }
  }, [pasteMenu, insertBlockAtCursor, syncHtmlOutput]);

  // URL Paste Interception -> Shows floating Notion "Paste as" menu right at cursor
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !editable) return;

    const handlePaste = (e) => {
      try {
        // Do not intercept if pasting inside an <input> / <textarea> (e.g. our insert popovers)
        const tag = e.target?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea') return;

        const text = (e.clipboardData?.getData('text/plain') || '').trim();
        if (!text) return;

        if (/[\uFFFC\uFFFD\uFFF0-\uFFFF]/.test(text)) {
          e.preventDefault();
          const cleaned = cleanObjectReplacementChars(text);
          const ed = editorRef.current;
          if (ed) ed.insertInlineContent(cleaned);
          return;
        }

        // Single-line valid URL pasted inside editor -> Show Notion "Paste as" menu
        if (/^https?:\/\//i.test(text) && !text.includes('\n') && !text.includes(' ')) {
          e.preventDefault();
          setDismissedTemplates(true);
          const ed = editorRef.current;
          if (!ed) return;

          // Compute caret bounding rect relative to containerRef before inserting
          let top = 120;
          let left = 48;
          try {
            const cRect = el.getBoundingClientRect();
            const sel = window.getSelection();
            if (sel && sel.rangeCount > 0) {
              const r = sel.getRangeAt(0).getBoundingClientRect();
              if (r && (r.width > 0 || r.height > 0 || r.top > 0)) {
                top = Math.max(40, r.bottom - cRect.top + 8);
                left = Math.max(16, Math.min(cRect.width - 230, r.left - cRect.left));
              }
            }
          } catch {
            // Fallback positioning
          }

          // Insert pasted URL cleanly as inline link at cursor (matching Notion Screenshot 2)
          let blockId = null;
          try {
            const cur = ed.getTextCursorPosition()?.block;
            blockId = cur?.id || null;
            ed.insertInlineContent([
              {
                type: 'link',
                href: text,
                content: text,
              },
            ]);
          } catch (insertErr) {
            console.warn('Inline paste fallback:', insertErr);
          }

          setTimeout(() => syncHtmlOutput(ed), 40);

          setPasteMenu({
            url: text,
            blockId,
            isVideo: isVideoLikeUrl(text),
            isImage: isImageUrl(text),
            isAudio: isAudioUrl(text) || isSpotifyUrl(text),
            top,
            left,
            activeIndex: 0,
          });
        }
      } catch (pasteErr) {
        console.warn('Error handling paste:', pasteErr);
      }
    };

    el.addEventListener('paste', handlePaste, true);
    return () => el.removeEventListener('paste', handlePaste, true);
  }, [editable, syncHtmlOutput]);

  // Keyboard navigation + Outside click dismissal for "Paste as" popover
  useEffect(() => {
    if (!pasteMenu) return;

    const options = ['mention', 'embed', 'bookmark', 'url'];
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setPasteMenu(null);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setPasteMenu((prev) =>
          prev ? { ...prev, activeIndex: (prev.activeIndex + 1) % options.length } : null
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setPasteMenu((prev) =>
          prev
            ? { ...prev, activeIndex: (prev.activeIndex - 1 + options.length) % options.length }
            : null
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleApplyPasteChoice(options[pasteMenu.activeIndex] || 'url');
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        setPasteMenu(null);
      }
    };

    const onPointerDown = (e) => {
      if (pasteMenuRef.current && !pasteMenuRef.current.contains(e.target)) {
        setPasteMenu(null);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('mousedown', onPointerDown, true);
    };
  }, [pasteMenu, handleApplyPasteChoice]);

  // Load initial content into BlockNote once ready
  useEffect(() => {
    if (!editor || ready) return;

    async function loadContent() {
      const sanitized = cleanObjectReplacementChars(initialContent || '');
      if (!sanitized) {
        setIsEmptyCanvas(true);
        setReady(true);
        return;
      }

      try {
        if (sanitized.startsWith('[') && sanitized.endsWith(']')) {
          const blocks = JSON.parse(sanitized);
          editor.replaceBlocks(editor.topLevelBlocks, blocks);
        } else if (/<[a-z][\s\S]*>/i.test(sanitized)) {
          const upgraded = upgradeLegacyHtmlForEditor(sanitized);
          const blocks = await editor.tryParseHTMLToBlocks(upgraded);
          if (blocks && blocks.length > 0) {
            editor.replaceBlocks(editor.topLevelBlocks, blocks);
          }
        } else {
          const blocks = await editor.tryParseMarkdownToBlocks(sanitized);
          if (blocks && blocks.length > 0) {
            editor.replaceBlocks(editor.topLevelBlocks, blocks);
          }
        }
        setIsEmptyCanvas(isEditorDocEmpty(editor.topLevelBlocks));
      } catch (e) {
        console.warn('Error parsing initial content into BlockNote:', e);
      } finally {
        setReady(true);
      }
    }

    loadContent();
  }, [editor, initialContent, ready]);

  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 900 : false
  );
  const [hasTextSelection, setHasTextSelection] = useState(false);

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth <= 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!editable) return undefined;
    const onSelChange = () => {
      try {
        const sel = window.getSelection?.();
        const text = sel ? String(sel.toString() || '').trim() : '';
        const anchor = sel?.anchorNode;
        const container = document.getElementById(editorId);
        const insideEditor = Boolean(container && anchor && container.contains(anchor));
        setHasTextSelection(Boolean(insideEditor && text.length > 0));
      } catch {
        setHasTextSelection(false);
      }
    };
    document.addEventListener('selectionchange', onSelChange);
    return () => document.removeEventListener('selectionchange', onSelChange);
  }, [editable, editorId]);

  const renderFormattingToolbar = useCallback(() => {
    const items = getFormattingToolbarItems();
    const rightIdx = items.findIndex((el) => el?.key === 'textAlignRightButton');
    const justifyBtn = <TextAlignButton textAlignment="justify" key="textAlignJustifyButton" />;
    if (rightIdx >= 0) {
      items.splice(rightIdx + 1, 0, justifyBtn);
    } else {
      items.push(justifyBtn);
    }
    // Replace limited 10-color BlockNote ColorStyleButton with 80+ Google Docs-style color palette
    const colorIdx = items.findIndex((el) => el?.key === 'colorStyleButton');
    const customColorBtn = <SniColorPickerButton key="sniColorPickerButton" />;
    if (colorIdx >= 0) {
      items.splice(colorIdx, 1, customColorBtn);
    } else {
      items.push(customColorBtn);
    }
    return (
      <FormattingToolbar>
        {items}
        <SniFontPickerButton />
        <SniFontSizePickerButton />
      </FormattingToolbar>
    );
  }, []);

  // Export HTML & track empty state for template helper
  const handleChange = async () => {
    if (!editor) return;
    const emptyNow = isEditorDocEmpty(editor.topLevelBlocks);
    setIsEmptyCanvas(emptyNow);
    if (!emptyNow) setDismissedTemplates(true);
    if (!onChange) return;
    try {
      const html = typeof editor.blocksToFullHTML === 'function'
        ? await editor.blocksToFullHTML(editor.topLevelBlocks)
        : await editor.blocksToHTMLLossy(editor.topLevelBlocks);
      const cleaned = cleanObjectReplacementChars(html);
      onChange(cleaned);
    } catch (e) {
      console.warn('Error converting blocks to HTML:', e);
    }
  };

  // Apply Starter Template
  const handleApplyTemplate = (template) => {
    const ed = editorRef.current;
    if (!ed) return;
    setDismissedTemplates(true);
    setIsEmptyCanvas(false);
    try {
      ed.replaceBlocks(ed.topLevelBlocks, template.blocks);
      ed.focus();
      setTimeout(() => syncHtmlOutput(ed), 40);
    } catch (e) {
      console.warn('Error applying template:', e);
    }
  };

  // Custom Slash Menu combining BlockNote defaults + Notion SNI Embed, Bookmark, Callout
  const getCustomSlashMenuItems = useCallback((ed) => {
    const defaultItems = getDefaultReactSlashMenuItems(ed);
    const customItems = [
      {
        title: 'Upload File (Any Type)',
        subtext: 'PDF, Word, Excel, PPT, Video, Audio, Image, ZIP...',
        group: 'Media & Embeds',
        icon: <Paperclip className="w-4 h-4 text-emerald-600" />,
        aliases: ['file', 'upload', 'attach', 'pdf', 'doc', 'docx', 'excel', 'zip', 'audio', 'mp3', 'ppt'],
        onItemClick: () => {
          setDismissedTemplates(true);
          setActivePopover('file');
          setInputUrl('');
        },
      },
      {
        title: 'Callout',
        subtext: 'Highlight key verse, takeaway, or notice box',
        group: 'SNI Blocks',
        icon: <Sparkles className="w-4 h-4 text-amber-600" />,
        aliases: ['callout', 'box', 'note', 'verse'],
        onItemClick: () => {
          setDismissedTemplates(true);
          insertOrUpdateBlockForSlashMenu(ed, {
            type: 'sniCallout',
            props: { icon: '💡', tone: 'slate' },
          });
        },
      },
      {
        title: 'Embed Video',
        subtext: 'Playable & resizable YouTube, Vimeo, or MP4 link',
        group: 'Media & Embeds',
        icon: <Play className="w-4 h-4 text-rose-600" />,
        aliases: ['youtube', 'video', 'vimeo', 'embed'],
        onItemClick: () => {
          setDismissedTemplates(true);
          setActivePopover('video');
          setInputUrl('');
        },
      },
      {
        title: 'Embed Webpage',
        subtext: 'Interactive website, doc, or Spotify frame',
        group: 'Media & Embeds',
        icon: <Globe className="w-4 h-4 text-blue-600" />,
        aliases: ['webpage', 'iframe', 'embed', 'docs'],
        onItemClick: () => {
          setDismissedTemplates(true);
          setLinkMode('embed');
          setActivePopover('link');
          setInputUrl('');
        },
      },
      {
        title: 'Web Bookmark',
        subtext: 'Rich clickable link preview card',
        group: 'Media & Embeds',
        icon: <Bookmark className="w-4 h-4 text-amber-600" />,
        aliases: ['bookmark', 'link', 'card'],
        onItemClick: () => {
          setDismissedTemplates(true);
          setLinkMode('bookmark');
          setActivePopover('link');
          setInputUrl('');
        },
      },
    ];
    const multiColItems = (() => {
      try {
        return getMultiColumnSlashMenuItems(ed) || [];
      } catch {
        return [];
      }
    })();
    return [...defaultItems, ...multiColItems, ...customItems];
  }, []);

  const pasteMenuOptions = pasteMenu
    ? [
        { id: 'mention', label: 'Mention', icon: AtSign },
        {
          id: 'embed',
          label: pasteMenu.isVideo
            ? 'Embed video'
            : pasteMenu.isImage
              ? 'Embed image'
              : pasteMenu.isAudio
                ? 'Embed audio'
                : 'Embed webpage',
          icon: pasteMenu.isVideo ? Play : pasteMenu.isImage ? ImageIcon : Globe,
        },
        { id: 'bookmark', label: 'Bookmark', icon: Bookmark },
        { id: 'url', label: 'URL', icon: LinkIcon },
      ]
    : [];

  return (
    <div
      ref={containerRef}
      id={editorId}
      className="notion-editor-wrapper relative py-2 min-h-[340px]"
      style={{ fontFamily: `'${activeFont}', sans-serif` }}
    >
      <style>{`
        #${editorId} .ProseMirror,
        #${editorId} .ProseMirror p,
        #${editorId} .ProseMirror h1,
        #${editorId} .ProseMirror h2,
        #${editorId} .ProseMirror h3,
        #${editorId} .ProseMirror li,
        #${editorId} .ProseMirror blockquote {
          font-family: '${activeFont}', sans-serif !important;
        }

        #${editorId} .ProseMirror .bn-block-content[data-content-type="paragraph"]:not([data-text-color]) .bn-inline-content,
        #${editorId} .ProseMirror p:not([data-text-color]),
        #${editorId} .ProseMirror li:not([data-text-color]) {
          color: #050b14;
          font-weight: 500;
          font-size: ${activeFontSize};
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          text-rendering: optimizeLegibility;
        }

        /* Always show exact BlockNote text colors & background highlights inside editor */
        #${editorId} .ProseMirror [data-text-color="gray"] { color: #787774 !important; }
        #${editorId} .ProseMirror [data-text-color="brown"] { color: #9f6b53 !important; }
        #${editorId} .ProseMirror [data-text-color="red"] { color: #d44c47 !important; }
        #${editorId} .ProseMirror [data-text-color="orange"] { color: #d9730d !important; }
        #${editorId} .ProseMirror [data-text-color="yellow"] { color: #cb912f !important; }
        #${editorId} .ProseMirror [data-text-color="green"] { color: #448361 !important; }
        #${editorId} .ProseMirror [data-text-color="blue"] { color: #337ea9 !important; }
        #${editorId} .ProseMirror [data-text-color="purple"] { color: #9065b0 !important; }
        #${editorId} .ProseMirror [data-text-color="pink"] { color: #c14c8a !important; }

        #${editorId} .ProseMirror [data-background-color="gray"] { background-color: #ebeced !important; }
        #${editorId} .ProseMirror [data-background-color="brown"] { background-color: #e9e5e3 !important; }
        #${editorId} .ProseMirror [data-background-color="red"] { background-color: #fbe4e4 !important; }
        #${editorId} .ProseMirror [data-background-color="orange"] { background-color: #faebdd !important; }
        #${editorId} .ProseMirror [data-background-color="yellow"] { background-color: #fbf3db !important; }
        #${editorId} .ProseMirror [data-background-color="green"] { background-color: #ddedea !important; }
        #${editorId} .ProseMirror [data-background-color="blue"] { background-color: #ddebf1 !important; }
        #${editorId} .ProseMirror [data-background-color="purple"] { background-color: #eae4f2 !important; }
        #${editorId} .ProseMirror [data-background-color="pink"] { background-color: #f4dfeb !important; }

        #${editorId} .ProseMirror [data-text-alignment="justify"] { text-align: justify; }
        #${editorId} .ProseMirror [data-sni-font] {
          /* let inline font-family from SniFontPickerButton always win */
        }

        #${editorId} .ProseMirror h1 { font-size: calc(${activeFontSize} * 1.95) !important; font-weight: 800; color: #071B3B; }
        #${editorId} .ProseMirror h2 { font-size: calc(${activeFontSize} * 1.45) !important; font-weight: 800; color: #071B3B; }
        #${editorId} .ProseMirror h3 { font-size: calc(${activeFontSize} * 1.2) !important; font-weight: 700; color: #071B3B; }

        /* Always keep BlockNote formatting toolbar scrollable & visible on phones/tablets */
        .bn-formatting-toolbar {
          max-width: calc(100vw - 16px) !important;
          overflow-x: auto !important;
          overflow-y: visible !important;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
        }
        .bn-formatting-toolbar::-webkit-scrollbar {
          display: none;
        }
        .sni-mobile-sel-toolbar {
          position: fixed;
          left: 8px;
          right: 8px;
          bottom: 12px;
          z-index: 9998;
          display: flex;
          justify-content: center;
          pointer-events: none;
        }
        .sni-mobile-sel-toolbar > .bn-toolbar {
          pointer-events: auto;
          max-width: 100% !important;
          overflow-x: auto !important;
          flex-wrap: nowrap !important;
          box-shadow: 0 12px 32px rgba(15, 41, 74, 0.22) !important;
          border: 1px solid #cbd5e1 !important;
          border-radius: 14px !important;
          background: rgba(255, 255, 255, 0.98) !important;
          backdrop-filter: blur(8px);
        }

        /* Full-width responsive surface & side-by-side multi-column support */
        #${editorId},
        #${editorId} .bn-container,
        #${editorId} .bn-editor,
        #${editorId} .ProseMirror {
          width: 100% !important;
          max-width: 100% !important;
          padding-left: 16px !important;
          padding-right: 16px !important;
          box-sizing: border-box !important;
        }
        #${editorId} .bn-block-column-list {
          display: flex !important;
          flex-direction: row !important;
          align-items: flex-start !important;
          width: 100% !important;
          max-width: 100% !important;
          gap: 16px !important;
        }
        #${editorId} .bn-block-column {
          flex-basis: 0;
          flex-shrink: 1;
          min-width: 0 !important;
          width: auto;
          position: relative;
        }
        #${editorId} .bn-block-column + .bn-block-column::before {
          content: '';
          position: absolute;
          left: -9px;
          top: 0;
          bottom: 0;
          width: 3px;
          border-radius: 999px;
          background: transparent;
          transition: background 0.15s ease;
          pointer-events: none;
        }
        #${editorId} .bn-block-column-list:hover .bn-block-column + .bn-block-column::before {
          background: rgba(15, 41, 74, 0.14);
        }
        #${editorId} .bn-block-column-list:hover .bn-block-column + .bn-block-column:hover::before {
          background: rgba(197, 155, 39, 0.75);
        }
        #${editorId} .bn-block-column > .bn-block-group,
        #${editorId} .bn-block-column .bn-block-outer,
        #${editorId} .bn-block-column .bn-block-content {
          width: 100% !important;
          max-width: 100% !important;
          box-sizing: border-box !important;
        }
        #${editorId} .bn-block-outer:has(> .bn-block-column-list) {
          width: 100% !important;
          max-width: 100% !important;
        }
        #${editorId} .bn-resize-handle {
          cursor: col-resize !important;
        }
        #${editorId} .ProseMirror,
        #${editorId} .ProseMirror * {
          -webkit-user-select: text !important;
          user-select: text !important;
          -webkit-touch-callout: default !important;
        }
        #${editorId} .sni-selected-block {
          background: rgba(59, 130, 246, 0.12) !important;
          outline: 1.5px solid rgba(59, 130, 246, 0.55) !important;
          border-radius: 8px !important;
        }
        @media (max-width: 700px) {
          #${editorId} .bn-block-column-list {
            flex-direction: column !important;
          }
        }
      `}</style>

      {/* Sticky Multi-Function Free-Writing Insert & Block Bar (stays visible while scrolling long pages) */}
      {editable && (
        <div
          className="sticky top-0 z-40 mb-3 pt-1 pb-1 bg-white/95 backdrop-blur-md"
          style={{ position: 'sticky', top: 0, zIndex: 40 }}
        >
          {toolbarHidden ? (
            <div className="flex items-center justify-end gap-2 py-1 px-1">
              <span className="text-[10.5px] font-semibold text-slate-400 bg-slate-50 border border-slate-200 rounded-md px-2 py-0.5">
                {wordCount} words
              </span>
              <button
                type="button"
                onClick={() => setToolbarHidden(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border bg-[#0F294A] text-white border-[#0F294A] hover:opacity-95 shadow-sm transition cursor-pointer"
                title="Show Editor Toolbar"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#F4B942]" />
                <span>Show Toolbar</span>
              </button>
            </div>
          ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 py-2 px-3 rounded-xl bg-slate-50/95 border border-slate-200/90 shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                Insert:
              </span>

              <button
                type="button"
                onClick={() => {
                  setActivePopover(activePopover === 'image' ? null : 'image');
                  setInputUrl('');
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  activePopover === 'image'
                    ? 'bg-[#0F294A] text-white border-[#0F294A]'
                    : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Image</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActivePopover(activePopover === 'video' ? null : 'video');
                  setInputUrl('');
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  activePopover === 'video'
                    ? 'bg-[#0F294A] text-white border-[#0F294A]'
                    : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>Video</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActivePopover(activePopover === 'file' ? null : 'file');
                  setInputUrl('');
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  activePopover === 'file'
                    ? 'bg-[#0F294A] text-white border-[#0F294A]'
                    : 'bg-amber-50 hover:bg-amber-100 text-[#0F294A] border-amber-300'
                }`}
                title="Upload any type of file (PDF, Word, Excel, PPT, Audio, Video, Image, ZIP, etc.)"
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>File</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActivePopover(activePopover === 'link' ? null : 'link');
                  setInputUrl('');
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  activePopover === 'link'
                    ? 'bg-[#0F294A] text-white border-[#0F294A]'
                    : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <LinkIcon className="w-3.5 h-3.5" />
                <span>Link / Embed</span>
              </button>

              <div className="w-px h-4 bg-slate-200 mx-0.5 hidden sm:block" />

              <button
                type="button"
                onClick={() =>
                  insertBlockAtCursor({
                    type: 'sniCallout',
                    props: { icon: '💡', tone: 'amber' },
                    content: '',
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border bg-white hover:bg-slate-100 text-slate-700 border-slate-200 transition cursor-pointer"
                title="Insert Callout Box"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span className="hidden sm:inline">Callout</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  insertBlockAtCursor({
                    type: 'checkListItem',
                    content: '',
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border bg-white hover:bg-slate-100 text-slate-700 border-slate-200 transition cursor-pointer"
                title="Insert To-do Checklist"
              >
                <CheckSquare className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden sm:inline">To-do</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  insertBlockAtCursor({
                    type: 'table',
                    content: {
                      type: 'tableContent',
                      rows: [
                        { cells: [['Column 1'], ['Column 2']] },
                        { cells: [[''], ['']] },
                      ],
                    },
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border bg-white hover:bg-slate-100 text-slate-700 border-slate-200 transition cursor-pointer"
                title="Insert Table"
              >
                <TableIcon className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden md:inline">Table</span>
              </button>

              <button
                type="button"
                onClick={() => insertBlockAtCursor({ type: 'divider' })}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border bg-white hover:bg-slate-100 text-slate-700 border-slate-200 transition cursor-pointer"
                title="Insert Divider"
              >
                <Minus className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden lg:inline">Divider</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  try {
                    setDismissedTemplates(true);
                    insertColumnList(editor, 2);
                    editor.focus();
                    showToolNotice('Inserted 2 side-by-side columns (drag any block edge to split!)');
                  } catch (e) {
                    console.warn('2-col insert error:', e);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border bg-white hover:bg-slate-100 text-slate-700 border-slate-200 transition cursor-pointer"
                title="Insert 2 Side-by-Side Columns"
              >
                <span className="font-mono text-[11px] text-[#0F294A]">◫</span>
                <span className="hidden sm:inline">2 Cols</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  try {
                    setDismissedTemplates(true);
                    insertColumnList(editor, 3);
                    editor.focus();
                    showToolNotice('Inserted 3 side-by-side columns');
                  } catch (e) {
                    console.warn('3-col insert error:', e);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border bg-white hover:bg-slate-100 text-slate-700 border-slate-200 transition cursor-pointer"
                title="Insert 3 Side-by-Side Columns"
              >
                <span className="font-mono text-[11px] text-[#0F294A]">⫼</span>
                <span className="hidden md:inline">3 Cols</span>
              </button>

              <div className="w-px h-4 bg-slate-200 mx-0.5" />

              <button
                type="button"
                onClick={() => {
                  setActivePopover(null);
                  setToolsOpen((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-extrabold border transition cursor-pointer shadow-xs ${
                  toolsOpen
                    ? 'bg-[#C59B27] text-[#071B3B] border-[#C59B27]'
                    : 'bg-gradient-to-r from-[#0F294A] to-[#173B6B] text-white border-[#0F294A] hover:opacity-95'
                }`}
                title="Open 118+ Free-Note Block Tools"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>118+ Tools</span>
              </button>

              <div className="w-px h-4 bg-slate-200 mx-0.5 hidden sm:block" />

              {/* Block Actions: Select All, Move Up/Down, Copy, Duplicate, Delete */}
              <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-1 py-0.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = !dragSelectMode;
                    setDragSelectMode(next);
                    if (!next) {
                      setSelectedBlockIds([]);
                      containerRef.current
                        ?.querySelectorAll('.sni-selected-block')
                        .forEach((el) => el.classList.remove('sni-selected-block'));
                    } else {
                      showToolNotice('Drag across page (mouse or finger) to select blocks');
                    }
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer transition ${
                    dragSelectMode
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'hover:bg-slate-100 text-slate-700'
                  }`}
                  title="Drag Select Multiple Blocks (Mouse or Touch)"
                >
                  {dragSelectMode ? '✓ Drag Select' : 'Drag Select'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const pmEl = containerRef.current?.querySelector('.ProseMirror');
                      if (pmEl) {
                        pmEl.focus();
                        const sel = window.getSelection();
                        const range = document.createRange();
                        range.selectNodeContents(pmEl);
                        sel?.removeAllRanges();
                        sel?.addRange(range);
                        showToolNotice('Selected all blocks');
                      }
                    } catch (e) {
                      console.warn('Select all error:', e);
                    }
                  }}
                  className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer transition"
                  title="Select All Blocks"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const ed = editorRef.current;
                      const pos = ed?.getTextCursorPosition();
                      const cur = pos?.block;
                      const prev = pos?.prevBlock;
                      if (!ed || !cur || !prev) {
                        showToolNotice('Already at the top');
                        return;
                      }
                      const clone = {
                        type: cur.type,
                        props: cur.props,
                        content: cur.content,
                        children: cur.children,
                      };
                      ed.removeBlocks([cur]);
                      ed.insertBlocks([clone], prev, 'before');
                      ed.focus();
                      syncHtmlOutput(ed);
                      showToolNotice('Moved block up');
                    } catch (e) {
                      console.warn('Move up error:', e);
                    }
                  }}
                  className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer transition"
                  title="Move Block Up"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const ed = editorRef.current;
                      const pos = ed?.getTextCursorPosition();
                      const cur = pos?.block;
                      const next = pos?.nextBlock;
                      if (!ed || !cur || !next) {
                        showToolNotice('Already at the bottom');
                        return;
                      }
                      const clone = {
                        type: cur.type,
                        props: cur.props,
                        content: cur.content,
                        children: cur.children,
                      };
                      ed.removeBlocks([cur]);
                      ed.insertBlocks([clone], next, 'after');
                      ed.focus();
                      syncHtmlOutput(ed);
                      showToolNotice('Moved block down');
                    } catch (e) {
                      console.warn('Move down error:', e);
                    }
                  }}
                  className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer transition"
                  title="Move Block Down"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const ed = editorRef.current;
                      if (!ed) return;
                      const selText = window.getSelection?.()?.toString()?.trim();
                      if (selText) {
                        await navigator.clipboard?.writeText(selText);
                        showToolNotice('Copied selection');
                        return;
                      }
                      const cur = ed.getTextCursorPosition()?.block;
                      if (!cur) return;
                      const md = await ed.blocksToMarkdownLossy([cur]);
                      await navigator.clipboard?.writeText(md || extractPlainTextFromBlocks([cur]));
                      showToolNotice('Copied current block');
                    } catch (e) {
                      console.warn('Copy block error:', e);
                    }
                  }}
                  className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer transition"
                  title="Copy Selected Text or Current Block"
                >
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const ed = editorRef.current;
                      const cur = ed?.getTextCursorPosition()?.block;
                      if (!ed || !cur) return;
                      const stripIds = (blk) => ({
                        type: blk.type,
                        props: blk.props ? { ...blk.props } : undefined,
                        content: blk.content,
                        children: Array.isArray(blk.children) ? blk.children.map(stripIds) : undefined,
                      });
                      ed.insertBlocks([stripIds(cur)], cur, 'after');
                      ed.focus();
                      syncHtmlOutput(ed);
                      showToolNotice('Duplicated block');
                    } catch (e) {
                      console.warn('Duplicate block error:', e);
                    }
                  }}
                  className="px-1.5 py-0.5 rounded hover:bg-amber-50 text-[11px] font-bold text-[#0F294A] cursor-pointer transition"
                  title="Duplicate Current Block"
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const ed = editorRef.current;
                      const cur = ed?.getTextCursorPosition()?.block;
                      if (!ed || !cur) return;
                      if (ed.topLevelBlocks.length <= 1 && (!cur.children || cur.children.length === 0)) {
                        ed.updateBlock(cur, { type: 'paragraph', content: '' });
                      } else {
                        ed.removeBlocks([cur]);
                      }
                      ed.focus();
                      syncHtmlOutput(ed);
                      showToolNotice('Deleted block');
                    } catch (e) {
                      console.warn('Delete block error:', e);
                    }
                  }}
                  className="px-1.5 py-0.5 rounded hover:bg-rose-50 text-[11px] font-bold text-rose-600 cursor-pointer transition"
                  title="Delete Current Block"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10.5px] font-semibold text-slate-500 bg-white border border-slate-200 rounded-md px-2 py-0.5">
                {wordCount} words
              </span>
              <span className="text-[11px] text-slate-400 hidden xl:inline">
                Type <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 font-mono text-[10px]">/</kbd> for blocks
              </span>
              <button
                type="button"
                onClick={() => {
                  setToolbarHidden(true);
                  setToolsOpen(false);
                  setActivePopover(null);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border bg-white hover:bg-slate-100 text-slate-600 border-slate-200 transition cursor-pointer"
                title="Hide Toolbar"
              >
                <span>Hide</span>
              </button>
            </div>
          </div>
          )}

          {toolNotice && (
            <div className="mt-2 px-3 py-1.5 rounded-lg bg-[#0F294A] text-white text-[11.5px] font-semibold flex items-center justify-between shadow-sm">
              <span>{toolNotice}</span>
              <button
                type="button"
                onClick={() => setToolNotice('')}
                className="text-white/70 hover:text-white cursor-pointer ml-2"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <BlockToolsPalette
            open={toolsOpen}
            onClose={() => setToolsOpen(false)}
            onSelectTool={handleSelectTool}
          />

          {/* Inline Insert Popover Panel */}
          {activePopover && (
            <div className="mt-2 p-3.5 rounded-xl bg-white border border-slate-200 shadow-lg space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0F294A]">
                  {activePopover === 'image' && 'Insert Image into Note'}
                  {activePopover === 'video' && 'Upload or Embed Video (MP4 / YouTube / Vimeo)'}
                  {activePopover === 'file' && 'Upload Any File (All Formats Supported)'}
                  {activePopover === 'link' && 'Add Website Bookmark Card or Live Embed'}
                </span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {activePopover === 'image' && (
                <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                  <input
                    ref={imageFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      const dataUrl = await compressImageFile(file);
                      if (dataUrl) {
                        const uploaded = await uploadToSniDriveOrFallback(dataUrl, {
                          fileName: file.name || `article_img_${Date.now()}.jpg`,
                          mimeType: file.type || 'image/jpeg',
                          subFolder: 'Articles',
                          fallbackDataUrl: dataUrl,
                        });
                        insertImage(uploaded.url);
                        setActivePopover(null);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => imageFileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-[#0F294A] border border-amber-300 text-xs font-bold cursor-pointer shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Image</span>
                  </button>
                  <span className="text-[11px] text-slate-400 text-center">or</span>
                  <div className="flex flex-1 gap-2">
                    <input
                      type="url"
                      value={inputUrl}
                      onChange={(e) => setInputUrl(e.target.value)}
                      placeholder="Paste image URL (https://...)"
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20"
                    />
                    <button
                      type="button"
                      disabled={!inputUrl.trim()}
                      onClick={() => {
                        insertImage(inputUrl);
                        setActivePopover(null);
                        setInputUrl('');
                      }}
                      className="px-4 py-1.5 rounded-lg bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      Insert Image
                    </button>
                  </div>
                </div>
              )}

              {activePopover === 'video' && (
                <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                  <input
                    ref={videoFileInputRef}
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []).filter(Boolean);
                      e.target.value = '';
                      if (files.length) await handleUploadAnyFiles(files);
                    }}
                  />
                  <button
                    type="button"
                    disabled={isUploadingFile}
                    onClick={() => videoFileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-[#0F294A] border border-amber-300 text-xs font-bold cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    {isUploadingFile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    <span>{isUploadingFile ? 'Uploading...' : 'Upload Video'}</span>
                  </button>
                  <span className="text-[11px] text-slate-400 text-center">or</span>
                  <div className="flex flex-1 gap-2">
                    <input
                      type="url"
                      value={inputUrl}
                      onChange={(e) => setInputUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=... or Vimeo / MP4 link"
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20"
                    />
                    <button
                      type="button"
                      disabled={!inputUrl.trim()}
                      onClick={() => {
                        insertVideo(inputUrl);
                        setActivePopover(null);
                        setInputUrl('');
                      }}
                      className="px-4 py-2 rounded-lg bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      Embed Video
                    </button>
                  </div>
                </div>
              )}

              {activePopover === 'file' && (
                <div className="space-y-2.5">
                  <input
                    ref={allFileInputRef}
                    type="file"
                    accept="*/*"
                    multiple
                    className="hidden"
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []).filter(Boolean);
                      e.target.value = '';
                      if (files.length) await handleUploadAnyFiles(files);
                    }}
                  />
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFiles(true);
                    }}
                    onDragLeave={() => setIsDraggingFiles(false)}
                    onDrop={async (e) => {
                      e.preventDefault();
                      setIsDraggingFiles(false);
                      if (e.dataTransfer?.files?.length) {
                        await handleUploadAnyFiles(e.dataTransfer.files);
                      }
                    }}
                    onClick={() => !isUploadingFile && allFileInputRef.current?.click()}
                    className={`rounded-xl border-2 border-dashed p-5 text-center transition cursor-pointer ${
                      isDraggingFiles
                        ? 'border-[#C59B27] bg-amber-50'
                        : 'border-slate-300 hover:border-[#0F294A] bg-slate-50/70'
                    }`}
                  >
                    {isUploadingFile ? (
                      <div className="flex flex-col items-center gap-2 text-[#0F294A]">
                        <Loader2 className="w-6 h-6 animate-spin text-[#C59B27]" />
                        <p className="text-xs font-bold">{uploadStatusText || 'Uploading file...'}</p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="w-10 h-10 rounded-full bg-white border border-slate-200 shadow-2xs mx-auto flex items-center justify-center">
                          <Paperclip className="w-5 h-5 text-[#0F294A]" />
                        </div>
                        <p className="text-xs font-bold text-[#0F294A]">
                          Click to browse or drag &amp; drop any files here
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Supports PDF, Word, Excel, PowerPoint, Images, Videos, Audio, ZIP, TXT, CSV &amp; more (multiple files allowed)
                        </p>
                      </div>
                    )}
                  </div>
                  {uploadErrorText && (
                    <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11.5px] font-semibold flex items-start justify-between gap-2">
                      <span>{uploadErrorText}</span>
                      <button
                        type="button"
                        onClick={() => setUploadErrorText('')}
                        className="text-rose-500 hover:text-rose-800 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {activePopover === 'link' && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setLinkMode('bookmark')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border font-semibold cursor-pointer transition ${
                        linkMode === 'bookmark'
                          ? 'bg-[#0F294A] text-white border-[#0F294A]'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      <Bookmark className="w-3 h-3" />
                      <span>Bookmark Card</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLinkMode('embed')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border font-semibold cursor-pointer transition ${
                        linkMode === 'embed'
                          ? 'bg-[#0F294A] text-white border-[#0F294A]'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      <Globe className="w-3 h-3" />
                      <span>Live Embed</span>
                    </button>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={inputUrl}
                      onChange={(e) => setInputUrl(e.target.value)}
                      placeholder="https://example.com/article or Google Drive / Docs link"
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20"
                    />
                    <button
                      type="button"
                      disabled={!inputUrl.trim()}
                      onClick={() => {
                        insertEmbed(inputUrl, linkMode);
                        setActivePopover(null);
                        setInputUrl('');
                      }}
                      className="px-4 py-2 rounded-lg bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      Insert Link
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* BlockNote Free-Writing Surface with Custom Resizable Blocks, Slash Menu & Mouse/Touch Drag-Select */}
      <div
        className={`relative ${dragSelectMode ? 'touch-none select-none cursor-crosshair' : ''}`}
        onPointerDown={(e) => {
          if (!editable) return;
          const wrapRect = e.currentTarget.getBoundingClientRect();
          const clickedOnText = Boolean(
            e.target?.closest?.('[contenteditable="true"] p, [contenteditable="true"] h1, [contenteditable="true"] h2, [contenteditable="true"] h3, [contenteditable="true"] li, input, textarea, button, a')
          );
          if (!dragSelectMode && clickedOnText) return;
          if (!dragSelectMode && e.pointerType === 'touch') return;
          if (dragSelectMode) {
            e.preventDefault();
          }
          const startX = e.clientX - wrapRect.left;
          const startY = e.clientY - wrapRect.top;
          marqueeStartRef.current = { startX, startY, clientStartX: e.clientX, clientStartY: e.clientY };
          setMarqueeRect({ left: startX, top: startY, width: 0, height: 0 });
        }}
        onPointerMove={(e) => {
          const st = marqueeStartRef.current;
          if (!st) return;
          const wrapRect = e.currentTarget.getBoundingClientRect();
          const curX = e.clientX - wrapRect.left;
          const curY = e.clientY - wrapRect.top;
          const left = Math.min(st.startX, curX);
          const top = Math.min(st.startY, curY);
          const width = Math.abs(curX - st.startX);
          const height = Math.abs(curY - st.startY);
          setMarqueeRect({ left, top, width, height });

          const boxLeft = Math.min(st.clientStartX, e.clientX);
          const boxRight = Math.max(st.clientStartX, e.clientX);
          const boxTop = Math.min(st.clientStartY, e.clientY);
          const boxBottom = Math.max(st.clientStartY, e.clientY);

          const matchedIds = [];
          const blockEls = e.currentTarget.querySelectorAll('.bn-block-outer[data-id]');
          blockEls.forEach((bEl) => {
            const r = bEl.getBoundingClientRect();
            const overlaps =
              r.right >= boxLeft && r.left <= boxRight && r.bottom >= boxTop && r.top <= boxBottom;
            if (overlaps) {
              bEl.classList.add('sni-selected-block');
              const id = bEl.getAttribute('data-id');
              if (id) matchedIds.push(id);
            } else {
              bEl.classList.remove('sni-selected-block');
            }
          });
          setSelectedBlockIds(matchedIds);
        }}
        onPointerUp={() => {
          if (!marqueeStartRef.current) return;
          marqueeStartRef.current = null;
          setMarqueeRect(null);
          if (selectedBlockIds.length > 0) {
            showToolNotice(`Selected ${selectedBlockIds.length} block(s) — use Copy, Duplicate, ↑, ↓, or Delete`);
          }
        }}
        onPointerCancel={() => {
          marqueeStartRef.current = null;
          setMarqueeRect(null);
        }}
      >
        {marqueeRect && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: `${marqueeRect.left}px`,
              top: `${marqueeRect.top}px`,
              width: `${marqueeRect.width}px`,
              height: `${marqueeRect.height}px`,
              background: 'rgba(59, 130, 246, 0.14)',
              border: '1.5px solid rgba(37, 99, 235, 0.75)',
              borderRadius: '6px',
              pointerEvents: 'none',
              zIndex: 50,
            }}
          />
        )}
        <BlockNoteView
          editor={editor}
          editable={editable && !dragSelectMode}
          onChange={handleChange}
          slashMenu={false}
          formattingToolbar={false}
          theme="light"
        >
          <FormattingToolbarController formattingToolbar={renderFormattingToolbar} />
          {isMobileViewport && hasTextSelection && (
            <div className="sni-mobile-sel-toolbar">
              {renderFormattingToolbar()}
            </div>
          )}
          <SuggestionMenuController
            triggerCharacter="/"
            getItems={async (query) =>
              filterSuggestionItems(getCustomSlashMenuItems(editor), query)
            }
          />
        </BlockNoteView>
      </div>

      {/* Notion Empty-Page Starter Suggestions */}
      {editable && isEmptyCanvas && !dismissedTemplates && (
        <div className="sni-template-picker pl-12 pr-4 pt-3 pb-4 select-none">
          <p className="text-sm text-slate-400 mb-3">
            Press <span className="text-slate-500">‘enter’</span> to continue with an empty page, type{' '}
            <span className="text-slate-500">‘/’</span> for commands, or pick a template
          </p>
          <div className="space-y-0.5 max-w-sm">
            {STARTER_TEMPLATES.map((tpl) => {
              const IconComp = tpl.icon;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm text-slate-500 hover:text-slate-800 hover:bg-slate-100/80 transition text-left cursor-pointer"
                >
                  <IconComp className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{tpl.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setDismissedTemplates(true);
                editor?.focus();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm text-slate-500 hover:text-slate-800 hover:bg-slate-100/80 transition text-left cursor-pointer"
            >
              <FileText className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Empty</span>
            </button>
          </div>
        </div>
      )}

      {/* Notion Floating "Paste as" Menu when pasting a URL */}
      {pasteMenu && editable && (
        <div
          ref={pasteMenuRef}
          style={{ top: `${pasteMenu.top}px`, left: `${pasteMenu.left}px` }}
          className="sni-paste-popover absolute z-50 w-52 bg-white rounded-xl border border-slate-200/90 shadow-xl py-1.5 select-none animate-in fade-in duration-100"
          role="menu"
          aria-label="Paste as"
        >
          <div className="px-3 py-1 flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>Paste as</span>
            <span className="text-[10px] text-slate-300 truncate max-w-[100px]">
              {getHostnameSafe(pasteMenu.url)}
            </span>
          </div>
          {pasteMenuOptions.map((opt, idx) => {
            const IconComp = opt.icon;
            const isHighlighted = pasteMenu.activeIndex === idx;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitem"
                onMouseEnter={() =>
                  setPasteMenu((prev) => (prev ? { ...prev, activeIndex: idx } : null))
                }
                onClick={() => handleApplyPasteChoice(opt.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-[13px] text-left cursor-pointer transition ${
                  isHighlighted
                    ? 'bg-slate-100 text-slate-900 font-medium'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <IconComp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

export default NotionEditor;
