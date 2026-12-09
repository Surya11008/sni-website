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
import { cleanObjectReplacementChars } from '../utils/fontManager';
import { FileText, Moon, PanelLeft, Plus, Sun, Trash2 } from 'lucide-react';

export default function NotionNotesPage() {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid || 'guest';

  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [editorSessionKey, setEditorSessionKey] = useState('new-0');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saveStatus, setSaveStatus] = useState('idle');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [themeMode, setThemeMode] = useState(() => {
    try {
      return localStorage.getItem('sni_notion_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const lastSyncedRef = useRef('');
  const activeNoteIdRef = useRef(null);
  const isCreatingRef = useRef(false);
  const sessionCounterRef = useRef(0);

  useEffect(() => {
    activeNoteIdRef.current = activeNoteId;
  }, [activeNoteId]);

  const isDark = themeMode === 'dark';

  const togglePageTheme = (nextMode) => {
    const target = nextMode || (isDark ? 'light' : 'dark');
    setThemeMode(target);
    try {
      localStorage.setItem('sni_notion_theme', target);
    } catch {
      // ignore storage errors
    }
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
          lastSyncedRef.current = JSON.stringify({ title: t, content: c });
          setActiveNoteId(first.id);
          setTitle(t);
          setContent(c);
          setEditorSessionKey(first.id);
        } else {
          lastSyncedRef.current = JSON.stringify({ title: '', content: '' });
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
    lastSyncedRef.current = JSON.stringify({ title: t, content: c });
    setActiveNoteId(note.id);
    setTitle(t);
    setContent(c);
    setSaveStatus('idle');
    setEditorSessionKey(note.id);
  };

  const handleNewNote = () => {
    lastSyncedRef.current = JSON.stringify({ title: '', content: '' });
    setActiveNoteId(null);
    setTitle('');
    setContent('');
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
    const snapshot = JSON.stringify({ title, content });
    if (snapshot === lastSyncedRef.current) return;

    const plainText = (content || '').replace(/<[^>]+>/g, '').trim();
    if (!title.trim() && !plainText) return;

    const timer = setTimeout(async () => {
      setSaveStatus('saving');
      const cleanT = cleanObjectReplacementChars(title.trim() || 'Untitled Page');
      const cleanC = cleanObjectReplacementChars(content || '');
      try {
        const currentId = activeNoteIdRef.current;
        if (currentId) {
          await updateDoc(doc(db, 'notion_notes', currentId), {
            title: cleanT,
            content: cleanC,
            updatedAt: serverTimestamp(),
          });
          setNotes((prev) =>
            prev.map((n) =>
              n.id === currentId ? { ...n, title: cleanT, content: cleanC } : n
            )
          );
          lastSyncedRef.current = snapshot;
          setSaveStatus('saved');
        } else if (!isCreatingRef.current) {
          isCreatingRef.current = true;
          const docRef = await addDoc(collection(db, 'notion_notes'), {
            userId: uid,
            authorEmail: currentUser?.email || '',
            title: cleanT,
            content: cleanC,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          activeNoteIdRef.current = docRef.id;
          setActiveNoteId(docRef.id);
          setNotes((prev) => [
            { id: docRef.id, userId: uid, title: cleanT, content: cleanC },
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
  }, [loading, title, content, uid, currentUser?.email]);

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
        {/* Minimal Notion Top Controls */}
        <div className="max-w-4xl mx-auto px-6 pt-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen((s) => !s)}
              className={`p-2 rounded-lg border cursor-pointer transition ${
                isDark
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
              title="Toggle Notes Sidebar"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNewNote}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New note</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => togglePageTheme()}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition ${
              isDark
                ? 'border-slate-700 bg-slate-800 text-amber-300 hover:bg-slate-700'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isDark ? 'Light' : 'Dark'}</span>
          </button>
        </div>

        <div className="w-full max-w-4xl mx-auto px-6 py-8">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled Page"
            className={`w-full text-4xl font-bold bg-transparent border-none outline-none mb-6 ${
              isDark
                ? 'text-white placeholder:text-slate-600'
                : 'text-gray-900 placeholder:text-slate-300'
            }`}
          />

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
  );
}
