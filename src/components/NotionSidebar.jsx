import { useState, useEffect, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  ChevronDown,
  FileText,
  Home,
  Search,
  Plus,
  ChevronsLeft,
  SquarePen,
  Trash2,
  RotateCcw,
  Star,
  MoreHorizontal,
  Copy,
  Database,
  Moon,
  Sun,
  LogOut,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotionWorkspace } from '../context/NotionWorkspaceContext';

function SidebarPageTreeItem({
  page,
  depth = 0,
  activePageId,
  pagesByParent,
  onSelectPage,
  onCreateSubpage,
  onDuplicate,
  onMoveToTrash,
  onToggleFavorite,
  isDark,
}) {
  const [expanded, setExpanded] = useState(depth < 1);
  const [menuOpen, setMenuOpen] = useState(false);

  const children = pagesByParent.get(page.id) || [];
  const isActive = activePageId === page.id;

  const handleAddSub = async (e) => {
    e.stopPropagation();
    e.preventDefault();
    setExpanded(true);
    await onCreateSubpage(page.id);
  };

  return (
    <div>
      <div
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        onClick={() => onSelectPage(page.id)}
        className={`group relative flex items-center justify-between gap-1 pr-1.5 py-1 rounded-md text-[13.5px] cursor-pointer transition select-none ${
          isActive
            ? isDark
              ? 'bg-white/[0.08] text-white font-medium'
              : 'bg-[rgba(55,53,47,0.08)] text-[#37352F] font-medium'
            : isDark
              ? 'text-neutral-400 hover:bg-white/[0.05] hover:text-neutral-200'
              : 'text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.05)] hover:text-[#37352F]'
        }`}
      >
        <div className="flex items-center gap-1 min-w-0 flex-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            className={`w-4 h-4 flex items-center justify-center rounded shrink-0 transition ${
              isDark ? 'hover:bg-white/[0.1]' : 'hover:bg-black/[0.06]'
            }`}
            title={expanded ? 'Collapse' : 'Expand'}
          >
            {expanded ? (
              <ChevronDown className="w-3 h-3 opacity-60" />
            ) : (
              <ChevronRight className="w-3 h-3 opacity-60" />
            )}
          </button>

          {page.icon ? (
            <span className="text-sm leading-none shrink-0">{page.icon}</span>
          ) : page.isDatabase ? (
            <Database className="w-3.5 h-3.5 shrink-0 opacity-65" />
          ) : (
            <FileText className="w-3.5 h-3.5 shrink-0 opacity-65" />
          )}

          <span className="truncate">{page.title || 'Untitled'}</span>
        </div>

        {/* Hover Actions: Add Subpage (+) and Page Menu (•••) */}
        <div
          className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className={`p-0.5 rounded transition cursor-pointer ${
              isDark ? 'hover:bg-white/[0.1]' : 'hover:bg-black/[0.06]'
            }`}
            title="Page options"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleAddSub}
            className={`p-0.5 rounded transition cursor-pointer ${
              isDark ? 'hover:bg-white/[0.1]' : 'hover:bg-black/[0.06]'
            }`}
            title="Add a page inside"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Floating Context Dropdown */}
        {menuOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(false);
              }}
            />
            <div
              className={`absolute right-1 top-full mt-1 w-44 rounded-lg border shadow-xl py-1 z-50 text-[12.5px] ${
                isDark
                  ? 'bg-[#252525] border-white/[0.1] text-neutral-200'
                  : 'bg-white border-[#E9E9E7] text-[#37352F]'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={async () => {
                  setMenuOpen(false);
                  await onToggleFavorite(page.id);
                }}
                className={`w-full flex items-center gap-2 px-3 py-1.5 text-left cursor-pointer ${
                  isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-[rgba(55,53,47,0.05)]'
                }`}
              >
                <Star className="w-3.5 h-3.5 opacity-70" />
                <span>{page.isFavorite ? 'Remove favorite' : 'Add to Favorites'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setMenuOpen(false);
                  await onDuplicate(page.id);
                }}
                className={`w-full flex items-center gap-2 px-3 py-1.5 text-left cursor-pointer ${
                  isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-[rgba(55,53,47,0.05)]'
                }`}
              >
                <Copy className="w-3.5 h-3.5 opacity-70" />
                <span>Duplicate</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setMenuOpen(false);
                  await onMoveToTrash(page.id);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Move to Trash</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Nested Children */}
      {expanded && (
        <div>
          {children.length > 0 ? (
            children.map((child) => (
              <SidebarPageTreeItem
                key={child.id}
                page={child}
                depth={depth + 1}
                activePageId={activePageId}
                pagesByParent={pagesByParent}
                onSelectPage={onSelectPage}
                onCreateSubpage={onCreateSubpage}
                onDuplicate={onDuplicate}
                onMoveToTrash={onMoveToTrash}
                onToggleFavorite={onToggleFavorite}
                isDark={isDark}
              />
            ))
          ) : (
            <div
              style={{ paddingLeft: `${28 + depth * 14}px` }}
              className={`py-1 text-[12px] ${
                isDark ? 'text-neutral-600' : 'text-[#9B9A97]'
              }`}
            >
              No pages inside
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function NotionSidebar({ isOpen, onClose, onToggleDesktop }) {
  const { currentUser, userProfile, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const {
    pages,
    trashedPages,
    createPage,
    duplicatePage,
    moveToTrash,
    restorePage,
    deleteForever,
    toggleFavorite,
  } = useNotionWorkspace();
  const location = useLocation();
  const navigate = useNavigate();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [trashOpen, setTrashOpen] = useState(false);

  const isAdmin =
    userProfile?.role === 'admin' ||
    currentUser?.email === 'surya11008@sni.org.in' ||
    currentUser?.email === 'admin@sni.org.in';

  const activePageId = location.pathname.startsWith('/page/')
    ? location.pathname.replace('/page/', '').split('/')[0]
    : null;

  // Cmd/Ctrl + K quick search switcher
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setTrashOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const pagesByParent = useMemo(() => {
    const map = new Map();
    pages.forEach((p) => {
      const key = p.parentId || '__root__';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(p);
    });
    return map;
  }, [pages]);

  const rootPages = pagesByParent.get('__root__') || [];
  const favoritePages = useMemo(() => pages.filter((p) => p.isFavorite), [pages]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pages.slice(0, 12);
    return pages.filter((p) =>
      (p.title || 'Untitled').toLowerCase().includes(q)
    );
  }, [pages, searchQuery]);

  const handleSelectPage = (id) => {
    navigate(`/page/${id}`);
    if (window.innerWidth < 1024 && onClose) {
      onClose();
    }
  };

  const handleCreatePage = async (parentId = null) => {
    const newId = await createPage({ parentId, title: '' });
    if (newId) {
      navigate(`/page/${newId}`);
      if (window.innerWidth < 1024 && onClose) {
        onClose();
      }
    }
  };

  const handleDuplicate = async (id) => {
    const newId = await duplicatePage(id);
    if (newId) navigate(`/page/${newId}`);
  };

  const handleMoveToTrash = async (id) => {
    await moveToTrash(id);
    if (activePageId === id) {
      navigate('/');
    }
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen flex flex-col shrink-0 transition-all duration-200 overflow-hidden select-none border-r ${
          isDark
            ? 'bg-[#202020] border-white/[0.07] text-[#D4D4D4]'
            : 'bg-[#FBFBFA] border-[#E9E9E7] text-[#37352F]'
        } ${
          isOpen
            ? 'w-[244px] translate-x-0'
            : 'w-[244px] -translate-x-full lg:w-0 lg:border-r-0'
        }`}
      >
        {/* 1. Notion Workspace Header */}
        <div className="h-11 px-3 flex items-center justify-between gap-2 shrink-0">
          <Link
            to="/"
            className="flex items-center gap-2 min-w-0 py-1 px-1.5 rounded-md hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition"
          >
            <div className="w-5 h-5 rounded-[4px] bg-[#37352F] dark:bg-white/90 text-white dark:text-[#191919] flex items-center justify-center text-[11px] font-bold shrink-0">
              S
            </div>
            <span className="text-[13.5px] font-semibold truncate">SNI</span>
          </Link>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={onToggleDesktop || onClose}
              className={`p-1 rounded transition cursor-pointer ${
                isDark
                  ? 'text-neutral-500 hover:bg-white/[0.06] hover:text-neutral-200'
                  : 'text-[#9B9A97] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F]'
              }`}
              title="Close sidebar"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleCreatePage(null)}
              className={`p-1 rounded transition cursor-pointer ${
                isDark
                  ? 'text-neutral-400 hover:bg-white/[0.06] hover:text-neutral-100'
                  : 'text-[#787774] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352F]'
              }`}
              title="New page"
            >
              <SquarePen className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 2. Top Actions: Search & Home */}
        <div className="px-2 pb-2 space-y-0.5">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-[13.5px] cursor-pointer transition ${
              isDark
                ? 'text-neutral-400 hover:bg-white/[0.05] hover:text-neutral-100'
                : 'text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.05)] hover:text-[#37352F]'
            }`}
          >
            <span className="flex items-center gap-2">
              <Search className="w-4 h-4 opacity-75" />
              <span>Search</span>
            </span>
            <kbd
              className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                isDark ? 'bg-white/[0.08] text-neutral-400' : 'bg-black/[0.05] text-[#9B9A97]'
              }`}
            >
              Ctrl+K
            </kbd>
          </button>

          <Link
            to="/"
            onClick={() => {
              if (window.innerWidth < 1024 && onClose) onClose();
            }}
            className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-[13.5px] transition ${
              location.pathname === '/'
                ? isDark
                  ? 'bg-white/[0.08] text-white font-medium'
                  : 'bg-[rgba(55,53,47,0.08)] text-[#37352F] font-medium'
                : isDark
                  ? 'text-neutral-400 hover:bg-white/[0.05] hover:text-neutral-100'
                  : 'text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.05)] hover:text-[#37352F]'
            }`}
          >
            <Home className="w-4 h-4 opacity-75" />
            <span>Home</span>
          </Link>
        </div>

        {/* 3. Scrollable Favorites + Workspace Tree */}
        <div className="flex-1 overflow-y-auto px-2 py-1 space-y-4">
          {favoritePages.length > 0 && (
            <div className="space-y-0.5">
              <div
                className={`px-2 py-1 text-[11px] font-semibold ${
                  isDark ? 'text-neutral-500' : 'text-[#9B9A97]'
                }`}
              >
                Favorites
              </div>
              {favoritePages.map((fav) => (
                <button
                  key={fav.id}
                  type="button"
                  onClick={() => handleSelectPage(fav.id)}
                  className={`w-full flex items-center gap-2 px-2 py-1 rounded-md text-[13.5px] text-left cursor-pointer transition ${
                    activePageId === fav.id
                      ? isDark
                        ? 'bg-white/[0.08] text-white font-medium'
                        : 'bg-[rgba(55,53,47,0.08)] text-[#37352F] font-medium'
                      : isDark
                        ? 'text-neutral-400 hover:bg-white/[0.05] hover:text-neutral-200'
                        : 'text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.05)] hover:text-[#37352F]'
                  }`}
                >
                  {fav.icon ? (
                    <span className="text-sm leading-none shrink-0">{fav.icon}</span>
                  ) : (
                    <FileText className="w-3.5 h-3.5 opacity-65 shrink-0" />
                  )}
                  <span className="truncate">{fav.title || 'Untitled'}</span>
                </button>
              ))}
            </div>
          )}

          {/* Workspace Pages */}
          <div className="space-y-0.5">
            <div className="group flex items-center justify-between px-2 py-1">
              <span
                className={`text-[11px] font-semibold ${
                  isDark ? 'text-neutral-500' : 'text-[#9B9A97]'
                }`}
              >
                Workspace
              </span>
              <button
                type="button"
                onClick={() => handleCreatePage(null)}
                className={`p-0.5 rounded opacity-70 hover:opacity-100 cursor-pointer transition ${
                  isDark ? 'hover:bg-white/[0.08]' : 'hover:bg-black/[0.06]'
                }`}
                title="Add a page"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {rootPages.map((page) => (
              <SidebarPageTreeItem
                key={page.id}
                page={page}
                depth={0}
                activePageId={activePageId}
                pagesByParent={pagesByParent}
                onSelectPage={handleSelectPage}
                onCreateSubpage={handleCreatePage}
                onDuplicate={handleDuplicate}
                onMoveToTrash={handleMoveToTrash}
                onToggleFavorite={toggleFavorite}
                isDark={isDark}
              />
            ))}

            <button
              type="button"
              onClick={() => handleCreatePage(null)}
              className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[13px] cursor-pointer transition mt-1 ${
                isDark
                  ? 'text-neutral-500 hover:bg-white/[0.05] hover:text-neutral-200'
                  : 'text-[#787774] hover:bg-[rgba(55,53,47,0.05)] hover:text-[#37352F]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add a page</span>
            </button>
          </div>
        </div>

        {/* 4. Bottom Footer Actions */}
        <div
          className={`p-2 border-t space-y-0.5 ${
            isDark ? 'border-white/[0.07]' : 'border-[#E9E9E7]'
          }`}
        >
          <button
            type="button"
            onClick={() => setTrashOpen(true)}
            className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md text-[13px] cursor-pointer transition ${
              isDark
                ? 'text-neutral-400 hover:bg-white/[0.05] hover:text-neutral-100'
                : 'text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.05)] hover:text-[#37352F]'
            }`}
          >
            <span className="flex items-center gap-2">
              <Trash2 className="w-3.5 h-3.5 opacity-75" />
              <span>Trash</span>
            </span>
            {trashedPages.length > 0 && (
              <span className="text-[11px] opacity-60">{trashedPages.length}</span>
            )}
          </button>

          {isAdmin && (
            <Link
              to="/admin"
              className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-[13px] transition ${
                location.pathname === '/admin'
                  ? isDark
                    ? 'bg-white/[0.08] text-white font-medium'
                    : 'bg-[rgba(55,53,47,0.08)] text-[#37352F] font-medium'
                  : isDark
                    ? 'text-neutral-400 hover:bg-white/[0.05] hover:text-neutral-100'
                    : 'text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.05)] hover:text-[#37352F]'
              }`}
            >
              <Users className="w-3.5 h-3.5 opacity-75" />
              <span>Members</span>
            </Link>
          )}

          <div className="flex items-center justify-between gap-1 pt-1">
            <button
              type="button"
              onClick={toggleTheme}
              className={`flex-1 flex items-center gap-2 px-2 py-1.5 rounded-md text-[12.5px] cursor-pointer transition ${
                isDark
                  ? 'text-amber-300 hover:bg-white/[0.05]'
                  : 'text-[#5F5E5B] hover:bg-[rgba(55,53,47,0.05)]'
              }`}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              onClick={logout}
              className={`p-1.5 rounded-md cursor-pointer transition ${
                isDark
                  ? 'text-neutral-500 hover:bg-white/[0.05] hover:text-rose-400'
                  : 'text-[#9B9A97] hover:bg-[rgba(55,53,47,0.05)] hover:text-rose-600'
              }`}
              title={`Sign out (${userProfile?.displayName || currentUser?.email || 'Member'})`}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Quick Search Modal (Ctrl + K) */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-start justify-center pt-[14vh] px-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className={`w-full max-w-lg rounded-xl border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-[#202020] border-white/[0.1] text-neutral-100'
                : 'bg-white border-[#E9E9E7] text-[#37352F]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`flex items-center gap-2.5 px-4 py-3 border-b ${
                isDark ? 'border-white/[0.08]' : 'border-[#E9E9E7]'
              }`}
            >
              <Search className="w-4 h-4 opacity-50 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pages in SNI..."
                className="flex-1 bg-transparent border-none outline-none text-sm"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1 opacity-50 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-1.5">
              {searchResults.length === 0 ? (
                <div className="py-8 text-center text-xs opacity-60">
                  No pages match "{searchQuery}"
                </div>
              ) : (
                searchResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchQuery('');
                      handleSelectPage(p.id);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-left cursor-pointer transition ${
                      isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-[rgba(55,53,47,0.05)]'
                    }`}
                  >
                    {p.icon ? (
                      <span className="text-base leading-none shrink-0">{p.icon}</span>
                    ) : (
                      <FileText className="w-4 h-4 opacity-60 shrink-0" />
                    )}
                    <span className="truncate font-medium">{p.title || 'Untitled'}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Trash Modal */}
      {trashOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-start justify-center pt-[14vh] px-4"
          onClick={() => setTrashOpen(false)}
        >
          <div
            className={`w-full max-w-md rounded-xl border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-[#202020] border-white/[0.1] text-neutral-100'
                : 'bg-white border-[#E9E9E7] text-[#37352F]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`flex items-center justify-between px-4 py-3 border-b ${
                isDark ? 'border-white/[0.08]' : 'border-[#E9E9E7]'
              }`}
            >
              <span className="text-sm font-semibold">Trash ({trashedPages.length})</span>
              <button
                type="button"
                onClick={() => setTrashOpen(false)}
                className="p-1 opacity-50 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2 space-y-1">
              {trashedPages.length === 0 ? (
                <div className="py-8 text-center text-xs opacity-60">Trash is empty</div>
              ) : (
                trashedPages.map((tp) => (
                  <div
                    key={tp.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm ${
                      isDark ? 'hover:bg-white/[0.04]' : 'hover:bg-[rgba(55,53,47,0.04)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {tp.icon ? (
                        <span className="text-sm shrink-0">{tp.icon}</span>
                      ) : (
                        <FileText className="w-3.5 h-3.5 opacity-60 shrink-0" />
                      )}
                      <span className="truncate">{tp.title || 'Untitled'}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await restorePage(tp.id);
                          setTrashOpen(false);
                          navigate(`/page/${tp.id}`);
                        }}
                        className="p-1.5 rounded hover:bg-black/[0.06] dark:hover:bg-white/[0.08] cursor-pointer"
                        title="Restore page"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteForever(tp.id)}
                        className="p-1.5 rounded text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title="Delete permanently"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
