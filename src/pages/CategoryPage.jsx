import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import WATVSubNav from '../components/WATVSubNav';
import {
  NotionCover,
  NotionToolbar,
  NotionDatabaseSection,
  NotionEditor,
} from '../components/notion';
import { cleanObjectReplacementChars } from '../utils/fontManager';
import { ArrowLeft, Lock, Loader2 } from 'lucide-react';

export default function CategoryPage() {
  const { categorySlug } = useParams();
  const { currentUser, userProfile, isCategoryPermitted, isPagePermitted } = useAuth();
  const { isTelugu, getText } = useLanguage();
  const navigate = useNavigate();

  const { portalStructure, allAvailablePages, getSubpages } = usePortal();
  const [categoryContents, setCategoryContents] = useState([]);
  const [overviewDoc, setOverviewDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [collapsedSections, setCollapsedSections] = useState({});

  // Live direct Notion overview fields for this category
  const [pageTitleInput, setPageTitleInput] = useState('');
  const [pageDesc, setPageDesc] = useState('');
  const [pageIcon, setPageIcon] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [docType, setDocType] = useState('');
  const [docComments, setDocComments] = useState([]);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [editorKey, setEditorKey] = useState(() => `cat-${categorySlug}`);
  const lastSavedRef = useRef('');
  const isCreatingOverviewRef = useRef(false);

  const isAdmin =
    userProfile?.role === 'admin' ||
    currentUser?.email === 'surya11008@sni.org.in' ||
    currentUser?.email === 'admin@sni.org.in' ||
    currentUser?.email?.startsWith('surya');

  const overviewSlug = `__cat_overview_${categorySlug}`;

  const getDescendantSlugs = (rootSlug) => {
    if (!rootSlug) return [];
    const pool = [
      ...(allAvailablePages || []),
      ...(portalStructure.find((c) => c.categorySlug === categorySlug)?.pages || []),
    ];
    const result = [rootSlug];
    const seen = new Set([rootSlug.toLowerCase()]);
    const queue = [rootSlug];
    while (queue.length > 0) {
      const curr = (queue.shift() || '').toLowerCase();
      pool.forEach((p) => {
        if ((p.parentPageSlug || '').toLowerCase() === curr && p.pageSlug) {
          const low = p.pageSlug.toLowerCase();
          if (!seen.has(low)) {
            seen.add(low);
            result.push(p.pageSlug);
            queue.push(p.pageSlug);
          }
        }
      });
    }
    return result;
  };

  const toggleSection = (slug) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [slug]: !prev[slug],
    }));
  };

  useEffect(() => {
    if (categorySlug === 'home') {
      navigate('/', { replace: true });
    }
  }, [categorySlug, navigate]);

  const currentCategory = portalStructure.find((c) => c.categorySlug === categorySlug) || {
    categorySlug,
    titleEn: categorySlug?.toUpperCase(),
    titleTe: categorySlug,
    descriptionEn: 'Explore studies, broadcasts, and resources in this section.',
    descriptionTe: 'ఈ విభాగంలో సిద్ధాంత గ్రంథములు, ప్రసంగాలు మరియు సమాచారాన్ని పరిశీలించండి.',
    iconName: 'BookOpen',
    pages: [],
  };

  const categoryTitle = isTelugu ? currentCategory.titleTe : currentCategory.titleEn;

  useEffect(() => {
    let isMounted = true;
    async function fetchContents() {
      if (!categorySlug) return;
      setLoading(true);
      setOverviewDoc(null);
      setPageTitleInput('');
      setPageDesc('');
      setPageIcon('');
      setCoverUrl('');
      setDocComments([]);
      setShowCoverPicker(false);
      setSaveStatus('idle');
      isCreatingOverviewRef.current = false;

      try {
        const snap = await getDocs(collection(db, 'page_contents'));
        const items = [];
        let foundOverview = null;
        snap.forEach((d) => {
          const data = { id: d.id, ...d.data() };
          if (data.pageSlug === overviewSlug) {
            foundOverview = data;
          } else {
            items.push(data);
          }
        });

        items.sort((a, b) => {
          const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : a.createdAt?.seconds || 0;
          const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : b.createdAt?.seconds || 0;
          return timeB - timeA;
        });

        if (!isMounted) return;
        setCategoryContents(items);
        if (foundOverview) {
          const t = cleanObjectReplacementChars(foundOverview.title || '');
          const c = cleanObjectReplacementChars(foundOverview.desc || foundOverview.content || '');
          const cm = Array.isArray(foundOverview.comments) ? foundOverview.comments : [];
          lastSavedRef.current = JSON.stringify({
            title: t,
            desc: c,
            icon: foundOverview.icon || '',
            coverUrl: foundOverview.imageUrl || '',
            comments: cm,
          });
          setOverviewDoc(foundOverview);
          setPageTitleInput(t);
          setPageDesc(c);
          setPageIcon(foundOverview.icon || '');
          setCoverUrl(foundOverview.imageUrl || '');
          setDocComments(cm);
          setEditorKey(`cat-${categorySlug}-${foundOverview.id}`);
        } else {
          lastSavedRef.current = JSON.stringify({
            title: '',
            desc: '',
            icon: '',
            coverUrl: '',
            comments: [],
          });
          setEditorKey(`cat-${categorySlug}-empty`);
        }
      } catch (err) {
        console.warn('Error fetching category contents:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchContents();
    return () => {
      isMounted = false;
    };
  }, [categorySlug, overviewSlug]);

  // Auto-save direct Notion overview note on category page
  useEffect(() => {
    if (loading || !isAdmin) return;
    const snap = JSON.stringify({
      title: pageTitleInput,
      desc: pageDesc,
      icon: pageIcon,
      coverUrl,
      comments: docComments,
    });
    if (snap === lastSavedRef.current) return;

    const plainText = (pageDesc || '').replace(/<[^>]+>/g, '').trim();
    if (!pageTitleInput.trim() && !plainText && !docComments.length && !coverUrl && !pageIcon) return;

    const timer = setTimeout(async () => {
      setSaveStatus('saving');
      const cleanT = cleanObjectReplacementChars(pageTitleInput.trim() || categoryTitle || 'Overview');
      const cleanD = cleanObjectReplacementChars(pageDesc || '');
      const payload = {
        categorySlug,
        pageSlug: overviewSlug,
        targetPages: [overviewSlug],
        isPageDoc: true,
        icon: pageIcon || '',
        title: cleanT,
        titleEn: cleanT,
        titleTe: cleanT,
        desc: cleanD,
        descEn: cleanD,
        descTe: cleanD,
        imageUrl: coverUrl.trim() || null,
        comments: Array.isArray(docComments) ? docComments : [],
        authorName:
          userProfile?.displayName ||
          currentUser?.displayName ||
          currentUser?.email?.split('@')[0] ||
          'SNI Member',
        updatedAt: serverTimestamp(),
      };
      try {
        if (overviewDoc?.id) {
          await updateDoc(doc(db, 'page_contents', overviewDoc.id), payload);
          setOverviewDoc((prev) => ({ ...prev, ...payload }));
          lastSavedRef.current = snap;
          setSaveStatus('saved');
        } else if (!isCreatingOverviewRef.current) {
          isCreatingOverviewRef.current = true;
          const ref = await addDoc(collection(db, 'page_contents'), {
            ...payload,
            authorEmail: currentUser?.email || 'admin@sni.org.in',
            createdAt: serverTimestamp(),
          });
          setOverviewDoc({ id: ref.id, ...payload });
          lastSavedRef.current = snap;
          setSaveStatus('saved');
          isCreatingOverviewRef.current = false;
        }
      } catch (err) {
        console.warn('Category overview auto-save error:', err);
        isCreatingOverviewRef.current = false;
        setSaveStatus('idle');
      }
    }, 1400);

    return () => clearTimeout(timer);
  }, [
    loading,
    isAdmin,
    overviewDoc,
    pageTitleInput,
    pageDesc,
    pageIcon,
    coverUrl,
    docComments,
    categorySlug,
    overviewSlug,
    categoryTitle,
    userProfile?.displayName,
    currentUser?.displayName,
    currentUser?.email,
  ]);

  const visibleSubPages = (currentCategory.pages || []).filter(
    (sp) => !sp.parentPageSlug && isPagePermitted(categorySlug, sp.pageSlug)
  );

  if (!loading && !isAdmin && !isCategoryPermitted(categorySlug, currentCategory.pages)) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#191919] font-sans flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-[#202020] rounded-xl p-8 border border-[#E9E9E7] dark:border-white/[0.08] text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-lg bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center text-amber-600">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-[#37352F] dark:text-[#EDEDEC]">
            {isTelugu ? 'యాక్సెస్ పరిమితం చేయబడింది' : 'Access Restricted'}
          </h2>
          <p className="text-sm text-[#787774] leading-relaxed">
            {isTelugu
              ? 'ఈ వర్గాన్ని వీక్షించడానికి మీ పాత్రకు అనుమతి లేదు. దయచేసి నిర్వాహకుడిని సంప్రదించండి.'
              : 'You do not have permission to access this category under your assigned role.'}
          </p>
          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-2 rounded-md bg-[#2383E2] text-white font-medium text-sm hover:bg-[#1a73cc] transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isTelugu ? 'హోమ్‌కి తిరిగి వెళ్ళండి' : 'Return to Home'}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#191919] font-sans pb-20 text-[#37352F] dark:text-[#EDEDEC] selection:bg-[#2383E2]/20 transition-colors">
      {/* 1. Minimal Notion Subpage Navigation Bar */}
      <WATVSubNav categorySlug={categorySlug} activePageSlug="all" />

      {/* 2. Optional Cover Banner */}
      {(coverUrl || (isAdmin && showCoverPicker)) && (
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
          editable={isAdmin}
          hideEmptyTrigger={true}
          openPicker={showCoverPicker}
          onClosePicker={() => setShowCoverPicker(false)}
        />
      )}

      {/* 3. Main Notion Document + Database Sections Column */}
      <div className="w-full max-w-[820px] mx-auto px-4 sm:px-8 pt-6 space-y-8">
        {/* Top Notion Page Header, Properties, Discussions & Free Writing */}
        <div>
          <NotionToolbar
            key={`cat-tb-${editorKey}`}
            initialData={{ icon: pageIcon, title: pageTitleInput }}
            onTitleChange={setPageTitleInput}
            onIconChange={setPageIcon}
            pageTitle={categoryTitle}
            titlePlaceholder={categoryTitle || 'Workspace'}
            editable={isAdmin}
            authorName={
              userProfile?.displayName ||
              currentUser?.displayName ||
              currentUser?.email?.split('@')[0] ||
              'SNI Member'
            }
            projectTitle="SNI Workspace"
            docType={docType || 'Category Wiki'}
            onDocTypeChange={setDocType}
            onToggleCover={isAdmin ? () => setShowCoverPicker((v) => !v) : undefined}
            comments={docComments}
            onAddComment={(c) => setDocComments((prev) => [...prev, c])}
            rightActions={
              saveStatus === 'saving' || saveStatus === 'saved' ? (
                <span className="text-[12px] text-[#9B9A97]">
                  {saveStatus === 'saving' ? 'Saving...' : 'Saved'}
                </span>
              ) : null
            }
          />

          {(isAdmin || (pageDesc && pageDesc.replace(/<[^>]+>/g, '').trim())) && (
            <div className="px-6 md:px-12 pt-1 pb-2">
              <NotionEditor
                key={editorKey}
                initialContent={pageDesc}
                onChange={setPageDesc}
                editable={isAdmin}
                saveStatus={saveStatus}
              />
            </div>
          )}
        </div>

        {/* All Sections & Subpages in Notion Pastel Header + Inline Database Style */}
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center text-[#9B9A97]">
            <Loader2 className="w-6 h-6 animate-spin mb-2" />
            <p className="text-xs font-medium">Loading Notion databases...</p>
          </div>
        ) : visibleSubPages.length === 0 ? (
          <div className="py-10 text-center border-t border-[#E9E9E7] dark:border-white/[0.08] text-[#787774] space-y-3">
            <p className="text-sm font-medium">No pages in this section yet.</p>
          </div>
        ) : (
          <div className="space-y-8 pt-2">
            {visibleSubPages.map((subPage, idx) => {
              const subTitle = isTelugu ? subPage.titleTe : subPage.titleEn;
              const childSubpages = getSubpages
                ? getSubpages(categorySlug, subPage.pageSlug)
                : (currentCategory.pages || []).filter(
                    (p) => (p.parentPageSlug || '').toLowerCase() === (subPage.pageSlug || '').toLowerCase()
                  );
              const allDescendantSlugs = getDescendantSlugs(subPage.pageSlug);
              const descendantSet = new Set(allDescendantSlugs.map((s) => s.toLowerCase()));
              const allMatching = categoryContents.filter(
                (item) =>
                  (item.pageSlug && descendantSet.has(item.pageSlug.toLowerCase())) ||
                  (Array.isArray(item.targetPages) &&
                    item.targetPages.some((tp) => tp && descendantSet.has(tp.toLowerCase())))
              );
              const previewItems = allMatching.slice(0, 8);

              return (
                <NotionDatabaseSection
                  key={subPage.pageSlug}
                  title={subTitle}
                  sectionLink={`/page/${categorySlug}/${subPage.pageSlug}`}
                  dbLabel={subTitle}
                  items={previewItems}
                  totalCount={allMatching.length}
                  childSubpages={childSubpages}
                  categorySlug={categorySlug}
                  pageSlug={subPage.pageSlug}
                  colorIndex={idx}
                  isCollapsed={Boolean(collapsedSections[subPage.pageSlug])}
                  onToggleCollapse={() => toggleSection(subPage.pageSlug)}
                  isAdmin={isAdmin}
                  isTelugu={isTelugu}
                  onOpenItem={(item) =>
                    navigate(`/Home/${categorySlug || 'worship'}/${subPage.pageSlug}/${item.id}`)
                  }
                  onCreateItem={
                    isAdmin
                      ? () => navigate(`/page/${categorySlug}/${subPage.pageSlug}?new=true`)
                      : undefined
                  }
                  getText={getText}
                  limitHint={
                    allMatching.length > previewItems.length
                      ? `View all ${allMatching.length} pages →`
                      : null
                  }
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
