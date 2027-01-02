import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  doc,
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
import { useAuth, isAdminAccount } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import RichTextEditor from '../components/RichTextEditor';
import RichContentRenderer from '../components/RichContentRenderer';
import { openPrintDownloadModal } from '../components/GlobalPrintDownloadModal';
import {
  loadShareManifest,
  buildSmartPostShareUrl,
  updatePageOgMeta,
  formatRoyalDescription,
} from '../utils/shareHelpers';
let worshipEditorModulePromise = null;
function loadWorshipEditor() {
  if (!worshipEditorModulePromise) {
    worshipEditorModulePromise = import('../components/WorshipPostEditor').catch((err) => {
      worshipEditorModulePromise = null;
      throw err;
    });
  }
  return worshipEditorModulePromise;
}
const WorshipPostEditorModal = lazy(loadWorshipEditor);

class EditorErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="fixed inset-0 z-[100] bg-white/95 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="text-sm font-bold text-rose-700">Could not open editor</p>
          <p className="text-xs text-slate-600 max-w-md">{this.state.error?.message || 'A newer version of the site may have deployed. Please refresh.'}</p>
          <div className="flex items-center gap-2 mt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-[#0F294A] text-white text-xs font-bold cursor-pointer"
            >
              Refresh Page
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ error: null });
                this.props.onClose?.();
              }}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
import { NotionCover, NotionToolbar, NotionLinkPreview, NotionEmbed, NotionEmbedDrawer, getEmbedInfo } from '../components/notion';
import WATVSubNav from '../components/WATVSubNav';
import SniLoader from '../components/SniLoader';
import useAutoHideOnScroll from '../hooks/useAutoHideOnScroll';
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
  Plus,
  Minus,
  Search,
  ArrowLeftRight,
} from 'lucide-react';

const RELATED_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'into', 'have', 'has', 'had',
  'was', 'were', 'are', 'not', 'but', 'you', 'your', 'his', 'her', 'their', 'will',
  'about', 'they', 'them', 'what', 'when', 'where', 'who', 'why', 'how', 'can',
  'all', 'one', 'two', 'more', 'only', 'also', 'than', 'then', 'such', 'there',
  'which', 'would', 'should', 'could', 'through', 'because', 'during', 'before',
  'after', 'god', 'lord', 'jesus', 'christ', 'bible', 'church', 'word', 'holy',
  'people', 'day', 'days', 'time', 'great', 'many', 'most', 'today',
  'మరియు', 'అయితే', 'కానీ', 'కూడా', 'గురించి', 'ద్వారా', 'కొరకు', 'నుండి',
  'చొప్పున', 'ఉన్నది', 'ఉంది', 'చేసి', 'అని', 'ఒక', 'తన', 'వారు', 'మన',
  'ఆయన', 'దేవుడు', 'దేవుని', 'ప్రభువు', 'యేసు', 'యేసుక్రీస్తు', 'బైబిల్',
  'సత్యం', 'సత్యము', 'సంఘం', 'సంఘము', 'దినము', 'దినమును', 'విషయము', 'ప్రకారము',
  'వల్ల', 'వలన', 'లోపల', 'చెప్పెను', 'ఉన్నాయి', 'మనము', 'మీరు', 'వారు',
  'https', 'http', 'www', 'com', 'org',
]);

