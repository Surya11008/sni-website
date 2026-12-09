import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import PortalIcon from './PortalIcon';
import { ArrowRight, ChevronRight, CircleArrowRight, Layers } from 'lucide-react';

// Curated high-clarity editorial visuals and restrained light-mode accents per category
const CATEGORY_THEMES = {
  worship: {
    image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=85',
    accentColor: '#1E6B7B',
    softBg: 'bg-sky-50/80',
    tagText: 'text-[#1E6B7B]',
    eyebrow: 'SACRED SERVICE',
  },
  'bible-truth': {
    image: 'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=1200&q=85',
    accentColor: '#9A6B16',
    softBg: 'bg-amber-50/80',
    tagText: 'text-[#9A6B16]',
    eyebrow: 'SCRIPTURE & DOCTRINE',
  },
  family: {
    image: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=85',
    accentColor: '#9D4E63',
    softBg: 'bg-rose-50/70',
    tagText: 'text-[#9D4E63]',
    eyebrow: 'FELLOWSHIP & CARE',
  },
  grow: {
    image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=85',
    accentColor: '#2F6F4E',
    softBg: 'bg-emerald-50/70',
    tagText: 'text-[#2F6F4E]',
    eyebrow: 'LEARNING & STUDY',
  },
  'go-come': {
    image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85',
    accentColor: '#1E5B8A',
    softBg: 'bg-blue-50/70',
    tagText: 'text-[#1E5B8A]',
    eyebrow: 'GLOBAL MISSION',
  },
  program: {
    image: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=85',
    accentColor: '#9A6B16',
    softBg: 'bg-amber-50/80',
    tagText: 'text-[#9A6B16]',
    eyebrow: 'TRACKERS & DIARY',
  },
  home: {
    image: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1200&q=85',
    accentColor: '#0F294A',
    softBg: 'bg-slate-100/90',
    tagText: 'text-[#0F294A]',
    eyebrow: 'CENTRAL HUB',
  },
  more: {
    image: 'https://images.unsplash.com/photo-1458668383970-8ddd3927deed?auto=format&fit=crop&w=1200&q=85',
    accentColor: '#475569',
    softBg: 'bg-slate-100/90',
    tagText: 'text-[#334155]',
    eyebrow: 'ARCHIVES & TOOLS',
  },
};

const DEFAULT_THEME = {
  image: 'https://images.unsplash.com/photo-1476611338391-6f395a0ebc7b?auto=format&fit=crop&w=1200&q=85',
  accentColor: '#0F294A',
  softBg: 'bg-slate-100/80',
  tagText: 'text-[#0F294A]',
  eyebrow: 'PORTAL SECTION',
};

const PRIORITY_SLUGS = [
  'worship',
  'bible-truth',
  'family',
  'grow',
  'go-come',
  'program',
  'home',
  'more',
];

