import React from 'react';
import { insertOrUpdateBlockForSlashMenu } from '@blocknote/core';
import { getDefaultReactSlashMenuItems } from '@blocknote/react';
import { insertColumnList, getMultiColumnSlashMenuItems } from '@blocknote/xl-multi-column';
import {
  ArrowRight,
  AtSign,
  Bookmark,
  Calendar,
  CheckSquare,
  ChevronRight,
  Clock,
  Code,
  Code2,
  Columns2,
  Columns3,
  Columns4,
  Copy,
  Database,
  ExternalLink,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Film,
  GalleryHorizontalEnd,
  GitBranch,
  HardDrive,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Image as ImageIcon,
  Kanban,
  LayoutList,
  Link2,
  List,
  ListOrdered,
  ListTree,
  MapPin,
  Minus,
  MousePointerClick,
  Paperclip,
  PenTool,
  Play,
  Quote,
  Sigma,
  Smile,
  Sparkles,
  Table2,
  Trash2,
  Type,
  UserCheck,
  Volume2,
  Workflow,
} from 'lucide-react';
import type { NotionSlashMenuItem } from './NotionSlashMenu';

export interface BuildSlashContext {
  editor: any;
  pageId: string;
  authorName: string;
  onCreateSubpage: (kind: 'page' | 'database', viewType?: string) => void;
  onOpenPageLinkPicker: () => void;
  onOpenMoveToPicker: () => void;
  onOpenUrlPrompt: (mode: 'embed' | 'bookmark', placeholder?: string) => void;
  onTriggerImport: (kind: 'csv' | 'markdown') => void;
}

function stripIds(block: any): any {
  const { id: _id, children, ...rest } = block;
  return {
    ...rest,
    children: Array.isArray(children) ? children.map(stripIds) : undefined,
  };
}

const SLASH_TEXT_COLORS = [
  { id: 'default', label: 'Default text', color: '#37352f', border: '#e5e7eb' },
  { id: 'gray', label: 'Gray text', color: '#787774', border: '#e5e7eb' },
  { id: 'brown', label: 'Brown text', color: '#9f6b53', border: '#e6d8d2' },
  { id: 'orange', label: 'Orange text', color: '#d9730d', border: '#f5dec6' },
  { id: 'yellow', label: 'Yellow text', color: '#cb912f', border: '#f3e5bf' },
  { id: 'green', label: 'Green text', color: '#448361', border: '#cfe3d7' },
  { id: 'blue', label: 'Blue text', color: '#337ea9', border: '#c9e0ee' },
  { id: 'purple', label: 'Purple text', color: '#9065b0', border: '#e0d3eb' },
  { id: 'pink', label: 'Pink text', color: '#c14c8a', border: '#efd1e1' },
  { id: 'red', label: 'Red text', color: '#d44c47', border: '#f3cfce' },
];

const SLASH_BG_COLORS = [
  { id: 'default', label: 'Default background', bg: '#ffffff', border: '#d4d4d8' },
  { id: 'gray', label: 'Gray background', bg: '#f1f1ef', border: '#d4d4d8' },
  { id: 'brown', label: 'Brown background', bg: '#f4eeee', border: '#e0d3ce' },
  { id: 'orange', label: 'Orange background', bg: '#fbecdd', border: '#f3d4b8' },
  { id: 'yellow', label: 'Yellow background', bg: '#fbf3db', border: '#f0dfae' },
  { id: 'green', label: 'Green background', bg: '#edf3ec', border: '#c9e1cd' },
  { id: 'blue', label: 'Blue background', bg: '#e7f3f8', border: '#bdddf0' },
  { id: 'purple', label: 'Purple background', bg: '#f6f3f9', border: '#dfd2ec' },
  { id: 'pink', label: 'Pink background', bg: '#faf1f5', border: '#ecc9db' },
  { id: 'red', label: 'Red background', bg: '#fdebec', border: '#f2c8cb' },
];

function BrandBadge({
  label,
  bg,
  fg = '#ffffff',
}: {
  label: string;
  bg: string;
  fg?: string;
}) {
  return (
    <span
      className="w-4 h-4 rounded-[4px] flex items-center justify-center text-[9px] font-bold leading-none shrink-0"
      style={{ backgroundColor: bg, color: fg }}
    >
      {label}
    </span>
  );
}

