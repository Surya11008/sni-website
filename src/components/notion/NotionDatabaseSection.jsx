import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Pin,
  Pencil,
  Trash2,
  Plus,
  Search,
  ArrowUpRight,
  Table2,
  Play,
  Globe,
  Music,
} from 'lucide-react';

const NOTION_PASTEL_BANDS = [
  'bg-[#FDECEF] dark:bg-rose-950/35 text-[#37352F] dark:text-[#EDEDEC]',
  'bg-[#FBECDD] dark:bg-orange-950/35 text-[#37352F] dark:text-[#EDEDEC]',
  'bg-[#F4EEFB] dark:bg-purple-950/35 text-[#37352F] dark:text-[#EDEDEC]',
  'bg-[#FBF3DB] dark:bg-amber-950/35 text-[#37352F] dark:text-[#EDEDEC]',
  'bg-[#E7F3F8] dark:bg-sky-950/35 text-[#37352F] dark:text-[#EDEDEC]',
  'bg-[#EDF3EC] dark:bg-emerald-950/35 text-[#37352F] dark:text-[#EDEDEC]',
];

/**
 * Reusable Notion Database Section with Pastel Heading Band,
 * inline database toolbar (`All`, Search, blue `New` CTA),
 * clean Notion rows, nested subpage links, and `+ New page` row.
 */
