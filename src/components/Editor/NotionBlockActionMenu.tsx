import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AddBlockButton,
  useBlockNoteEditor,
  useComponentsContext,
  useExtension,
  useExtensionState,
} from '@blocknote/react';
import { SideMenuExtension } from '@blocknote/core/extensions';
import {
  ArrowRight,
  Bookmark,
  Captions,
  Check,
  CheckSquare,
  ChevronRight,
  Columns2,
  Columns3,
  Copy,
  ExternalLink,
  FileText,
  GripVertical,
  Heading1,
  Heading2,
  Heading3,
  Link2,
  List,
  ListOrdered,
  MessageSquare,
  Palette,
  Play,
  Quote,
  RefreshCw,
  Repeat,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Page } from '../../types/notion';
import { useNotion } from '../../context/NotionContext';

interface NotionSideMenuProps {
  page: Page;
}

type SubMenuType = 'turnInto' | 'moveTo' | 'color' | 'replace' | 'caption' | null;

const BLOCK_TYPE_LABELS: Record<string, string> = {
  paragraph: 'Text',
  heading: 'Heading',
  bulletListItem: 'Bulleted list',
  numberedListItem: 'Numbered list',
  checkListItem: 'To-do list',
  toggleListItem: 'Toggle list',
  quote: 'Quote',
  codeBlock: 'Code',
  table: 'Table',
  image: 'Image',
  video: 'Video',
  audio: 'Audio',
  file: 'File',
  divider: 'Divider',
  sniEmbed: 'Embed',
  sniBookmark: 'Bookmark',
  sniCallout: 'Callout',
  sniPageLink: 'Page',
  sniToc: 'Table of contents',
  sniBreadcrumb: 'Breadcrumb',
  sniButton: 'Button',
  sniEquation: 'Equation',
  sniHtml: 'HTML Embed',
  columnList: 'Columns',
  column: 'Column',
};

const TEXT_COLORS = [
  { id: 'default', label: 'Default text', swatch: '#37352f', border: '#e5e7eb' },
  { id: 'gray', label: 'Gray text', swatch: '#787774', border: '#e5e7eb' },
  { id: 'brown', label: 'Brown text', swatch: '#9f6b53', border: '#e6d8d2' },
  { id: 'orange', label: 'Orange text', swatch: '#d9730d', border: '#f5dec6' },
  { id: 'yellow', label: 'Yellow text', swatch: '#cb912f', border: '#f3e5bf' },
  { id: 'green', label: 'Green text', swatch: '#448361', border: '#cfe3d7' },
  { id: 'blue', label: 'Blue text', swatch: '#337ea9', border: '#c9e0ee' },
  { id: 'purple', label: 'Purple text', swatch: '#9065b0', border: '#e0d3eb' },
  { id: 'pink', label: 'Pink text', swatch: '#c14c8a', border: '#efd1e1' },
  { id: 'red', label: 'Red text', swatch: '#d44c47', border: '#f3cfce' },
];

const BG_COLORS = [
  { id: 'default', label: 'Default background', swatch: 'transparent', border: '#d4d4d8' },
  { id: 'gray', label: 'Gray background', swatch: '#f1f1ef', border: '#d4d4d8' },
  { id: 'brown', label: 'Brown background', swatch: '#f4eeee', border: '#e0d3ce' },
  { id: 'orange', label: 'Orange background', swatch: '#fbecdd', border: '#f3d4b8' },
  { id: 'yellow', label: 'Yellow background', swatch: '#fbf3db', border: '#f0dfae' },
  { id: 'green', label: 'Green background', swatch: '#edf3ec', border: '#c9e1cd' },
  { id: 'blue', label: 'Blue background', swatch: '#e7f3f8', border: '#bdddf0' },
  { id: 'purple', label: 'Purple background', swatch: '#f6f3f9', border: '#dfd2ec' },
  { id: 'pink', label: 'Pink background', swatch: '#faf1f5', border: '#ecc9db' },
  { id: 'red', label: 'Red background', swatch: '#fdebec', border: '#f2c8cb' },
];

function stripBlockIds(block: any): any {
  const { id: _id, children, ...rest } = block;
  return {
    ...rest,
    children: Array.isArray(children) ? children.map(stripBlockIds) : undefined,
  };
}

