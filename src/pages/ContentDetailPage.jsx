import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  doc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  increment,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import RichTextEditor from '../components/RichTextEditor';
import RichContentRenderer from '../components/RichContentRenderer';
import { NotionCover, NotionToolbar, NotionEditor, NotionLinkPreview, NotionEmbed, NotionEmbedDrawer, getEmbedInfo } from '../components/notion';
import WATVSubNav from '../components/WATVSubNav';
import { formatSlugToTitle } from '../config/portalStructure';
import { cleanObjectReplacementChars, loadGoogleFont } from '../utils/fontManager';
import {
  Calendar,
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  Play,
  FileText,
  Share2,
  Pencil,
  Trash2,
  Clock,
  User,
  Shield,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Heart,
  Sparkles,
  Check,
  X,
  MessageSquare,
  Send,
  MessageCircle,
  Music,
  Download,
  Globe,
  ChevronDown,
  Paperclip,
  Tag,
} from 'lucide-react';

export default function ContentDetailPage() {
  const { contentId, categorySlug: paramCategorySlug, pageSlug: paramPageSlug } = useParams();
  const { currentUser, userProfile } = useAuth();
  const { isTelugu, getText, getDesc } = useLanguage();
  const navigate = useNavigate();

  const [article, setArticle] = useState(null);
  const [sourceCollection, setSourceCollection] = useState('page_contents');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Comments & Fellowship state
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [floatingHearts, setFloatingHearts] = useState([]);

  const location = useLocation();

  // Admin edit form state - Unified Single Language Input
  const [isEditing, setIsEditing] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('edit') === 'true';
    } catch {
      return false;
    }
  });
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const notionEditorRef = useRef(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [showEditMedia, setShowEditMedia] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [relatedPosts, setRelatedPosts] = useState([]);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioDuration, setAudioDuration] = useState('');

  // Notion Editor states for Edit mode
  const [icon, setIcon] = useState('📖');
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [docType, setDocType] = useState('');
  const [docComments, setDocComments] = useState([]);
  const [fontFamily, setFontFamily] = useState('Inter');
  const [contentFontFamily, setContentFontFamily] = useState('Inter');
  const [primaryPageSlug, setPrimaryPageSlug] = useState('');
  const [targetPages, setTargetPages] = useState([]);
  const [showMediaAttachments, setShowMediaAttachments] = useState(false);
  const [showMultiPageSelect, setShowMultiPageSelect] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState('idle');
  const lastSavedSnapshotRef = useRef('');
  const { portalStructure, allAvailablePages } = usePortal();
  const [showEmbedDrawer, setShowEmbedDrawer] = useState(false);

  const isAdmin =
    (userProfile?.role === 'admin' || userProfile?.role === 'ADMIN') &&
    (String(currentUser?.uid || userProfile?.uid || '').toLowerCase() === 'surya11008' ||
      currentUser?.email === 'surya11008@sni.org.in' ||
      currentUser?.email === 'admin@sni.org.in' ||
      userProfile?.email === 'surya11008@sni.org.in' ||
      userProfile?.email === 'admin@sni.org.in');

  // Fetch article by ID
  useEffect(() => {
    let isMounted = true;
    async function loadArticle() {
      if (!contentId) return;
      setLoading(true);
      setError('');
      try {
        const docRef = doc(db, 'page_contents', contentId);
        const snap = await getDoc(docRef);

        if (snap.exists()) {
          const rawData = snap.data();
          const currentViews = (rawData.viewsCount || 0) + 1;
          const data = { id: snap.id, ...rawData, viewsCount: currentViews };

          // Increment real view count in Firestore
          updateDoc(docRef, {
            viewsCount: increment(1)
          }).catch((err) => console.warn('Could not increment viewsCount:', err));

          if (isMounted) {
            setArticle(data);
            setSourceCollection('page_contents');
            setTitle(cleanObjectReplacementChars(data.title || data.titleEn || data.titleTe || ''));
            setDesc(cleanObjectReplacementChars(data.desc || data.content || data.descEn || data.descTe || ''));
            setIcon(data.icon || '📖');
            setFontFamily(data.fontFamily || 'Inter');
            setContentFontFamily(data.contentFontFamily || data.fontFamily || 'Inter');
            if (data.fontFamily) loadGoogleFont(data.fontFamily);
            if (data.contentFontFamily) loadGoogleFont(data.contentFontFamily);
            setImageUrl(data.imageUrl || '');
            setVideoUrl(data.videoUrl || '');
            setAudioUrl(data.audioUrl || '');
            setFileUrl(data.fileUrl || '');
            setDownloadUrl(data.downloadUrl || '');
            setWebsiteUrl(data.websiteUrl || data.embedUrl || '');
            const initialItemPage = data.pageSlug || paramPageSlug;
            setPrimaryPageSlug(initialItemPage);
            setTargetPages(data.targetPages && data.targetPages.length > 0 ? data.targetPages : [initialItemPage]);

            // Keep address bar in clean semantic format: sni.org.in/Home/Worship/Sermons/:contentId
            const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
            const cat = cap(data.categorySlug || paramCategorySlug || 'worship');
            const page = cap(data.pageSlug || paramPageSlug || 'sermons');
            const desiredUrl = `/Home/${cat}/${page}/${data.id}`;
            if (window.location.pathname !== desiredUrl) {
              window.history.replaceState(null, '', desiredUrl);
            }
          }
        } else {
          // Check announcements collection as fallback
          const annRef = doc(db, 'announcements', contentId);
          const annSnap = await getDoc(annRef);
          if (annSnap.exists()) {
            const data = { id: annSnap.id, ...annSnap.data(), categorySlug: 'home', pageSlug: 'announcements' };
            if (isMounted) {
              setArticle(data);
              setSourceCollection('announcements');
              setTitle(data.title || data.titleEn || data.titleTe || '');
              setDesc(data.desc || data.content || data.descEn || data.descTe || '');
              setImageUrl(data.imageUrl || '');
            }
          } else {
            if (isMounted) setError('The requested article could not be found.');
          }
        }
      } catch (err) {
        console.error('Error fetching article:', err);
        if (isMounted) setError('Failed to load content: ' + err.message);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadArticle();
    return () => {
      isMounted = false;
    };
  }, [contentId]);

  // Fetch related posts from same category or page
  useEffect(() => {
    async function fetchRelated() {
      if (!article?.pageSlug && !article?.categorySlug) return;
      try {
        const snap = await getDocs(collection(db, 'page_contents'));
        const items = [];
        snap.forEach((d) => {
          if (d.id !== contentId) {
            const data = d.data();
            const samePage = data.pageSlug === article.pageSlug;
            const sameCat = data.categorySlug === article.categorySlug;
            if (samePage || sameCat) {
              items.push({ id: d.id, ...data });
            }
          }
        });
        setRelatedPosts(items.slice(0, 3));
      } catch (e) {
        console.warn('Error fetching related posts:', e);
      }
    }
    fetchRelated();
  }, [article, contentId]);

  // Real-time listener for comments on this content
  useEffect(() => {
    if (!contentId) return;
    try {
      const commentsRef = collection(db, sourceCollection, contentId, 'comments');
      const q = query(commentsRef, orderBy('createdAt', 'desc'));
      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const items = [];
          snapshot.forEach((d) => items.push({ id: d.id, ...d.data() }));
          setComments(items);
        },
        (err) => {
          console.warn('Comments query with index failed, using fallback:', err);
          const unsubFallback = onSnapshot(
            collection(db, sourceCollection, contentId, 'comments'),
            (snapshot) => {
              const items = [];
              snapshot.forEach((d) => items.push({ id: d.id, ...d.data() }));
              items.sort((a, b) => {
                const tA = a.createdAt?.seconds || 0;
                const tB = b.createdAt?.seconds || 0;
                return tB - tA;
              });
              setComments(items);
            }
          );
          return () => unsubFallback();
        }
      );
      return () => unsub();
    } catch (e) {
      console.warn('Error setting up comments listener:', e);
    }
  }, [contentId, sourceCollection]);

  // Likes calculation and toggle handler
  const userKey = currentUser?.email || currentUser?.uid || '';
  const likedByList = Array.isArray(article?.likedBy) ? article.likedBy : [];
  const isLiked = userKey ? likedByList.includes(userKey) : false;
  const likesCount =
    typeof article?.likesCount === 'number'
      ? article.likesCount
      : likedByList.length;

  const handleToggleLike = async () => {
    if (!currentUser) {
      window.location.href = '/signin';
      return;
    }
    const currentlyLiked = isLiked;
    const newLikedBy = currentlyLiked
      ? likedByList.filter((k) => k !== userKey)
      : [...likedByList, userKey];
    const newCount = newLikedBy.length;

    // Optimistic UI state update
    setArticle((prev) => ({
      ...prev,
      likedBy: newLikedBy,
      likesCount: newCount,
    }));

    // Trigger floating hearts animation when liked
    if (!currentlyLiked) {
      const newHearts = Array.from({ length: 6 }, (_, i) => ({
        id: `${Date.now()}-${i}`,
        x: (Math.random() - 0.5) * 50,
        delay: i * 0.08,
      }));
      setFloatingHearts((prev) => [...prev, ...newHearts]);
      setTimeout(() => {
        setFloatingHearts((prev) => prev.filter((h) => !newHearts.some((nh) => nh.id === h.id)));
      }, 1200);
    }

    try {
      const docRef = doc(db, sourceCollection, contentId);
      await updateDoc(docRef, {
        likedBy: currentlyLiked ? arrayRemove(userKey) : arrayUnion(userKey),
        likesCount: newCount,
      });
    } catch (err) {
      console.warn('Could not sync like to server:', err);
    }
  };

  // Add Comment handler
  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    if (!currentUser) {
      window.location.href = '/signin';
      return;
    }

    setSubmittingComment(true);
    try {
      const commentPayload = {
        contentId,
        authorName:
          userProfile?.displayName ||
          currentUser?.displayName ||
          currentUser.email?.split('@')[0] ||
          'Member',
        authorEmail: currentUser.email || '',
        authorRole: userProfile?.role || 'member',
        text: commentText.trim(),
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, sourceCollection, contentId, 'comments'), commentPayload);
      setCommentText('');
    } catch (err) {
      console.error('Failed to post comment:', err);
      alert('Failed to post comment: ' + err.message);
    } finally {
      setSubmittingComment(false);
    }
  };

  // Delete Comment handler
  const handleDeleteComment = async (commentId) => {
    if (!window.confirm('Delete this comment?')) return;
    try {
      await deleteDoc(doc(db, sourceCollection, contentId, 'comments', commentId));
    } catch (err) {
      alert('Failed to delete comment: ' + err.message);
    }
  };

  // Extract YouTube embed
  const getYouTubeEmbedUrl = (url) => {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11
      ? `https://www.youtube.com/embed/${match[2]}`
      : null;
  };

  // Shift file directly to a new target page (changes primary page + targetPages)
  const handleSelectPrimaryPage = (slug) => {
    setPrimaryPageSlug(slug);
    setTargetPages([slug]);
  };

  // Toggle page in targetPages list
  const toggleTargetPage = (slug) => {
    setTargetPages((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  // Handle Embed & Link Preview Insertion from NotionEmbedDrawer directly into BlockNote cursor
  const handleInsertEmbed = (embed) => {
    if (embed.type === 'image') {
      if (notionEditorRef.current?.insertImage) {
        notionEditorRef.current.insertImage(embed.url);
      } else {
        setImageUrl(embed.url);
      }
      return;
    }

    if (notionEditorRef.current?.insertEmbed) {
      notionEditorRef.current.insertEmbed(embed.url, embed.type);
    } else {
      const token = embed.type === 'bookmark' ? `\n\n[bookmark](${embed.url})\n\n` : `\n\n[embed](${embed.url})\n\n`;
      setDesc((prev) => (prev ? prev + token : embed.url));
    }

    if (embed.type === 'audio' && !audioUrl) {
      setAudioUrl(embed.url);
    } else if (embed.type === 'pdf' && !fileUrl) {
      setFileUrl(embed.url);
    }
  };

  // Debounced Auto-Save while editing article in ContentDetailPage
  useEffect(() => {
    if (!isEditing || !isAdmin || !contentId) return;
    if (!lastSavedSnapshotRef.current) {
      lastSavedSnapshotRef.current = JSON.stringify({ title, desc });
      return;
    }
    const currentSnapshot = JSON.stringify({ title, desc });
    if (currentSnapshot === lastSavedSnapshotRef.current) return;
    if (!title.trim() && !(desc || '').replace(/<[^>]+>/g, '').trim()) return;

    const timer = setTimeout(async () => {
      setAutoSaveStatus('saving');
      try {
        const cleanTitle = cleanObjectReplacementChars(title.trim() || 'Untitled');
        const cleanDesc = cleanObjectReplacementChars(desc.trim());
        await updateDoc(doc(db, 'page_contents', contentId), {
          title: cleanTitle,
          titleEn: cleanTitle,
          titleTe: cleanTitle,
          desc: cleanDesc,
          descEn: cleanDesc,
          descTe: cleanDesc,
          updatedAt: serverTimestamp(),
        });
        lastSavedSnapshotRef.current = currentSnapshot;
        setAutoSaveStatus('saved');
      } catch (err) {
        console.warn('Article auto-save skipped:', err);
        setAutoSaveStatus('idle');
      }
    }, 1800);
    return () => clearTimeout(timer);
  }, [isEditing, isAdmin, contentId, title, desc]);

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      alert('Please provide a title for the content.');
      return;
    }

    setSubmitting(true);
    try {
      const cleanTitle = cleanObjectReplacementChars(title.trim());
      const cleanDesc = cleanObjectReplacementChars(desc.trim());

      // Determine destination page and category for full file shift
      const targetPageObj = (allAvailablePages || []).find(
        (p) => (p.pageSlug || '').toLowerCase() === (primaryPageSlug || article?.pageSlug || paramPageSlug || '').toLowerCase()
      );
      const destinationPageSlug = targetPageObj?.pageSlug || primaryPageSlug || article?.pageSlug || paramPageSlug;
      const destinationCategorySlug = targetPageObj?.categorySlug || article?.categorySlug || paramCategorySlug;

      const finalTargetPages = targetPages.length > 0
        ? (targetPages.includes(destinationPageSlug) ? targetPages : [destinationPageSlug, ...targetPages])
        : [destinationPageSlug];

      const payload = {
        categorySlug: destinationCategorySlug,
        pageSlug: destinationPageSlug,
        targetPages: finalTargetPages,
        title: cleanTitle,
        titleEn: cleanTitle,
        titleTe: cleanTitle,
        desc: cleanDesc,
        descEn: cleanDesc,
        descTe: cleanDesc,
        icon: icon || '📖',
        fontFamily: fontFamily || 'Inter',
        contentFontFamily: contentFontFamily || fontFamily || 'Inter',
        imageUrl: imageUrl.trim() || null,
        videoUrl: videoUrl.trim() || null,
        audioUrl: audioUrl.trim() || null,
        fileUrl: fileUrl.trim() || null,
        downloadUrl: downloadUrl.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
        embedUrl: websiteUrl.trim() || null,
        updatedAt: serverTimestamp(),
      };

      const wasShifted = destinationPageSlug !== (article?.pageSlug || paramPageSlug);

      await updateDoc(doc(db, 'page_contents', contentId), payload);
      setArticle((prev) => ({ ...prev, ...payload }));
      setIsEditing(false);

      if (wasShifted) {
        navigate(`/page/${destinationCategorySlug}/${destinationPageSlug}`);
      }
    } catch (err) {
      alert('Failed to update article: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this article completely? This action cannot be undone.')) return;
    try {
      await deleteDoc(doc(db, 'page_contents', contentId));
      if (article.categorySlug && article.pageSlug) {
        navigate(`/page/${article.categorySlug}/${article.pageSlug}`);
      } else {
        navigate('/');
      }
    } catch (err) {
      alert('Failed to delete: ' + err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-slate-500">
        <Loader2 className="w-10 h-10 animate-spin text-[#9A6B16] mb-3" />
        <p className="text-xs uppercase tracking-wider font-semibold">Loading content page...</p>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="min-h-[60vh] max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-200">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Content Not Found</h2>
        <p className="text-xs text-slate-600">{error || 'This article may have been moved or removed.'}</p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold text-xs uppercase tracking-wider shadow-xs transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Welcome</span>
        </Link>
      </div>
    );
  }

  const articleTitle = getText(article, 'title');
  const articleDesc = getDesc(article);
  const currentCategorySlug = article?.categorySlug || paramCategorySlug || 'worship';
  const currentCategory = (portalStructure || []).find(
    (c) => c.categorySlug === currentCategorySlug
  ) || {
    categorySlug: currentCategorySlug,
    titleEn: formatSlugToTitle(currentCategorySlug),
    titleTe: formatSlugToTitle(currentCategorySlug),
    pages: [],
  };
  const categoryTitle = isTelugu ? currentCategory.titleTe : currentCategory.titleEn;
  const subPages = currentCategory.pages || [];
  const articlePageSlug = article?.pageSlug || paramPageSlug || 'sermons';
  const currentSubpage = subPages.find((p) => p.pageSlug === articlePageSlug) || {
    pageSlug: articlePageSlug,
    title: formatSlugToTitle(articlePageSlug),
    titleEn: formatSlugToTitle(articlePageSlug),
    titleTe: formatSlugToTitle(articlePageSlug),
  };
  const subPageTitle = currentSubpage.title || (isTelugu ? currentSubpage.titleTe : currentSubpage.titleEn) || formatSlugToTitle(articlePageSlug);

  const backUrl = article.pageSlug
    ? `/page/${currentCategorySlug}/${article.pageSlug}`
    : article.categorySlug
    ? `/category/${article.categorySlug}`
    : '/';

  return (
    <div className="bg-white dark:bg-[#191919] text-[#37352F] dark:text-[#EDEDEC] font-sans pb-16 selection:bg-amber-200 selection:text-[#0F294A] transition-colors">
      {/* 1. Subpage Navigation Bar */}
      <WATVSubNav
        categorySlug={currentCategorySlug}
        activePageSlug={article?.pageSlug || paramPageSlug}
      />

      {/* 2. Optional Clean Notion Cover Banner */}
      {!isEditing && article.imageUrl && (
        <div className="w-full h-48 sm:h-64 overflow-hidden bg-slate-100 dark:bg-[#202020]">
          <img
            src={article.imageUrl}
            alt={articleTitle}
            className="w-full h-full object-cover object-center"
          />
        </div>
      )}

      {/* 3. Centered 780px Notion Document Container */}
      <main className="w-full max-w-[780px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        {!isEditing && (
          <div className="space-y-4">
            <h1
              className="text-[34px] sm:text-[42px] font-bold text-[#37352F] dark:text-[#EDEDEC] leading-[1.18] tracking-[-0.02em] flex items-center gap-3"
              style={article.fontFamily ? { fontFamily: `'${article.fontFamily}', sans-serif` } : undefined}
            >
              {article.icon && <span className="text-3xl sm:text-4xl select-none shrink-0">{article.icon}</span>}
              <span>{articleTitle}</span>
            </h1>

            {/* Notion 2-Column Property Table */}
            <div className="grid grid-cols-[120px_1fr] gap-y-2 gap-x-4 text-[13px] pt-1 pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
              <span className="text-neutral-400 dark:text-neutral-500">Created by</span>
              <span className="text-neutral-700 dark:text-neutral-200 font-medium">
                {article.authorName || userProfile?.displayName || 'SNI Member'}
              </span>

              <span className="text-neutral-400 dark:text-neutral-500"># Type</span>
              <span className="text-neutral-700 dark:text-neutral-300">{subPageTitle || article.pageSlug || 'Doc'}</span>

              <span className="text-neutral-400 dark:text-neutral-500">↗ Project</span>
              <span className="text-neutral-700 dark:text-neutral-300">{categoryTitle}</span>

              <span className="text-neutral-400 dark:text-neutral-500">Views</span>
              <span className="text-neutral-500 dark:text-neutral-400">
                {article.viewsCount
                  ? `${article.viewsCount.toLocaleString()} ${article.viewsCount === 1 ? 'view' : 'views'}`
                  : '1 view'}
                {' · '}
                {article.createdAt?.toDate
                  ? article.createdAt.toDate().toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })
                  : 'Recent'}
              </span>
            </div>
          </div>
        )}

        {/* Audio Bar & Share Tool */}
        <div className="flex items-center justify-between pb-3 border-b border-black/[0.06] dark:border-white/[0.08] text-xs text-neutral-500 dark:text-neutral-400">
          <div className="flex items-center gap-3">
            {article.audioUrl ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('article-audio-player');
                    if (el) {
                      if (el.paused) {
                        el.play();
                        setIsPlayingAudio(true);
                      } else {
                        el.pause();
                        setIsPlayingAudio(false);
                      }
                    }
                  }}
                  className="inline-flex items-center gap-2 font-bold text-slate-900 hover:text-amber-600 transition cursor-pointer px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200"
                >
                  {isPlayingAudio ? (
                    <span className="w-3.5 h-3.5 flex items-center justify-center font-bold text-slate-900 text-xs">❚❚</span>
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current text-slate-900" />
                  )}
                  <span>{isPlayingAudio ? 'Pause' : 'Listen'}{audioDuration ? ` ${audioDuration}` : ''}</span>
                </button>
                <audio
                  id="article-audio-player"
                  src={article.audioUrl}
                  className="hidden"
                  onPlay={() => setIsPlayingAudio(true)}
                  onPause={() => setIsPlayingAudio(false)}
                  onEnded={() => setIsPlayingAudio(false)}
                  onLoadedMetadata={(e) => {
                    const d = e.target.duration;
                    if (d && !isNaN(d)) {
                      const mins = Math.floor(d / 60);
                      const secs = Math.floor(d % 60);
                      setAudioDuration(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
                    }
                  }}
                />
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-3">
            {/* Heart Like */}
            <div className="relative">
              <button
                onClick={handleToggleLike}
                className="inline-flex items-center gap-1.5 font-bold text-slate-600 hover:text-rose-600 transition cursor-pointer"
              >
                <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current text-rose-500' : ''}`} />
                <span>{likesCount}</span>
              </button>
              {floatingHearts.map((h) => (
                <span
                  key={h.id}
                  className="absolute top-0 left-1/2 -translate-x-1/2 animate-float-heart text-rose-500 text-base select-none"
                  style={{
                    '--tw-translate-x': `${h.x}px`,
                    animationDelay: `${h.delay}s`,
                  }}
                >
                  ❤️
                </span>
              ))}
            </div>

            <button
              onClick={() => {
                if (navigator.share) {
                  navigator.share({ title: articleTitle, url: window.location.href }).catch(() => {});
                } else {
                  navigator.clipboard.writeText(window.location.href);
                  alert('Page link copied!');
                }
              }}
              className="inline-flex items-center gap-1.5 font-bold text-slate-600 hover:text-slate-900 transition cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>

            {isAdmin && (
              <div className="flex items-center gap-2 ml-2">
                <button
                  onClick={() => setIsEditing(!isEditing)}
                  className="inline-flex items-center gap-1 text-[#C59B27] font-bold hover:underline"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{isEditing ? 'Cancel Edit' : 'Edit'}</span>
                </button>
                <button
                  onClick={handleDelete}
                  className="p-1 text-slate-400 hover:text-rose-600 transition"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* NOTION-STYLE DOCUMENT EDITOR FOR EDIT MODE (Matching User's Screenshot) */}
        {(() => {
          const primaryPageObj = (allAvailablePages || []).find(
            (p) => (p.pageSlug || '').toLowerCase() === (primaryPageSlug || article?.pageSlug || paramPageSlug || '').toLowerCase()
          );
          const currentPrimaryTitle = primaryPageObj?.title || (primaryPageSlug ? formatSlugToTitle(primaryPageSlug) : '') || subPageTitle;

          return isAdmin && isEditing && (
            <div className="mb-12 bg-white dark:bg-[#191919] animate-in fade-in duration-200">
              {/* 1. Minimal Notion Top Breadcrumb & Save Bar */}
              <div className="h-11 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3 text-[13px] select-none mb-2">
                <div className="flex items-center gap-1.5 text-neutral-400 dark:text-neutral-500 truncate">
                  <Link to={`/category/${currentCategorySlug}`} className="hover:text-neutral-800 dark:hover:text-neutral-200 transition">{categoryTitle}</Link>
                  <span>/</span>
                  <span className="text-neutral-800 dark:text-neutral-200 font-medium truncate flex items-center gap-1.5">
                    <span>{subPageTitle}</span>
                    {primaryPageSlug && primaryPageSlug !== (article?.pageSlug || paramPageSlug) && (
                      <span className="text-amber-700 dark:text-amber-300 font-medium text-[11px] bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded">
                        ➜ Shifted to: {currentPrimaryTitle}
                      </span>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-[12px] text-neutral-400 dark:text-neutral-500 hidden sm:inline">
                    {autoSaveStatus === 'saving' ? 'Saving...' : 'Edited just now'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-2.5 py-1 rounded text-neutral-500 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:text-neutral-900 dark:hover:text-neutral-100 text-[12px] font-medium transition cursor-pointer"
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    onClick={handleUpdate}
                    disabled={submitting}
                    className="px-3 py-1 rounded-[5px] bg-[#2383E2] hover:bg-[#1a73cc] text-white font-medium text-[12px] transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      {submitting
                        ? 'Saving...'
                        : primaryPageSlug && primaryPageSlug !== (article?.pageSlug || paramPageSlug)
                        ? `Save & Shift to ${currentPrimaryTitle}`
                        : 'Save Changes'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Notion Embed & Link Preview Drawer */}
              <NotionEmbedDrawer
                isOpen={showEmbedDrawer}
                onClose={() => setShowEmbedDrawer(false)}
                onInsert={handleInsertEmbed}
              />

              {/* 2. Notion Cover Component */}
              {(imageUrl || showCoverPicker) && (
                <NotionCover
                  url={imageUrl}
                  onChange={(nextUrl) => {
                    setImageUrl(nextUrl);
                    setShowCoverPicker(false);
                  }}
                  onRemove={() => {
                    setImageUrl('');
                    setShowCoverPicker(false);
                  }}
                  editable={true}
                  hideEmptyTrigger={true}
                  openPicker={showCoverPicker}
                  onClosePicker={() => setShowCoverPicker(false)}
                />
              )}

              {/* 3. Toolbar & Document Content */}
              <div className="mx-auto max-w-[780px] pb-12">
                <NotionToolbar
                  initialData={{ icon, title }}
                  onTitleChange={setTitle}
                  onIconChange={setIcon}
                  pageTitle={subPageTitle}
                  primaryPageTitle={currentPrimaryTitle}
                  editable={true}
                  onToggleMedia={() => setShowMediaAttachments(!showMediaAttachments)}
                  onToggleMultiPage={() => setShowMultiPageSelect(!showMultiPageSelect)}
                  onOpenEmbed={() => setShowEmbedDrawer(true)}
                  targetPagesCount={targetPages.length}
                  hasMedia={Boolean(videoUrl || audioUrl || fileUrl || downloadUrl || websiteUrl)}
                  fontFamily={fontFamily}
                  onFontChange={setFontFamily}
                  contentFontFamily={contentFontFamily}
                  onContentFontChange={setContentFontFamily}
                  authorName={article?.authorName || userProfile?.displayName || currentUser?.displayName || 'SNI Member'}
                  projectTitle={categoryTitle}
                  docType={docType || subPageTitle}
                  onDocTypeChange={setDocType}
                  onToggleCover={() => setShowCoverPicker((v) => !v)}
                  comments={docComments}
                  onAddComment={(c) => setDocComments((prev) => [...prev, c])}
                />

                {/* Page Destination & Full Shift Drawer */}
                {showMultiPageSelect && (
                  <div className="mx-6 md:mx-12 mt-2 p-5 rounded-2xl bg-white border-2 border-amber-300 shadow-md space-y-3 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <div>
                        <div className="flex items-center gap-2">
                          <Tag className="w-4 h-4 text-[#C59B27]" />
                          <span className="text-xs font-black text-[#071B3B] uppercase tracking-wider">
                            Select Page Tag (Full File Shift)
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                            Full Note Relocation
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Click any page tag below to shift this entire note to that page. Ekkada tag chesthe akkadaki full file shift avthundi!
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowMultiPageSelect(false)}
                        className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Active Shift Indicator Banner */}
                    <div className="p-3 rounded-xl bg-gradient-to-r from-amber-50 to-slate-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-slate-600 font-medium">Currently Tagged Destination:</span>
                        <span className="px-3 py-1 rounded-lg bg-[#071B3B] text-[#F4B942] font-black text-xs font-mono shadow-2xs">
                          {currentPrimaryTitle}
                        </span>
                        {primaryPageSlug !== (article?.pageSlug || paramPageSlug) && (
                          <span className="text-[11px] font-bold text-amber-900 bg-amber-100/90 px-2 py-0.5 rounded-md border border-amber-300 flex items-center gap-1">
                            <span>↳ Will fully shift from:</span>
                            <span className="line-through opacity-70">{subPageTitle}</span>
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500 font-semibold">
                        {targetPages.length} {targetPages.length === 1 ? 'page active' : 'pages active'}
                      </span>
                    </div>

                    {/* Pages Selection Buttons Grid */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold px-0.5">
                        <span>Click any page below to shift full note there:</span>
                        <span className="text-[10px] text-amber-800">Direct instant relocation on save</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-52 overflow-y-auto p-1.5 border border-slate-100 rounded-xl bg-slate-50/50">
                        {allAvailablePages.map((p) => {
                          const isPrimary = (primaryPageSlug || article?.pageSlug || paramPageSlug) === p.pageSlug;
                          const isTarget = targetPages.includes(p.pageSlug);

                          return (
                            <button
                              key={`${p.categorySlug}-${p.pageSlug}`}
                              type="button"
                              onClick={() => handleSelectPrimaryPage(p.pageSlug)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border shadow-2xs ${
                                isPrimary
                                  ? 'bg-[#071B3B] text-[#F4B942] border-[#071B3B] ring-2 ring-[#C59B27]/40 shadow-sm'
                                  : isTarget
                                  ? 'bg-amber-100 text-amber-950 border-amber-300'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-amber-400 hover:bg-slate-50'
                              }`}
                              title={`Shift note to ${p.title}`}
                            >
                              {isPrimary ? (
                                <Check className="w-3.5 h-3.5 text-[#F4B942] stroke-[3]" />
                              ) : (
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                              )}
                              <span>{p.title}</span>
                              {p.categoryTitle && (
                                <span className="text-[9px] font-normal opacity-60">({p.categoryTitle})</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

              {/* Media Attachments Drawer */}
              {showMediaAttachments && (
                <div className="mx-6 md:mx-12 mt-2 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 animate-in fade-in duration-150 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">Attachments & External Links:</span>
                    <button
                      type="button"
                      onClick={() => setShowMediaAttachments(false)}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Video URL (YouTube)</label>
                      <input
                        type="url"
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Audio URL (Audio Link)</label>
                      <input
                        type="url"
                        value={audioUrl}
                        onChange={(e) => setAudioUrl(e.target.value)}
                        placeholder="https://example.com/audio.mp3"
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Document / PDF Link</label>
                      <input
                        type="url"
                        value={fileUrl}
                        onChange={(e) => setFileUrl(e.target.value)}
                        placeholder="https://drive.google.com/..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Download Link</label>
                      <input
                        type="url"
                        value={downloadUrl}
                        onChange={(e) => setDownloadUrl(e.target.value)}
                        placeholder="https://drive.google.com/uc?export=download&id=..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-blue-600" />
                        <span>Website URL Embed</span>
                      </label>
                      <input
                        type="url"
                        value={websiteUrl}
                        onChange={(e) => setWebsiteUrl(e.target.value)}
                        placeholder="https://example.com"
                        className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 4. BlockNote Notion Block Editor */}
              <div className="px-6 md:px-12 py-2">
                <NotionEditor
                  ref={notionEditorRef}
                  initialContent={desc}
                  onChange={setDesc}
                  editable={true}
                  fontFamily={fontFamily}
                  contentFontFamily={contentFontFamily}
                  saveStatus={autoSaveStatus}
                />
              </div>

              {/* 5. Bottom Notion Action Bar */}
              <div className="mx-6 md:mx-12 pt-5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition cursor-pointer"
                >
                  Discard
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUpdate}
                    disabled={submitting}
                    className="px-4 py-1.5 rounded-[5px] bg-[#2383E2] hover:bg-[#1a73cc] text-white font-medium text-xs transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      {submitting
                        ? 'Saving...'
                        : primaryPageSlug && primaryPageSlug !== (article?.pageSlug || paramPageSlug)
                        ? `Save & Shift to ${currentPrimaryTitle}`
                        : 'Save Changes'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
          );
        })()}

        {/* Video Player (Natural aspect ratio preserved via NotionEmbed) */}
        {article.videoUrl && (
          <div className="my-4">
            <NotionEmbed url={article.videoUrl} />
          </div>
        )}

        {/* Interactive Web URL / Rich Link Preview & Live Embed */}
        {(article.websiteUrl || article.embedUrl) && (() => {
          const targetUrl = article.websiteUrl || article.embedUrl;
          const info = getEmbedInfo(targetUrl);
          if (info.type !== 'webpage') {
            return (
              <div className="my-4">
                <NotionEmbed url={targetUrl} title={articleTitle} />
              </div>
            );
          }
          return (
            <div className="space-y-4 my-4">
              <NotionLinkPreview
                url={targetUrl}
                title={articleTitle}
                description={articleDesc}
                imageUrl={article.imageUrl}
              />
              <NotionEmbed url={targetUrl} title={articleTitle} height={520} />
            </div>
          );
        })()}

        {/* File Attachment / Direct Download */}
        {(article.fileUrl || article.downloadUrl) && (
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex items-center justify-between gap-4 my-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#0F294A] text-white flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-[#0F294A]">
                  Official Study Document / Attachment
                </h4>
                <p className="text-[10px] text-slate-500 truncate max-w-xs">
                  {article.fileUrl || article.downloadUrl}
                </p>
              </div>
            </div>
            <a
              href={article.downloadUrl || article.fileUrl}
              download
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-xl bg-[#0F294A] text-white text-xs font-bold hover:bg-[#173B6B] transition shrink-0 inline-flex items-center gap-1.5 shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
          </div>
        )}

        {/* 4. Reading Article Body (Images 2 & 3) */}
        <article className="pt-2 text-slate-800 leading-relaxed sm:leading-loose text-base sm:text-lg">
          <RichContentRenderer
            content={articleDesc}
            isTelugu={isTelugu}
            fontFamily={article?.fontFamily}
            contentFontFamily={article?.contentFontFamily || article?.fontFamily}
            className="text-base sm:text-lg"
          />
        </article>

        {/* 5. Social Share & Centered Back Navigation (Image 3) */}
        <div className="pt-10 border-t border-slate-200 flex flex-col items-center gap-6">
          {/* Social icons: Facebook, X, Telegram, WhatsApp, Copy Link */}
          <div className="flex items-center gap-3 text-slate-500">
            <button
              type="button"
              onClick={() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`, '_blank')}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 hover:text-blue-600 flex items-center justify-center text-xs font-bold transition"
              title="Facebook"
            >
              f
            </button>
            <button
              type="button"
              onClick={() => window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(articleTitle)}`, '_blank')}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 hover:text-black flex items-center justify-center text-xs font-bold transition"
              title="X"
            >
              𝕏
            </button>
            <button
              type="button"
              onClick={() => window.open(`https://t.me/share/url?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(articleTitle)}`, '_blank')}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 hover:text-sky-500 flex items-center justify-center text-xs transition"
              title="Telegram"
            >
              ✈️
            </button>
            <button
              type="button"
              onClick={() => window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(articleTitle + ' ' + window.location.href)}`, '_blank')}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 hover:text-emerald-600 flex items-center justify-center text-xs transition"
              title="WhatsApp"
            >
              💬
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(window.location.href);
                alert('Link copied to clipboard!');
              }}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 hover:text-amber-600 flex items-center justify-center text-xs transition"
              title="Copy link"
            >
              🔗
            </button>
          </div>

          {/* Centered Back Button (Image 3) */}
          <Link
            to={backUrl}
            className="inline-flex items-center gap-2 px-8 py-2 rounded-full border border-slate-300 hover:border-slate-800 text-slate-800 font-bold text-xs uppercase tracking-wider transition bg-white shadow-2xs hover:bg-slate-50"
          >
            <span>≡ Back</span>
          </Link>
        </div>

        {/* 6. Related Posts (3-column cards - As seen in Image 3) */}
        {relatedPosts.length > 0 && (
          <div className="pt-10 border-t border-slate-200 mt-10 space-y-6">
            <h3 className="text-xl sm:text-2xl font-bold font-serif text-[#071B3B]">
              Related posts
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {relatedPosts.map((post) => (
                <article
                  key={post.id}
                  onClick={() => navigate(`/Home/${currentCategorySlug}/${post.pageSlug || article.pageSlug || 'sermons'}/${post.id}`)}
                  className="group cursor-pointer space-y-2.5 text-left"
                >
                  <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                    <img
                      src={post.imageUrl || "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80"}
                      alt={post.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <h4 className="font-bold text-sm sm:text-base text-slate-900 group-hover:text-amber-600 transition-colors line-clamp-2 leading-snug font-serif">
                    {post.title || post.titleEn}
                  </h4>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed font-sans">
                    {post.desc ? post.desc.replace(/<[^>]*>/g, '') : ''}
                  </p>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* 7. Comments Section */}
        <section className="bg-slate-50/80 rounded-3xl border border-slate-200/90 p-6 sm:p-8 space-y-5 mt-10">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#C59B27]" />
            <h3 className="text-sm font-bold text-slate-800">Comments ({comments.length})</h3>
          </div>

          <form onSubmit={handlePostComment} className="space-y-2.5">
            <textarea
              rows={3}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write your reflection or comment..."
              className="w-full p-3 rounded-2xl border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59B27]/40"
              required
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                className="px-5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-bold uppercase disabled:opacity-50 cursor-pointer"
              >
                {submittingComment ? 'Posting...' : 'Post Comment'}
              </button>
            </div>
          </form>

          {comments.length > 0 && (
            <div className="space-y-2.5 pt-2">
              {comments.map((c) => (
                <div key={c.id} className="p-3.5 bg-white rounded-xl border border-slate-100 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">{c.authorName}</span>
                    <span className="text-[10px] text-slate-400">
                      {c.createdAt?.toDate ? c.createdAt.toDate().toLocaleDateString() : 'Recent'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 whitespace-pre-wrap">{c.text}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}