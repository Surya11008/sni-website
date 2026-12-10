import React, { useEffect, useState } from 'react';
import { createReactBlockSpec } from '@blocknote/react';
import { ChevronRight, Code2, ExternalLink, FileText, Pencil, Sigma, Table2 } from 'lucide-react';
import { useNotion } from '../../context/NotionContext';

const SniPageLinkBlockView: React.FC<{
  pageId: string;
  fallbackTitle: string;
  fallbackIcon: string;
  kind: string;
  viewType: string;
}> = ({ pageId, fallbackTitle, fallbackIcon, kind, viewType }) => {
  const { pages, setActivePageId } = useNotion();
  const target = pages.find((p) => p.id === pageId && !p.isArchived);

  const title = target?.title || fallbackTitle || 'Untitled';
  const icon = target?.icon || fallbackIcon || (kind === 'database' ? '📊' : '📄');

  return (
    <button
      type="button"
      onClick={() => {
        if (target) setActivePageId(target.id);
      }}
      className="group w-full flex items-center justify-between gap-2.5 px-2.5 py-2 my-1 rounded-lg border border-transparent hover:border-[#e9e9e7] dark:hover:border-[#373737] hover:bg-[#f7f6f3] dark:hover:bg-[#252525] transition-colors text-left cursor-pointer"
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <span className="w-6 h-6 rounded-md bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-sm shrink-0">
          {kind === 'database' && !target?.icon ? (
            <Table2 className="w-3.5 h-3.5 text-neutral-500" />
          ) : (
            icon || <FileText className="w-3.5 h-3.5 text-neutral-500" />
          )}
        </span>
        <span className="font-medium text-sm text-[#37352f] dark:text-[#ebebeb] underline decoration-neutral-300 dark:decoration-neutral-600 underline-offset-4 truncate">
          {title}
        </span>
        {kind === 'database' && (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 shrink-0">
            {viewType || 'Database'}
          </span>
        )}
      </span>
      <span className="opacity-0 group-hover:opacity-100 text-[11px] text-neutral-400 flex items-center gap-1 transition-opacity shrink-0">
        <span>Open</span>
        <ExternalLink className="w-3 h-3" />
      </span>
    </button>
  );
};

export const createSniPageLink = createReactBlockSpec(
  {
    type: 'sniPageLink',
    propSchema: {
      pageId: { default: '' },
      title: { default: 'Untitled' },
      icon: { default: '📄' },
      kind: { default: 'page' },
      viewType: { default: '' },
    },
    content: 'none',
  },
  {
    render: ({ block }) => (
      <SniPageLinkBlockView
        pageId={block.props.pageId}
        fallbackTitle={block.props.title}
        fallbackIcon={block.props.icon}
        kind={block.props.kind}
        viewType={block.props.viewType}
      />
    ),
  }
);

interface TocHeadingItem {
  id: string;
  level: number;
  text: string;
}

function collectHeadings(blocks: any[]): TocHeadingItem[] {
  const result: TocHeadingItem[] = [];
  const walk = (list: any[]) => {
    for (const b of list) {
      if (b?.type === 'heading') {
        const text = Array.isArray(b.content)
          ? b.content.map((c: any) => c?.text || '').join('').trim()
          : '';
        if (text) {
          result.push({
            id: b.id,
            level: Number(b.props?.level || 1),
            text,
          });
        }
      }
      if (Array.isArray(b?.children) && b.children.length > 0) {
        walk(b.children);
      }
    }
  };
  walk(blocks);
  return result;
}