export function NotionDatabaseSection({
  title,
  sectionLink,
  dbLabel,
  items = [],
  totalCount,
  childSubpages = [],
  categorySlug,
  pageSlug,
  colorIndex = 0,
  isCollapsed = false,
  onToggleCollapse,
  isAdmin = false,
  isTelugu = false,
  onOpenItem,
  onCreateItem,
  onEditItem,
  onDeleteItem,
  onTogglePinItem,
  getText,
  showPastelHeader = true,
  limitHint = null,
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [showSearchInput, setShowSearchInput] = useState(false);

  const bandClass = NOTION_PASTEL_BANDS[colorIndex % NOTION_PASTEL_BANDS.length];

  const filteredItems = localSearch.trim()
    ? items.filter((item) => {
        const t = (getText ? getText(item, 'title') : item.title || item.titleEn || '').toLowerCase();
        return t.includes(localSearch.trim().toLowerCase());
      })
    : items;

  return (
    <section className="space-y-2.5">
      {/* 1. Pastel Full-Width Notion Section Heading */}
      {showPastelHeader && (
        <div
          className={`w-full px-3 py-1.5 rounded-[4px] flex items-center justify-between gap-3 ${bandClass}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {sectionLink ? (
              <Link
                to={sectionLink}
                className={`text-[18px] sm:text-[19px] font-bold tracking-tight hover:underline truncate ${
                  isTelugu ? 'font-telugu' : ''
                }`}
              >
                {title}
              </Link>
            ) : (
              <h2
                className={`text-[18px] sm:text-[19px] font-bold tracking-tight truncate ${
                  isTelugu ? 'font-telugu' : ''
                }`}
              >
                {title}
              </h2>
            )}
            <span className="text-[11px] font-medium opacity-60 shrink-0">
              {typeof totalCount === 'number' ? totalCount : items.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {sectionLink && (
              <Link
                to={sectionLink}
                className="text-[11px] font-medium opacity-70 hover:opacity-100 px-1.5 py-0.5 rounded hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition"
              >
                Open ↗
              </Link>
            )}
            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="p-1 rounded hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition cursor-pointer opacity-70 hover:opacity-100"
                title={isCollapsed ? 'Expand' : 'Collapse'}
              >
                {isCollapsed ? (
                  <ChevronRight className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* 2. Collapsible Inline Notion Database Block */}
      {!isCollapsed && (
        <div className="pt-0.5 space-y-1.5">
          {/* Sub-header row (`> DB Name`) & Database Toolbar (`All Docs | Search | New`) */}
          <div className="flex items-center justify-between gap-2 flex-wrap px-1">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#37352F] dark:text-[#EDEDEC]">
                <ArrowUpRight className="w-3.5 h-3.5 text-[#9B9A97]" />
                <span>{dbLabel || title}</span>
              </span>

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[rgba(55,53,47,0.06)] dark:bg-white/[0.08] text-[12px] font-medium text-[#37352F] dark:text-[#EDEDEC]">
                <Table2 className="w-3 h-3 text-[#787774]" />
                <span>All</span>
              </span>

              {childSubpages.slice(0, 6).map((cp) => (
                <Link
                  key={cp.pageSlug}
                  to={`/page/${categorySlug}/${cp.pageSlug}`}
                  className="text-[12px] text-[#787774] dark:text-neutral-400 hover:text-[#37352F] dark:hover:text-neutral-100 hover:bg-[rgba(55,53,47,0.04)] dark:hover:bg-white/[0.06] px-1.5 py-0.5 rounded transition truncate max-w-[140px]"
                >
                  {cp.title || (isTelugu ? cp.titleTe : cp.titleEn)}
                </Link>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {showSearchInput ? (
                <input
                  type="text"
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  onBlur={() => {
                    if (!localSearch) setShowSearchInput(false);
                  }}
                  autoFocus
                  placeholder="Type to search..."
                  className="w-36 px-2 py-0.5 text-[12px] rounded border border-[#E9E9E7] dark:border-white/[0.12] bg-white dark:bg-[#202020] text-[#37352F] dark:text-[#EDEDEC] focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSearchInput(true)}
                  className="p-1 rounded text-[#9B9A97] hover:text-[#37352F] dark:hover:text-neutral-200 hover:bg-[rgba(55,53,47,0.05)] dark:hover:bg-white/[0.06] transition cursor-pointer"
                  title="Search this database"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              )}

              {isAdmin && onCreateItem && (
                <button
                  type="button"
                  onClick={onCreateItem}
                  className="inline-flex items-center gap-1 h-6 px-2.5 rounded-[5px] bg-[#2383E2] hover:bg-[#1a73cc] text-white text-[12px] font-medium transition cursor-pointer"
                >
                  <span>New</span>
                </button>
              )}
            </div>
          </div>

          {/* Notion Table */}
          <div className="border-t border-[#E9E9E7] dark:border-white/[0.08]">
            {/* Minimal Column Headers */}
            <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_130px_110px_auto] items-center px-2 py-1.5 text-[12px] text-[#9B9A97] dark:text-neutral-500 border-b border-[#E9E9E7] dark:border-white/[0.08]">
              <span>Aa Name</span>
              <span className="hidden sm:block"># Type</span>
              <span className="hidden sm:block">Date</span>
              <span className="w-14" />
            </div>

            {/* Child Subpage Rows if section organizes subpages directly */}
            {filteredItems.length === 0 && childSubpages.length > 0 && (
              <div className="divide-y divide-[#E9E9E7] dark:divide-white/[0.08]">
                {childSubpages.map((nested) => (
                  <Link
                    key={nested.pageSlug}
                    to={`/page/${categorySlug}/${nested.pageSlug}`}
                    className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_130px_110px_auto] items-center px-2 py-2 hover:bg-[rgba(55,53,47,0.03)] dark:hover:bg-white/[0.04] transition group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-[#9B9A97] shrink-0" />
                      <span className="text-[13.5px] font-medium text-[#37352F] dark:text-[#EDEDEC] truncate group-hover:underline">
                        {nested.title || (isTelugu ? nested.titleTe : nested.titleEn)}
                      </span>
                    </div>
                    <span className="hidden sm:inline-block text-[11px] text-[#787774] truncate">
                      Subpage
                    </span>
                    <span className="hidden sm:block text-[12px] text-[#9B9A97]">—</span>
                    <span className="text-[11px] text-[#9B9A97] group-hover:text-[#37352F] dark:group-hover:text-neutral-200 w-14 text-right">
                      Open ↗
                    </span>
                  </Link>
                ))}
              </div>
            )}

            {/* Document Rows */}
            {filteredItems.length > 0 ? (
              <div className="divide-y divide-[#E9E9E7] dark:divide-white/[0.08]">
                {filteredItems.map((item) => {
                  const itemTitle = getText
                    ? getText(item, 'title')
                    : item.title || item.titleEn || item.titleTe || 'Untitled';
                  const dateText = item.createdAt?.toDate
                    ? item.createdAt.toDate().toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : 'Recent';

                  return (
                    <div
                      key={item.id}
                      onClick={() => onOpenItem && onOpenItem(item)}
                      className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_130px_110px_auto] items-center px-2 py-2 hover:bg-[rgba(55,53,47,0.03)] dark:hover:bg-white/[0.04] transition cursor-pointer group"
                    >
                      <div className="flex items-center gap-2 min-w-0 pr-3">
                        {item.icon ? (
                          <span className="text-sm leading-none shrink-0 select-none">{item.icon}</span>
                        ) : (
                          <FileText className="w-3.5 h-3.5 text-[#9B9A97] shrink-0" />
                        )}
                        <span
                          className={`text-[13.5px] font-medium text-[#37352F] dark:text-[#EDEDEC] truncate group-hover:underline ${
                            isTelugu ? 'font-telugu' : ''
                          }`}
                        >
                          {itemTitle}
                        </span>
                        {item.isPinned && (
                          <span className="text-[11px] shrink-0" title="Pinned">
                            📌
                          </span>
                        )}
                        {item.videoUrl && <Play className="w-3 h-3 text-rose-500 shrink-0" />}
                        {item.audioUrl && <Music className="w-3 h-3 text-amber-500 shrink-0" />}
                        {(item.websiteUrl || item.embedUrl) && (
                          <Globe className="w-3 h-3 text-sky-500 shrink-0" />
                        )}
                      </div>

                      <div className="hidden sm:flex items-center min-w-0 pr-2">
                        <span className="px-1.5 py-0.5 rounded bg-[rgba(55,53,47,0.06)] dark:bg-white/[0.08] text-[11px] font-medium text-[#37352F] dark:text-neutral-300 truncate max-w-[115px]">
                          {(Array.isArray(item.properties)
                            ? item.properties.find((p) => p.id === 'type')?.value
                            : '') ||
                            item.eventType ||
                            item.pageSlug ||
                            pageSlug ||
                            'Page'}
                        </span>
                      </div>

                      <span className="hidden sm:block text-[12px] text-[#9B9A97] dark:text-neutral-500 whitespace-nowrap">
                        {dateText}
                      </span>

                      <div
                        className="flex items-center justify-end gap-0.5 w-14 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isAdmin && (
                          <>
                            {onTogglePinItem && (
                              <button
                                type="button"
                                onClick={(e) => onTogglePinItem(item.id, item.isPinned, e)}
                                className={`p-1 rounded transition cursor-pointer opacity-0 group-hover:opacity-100 ${
                                  item.isPinned
                                    ? 'opacity-100 text-[#C59B27]'
                                    : 'text-[#9B9A97] hover:text-[#37352F]'
                                }`}
                                title={item.isPinned ? 'Unpin' : 'Pin'}
                              >
                                <Pin className="w-3 h-3" />
                              </button>
                            )}
                            {onEditItem && (
                              <button
                                type="button"
                                onClick={(e) => onEditItem(item, e)}
                                className="p-1 rounded text-[#9B9A97] hover:text-[#37352F] dark:hover:text-neutral-100 opacity-0 group-hover:opacity-100 transition cursor-pointer"
                                title="Edit"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            )}
                            {onDeleteItem && (
                              <button
                                type="button"
                                onClick={(e) => onDeleteItem(item.id, e)}
                                className="p-1 rounded text-[#9B9A97] hover:text-rose-600 opacity-0 group-hover:opacity-100 transition cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : childSubpages.length === 0 ? (
              <div className="px-2 py-2.5 text-[12.5px] text-[#9B9A97] dark:text-neutral-500">
                No pages yet.
              </div>
            ) : null}

            {/* Notion Inline "+ New page" Row & Optional "View all" Link */}
            <div className="flex items-center justify-between border-t border-[#E9E9E7] dark:border-white/[0.08]">
              {isAdmin && onCreateItem ? (
                <button
                  type="button"
                  onClick={onCreateItem}
                  className="flex-1 flex items-center gap-1.5 px-2 py-1.5 text-[12.5px] text-[#9B9A97] hover:text-[#37352F] dark:hover:text-neutral-200 hover:bg-[rgba(55,53,47,0.03)] dark:hover:bg-white/[0.04] transition text-left cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New page</span>
                </button>
              ) : (
                <span />
              )}

              {limitHint && sectionLink && (
                <Link
                  to={sectionLink}
                  className="px-2 py-1.5 text-[12px] text-[#787774] hover:text-[#37352F] dark:hover:text-neutral-200 hover:underline transition shrink-0"
                >
                  {limitHint}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
