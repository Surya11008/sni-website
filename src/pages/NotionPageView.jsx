import { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Smile,
  Image as ImageIcon,
  Database,
  LayoutTemplate,
  User,
  Hash,
  ArrowUpRight,
  Plus,
  Trash2,
  Loader2,
  Clock,
  Tag,
  X,
} from 'lucide-react';
import { useNotionWorkspace } from '../context/NotionWorkspaceContext';
import { useTheme } from '../context/ThemeContext';
import { NotionCover, NotionDatabaseSection } from '../components/notion';
import NotionEditor from '../components/NotionEditor';
import AllEmojisPicker from '../components/common/AllEmojisPicker';

export default function NotionPageView({ onSaveStatusChange }) {
  const { pageId } = useParams();
  const navigate = useNavigate();
  const { isDark, theme: themeMode, setTheme } = useTheme();
  const {
    pages,
    loading,
    authorName,
    getPageById,
    getChildPages,
    createPage,
    updatePage,
    moveToTrash,
  } = useNotionWorkspace();

  const page = getPageById(pageId);
  const childPages = useMemo(
    () => (page ? getChildPages(page.id) : []),
    [page, getChildPages]
  );

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [icon, setIcon] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [properties, setProperties] = useState([]);
  const [comments, setComments] = useState([]);

  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [showExtraInfo, setShowExtraInfo] = useState(false);
  const [addingProp, setAddingProp] = useState(false);
  const [newPropName, setNewPropName] = useState('');
  const [newPropKind, setNewPropKind] = useState('text');
  const [commentText, setCommentText] = useState('');
  const [saveStatus, setSaveStatus] = useState('idle');

  const hydratedIdRef = useRef(null);
  const lastSyncedSnapshotRef = useRef('');

  // Hydrate local editor state ONCE when opening a new pageId
  useEffect(() => {
    if (!page) return;
    if (hydratedIdRef.current === page.id) return;
    hydratedIdRef.current = page.id;

    const t = page.title || '';
    const c = page.content || '';
    const ic = page.icon || '';
    const cv = page.coverUrl || '';
    const props =
      Array.isArray(page.properties) && page.properties.length > 0
        ? page.properties
        : [
            { id: 'type', name: 'Type', kind: 'tag', value: '' },
            { id: 'project', name: 'Project', kind: 'text', value: '' },
          ];
    const cms = Array.isArray(page.comments) ? page.comments : [];

    lastSyncedSnapshotRef.current = JSON.stringify({
      title: t,
      content: c,
      icon: ic,
      coverUrl: cv,
      properties: props,
      comments: cms,
    });

    setTitle(t);
    setContent(c);
    setIcon(ic);
    setCoverUrl(cv);
    setProperties(props);
    setComments(cms);
    setShowCoverPicker(false);
    setShowIconPicker(false);
    setAddingProp(false);
    setSaveStatus('idle');
    onSaveStatusChange?.('idle');
  }, [page, onSaveStatusChange]);

  // Reset hydration tracking cleanly if navigating to a different pageId
  useEffect(() => {
    return () => {
      hydratedIdRef.current = null;
    };
  }, [pageId]);

  // Debounced auto-save directly to Firestore `notion_pages`
  useEffect(() => {
    if (!page || hydratedIdRef.current !== page.id) return;
    const snapshot = JSON.stringify({
      title,
      content,
      icon,
      coverUrl,
      properties,
      comments,
    });
    if (snapshot === lastSyncedSnapshotRef.current) return;

    const timer = setTimeout(async () => {
      setSaveStatus('saving');
      onSaveStatusChange?.('saving');
      try {
        await updatePage(page.id, {
          title,
          content,
          icon,
          coverUrl,
          properties,
          comments,
        });
        lastSyncedSnapshotRef.current = snapshot;
        setSaveStatus('saved');
        onSaveStatusChange?.('saved');
      } catch (err) {
        console.warn('Auto-save error:', err);
        setSaveStatus('idle');
        onSaveStatusChange?.('idle');
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [page, title, content, icon, coverUrl, properties, comments, updatePage, onSaveStatusChange]);

  const handlePropertyValueChange = (propId, nextValue) => {
    setProperties((prev) =>
      prev.map((p) => (p.id === propId ? { ...p, value: nextValue } : p))
    );
  };

  const handleAddProperty = (e) => {
    e.preventDefault();
    const cleanName = newPropName.trim();
    if (!cleanName) return;
    setProperties((prev) => [
      ...prev,
      {
        id: `prop-${Date.now()}`,
        name: cleanName,
        kind: newPropKind,
        value: '',
      },
    ]);
    setNewPropName('');
    setAddingProp(false);
  };

  const handleRemoveProperty = (propId) => {
    setProperties((prev) => prev.filter((p) => p.id !== propId));
  };

  const handleAddComment = (e) => {
    e.preventDefault();
    const val = commentText.trim();
    if (!val) return;
    setComments((prev) => [
      ...prev,
      {
        id: `c-${Date.now()}`,
        author: authorName,
        text: val,
        createdAt: new Date().toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        }),
      },
    ]);
    setCommentText('');
  };

  const handleDeleteComment = (cid) => {
    setComments((prev) => prev.filter((c) => c.id !== cid));
  };

  const handleCreateChildPage = async () => {
    if (!page) return;
    const newId = await createPage({
      parentId: page.id,
      title: '',
      isDatabase: false,
    });
    if (newId) navigate(`/page/${newId}`);
  };

  if (loading) {
    return (
      <div className="min-h-[65vh] flex items-center justify-center text-[#9B9A97]">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  if (!page) {
    return (
      <div
        className={`min-h-[65vh] flex flex-col items-center justify-center p-6 text-center space-y-3 ${
          isDark ? 'text-neutral-300' : 'text-[#37352F]'
        }`}
      >
        <p className="text-base font-medium">This page was not found or moved to Trash.</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-3 py-1.5 rounded-md bg-[#2383E2] text-white text-xs font-medium cursor-pointer"
          >
            Go Home
          </button>
          {pages.length > 0 && (
            <button
              type="button"
              onClick={() => navigate(`/page/${pages[0].id}`)}
              className="px-3 py-1.5 rounded-md border border-[#E9E9E7] dark:border-white/[0.12] text-xs font-medium cursor-pointer"
            >
              Open First Page
            </button>
          )}
        </div>
      </div>
    );
  }

  const createdTimeLabel = page.createdAt?.toDate
    ? page.createdAt.toDate().toLocaleString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'Just now';

  const containerWidthClass = page.fullWidth ? 'max-w-[1100px]' : 'max-w-[740px]';
  const showDatabase = Boolean(page.isDatabase || childPages.length > 0);
  const initials = (page.authorName || authorName || 'S').trim().charAt(0).toUpperCase();

  return (
    <div
      className={`min-h-[calc(100vh-44px)] pb-28 transition-colors ${
        isDark ? 'bg-[#191919] text-[#EDEDEC]' : 'bg-white text-[#37352F]'
      }`}
    >
      {/* 1. Optional Full-Width Notion Cover */}
      {(coverUrl || showCoverPicker) && (
        <NotionCover
          url={coverUrl}
          onChange={(nextUrl) => {
            setCoverUrl(nextUrl);
            setShowCoverPicker(false);
          }}
          onRemove={() => {
            setCoverUrl('');
            setShowCoverPicker(false);
          }}
          editable={true}
          hideEmptyTrigger={true}
          openPicker={showCoverPicker}
          onClosePicker={() => setShowCoverPicker(false)}
        />
      )}

      {/* 2. Pure Notion Document Column */}
      <div className={`w-full ${containerWidthClass} mx-auto px-6 sm:px-12 pt-8`}>
        {/* Subtle Notion Hover/Top Triggers: Add icon · Add cover · Add database · Customize layout */}
        <div className="flex flex-wrap items-center gap-3 text-[12.5px] text-[#9B9A97] dark:text-neutral-500 pb-2 select-none">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowIconPicker((v) => !v)}
              className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[rgba(55,53,47,0.06)] dark:hover:bg-white/[0.06] hover:text-[#37352F] dark:hover:text-neutral-200 transition cursor-pointer"
            >
              <Smile className="w-3.5 h-3.5" />
              <span>{icon ? 'Change icon' : 'Add icon'}</span>
            </button>
            {showIconPicker && (
              <div className="absolute left-0 top-full mt-2 z-50">
                <AllEmojisPicker
                  selectedEmoji={icon}
                  onSelectEmoji={(em) => {
                    setIcon(em);
                    setShowIconPicker(false);
                  }}
                  onClose={() => setShowIconPicker(false)}
                  title="Choose icon"
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowCoverPicker((v) => !v)}
            className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[rgba(55,53,47,0.06)] dark:hover:bg-white/[0.06] hover:text-[#37352F] dark:hover:text-neutral-200 transition cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{coverUrl ? 'Change cover' : 'Add cover'}</span>
          </button>

          <button
            type="button"
            onClick={() => updatePage(page.id, { isDatabase: !page.isDatabase })}
            className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[rgba(55,53,47,0.06)] dark:hover:bg-white/[0.06] hover:text-[#37352F] dark:hover:text-neutral-200 transition cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{page.isDatabase ? 'Hide database' : 'Add database'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowExtraInfo((v) => !v)}
            className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[rgba(55,53,47,0.06)] dark:hover:bg-white/[0.06] hover:text-[#37352F] dark:hover:text-neutral-200 transition cursor-pointer"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Customize layout</span>
          </button>
        </div>

        {/* Optional Emoji Icon + Large Borderless Title */}
        <div className="space-y-2 pb-3">
          {icon && (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowIconPicker((v) => !v)}
                className="text-5xl leading-none hover:scale-105 transition cursor-pointer select-none"
                title="Change icon"
              >
                {icon}
              </button>
              <button
                type="button"
                onClick={() => setIcon('')}
                className="p-1 rounded opacity-30 hover:opacity-100 transition cursor-pointer"
                title="Remove icon"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New doc"
            className={`w-full text-[36px] sm:text-[40px] font-bold bg-transparent border-none outline-none focus:ring-0 leading-[1.2] tracking-[-0.02em] ${
              isDark
                ? 'text-[#EDEDEC] placeholder:text-white/20'
                : 'text-[#37352F] placeholder:text-[#D3D1CB]'
            }`}
          />
        </div>

        {/* 2-Column Notion Properties Table */}
        <div className="space-y-1.5 text-[13px] pb-3">
          {/* Created by */}
          <div className="grid grid-cols-[120px_1fr] items-center min-h-[28px]">
            <div className="flex items-center gap-2 text-[#787774] dark:text-neutral-400">
              <User className="w-3.5 h-3.5 text-[#9B9A97]" />
              <span>Created by</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 rounded-full bg-[#37352F] dark:bg-neutral-600 text-white text-[9px] font-semibold flex items-center justify-center">
                {initials}
              </span>
              <span className="font-medium">{page.authorName || authorName}</span>
            </div>
          </div>

          {/* User-Editable Properties */}
          {properties.map((prop) => (
            <div
              key={prop.id}
              className="group grid grid-cols-[120px_1fr_auto] items-center min-h-[28px]"
            >
              <div className="flex items-center gap-2 text-[#787774] dark:text-neutral-400 truncate pr-2">
                {prop.kind === 'tag' ? (
                  <Hash className="w-3.5 h-3.5 text-[#9B9A97] shrink-0" />
                ) : prop.kind === 'date' ? (
                  <Clock className="w-3.5 h-3.5 text-[#9B9A97] shrink-0" />
                ) : (
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#9B9A97] shrink-0" />
                )}
                <span className="truncate">{prop.name}</span>
              </div>

              <input
                type={prop.kind === 'date' ? 'date' : 'text'}
                value={prop.value || ''}
                onChange={(e) => handlePropertyValueChange(prop.id, e.target.value)}
                placeholder="Empty"
                className={`w-full bg-transparent border-none outline-none text-[13px] py-0.5 rounded px-1 -ml-1 transition ${
                  isDark
                    ? 'text-[#EDEDEC] placeholder:text-white/25 hover:bg-white/[0.04] focus:bg-white/[0.06]'
                    : 'text-[#37352F] placeholder:text-[#C7C5C0] hover:bg-[rgba(55,53,47,0.04)] focus:bg-[rgba(55,53,47,0.05)]'
                }`}
              />

              {prop.id !== 'type' && prop.id !== 'project' && (
                <button
                  type="button"
                  onClick={() => handleRemoveProperty(prop.id)}
                  className="opacity-0 group-hover:opacity-60 hover:!opacity-100 p-1 text-rose-500 cursor-pointer transition"
                  title="Remove property"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}

          {/* Expandable Layout Info */}
          {showExtraInfo && (
            <div className="grid grid-cols-[120px_1fr] items-center min-h-[28px]">
              <div className="flex items-center gap-2 text-[#787774] dark:text-neutral-400">
                <Clock className="w-3.5 h-3.5 text-[#9B9A97]" />
                <span>Created time</span>
              </div>
              <span className="text-[#787774] dark:text-neutral-400">{createdTimeLabel}</span>
            </div>
          )}

          {/* + Add a property */}
          {addingProp ? (
            <form onSubmit={handleAddProperty} className="flex items-center gap-2 pt-1">
              <Tag className="w-3.5 h-3.5 text-[#9B9A97]" />
              <input
                type="text"
                autoFocus
                value={newPropName}
                onChange={(e) => setNewPropName(e.target.value)}
                placeholder="Property name..."
                className={`px-2 py-1 text-xs rounded border bg-transparent outline-none ${
                  isDark ? 'border-white/[0.15]' : 'border-[#E9E9E7]'
                }`}
              />
              <select
                value={newPropKind}
                onChange={(e) => setNewPropKind(e.target.value)}
                className={`px-2 py-1 text-xs rounded border outline-none ${
                  isDark
                    ? 'bg-[#252525] border-white/[0.15] text-neutral-200'
                    : 'bg-white border-[#E9E9E7] text-[#37352F]'
                }`}
              >
                <option value="text">Text</option>
                <option value="tag">Tag</option>
                <option value="date">Date</option>
              </select>
              <button
                type="submit"
                className="px-2.5 py-1 rounded bg-[#2383E2] text-white text-xs font-medium cursor-pointer"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => setAddingProp(false)}
                className="px-2 py-1 text-xs opacity-60 hover:opacity-100 cursor-pointer"
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingProp(true)}
              className="inline-flex items-center gap-2 py-1 px-1.5 -ml-1.5 rounded text-[13px] text-[#9B9A97] hover:text-[#37352F] dark:hover:text-neutral-200 hover:bg-[rgba(55,53,47,0.05)] dark:hover:bg-white/[0.06] transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add a property</span>
            </button>
          )}
        </div>

        {/* Discussions Section */}
        <div
          className={`border-t pt-3 pb-4 space-y-2.5 ${
            isDark ? 'border-white/[0.08]' : 'border-[#E9E9E7]'
          }`}
        >
          <div className="text-[12.5px] font-medium text-[#787774] dark:text-neutral-400">
            Discussions
          </div>

          {comments.length > 0 && (
            <div className="space-y-1.5">
              {comments.map((cm) => (
                <div
                  key={cm.id}
                  className="group flex items-start justify-between gap-2 text-[13px]"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[rgba(55,53,47,0.08)] dark:bg-white/[0.1] text-[#787774] dark:text-neutral-300 text-[10px] font-medium flex items-center justify-center shrink-0 mt-0.5">
                      {(cm.author || 'U').charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <span className="font-medium mr-1.5">{cm.author}</span>
                      <span className="text-[#9B9A97] text-[11px] mr-2">{cm.createdAt}</span>
                      <span>{cm.text}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteComment(cm.id)}
                    className="opacity-0 group-hover:opacity-60 hover:!opacity-100 p-1 text-rose-500 cursor-pointer"
                    title="Delete comment"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddComment} className="flex items-center gap-2.5">
            <span className="w-5 h-5 rounded-full border border-[#E9E9E7] dark:border-white/[0.15] text-[#9B9A97] text-[10px] font-medium flex items-center justify-center shrink-0">
              {initials}
            </span>
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Add a comment..."
              className={`w-full bg-transparent border-none outline-none text-[13px] py-0.5 ${
                isDark
                  ? 'text-[#EDEDEC] placeholder:text-white/25'
                  : 'text-[#37352F] placeholder:text-[#C7C5C0]'
              }`}
            />
          </form>
        </div>

        {/* Hairline Divider Above Free-Writing Canvas */}
        <div
          className={`border-t mb-4 ${
            isDark ? 'border-white/[0.08]' : 'border-[#E9E9E7]'
          }`}
        />

        {/* Pure BlockNote Free-Writing Canvas (Slash commands /, Paste as Video/Embed/Bookmark) */}
        <div className="-mx-4 sm:-mx-6">
          <NotionEditor
            key={page.id}
            initialContent={content}
            onChange={setContent}
            editable={true}
            saveStatus={saveStatus}
            themeMode={themeMode}
            onThemeChange={(m) => setTheme(m)}
            showTopBar={false}
          />
        </div>

        {/* Optional Inline Notion Database of Child Pages */}
        {showDatabase && (
          <div className="pt-8">
            <NotionDatabaseSection
              title={title || 'Child Pages'}
              dbLabel={title ? `${title} Database` : 'Pages'}
              items={childPages}
              totalCount={childPages.length}
              colorIndex={0}
              isAdmin={true}
              onOpenItem={(item) => navigate(`/page/${item.id}`)}
              onCreateItem={handleCreateChildPage}
              onDeleteItem={async (id, e) => {
                e?.stopPropagation();
                await moveToTrash(id);
              }}
              getText={(item) => item.title || 'Untitled'}
              showPastelHeader={true}
            />
          </div>
        )}
      </div>
    </div>
  );
}
