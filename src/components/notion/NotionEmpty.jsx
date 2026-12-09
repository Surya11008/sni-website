import { ArrowUpRight, Hash, Plus, Smile, Image as ImageIcon, LayoutTemplate, User } from 'lucide-react';

/**
 * NotionEmpty
 * Renders empty existing or future portal pages with Notion's native "New doc"
 * empty page structure (properties, Discussions, and starter templates).
 */
export function NotionEmpty({
  pageTitle = 'New doc',
  categoryTitle = 'Workspace',
  authorName = 'SNI Member',
  onCreate,
}) {
  return (
    <div className="w-full max-w-[760px] mx-auto py-8 px-4 sm:px-6 text-[#37352F] font-sans">
      {/* Subtle Notion top inline action triggers */}
      {onCreate && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#9B9A97] mb-3">
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F] transition cursor-pointer"
          >
            <Smile className="w-3.5 h-3.5" />
            <span>Add icon</span>
          </button>
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F] transition cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Add cover</span>
          </button>
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F] transition cursor-pointer"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Customize layout</span>
          </button>
        </div>
      )}

      {/* Large Borderless Notion Page Title */}
      <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#37352F] mb-5">
        {pageTitle}
      </h1>

      {/* Notion 2-Column Metadata Rows */}
      <div className="space-y-1.5 text-[13px] pb-4">
        <div className="flex items-center min-h-[28px]">
          <div className="w-36 shrink-0 flex items-center gap-2 text-[#787774]">
            <User className="w-3.5 h-3.5 text-[#9B9A97]" />
            <span>Created by</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-[#E3E2E0] text-[#37352F] text-[10px] font-bold flex items-center justify-center uppercase">
              {(authorName || 'S').charAt(0)}
            </span>
            <span className="font-medium text-[#37352F]">{authorName}</span>
          </div>
        </div>

        <div className="flex items-center min-h-[28px]">
          <div className="w-36 shrink-0 flex items-center gap-2 text-[#787774]">
            <Hash className="w-3.5 h-3.5 text-[#9B9A97]" />
            <span>Type</span>
          </div>
          <span className="text-[#787774]">{pageTitle}</span>
        </div>

        <div className="flex items-center min-h-[28px]">
          <div className="w-36 shrink-0 flex items-center gap-2 text-[#787774]">
            <ArrowUpRight className="w-3.5 h-3.5 text-[#9B9A97]" />
            <span>Project</span>
          </div>
          <span className="text-[#787774]">{categoryTitle || 'Empty'}</span>
        </div>

        {onCreate && (
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-2 py-1 px-1.5 -ml-1.5 rounded text-[13px] text-[#9B9A97] hover:text-[#37352F] hover:bg-[rgba(55,53,47,0.05)] transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add a property</span>
          </button>
        )}
      </div>

      {/* Discussions Row */}
      <div className="py-3 border-y border-[#E9E9E7] space-y-2 mb-6">
        <div className="text-xs font-semibold text-[#787774]">Discussions</div>
        <div className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-full bg-[#F1F1EF] border border-[#E9E9E7] text-[#787774] text-[10px] font-bold flex items-center justify-center uppercase shrink-0">
            {(authorName || 'G').charAt(0)}
          </span>
          <span className="text-[13px] text-[#C7C5C0]">
            {onCreate ? 'Click below to start writing & discussing...' : 'No notes published in this section yet.'}
          </span>
        </div>
      </div>

      {/* Empty Canvas Prompt / Create a New doc */}
      {onCreate ? (
        <div className="space-y-3 pt-1">
          <p className="text-sm text-[#9B9A97]">
            Press <span className="text-[#787774]">‘enter’</span> to start writing in {pageTitle}, or pick an option:
          </p>
          <div className="space-y-1 max-w-xs">
            <button
              type="button"
              onClick={onCreate}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium text-[#5F5E5B] hover:text-[#37352F] hover:bg-[rgba(55,53,47,0.06)] transition cursor-pointer text-left"
            >
              <span className="text-base leading-none">📄</span>
              <span>New doc</span>
            </button>
            <button
              type="button"
              onClick={onCreate}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium text-[#5F5E5B] hover:text-[#37352F] hover:bg-[rgba(55,53,47,0.06)] transition cursor-pointer text-left"
            >
              <span className="text-base leading-none">📝</span>
              <span>Create a note</span>
            </button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-[#9B9A97]">
          No published notes in {pageTitle} yet.
        </p>
      )}
    </div>
  );
}

export default NotionEmpty;