const SniTocBlockView: React.FC<{ editor: any }> = ({ editor }) => {
  const [headings, setHeadings] = useState<TocHeadingItem[]>(() =>
    collectHeadings(editor.document || [])
  );

  useEffect(() => {
    const sync = () => setHeadings(collectHeadings(editor.document || []));
    sync();
    const unsub = editor.onChange?.(sync);
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [editor]);

  return (
    <div className="my-2 px-3 py-2.5 rounded-lg bg-[#f7f6f3]/70 dark:bg-[#252525]/70 border border-[#e9e9e7] dark:border-[#373737] text-xs select-none">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
        Table of contents
      </div>
      {headings.length === 0 ? (
        <div className="text-neutral-400 italic py-0.5">
          Add headings (H1–H4) to generate a table of contents.
        </div>
      ) : (
        <div className="space-y-1">
          {headings.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => {
                const target = document.querySelector(`[data-id="${h.id}"]`);
                target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              style={{ paddingLeft: `${Math.max(0, h.level - 1) * 14}px` }}
              className="block w-full text-left py-0.5 text-neutral-600 dark:text-neutral-300 hover:text-[#2383e2] dark:hover:text-blue-400 underline decoration-neutral-300 dark:decoration-neutral-700 underline-offset-2 truncate cursor-pointer"
            >
              {h.text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const createSniToc = createReactBlockSpec(
  {
    type: 'sniToc',
    propSchema: {},
    content: 'none',
  },
  {
    render: ({ editor }) => <SniTocBlockView editor={editor} />,
  }
);

const SniBreadcrumbBlockView: React.FC<{ pageId: string }> = ({ pageId }) => {
  const { pages, activePage, setActivePageId } = useNotion();
  const current = pages.find((p) => p.id === (pageId || activePage?.id)) || activePage;

  const trail: Array<{ id: string; title: string; icon?: string }> = [];
  let cursor = current;
  let guard = 0;
  while (cursor && guard < 10) {
    trail.unshift({
      id: cursor.id,
      title: cursor.title || 'Untitled',
      icon: cursor.icon,
    });
    cursor = cursor.parentId
      ? pages.find((p) => p.id === cursor!.parentId)
      : undefined;
    guard++;
  }

  return (
    <div className="my-1.5 flex items-center flex-wrap gap-1 text-xs text-neutral-500 dark:text-neutral-400 select-none">
      {trail.map((item, idx) => (
        <React.Fragment key={item.id}>
          {idx > 0 && <ChevronRight className="w-3 h-3 text-neutral-400" />}
          <button
            type="button"
            onClick={() => setActivePageId(item.id)}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
          >
            <span>{item.icon || '📄'}</span>
            <span>{item.title}</span>
          </button>
        </React.Fragment>
      ))}
    </div>
  );
};

export const createSniBreadcrumb = createReactBlockSpec(
  {
    type: 'sniBreadcrumb',
    propSchema: {
      pageId: { default: '' },
    },
    content: 'none',
  },
  {
    render: ({ block }) => <SniBreadcrumbBlockView pageId={block.props.pageId} />,
  }
);

const SniButtonBlockView: React.FC<{ block: any; editor: any }> = ({
  block,
  editor,
}) => {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(block.props.label || 'Click me');
  const [actionUrl, setActionUrl] = useState(block.props.actionUrl || '');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    editor.updateBlock(block, {
      props: {
        label: label.trim() || 'Click me',
        actionUrl: actionUrl.trim(),
      },
    });
    setEditing(false);
  };

  return (
    <div className="my-1.5 inline-flex flex-col gap-2">
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            if (block.props.actionUrl) {
              window.open(block.props.actionUrl, '_blank', 'noopener,noreferrer');
            } else {
              setEditing(true);
            }
          }}
          className="px-3.5 py-1.5 rounded-lg bg-[#2383e2] hover:bg-[#1a73cc] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
        >
          {block.props.label || 'Button'}
        </button>
        <button
          type="button"
          onClick={() => setEditing(!editing)}
          title="Configure button"
          className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      </div>
      {editing && (
        <form
          onSubmit={handleSave}
          className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#252525] flex flex-wrap items-center gap-2 text-xs"
        >
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Button label"
            className="px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#191919] outline-hidden"
          />
          <input
            type="url"
            value={actionUrl}
            onChange={(e) => setActionUrl(e.target.value)}
            placeholder="Target URL (optional)"
            className="px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#191919] outline-hidden w-52"
          />
          <button
            type="submit"
            className="px-2.5 py-1 rounded bg-[#2383e2] text-white font-medium cursor-pointer"
          >
            Save
          </button>
        </form>
      )}
    </div>
  );
};

export const createSniButton = createReactBlockSpec(
  {
    type: 'sniButton',
    propSchema: {
      label: { default: 'New button' },
      actionUrl: { default: '' },
    },
    content: 'none',
  },
  {
    render: ({ block, editor }) => (
      <SniButtonBlockView block={block} editor={editor} />
    ),
  }
);

const SniEquationBlockView: React.FC<{ block: any; editor: any }> = ({
  block,
  editor,
}) => {
  const [editing, setEditing] = useState(!block.props.latex);
  const [latex, setLatex] = useState(block.props.latex || 'E = mc^2');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    editor.updateBlock(block, {
      props: { latex: latex.trim() || 'E = mc^2' },
    });
    setEditing(false);
  };

  return (
    <div className="my-2 rounded-lg border border-[#e9e9e7] dark:border-[#373737] bg-[#f7f6f3]/60 dark:bg-[#252525]/60 px-4 py-3">
      {editing ? (
        <form onSubmit={handleSave} className="flex items-center gap-2 text-xs">
          <Sigma className="w-4 h-4 text-neutral-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={latex}
            onChange={(e) => setLatex(e.target.value)}
            placeholder="Write an equation, e.g. E = mc^2"
            className="flex-1 px-2.5 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#191919] font-mono outline-hidden focus:border-blue-500"
          />
          <button
            type="submit"
            className="px-3 py-1 rounded bg-[#2383e2] text-white font-medium cursor-pointer"
          >
            Done
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="w-full text-center font-serif text-lg tracking-wide text-[#37352f] dark:text-[#ebebeb] hover:opacity-80 cursor-pointer"
          title="Click to edit equation"
        >
          {block.props.latex || 'E = mc^2'}
        </button>
      )}
    </div>
  );
};

export const createSniEquation = createReactBlockSpec(
  {
    type: 'sniEquation',
    propSchema: {
      latex: { default: '' },
    },
    content: 'none',
  },
  {
    render: ({ block, editor }) => (
      <SniEquationBlockView block={block} editor={editor} />
    ),
  }
);

const SniHtmlBlockView: React.FC<{ block: any; editor: any }> = ({
  block,
  editor,
}) => {
  const [editing, setEditing] = useState(!block.props.html);
  const [html, setHtml] = useState(
    block.props.html || '<div style="font-family:sans-serif;padding:12px;">Custom HTML Block</div>'
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    editor.updateBlock(block, { props: { html } });
    setEditing(false);
  };

  return (
    <div className="my-2 rounded-xl border border-[#e9e9e7] dark:border-[#373737] bg-white dark:bg-[#1e1e1e] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#f7f6f3] dark:bg-[#252525] border-b border-[#e9e9e7] dark:border-[#373737] text-[11px] text-neutral-500">
        <span className="flex items-center gap-1.5 font-medium">
          <Code2 className="w-3.5 h-3.5" />
          <span>HTML Embed</span>
        </span>
        <button
          type="button"
          onClick={() => setEditing(!editing)}
          className="px-2 py-0.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 cursor-pointer"
        >
          {editing ? 'Preview' : 'Edit HTML'}
        </button>
      </div>
      {editing ? (
        <form onSubmit={handleSave} className="p-2.5 space-y-2">
          <textarea
            value={html}
            onChange={(e) => setHtml(e.target.value)}
            rows={4}
            placeholder="Paste HTML markup..."
            className="w-full p-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#141414] font-mono text-xs outline-hidden focus:border-blue-500"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-3 py-1 rounded-md bg-[#2383e2] text-white text-xs font-medium cursor-pointer"
            >
              Render HTML
            </button>
          </div>
        </form>
      ) : (
        <iframe
          srcDoc={block.props.html || html}
          title="HTML Embed"
          sandbox="allow-scripts"
          className="w-full h-44 border-0 bg-white"
        />
      )}
    </div>
  );
};

export const createSniHtml = createReactBlockSpec(
  {
    type: 'sniHtml',
    propSchema: {
      html: { default: '' },
    },
    content: 'none',
  },
  {
    render: ({ block, editor }) => (
      <SniHtmlBlockView block={block} editor={editor} />
    ),
  }
);
