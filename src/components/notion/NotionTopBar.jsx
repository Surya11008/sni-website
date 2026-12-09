import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  PanelLeft,
  Star,
  MoreHorizontal,
  Share2,
  Check,
  Database,
  Maximize2,
  Minimize2,
  Copy,
  Trash2,
  Sun,
  Moon,
  FileText,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

/**
 * Pure 44px Notion Top Bar:
 * Left: Sidebar toggle (when collapsed) + Page Breadcrumbs
 * Right: Edited status, Share, Favorite Star, and Page Actions (•••)
 */
export function NotionTopBar({
  sidebarOpen,
  onToggleSidebar,
  breadcrumbs = [],
  currentPage = null,
  saveStatus = 'idle',
  onToggleFavorite,
  onToggleFullWidth,
  onToggleDatabase,
  onDuplicate,
  onMoveToTrash,
}) {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <header
      className={`sticky top-0 z-30 h-11 px-3 sm:px-4 flex items-center justify-between gap-3 text-[13px] select-none transition-colors ${
        isDark
          ? 'bg-[#191919]/95 text-[#EDEDEC]'
          : 'bg-white/95 text-[#37352F]'
      } backdrop-blur-sm`}
    >
      {/* Left: Sidebar Trigger + Breadcrumbs */}
      <div className="flex items-center gap-1.5 min-w-0">
        {!sidebarOpen && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className={`p-1.5 rounded-md cursor-pointer transition shrink-0 ${
              isDark
                ? 'text-neutral-400 hover:bg-white/[0.06] hover:text-neutral-100'
                : 'text-[#787774] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F]'
            }`}
            title="Open sidebar"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        )}

        <nav className="flex items-center gap-1 min-w-0 overflow-hidden">
          {breadcrumbs.length === 0 ? (
            <Link
              to="/"
              className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded font-medium transition truncate ${
                isDark
                  ? 'hover:bg-white/[0.06] text-neutral-200'
                  : 'hover:bg-[rgba(55,53,47,0.05)] text-[#37352F]'
              }`}
            >
              <span>Home</span>
            </Link>
          ) : (
            breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <div key={crumb.id} className="flex items-center gap-1 min-w-0">
                  {idx > 0 && (
                    <span className={isDark ? 'text-neutral-600' : 'text-[#C7C5C0]'}>
                      /
                    </span>
                  )}
                  <Link
                    to={`/page/${crumb.id}`}
                    className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded truncate max-w-[180px] transition ${
                      isLast
                        ? isDark
                          ? 'text-neutral-100 font-medium'
                          : 'text-[#37352F] font-medium'
                        : isDark
                          ? 'text-neutral-400 hover:bg-white/[0.06] hover:text-neutral-200'
                          : 'text-[#787774] hover:bg-[rgba(55,53,47,0.05)] hover:text-[#37352F]'
                    }`}
                  >
                    {crumb.icon ? (
                      <span className="text-sm leading-none shrink-0">{crumb.icon}</span>
                    ) : (
                      <FileText className="w-3.5 h-3.5 opacity-60 shrink-0" />
                    )}
                    <span className="truncate">{crumb.title || 'Untitled'}</span>
                  </Link>
                </div>
              );
            })
          )}
        </nav>
      </div>

      {/* Right: Save Status + Share + Favorite + More Menu */}
      <div className="flex items-center gap-1 shrink-0">
        {currentPage && (
          <span
            className={`hidden sm:inline text-[12px] px-2 ${
              isDark ? 'text-neutral-500' : 'text-[#9B9A97]'
            }`}
          >
            {saveStatus === 'saving'
              ? 'Saving...'
              : saveStatus === 'saved'
                ? 'Edited just now'
                : 'Edited just now'}
          </span>
        )}

        <button
          type="button"
          onClick={handleShare}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[13px] font-normal cursor-pointer transition ${
            isDark
              ? 'text-neutral-200 hover:bg-white/[0.06]'
              : 'text-[#37352F] hover:bg-[rgba(55,53,47,0.06)]'
          }`}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-xs">Copied</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5 opacity-70 hidden sm:inline" />
              <span>Share</span>
            </>
          )}
        </button>

        {currentPage && onToggleFavorite && (
          <button
            type="button"
            onClick={onToggleFavorite}
            className={`p-1.5 rounded cursor-pointer transition ${
              currentPage.isFavorite
                ? 'text-amber-400 hover:bg-[rgba(55,53,47,0.06)] dark:hover:bg-white/[0.06]'
                : isDark
                  ? 'text-neutral-400 hover:bg-white/[0.06] hover:text-neutral-100'
                  : 'text-[#787774] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F]'
            }`}
            title={currentPage.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
          >
            <Star
              className={`w-4 h-4 ${currentPage.isFavorite ? 'fill-amber-400 text-amber-400' : ''}`}
            />
          </button>
        )}

        {/* More Actions Menu (•••) */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className={`p-1.5 rounded cursor-pointer transition ${
              isDark
                ? 'text-neutral-400 hover:bg-white/[0.06] hover:text-neutral-100'
                : 'text-[#787774] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F]'
            }`}
            title="Page settings & actions"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div
              className={`absolute right-0 top-full mt-1 w-56 rounded-lg border shadow-xl py-1.5 z-50 text-[13px] ${
                isDark
                  ? 'bg-[#252525] border-white/[0.1] text-neutral-200'
                  : 'bg-white border-[#E9E9E7] text-[#37352F]'
              }`}
            >
              {currentPage && onToggleFullWidth && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleFullWidth();
                    setMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-1.5 text-left cursor-pointer transition ${
                    isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-[rgba(55,53,47,0.05)]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {currentPage.fullWidth ? (
                      <Minimize2 className="w-3.5 h-3.5 opacity-70" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5 opacity-70" />
                    )}
                    <span>Full width</span>
                  </span>
                  <span className="text-[11px] opacity-60">
                    {currentPage.fullWidth ? 'On' : 'Off'}
                  </span>
                </button>
              )}

              {currentPage && onToggleDatabase && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleDatabase();
                    setMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-1.5 text-left cursor-pointer transition ${
                    isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-[rgba(55,53,47,0.05)]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Database className="w-3.5 h-3.5 opacity-70" />
                    <span>Inline database</span>
                  </span>
                  <span className="text-[11px] opacity-60">
                    {currentPage.isDatabase ? 'On' : 'Off'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  toggleTheme();
                  setMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-1.5 text-left cursor-pointer transition ${
                  isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-[rgba(55,53,47,0.05)]'
                }`}
              >
                <span className="flex items-center gap-2">
                  {isDark ? (
                    <Sun className="w-3.5 h-3.5 text-amber-300" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 opacity-70" />
                  )}
                  <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
                </span>
              </button>

              {currentPage && (
                <>
                  <div
                    className={`my-1 border-t ${
                      isDark ? 'border-white/[0.08]' : 'border-[#E9E9E7]'
                    }`}
                  />
                  {onDuplicate && (
                    <button
                      type="button"
                      onClick={async () => {
                        setMenuOpen(false);
                        const newId = await onDuplicate();
                        if (newId) navigate(`/page/${newId}`);
                      }}
                      className={`w-full flex items-center gap-2 px-3 py-1.5 text-left cursor-pointer transition ${
                        isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-[rgba(55,53,47,0.05)]'
                      }`}
                    >
                      <Copy className="w-3.5 h-3.5 opacity-70" />
                      <span>Duplicate</span>
                    </button>
                  )}
                  {onMoveToTrash && (
                    <button
                      type="button"
                      onClick={async () => {
                        setMenuOpen(false);
                        await onMoveToTrash();
                        navigate('/');
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-rose-500 hover:bg-rose-500/10 cursor-pointer transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Move to Trash</span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