export function buildNotionSlashItems(
  ctx: BuildSlashContext
): NotionSlashMenuItem[] {
  const {
    editor: ed,
    pageId,
    authorName,
    onCreateSubpage,
    onOpenPageLinkPicker,
    onOpenMoveToPicker,
    onOpenUrlPrompt,
    onTriggerImport,
  } = ctx;

  const currentBlock = ed.getTextCursorPosition()?.block;
  const turnIntoBlock = (
    targetType: string,
    targetProps?: Record<string, string | number | boolean>
  ) => {
    const active = ed.getTextCursorPosition()?.block;
    if (!active) return;
    ed.updateBlock(active, {
      type: targetType,
      ...(targetProps ? { props: targetProps } : {}),
    });
  };

  const defaultItems = getDefaultReactSlashMenuItems(ed);
  const findDefault = (title: string) =>
    defaultItems.find((it) => it.title.toLowerCase() === title.toLowerCase());

  const columnItems = getMultiColumnSlashMenuItems(ed).map((item) => {
    const isTwo = item.title.toLowerCase().includes('two');
    return {
      title: item.title,
      subtext: item.subtext,
      group: 'Basic blocks',
      icon: isTwo ? (
        <Columns2 className="w-4 h-4" />
      ) : (
        <Columns3 className="w-4 h-4" />
      ),
      aliases: [
        ...(item.aliases || []),
        ...(isTwo
          ? ['two', '2', '2 columns', 'two columns', 'columns', 'split']
          : ['three', '3', '3 columns', 'three columns', 'columns', 'split']),
      ],
      onItemClick: item.onItemClick,
    };
  });

  const embedServices: Array<{
    title: string;
    badge?: 'New' | 'Beta';
    icon: React.JSX.Element;
    placeholder: string;
    aliases?: string[];
  }> = [
    {
      title: 'Google Drive',
      icon: <HardDrive className="w-4 h-4 text-emerald-600" />,
      placeholder: 'Paste a Google Drive link...',
      aliases: ['gdrive', 'drive', 'docs', 'sheets'],
    },
    {
      title: 'Tweet',
      icon: <BrandBadge label="X" bg="#111827" />,
      placeholder: 'Paste a Tweet / X link...',
      aliases: ['twitter', 'x', 'post'],
    },
    {
      title: 'GitHub Gist',
      icon: <BrandBadge label="G" bg="#24292e" />,
      placeholder: 'Paste a GitHub Gist URL...',
      aliases: ['gist', 'github'],
    },
    {
      title: 'Google Maps',
      icon: <MapPin className="w-4 h-4 text-red-500" />,
      placeholder: 'Paste a Google Maps link...',
      aliases: ['maps', 'location'],
    },
    {
      title: 'Figma',
      icon: <BrandBadge label="F" bg="#a259ff" />,
      placeholder: 'Paste a Figma file or prototype link...',
      aliases: ['design', 'ui'],
    },
    {
      title: 'Abstract',
      icon: <BrandBadge label="A" bg="#191a1b" />,
      placeholder: 'Paste an Abstract link...',
    },
    {
      title: 'Invision',
      icon: <BrandBadge label="in" bg="#ff3366" />,
      placeholder: 'Paste an InVision link...',
    },
    {
      title: 'Framer',
      icon: <BrandBadge label="Fr" bg="#0055ff" />,
      placeholder: 'Paste a Framer link...',
    },
    {
      title: 'Whimsical',
      icon: <BrandBadge label="W" bg="#7c3aed" />,
      placeholder: 'Paste a Whimsical board link...',
    },
    {
      title: 'Miro',
      icon: <BrandBadge label="M" bg="#ffd02f" fg="#111111" />,
      placeholder: 'Paste a Miro board link...',
    },
    {
      title: 'Excalidraw',
      icon: <PenTool className="w-4 h-4 text-indigo-500" />,
      placeholder: 'Paste an Excalidraw link...',
    },
    {
      title: 'PDF',
      icon: <FileText className="w-4 h-4 text-rose-500" />,
      placeholder: 'Paste a PDF URL...',
    },
    {
      title: 'Loom',
      icon: <BrandBadge label="L" bg="#625df5" />,
      placeholder: 'Paste a Loom video URL...',
    },
    {
      title: 'Typeform',
      icon: <BrandBadge label="T" bg="#262627" />,
      placeholder: 'Paste a Typeform link...',
    },
    {
      title: 'CodePen',
      icon: <Code2 className="w-4 h-4" />,
      placeholder: 'Paste a CodePen URL...',
    },
    {
      title: 'Replit',
      icon: <BrandBadge label="R" bg="#f26207" />,
      placeholder: 'Paste a Replit link...',
    },
    {
      title: 'Slack',
      icon: <BrandBadge label="#" bg="#4a154b" />,
      placeholder: 'Paste a Slack link...',
    },
    {
      title: 'Trello',
      icon: <BrandBadge label="Tr" bg="#0079bf" />,
      placeholder: 'Paste a Trello card or board link...',
    },
    {
      title: 'OneDrive',
      icon: <BrandBadge label="O" bg="#0364b8" />,
      placeholder: 'Paste a OneDrive link...',
    },
    {
      title: 'Dropbox',
      icon: <BrandBadge label="D" bg="#0061ff" />,
      placeholder: 'Paste a Dropbox link...',
    },
    {
      title: 'Linear',
      icon: <BrandBadge label="Ln" bg="#5e6ad2" />,
      placeholder: 'Paste a Linear issue link...',
    },
    {
      title: 'ClickUp',
      icon: <BrandBadge label="CU" bg="#7b68ee" />,
      placeholder: 'Paste a ClickUp link...',
    },
    {
      title: 'Discord',
      icon: <BrandBadge label="Dc" bg="#5865f2" />,
      placeholder: 'Paste a Discord link...',
    },
    {
      title: 'Asana',
      icon: <BrandBadge label="As" bg="#f06a6a" />,
      placeholder: 'Paste an Asana link...',
    },
    {
      title: 'GitLab',
      icon: <BrandBadge label="GL" bg="#fc6d26" />,
      placeholder: 'Paste a GitLab link...',
    },
    {
      title: 'Zoom',
      icon: <BrandBadge label="Z" bg="#2d8cff" />,
      placeholder: 'Paste a Zoom meeting link...',
    },
    {
      title: 'Jira',
      icon: <BrandBadge label="J" bg="#0052cc" />,
      placeholder: 'Paste a Jira issue link...',
    },
    {
      title: 'GitHub',
      icon: <GitBranch className="w-4 h-4" />,
      placeholder: 'Paste a GitHub repo, PR, or issue URL...',
    },
  ];

  const items: NotionSlashMenuItem[] = [
    // ================= BASIC BLOCKS =================
    {
      title: 'Text',
      subtext: 'Just start writing with plain text.',
      group: 'Basic blocks',
      icon: <Type className="w-4 h-4" />,
      aliases: ['p', 'paragraph', 'plain'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, { type: 'paragraph' }),
    },
    {
      title: 'Heading 1',
      subtext: 'Big section heading.',
      group: 'Basic blocks',
      shortcut: '#',
      icon: <Heading1 className="w-4 h-4" />,
      aliases: ['h1', 'title', 'big heading'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, {
          type: 'heading',
          props: { level: 1, isToggleable: false },
        } as any),
    },
    {
      title: 'Heading 2',
      subtext: 'Medium section heading.',
      group: 'Basic blocks',
      shortcut: '##',
      icon: <Heading2 className="w-4 h-4" />,
      aliases: ['h2', 'subtitle', 'medium heading'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, {
          type: 'heading',
          props: { level: 2, isToggleable: false },
        } as any),
    },
    {
      title: 'Heading 3',
      subtext: 'Small section heading.',
      group: 'Basic blocks',
      shortcut: '###',
      icon: <Heading3 className="w-4 h-4" />,
      aliases: ['h3', 'small heading'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, {
          type: 'heading',
          props: { level: 3, isToggleable: false },
        } as any),
    },
    {
      title: 'Heading 4',
      subtext: 'Compact section heading.',
      group: 'Basic blocks',
      shortcut: '####',
      icon: <Heading4 className="w-4 h-4" />,
      aliases: ['h4', 'subsubheading'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, {
          type: 'heading',
          props: { level: 4, isToggleable: false },
        } as any),
    },
    {
      title: 'Bulleted list',
      subtext: 'Create a simple bulleted list.',
      group: 'Basic blocks',
      shortcut: '-',
      icon: <List className="w-4 h-4" />,
      aliases: ['ul', 'bullet', 'list'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, { type: 'bulletListItem' }),
    },
    {
      title: 'Numbered list',
      subtext: 'Create a list with numbering.',
      group: 'Basic blocks',
      shortcut: '1.',
      icon: <ListOrdered className="w-4 h-4" />,
      aliases: ['ol', 'numbered', 'ordered'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, { type: 'numberedListItem' }),
    },
    {
      title: 'To-do list',
      subtext: 'Track tasks with a to-do list.',
      group: 'Basic blocks',
      shortcut: '[]',
      icon: <CheckSquare className="w-4 h-4" />,
      aliases: ['todo', 'checkbox', 'task', 'check list'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, { type: 'checkListItem' }),
    },
    {
      title: 'Toggle list',
      subtext: 'Toggles can hide and show content inside.',
      group: 'Basic blocks',
      shortcut: '>',
      icon: <ChevronRight className="w-4 h-4" />,
      aliases: ['toggle', 'collapse', 'accordion'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, { type: 'toggleListItem' }),
    },
    {
      title: 'Page',
      subtext: 'Embed a sub-page inside this page.',
      group: 'Basic blocks',
      icon: <FileText className="w-4 h-4" />,
      aliases: ['subpage', 'new page', 'doc'],
      onItemClick: () => onCreateSubpage('page'),
    },
    {
      title: 'Callout',
      subtext: 'Make writing stand out.',
      group: 'Basic blocks',
      icon: <Sparkles className="w-4 h-4" />,
      aliases: ['callout', 'box', 'note', 'info'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, {
          type: 'sniCallout',
          props: { icon: '💡', tone: 'slate' },
        } as any),
    },
    {
      title: 'Quote',
      subtext: 'Capture a quote.',
      group: 'Basic blocks',
      shortcut: '"',
      icon: <Quote className="w-4 h-4" />,
      aliases: ['blockquote', 'citation'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, { type: 'quote' }),
    },
    {
      title: 'Table',
      subtext: 'Add a simple tabular content block.',
      group: 'Basic blocks',
      icon: <Table2 className="w-4 h-4" />,
      aliases: ['grid', 'spreadsheet', 'rows'],
      onItemClick: () => {
        const def = findDefault('Table');
        if (def) {
          def.onItemClick();
        } else {
          insertOrUpdateBlockForSlashMenu(ed, {
            type: 'table',
            content: {
              type: 'tableContent',
              rows: [
                { cells: ['Column 1', 'Column 2', 'Column 3'] },
                { cells: ['', '', ''] },
              ],
            },
          } as any);
        }
      },
    },
    {
      title: 'Divider',
      subtext: 'Visually divide blocks.',
      group: 'Basic blocks',
      shortcut: '---',
      icon: <Minus className="w-4 h-4" />,
      aliases: ['hr', 'line', 'separator'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, { type: 'divider' }),
    },
    {
      title: 'Link to page',
      subtext: 'Link to an existing page.',
      group: 'Basic blocks',
      icon: <ExternalLink className="w-4 h-4" />,
      aliases: ['link', 'page link', 'reference'],
      onItemClick: () => onOpenPageLinkPicker(),
    },
    ...columnItems,

    // ================= MEDIA =================
    {
      title: 'Image',
      subtext: 'Upload or embed with a link.',
      group: 'Media',
      icon: <ImageIcon className="w-4 h-4" />,
      aliases: ['img', 'photo', 'picture'],
      onItemClick: () => {
        const def = findDefault('Image');
        if (def) def.onItemClick();
        else onOpenUrlPrompt('embed', 'Paste an image URL...');
      },
    },
    {
      title: 'Video',
      subtext: 'Embed from YouTube, Vimeo, or video URL.',
      group: 'Media',
      icon: <Film className="w-4 h-4" />,
      aliases: ['youtube', 'vimeo', 'mp4', 'video'],
      onItemClick: () =>
        onOpenUrlPrompt('embed', 'Paste a YouTube, Vimeo, or video URL...'),
    },
    {
      title: 'Audio',
      subtext: 'Embed from Spotify or audio file.',
      group: 'Media',
      icon: <Volume2 className="w-4 h-4" />,
      aliases: ['mp3', 'sound', 'spotify', 'podcast'],
      onItemClick: () => {
        const def = findDefault('Audio');
        if (def) def.onItemClick();
        else onOpenUrlPrompt('embed', 'Paste an audio or Spotify URL...');
      },
    },
    {
      title: 'Code',
      subtext: 'Capture a code snippet.',
      group: 'Media',
      shortcut: '```',
      icon: <Code className="w-4 h-4" />,
      aliases: ['codeblock', 'pre', 'snippet'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, { type: 'codeBlock' }),
    },
    {
      title: 'File',
      subtext: 'Upload or embed a file.',
      group: 'Media',
      icon: <Paperclip className="w-4 h-4" />,
      aliases: ['attachment', 'upload', 'document'],
      onItemClick: () => {
        const def = findDefault('File');
        if (def) def.onItemClick();
        else onOpenUrlPrompt('embed', 'Paste a file URL...');
      },
    },
    {
      title: 'Web bookmark',
      subtext: 'Save a link as a visual preview.',
      group: 'Media',
      icon: <Bookmark className="w-4 h-4" />,
      aliases: ['bookmark', 'link card', 'url'],
      onItemClick: () =>
        onOpenUrlPrompt('bookmark', 'Paste a website link for bookmark...'),
    },
    {
      title: 'Embed Video',
      subtext: 'Embed YouTube, Shorts, or MP4 directly.',
      group: 'Media',
      icon: <Play className="w-4 h-4 text-rose-500" />,
      aliases: ['youtube', 'shorts', 'embed video'],
      onItemClick: () =>
        onOpenUrlPrompt('embed', 'Paste a YouTube or video URL...'),
    },

    // ================= DATABASE =================
    {
      title: 'Table view',
      subtext: 'Add a table database page.',
      group: 'Database',
      icon: <Table2 className="w-4 h-4" />,
      aliases: ['database table', 'db'],
      onItemClick: () => onCreateSubpage('database', 'Table'),
    },
    {
      title: 'Board view',
      subtext: 'Add a Kanban board database.',
      group: 'Database',
      icon: <Kanban className="w-4 h-4" />,
      aliases: ['kanban', 'board'],
      onItemClick: () => onCreateSubpage('database', 'Board'),
    },
    {
      title: 'Gallery view',
      subtext: 'Add a gallery database.',
      group: 'Database',
      icon: <GalleryHorizontalEnd className="w-4 h-4" />,
      aliases: ['cards', 'gallery'],
      onItemClick: () => onCreateSubpage('database', 'Gallery'),
    },
    {
      title: 'List view',
      subtext: 'Add a list database.',
      group: 'Database',
      icon: <LayoutList className="w-4 h-4" />,
      aliases: ['list database'],
      onItemClick: () => onCreateSubpage('database', 'List'),
    },
    {
      title: 'Calendar view',
      subtext: 'Add a calendar database.',
      group: 'Database',
      icon: <Calendar className="w-4 h-4" />,
      aliases: ['calendar', 'schedule'],
      onItemClick: () => onCreateSubpage('database', 'Calendar'),
    },
    {
      title: 'Database - Inline',
      subtext: 'Create a linked database block.',
      group: 'Database',
      icon: <Database className="w-4 h-4" />,
      aliases: ['inline database', 'db inline'],
      onItemClick: () => onCreateSubpage('database', 'Inline Database'),
    },
    {
      title: 'Database - Full page',
      subtext: 'Create a full-page database.',
      group: 'Database',
      icon: <Database className="w-4 h-4" />,
      aliases: ['full page database', 'db full'],
      onItemClick: () => onCreateSubpage('database', 'Full Page'),
    },

    // ================= ADVANCED BLOCKS =================
    {
      title: 'Table of contents',
      subtext: 'Show an outline of your page.',
      group: 'Advanced blocks',
      icon: <ListTree className="w-4 h-4" />,
      aliases: ['toc', 'outline', 'contents'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, { type: 'sniToc' } as any),
    },
    {
      title: 'Block equation',
      subtext: 'Display a standalone math formula.',
      group: 'Advanced blocks',
      icon: <Sigma className="w-4 h-4" />,
      aliases: ['math', 'katex', 'latex', 'equation'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, {
          type: 'sniEquation',
          props: { latex: '' },
        } as any),
    },
    {
      title: 'Button',
      subtext: 'Create an interactive action button.',
      group: 'Advanced blocks',
      icon: <MousePointerClick className="w-4 h-4" />,
      aliases: ['cta', 'action', 'button'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, {
          type: 'sniButton',
          props: { label: 'Open link', actionUrl: '' },
        } as any),
    },
    {
      title: 'Breadcrumb',
      subtext: 'Show the current page hierarchy.',
      group: 'Advanced blocks',
      icon: <FileText className="w-4 h-4" />,
      aliases: ['path', 'navigation', 'breadcrumb'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, {
          type: 'sniBreadcrumb',
          props: { pageId: '' },
        } as any),
    },
    {
      title: 'Toggle heading 1',
      subtext: 'Hide content inside a large heading.',
      group: 'Advanced blocks',
      shortcut: '# >',
      icon: <Heading1 className="w-4 h-4" />,
      aliases: ['toggle h1', 'th1'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, {
          type: 'heading',
          props: { level: 1, isToggleable: true },
        } as any),
    },
    {
      title: 'Toggle heading 2',
      subtext: 'Hide content inside a medium heading.',
      group: 'Advanced blocks',
      shortcut: '## >',
      icon: <Heading2 className="w-4 h-4" />,
      aliases: ['toggle h2', 'th2'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, {
          type: 'heading',
          props: { level: 2, isToggleable: true },
        } as any),
    },
    {
      title: 'Toggle heading 3',
      subtext: 'Hide content inside a small heading.',
      group: 'Advanced blocks',
      shortcut: '### >',
      icon: <Heading3 className="w-4 h-4" />,
      aliases: ['toggle h3', 'th3'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, {
          type: 'heading',
          props: { level: 3, isToggleable: true },
        } as any),
    },
    {
      title: 'Code - Mermaid',
      subtext: 'Create a Mermaid diagram block.',
      group: 'Advanced blocks',
      icon: <Workflow className="w-4 h-4" />,
      aliases: ['mermaid', 'diagram', 'flowchart'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, {
          type: 'codeBlock',
          props: { language: 'mermaid' },
          content: 'graph TD\n  Start --> Finish',
        } as any),
    },

    // ================= INLINE =================
    {
      title: 'Mention a person',
      subtext: 'Notify or tag a workspace member.',
      group: 'Inline',
      icon: <UserCheck className="w-4 h-4" />,
      aliases: ['person', 'mention', '@', 'user'],
      onItemClick: () => {
        ed.insertInlineContent([
          {
            type: 'text',
            text: `@${authorName || 'Surya'}`,
            styles: { textColor: 'blue', bold: true },
          },
          ' ',
        ]);
      },
    },
    {
      title: 'Mention a page or data source',
      subtext: 'Insert an inline reference to a page.',
      group: 'Inline',
      icon: <AtSign className="w-4 h-4" />,
      aliases: ['mention page', 'link page'],
      onItemClick: () => onOpenPageLinkPicker(),
    },
    {
      title: 'Date or reminder',
      subtext: 'Insert today’s date inline.',
      group: 'Inline',
      icon: <Clock className="w-4 h-4" />,
      aliases: ['date', 'today', 'reminder', 'time'],
      onItemClick: () => {
        const formatted = new Date().toLocaleDateString([], {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
        ed.insertInlineContent([
          {
            type: 'text',
            text: `@${formatted}`,
            styles: { textColor: 'gray', bold: true },
          },
          ' ',
        ]);
      },
    },
    {
      title: 'Emoji',
      subtext: 'Pick an emoji reaction.',
      group: 'Inline',
      icon: <Smile className="w-4 h-4" />,
      aliases: ['emoji', 'icon', 'smiley'],
      onItemClick: () => {
        const def = findDefault('Emoji');
        if (def) def.onItemClick();
        else ed.openSuggestionMenu(':');
      },
    },
    {
      title: 'Inline equation',
      subtext: 'Insert an inline mathematical formula.',
      group: 'Inline',
      icon: <Sigma className="w-4 h-4" />,
      aliases: ['inline math', 'formula'],
      onItemClick: () => {
        ed.insertInlineContent([
          { type: 'text', text: 'E = mc²', styles: { code: true } },
          ' ',
        ]);
      },
    },

    // ================= EMBEDS =================
    {
      title: 'Embed',
      subtext: 'For PDFs, Google Maps, videos, and more.',
      group: 'Embeds',
      icon: <Link2 className="w-4 h-4" />,
      aliases: ['iframe', 'webpage', 'url', 'embed'],
      onItemClick: () =>
        onOpenUrlPrompt('embed', 'Paste any link to embed...'),
    },
    {
      title: 'HTML',
      subtext: 'Render custom HTML or embed widgets.',
      group: 'Embeds',
      badge: 'New',
      icon: <Code2 className="w-4 h-4 text-sky-600" />,
      aliases: ['html', 'custom widget', 'script'],
      onItemClick: () =>
        insertOrUpdateBlockForSlashMenu(ed, {
          type: 'sniHtml',
          props: { html: '' },
        } as any),
    },
    ...embedServices.map((svc) => ({
      title: svc.title,
      subtext: `Embed ${svc.title}`,
      group: 'Embeds',
      badge: svc.badge,
      icon: svc.icon,
      aliases: svc.aliases || [svc.title.toLowerCase()],
      onItemClick: () => onOpenUrlPrompt('embed', svc.placeholder),
    })),

    // ================= IMPORT =================
    {
      title: 'CSV',
      subtext: 'Import a CSV spreadsheet as a table.',
      group: 'Import',
      icon: <FileSpreadsheet className="w-4 h-4" />,
      aliases: ['import csv', 'spreadsheet', 'excel'],
      onItemClick: () => onTriggerImport('csv'),
    },
    {
      title: 'Text and Markdown',
      subtext: 'Import a .md or .txt file into blocks.',
      group: 'Import',
      icon: <FileCode2 className="w-4 h-4" />,
      aliases: ['import markdown', 'md', 'txt', 'import text'],
      onItemClick: () => onTriggerImport('markdown'),
    },

    // ================= TURN INTO =================
    {
      title: 'Text',
      subtext: 'Turn block into plain text.',
      group: 'Turn into',
      icon: <Type className="w-4 h-4" />,
      checked: currentBlock?.type === 'paragraph',
      aliases: ['turn into text', 'paragraph'],
      onItemClick: () => turnIntoBlock('paragraph'),
    },
    {
      title: 'Heading 1',
      subtext: 'Turn block into Heading 1.',
      group: 'Turn into',
      icon: <Heading1 className="w-4 h-4" />,
      checked:
        currentBlock?.type === 'heading' &&
        currentBlock?.props?.level === 1 &&
        !currentBlock?.props?.isToggleable,
      aliases: ['turn into h1'],
      onItemClick: () =>
        turnIntoBlock('heading', { level: 1, isToggleable: false }),
    },
    {
      title: 'Heading 2',
      subtext: 'Turn block into Heading 2.',
      group: 'Turn into',
      icon: <Heading2 className="w-4 h-4" />,
      checked:
        currentBlock?.type === 'heading' &&
        currentBlock?.props?.level === 2 &&
        !currentBlock?.props?.isToggleable,
      aliases: ['turn into h2'],
      onItemClick: () =>
        turnIntoBlock('heading', { level: 2, isToggleable: false }),
    },
    {
      title: 'Heading 3',
      subtext: 'Turn block into Heading 3.',
      group: 'Turn into',
      icon: <Heading3 className="w-4 h-4" />,
      checked:
        currentBlock?.type === 'heading' &&
        currentBlock?.props?.level === 3 &&
        !currentBlock?.props?.isToggleable,
      aliases: ['turn into h3'],
      onItemClick: () =>
        turnIntoBlock('heading', { level: 3, isToggleable: false }),
    },
    {
      title: 'Heading 4',
      subtext: 'Turn block into Heading 4.',
      group: 'Turn into',
      icon: <Heading4 className="w-4 h-4" />,
      checked:
        currentBlock?.type === 'heading' &&
        currentBlock?.props?.level === 4 &&
        !currentBlock?.props?.isToggleable,
      aliases: ['turn into h4'],
      onItemClick: () =>
        turnIntoBlock('heading', { level: 4, isToggleable: false }),
    },
    {
      title: 'Page',
      subtext: 'Turn into a nested sub-page.',
      group: 'Turn into',
      icon: <FileText className="w-4 h-4" />,
      aliases: ['turn into page'],
      onItemClick: () => onCreateSubpage('page'),
    },
    {
      title: 'Page in',
      subtext: 'Move block into another page.',
      group: 'Turn into',
      icon: <ExternalLink className="w-4 h-4" />,
      hasChevron: true,
      aliases: ['page in', 'move block'],
      onItemClick: () => onOpenMoveToPicker(),
    },
    {
      title: 'Bulleted list',
      subtext: 'Turn block into bulleted list.',
      group: 'Turn into',
      icon: <List className="w-4 h-4" />,
      checked: currentBlock?.type === 'bulletListItem',
      aliases: ['turn into bullet'],
      onItemClick: () => turnIntoBlock('bulletListItem'),
    },
    {
      title: 'Numbered list',
      subtext: 'Turn block into numbered list.',
      group: 'Turn into',
      icon: <ListOrdered className="w-4 h-4" />,
      checked: currentBlock?.type === 'numberedListItem',
      aliases: ['turn into numbered'],
      onItemClick: () => turnIntoBlock('numberedListItem'),
    },
    {
      title: 'To-do list',
      subtext: 'Turn block into to-do item.',
      group: 'Turn into',
      icon: <CheckSquare className="w-4 h-4" />,
      checked: currentBlock?.type === 'checkListItem',
      aliases: ['turn into todo'],
      onItemClick: () => turnIntoBlock('checkListItem'),
    },
    {
      title: 'Toggle list',
      subtext: 'Turn block into toggle item.',
      group: 'Turn into',
      icon: <ChevronRight className="w-4 h-4" />,
      checked: currentBlock?.type === 'toggleListItem',
      aliases: ['turn into toggle'],
      onItemClick: () => turnIntoBlock('toggleListItem'),
    },
    {
      title: 'Code',
      subtext: 'Turn block into code snippet.',
      group: 'Turn into',
      icon: <Code className="w-4 h-4" />,
      checked: currentBlock?.type === 'codeBlock',
      aliases: ['turn into code'],
      onItemClick: () => turnIntoBlock('codeBlock'),
    },
    {
      title: 'Quote',
      subtext: 'Turn block into quote.',
      group: 'Turn into',
      icon: <Quote className="w-4 h-4" />,
      checked: currentBlock?.type === 'quote',
      aliases: ['turn into quote'],
      onItemClick: () => turnIntoBlock('quote'),
    },
    {
      title: 'Callout',
      subtext: 'Turn block into callout.',
      group: 'Turn into',
      icon: <Sparkles className="w-4 h-4" />,
      checked: currentBlock?.type === 'sniCallout',
      aliases: ['turn into callout'],
      onItemClick: () =>
        turnIntoBlock('sniCallout', { icon: '💡', tone: 'slate' }),
    },
    {
      title: 'Block equation',
      subtext: 'Turn into block equation.',
      group: 'Turn into',
      icon: <Sigma className="w-4 h-4" />,
      checked: currentBlock?.type === 'sniEquation',
      aliases: ['turn into equation'],
      onItemClick: () => turnIntoBlock('sniEquation', { latex: '' }),
    },
    {
      title: 'Toggle heading 1',
      subtext: 'Turn into toggle heading 1.',
      group: 'Turn into',
      icon: <Heading1 className="w-4 h-4" />,
      checked:
        currentBlock?.type === 'heading' &&
        currentBlock?.props?.level === 1 &&
        !!currentBlock?.props?.isToggleable,
      aliases: ['turn into toggle heading 1'],
      onItemClick: () =>
        turnIntoBlock('heading', { level: 1, isToggleable: true }),
    },
    {
      title: 'Toggle heading 2',
      subtext: 'Turn into toggle heading 2.',
      group: 'Turn into',
      icon: <Heading2 className="w-4 h-4" />,
      checked:
        currentBlock?.type === 'heading' &&
        currentBlock?.props?.level === 2 &&
        !!currentBlock?.props?.isToggleable,
      aliases: ['turn into toggle heading 2'],
      onItemClick: () =>
        turnIntoBlock('heading', { level: 2, isToggleable: true }),
    },
    {
      title: 'Toggle heading 3',
      subtext: 'Turn into toggle heading 3.',
      group: 'Turn into',
      icon: <Heading3 className="w-4 h-4" />,
      checked:
        currentBlock?.type === 'heading' &&
        currentBlock?.props?.level === 3 &&
        !!currentBlock?.props?.isToggleable,
      aliases: ['turn into toggle heading 3'],
      onItemClick: () =>
        turnIntoBlock('heading', { level: 3, isToggleable: true }),
    },
    {
      title: 'Toggle heading 4',
      subtext: 'Turn into toggle heading 4.',
      group: 'Turn into',
      icon: <Heading4 className="w-4 h-4" />,
      checked:
        currentBlock?.type === 'heading' &&
        currentBlock?.props?.level === 4 &&
        !!currentBlock?.props?.isToggleable,
      aliases: ['toggle heading 4', 'th4'],
      onItemClick: () =>
        turnIntoBlock('heading', { level: 4, isToggleable: true }),
    },
    {
      title: '2 columns',
      subtext: 'Split into 2 columns.',
      group: 'Turn into',
      icon: <Columns2 className="w-4 h-4" />,
      aliases: ['2 columns', 'two columns', 'col2'],
      onItemClick: () => insertColumnList(ed, 2),
    },
    {
      title: '3 columns',
      subtext: 'Split into 3 columns.',
      group: 'Turn into',
      icon: <Columns3 className="w-4 h-4" />,
      aliases: ['3 columns', 'three columns', 'col3'],
      onItemClick: () => insertColumnList(ed, 3),
    },
    {
      title: '4 columns',
      subtext: 'Split into 4 columns.',
      group: 'Turn into',
      icon: <Columns4 className="w-4 h-4" />,
      aliases: ['4 columns', 'four columns', 'col4'],
      onItemClick: () => insertColumnList(ed, 4),
    },
    {
      title: '5 columns',
      subtext: 'Split into 5 columns.',
      group: 'Turn into',
      icon: <Columns4 className="w-4 h-4" />,
      aliases: ['5 columns', 'five columns', 'col5'],
      onItemClick: () => insertColumnList(ed, 5),
    },

    // ================= ACTIONS =================
    {
      title: 'Copy link to block',
      subtext: 'Copy direct link to this block.',
      group: 'Actions',
      shortcut: 'Alt+⇧+L',
      icon: <Link2 className="w-4 h-4" />,
      aliases: ['copy link', 'block link'],
      onItemClick: () => {
        const active = ed.getTextCursorPosition()?.block;
        if (active && navigator.clipboard) {
          void navigator.clipboard.writeText(
            `${window.location.origin}/?page=${pageId}#block-${active.id}`
          );
        }
      },
    },
    {
      title: 'Duplicate',
      subtext: 'Duplicate current block.',
      group: 'Actions',
      shortcut: 'Ctrl+D',
      icon: <Copy className="w-4 h-4" />,
      aliases: ['duplicate', 'clone', 'copy block'],
      onItemClick: () => {
        const active = ed.getTextCursorPosition()?.block;
        if (active) {
          ed.insertBlocks([stripIds(active)], active, 'after');
        }
      },
    },
    {
      title: 'Move to',
      subtext: 'Move block to another page.',
      group: 'Actions',
      shortcut: 'Ctrl+⇧+P',
      icon: <ArrowRight className="w-4 h-4" />,
      aliases: ['move to', 'move block'],
      onItemClick: () => onOpenMoveToPicker(),
    },
    {
      title: 'Delete',
      subtext: 'Delete current block.',
      group: 'Actions',
      shortcut: 'Del',
      icon: <Trash2 className="w-4 h-4" />,
      aliases: ['delete', 'remove'],
      onItemClick: () => {
        const active = ed.getTextCursorPosition()?.block;
        if (active) {
          ed.removeBlocks([active]);
        }
      },
    },

    // ================= TEXT COLOR =================
    ...SLASH_TEXT_COLORS.map((c) => ({
      title: c.label,
      subtext: `Set text color to ${c.id}`,
      group: 'Text color',
      icon: (
        <span
          className="w-4 h-4 rounded-[4px] border flex items-center justify-center text-[10px] font-semibold leading-none shrink-0"
          style={{ color: c.color, borderColor: c.border }}
        >
          A
        </span>
      ),
      aliases: [c.label.toLowerCase(), `${c.id} color`, 'text color'],
      onItemClick: () => {
        const active = ed.getTextCursorPosition()?.block;
        if (active && 'textColor' in (active.props || {})) {
          ed.updateBlock(active, {
            props: { ...active.props, textColor: c.id },
          });
        }
      },
    })),

    // ================= BACKGROUND COLOR =================
    ...SLASH_BG_COLORS.map((c) => ({
      title: c.label,
      subtext: `Set background highlight to ${c.id}`,
      group: 'Background color',
      icon: (
        <span
          className="w-4 h-4 rounded-[4px] border shrink-0"
          style={{ backgroundColor: c.bg, borderColor: c.border }}
        />
      ),
      aliases: [c.label.toLowerCase(), `${c.id} background`, 'highlight', 'bg'],
      onItemClick: () => {
        const active = ed.getTextCursorPosition()?.block;
        if (active && 'backgroundColor' in (active.props || {})) {
          ed.updateBlock(active, {
            props: { ...active.props, backgroundColor: c.id },
          });
        }
      },
    })),
  ];

  return items;
}