function extractBlockPlainText(block: any): string {
  if (!block) return '';
  if (typeof block.props?.url === 'string' && block.props.url) {
    return block.props.url;
  }
  if (!Array.isArray(block.content)) return '';
  return block.content
    .map((item: any) => {
      if (typeof item === 'string') return item;
      if (typeof item?.text === 'string') return item.text;
      if (typeof item?.props?.url === 'string') return item.props.url;
      if (Array.isArray(item?.content)) {
        return item.content.map((c: any) => c?.text || '').join('');
      }
      return '';
    })
    .join('')
    .trim();
}

function getBlockHeaderLabel(block: any): string {
  if (!block) return 'Block';
  if (block.type === 'sniEmbed') {
    const url = String(block.props?.url || '').toLowerCase();
    if (url.includes('youtube.com') || url.includes('youtu.be') || url.includes('vimeo.com') || /\.(mp4|webm|mov)(\?|$)/i.test(url)) {
      return 'Video';
    }
    if (/\.(png|jpe?g|gif|webp|svg|avif)(\?|$)/i.test(url)) {
      return 'Image';
    }
    if (/\.(mp3|wav|ogg|m4a)(\?|$)/i.test(url) || url.includes('spotify.com')) {
      return 'Audio';
    }
    return 'Embed';
  }
  if (block.type === 'heading') {
    return `Heading ${block.props?.level || 1}`;
  }
  return BLOCK_TYPE_LABELS[block.type] || block.type;
}

function formatLastEdited(timestamp: number): string {
  const date = new Date(timestamp || Date.now());
  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const timeStr = date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  if (isToday) {
    return `Today at ${timeStr}`;
  }

  return `${date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  })} at ${timeStr}`;
}

