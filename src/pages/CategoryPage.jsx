import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import WATVSubNav from '../components/WATVSubNav';
import PhotoGalleryManager from '../components/PhotoGalleryManager';
import {
  ArrowLeft,
  Lock,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Plus,
  Play,
  FileText,
  Loader2,
  LayoutGrid,
  Table2,
} from 'lucide-react';

export default function CategoryPage() {
  const { categorySlug } = useParams();
  const { currentUser, userProfile, isCategoryPermitted, isPagePermitted } = useAuth();
  const { isTelugu, getText, getPlainDesc } = useLanguage();
  const navigate = useNavigate();

  const { portalStructure, allAvailablePages, getSubpages } = usePortal();
  const [categoryContents, setCategoryContents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [collapsedSections, setCollapsedSections] = useState({});
  const [catViewMode, setCatViewMode] = useState('gallery'); // 'gallery' | 'table'

  const getDescendantSlugs = (rootSlug) => {
    if (!rootSlug) return [];
    const pool = [...(allAvailablePages || []), ...(portalStructure.find((c) => c.categorySlug === categorySlug)?.pages || [])];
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

  const isAdmin =
    userProfile?.role === 'admin' ||
    currentUser?.email === 'surya11008@sni.org.in' ||
    currentUser?.email === 'admin@sni.org.in' ||
    currentUser?.email?.startsWith('surya');

  // If home category, redirect to root Welcome
  useEffect(() => {
    if (categorySlug === 'home') {
      navigate('/', { replace: true });
    }
  }, [categorySlug, navigate]);

  // Fetch all contents for this category (matching categorySlug or targetPages)
  useEffect(() => {
    let isMounted = true;
    async function fetchContents() {
      if (!categorySlug) return;
      setLoading(true);
      try {
        const snap = await getDocs(collection(db, 'page_contents'));
        const items = [];
        snap.forEach((d) => {
          items.push({ id: d.id, ...d.data() });
        });

        // Sort by date or createdAt desc
        items.sort((a, b) => {
          const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds || 0);
          const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds || 0);
          return timeB - timeA;
        });

        if (isMounted) {
          setCategoryContents(items);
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
  }, [categorySlug]);

  // Find the category object in structure
  const currentCategory = portalStructure.find(
    (c) => c.categorySlug === categorySlug
  ) || {
    categorySlug,
    titleEn: categorySlug?.toUpperCase(),
    titleTe: categorySlug,
    descriptionEn: 'Explore theological studies, broadcasts, and resources in this section.',
    descriptionTe: 'ఈ విభాగంలో సిద్ధాంత గ్రంథములు, ప్రసంగాలు మరియు సమాచారాన్ని పరిశీలించండి.',
    iconName: 'BookOpen',
    pages: [],
  };

  const categoryTitle = isTelugu ? currentCategory.titleTe : currentCategory.titleEn;

  // Filter ONLY root/parent pages on Category "All" view so subpages stay neatly organized in their parent's Overview folder
  const visibleSubPages = (currentCategory.pages || []).filter((sp) =>
    !sp.parentPageSlug && isPagePermitted(categorySlug, sp.pageSlug)
  );

  const areAllCollapsed =
    visibleSubPages.length > 0 && visibleSubPages.every((sp) => Boolean(collapsedSections[sp.pageSlug]));

  const toggleAllSections = () => {
    if (areAllCollapsed) {
      setCollapsedSections({});
    } else {
      const next = {};
      visibleSubPages.forEach((sp) => {
        next[sp.pageSlug] = true;
      });
      setCollapsedSections(next);
    }
  };

  if (!loading && !isAdmin && !isCategoryPermitted(categorySlug, currentCategory.pages)) {
    return (
      <div className="min-h-screen bg-slate-50 font-sans flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-xl text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800">
            {isTelugu ? 'యాక్సెస్ పరిమితం చేయబడింది' : 'Access Restricted'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isTelugu
              ? 'ఈ వర్గాన్ని వీక్షించడానికి మీ పాత్రకు అనుమతి లేదు. దయచేసి నిర్వాహకుడిని సంప్రదించండి.'
              : 'You do not have permission to access this category under your assigned role. Please contact the administrator if you require access.'}
          </p>
          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0F294A] text-white font-semibold text-sm hover:bg-[#1a3d68] transition shadow"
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
    <div className="bg-white font-sans pb-16 text-[#37352F] selection:bg-[#2383E2]/20">
      {/* 1. Minimal Notion Subpage Navigation Bar */}
      <WATVSubNav categorySlug={categorySlug} activePageSlug="all" />

      {/* Main Notion Workspace Container */}
      <div className="w-full max-w-[1080px] mx-auto px-4 sm:px-8 pt-7 pb-8 space-y-6">
        {/* Clean Notion Wiki Title & View Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E9E9E7]">
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#787774]">
              {isTelugu ? 'టీమ్‌స్పేస్ విభాగం' : 'Notion Wiki Section'}
            </div>
            <h1 className={`text-2xl sm:text-3xl font-bold text-[#37352F] tracking-tight ${isTelugu ? 'font-krishna' : ''}`}>
              {isTelugu ? currentCategory.titleTe || currentCategory.titleEn : currentCategory.titleEn}
            </h1>
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded-lg border border-[#E9E9E7] bg-[#FBFBFA] self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setCatViewMode('gallery')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition ${
                catViewMode === 'gallery'
                  ? 'bg-white text-[#37352F] shadow-2xs font-semibold'
                  : 'text-[#787774] hover:text-[#37352F]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Gallery</span>
            </button>
            <button
              type="button"
              onClick={() => setCatViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition ${
                catViewMode === 'table'
                  ? 'bg-white text-[#37352F] shadow-2xs font-semibold'
                  : 'text-[#787774] hover:text-[#37352F]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-slate-500 mb-3" />
            <p className="text-xs font-medium tracking-wide">Loading sections...</p>
          </div>
        ) : visibleSubPages.length === 0 ? (
          <div className="py-14 text-center border-t border-[#E9E9E7] text-[#787774] space-y-3">
            <p className="text-sm font-medium">No permitted sub-pages found in this category.</p>
            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#2383E2] hover:bg-[#0070D7] text-white text-xs font-semibold"
              >
                Add Sub-Page in Admin Panel
              </Link>
            )}
          </div>
        ) : catViewMode === 'table' ? (
          <div className="overflow-x-auto rounded-lg border border-[#E9E9E7] bg-white">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[#E9E9E7] bg-[#FBFBFA] text-xs font-medium text-[#787774]">
                  <th className="py-2.5 px-3 border-r border-[#E9E9E7] w-[42%]">Aa Section / Page</th>
                  <th className="py-2.5 px-3 border-r border-[#E9E9E7]">≡ Subpages</th>
                  <th className="py-2.5 px-3 border-r border-[#E9E9E7]">📄 Articles</th>
                  <th className="py-2.5 px-3 text-right w-20">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E9E7]">
                {visibleSubPages.map((subPage) => {
                  const subTitle = isTelugu ? subPage.titleTe : subPage.titleEn;
                  const childSubpages = getSubpages
                    ? getSubpages(categorySlug, subPage.pageSlug)
                    : (currentCategory.pages || []).filter(
                        (p) => (p.parentPageSlug || '').toLowerCase() === (subPage.pageSlug || '').toLowerCase()
                      );
                  const descSlugs = new Set(getDescendantSlugs(subPage.pageSlug).map((s) => s.toLowerCase()));
                  const matchingCount = categoryContents.filter(
                    (item) =>
                      (item.pageSlug && descSlugs.has(item.pageSlug.toLowerCase())) ||
                      (Array.isArray(item.targetPages) && item.targetPages.some((tp) => tp && descSlugs.has(tp.toLowerCase())))
                  ).length;
                  return (
                    <tr
                      key={subPage.pageSlug}
                      onClick={() => navigate(`/page/${categorySlug}/${subPage.pageSlug}`)}
                      className="group hover:bg-[rgba(55,53,47,0.04)] cursor-pointer transition"
                    >
                      <td className="py-2.5 px-3 border-r border-[#E9E9E7] font-semibold text-[#37352F]">
                        <div className="flex items-center gap-2">
                          <FileText className="w-3.5 h-3.5 text-[#787774] shrink-0" />
                          <span>{subTitle}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 border-r border-[#E9E9E7] text-xs text-[#787774]">
                        {childSubpages.length > 0 ? (
                          <div className="flex items-center gap-1 flex-wrap">
                            {childSubpages.slice(0, 4).map((cp) => (
                              <span key={cp.pageSlug} className="px-1.5 py-0.5 rounded bg-[rgba(55,53,47,0.06)] text-[#37352F] text-[11px]">
                                {cp.title || (isTelugu ? cp.titleTe : cp.titleEn)}
                              </span>
                            ))}
                            {childSubpages.length > 4 && (
                              <span className="text-[11px] text-[#9B9A97]">+{childSubpages.length - 4}</span>
                            )}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-3 border-r border-[#E9E9E7] text-xs font-medium text-[#37352F]">
                        {matchingCount}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <span className="inline-block px-2 py-0.5 rounded border border-[#E9E9E7] bg-white text-[10px] font-semibold text-[#787774] group-hover:text-[#37352F] group-hover:border-[#37352F]/30 transition">
                          Open ↗
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-8">
            {visibleSubPages.map((subPage, idx) => {
              const subTitle = isTelugu ? subPage.titleTe : subPage.titleEn;
              const childSubpages = getSubpages
                ? getSubpages(categorySlug, subPage.pageSlug)
                : (currentCategory.pages || []).filter(
                    (p) => (p.parentPageSlug || '').toLowerCase() === (subPage.pageSlug || '').toLowerCase()
                  );
              const nestedGrandchildren = childSubpages.flatMap((child) =>
                getSubpages
                  ? getSubpages(categorySlug, child.pageSlug)
                  : (currentCategory.pages || []).filter(
                      (p) => (p.parentPageSlug || '').toLowerCase() === (child.pageSlug || '').toLowerCase()
                    )
              );
              const allDescendantSlugs = getDescendantSlugs(subPage.pageSlug);
              const descendantSet = new Set(allDescendantSlugs.map((s) => s.toLowerCase()));
              const limitCount = idx === 0 ? 5 : 4;
              const subPageContents = categoryContents
                .filter(
                  (item) =>
                    (item.pageSlug && descendantSet.has(item.pageSlug.toLowerCase())) ||
                    (Array.isArray(item.targetPages) && item.targetPages.some((tp) => tp && descendantSet.has(tp.toLowerCase())))
                )
                .slice(0, limitCount);

              const isCollapsed = Boolean(collapsedSections[subPage.pageSlug]);
              const featuredTop = idx === 0 ? subPageContents.slice(0, 2) : [];
              const featuredBottom = idx === 0 ? subPageContents.slice(2, 5) : [];

              return (
                <section
                  key={subPage.pageSlug}
                  className={idx === 0 ? 'pt-2 pb-6' : 'border-t border-slate-200 pt-7 pb-4'}
                >
                  {/* Clean Editorial Section Heading Row with Collapse Toggle */}
                  <div className="flex items-center justify-between gap-4 mb-5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-3 flex-wrap">
                        <Link
                          to={`/page/${categorySlug}/${subPage.pageSlug}`}
                          className={`text-xl sm:text-[22px] font-bold text-slate-950 hover:text-[#0F294A] tracking-tight transition-colors ${
                            isTelugu ? 'font-telugu' : ''
                          }`}
                        >
                          {subTitle}
                        </Link>
                        {subPageContents.length > 0 && (
                          <Link
                            to={`/page/${categorySlug}/${subPage.pageSlug}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-900 transition"
                          >
                            <span>{isTelugu ? 'అన్నీ' : 'All'}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>

                      {childSubpages.length > 0 && !isCollapsed && (
                        <div className="flex items-center gap-x-4 gap-y-1 flex-wrap mt-1.5">
                          {childSubpages.slice(0, 8).map((child) => (
                            <Link
                              key={child.pageSlug}
                              to={`/page/${categorySlug}/${child.pageSlug}`}
                              className="text-xs font-medium text-slate-500 hover:text-slate-950 hover:underline transition"
                            >
                              {child.title || (isTelugu ? child.titleTe : child.titleEn)}
                            </Link>
                          ))}
                          {nestedGrandchildren.slice(0, 6).map((gc) => (
                            <Link
                              key={gc.pageSlug}
                              to={`/page/${categorySlug}/${gc.pageSlug}`}
                              className="text-xs font-medium text-slate-400 hover:text-slate-900 hover:underline transition"
                            >
                              {gc.title || (isTelugu ? gc.titleTe : gc.titleEn)}
                            </Link>
                          ))}
                          {childSubpages.length > 8 && (
                            <Link
                              to={`/page/${categorySlug}/${subPage.pageSlug}`}
                              className="text-xs font-semibold text-slate-600 hover:text-slate-950"
                            >
                              +{childSubpages.length - 8} more
                            </Link>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {idx === 0 && visibleSubPages.length > 1 && (
                        <button
                          type="button"
                          onClick={toggleAllSections}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-950 text-xs font-medium transition cursor-pointer"
                        >
                          {areAllCollapsed ? (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              <span>{isTelugu ? 'అన్నీ విస్తరించండి' : 'Expand all'}</span>
                            </>
                          ) : (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              <span>{isTelugu ? 'అన్నీ కుదించండి' : 'Collapse all'}</span>
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleSection(subPage.pageSlug)}
                        className="p-1.5 text-slate-500 hover:text-slate-950 rounded hover:bg-slate-100 transition cursor-pointer"
                        aria-label={isCollapsed ? 'Expand section' : 'Collapse section'}
                        title={isCollapsed ? 'Expand section' : 'Collapse section'}
                      >
                        {isCollapsed ? (
                          <ChevronDown className="w-5 h-5 stroke-[1.75]" />
                        ) : (
                          <ChevronUp className="w-5 h-5 stroke-[1.75]" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Section Content Body */}
                  {!isCollapsed && (
                    subPageContents.length === 0 ? (
                      childSubpages.length > 0 || nestedGrandchildren.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-1">
                          {[...childSubpages, ...nestedGrandchildren].map((nested) => (
                            <Link
                              key={nested.pageSlug}
                              to={`/page/${categorySlug}/${nested.pageSlug}`}
                              className="group p-4 rounded border border-slate-200 hover:border-slate-400 bg-white transition flex items-center justify-between gap-3"
                            >
                              <span className="text-sm font-semibold text-slate-900 group-hover:text-[#0F294A] truncate">
                                {nested.title || (isTelugu ? nested.titleTe : nested.titleEn)}
                              </span>
                              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-900 shrink-0" />
                            </Link>
                          ))}
                        </div>
                      ) : (
                        <div className="py-7 px-4 bg-slate-50/70 rounded text-center flex flex-col items-center justify-center gap-2">
                          <p className="text-xs text-slate-500">
                            No articles published in {subTitle} yet.
                          </p>
                          {isAdmin && (
                            <Link
                              to={`/page/${categorySlug}/${subPage.pageSlug}?new=true`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F294A] hover:underline"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Write Note</span>
                            </Link>
                          )}
                        </div>
                      )
                    ) : idx === 0 ? (
                      /* FIRST SECTION: WATV 2-Up + 3-Up Featured Editorial Grid */
                      <div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8">
                          {featuredTop.map((item) => {
                            const itemTitle = getText(item, 'title');
                            const itemDesc = getPlainDesc(item);

                            return (
                              <article
                                key={item.id}
                                onClick={() => navigate(`/Home/${categorySlug || 'worship'}/${subPage.pageSlug || item.pageSlug || 'content'}/${item.id}`)}
                                className="group cursor-pointer flex flex-col"
                              >
                                <div className="relative aspect-video w-full overflow-hidden rounded-sm bg-slate-100">
                                  {item.imageUrl ? (
                                    <img
                                      src={item.imageUrl}
                                      alt={itemTitle}
                                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500 ease-out"
                                      loading="lazy"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-slate-300">
                                      <FileText className="w-10 h-10 stroke-[1.25]" />
                                    </div>
                                  )}
                                  {item.videoUrl && (
                                    <div className="absolute bottom-2.5 right-2.5 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center">
                                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                                    </div>
                                  )}
                                </div>

                                <h3
                                  className={`mt-3.5 text-[18px] sm:text-[19px] font-bold text-slate-950 group-hover:text-[#0F294A] transition-colors leading-snug line-clamp-2 ${
                                    isTelugu ? 'font-telugu' : ''
                                  }`}
                                >
                                  {itemTitle}
                                </h3>

                                {itemDesc && (
                                  <p
                                    className={`mt-2 text-[13.5px] text-slate-500 leading-relaxed line-clamp-3 ${
                                      isTelugu ? 'font-telugu' : ''
                                    }`}
                                  >
                                    {itemDesc}
                                  </p>
                                )}
                              </article>
                            );
                          })}
                        </div>

                        {featuredBottom.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-7 gap-y-8 mt-9">
                            {featuredBottom.map((item) => {
                              const itemTitle = getText(item, 'title');
                              const itemDesc = getPlainDesc(item);

                              return (
                                <article
                                  key={item.id}
                                  onClick={() => navigate(`/Home/${categorySlug || 'worship'}/${subPage.pageSlug || item.pageSlug || 'content'}/${item.id}`)}
                                  className="group cursor-pointer flex flex-col"
                                >
                                  <div className="relative aspect-video w-full overflow-hidden rounded-sm bg-slate-100">
                                    {item.imageUrl ? (
                                      <img
                                        src={item.imageUrl}
                                        alt={itemTitle}
                                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500 ease-out"
                                        loading="lazy"
                                      />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-slate-300">
                                        <FileText className="w-8 h-8 stroke-[1.25]" />
                                      </div>
                                    )}
                                    {item.videoUrl && (
                                      <div className="absolute bottom-2 right-2 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center">
                                        <Play className="w-3 h-3 fill-current ml-0.5" />
                                      </div>
                                    )}
                                  </div>

                                  <h3
                                    className={`mt-3 text-[16px] font-bold text-slate-950 group-hover:text-[#0F294A] transition-colors leading-snug line-clamp-2 ${
                                      isTelugu ? 'font-telugu' : ''
                                    }`}
                                  >
                                    {itemTitle}
                                  </h3>

                                  {itemDesc && (
                                    <p
                                      className={`mt-1.5 text-[13px] text-slate-500 leading-relaxed line-clamp-3 ${
                                        isTelugu ? 'font-telugu' : ''
                                      }`}
                                    >
                                      {itemDesc}
                                    </p>
                                  )}
                                </article>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : (
                      /* SUBSEQUENT SECTIONS: Clean Horizontal Editorial Rows */
                      <div className="space-y-6">
                        {subPageContents.map((item) => {
                          const itemTitle = getText(item, 'title');
                          const itemDesc = getPlainDesc(item);

                          return (
                            <article
                              key={item.id}
                              onClick={() => navigate(`/Home/${categorySlug || 'worship'}/${subPage.pageSlug || item.pageSlug || 'content'}/${item.id}`)}
                              className="group flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-7 cursor-pointer"
                            >
                              <div className="relative w-full sm:w-64 md:w-[272px] aspect-video overflow-hidden rounded-sm shrink-0 bg-slate-100">
                                {item.imageUrl ? (
                                  <img
                                    src={item.imageUrl}
                                    alt={itemTitle}
                                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500 ease-out"
                                    loading="lazy"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-slate-300">
                                    <FileText className="w-8 h-8 stroke-[1.25]" />
                                  </div>
                                )}
                                {item.videoUrl && (
                                  <div className="absolute bottom-2 right-2 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center">
                                    <Play className="w-3 h-3 fill-current ml-0.5" />
                                  </div>
                                )}
                              </div>

                              <div className="flex-1 min-w-0">
                                <h3
                                  className={`text-[17px] sm:text-[18px] font-bold text-slate-950 group-hover:text-[#0F294A] transition-colors leading-snug line-clamp-2 ${
                                    isTelugu ? 'font-telugu' : ''
                                  }`}
                                >
                                  {itemTitle}
                                </h3>

                                {itemDesc && (
                                  <p
                                    className={`mt-2 text-[13.5px] text-slate-500 leading-relaxed line-clamp-3 ${
                                      isTelugu ? 'font-telugu' : ''
                                    }`}
                                  >
                                    {itemDesc}
                                  </p>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )
                  )}
                </section>
              );
            })}
          </div>
        )}

        {/* Dedicated Photo Gallery for Category */}
        <div className="mt-12 pt-8 border-t border-slate-200">
          <PhotoGalleryManager
            targetPage={`category_${categorySlug}`}
            sectionTitleEn={`${categoryTitle} Highlights & Photos`}
            sectionTitleTe={`${categoryTitle} ఛాయాచిత్రాలు`}
          />
        </div>
      </div>
    </div>
  );
}