export default function HomeCategoryCards() {
  const { portalStructure } = usePortal();
  const { isCategoryPermitted, isPagePermitted } = useAuth();
  const { isTelugu } = useLanguage();
  const navigate = useNavigate();

  const permitted = (portalStructure || []).filter(isCategoryPermitted);
  if (permitted.length === 0) return null;

  // Order categories so Worship, Truth, Family anchor the Hero-Overlapping Trio
  const ordered = [...permitted].sort((a, b) => {
    const idxA = PRIORITY_SLUGS.indexOf((a.categorySlug || '').toLowerCase());
    const idxB = PRIORITY_SLUGS.indexOf((b.categorySlug || '').toLowerCase());
    const rankA = idxA === -1 ? 99 : idxA;
    const rankB = idxB === -1 ? 99 : idxB;
    return rankA - rankB;
  });

  const enrichCategory = (cat) => {
    const slug = (cat.categorySlug || '').toLowerCase();
    const theme = CATEGORY_THEMES[slug] || DEFAULT_THEME;
    const rootPages = (cat.pages || []).filter(
      (p) => !p.parentPageSlug && (typeof isPagePermitted === 'function' ? isPagePermitted(cat.categorySlug, p) : true)
    );
    const title = isTelugu ? cat.titleTe || cat.titleEn : cat.titleEn || cat.titleTe;
    const desc = isTelugu ? cat.descriptionTe || cat.descriptionEn : cat.descriptionEn || cat.descriptionTe;
    const targetUrl =
      slug === 'home'
        ? rootPages[0]
          ? `/page/home/${rootPages[0].pageSlug}`
          : '/'
        : `/category/${cat.categorySlug}`;

    return {
      ...cat,
      slug,
      theme,
      rootPages,
      title,
      desc: desc || (isTelugu ? 'ఈ విభాగంలోని వనరులు మరియు అప్‌డేట్‌లను చూడండి.' : 'Explore curated resources, guides, and updates in this section.'),
      targetUrl,
    };
  };

  const enriched = ordered.map(enrichCategory);
  const trioCards = enriched.slice(0, 3);
  const stackedCards = enriched.slice(3, 6);
  const specCards = enriched.slice(6);

  return (
    <div
      id="portal-cards"
      className="relative pt-10 sm:pt-14 pb-12"
      style={{
        backgroundColor: '#F5F6F8',
        backgroundImage:
          'radial-gradient(rgba(15, 41, 74, 0.035) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }}
    >
      {/* ================================================================ */}
      {/* 1. FEATURED 3-CARD EDITORIAL SHOWCASE TRIO                       */}
      {/* ================================================================ */}
      <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 relative z-10">
        <div
          className={`grid grid-cols-1 ${
            trioCards.length === 1
              ? 'max-w-md mx-auto'
              : trioCards.length === 2
              ? 'md:grid-cols-2 max-w-4xl mx-auto gap-5'
              : 'md:grid-cols-3 gap-5 md:gap-0 items-stretch'
          }`}
        >
          {trioCards.map((cat, idx) => {
            const isCenterFeatured = trioCards.length === 3 && idx === 1;

            return (
              <article
                key={cat.categorySlug}
                onClick={() => navigate(cat.targetUrl)}
                className={`group relative bg-white border border-slate-200/90 flex flex-col justify-between cursor-pointer transition-all duration-300 ${
                  isCenterFeatured
                    ? 'md:-my-4 md:z-20 shadow-[0_18px_45px_rgba(15,41,74,0.14)] hover:shadow-[0_24px_55px_rgba(15,41,74,0.18)] md:scale-[1.02]'
                    : 'z-10 shadow-[0_10px_28px_rgba(15,41,74,0.08)] hover:shadow-[0_16px_38px_rgba(15,41,74,0.13)] hover:-translate-y-1'
                }`}
                style={{
                  borderRadius: '3px',
                  borderBottom: `3px solid ${cat.theme.accentColor}`,
                }}
              >
                <div>
                  {/* Full-bleed edge-to-edge top cover photo */}
                  <div className="relative h-44 sm:h-48 w-full overflow-hidden bg-slate-100">
                    <img
                      src={cat.theme.image}
                      alt={cat.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent" />

                    {/* Top-left subtle icon pill */}
                    <div className="absolute top-3 left-3 w-8 h-8 rounded-sm bg-white/95 backdrop-blur-xs shadow-xs flex items-center justify-center border border-white/60">
                      <PortalIcon
                        name={cat.iconName || 'Folder'}
                        className="w-4 h-4"
                        style={{ color: cat.theme.accentColor }}
                      />
                    </div>

                    {isCenterFeatured && (
                      <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-[#0F294A] text-white text-[9.5px] font-bold uppercase tracking-[0.12em] shadow-sm">
                        Core Study
                      </span>
                    )}
                  </div>

                  {/* Card Body */}
                  <div className="px-6 pt-6 pb-4 text-center space-y-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                      {cat.theme.eyebrow}
                    </div>

                    <h3
                      className={`text-xl sm:text-2xl font-black tracking-tight uppercase group-hover:opacity-85 transition-opacity ${
                        isTelugu ? 'font-telugu normal-case' : 'font-sans'
                      }`}
                      style={{ color: cat.theme.accentColor }}
                    >
                      {cat.title}
                    </h3>

                    <p
                      className={`text-xs text-slate-600 leading-relaxed line-clamp-2 max-w-xs mx-auto ${
                        isTelugu ? 'font-telugu' : ''
                      }`}
                    >
                      {cat.desc}
                    </p>

                    {/* Quick Subpage Chips */}
                    {cat.rootPages.length > 0 && (
                      <div
                        className="pt-2 flex flex-wrap items-center justify-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {cat.rootPages.slice(0, 4).map((sp) => (
                          <Link
                            key={sp.pageSlug}
                            to={`/page/${cat.categorySlug}/${sp.pageSlug}`}
                            className="px-2 py-0.5 rounded-sm bg-slate-50 hover:bg-[#0F294A] text-slate-700 hover:text-white border border-slate-200 hover:border-[#0F294A] text-[10.5px] font-semibold transition-colors"
                          >
                            {isTelugu ? sp.titleTe || sp.titleEn : sp.titleEn || sp.titleTe}
                          </Link>
                        ))}
                        {cat.rootPages.length > 4 && (
                          <span className="text-[10px] font-bold text-slate-400 px-1">
                            +{cat.rootPages.length - 4}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* 2-Column Metadata Footer */}
                <div className="px-6 py-3.5 mt-2 border-t border-slate-100 grid grid-cols-2 items-center text-center divide-x divide-slate-200 bg-slate-50/40">
                  <div className="pr-2">
                    <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">
                      {isTelugu ? 'విభాగాలు' : 'SECTIONS'}
                    </div>
                    <div className="text-xs font-extrabold text-[#0F294A] mt-0.5">
                      {cat.rootPages.length} {cat.rootPages.length === 1 ? 'Page' : 'Pages'}
                    </div>
                  </div>
                  <div className="pl-2 flex items-center justify-center">
                    <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-[#0F294A] group-hover:text-[#9A6B16] transition-colors">
                      <span>{isTelugu ? 'తెరవండి' : 'Explore'}</span>
                      <CircleArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>

                {/* Downward Chevron Notch on Center Featured Card */}
                {isCenterFeatured && (
                  <div
                    className="hidden md:block absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-4 h-4 bg-white rotate-45"
                    style={{
                      borderRight: `3px solid ${cat.theme.accentColor}`,
                      borderBottom: `3px solid ${cat.theme.accentColor}`,
                    }}
                  />
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* ================================================================ */}
      {/* 2. PHOTO-BACKED FLOATING STACKED PANEL (Pinterest Pattern #3)    */}
      {/* ================================================================ */}
      {stackedCards.length > 0 && (
        <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 mt-14 sm:mt-16">
          <div className="relative overflow-hidden rounded-sm shadow-[0_18px_44px_rgba(15,41,74,0.12)] border border-slate-200/80 min-h-[420px] flex flex-col lg:flex-row">
            {/* Full-bleed atmospheric backdrop photo */}
            <img
              src="https://images.unsplash.com/photo-1501854140801-50d01698950b?auto=format&fit=crop&w=1800&q=85"
              alt="SNI Portal Ecosystem"
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0F294A]/85 via-[#0F294A]/55 to-[#0F294A]/35" />

            {/* Left Atmospheric Header Column */}
            <div className="relative z-10 lg:w-[36%] p-7 sm:p-10 flex flex-col justify-between text-white">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#F4B942]">
                  <Layers className="w-3.5 h-3.5" />
                  <span>{isTelugu ? 'పోర్టల్ విభాగాలు' : 'PORTAL DIRECTORY'}</span>
                </div>
                <h2
                  className={`text-3xl sm:text-4xl font-black tracking-tight uppercase leading-none ${
                    isTelugu ? 'font-telugu normal-case' : ''
                  }`}
                >
                  {isTelugu ? 'వృద్ధి & సేవ' : 'GROW & SERVE'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed pt-2 max-w-xs">
                  {isTelugu
                    ? 'బైబిల్ క్విజ్, సువార్త ప్రసారాలు, నక్షత్రాల కార్యక్రమం మరియు డైరీ సేవలను ఇక్కడి నుండి నేరుగా తెరవండి.'
                    : 'Interactive study hubs, global mission media, and daily spiritual trackers in one unified stream.'}
                </p>
              </div>

              <div className="hidden lg:block pt-8">
                <div className="text-[10px] uppercase tracking-[0.16em] text-white/70 font-bold">
                  {stackedCards.length} Featured Divisions
                </div>
              </div>
            </div>

            {/* Right Floating Unified White Stacked Panel */}
            <div className="relative z-10 lg:w-[64%] p-4 sm:p-6 lg:py-6 lg:pr-6 lg:pl-0 flex items-center">
              <div className="w-full bg-white rounded-sm shadow-[0_20px_48px_rgba(15,41,74,0.22)] border border-slate-200/90 divide-y divide-slate-200 overflow-hidden">
                {stackedCards.map((cat, idx) => {
                  const isExpanded = idx === 0;

                  return (
                    <div
                      key={cat.categorySlug}
                      onClick={() => navigate(cat.targetUrl)}
                      className="group relative flex flex-col sm:flex-row gap-4 sm:gap-5 p-5 sm:p-6 hover:bg-slate-50/70 transition-colors cursor-pointer"
                      style={{
                        borderRight: `3px solid ${cat.theme.accentColor}`,
                      }}
                    >
                      {/* Flush Right-Edge Count Tag */}
                      <span
                        className="absolute top-4 right-0 px-2.5 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider shadow-xs"
                        style={{ backgroundColor: cat.theme.accentColor }}
                      >
                        {cat.rootPages.length} {cat.rootPages.length === 1 ? 'Page' : 'Pages'}
                      </span>

                      {/* Left Thumbnail */}
                      <div
                        className={`shrink-0 overflow-hidden bg-slate-100 border border-slate-200/80 ${
                          isExpanded
                            ? 'w-full sm:w-44 h-44 sm:h-48'
                            : 'w-full sm:w-44 h-28'
                        }`}
                        style={{ borderRadius: '2px' }}
                      >
                        <img
                          src={cat.theme.image}
                          alt={cat.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>

                      {/* Right Content */}
                      <div className="flex-1 min-w-0 pr-14 flex flex-col justify-between space-y-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <PortalIcon
                              name={cat.iconName || 'Folder'}
                              className="w-4 h-4 shrink-0"
                              style={{ color: cat.theme.accentColor }}
                            />
                            <h3
                              className={`text-lg sm:text-xl font-black text-[#0F294A] group-hover:text-[#9A6B16] transition-colors tracking-tight ${
                                isTelugu ? 'font-telugu' : ''
                              }`}
                            >
                              {cat.title}
                            </h3>
                          </div>

                          {/* Condensed Pipe-Separated Subpage Preview */}
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-bold uppercase tracking-[0.09em] text-slate-400 mt-1">
                            <span>{cat.theme.eyebrow}</span>
                            {cat.rootPages.length > 0 && (
                              <>
                                <span className="text-slate-300">|</span>
                                <span style={{ color: cat.theme.accentColor }}>
                                  {cat.rootPages.length} SUBPAGES
                                </span>
                              </>
                            )}
                          </div>

                          <p
                            className={`text-xs text-slate-600 leading-relaxed mt-2 ${
                              isExpanded ? 'line-clamp-3' : 'line-clamp-2'
                            } ${isTelugu ? 'font-telugu' : ''}`}
                          >
                            {cat.desc}
                          </p>

                          {/* Direct Subpage Links */}
                          {cat.rootPages.length > 0 && (
                            <div
                              className="flex flex-wrap gap-1.5 mt-2.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {cat.rootPages.slice(0, isExpanded ? 6 : 4).map((sp) => (
                                <Link
                                  key={sp.pageSlug}
                                  to={`/page/${cat.categorySlug}/${sp.pageSlug}`}
                                  className="px-2 py-0.5 rounded-sm bg-slate-100 hover:bg-[#0F294A] text-slate-700 hover:text-white text-[10.5px] font-semibold transition-colors"
                                >
                                  {isTelugu ? sp.titleTe || sp.titleEn : sp.titleEn || sp.titleTe}
                                </Link>
                              ))}
                              {cat.rootPages.length > (isExpanded ? 6 : 4) && (
                                <span className="px-1.5 py-0.5 text-[10px] font-bold text-slate-400">
                                  +{cat.rootPages.length - (isExpanded ? 6 : 4)} more
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="pt-1">
                          {isExpanded ? (
                            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#0F294A] group-hover:bg-[#173B6B] text-white text-[11px] font-bold uppercase tracking-wider transition-colors shadow-xs">
                              <CircleArrowRight className="w-3.5 h-3.5 text-[#F4B942]" />
                              <span>{isTelugu ? `${cat.title} తెరవండి` : `Explore ${cat.title}`}</span>
                            </span>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] group-hover:underline"
                              style={{ color: cat.theme.accentColor }}
                            >
                              <CircleArrowRight className="w-3.5 h-3.5" />
                              <span>{isTelugu ? `${cat.title} చూడండి` : `View ${cat.title}`}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* 3. SEGMENTED SPEC CARDS (Home Updates & More / Remaining)        */}
      {/* ================================================================ */}
      {specCards.length > 0 && (
        <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 mt-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {specCards.map((cat) => (
              <article
                key={cat.categorySlug}
                onClick={() => navigate(cat.targetUrl)}
                className="group bg-white rounded-sm border border-slate-200/90 shadow-[0_8px_24px_rgba(15,41,74,0.06)] hover:shadow-[0_14px_34px_rgba(15,41,74,0.11)] transition-all duration-300 overflow-hidden flex flex-col sm:flex-row cursor-pointer"
                style={{
                  borderBottom: `3px solid ${cat.theme.accentColor}`,
                }}
              >
                {/* Left Gallery-Matted Print Thumbnail */}
                <div className="sm:w-44 shrink-0 p-3 bg-slate-50/70 border-b sm:border-b-0 sm:border-r border-slate-200/80 flex items-center justify-center">
                  <div className="w-full h-36 sm:h-full bg-white p-1.5 shadow-sm border border-slate-200/80">
                    <img
                      src={cat.theme.image}
                      alt={cat.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                </div>

                {/* Right Editorial Content + Segmented Spec Strip */}
                <div className="flex-1 p-5 sm:p-6 flex flex-col justify-between space-y-4 min-w-0">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">
                        {cat.theme.eyebrow}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#9A6B16] bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/80">
                        {cat.rootPages.length} Sections
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <PortalIcon
                        name={cat.iconName || 'Folder'}
                        className="w-5 h-5 shrink-0"
                        style={{ color: cat.theme.accentColor }}
                      />
                      <h3
                        className={`text-xl font-black text-[#0F294A] group-hover:text-[#9A6B16] transition-colors tracking-tight ${
                          isTelugu ? 'font-telugu' : ''
                        }`}
                      >
                        {cat.title}
                      </h3>
                    </div>

                    <p
                      className={`text-xs text-slate-600 leading-relaxed line-clamp-2 ${
                        isTelugu ? 'font-telugu' : ''
                      }`}
                    >
                      {cat.desc}
                    </p>
                  </div>

                  {/* Segmented Horizontal Subpage Strip (Pinterest Spec Bar Style) */}
                  {cat.rootPages.length > 0 && (
                    <div
                      className="grid grid-cols-2 sm:grid-cols-3 border border-slate-200 divide-x divide-y sm:divide-y-0 divide-slate-200 rounded-xs overflow-hidden"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {cat.rootPages.slice(0, 3).map((sp, sIdx) => (
                        <Link
                          key={sp.pageSlug}
                          to={`/page/${cat.categorySlug}/${sp.pageSlug}`}
                          className={`p-2.5 flex flex-col justify-between transition-colors ${
                            sIdx === 0
                              ? `${cat.theme.softBg} hover:bg-amber-100/70`
                              : 'bg-white hover:bg-slate-50'
                          }`}
                        >
                          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                            <span>0{sIdx + 1}</span>
                            <ChevronRight className="w-2.5 h-2.5 text-slate-400" />
                          </span>
                          <span
                            className={`text-xs font-extrabold text-[#0F294A] truncate mt-1 ${
                              isTelugu ? 'font-telugu' : ''
                            }`}
                          >
                            {isTelugu ? sp.titleTe || sp.titleEn : sp.titleEn || sp.titleTe}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* Split Action Footer */}
                  <div className="flex items-center justify-between pt-1">
                    <div className="inline-flex rounded-sm overflow-hidden border border-[#0F294A] shadow-2xs">
                      <span className="px-3 py-1.5 bg-slate-100 text-[#0F294A] text-[11px] font-extrabold">
                        {cat.rootPages.length} Pages
                      </span>
                      <span className="px-3.5 py-1.5 bg-[#0F294A] group-hover:bg-[#173B6B] text-white text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors">
                        <span>{isTelugu ? 'తెరవండి' : 'Open'}</span>
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
