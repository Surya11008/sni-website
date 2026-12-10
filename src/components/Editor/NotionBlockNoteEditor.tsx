import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import {
  useCreateBlockNote,
  createReactBlockSpec,
  createReactInlineContentSpec,
  SuggestionMenuController,
  SideMenuController,
  FormattingToolbarController,
} from '@blocknote/react';
import {
  BlockNoteSchema,
  filterSuggestionItems,
} from '@blocknote/core';
import { createHeadingBlockSpec } from '@blocknote/core/blocks';
import { en as blockNoteEn } from '@blocknote/core/locales';
import {
  withMultiColumn,
  multiColumnDropCursor,
  locales as multiColumnLocales,
} from '@blocknote/xl-multi-column';
import { BlockNoteView } from '@blocknote/mantine';
import { NotionSideMenu } from './NotionBlockActionMenu';
import { NotionFormattingToolbar } from './NotionFormattingToolbar';
import { NotionSlashMenu } from './NotionSlashMenu';
import {
  createSniBreadcrumb,
  createSniButton,
  createSniEquation,
  createSniHtml,
  createSniPageLink,
  createSniToc,
} from './NotionCustomBlocks';
import { buildNotionSlashItems } from './buildNotionSlashItems';
import {
  AtSign,
  Bookmark,
  Globe,
  Image as ImageIcon,
  Link as LinkIcon,
  Play,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Maximize2,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import type { Page, Block } from '../../types/notion';
import { useNotion } from '../../context/NotionContext';
import { MediaEmbed, LinkBookmarkCard } from './MediaEmbed';

interface NotionBlockNoteEditorProps {
  page: Page;
}

interface PasteMenuState {
  url: string;
  blockId: string | null;
  isVideo: boolean;
  isImage: boolean;
  isAudio: boolean;
  top: number;
  left: number;
  activeIndex: number;
}

function isYouTubeUrl(url: string) {
  return /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([\w-]{11})/.test(url);
}
function isVimeoUrl(url: string) {
  return /vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)/.test(url);
}
function isAudioUrl(url: string) {
  return /\.(mp3|wav|ogg|m4a|aac|flac)([?#].*)?$/i.test(url);
}
function isVideoFileUrl(url: string) {
  return /\.(mp4|webm|ogg|mov|m4v)([?#].*)?$/i.test(url);
}
function isImageUrl(url: string) {
  return /^data:image\//i.test(url) || /\.(png|jpe?g|gif|webp|svg|avif|bmp)([?#].*)?$/i.test(url);
}
function isSpotifyUrl(url: string) {
  return /open\.spotify\.com\/(track|album|playlist|episode|show)\//.test(url);
}
function isVideoLikeUrl(url: string) {
  return isYouTubeUrl(url) || isVimeoUrl(url) || isVideoFileUrl(url);
}

function formatMentionLabel(rawUrl: string) {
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

function getHostnameSafe(rawUrl: string) {
  try {
    return new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`).hostname.replace(/^www\./, '');
  } catch {
    return 'link';
  }
}

interface ResizableFrameProps {
  block: any;
  editor: any;
  isBookmark?: boolean;
  children: (ctx: { activeWidth: string; align: 'left' | 'center' | 'right' }) => React.ReactNode;
}

const ResizableNotionFrame: React.FC<ResizableFrameProps> = ({
  block,
  editor,
  isBookmark = false,
  children,
}) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const [liveWidthPx, setLiveWidthPx] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const savedWidth: string = block.props.width || '';
  const align: 'left' | 'center' | 'right' = block.props.align || (isBookmark ? 'left' : 'center');
  const activeWidth = liveWidthPx ? `${liveWidthPx}px` : savedWidth;

  const updateProps = (nextProps: Record<string, string>) => {
    try {
      editor.updateBlock(block, {
        props: {
          ...block.props,
          ...nextProps,
        },
      });
    } catch (err) {
      console.warn('Could not update block props:', err);
    }
  };

  const handleResizeStart = (side: 'left' | 'right', e: React.MouseEvent) => {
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

    const onMove = (moveEvt: MouseEvent) => {
      const dx = moveEvt.clientX - startX;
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
    } catch (err) {
      console.warn('Error converting embed mode:', err);
    }
  };

  const handleRemove = () => {
    try {
      editor.removeBlocks([block]);
    } catch (err) {
      console.warn('Error removing block:', err);
    }
  };

  const alignWrapperClass =
    align === 'left' ? 'mr-auto ml-0' : align === 'right' ? 'ml-auto mr-0' : 'mx-auto';

  return (
    <div contentEditable={false} className="w-full my-2 select-none" data-url={block.props.url}>
      <div
        ref={frameRef}
        style={activeWidth ? { width: activeWidth, maxWidth: '100%' } : undefined}
        className={`group/embed relative rounded-xl transition-shadow ${
          activeWidth ? 'max-w-full' : 'w-full'
        } ${alignWrapperClass} ${
          isDragging ? 'ring-2 ring-blue-500 shadow-lg' : 'hover:ring-2 hover:ring-blue-400/60'
        }`}
      >
        {editor.isEditable && (
          <div
            className={`absolute -top-9 right-2 z-30 flex items-center gap-1 px-2 py-1 rounded-lg bg-white/95 dark:bg-[#252525]/95 backdrop-blur-md border border-[#e9e9e7] dark:border-[#373737] shadow-lg text-[11px] font-medium text-[#37352f] dark:text-[#ebebeb] transition-opacity ${
              isDragging ? 'opacity-100' : 'opacity-0 group-hover/embed:opacity-100'
            }`}
          >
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
                className={`px-1.5 py-0.5 rounded cursor-pointer transition ${
                  savedWidth === preset.val && !liveWidthPx
                    ? 'bg-[#2383e2] text-white'
                    : 'hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                {preset.label}
              </button>
            ))}

            <div className="w-px h-3.5 bg-[#e9e9e7] dark:bg-[#373737] mx-0.5" />

            <button
              type="button"
              onClick={() => updateProps({ align: 'left' })}
              className={`p-1 rounded cursor-pointer ${align === 'left' ? 'bg-black/10 dark:bg-white/15' : 'hover:bg-black/5 dark:hover:bg-white/10'}`}
              title="Align Left"
            >
              <AlignLeft className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => updateProps({ align: 'center' })}
              className={`p-1 rounded cursor-pointer ${align === 'center' ? 'bg-black/10 dark:bg-white/15' : 'hover:bg-black/5 dark:hover:bg-white/10'}`}
              title="Align Center"
            >
              <AlignCenter className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => updateProps({ align: 'right' })}
              className={`p-1 rounded cursor-pointer ${align === 'right' ? 'bg-black/10 dark:bg-white/15' : 'hover:bg-black/5 dark:hover:bg-white/10'}`}
              title="Align Right"
            >
              <AlignRight className="w-3 h-3" />
            </button>

            <div className="w-px h-3.5 bg-[#e9e9e7] dark:bg-[#373737] mx-0.5" />

            <button
              type="button"
              onClick={handleConvertMode}
              className="px-1.5 py-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer flex items-center gap-1"
              title={isBookmark ? 'Switch to Embed' : 'Switch to Bookmark'}
            >
              {isBookmark ? <Maximize2 className="w-3 h-3" /> : <Bookmark className="w-3 h-3" />}
              <span className="hidden md:inline">{isBookmark ? 'Embed' : 'Card'}</span>
            </button>

            <a
              href={block.props.url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
              title="Open original link"
            >
              <ExternalLink className="w-3 h-3" />
            </a>

            <button
              type="button"
              onClick={handleRemove}
              className="p-1 rounded hover:bg-rose-500/10 text-rose-500 cursor-pointer"
              title="Delete"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}

        <div className={isDragging ? 'pointer-events-none' : ''}>
          {children({ activeWidth, align })}
        </div>

        {editor.isEditable && (
          <>
            <div
              onMouseDown={(e) => handleResizeStart('left', e)}
              title="Drag to resize width"
              className={`absolute left-1.5 top-1/2 -translate-y-1/2 w-2 h-14 rounded-full bg-white/90 dark:bg-neutral-800/90 border border-neutral-300 dark:border-neutral-600 shadow cursor-ew-resize z-20 flex items-center justify-center transition-opacity ${
                isDragging ? 'opacity-100' : 'opacity-0 group-hover/embed:opacity-100'
              }`}
            >
              <span className="w-0.5 h-6 rounded-full bg-neutral-400" />
            </div>
            <div
              onMouseDown={(e) => handleResizeStart('right', e)}
              title="Drag to resize width"
              className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-2 h-14 rounded-full bg-white/90 dark:bg-neutral-800/90 border border-neutral-300 dark:border-neutral-600 shadow cursor-ew-resize z-20 flex items-center justify-center transition-opacity ${
                isDragging ? 'opacity-100' : 'opacity-0 group-hover/embed:opacity-100'
              }`}
            >
              <span className="w-0.5 h-6 rounded-full bg-neutral-400" />
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const createSniEmbed = createReactBlockSpec(
  {
    type: 'sniEmbed',
    propSchema: {
      url: { default: '' },
      width: { default: '' },
      align: { default: 'center', values: ['left', 'center', 'right'] },
      caption: { default: '' },
    },
    content: 'none',
  },
  {
    render: ({ block, editor }) => (
      <ResizableNotionFrame block={block} editor={editor} isBookmark={false}>
        {({ activeWidth, align }) => (
          <div>
            <MediaEmbed
              url={block.props.url}
              customWidth={activeWidth ? '100%' : ''}
              align={align}
              className="!my-0"
            />
            {block.props.caption ? (
              <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400 px-0.5">
                {block.props.caption}
              </p>
            ) : null}
          </div>
        )}
      </ResizableNotionFrame>
    ),
  }
);

const createSniBookmark = createReactBlockSpec(
  {
    type: 'sniBookmark',
    propSchema: {
      url: { default: '' },
      width: { default: '' },
      align: { default: 'left', values: ['left', 'center', 'right'] },
      caption: { default: '' },
    },
    content: 'none',
  },
  {
    render: ({ block, editor }) => (
      <ResizableNotionFrame block={block} editor={editor} isBookmark>
        {() => (
          <div>
            <LinkBookmarkCard url={block.props.url} className="!my-0" />
            {block.props.caption ? (
              <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400 px-0.5">
                {block.props.caption}
              </p>
            ) : null}
          </div>
        )}
      </ResizableNotionFrame>
    ),
  }
);

const CALLOUT_ICONS = ['💡', '📌', '📖', '✨', '⚠️'];
const CALLOUT_TONES: Record<string, string> = {
  slate: 'bg-[#f7f6f3] dark:bg-[#252525] border-[#e9e9e7] dark:border-[#373737]',
  blue: 'bg-sky-50/90 dark:bg-sky-950/40 border-sky-200 dark:border-sky-900',
  amber: 'bg-[#fbf3db] dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-900',
};

const createSniCallout = createReactBlockSpec(
  {
    type: 'sniCallout',
    propSchema: {
      icon: { default: '💡' },
      tone: { default: 'slate', values: ['slate', 'blue', 'amber'] },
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
        const keys: Array<'slate' | 'blue' | 'amber'> = ['slate', 'blue', 'amber'];
        const idx = keys.indexOf(block.props.tone);
        const nextTone = keys[(idx + 1) % keys.length];
        editor.updateBlock(block, { props: { ...block.props, tone: nextTone } });
      };

      return (
        <div
          className={`my-1.5 flex items-start gap-3 px-4 py-3 rounded-lg border ${
            CALLOUT_TONES[block.props.tone] || CALLOUT_TONES.slate
          }`}
        >
          <button
            type="button"
            contentEditable={false}
            onClick={cycleIcon}
            title="Switch icon"
            className="text-lg leading-none select-none shrink-0 mt-0.5 cursor-pointer hover:scale-110 transition-transform"
          >
            {block.props.icon}
          </button>
          <div className="flex-1 min-w-0" ref={contentRef} />
          {editor.isEditable && (
            <button
              type="button"
              contentEditable={false}
              onClick={cycleTone}
              title="Change callout background"
              className="w-3.5 h-3.5 rounded-full border border-neutral-300 dark:border-neutral-600 bg-white/80 dark:bg-neutral-700 shrink-0 mt-1 cursor-pointer"
            />
          )}
        </div>
      );
    },
  }
);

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
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          contentEditable={false}
          className="inline-flex items-center gap-1.5 px-2 py-0.5 mx-0.5 rounded bg-[#f1f1ef] dark:bg-[#2a2a2a] hover:bg-[#e5e5e2] dark:hover:bg-[#333] border border-[#e9e9e7] dark:border-[#373737] text-[#37352f] dark:text-[#ebebeb] text-[0.9em] font-medium no-underline align-baseline transition"
        >
          {isVid ? (
            <Play className="w-3 h-3 text-rose-500 fill-rose-500 shrink-0" />
          ) : (
            <Globe className="w-3 h-3 text-neutral-500 shrink-0" />
          )}
          <span className="truncate max-w-[260px]">{label}</span>
        </a>
      );
    },
  }
);

const notionSchema = withMultiColumn(
  BlockNoteSchema.create().extend({
    blockSpecs: {
      heading: createHeadingBlockSpec({
        levels: [1, 2, 3, 4],
        allowToggleHeadings: true,
      }),
      sniEmbed: createSniEmbed(),
      sniBookmark: createSniBookmark(),
      sniCallout: createSniCallout(),
      sniPageLink: createSniPageLink(),
      sniToc: createSniToc(),
      sniBreadcrumb: createSniBreadcrumb(),
      sniButton: createSniButton(),
      sniEquation: createSniEquation(),
      sniHtml: createSniHtml(),
    },
    inlineContentSpecs: {
      sniMention: createSniMention,
    },
  })
);

function convertToBlockNote(blocks: Block[]): any[] {
  if (!blocks || blocks.length === 0) {
    return [{ type: 'paragraph', content: '' }];
  }
  return blocks.map((b) => {
    if (b.type === 'h1') return { type: 'heading', props: { level: 1 }, content: b.content };
    if (b.type === 'h2') return { type: 'heading', props: { level: 2 }, content: b.content };
    if (b.type === 'h3') return { type: 'heading', props: { level: 3 }, content: b.content };
    if (b.type === 'todo') return { type: 'checkListItem', props: { checked: !!b.checked }, content: b.content };
    if (b.type === 'bullet') return { type: 'bulletListItem', content: b.content };
    if (b.type === 'number') return { type: 'numberedListItem', content: b.content };
    if (b.type === 'toggle') return { type: 'toggleListItem', content: b.content };
    if (b.type === 'quote') return { type: 'quote', content: b.content };
    if (b.type === 'callout') return { type: 'sniCallout', props: { icon: b.calloutIcon || '💡', tone: 'amber' }, content: b.content };
    if (b.type === 'code') return { type: 'codeBlock', props: { language: b.language || 'typescript' }, content: b.content };
    if (b.type === 'divider') return { type: 'divider' };
    return { type: 'paragraph', content: b.content };
  });
}

export const NotionBlockNoteEditor: React.FC<NotionBlockNoteEditorProps> = ({ page }) => {
  const { pages, createPage, updatePage, setActivePageId, settings } = useNotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const pasteMenuRef = useRef<HTMLDivElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [pasteMenu, setPasteMenu] = useState<PasteMenuState | null>(null);
  const [urlPromptMode, setUrlPromptMode] = useState<'embed' | 'bookmark' | null>(null);
  const [urlPromptPlaceholder, setUrlPromptPlaceholder] = useState('Paste a YouTube, Vimeo, or web link (https://...)');
  const [promptUrl, setPromptUrl] = useState('');
  const [pagePickerMode, setPagePickerMode] = useState<'link' | 'move' | null>(null);
  const [pagePickerQuery, setPagePickerQuery] = useState('');
  const [importKind, setImportKind] = useState<'csv' | 'markdown'>('markdown');
  const promptTargetBlockIdRef = useRef<string | null>(null);

  const initialContent = useMemo(() => {
    if (page.contentJson && Array.isArray(page.contentJson) && page.contentJson.length > 0) {
      return page.contentJson;
    }
    return convertToBlockNote(page.blocks);
  }, [page.id]);

  const editor = useCreateBlockNote({
    schema: notionSchema,
    initialContent,
    dropCursor: multiColumnDropCursor,
    dictionary: {
      ...blockNoteEn,
      multi_column: multiColumnLocales.en,
    },
  });

  const editorRef = useRef(editor);
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  const insertBlockAtCursor = useCallback((blockToInsert: any) => {
    const ed = editorRef.current;
    if (!ed) return;
    try {
      const savedBlock = promptTargetBlockIdRef.current
        ? ed.getBlock(promptTargetBlockIdRef.current)
        : null;
      promptTargetBlockIdRef.current = null;
      const currentBlock = savedBlock || ed.getTextCursorPosition()?.block;
      const blocks = ed.topLevelBlocks;
      const anchor = currentBlock || blocks[blocks.length - 1];
      if (anchor) {
        const anchorText = Array.isArray(anchor.content)
          ? anchor.content.map((c: any) => c?.text || '').join('').trim()
          : '';
        const anchorIsEmpty =
          anchor.type === 'paragraph' &&
          (!anchorText || anchorText.startsWith('/'));
        if (anchorIsEmpty) {
          ed.updateBlock(anchor, blockToInsert);
        } else {
          ed.insertBlocks([blockToInsert], anchor, 'after');
        }
      } else {
        ed.replaceBlocks(ed.topLevelBlocks, [blockToInsert]);
      }
      updatePage(page.id, { contentJson: ed.document });
    } catch (err) {
      console.warn('Error inserting block:', err);
    }
  }, [page.id, updatePage]);

  const handleApplyPasteChoice = useCallback(
    (choice: 'mention' | 'embed' | 'bookmark' | 'url') => {
      if (!pasteMenu) return;
      const { url, blockId } = pasteMenu;
      const ed = editorRef.current;
      setPasteMenu(null);
      if (!ed || choice === 'url') return;

      try {
        const targetBlock = (blockId ? ed.getBlock(blockId) : null) || ed.getTextCursorPosition()?.block;
        const targetText =
          targetBlock && Array.isArray(targetBlock.content)
            ? targetBlock.content
                .map((item: any) => (item.type === 'text' ? item.text : item.type === 'link' ? item.href : ''))
                .join('')
                .trim()
            : '';

        if (choice === 'mention') {
          if (targetBlock && Array.isArray(targetBlock.content)) {
            const nextContent: any[] = [];
            let replaced = false;
            for (const item of targetBlock.content as any[]) {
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
            ] as any);
          }
          updatePage(page.id, { contentJson: ed.document });
          return;
        }

        let replacementBlock: any = null;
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
            ed.updateBlock(targetBlock, replacementBlock);
          } else if (targetBlock) {
            if (Array.isArray(targetBlock.content)) {
              const stripped = (targetBlock.content as any[])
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
          updatePage(page.id, { contentJson: ed.document });
        }
      } catch (err) {
        console.warn('Error applying Paste as option:', err);
      }
    },
    [pasteMenu, page.id, updatePage, insertBlockAtCursor]
  );

  // Intercept single-line URL pastes -> Show floating Notion "Paste as" popover
  useEffect(() => {
    const el = containerRef.current;
    if (!el || page.isLocked) return;

    const handlePaste = (e: ClipboardEvent) => {
      try {
        const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea') return;

        const text = (e.clipboardData?.getData('text/plain') || '').trim();
        if (!text) return;

        if (/^https?:\/\//i.test(text) && !text.includes('\n') && !text.includes(' ')) {
          e.preventDefault();
          const ed = editorRef.current;
          if (!ed) return;

          let top = 64;
          let left = 32;
          try {
            const cRect = el.getBoundingClientRect();
            const sel = window.getSelection();
            if (sel && sel.rangeCount > 0) {
              const r = sel.getRangeAt(0).getBoundingClientRect();
              if (r && (r.width > 0 || r.height > 0 || r.top > 0)) {
                top = Math.max(24, r.bottom - cRect.top + 8);
                left = Math.max(12, Math.min(cRect.width - 230, r.left - cRect.left));
              }
            }
          } catch {
            // fallback positioning
          }

          let blockId: string | null = null;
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
            updatePage(page.id, { contentJson: ed.document });
          } catch (insertErr) {
            console.warn('Inline paste fallback:', insertErr);
          }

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
      } catch (err) {
        console.warn('Error handling URL paste:', err);
      }
    };

    el.addEventListener('paste', handlePaste, true);
    return () => el.removeEventListener('paste', handlePaste, true);
  }, [page.id, page.isLocked, updatePage]);

  // Keyboard navigation & outside click dismissal for "Paste as" popover
  useEffect(() => {
    if (!pasteMenu) return;

    const options: Array<'mention' | 'embed' | 'bookmark' | 'url'> = [
      'mention',
      'embed',
      'bookmark',
      'url',
    ];

    const onKeyDown = (e: KeyboardEvent) => {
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

    const onPointerDown = (e: MouseEvent) => {
      if (pasteMenuRef.current && !pasteMenuRef.current.contains(e.target as Node)) {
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

  const handleCreateSubpage = useCallback(
    (kind: 'page' | 'database', viewType?: string) => {
      const ed = editorRef.current;
      const defaultTitle =
        kind === 'database'
          ? `Untitled ${viewType || 'Database'}`
          : 'Untitled page';
      const newId = createPage(
        page.id,
        defaultTitle,
        kind === 'database' ? 'board' : 'document'
      );
      setActivePageId(page.id);
      if (ed) {
        insertBlockAtCursor({
          type: 'sniPageLink',
          props: {
            pageId: newId,
            title: defaultTitle,
            icon: kind === 'database' ? '📊' : '📄',
            kind,
            viewType: viewType || '',
          },
        });
      }
    },
    [createPage, insertBlockAtCursor, page.id, setActivePageId]
  );

  const handleImportFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      const ed = editorRef.current;
      if (!file || !ed) return;
      try {
        const text = await file.text();
        if (importKind === 'csv') {
          const rows = text
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) =>
              line.split(',').map((cell) => cell.trim().replace(/^"|"$/g, ''))
            );
          if (rows.length > 0) {
            const maxCols = Math.max(...rows.map((r) => r.length), 1);
            const normalizedRows = rows.map((r) => ({
              cells: Array.from({ length: maxCols }, (_, i) => r[i] || ''),
            }));
            insertBlockAtCursor({
              type: 'table',
              content: {
                type: 'tableContent',
                rows: normalizedRows,
              },
            });
          }
        } else {
          const parsed = ed.tryParseMarkdownToBlocks(text);
          if (parsed && parsed.length > 0) {
            const saved = promptTargetBlockIdRef.current
              ? ed.getBlock(promptTargetBlockIdRef.current)
              : null;
            promptTargetBlockIdRef.current = null;
            const anchor = saved || ed.getTextCursorPosition()?.block || ed.topLevelBlocks[ed.topLevelBlocks.length - 1];
            if (anchor) {
              ed.insertBlocks(parsed as any, anchor, 'after');
              updatePage(page.id, { contentJson: ed.document });
            }
          }
        }
      } catch (err) {
        console.warn('Error importing file:', err);
      }
    },
    [importKind, insertBlockAtCursor, page.id, updatePage]
  );

  const getCustomSlashMenuItems = useCallback(
    (ed: any) =>
      buildNotionSlashItems({
        editor: ed,
        pageId: page.id,
        authorName: settings.name || 'Surya',
        onCreateSubpage: handleCreateSubpage,
        onOpenPageLinkPicker: () => {
          promptTargetBlockIdRef.current =
            ed.getTextCursorPosition()?.block?.id || null;
          setPagePickerQuery('');
          setPagePickerMode('link');
        },
        onOpenMoveToPicker: () => {
          promptTargetBlockIdRef.current =
            ed.getTextCursorPosition()?.block?.id || null;
          setPagePickerQuery('');
          setPagePickerMode('move');
        },
        onOpenUrlPrompt: (mode, placeholder) => {
          promptTargetBlockIdRef.current =
            ed.getTextCursorPosition()?.block?.id || null;
          setUrlPromptMode(mode);
          setUrlPromptPlaceholder(
            placeholder || 'Paste a YouTube, Vimeo, or web link (https://...)'
          );
          setPromptUrl('');
        },
        onTriggerImport: (kind) => {
          promptTargetBlockIdRef.current =
            ed.getTextCursorPosition()?.block?.id || null;
          setImportKind(kind);
          importInputRef.current?.click();
        },
      }),
    [handleCreateSubpage, page.id, settings.name]
  );

  const pasteMenuOptions: Array<{
    id: 'mention' | 'embed' | 'bookmark' | 'url';
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = pasteMenu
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

  const isFullWidth = page.fullWidth !== undefined ? page.fullWidth : settings.fullWidth;
  const isSmallText = page.smallText !== undefined ? page.smallText : settings.smallText;

  return (
    <div
      ref={containerRef}
      key={page.id}
      className={`relative mx-auto px-6 sm:px-16 py-4 pb-48 transition-all ${
        isFullWidth ? 'max-w-full' : 'max-w-4xl'
      } ${isSmallText ? 'text-xs' : 'text-sm'}`}
    >
      {/* Hidden file importer for /CSV and /Text and Markdown */}
      <input
        ref={importInputRef}
        type="file"
        accept={importKind === 'csv' ? '.csv,text/csv' : '.md,.txt,.markdown,text/plain,text/markdown'}
        onChange={handleImportFileChange}
        className="hidden"
      />

      {/* Quick Page Picker (triggered via /Link to page, /Mention, or /Move to) */}
      {pagePickerMode && (
        <div className="mb-3 p-3 rounded-xl border border-[#e9e9e7] dark:border-[#373737] bg-[#f7f6f3] dark:bg-[#252525] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              autoFocus
              value={pagePickerQuery}
              onChange={(e) => setPagePickerQuery(e.target.value)}
              placeholder={
                pagePickerMode === 'move'
                  ? 'Move block to page...'
                  : 'Search workspace pages to link...'
              }
              className="flex-1 px-3 py-1.5 rounded-lg border border-[#e9e9e7] dark:border-[#373737] bg-white dark:bg-[#191919] text-xs outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={() => setPagePickerMode(null)}
              className="px-2 py-1.5 text-xs text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="max-h-44 overflow-y-auto space-y-0.5">
            {pages
              .filter(
                (p) =>
                  !p.isArchived &&
                  (pagePickerMode !== 'move' || p.id !== page.id) &&
                  (!pagePickerQuery.trim() ||
                    (p.title || 'Untitled')
                      .toLowerCase()
                      .includes(pagePickerQuery.trim().toLowerCase()))
              )
              .map((target) => (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => {
                    const ed = editorRef.current;
                    if (pagePickerMode === 'move' && ed) {
                      const targetBlock = promptTargetBlockIdRef.current
                        ? ed.getBlock(promptTargetBlockIdRef.current)
                        : ed.getTextCursorPosition()?.block;
                      promptTargetBlockIdRef.current = null;
                      if (targetBlock) {
                        const { id: _dropId, ...cloned } = targetBlock as any;
                        const existing = Array.isArray(target.contentJson)
                          ? [...target.contentJson]
                          : [];
                        updatePage(target.id, {
                          contentJson: [...existing, cloned],
                        });
                        ed.removeBlocks([targetBlock]);
                        updatePage(page.id, { contentJson: ed.document });
                      }
                    } else {
                      insertBlockAtCursor({
                        type: 'sniPageLink',
                        props: {
                          pageId: target.id,
                          title: target.title || 'Untitled',
                          icon: target.icon || '📄',
                          kind: target.viewMode === 'board' ? 'database' : 'page',
                          viewType: target.viewMode === 'board' ? 'Board' : '',
                        },
                      });
                    }
                    setPagePickerMode(null);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white dark:hover:bg-[#1e1e1e] text-left text-xs cursor-pointer"
                >
                  <span>{target.icon || '📄'}</span>
                  <span className="truncate font-medium">
                    {target.title || 'Untitled'}
                  </span>
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Quick URL Prompt Modal (triggered via /Embed, /Video, /Figma, etc.) */}
      {urlPromptMode && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = promptUrl.trim();
            if (!trimmed) return;
            if (urlPromptMode === 'bookmark') {
              insertBlockAtCursor({
                type: 'sniBookmark',
                props: { url: trimmed, width: '', align: 'left' },
              });
            } else if (isImageUrl(trimmed)) {
              insertBlockAtCursor({ type: 'image', props: { url: trimmed, showPreview: true } });
            } else {
              insertBlockAtCursor({
                type: 'sniEmbed',
                props: { url: trimmed, width: '', align: 'center' },
              });
            }
            setUrlPromptMode(null);
            setPromptUrl('');
          }}
          className="mb-3 p-3 rounded-xl border border-[#e9e9e7] dark:border-[#373737] bg-[#f7f6f3] dark:bg-[#252525] flex items-center gap-2"
        >
          <input
            type="url"
            autoFocus
            value={promptUrl}
            onChange={(e) => setPromptUrl(e.target.value)}
            placeholder={urlPromptPlaceholder}
            className="flex-1 px-3 py-1.5 rounded-lg border border-[#e9e9e7] dark:border-[#373737] bg-white dark:bg-[#191919] text-xs outline-none"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-[#2383e2] text-white text-xs font-medium cursor-pointer"
          >
            {urlPromptMode === 'bookmark' ? 'Create bookmark' : 'Embed link'}
          </button>
          <button
            type="button"
            onClick={() => setUrlPromptMode(null)}
            className="px-2 py-1.5 text-xs text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      <BlockNoteView
        editor={editor}
        theme={settings.darkMode ? 'dark' : 'light'}
        editable={!page.isLocked}
        slashMenu={false}
        sideMenu={false}
        formattingToolbar={false}
        onChange={() => {
          updatePage(page.id, { contentJson: editor.document });
        }}
      >
        <SuggestionMenuController
          triggerCharacter="/"
          getItems={async (query) =>
            filterSuggestionItems(getCustomSlashMenuItems(editor), query)
          }
          suggestionMenuComponent={NotionSlashMenu}
          onItemClick={(item) => item.onItemClick()}
        />
        <SideMenuController sideMenu={() => <NotionSideMenu page={page} />} />
        <FormattingToolbarController
          formattingToolbar={NotionFormattingToolbar}
        />
      </BlockNoteView>

      {/* Floating Notion "Paste as" Menu when pasting a URL */}
      {pasteMenu && !page.isLocked && (
        <div
          ref={pasteMenuRef}
          style={{ top: `${pasteMenu.top}px`, left: `${pasteMenu.left}px` }}
          className="absolute z-50 w-52 bg-white dark:bg-[#252525] rounded-xl border border-[#e9e9e7] dark:border-[#373737] shadow-xl py-1.5 select-none"
          role="menu"
          aria-label="Paste as"
        >
          <div className="px-3 py-1 flex items-center justify-between text-[11px] font-medium text-[#9b9a97]">
            <span>Paste as</span>
            <span className="text-[10px] opacity-70 truncate max-w-[100px]">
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
                    ? 'bg-[#f1f1ef] dark:bg-white/10 text-[#37352f] dark:text-white font-medium'
                    : 'text-[#37352f] dark:text-neutral-200 hover:bg-[#f7f6f3] dark:hover:bg-white/5'
                }`}
              >
                <IconComp className="w-3.5 h-3.5 text-[#787774] dark:text-neutral-400 shrink-0" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