function stripHtmlPlain(raw = '') {
  return cleanObjectReplacementChars(String(raw || ''))
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTopicKeywords(raw = '') {
  const clean = stripHtmlPlain(raw).toLowerCase();
  if (!clean) return [];
  const tokens = clean.split(/[\s.,!?;:"'()[\]{}…“”‘’/\\|<>@#$%^&*+=~`—–-]+/);
  const freq = new Map();
  for (const tok of tokens) {
    if (tok.length < 3 || RELATED_STOPWORDS.has(tok) || /^\d+$/.test(tok)) continue;
    freq.set(tok, (freq.get(tok) || 0) + 1);
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([word]) => word);
}

export default function ContentDetailPage() {
  const { contentId, categorySlug: paramCategorySlug, pageSlug: paramPageSlug } = useParams();
  const { currentUser, userProfile } = useAuth();
  const { isTelugu, getText, getDesc } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const { portalStructure, allAvailablePages, pageContents, announcements } = usePortal();

  const cachedMatch = (() => {
    if (!contentId) return null;
    const fromNavState = location.state?.article;
    if (fromNavState && fromNavState.id === contentId) {
      return { item: fromNavState, col: 'page_contents' };
    }
    const fromPages = (pageContents || []).find((p) => p.id === contentId);
    if (fromPages) return { item: fromPages, col: 'page_contents' };
    const fromAnn = (announcements || []).find((a) => a.id === contentId);
    if (fromAnn) return { item: fromAnn, col: 'announcements' };
    return null;
  })();

  const [article, setArticle] = useState(() => cachedMatch?.item || null);
  const [sourceCollection, setSourceCollection] = useState(() => cachedMatch?.col || 'page_contents');
  const [loading, setLoading] = useState(() => !cachedMatch?.item);
  const [error, setError] = useState('');
  const [shareManifest, setShareManifest] = useState(null);

  useEffect(() => {
    loadShareManifest().then((m) => {
      if (m) setShareManifest(m);
    });
  }, []);

  useEffect(() => {
    if (!article) return;
    const rawTitle = article.title || article.titleEn || article.titleTe || 'SNI Post';
    const rawBody = article.desc || article.content || article.descEn || article.descTe || '';
    const excerpt = stripHtmlPlain(rawBody).slice(0, 155);
    const catSeg = article.categorySlug || paramCategorySlug || 'worship';
    const pgSeg = article.pageSlug || paramPageSlug || 'sermons';
    const sectionBadge = `${formatSlugToTitle(catSeg)} › ${formatSlugToTitle(pgSeg)}`;
    const targetUrl = buildSmartPostShareUrl({
      postId: article.id || contentId,
      categorySlug: catSeg,
      pageSlug: pgSeg,
      manifest: shareManifest,
    });
    updatePageOgMeta({
      title: rawTitle,
      description: formatRoyalDescription({ badge: sectionBadge, excerpt }),
      image: article.imageUrl || article.coverImage || '',
      url: targetUrl,
      type: 'article',
      section: sectionBadge,
    });
  }, [article, contentId, paramCategorySlug, paramPageSlug, shareManifest]);

  // Comments & Discussion state
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [floatingHearts, setFloatingHearts] = useState([]);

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
  const [embedUrls, setEmbedUrls] = useState([]);
  const [showEditMedia, setShowEditMedia] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [relatedPosts, setRelatedPosts] = useState([]);
  const [showRelatedPicker, setShowRelatedPicker] = useState(false);
  const [relatedSearch, setRelatedSearch] = useState('');
  const [updatingRelated, setUpdatingRelated] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioDuration, setAudioDuration] = useState('');
  const scrollHidden = useAutoHideOnScroll({ threshold: 10, topOffset: 48 });

  // Reader Full-Width toggle (initialized from post setting; admins persist to Firestore)
  const [readerFullWidth, setReaderFullWidth] = useState(Boolean(cachedMatch?.item?.fullWidth));
  useEffect(() => {
    setReaderFullWidth(Boolean(article?.fullWidth));
  }, [article?.id, article?.fullWidth]);

  const handleToggleFullWidth = async () => {
    const next = !readerFullWidth;
    setReaderFullWidth(next);
    if (isAdmin && contentId) {
      try {
        const targetCollection = sourceCollection || 'page_contents';
        await updateDoc(doc(db, targetCollection, contentId), {
          fullWidth: next,
          updatedAt: serverTimestamp(),
        });
        setArticle((prev) => (prev ? { ...prev, fullWidth: next } : prev));
      } catch (err) {
        console.warn('Could not persist fullWidth toggle:', err);
      }
    }
  };

  // Reader text zoom (reflows paragraphs across full width — buttons, pinch, Ctrl+wheel)
  const [textZoom, setTextZoom] = useState(() => {
    try {
      const saved = parseFloat(localStorage.getItem('sni_article_text_zoom') || '1');
      if (Number.isFinite(saved) && saved >= 0.5 && saved <= 2.5) return saved;
    } catch {}
    return 1;
  });
  const articleRef = useRef(null);
  const pinchStateRef = useRef(null);
  const textZoomRef = useRef(textZoom);
  useEffect(() => {
    textZoomRef.current = textZoom;
    try {
      localStorage.setItem('sni_article_text_zoom', String(textZoom));
    } catch {}
  }, [textZoom]);

  const clampZoom = (v) => Math.min(2.5, Math.max(0.5, Math.round(v * 100) / 100));
  const adjustZoom = (delta) => setTextZoom((z) => clampZoom(z + delta));
  const resetZoom = () => setTextZoom(1);

  // Sync with floating + / - buttons stacked above the ScrollToTop button
  useEffect(() => {
    const onZoomDelta = (ev) => {
      const delta = Number(ev?.detail);
      if (Number.isFinite(delta) && delta !== 0) {
        setTextZoom((z) => clampZoom(z + delta));
      }
    };
    window.addEventListener('sni-text-zoom-delta', onZoomDelta);
    return () => window.removeEventListener('sni-text-zoom-delta', onZoomDelta);
  }, []);

  // Notion Editor states for Edit mode
  const [icon, setIcon] = useState('📖');
  const [fontFamily, setFontFamily] = useState('Inter');
  const [contentFontFamily, setContentFontFamily] = useState('Inter');
  const [primaryPageSlug, setPrimaryPageSlug] = useState('');
  const [targetPages, setTargetPages] = useState([]);
  const [showMediaAttachments, setShowMediaAttachments] = useState(false);
  const [showMultiPageSelect, setShowMultiPageSelect] = useState(false);
  const [showEmbedDrawer, setShowEmbedDrawer] = useState(false);
  const viewIncrementedForIdRef = useRef(null);
  const isEditingRef = useRef(isEditing);
  useEffect(() => {
    isEditingRef.current = isEditing;
  }, [isEditing]);

  const isAdmin = isAdminAccount(currentUser, userProfile);

  // Prefetch the heavy editor chunk in the background for admins so clicking "Edit" opens instantly (0ms)
  useEffect(() => {
    if (!isAdmin) return undefined;
    const prefetch = () => {
      loadWorshipEditor().catch(() => {});
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = window.requestIdleCallback(prefetch, { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(prefetch, 600);
    return () => clearTimeout(t);
  }, [isAdmin]);

  // Always scroll to top when opening a different article (e.g. from Related posts)
  useEffect(() => {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
  }, [contentId]);

  // Subscribe to article in real-time by ID (instant 0ms render from cached PortalContext first!)
  useEffect(() => {
    if (!contentId) return;
    const instantPage = (pageContents || []).find((p) => p.id === contentId);
    const instantAnn = !instantPage ? (announcements || []).find((a) => a.id === contentId) : null;
    const instantItem = instantPage || instantAnn || (location.state?.article?.id === contentId ? location.state.article : null);

    if (instantItem) {
      setArticle((prev) => (prev && prev.id === contentId ? prev : instantItem));
      setSourceCollection(instantAnn ? 'announcements' : 'page_contents');
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError('');

    let unsubAnnouncement = null;

    const applyPageContentData = (snap) => {
      const rawData = snap.data();
      const hasIncremented = viewIncrementedForIdRef.current === snap.id;
      const currentViews = hasIncremented ? (rawData.viewsCount || 0) : (rawData.viewsCount || 0) + 1;
      const data = { id: snap.id, ...rawData, viewsCount: currentViews };

      if (!hasIncremented) {
        viewIncrementedForIdRef.current = snap.id;
        updateDoc(doc(db, 'page_contents', snap.id), {
          viewsCount: increment(1),
        }).catch((err) => console.warn('Could not increment viewsCount:', err));
      }

      setArticle(data);
      setSourceCollection('page_contents');
      setError('');

      if (!isEditingRef.current) {
        setTitle(cleanObjectReplacementChars(data.title || data.titleEn || data.titleTe || ''));
        setDesc(cleanObjectReplacementChars(data.desc || data.content || data.descEn || data.descTe || ''));
        setIcon(data.icon || '📖');
        setFontFamily(data.fontFamily || 'Inter');
        setContentFontFamily(data.contentFontFamily || data.fontFamily || 'Inter');
        setImageUrl(data.imageUrl || '');
        setVideoUrl(data.videoUrl || '');
        setAudioUrl(data.audioUrl || '');
        setFileUrl(data.fileUrl || '');
        setDownloadUrl(data.downloadUrl || '');
        setWebsiteUrl(data.websiteUrl || data.embedUrl || '');
        setEmbedUrls(Array.isArray(data.embedUrls) ? data.embedUrls : []);
        const initialItemPage = data.pageSlug || paramPageSlug;
        setPrimaryPageSlug(initialItemPage);
        setTargetPages(data.targetPages && data.targetPages.length > 0 ? data.targetPages : [initialItemPage]);
      }

      if (data.fontFamily) loadGoogleFont(data.fontFamily);
      if (data.contentFontFamily) loadGoogleFont(data.contentFontFamily);

      const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
      const cat = cap(data.categorySlug || paramCategorySlug || 'worship');
      const page = cap(data.pageSlug || paramPageSlug || 'sermons');
      const desiredUrl = `/Home/${cat}/${page}/${data.id}`;
      if (location.pathname !== desiredUrl) {
        navigate(desiredUrl, { replace: true, state: location.state });
      }
      setLoading(false);
    };

    const unsubMain = onSnapshot(
      doc(db, 'page_contents', contentId),
      (snap) => {
        if (snap.exists()) {
          if (unsubAnnouncement) {
            unsubAnnouncement();
            unsubAnnouncement = null;
          }
          applyPageContentData(snap);
        } else if (!unsubAnnouncement) {
          // Listen to announcements collection if not found in page_contents
          unsubAnnouncement = onSnapshot(
            doc(db, 'announcements', contentId),
            (annSnap) => {
              if (annSnap.exists()) {
                const data = { id: annSnap.id, ...annSnap.data(), categorySlug: 'home', pageSlug: 'announcements' };
                setArticle(data);
                setSourceCollection('announcements');
                setError('');
                if (!isEditingRef.current) {
                  setTitle(data.title || data.titleEn || data.titleTe || '');
                  setDesc(data.desc || data.content || data.descEn || data.descTe || '');
                  setImageUrl(data.imageUrl || '');
                }
              } else {
                setArticle(null);
                setError('The requested article could not be found.');
              }
              setLoading(false);
            },
            (annErr) => {
              console.error('Error listening to announcement:', annErr);
              setError('Failed to load content: ' + annErr.message);
              setLoading(false);
            }
          );
        }
      },
      (err) => {
        console.error('Error listening to article:', err);
        setError('Failed to load content: ' + err.message);
        setLoading(false);
      }
    );

    return () => {
      unsubMain();
      if (unsubAnnouncement) unsubAnnouncement();
    };
  }, [contentId, paramCategorySlug, paramPageSlug]);

  // Smart topic/title/content Related Posts + same-page fallback + Admin manual add/remove
  useEffect(() => {
    if (!article || !Array.isArray(pageContents)) {
      setRelatedPosts([]);
      return;
    }

    const manualIds = Array.isArray(article.relatedPostIds) ? article.relatedPostIds : [];
    const excludedSet = new Set(Array.isArray(article.excludedRelatedIds) ? article.excludedRelatedIds : []);

    const byId = new Map();
    for (const d of pageContents) {
      if (d?.id) byId.set(d.id, d);
    }

    const picked = [];
    const pickedIds = new Set([contentId]);

    // 1. Admin-curated relatedPostIds first
    for (const rid of manualIds) {
      if (!rid || pickedIds.has(rid) || excludedSet.has(rid)) continue;
      const docItem = byId.get(rid);
      if (docItem && (isAdmin || docItem.visible !== false)) {
        picked.push(docItem);
        pickedIds.add(rid);
      }
    }

    // 2. Topic / title / content similarity across entire site
    const curTitle = stripHtmlPlain(article.title || article.titleEn || article.titleTe || '');
    const curTitleKeywords = extractTopicKeywords(curTitle);
    const curContentKeywords = extractTopicKeywords(
      article.desc || article.content || article.descEn || article.descTe || ''
    );
    const curContentSet = new Set(curContentKeywords);

    const scored = [];
    for (const candidate of pageContents) {
      if (!candidate?.id || pickedIds.has(candidate.id) || excludedSet.has(candidate.id)) continue;
      if (!isAdmin && candidate.visible === false) continue;

      const candTitle = stripHtmlPlain(candidate.title || candidate.titleEn || candidate.titleTe || '');
      const candTitleLower = candTitle.toLowerCase();
      const candDescLower = stripHtmlPlain(
        candidate.desc || candidate.content || candidate.descEn || candidate.descTe || ''
      ).toLowerCase();
      const candKeywords = new Set([
        ...extractTopicKeywords(candTitle),
        ...extractTopicKeywords(candDescLower),
      ]);

      let score = 0;
      let sharedTitleHit = false;
      for (const tk of curTitleKeywords) {
        if (candTitleLower.includes(tk)) {
          score += 20;
          sharedTitleHit = true;
        } else if (candKeywords.has(tk)) {
          score += 8;
        }
      }

      let sharedContentHits = 0;
      for (const ck of curContentSet) {
        if (candKeywords.has(ck)) {
          sharedContentHits += 1;
        }
      }
      if (sharedContentHits >= 3) {
        score += sharedContentHits * 2;
      }

      // Also check candidate title keywords in current article's content
      const candTitleKeywords = extractTopicKeywords(candTitle);
      const curFullLower = `${curTitle.toLowerCase()} ${stripHtmlPlain(article.desc || article.content || '').toLowerCase()}`;
      for (const ctk of candTitleKeywords) {
        if (curFullLower.includes(ctk)) {
          score += 8;
        }
      }

      // Require meaningful topic match: either shared title keyword or strong content overlap
      if (sharedTitleHit || score >= 14) {
        scored.push({ item: candidate, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    for (const { item } of scored.slice(0, 6)) {
      if (!pickedIds.has(item.id)) {
        picked.push(item);
        pickedIds.add(item.id);
      }
    }

    // 3. Fallback ONLY to same pageSlug if neither manual nor topic matches exist
    if (picked.length === 0 && article.pageSlug) {
      const targetSlug = article.pageSlug.toLowerCase();
      for (const candidate of pageContents) {
        if (!candidate?.id || pickedIds.has(candidate.id) || excludedSet.has(candidate.id)) continue;
        if (!isAdmin && candidate.visible === false) continue;
        if ((candidate.pageSlug || '').toLowerCase() === targetSlug) {
          picked.push(candidate);
          pickedIds.add(candidate.id);
          if (picked.length >= 3) break;
        }
      }
    }

    setRelatedPosts(picked);
  }, [article, contentId, pageContents, isAdmin]);

  const handleAddRelatedPost = async (targetId) => {
    if (!isAdmin || !targetId || updatingRelated) return;
    setUpdatingRelated(true);
    try {
      const col = sourceCollection || 'page_contents';
      await updateDoc(doc(db, col, contentId), {
        relatedPostIds: arrayUnion(targetId),
        excludedRelatedIds: arrayRemove(targetId),
      });
      setArticle((prev) => {
        if (!prev) return prev;
        const prevRel = Array.isArray(prev.relatedPostIds) ? prev.relatedPostIds : [];
        const prevExcl = Array.isArray(prev.excludedRelatedIds) ? prev.excludedRelatedIds : [];
        return {
          ...prev,
          relatedPostIds: prevRel.includes(targetId) ? prevRel : [...prevRel, targetId],
          excludedRelatedIds: prevExcl.filter((id) => id !== targetId),
        };
      });
    } catch (err) {
      alert('Failed to add related post: ' + (err?.message || err));
    } finally {
      setUpdatingRelated(false);
    }
  };

  const handleRemoveRelatedPost = async (targetId, e) => {
    if (e) e.stopPropagation();
    if (!isAdmin || !targetId || updatingRelated) return;
    setUpdatingRelated(true);
    try {
      const col = sourceCollection || 'page_contents';
      await updateDoc(doc(db, col, contentId), {
        relatedPostIds: arrayRemove(targetId),
        excludedRelatedIds: arrayUnion(targetId),
      });
      setArticle((prev) => {
        if (!prev) return prev;
        const prevRel = Array.isArray(prev.relatedPostIds) ? prev.relatedPostIds : [];
        const prevExcl = Array.isArray(prev.excludedRelatedIds) ? prev.excludedRelatedIds : [];
        return {
          ...prev,
          relatedPostIds: prevRel.filter((id) => id !== targetId),
          excludedRelatedIds: prevExcl.includes(targetId) ? prevExcl : [...prevExcl, targetId],
        };
      });
    } catch (err) {
      alert('Failed to remove related post: ' + (err?.message || err));
    } finally {
      setUpdatingRelated(false);
    }
  };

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
    const newCount = likesCount + 1;
    const newLikedBy =
      userKey && !likedByList.includes(userKey)
        ? [...likedByList, userKey]
        : likedByList;

    // Optimistic unlimited increment UI update
    setArticle((prev) => ({
      ...prev,
      likedBy: newLikedBy,
      likesCount: (typeof prev?.likesCount === 'number' ? prev.likesCount : likedByList.length) + 1,
    }));

    // Trigger floating hearts burst animation on EVERY click
    const newHearts = Array.from({ length: 4 }, (_, i) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${i}`,
      x: (Math.random() - 0.5) * 56,
      delay: i * 0.05,
    }));
    setFloatingHearts((prev) => [...prev.slice(-24), ...newHearts]);
    setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => !newHearts.some((nh) => nh.id === h.id)));
    }, 1200);

    try {
      const docRef = doc(db, sourceCollection, contentId);
      const payload = {
        likesCount: increment(1),
      };
      if (userKey) {
        payload.likedBy = arrayUnion(userKey);
      }
      await updateDoc(docRef, payload);
    } catch (err) {
      console.warn('Could not sync heart to server (keeping optimistic count):', err, newCount);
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

    setEmbedUrls((prev) => (prev.includes(embed.url) ? prev : [...prev, embed.url].slice(0, 10)));

    if (embed.type === 'audio' && !audioUrl) {
      setAudioUrl(embed.url);
    } else if (embed.type === 'pdf' && !fileUrl) {
      setFileUrl(embed.url);
    }
  };

  const handleSaveWorshipEdit = async (postData) => {
    const cleanTitle = cleanObjectReplacementChars(postData.title.trim());
    const cleanDesc = cleanObjectReplacementChars((postData.content || '').trim());
    const payload = {
      categorySlug: article?.categorySlug || paramCategorySlug || 'worship',
      pageSlug: article?.pageSlug || paramPageSlug || 'tv',
      targetPages:
        Array.isArray(article?.targetPages) && article.targetPages.length > 0
          ? article.targetPages
          : [article?.pageSlug || paramPageSlug || 'tv'],
      title: cleanTitle,
      titleEn: cleanTitle,
      titleTe: cleanTitle,
      desc: cleanDesc,
      descEn: cleanDesc,
      descTe: cleanDesc,
      content: cleanDesc,
      imageUrl: postData.imageUrl || null,
      embedUrls: Array.isArray(postData.embedUrls) ? postData.embedUrls : [],
      date: postData.date || null,
      time: postData.time || null,
      visible: postData.visible !== false,
      fullWidth: Boolean(postData.fullWidth),
      videoUrl: article?.videoUrl || null,
      audioUrl: article?.audioUrl || null,
      fileUrl: article?.fileUrl || null,
      downloadUrl: article?.downloadUrl || null,
      websiteUrl: article?.websiteUrl || null,
      embedUrl: article?.embedUrl || null,
      updatedAt: serverTimestamp(),
    };
    const targetCollection = sourceCollection || 'page_contents';
    await updateDoc(doc(db, targetCollection, contentId), payload);
    setArticle((prev) => ({ ...prev, ...payload }));
    setTitle(cleanTitle);
    setDesc(cleanDesc);
    setImageUrl(postData.imageUrl || '');
    setEmbedUrls(Array.isArray(postData.embedUrls) ? postData.embedUrls : []);
    setIsEditing(false);
  };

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
        embedUrls: embedUrls.filter((u) => /^https?:\/\//i.test(u)).slice(0, 10),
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

  useEffect(() => {
    if (!article) return undefined;
    const t = getText(article, 'title');
    if (!t) return undefined;
    const prevTitle = document.title;
    const fullTitle = `${t} • SNI`;
    const excerpt = stripHtmlPlain(getDesc(article)).slice(0, 160);
    const origin =
      typeof window !== 'undefined' &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
        ? 'https://sni.org.in'
        : typeof window !== 'undefined'
        ? window.location.origin
        : 'https://sni.org.in';
    const rawPath =
      typeof window !== 'undefined'
        ? window.location.pathname.endsWith('/')
          ? window.location.pathname
          : `${window.location.pathname}/`
        : '/';
    const canonicalUrl = `${origin}${rawPath}`;

    document.title = fullTitle;

    const setMeta = (selector, content) => {
      if (!content) return;
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', content);
    };

    setMeta('meta[name="description"]', excerpt || fullTitle);
    setMeta('meta[property="og:title"]', fullTitle);
    setMeta('meta[property="og:description"]', excerpt || fullTitle);
    setMeta('meta[property="og:url"]', canonicalUrl);
    setMeta('meta[name="twitter:title"]', fullTitle);
    setMeta('meta[name="twitter:description"]', excerpt || fullTitle);

    return () => {
      document.title = prevTitle;
    };
  }, [article, getText, getDesc]);

  const articleTitle = article ? getText(article, 'title') : '';
  const articleDesc = article ? getDesc(article) : '';

  // Clear cached base font sizes FIRST when switching articles or content changes
  useEffect(() => {
    const container = articleRef.current;
    if (!container) return;
    container.querySelectorAll('[data-sni-base-fs]').forEach((el) => {
      if (el.dataset.sniOrigFs !== undefined) el.style.fontSize = el.dataset.sniOrigFs;
      if (el.dataset.sniOrigLh !== undefined) el.style.lineHeight = el.dataset.sniOrigLh;
      delete el.dataset.sniBaseFs;
      delete el.dataset.sniOrigFs;
      delete el.dataset.sniBaseLh;
      delete el.dataset.sniOrigLh;
    });
  }, [contentId, articleDesc]);

  // True reflow text-zoom: scales computed font-size & px line-height on text nodes inside <article>
  // so zooming out shifts words onto fewer lines across the full width (never CSS transform: scale).
  useEffect(() => {
    if (loading || !article) return;
    const container = articleRef.current;
    if (!container) return;

    const SKIP_TAGS = new Set(['IFRAME', 'VIDEO', 'AUDIO', 'SVG', 'PATH', 'CANVAS', 'IMG', 'SCRIPT', 'STYLE', 'BUTTON']);
    const textEls = Array.from(
      container.querySelectorAll(
        'p, span, div, li, ul, ol, h1, h2, h3, h4, h5, h6, blockquote, td, th, a, strong, em, b, i, u, mark, code, pre, small, sup, sub, font, label'
      )
    ).filter((el) => el && !SKIP_TAGS.has(el.tagName) && !el.closest('iframe, [data-sni-embed]'));

    // Disable mobile browser font boosting so all paragraphs scale identically
    container.style.webkitTextSizeAdjust = '100%';
    container.style.textSizeAdjust = '100%';

    // PASS 1 (READ ONLY — before ANY style writes!)
    // Prevents parent->child fontSize compounding where child reads parent's already-mutated size.
    textEls.forEach((el) => {
      if (!el.dataset.sniBaseFs) {
        const cs = window.getComputedStyle(el);
        const fs = parseFloat(cs.fontSize);
        if (Number.isFinite(fs) && fs > 0) {
          el.dataset.sniBaseFs = String(fs);
          el.dataset.sniOrigFs = el.style.fontSize || '';
        }
        if (el.dataset.sniOrigLh === undefined) {
          el.dataset.sniOrigLh = el.style.lineHeight || '';
        }
      }
    });

    const isReset = Math.abs(textZoom - 1) < 0.005;
    const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 768;

    // PASS 2 (WRITE — uniform proportional scale from immutable original baseFs)
    textEls.forEach((el) => {
      el.style.webkitTextSizeAdjust = '100%';
      el.style.textSizeAdjust = '100%';

      if (isReset) {
        if (el.dataset.sniOrigFs !== undefined) el.style.fontSize = el.dataset.sniOrigFs;
        if (el.dataset.sniOrigLh !== undefined) el.style.lineHeight = el.dataset.sniOrigLh;
        return;
      }

      const baseFs = parseFloat(el.dataset.sniBaseFs || '');
      if (Number.isFinite(baseFs) && baseFs > 0) {
        const nextPx = Math.min(84, Math.max(8, baseFs * textZoom));
        el.style.fontSize = `${nextPx.toFixed(2)}px`;
      }

      // Uniform unitless line-height so every paragraph keeps balanced spacing
      const isHeading = /^H[1-6]$/.test(el.tagName);
      if (isHeading) {
        el.style.lineHeight = '1.25';
      } else {
        el.style.lineHeight = isNarrow ? (textZoom > 1.15 ? '1.38' : '1.48') : textZoom > 1.2 ? '1.42' : '1.58';
      }
    });
  }, [textZoom, contentId, articleDesc, loading, article]);

  // Pinch-to-zoom (two fingers) & PC Ctrl+Mouse Wheel zoom on article text
  useEffect(() => {
    if (loading || !article) return undefined;
    const container = articleRef.current;
    if (!container) return undefined;

    const getTouchDist = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const onTouchStart = (e) => {
      if (e.touches.length === 2) {
        pinchStateRef.current = {
          startDist: getTouchDist(e.touches[0], e.touches[1]),
          startZoom: textZoomRef.current,
        };
      }
    };

    const onTouchMove = (e) => {
      if (e.touches.length === 2 && pinchStateRef.current && pinchStateRef.current.startDist > 10) {
        e.preventDefault();
        const dist = getTouchDist(e.touches[0], e.touches[1]);
        const nextZoom = clampZoom(pinchStateRef.current.startZoom * (dist / pinchStateRef.current.startDist));
        setTextZoom(nextZoom);
      }
    };

    const onTouchEnd = (e) => {
      if (e.touches.length < 2) {
        pinchStateRef.current = null;
      }
    };

    const onWheel = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const step = e.deltaY < 0 ? 0.05 : -0.05;
        setTextZoom((z) => clampZoom(z + step));
      }
    };

    container.addEventListener('touchstart', onTouchStart, { passive: true });
    container.addEventListener('touchmove', onTouchMove, { passive: false });
    container.addEventListener('touchend', onTouchEnd, { passive: true });
    container.addEventListener('touchcancel', onTouchEnd, { passive: true });
    container.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      container.removeEventListener('touchstart', onTouchStart);
      container.removeEventListener('touchmove', onTouchMove);
      container.removeEventListener('touchend', onTouchEnd);
      container.removeEventListener('touchcancel', onTouchEnd);
      container.removeEventListener('wheel', onWheel);
    };
  }, [loading, article]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-slate-500">
        <SniLoader label="Loading content page..." size="lg" />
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

  const shareUrl = buildSmartPostShareUrl({
    postId: article?.id || contentId,
    categorySlug: article?.categorySlug || paramCategorySlug || 'worship',
    pageSlug: article?.pageSlug || paramPageSlug || 'sermons',
    manifest: shareManifest,
  });

  const shareExcerpt = stripHtmlPlain(articleDesc).slice(0, 160);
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
    <div className="bg-white font-sans pb-16 selection:bg-amber-200 selection:text-[#0F294A]">
      {/* 1. Subpage Navigation Bar (As seen in Image 1 & 5) */}
      <WATVSubNav
        categorySlug={currentCategorySlug}
        activePageSlug={article?.pageSlug || paramPageSlug}
      />

      {/* 2. Full-Width Blur-Fill Photo Header + Title, Views & Date Below Photo (Full HD Clarity, No Overlay) */}
      {article.imageUrl && (
        <div className="relative w-full overflow-hidden bg-slate-900">
          <img
            src={article.imageUrl}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-85 pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/10 to-black/25 pointer-events-none"
          />
          <div className="relative z-10 w-full max-w-[960px] mx-auto px-4 sm:px-6 flex items-center justify-center">
            <img
              src={article.imageUrl}
              alt={articleTitle}
              className="w-auto max-w-full max-h-[82vh] h-auto block mx-auto shadow-2xl"
            />
          </div>
        </div>
      )}

      <div className="w-full max-w-[960px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        <div className="flex flex-col items-center text-center px-2">
          <span className="text-xs sm:text-sm font-bold uppercase tracking-widest text-[#C59B27] mb-2">
            {subPageTitle || article.pageSlug || 'Sermons'}
          </span>
          <h1
            className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-[#071B3B] max-w-4xl leading-tight tracking-tight"
            style={article.fontFamily ? { fontFamily: `'${article.fontFamily}', sans-serif` } : undefined}
          >
            {articleTitle}
          </h1>
          <div className="flex items-center justify-center flex-wrap gap-2 text-xs sm:text-sm text-slate-500 mt-3 font-medium">
            <span>
              {article.viewsCount
                ? `${article.viewsCount.toLocaleString()} ${article.viewsCount === 1 ? 'view' : 'views'}`
                : '1 view'}
            </span>
            <span>•</span>
            <span>
              {article.date && /^\d{4}-\d{2}-\d{2}$/.test(article.date)
                ? new Date(`${article.date}T00:00:00`).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })
                : article.createdAt?.toDate
                ? article.createdAt.toDate().toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })
                : 'Recent'}
            </span>
            {article.time && (
              <>
                <span>•</span>
                <span>{article.time}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 3. Centered or Full-Width Editorial Reading Container */}
      <main
        className={`w-full mx-auto pt-6 pb-8 space-y-8 transition-[max-width] duration-200 ${
          readerFullWidth ? 'max-w-full px-4 sm:px-8 md:px-12' : 'max-w-[800px] px-4 sm:px-6'
        }`}
        style={
          !readerFullWidth && textZoom < 1
            ? { maxWidth: `${Math.min(1280, Math.round(800 / textZoom))}px` }
            : undefined
        }
      >
        {/* Audio Bar, Text Zoom & Share Tool */}
        <div
          className={`sticky top-0 z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 py-2.5 bg-white/95 backdrop-blur-sm flex items-center justify-between gap-2 flex-wrap border-b border-slate-200 text-xs text-slate-600 transition-all duration-300 ease-out will-change-transform ${
            scrollHidden ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
          }`}
        >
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

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {/* Full width toggle (Notion-style) */}
            <button
              type="button"
              role="switch"
              aria-checked={readerFullWidth}
              onClick={handleToggleFullWidth}
              title="Toggle full width reading view"
              className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-100/90 hover:bg-slate-200/70 text-[#37352f] text-[12px] font-medium transition cursor-pointer select-none"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
              <span>Full width</span>
              <span
                aria-hidden="true"
                className={`relative inline-flex items-center w-[30px] h-[18px] rounded-full transition-colors duration-200 shrink-0 ${
                  readerFullWidth ? 'bg-[#2383e2]' : 'bg-[#c7c5c1]'
                }`}
              >
                <span
                  className={`w-[14px] h-[14px] rounded-full bg-white shadow-xs transition-transform duration-200 ${
                    readerFullWidth ? 'translate-x-[14px]' : 'translate-x-[2px]'
                  }`}
                />
              </span>
            </button>

            {/* Text Zoom Controls (- / 100% / +) */}
            <div
              className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 p-0.5 shadow-2xs"
              title="Zoom text in/out (or pinch on touch / Ctrl + scroll on PC)"
            >
              <button
                type="button"
                onClick={() => adjustZoom(-0.1)}
                disabled={textZoom <= 0.5}
                aria-label="Zoom out text"
                className="w-6 h-6 rounded-full flex items-center justify-center text-slate-700 hover:bg-white hover:text-[#0F294A] disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={resetZoom}
                title="Reset text zoom to 100%"
                className="min-w-[42px] px-1 text-center font-bold text-[11px] tabular-nums text-slate-700 hover:text-[#0F294A] cursor-pointer select-none"
              >
                {Math.round(textZoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => adjustZoom(0.1)}
                disabled={textZoom >= 2.5}
                aria-label="Zoom in text"
                className="w-6 h-6 rounded-full flex items-center justify-center text-slate-700 hover:bg-white hover:text-[#0F294A] disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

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
              type="button"
              onClick={() =>
                openPrintDownloadModal({
                  title: articleTitle || 'SNI Post',
                  categoryLabel: categoryTitle || subPageTitle || 'SNI',
                  date: article?.date || article?.createdAt || article?.updatedAt,
                  imageUrl: article?.imageUrl || article?.coverImage || '',
                  contentHtml: articleDesc || article?.content || '',
                  fileUrl: article?.downloadUrl || article?.fileUrl || '',
                  fileName: articleTitle || 'SNI_File',
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF1E1] hover:bg-[#F2E2C4] border border-[#C9A875] text-[#522E0F] font-bold text-xs transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Print &amp; Download</span>
            </button>

            <button
              onClick={() => {
                if (navigator.share) {
                  navigator
                    .share({
                      title: articleTitle,
                      text: shareExcerpt || articleTitle,
                      url: shareUrl,
                    })
                    .catch(() => {});
                } else {
                  navigator.clipboard.writeText(shareUrl);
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

        {/* WORSHIP-STYLE POST EDITOR (Matches worship.sni.org.in) */}
        {isAdmin && isEditing && (
          <EditorErrorBoundary onClose={() => setIsEditing(false)}>
            <Suspense
              key={article?.id || 'edit-post'}
              fallback={
                <div className="fixed inset-0 z-[100] bg-white/95 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <SniLoader label="Opening editor..." size="lg" />
                  <div className="flex items-center gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => window.location.reload()}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      Refresh if slow
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-600 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              }
            >
              <WorshipPostEditorModal
                key={article?.id || "edit-post"}
                open={isEditing}
                initialPost={article}
                onClose={() => setIsEditing(false)}
                onSavePost={handleSaveWorshipEdit}
              />
            </Suspense>
          </EditorErrorBoundary>
        )}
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

        {/* File Attachment / Protected Print & Download */}
        {(article.fileUrl || article.downloadUrl) && (
          <div className="p-4 rounded-2xl bg-[#FAF1E1] border border-[#C9A875] flex flex-wrap items-center justify-between gap-4 my-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#6B3E16] text-white flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-bold text-[#1F140A]">
                  Official Study Document / Attachment
                </h4>
                <p className="text-[11px] text-[#7C654E] truncate max-w-xs">
                  Protected Print &amp; 24h Lock File
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                openPrintDownloadModal({
                  title: articleTitle || 'SNI Attachment',
                  categoryLabel: categoryTitle || subPageTitle || 'SNI',
                  date: article?.date || article?.createdAt || article?.updatedAt,
                  imageUrl: article?.imageUrl || article?.coverImage || '',
                  contentHtml: articleDesc || article?.content || '',
                  fileUrl: article.downloadUrl || article.fileUrl || '',
                  fileName: articleTitle || 'SNI_Attachment',
                })
              }
              className="px-4 py-2 rounded-xl bg-[#6B3E16] hover:bg-[#522E0F] text-white text-xs font-bold transition shrink-0 inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Print &amp; Download</span>
            </button>
          </div>
        )}

        {/* 4. Reading Article Body */}
        <article
          ref={articleRef}
          data-sni-article-body="true"
          className="pt-2 text-[#1f1b16] touch-pan-y"
          style={{ WebkitTextSizeAdjust: '100%', textSizeAdjust: '100%' }}
        >
          <RichContentRenderer
            content={articleDesc}
            isTelugu={isTelugu}
            fontFamily={article?.fontFamily}
            contentFontFamily={article?.contentFontFamily || article?.fontFamily}
          />
          {Array.isArray(article.embedUrls) && article.embedUrls.length > 0 && (
            <div className="mt-6 space-y-4">
              {article.embedUrls.map((u) => (
                <NotionEmbed key={u} url={u} title={articleTitle} height={460} />
              ))}
            </div>
          )}
        </article>

        {/* 5. Social Share & Centered Back Navigation (Image 3) */}
        <div className="pt-10 border-t border-slate-200 flex flex-col items-center gap-6">
          {/* Social icons: Facebook, X, Telegram, WhatsApp, Copy Link */}
          <div className="flex items-center gap-3 text-slate-500">
            <button
              type="button"
              onClick={() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`, '_blank')}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 hover:text-blue-600 flex items-center justify-center text-xs font-bold transition"
              title="Facebook"
            >
              f
            </button>
            <button
              type="button"
              onClick={() => window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(articleTitle)}`, '_blank')}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 hover:text-black flex items-center justify-center text-xs font-bold transition"
              title="X"
            >
              𝕏
            </button>
            <button
              type="button"
              onClick={() => window.open(`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(articleTitle)}`, '_blank')}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 hover:text-sky-500 flex items-center justify-center text-xs transition"
              title="Telegram"
            >
              ✈️
            </button>
            <button
              type="button"
              onClick={() => window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(`👑 ${articleTitle}\n${shareUrl}`)}`, '_blank')}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 hover:text-emerald-600 flex items-center justify-center text-xs transition"
              title="WhatsApp"
            >
              💬
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(shareUrl);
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

        {/* 6. Related Posts (Topic-matched / Same-page / Admin Add & Remove) */}
        {(relatedPosts.length > 0 || isAdmin) && (
          <div className="pt-10 border-t border-slate-200 mt-10 space-y-6">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h3 className="text-xl sm:text-2xl font-bold font-serif text-[#071B3B]">
                Related posts
              </h3>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowRelatedPicker((s) => !s)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#071B3B] border border-[#C59B27]/50 text-xs font-bold transition cursor-pointer"
                >
                  {showRelatedPicker ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5 text-[#C59B27]" />}
                  <span>{showRelatedPicker ? 'Close Picker' : 'Add Related Post'}</span>
                </button>
              )}
            </div>

            {isAdmin && showRelatedPicker && (() => {
              const q = relatedSearch.trim().toLowerCase();
              const relatedSet = new Set(relatedPosts.map((p) => p.id));
              const candidates = (pageContents || []).filter((p) => {
                if (!p?.id || p.id === contentId) return false;
                if (!q) return true;
                const t = (p.title || p.titleEn || p.titleTe || '').toLowerCase();
                const ps = (p.pageSlug || '').toLowerCase();
                const cs = (p.categorySlug || '').toLowerCase();
                return t.includes(q) || ps.includes(q) || cs.includes(q);
              });

              return (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={relatedSearch}
                      onChange={(e) => setRelatedSearch(e.target.value)}
                      placeholder="Search any post across website to add as related..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                    />
                  </div>
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-200/70 bg-white rounded-xl border border-slate-200">
                    {candidates.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">No matching posts found.</div>
                    ) : (
                      candidates.slice(0, 30).map((cand) => {
                        const already = relatedSet.has(cand.id);
                        return (
                          <div key={cand.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs">
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 truncate">
                                {cand.title || cand.titleEn || cand.titleTe || 'Untitled'}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {cand.categorySlug || 'worship'} / {cand.pageSlug || 'page'}
                              </div>
                            </div>
                            {already ? (
                              <button
                                type="button"
                                disabled={updatingRelated}
                                onClick={(e) => handleRemoveRelatedPost(cand.id, e)}
                                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] cursor-pointer"
                              >
                                <X className="w-3 h-3" /> Remove
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={updatingRelated}
                                onClick={() => handleAddRelatedPost(cand.id)}
                                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#071B3B] hover:bg-[#0F294A] text-[#F4B942] font-bold text-[11px] cursor-pointer"
                              >
                                <Plus className="w-3 h-3" /> Add
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })()}

            {relatedPosts.length === 0 ? (
              isAdmin && (
                <p className="text-xs text-slate-500 italic">
                  No related posts matched yet. Use &ldquo;Add Related Post&rdquo; above to link posts manually.
                </p>
              )
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {relatedPosts.map((post) => (
                  <article
                    key={post.id}
                    onClick={() => {
                      try {
                        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
                      } catch {
                        window.scrollTo(0, 0);
                      }
                      const capSeg = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
                      navigate(`/Home/${capSeg(post.categorySlug || currentCategorySlug)}/${capSeg(post.pageSlug || article.pageSlug || 'sermons')}/${post.id}`);
                    }}
                    className="relative group cursor-pointer space-y-2.5 text-left"
                  >
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={updatingRelated}
                        onClick={(e) => handleRemoveRelatedPost(post.id, e)}
                        title="Remove from Related posts"
                        className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/95 hover:bg-rose-600 text-rose-600 hover:text-white border border-slate-200 shadow-sm text-[11px] font-bold transition cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    )}
                    <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                      <img
                        src={post.imageUrl || "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80"}
                        alt={post.title || post.titleEn}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <h4 className="font-bold text-sm sm:text-base text-slate-900 group-hover:text-amber-600 transition-colors line-clamp-2 leading-snug font-serif">
                      {post.title || post.titleEn}
                    </h4>
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed font-sans">
                      {stripHtmlPlain(post.desc || post.content || '')}
                    </p>
                  </article>
                ))}
              </div>
            )}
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
