import React, { useState } from 'react';
import {
  Menu,
  Star,
  MoreHorizontal,
  FileText,
  KanbanSquare,
  Image as ImageIcon,
  Smile,
  Trash2,
  Download,
  Share2,
  Copy,
  Lock,
  Check,
} from 'lucide-react';
import type { Page } from '../../types/notion';
import { useNotion } from '../../context/NotionContext';
import { EmojiPickerModal } from '../Modals/EmojiPickerModal';
import { CoverPickerModal } from '../Modals/CoverPickerModal';

interface PageHeaderProps {
  page: Page;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ page }) => {
  const {
    pages,
    settings,
    updateSettings,
    updatePage,
    deletePage,
    duplicatePage,
    toggleFavorite,
    exportPageMarkdown,
    exportPageJson,
    setIsShareOpen,
  } = useNotion();

  const [isEmojiOpen, setIsEmojiOpen] = useState(false);
  const [isCoverOpen, setIsCoverOpen] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Breadcrumbs calculation
  const getBreadcrumbs = () => {
    const crumbs: Page[] = [];
    let current: Page | undefined = page;
    while (current?.parentId) {
      const parent = pages.find((p) => p.id === current?.parentId);
      if (parent) {
        crumbs.unshift(parent);
        current = parent;
      } else {
        break;
      }
    }
    return crumbs;
  };

  const breadcrumbs = getBreadcrumbs();

  // Page statistics
  const wordCount = page.blocks.reduce((acc, b) => {
    const words = b.content ? b.content.trim().split(/\s+/).filter(Boolean).length : 0;
    return acc + words;
  }, 0);

  const charCount = page.blocks.reduce((acc, b) => acc + (b.content?.length || 0), 0);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const isFullWidth = page.fullWidth !== undefined ? page.fullWidth : settings.fullWidth;
  const isSmallText = page.smallText !== undefined ? page.smallText : settings.smallText;

  return (
    <div>
      {/* Top Navigation Bar */}
      <div className="h-11 border-b border-neutral-100 dark:border-neutral-800/80 px-3.5 flex items-center justify-between sticky top-0 bg-white/90 dark:bg-[#191919]/90 backdrop-blur-md z-20 select-none">
        <div className="flex items-center gap-2 min-w-0">
          {!settings.sidebarOpen && (
            <button
              onClick={() => updateSettings({ sidebarOpen: true })}
              title="Open Sidebar"
              className="p-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 transition-colors mr-1"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}

          {/* Breadcrumbs */}
          <div className="flex items-center gap-1.5 text-xs text-neutral-500 truncate">
            {breadcrumbs.map((crumb) => (
              <React.Fragment key={crumb.id}>
                <span className="truncate hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer">
                  {crumb.icon} {crumb.title}
                </span>
                <span>/</span>
              </React.Fragment>
            ))}
            <span className="font-medium text-neutral-900 dark:text-neutral-100 truncate">
              {page.icon} {page.title || 'Untitled'}
            </span>
            {page.isLocked && (
              <span title="Page is locked">
                <Lock className="w-3 h-3 text-neutral-400 ml-1 shrink-0" />
              </span>
            )}
          </div>
        </div>

        {/* Top Right Actions */}
        <div className="flex items-center gap-1 text-xs">
          {/* Document / Board Mode Switcher */}
          <div className="flex items-center bg-neutral-100 dark:bg-neutral-800 p-0.5 rounded-lg font-medium mr-1">
            <button
              onClick={() => updatePage(page.id, { viewMode: 'document' })}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-all ${
                page.viewMode === 'document'
                  ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Doc</span>
            </button>
            <button
              onClick={() => updatePage(page.id, { viewMode: 'board' })}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-all ${
                page.viewMode === 'board'
                  ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              <KanbanSquare className="w-3.5 h-3.5" />
              <span>Board</span>
            </button>
          </div>

          {/* Share Button */}
          <button
            onClick={() => setIsShareOpen(true)}
            className="px-2.5 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 font-medium transition-colors"
          >
            Share
          </button>

          {/* Star Favorite */}
          <button
            onClick={() => toggleFavorite(page.id)}
            title={page.isFavorite ? 'In Favorites' : 'Add to Favorites'}
            className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 transition-colors"
          >
            <Star
              className={`w-4 h-4 ${
                page.isFavorite ? 'fill-amber-400 text-amber-500' : 'text-neutral-400'
              }`}
            />
          </button>

          {/* Notion's Exact "..." Options Menu */}
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 transition-colors"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {showMenu && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowMenu(false)} />
                <div className="absolute right-0 top-8 w-60 bg-white dark:bg-[#202020] border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl py-2 z-40 text-xs text-neutral-700 dark:text-neutral-300">
                  {/* Style typography section */}
                  <div className="px-3 pb-2 border-b border-neutral-100 dark:border-neutral-800">
                    <div className="text-[10px] uppercase font-semibold text-neutral-400 mb-1.5">
                      Style
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        onClick={() => updateSettings({ font: 'default' })}
                        className={`p-1.5 rounded border text-center ${
                          settings.font === 'default'
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-600 font-bold'
                            : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                        }`}
                      >
                        <div className="font-sans text-sm">Ag</div>
                        <div className="text-[10px] text-neutral-400">Default</div>
                      </button>

                      <button
                        onClick={() => updateSettings({ font: 'serif' })}
                        className={`p-1.5 rounded border text-center ${
                          settings.font === 'serif'
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-600 font-bold'
                            : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                        }`}
                      >
                        <div className="font-serif text-sm">Ag</div>
                        <div className="text-[10px] text-neutral-400">Serif</div>
                      </button>

                      <button
                        onClick={() => updateSettings({ font: 'mono' })}
                        className={`p-1.5 rounded border text-center ${
                          settings.font === 'mono'
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-600 font-bold'
                            : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                        }`}
                      >
                        <div className="font-mono text-sm">Ag</div>
                        <div className="text-[10px] text-neutral-400">Mono</div>
                      </button>
                    </div>
                  </div>

                  {/* Page Toggles: Small text & Full width & Lock */}
                  <div className="px-3 py-2 border-b border-neutral-100 dark:border-neutral-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span>Small text</span>
                      <button
                        onClick={() => updatePage(page.id, { smallText: !isSmallText })}
                        className={`w-8 h-4.5 flex items-center rounded-full p-0.5 transition-colors ${
                          isSmallText ? 'bg-blue-600 justify-end' : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
                        }`}
                      >
                        <div className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <span>Full width</span>
                      <button
                        onClick={() => updatePage(page.id, { fullWidth: !isFullWidth })}
                        className={`w-8 h-4.5 flex items-center rounded-full p-0.5 transition-colors ${
                          isFullWidth ? 'bg-blue-600 justify-end' : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
                        }`}
                      >
                        <div className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <span>Lock page</span>
                      <button
                        onClick={() => updatePage(page.id, { isLocked: !page.isLocked })}
                        className={`w-8 h-4.5 flex items-center rounded-full p-0.5 transition-colors ${
                          page.isLocked ? 'bg-blue-600 justify-end' : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
                        }`}
                      >
                        <div className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                      </button>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="py-1">
                    <button
                      onClick={handleCopyLink}
                      className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <div className="flex items-center gap-2">
                        {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedLink ? 'Link Copied!' : 'Copy link'}</span>
                      </div>
                    </button>

                    <button
                      onClick={() => {
                        duplicatePage(page.id);
                        setShowMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Duplicate</span>
                    </button>

                    <button
                      onClick={() => {
                        exportPageMarkdown(page.id);
                        setShowMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export as Markdown</span>
                    </button>

                    <button
                      onClick={() => {
                        exportPageJson(page.id);
                        setShowMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export as JSON</span>
                    </button>

                    <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />

                    <button
                      onClick={() => {
                        deletePage(page.id);
                        setShowMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete page</span>
                    </button>
                  </div>

                  {/* Word & Character count info */}
                  <div className="px-3 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-[10px] text-neutral-400 flex items-center justify-between">
                    <span>{wordCount} words</span>
                    <span>{charCount} characters</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Page Cover Image */}
      {page.coverImage && (
        <div className="group relative w-full h-52 sm:h-64 overflow-hidden">
          <img
            src={page.coverImage}
            alt="Page cover"
            className="w-full h-full object-cover"
          />
          <div className="absolute bottom-3 right-4 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2">
            <button
              onClick={() => setIsCoverOpen(true)}
              className="px-2.5 py-1 bg-black/60 hover:bg-black/80 text-white text-xs font-medium rounded-md backdrop-blur-xs transition-colors flex items-center gap-1.5"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Change cover</span>
            </button>
            <button
              onClick={() => updatePage(page.id, { coverImage: null })}
              className="px-2.5 py-1 bg-black/60 hover:bg-black/80 text-white text-xs font-medium rounded-md backdrop-blur-xs transition-colors"
            >
              Remove
            </button>
          </div>
        </div>
      )}

      {/* Main Title & Header Actions Container */}
      <div
        className={`mx-auto px-6 sm:px-16 pt-8 transition-all ${
          isFullWidth ? 'max-w-full' : 'max-w-4xl'
        }`}
      >
        {/* Cover & Icon hover toolbar if missing */}
        <div className="flex items-center gap-3 text-xs text-neutral-400 mb-2">
          {!page.icon && (
            <button
              onClick={() => setIsEmojiOpen(true)}
              className="hover:text-neutral-700 dark:hover:text-neutral-200 flex items-center gap-1 transition-colors"
            >
              <Smile className="w-3.5 h-3.5" />
              <span>Add icon</span>
            </button>
          )}

          {!page.coverImage && (
            <button
              onClick={() => setIsCoverOpen(true)}
              className="hover:text-neutral-700 dark:hover:text-neutral-200 flex items-center gap-1 transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Add cover</span>
            </button>
          )}
        </div>

        {/* Emoji Icon Button */}
        {page.icon && (
          <div className="relative inline-block mb-3">
            <button
              onClick={() => setIsEmojiOpen(true)}
              className={`text-5xl hover:bg-neutral-100 dark:hover:bg-neutral-800 p-2 rounded-xl transition-transform hover:scale-105 ${
                page.coverImage ? '-mt-16 bg-white dark:bg-[#191919] shadow-md' : ''
              }`}
              title="Change icon"
            >
              {page.icon}
            </button>
          </div>
        )}

        {/* Page Title Input */}
        <div>
          <input
            type="text"
            value={page.title}
            placeholder="Untitled"
            disabled={page.isLocked}
            onChange={(e) => updatePage(page.id, { title: e.target.value })}
            className={`w-full text-3xl sm:text-4xl font-bold bg-transparent text-neutral-900 dark:text-neutral-100 placeholder-neutral-300 dark:placeholder-neutral-600 focus:outline-hidden pb-2 ${
              settings.font === 'serif' ? 'font-serif' : settings.font === 'mono' ? 'font-mono' : ''
            }`}
          />
        </div>
      </div>

      {/* Modals */}
      <EmojiPickerModal
        isOpen={isEmojiOpen}
        onClose={() => setIsEmojiOpen(false)}
        onSelect={(emoji) => updatePage(page.id, { icon: emoji })}
        onRemove={() => updatePage(page.id, { icon: '' })}
      />

      <CoverPickerModal
        isOpen={isCoverOpen}
        onClose={() => setIsCoverOpen(false)}
        onSelect={(url) => updatePage(page.id, { coverImage: url })}
        onRemove={() => updatePage(page.id, { coverImage: null })}
      />
    </div>
  );
};
