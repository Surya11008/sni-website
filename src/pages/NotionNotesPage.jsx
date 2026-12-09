import { useEffect, useState, useRef } from 'react';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import NotionEditor from '../components/NotionEditor';
import { NotionToolbar, NotionCover } from '../components/notion';
import { cleanObjectReplacementChars } from '../utils/fontManager';
import { useTheme } from '../context/ThemeContext';
import { Check, FileText, Moon, PanelLeft, Plus, Share2, Sun, Trash2 } from 'lucide-react';

export default function NotionNotesPage() {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid || 'guest';

  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [editorSessionKey, setEditorSessionKey] = useState('new-0');
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [docType, setDocType] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [comments, setComments] = useState([]);
  const [content, setContent] = useState('');
  const [saveStatus, setSaveStatus] = useState('idle');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [shareCopied, setShareCopied] = useState(false);
  const { isDark, theme: themeMode, setTheme, toggleTheme } = useTheme();

  const lastSyncedRef = useRef('');
  const activeNoteIdRef = useRef(null);
  const isCreatingRef = useRef(false);
  const sessionCounterRef = useRef(0);

  useEffect(() => {
    activeNoteIdRef.current = activeNoteId;
  }, [activeNoteId]);

  const togglePageTheme = (nextMode) => {
    if (nextMode) setTheme(nextMode);
    else toggleTheme();
  };

  // Load user's saved personal Notion notes from Firestore
  useEffect(() => {
    let mounted = true;
    async function loadNotes() {
      setLoading(true);
      try {
        const q = query(collection(db, 'notion_notes'), where('userId', '==', uid));
        const snap = await getDocs(q);
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        list.sort((a, b) => {
          const tA = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : (a.updatedAt?.seconds || 0);
          const tB = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : (b.updatedAt?.seconds || 0);
          return tB - tA;
        });
        if (!mounted) return;
        setNotes(list);
        if (list.length > 0) {
          const first = list[0];
          const t = cleanObjectReplacementChars(first.title || '');
          const c = cleanObjectReplacementChars(first.content || '');
          const nextMeta = {
            title: t,
            content: c,
            icon: first.icon || '',
            coverUrl: first.coverUrl || '',
            docType: first.docType || '',
            projectTitle: first.projectTitle || '',
            comments: Array.isArray(first.comments) ? first.comments : [],
          };
          lastSyncedRef.current = JSON.stringify(nextMeta);
          setActiveNoteId(first.id);
          setTitle(t);
          setContent(c);
          setIcon(nextMeta.icon);
          setCoverUrl(nextMeta.coverUrl);
          setDocType(nextMeta.docType);
          setProjectTitle(nextMeta.projectTitle);
          setComments(nextMeta.comments);
          setShowCoverPicker(false);
          setEditorSessionKey(first.id);
        } else {
          lastSyncedRef.current = JSON.stringify({
            title: '',
            content: '',
            icon: '',
            coverUrl: '',
            docType: '',
            projectTitle: '',
            comments: [],
          });
        }
      } catch (err) {
        console.warn('Could not load personal Notion notes:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadNotes();
    return () => {
      mounted = false;
    };
  }, [uid]);

  const handleSelectNote = (note) => {
    const t = cleanObjectReplacementChars(note.title || '');
    const c = cleanObjectReplacementChars(note.content || '');
    const nextMeta = {
      title: t,
      content: c,
      icon: note.icon || '',
      coverUrl: note.coverUrl || '',
      docType: note.docType || '',
      projectTitle: note.projectTitle || '',
      comments: Array.isArray(note.comments) ? note.comments : [],
    };
    lastSyncedRef.current = JSON.stringify(nextMeta);
    setActiveNoteId(note.id);
    setTitle(t);
    setContent(c);
    setIcon(nextMeta.icon);
    setCoverUrl(nextMeta.coverUrl);
    setDocType(nextMeta.docType);
    setProjectTitle(nextMeta.projectTitle);
    setComments(nextMeta.comments);
    setShowCoverPicker(false);
    setSaveStatus('idle');
    setEditorSessionKey(note.id);
  };

  const handleNewNote = () => {
    lastSyncedRef.current = JSON.stringify({
      title: '',
      content: '',
      icon: '',
      coverUrl: '',
      docType: '',
      projectTitle: '',
      comments: [],
    });
    setActiveNoteId(null);
    setTitle('');
    setContent('');
    setIcon('');
    setCoverUrl('');
    setDocType('');
    setProjectTitle('');
    setComments([]);
    setShowCoverPicker(false);
    setSaveStatus('idle');
    sessionCounterRef.current += 1;
    setEditorSessionKey(`new-${sessionCounterRef.current}`);
  };

  const handleDeleteNote = async (noteId, e) => {
    e.stopPropagation();
    try {
      await deleteDoc(doc(db, 'notion_notes', noteId));
      const remaining = notes.filter((n) => n.id !== noteId);
      setNotes(remaining);
      if (activeNoteId === noteId) {
        if (remaining.length > 0) {
          handleSelectNote(remaining[0]);
        } else {
          handleNewNote();
        }
      }
    } catch (err) {
      console.warn('Error deleting note:', err);
    }
  };

  // Automatic debounced Firestore Auto-Save
  useEffect(() => {
    if (loading) return;
    const snapshot = JSON.stringify({
      title,
      content,
      icon,
      coverUrl,
      docType,
      projectTitle,
      comments,
    });
    if (snapshot === lastSyncedRef.current) return;

    const plainText = (content || '').replace(/<[^>]+>/g, '').trim();
    if (!title.trim() && !plainText && !comments.length && !docType && !projectTitle) return;

    const timer = setTimeout(async () => {
      setSaveStatus('saving');
      const cleanT = cleanObjectReplacementChars(title.trim() || 'New doc');
      const cleanC = cleanObjectReplacementChars(content || '');
      const payload = {
        title: cleanT,
        content: cleanC,
        icon: icon || '',
        coverUrl: coverUrl || '',
        docType: docType || '',
        projectTitle: projectTitle || '',
        comments: Array.isArray(comments) ? comments : [],
        updatedAt: serverTimestamp(),
      };
      try {
        const currentId = activeNoteIdRef.current;
        if (currentId) {
          await updateDoc(doc(db, 'notion_notes', currentId), payload);
          setNotes((prev) =>
            prev.map((n) => (n.id === currentId ? { ...n, ...payload } : n))
          );
          lastSyncedRef.current = snapshot;
          setSaveStatus('saved');
        } else if (!isCreatingRef.current) {
          isCreatingRef.current = true;
          const docRef = await addDoc(collection(db, 'notion_notes'), {
            userId: uid,
            authorEmail: currentUser?.email || '',
            ...payload,
            createdAt: serverTimestamp(),
          });
          activeNoteIdRef.current = docRef.id;
          setActiveNoteId(docRef.id);
          setNotes((prev) => [
            { id: docRef.id, userId: uid, ...payload },
            ...prev,
          ]);
          lastSyncedRef.current = snapshot;
          setSaveStatus('saved');
          isCreatingRef.current = false;
        }
      } catch (err) {
        console.warn('Note auto-save error:', err);
        isCreatingRef.current = false;
        setSaveStatus('idle');
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [loading, title, content, icon, coverUrl, docType, projectTitle, comments, uid, currentUser?.email]);

  return (
    <div
      className={`min-h-screen flex transition-colors duration-200 ${
        isDark ? 'bg-[#121418] text-slate-100' : 'bg-white text-slate-900'
      }`}
    >
      {/* Collapsible Left Notion Pages Sidebar */}
      {sidebarOpen && (
        <aside
          className={`w-64 shrink-0 border-r flex flex-col justify-between p-4 ${
            isDark
              ? 'bg-[#17191f] border-slate-800 text-slate-200'
              : 'bg-slate-50/80 border-slate-200/80 text-slate-800'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                My Notion Notes
              </span>
              <button
                type="button"
                onClick={handleNewNote}
                className={`p-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition ${
                  isDark
                    ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-100'
                    : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
                }`}
                title="New Note"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1 max-h-[70vh] overflow-y-auto">
              {loading ? (
                <div className="text-xs text-slate-400 py-4 px-2">Loading notes...</div>
              ) : notes.length === 0 ? (
                <div className="text-xs text-slate-400 py-4 px-2">
                  Start typing to auto-save your first note.
                </div>
              ) : (
                notes.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => handleSelectNote(n)}
                    className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer transition ${
                      activeNoteId === n.id
                        ? isDark
                          ? 'bg-slate-800 text-white font-semibold'
                          : 'bg-white shadow-xs border border-slate-200/80 text-[#0F294A] font-semibold'
                        : isDark
                          ? 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                          : 'text-slate-600 hover:bg-slate-200/50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 shrink-0 opacity-70" />
                      <span className="truncate">{n.title || 'Untitled Page'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteNote(n.id, e)}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded hover:text-rose-500 cursor-pointer transition"
                      title="Delete note"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => togglePageTheme()}
            className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isDark ? 'Light Theme' : 'Dark Theme'}</span>
          </button>
        </aside>
      )}

      {/* Main Free-Writing Canvas */}
      <div className="flex-1 min-w-0">
        {/* Top Bar matching Notion Document Workspace (Edited just now · Share) */}
        <div
          className={`px-4 sm:px-6 h-11 flex items-center justify-between gap-3 text-xs border-b transition-colors ${
            isDark ? 'border-white/[0.07]' : 'border-black/[0.06]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((s) => !s)}
              className={`p-1.5 rounded-md cursor-pointer transition ${
                isDark
                  ? 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                  : 'text-neutral-500 hover:bg-black/[0.04] hover:text-neutral-900'
              }`}
              title="Toggle Notes Sidebar"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-[13px] truncate">
              <span className={isDark ? 'text-slate-500' : 'text-neutral-400'}>Docs</span>
              <span className={isDark ? 'text-slate-600' : 'text-neutral-300'}>/</span>
              <span className={`font-medium truncate flex items-center gap-1.5 ${isDark ? 'text-slate-200' : 'text-neutral-800'}`}>
                {icon && <span>{icon}</span>}
                <span>{title || 'New doc'}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={handleNewNote}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[12px] font-medium cursor-pointer transition ${
                isDark
                  ? 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                  : 'text-neutral-500 hover:bg-black/[0.04] hover:text-neutral-900'
              }`}
              title="New doc"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New doc</span>
            </button>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className={`text-[12px] ${isDark ? 'text-slate-500' : 'text-neutral-400'}`}>
              {saveStatus === 'saving'
                ? 'Saving...'
                : saveStatus === 'saved'
                  ? 'Edited just now'
                  : 'Edited just now'}
            </span>
            <button
              type="button"
              onClick={() => {
                if (navigator.clipboard) {
                  navigator.clipboard.writeText(window.location.href).catch(() => {});
                }
                setShareCopied(true);
                setTimeout(() => setShareCopied(false), 1800);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[12px] font-medium cursor-pointer transition ${
                isDark
                  ? 'text-slate-300 hover:bg-white/[0.06]'
                  : 'text-neutral-700 hover:bg-black/[0.04]'
              }`}
            >
              {shareCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 opacity-70" />
                  <span>Share</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => togglePageTheme()}
              className={`p-1.5 rounded-md cursor-pointer transition ${
                isDark
                  ? 'text-amber-300 hover:bg-white/[0.06]'
                  : 'text-neutral-500 hover:bg-black/[0.04] hover:text-neutral-900'
              }`}
              title={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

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

        <div className="w-full max-w-[780px] mx-auto px-4 sm:px-8 pt-10 pb-20">
          <NotionToolbar
            key={`tb-${editorSessionKey}`}
            initialData={{ icon, title }}
            onTitleChange={setTitle}
            onIconChange={setIcon}
            editable={true}
            authorName={currentUser?.displayName || currentUser?.email?.split('@')[0] || 'SNI Member'}
            docType={docType}
            onDocTypeChange={setDocType}
            projectTitle={projectTitle}
            onProjectTitleChange={setProjectTitle}
            onToggleCover={() => setShowCoverPicker((v) => !v)}
            comments={comments}
            onAddComment={(c) => setComments((prev) => [...prev, c])}
          />

          <div className="px-6 md:px-12 py-2">
            <NotionEditor
              key={editorSessionKey}
              initialContent={content}
              onChange={setContent}
              editable={true}
              saveStatus={saveStatus}
              themeMode={themeMode}
              onThemeChange={togglePageTheme}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