export const NotionSideMenu: React.FC<NotionSideMenuProps> = ({ page }) => {
  const Components = useComponentsContext()!;
  const editor = useBlockNoteEditor<any, any, any>();
  const { pages, updatePage, settings } = useNotion();

  const sideMenu = useExtension(SideMenuExtension);
  const block = useExtensionState(SideMenuExtension, {
    selector: (state) => state?.block,
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSub, setActiveSub] = useState<SubMenuType>(null);
  const [moveSearch, setMoveSearch] = useState('');
  const [replaceUrlInput, setReplaceUrlInput] = useState('');
  const [captionInput, setCaptionInput] = useState('');
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 120,
    left: 120,
  });

  const triggerWrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const subMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const wasDraggedRef = useRef(false);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    setActiveSub(null);
    setSearchQuery('');
    setMoveSearch('');
    setCopiedNotice(null);
    sideMenu.unfreezeMenu();
  }, [sideMenu]);

  const openMenu = useCallback(() => {
    const rect = triggerWrapRef.current?.getBoundingClientRect();
    if (rect) {
      const menuW = 264;
      const estimatedH = 440;
      const left = Math.min(
        Math.max(12, rect.right + 6),
        window.innerWidth - menuW - 12
      );
      const top = Math.min(
        Math.max(12, rect.top - 8),
        window.innerHeight - estimatedH - 12
      );
      setMenuPos({ top, left });
    }
    setSearchQuery('');
    setActiveSub(null);
    setMoveSearch('');
    setCopiedNotice(null);
    setReplaceUrlInput(String(block?.props?.url || ''));
    setCaptionInput(String(block?.props?.caption || ''));
    sideMenu.freezeMenu();
    setMenuOpen(true);
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  }, [block, sideMenu]);

  useEffect(() => {
    if (!menuOpen) return;

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current?.contains(target) ||
        subMenuRef.current?.contains(target) ||
        triggerWrapRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu();
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen, closeMenu]);

  // Move-to destination pages
  const moveTargets = useMemo(() => {
    const q = moveSearch.trim().toLowerCase();
    return pages.filter(
      (p) =>
        !p.isArchived &&
        p.id !== page.id &&
        (!q || (p.title || 'Untitled').toLowerCase().includes(q))
    );
  }, [pages, page.id, moveSearch]);

  if (!block) return null;

  const blockUrl = typeof block.props?.url === 'string' ? block.props.url : '';
  const hasUrlProp =
    block.type === 'sniEmbed' ||
    block.type === 'sniBookmark' ||
    block.type === 'image' ||
    block.type === 'video' ||
    block.type === 'audio' ||
    block.type === 'file';
  const supportsCaption = hasUrlProp;
  const supportsColors =
    'textColor' in (block.props || {}) || 'backgroundColor' in (block.props || {});

  const handleTurnInto = (
    targetType: string,
    targetProps?: Record<string, string | number | boolean>
  ) => {
    if (targetType === 'columns-2' || targetType === 'columns-3') {
      const numCols = targetType === 'columns-3' ? 3 : 2;
      const cloned = stripBlockIds(block);
      const columnChildren = Array.from({ length: numCols }, (_, i) => ({
        type: 'column',
        children: [i === 0 ? cloned : { type: 'paragraph' }],
      }));
      editor.replaceBlocks([block], [
        {
          type: 'columnList',
          children: columnChildren,
        },
      ]);
      closeMenu();
      return;
    }

    if (
      (targetType === 'sniEmbed' || targetType === 'sniBookmark') &&
      (blockUrl || extractBlockPlainText(block).startsWith('http'))
    ) {
      const resolvedUrl = blockUrl || extractBlockPlainText(block);
      editor.updateBlock(block, {
        type: targetType,
        props: {
          url: resolvedUrl,
          width: block.props?.width || 'natural',
          align: block.props?.align || 'left',
          caption: block.props?.caption || '',
        },
      });
      closeMenu();
      return;
    }

    if (targetType === 'paragraph' && blockUrl) {
      editor.updateBlock(block, {
        type: 'paragraph',
        content: [{ type: 'link', href: blockUrl, content: blockUrl }],
      });
      closeMenu();
      return;
    }

    const plainText = extractBlockPlainText(block);
    const updatePayload: any = {
      type: targetType,
      ...(targetProps ? { props: targetProps } : {}),
    };
    if (!Array.isArray(block.content) && plainText) {
      updatePayload.content = plainText;
    }
    editor.updateBlock(block, updatePayload);
    closeMenu();
  };

  const handleDuplicate = () => {
    const cloned = stripBlockIds(block);
    editor.insertBlocks([cloned], block, 'after');
    closeMenu();
  };

  const handleDelete = () => {
    const selectedBlocks = editor.getSelection()?.blocks;
    const toRemove =
      selectedBlocks && selectedBlocks.some((b: any) => b.id === block.id)
        ? selectedBlocks
        : [block];
    editor.removeBlocks(toRemove);
    closeMenu();
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotice(label);
      setTimeout(() => closeMenu(), 450);
    } catch {
      closeMenu();
    }
  };

  const handleMoveToPage = (targetPage: Page) => {
    const cloned = stripBlockIds(block);
    const existingBlocks = Array.isArray(targetPage.contentJson)
      ? [...targetPage.contentJson]
      : [];
    updatePage(targetPage.id, {
      contentJson: [...existingBlocks, cloned],
    });
    editor.removeBlocks([block]);
    closeMenu();
  };

  const handleApplyReplace = (e: React.FormEvent) => {
    e.preventDefault();
    const nextUrl = replaceUrlInput.trim();
    if (!nextUrl) return;
    editor.updateBlock(block, {
      props: {
        ...block.props,
        url: nextUrl,
      },
    });
    closeMenu();
  };

  const handleApplyCaption = (e: React.FormEvent) => {
    e.preventDefault();
    editor.updateBlock(block, {
      props: {
        ...block.props,
        caption: captionInput.trim(),
      },
    });
    closeMenu();
  };

  const handleComment = () => {
    const quote = extractBlockPlainText(block);
    closeMenu();
    window.dispatchEvent(
      new CustomEvent('sni:open-comment', { detail: { quote } })
    );
  };

  const q = searchQuery.trim().toLowerCase();
  const matches = (label: string) => !q || label.toLowerCase().includes(q);

  const turnIntoOptions = [
    { id: 'paragraph', label: 'Text', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'heading-1', label: 'Heading 1', icon: <Heading1 className="w-3.5 h-3.5" />, type: 'heading', props: { level: 1, isToggleable: false } },
    { id: 'heading-2', label: 'Heading 2', icon: <Heading2 className="w-3.5 h-3.5" />, type: 'heading', props: { level: 2, isToggleable: false } },
    { id: 'heading-3', label: 'Heading 3', icon: <Heading3 className="w-3.5 h-3.5" />, type: 'heading', props: { level: 3, isToggleable: false } },
    { id: 'bulletListItem', label: 'Bulleted list', icon: <List className="w-3.5 h-3.5" /> },
    { id: 'numberedListItem', label: 'Numbered list', icon: <ListOrdered className="w-3.5 h-3.5" /> },
    { id: 'checkListItem', label: 'To-do list', icon: <CheckSquare className="w-3.5 h-3.5" /> },
    { id: 'toggleListItem', label: 'Toggle list', icon: <Play className="w-3 h-3 fill-current" /> },
    { id: 'quote', label: 'Quote', icon: <Quote className="w-3.5 h-3.5" /> },
    { id: 'sniCallout', label: 'Callout', icon: <Sparkles className="w-3.5 h-3.5" /> },
    ...(blockUrl || extractBlockPlainText(block).startsWith('http')
      ? [
          { id: 'sniEmbed', label: 'Embed video / webpage', icon: <Play className="w-3.5 h-3.5" /> },
          { id: 'sniBookmark', label: 'Bookmark', icon: <Bookmark className="w-3.5 h-3.5" /> },
        ]
      : []),
    { id: 'columns-2', label: '2 Columns', icon: <Columns2 className="w-3.5 h-3.5" /> },
    { id: 'columns-3', label: '3 Columns', icon: <Columns3 className="w-3.5 h-3.5" /> },
  ];

  const subLeft =
    menuPos.left + 264 + 236 < window.innerWidth - 10
      ? menuPos.left + 268
      : Math.max(12, menuPos.left - 240);

  return (
    <Components.SideMenu.Root className="bn-side-menu">
      <AddBlockButton />
      <div ref={triggerWrapRef} className="inline-flex">
        <Components.SideMenu.Button
          label="Drag or click for actions"
          draggable={true}
          onDragStart={(e) => {
            wasDraggedRef.current = true;
            if (menuOpen) closeMenu();
            sideMenu.blockDragStart(e, block);
          }}
          onDragEnd={() => {
            sideMenu.blockDragEnd();
            setTimeout(() => {
              wasDraggedRef.current = false;
            }, 80);
          }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (wasDraggedRef.current) return;
            if (menuOpen) closeMenu();
            else openMenu();
          }}
          className="bn-button"
          icon={<GripVertical size={18} data-test="dragHandle" />}
        />
      </div>

      {menuOpen &&
        createPortal(
          <>
            {/* Main Notion Block Action Popover */}
            <div
              ref={menuRef}
              style={{ top: menuPos.top, left: menuPos.left }}
              className="fixed z-9999 w-[264px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl text-[13px] text-[#37352f] dark:text-[#ebebeb] select-none overflow-hidden animate-in fade-in duration-100"
            >
              {/* Search Actions Bar */}
              <div className="p-2 pb-1.5">
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search actions..."
                  className="w-full px-2.5 py-1.5 text-[13px] rounded-md bg-white dark:bg-[#1e1e1e] border border-blue-500/80 ring-2 ring-blue-500/20 outline-hidden text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400"
                />
              </div>

              <div className="max-h-[370px] overflow-y-auto px-1.5 pb-1.5">
                <div className="px-2 py-1 text-[11px] font-medium text-neutral-400 dark:text-neutral-500">
                  {getBlockHeaderLabel(block)}
                </div>

                {/* Turn into > */}
                {matches('turn into convert') && (
                  <button
                    type="button"
                    onMouseEnter={() => setActiveSub('turnInto')}
                    onClick={() =>
                      setActiveSub(activeSub === 'turnInto' ? null : 'turnInto')
                    }
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md transition-colors ${
                      activeSub === 'turnInto'
                        ? 'bg-neutral-100 dark:bg-neutral-800'
                        : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Repeat className="w-4 h-4 text-neutral-500" />
                      <span>Turn into</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
                  </button>
                )}

                {/* Color > */}
                {supportsColors && matches('color highlight background') && (
                  <button
                    type="button"
                    onMouseEnter={() => setActiveSub('color')}
                    onClick={() =>
                      setActiveSub(activeSub === 'color' ? null : 'color')
                    }
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md transition-colors ${
                      activeSub === 'color'
                        ? 'bg-neutral-100 dark:bg-neutral-800'
                        : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Palette className="w-4 h-4 text-neutral-500" />
                      <span>Color</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
                  </button>
                )}

                {/* Replace (for media/link/embed) */}
                {hasUrlProp && matches('replace url video image') && (
                  <button
                    type="button"
                    onMouseEnter={() => setActiveSub('replace')}
                    onClick={() => setActiveSub('replace')}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md transition-colors ${
                      activeSub === 'replace'
                        ? 'bg-neutral-100 dark:bg-neutral-800'
                        : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <RefreshCw className="w-4 h-4 text-neutral-500" />
                      <span>Replace</span>
                    </span>
                  </button>
                )}

                {/* Caption */}
                {supportsCaption && matches('caption') && (
                  <button
                    type="button"
                    onMouseEnter={() => setActiveSub('caption')}
                    onClick={() => setActiveSub('caption')}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md transition-colors ${
                      activeSub === 'caption'
                        ? 'bg-neutral-100 dark:bg-neutral-800'
                        : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Captions className="w-4 h-4 text-neutral-500" />
                      <span>Caption</span>
                    </span>
                    <span className="text-[11px] text-neutral-400">Ctrl+Alt+M</span>
                  </button>
                )}

                {/* View original */}
                {blockUrl && matches('view original open') && (
                  <button
                    type="button"
                    onMouseEnter={() => setActiveSub(null)}
                    onClick={() => {
                      window.open(blockUrl, '_blank', 'noopener,noreferrer');
                      closeMenu();
                    }}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <ExternalLink className="w-4 h-4 text-neutral-500" />
                      <span>View original</span>
                    </span>
                  </button>
                )}

                <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />

                {/* Copy link to original */}
                {blockUrl && matches('copy link to original') && (
                  <button
                    type="button"
                    onMouseEnter={() => setActiveSub(null)}
                    onClick={() => handleCopyText(blockUrl, 'original')}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Link2 className="w-4 h-4 text-neutral-500" />
                      <span>
                        {copiedNotice === 'original'
                          ? 'Copied original link!'
                          : 'Copy link to original'}
                      </span>
                    </span>
                  </button>
                )}

                {/* Copy link to block */}
                {matches('copy link to block') && (
                  <button
                    type="button"
                    onMouseEnter={() => setActiveSub(null)}
                    onClick={() =>
                      handleCopyText(
                        `${window.location.origin}/?page=${page.id}#block-${block.id}`,
                        'block'
                      )
                    }
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Link2 className="w-4 h-4 text-neutral-500" />
                      <span>
                        {copiedNotice === 'block'
                          ? 'Copied block link!'
                          : 'Copy link to block'}
                      </span>
                    </span>
                    <span className="text-[11px] text-neutral-400">Alt+Shift+L</span>
                  </button>
                )}

                {/* Duplicate */}
                {matches('duplicate') && (
                  <button
                    type="button"
                    onMouseEnter={() => setActiveSub(null)}
                    onClick={handleDuplicate}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Copy className="w-4 h-4 text-neutral-500" />
                      <span>Duplicate</span>
                    </span>
                    <span className="text-[11px] text-neutral-400">Ctrl+D</span>
                  </button>
                )}

                {/* Move to > */}
                {matches('move to page') && (
                  <button
                    type="button"
                    onMouseEnter={() => setActiveSub('moveTo')}
                    onClick={() =>
                      setActiveSub(activeSub === 'moveTo' ? null : 'moveTo')
                    }
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md transition-colors ${
                      activeSub === 'moveTo'
                        ? 'bg-neutral-100 dark:bg-neutral-800'
                        : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <ArrowRight className="w-4 h-4 text-neutral-500" />
                      <span>Move to</span>
                    </span>
                    <span className="text-[11px] text-neutral-400">Ctrl+Shift+P</span>
                  </button>
                )}

                {/* Delete */}
                {matches('delete remove') && (
                  <button
                    type="button"
                    onMouseEnter={() => setActiveSub(null)}
                    onClick={handleDelete}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Trash2 className="w-4 h-4" />
                      <span>Delete</span>
                    </span>
                    <span className="text-[11px] text-neutral-400">Del</span>
                  </button>
                )}

                <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />

                {/* Comment */}
                {matches('comment') && (
                  <button
                    type="button"
                    onMouseEnter={() => setActiveSub(null)}
                    onClick={handleComment}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <MessageSquare className="w-4 h-4 text-neutral-500" />
                      <span>Comment</span>
                    </span>
                    <span className="text-[11px] text-neutral-400">Ctrl+Shift+M</span>
                  </button>
                )}
              </div>

              {/* Last edited footer */}
              <div className="px-3 py-2 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#1f1f1f]">
                <div className="text-[11px] font-medium text-neutral-400 mb-1">
                  Last edited
                </div>
                <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                  <span className="w-4 h-4 rounded-full border border-neutral-300 dark:border-neutral-600 flex items-center justify-center text-[10px] font-semibold text-neutral-600 dark:text-neutral-300 shrink-0">
                    {(settings.name || 'S').charAt(0).toUpperCase()}
                  </span>
                  <span className="truncate font-medium text-neutral-600 dark:text-neutral-300">
                    {settings.name || 'Surya'}
                  </span>
                </div>
                <div className="text-[11px] text-neutral-400 mt-0.5">
                  {formatLastEdited(page.updatedAt)}
                </div>
                {(() => {
                  const text = extractBlockPlainText(block);
                  const chars = text.length;
                  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
                  return (
                    <div className="text-[11px] text-neutral-400">
                      {words} {words === 1 ? 'word' : 'words'}, {chars}{' '}
                      {chars === 1 ? 'character' : 'characters'}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Submenus */}
            {activeSub && (
              <div
                ref={subMenuRef}
                style={{
                  top: Math.min(menuPos.top + 36, window.innerHeight - 340),
                  left: subLeft,
                }}
                className="fixed z-10000 w-[236px] rounded-xl bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 shadow-2xl p-1.5 text-[13px] text-[#37352f] dark:text-[#ebebeb] animate-in fade-in duration-75"
              >
                {activeSub === 'turnInto' && (
                  <div className="max-h-[300px] overflow-y-auto space-y-0.5">
                    <div className="px-2 py-1 text-[11px] font-medium text-neutral-400">
                      Turn into
                    </div>
                    {turnIntoOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          handleTurnInto(opt.type || opt.id, opt.props)
                        }
                        className="w-full flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                      >
                        <span className="flex items-center gap-2.5">
                          <span className="text-neutral-500">{opt.icon}</span>
                          <span>{opt.label}</span>
                        </span>
                        {block.type === (opt.type || opt.id) &&
                          (!opt.props?.level ||
                            block.props?.level === opt.props.level) && (
                            <Check className="w-3.5 h-3.5 text-blue-600" />
                          )}
                      </button>
                    ))}
                  </div>
                )}

                {activeSub === 'moveTo' && (
                  <div className="space-y-1.5">
                    <div className="px-1.5 pt-1 text-[11px] font-medium text-neutral-400">
                      Move block to page
                    </div>
                    <input
                      type="text"
                      value={moveSearch}
                      onChange={(e) => setMoveSearch(e.target.value)}
                      placeholder="Filter pages..."
                      autoFocus
                      className="w-full px-2 py-1 text-xs rounded-md bg-neutral-50 dark:bg-[#1e1e1e] border border-neutral-200 dark:border-neutral-700 outline-hidden focus:border-blue-500"
                    />
                    <div className="max-h-[220px] overflow-y-auto space-y-0.5">
                      {moveTargets.length > 0 ? (
                        moveTargets.map((target) => (
                          <button
                            key={target.id}
                            type="button"
                            onClick={() => handleMoveToPage(target)}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left transition-colors"
                          >
                            <span className="text-sm shrink-0">
                              {target.icon || '📄'}
                            </span>
                            <span className="truncate text-xs">
                              {target.title || 'Untitled'}
                            </span>
                          </button>
                        ))
                      ) : (
                        <div className="px-2 py-3 text-xs text-neutral-400 text-center">
                          No matching pages
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeSub === 'color' && (
                  <div className="max-h-[340px] overflow-y-auto space-y-2 p-1">
                    <div>
                      <div className="px-1.5 pb-1 text-[11px] font-medium text-neutral-400">
                        Text color
                      </div>
                      {TEXT_COLORS.map((c) => (
                        <button
                          key={`text-${c.id}`}
                          type="button"
                          onClick={() => {
                            editor.updateBlock(block, {
                              props: { ...block.props, textColor: c.id },
                            });
                            closeMenu();
                          }}
                          className="w-full flex items-center justify-between px-2 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs"
                        >
                          <span className="flex items-center gap-2.5">
                            <span
                              className="w-5 h-5 rounded-[5px] border flex items-center justify-center font-semibold text-xs"
                              style={{ color: c.swatch, borderColor: c.border }}
                            >
                              A
                            </span>
                            <span>{c.label}</span>
                          </span>
                          {block.props?.textColor === c.id && (
                            <Check className="w-3.5 h-3.5 text-blue-600" />
                          )}
                        </button>
                      ))}
                    </div>
                    <div className="border-t border-neutral-100 dark:border-neutral-800 pt-1.5">
                      <div className="px-1.5 pb-1 text-[11px] font-medium text-neutral-400">
                        Background color
                      </div>
                      {BG_COLORS.map((c) => (
                        <button
                          key={`bg-${c.id}`}
                          type="button"
                          onClick={() => {
                            editor.updateBlock(block, {
                              props: { ...block.props, backgroundColor: c.id },
                            });
                            closeMenu();
                          }}
                          className="w-full flex items-center justify-between px-2 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs"
                        >
                          <span className="flex items-center gap-2.5">
                            <span
                              className="w-5 h-5 rounded-[5px] border"
                              style={{ backgroundColor: c.swatch, borderColor: c.border }}
                            />
                            <span>{c.label}</span>
                          </span>
                          {block.props?.backgroundColor === c.id && (
                            <Check className="w-3.5 h-3.5 text-blue-600" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeSub === 'replace' && (
                  <form onSubmit={handleApplyReplace} className="p-1.5 space-y-2">
                    <div className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
                      Replace link / media URL
                    </div>
                    <input
                      type="url"
                      value={replaceUrlInput}
                      onChange={(e) => setReplaceUrlInput(e.target.value)}
                      placeholder="https://..."
                      autoFocus
                      className="w-full px-2.5 py-1.5 text-xs rounded-md bg-neutral-50 dark:bg-[#1e1e1e] border border-neutral-200 dark:border-neutral-700 outline-hidden focus:border-blue-500"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveSub(null)}
                        className="px-2.5 py-1 text-xs rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-2.5 py-1 text-xs rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium"
                      >
                        Update
                      </button>
                    </div>
                  </form>
                )}

                {activeSub === 'caption' && (
                  <form onSubmit={handleApplyCaption} className="p-1.5 space-y-2">
                    <div className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
                      Block caption
                    </div>
                    <input
                      type="text"
                      value={captionInput}
                      onChange={(e) => setCaptionInput(e.target.value)}
                      placeholder="Write a caption..."
                      autoFocus
                      className="w-full px-2.5 py-1.5 text-xs rounded-md bg-neutral-50 dark:bg-[#1e1e1e] border border-neutral-200 dark:border-neutral-700 outline-hidden focus:border-blue-500"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCaptionInput('');
                          editor.updateBlock(block, {
                            props: { ...block.props, caption: '' },
                          });
                          closeMenu();
                        }}
                        className="px-2 py-1 text-xs text-neutral-500 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      >
                        Clear
                      </button>
                      <button
                        type="submit"
                        className="px-2.5 py-1 text-xs rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium"
                      >
                        Save
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </>,
          document.body
        )}
    </Components.SideMenu.Root>
  );
};
