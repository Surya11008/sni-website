import { useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import PortalIcon from './PortalIcon';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Globe,
  ShieldCheck,
  Star,
  ThumbsUp,
  Video,
} from 'lucide-react';

// High-clarity natural photography matched cleanly per SNI portal category
const CATEGORY_THEMES = {
  worship: {
    image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=85',
    eyebrow: 'SACRED SERVICE',
  },
  'bible-truth': {
    image: 'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=1200&q=85',
    eyebrow: 'SCRIPTURE & DOCTRINE',
  },
  family: {
    image: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=85',
    eyebrow: 'FELLOWSHIP & CARE',
  },
  grow: {
    image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=85',
    eyebrow: 'LEARNING & STUDY',
  },
  'go-come': {
    image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85',
    eyebrow: 'GLOBAL MISSION',
  },
  program: {
    image: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=85',
    eyebrow: 'TRACKERS & DIARY',
  },
  home: {
    image: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1200&q=85',
    eyebrow: 'CENTRAL HUB',
  },
  more: {
    image: 'https://images.unsplash.com/photo-1458668383970-8ddd3927deed?auto=format&fit=crop&w=1200&q=85',
    eyebrow: 'ARCHIVES & TOOLS',
  },
};

const DEFAULT_THEME = {
  image: 'https://images.unsplash.com/photo-1476611338391-6f395a0ebc7b?auto=format&fit=crop&w=1200&q=85',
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

export default function HomeCategoryCards({ recentUpdates = [] }) {
  const { portalStructure } = usePortal();
  const { isCategoryPermitted, isPagePermitted } = useAuth();
  const { isTelugu } = useLanguage();
  const navigate = useNavigate();
  const carouselRef = useRef(null);

  const permitted = (portalStructure || []).filter(isCategoryPermitted);
  if (permitted.length === 0) return null;

  const ordered = [...permitted].sort((a, b) => {
    const idxA = PRIORITY_SLUGS.indexOf((a.categorySlug || '').toLowerCase());
    const idxB = PRIORITY_SLUGS.indexOf((b.categorySlug || '').toLowerCase());
    const rankA = idxA === -1 ? 99 : idxA;
    const rankB = idxB === -1 ? 99 : idxB;
    return rankA - rankB;
  });

  const enriched = ordered.map((cat) => {
    const slug = (cat.categorySlug || '').toLowerCase();
    const theme = CATEGORY_THEMES[slug] || DEFAULT_THEME;
    const rootPages = (cat.pages || []).filter(
      (p) =>
        !p.parentPageSlug &&
        (typeof isPagePermitted === 'function' ? isPagePermitted(cat.categorySlug, p) : true)
    );
    const title = isTelugu ? cat.titleTe || cat.titleEn : cat.titleEn || cat.titleTe;
    const desc = isTelugu
      ? cat.descriptionTe || cat.descriptionEn
      : cat.descriptionEn || cat.descriptionTe;
    const targetUrl =
      slug === 'home'
        ? rootPages[0]
          ? `/page/home/${rootPages[0].pageSlug}`
          : '/page/home/new-updates'
        : `/category/${cat.categorySlug}`;

    return {
      ...cat,
      slug,
      theme,
      rootPages,
      title,
      desc:
        desc ||
        (isTelugu
          ? 'ఈ విభాగంలోని వనరులు మరియు అప్‌డేట్‌లను చూడండి.'
          : 'Explore curated resources, study notes, and updates in this section.'),
      targetUrl,
    };
  });

  const scrollCarousel = (dir) => {
    const el = carouselRef.current;
    if (!el) return;
    const step = Math.max(320, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const featuredUpdate = recentUpdates[0];

  return (
    <div id="portal-cards" className="bg-white font-sans text-[#111811]">
      {/* ================================================================ */}
      {/* 1. ABOUT SNI ASYMMETRIC SPLIT SECTION (Pinterest Reference)      */}
      {/* ================================================================ */}
      <section className="w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
          {/* Left Photo + Social / Portal Links */}
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] uppercase text-[#5A635A]">
              <span className="w-2 h-2 rounded-full bg-[#3A8E24] shrink-0" />
              <span>{isTelugu ? 'SNI గురించి' : 'ABOUT SNI PORTAL'}</span>
            </div>

            <div className="rounded-2xl overflow-hidden shadow-md bg-slate-100 aspect-[16/10] sm:aspect-[16/11]">
              <img
                src="https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=1200&q=85"
                alt="Scripture study and sacred sanctuary resources"
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>

            {/* Compact Dark Circular Shortcut Icons (Matching Pin Instagram/LinkedIn/X row) */}
            <div className="flex items-center gap-2.5 pt-1">
              <Link
                to="/category/worship"
                title="Worship Resources"
                className="w-8 h-8 rounded-lg bg-[#162A13] hover:bg-[#C3EA4B] text-white hover:text-[#162A13] flex items-center justify-center transition shadow-xs"
              >
                <BookOpen className="w-4 h-4" />
              </Link>
              <a
                href="/videos.html"
                title="Videos Library"
                className="w-8 h-8 rounded-lg bg-[#162A13] hover:bg-[#C3EA4B] text-white hover:text-[#162A13] flex items-center justify-center transition shadow-xs"
              >
                <Video className="w-4 h-4" />
              </a>
              <a
                href="/gospel-diary"
                title="Gospel Diary"
                className="w-8 h-8 rounded-lg bg-[#162A13] hover:bg-[#C3EA4B] text-white hover:text-[#162A13] flex items-center justify-center transition shadow-xs"
              >
                <Globe className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Right Large Editorial Statement & Lime Pill CTA */}
          <div className="lg:col-span-7 lg:pt-8 space-y-7">
            <h2
              className={`text-2xl sm:text-3xl lg:text-[34px] font-medium text-[#111811] leading-[1.32] tracking-tight ${
                isTelugu ? 'font-telugu' : ''
              }`}
            >
              {isTelugu ? (
                <>
                  SNI పోర్టల్ ఒక స్పష్టమైన లక్ష్యంతో ప్రారంభించబడింది: ఆరాధనా క్రమాలు, బైబిల్ సత్య గ్రంథాలు మరియు సంఘ సేవలన్నింటినీ ప్రతి విశ్వాసి కోసం ఒకే చోట{' '}
                  <span className="font-serif italic text-[#2F6818]">సులభంగా అందుబాటులో ఉంచడం.</span>
                </>
              ) : (
                <>
                  SNI started with a simple goal: give believers and ministry teams a single unified home for worship, scripture truth, and fellowship updates. Across every season,{' '}
                  <span className="font-serif italic text-[#2F6818]">every resource lives together seamlessly.</span>
                </>
              )}
            </h2>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <button
                type="button"
                onClick={() => scrollToSection('our-sections')}
                className="inline-flex items-center gap-3 pl-5 pr-1.5 py-1.5 rounded-full bg-[#C3EA4B] hover:bg-[#b5df35] text-[#162A13] font-bold text-xs sm:text-[13px] transition shadow-sm cursor-pointer group"
              >
                <span>{isTelugu ? 'విభాగాలు చూడండి' : 'Explore Sections'}</span>
                <span className="w-7 h-7 rounded-full bg-[#162A13] text-[#C3EA4B] flex items-center justify-center group-hover:scale-105 transition-transform">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <Link
                to="/category/worship"
                className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-bold text-[#162A13] underline underline-offset-4 decoration-[#162A13]/40 hover:decoration-[#162A13] transition"
              >
                <span>{isTelugu ? 'ఆరాధన విభాగానికి వెళ్ళండి' : 'Open Worship Portal'}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 2. OUR SECTIONS CAROUSEL (Matches LawnBuster "OUR SERVICES")     */}
      {/* ================================================================ */}
      <section id="our-sections" className="bg-white pt-6 pb-16 sm:pb-20 overflow-hidden">
        <div className="w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10">
          {/* Header Row */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-9">
            <div className="space-y-2.5 max-w-xl">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] uppercase text-[#5A635A]">
                <span className="w-2 h-2 rounded-full bg-[#3A8E24]" />
                <span>{isTelugu ? 'మా విభాగాలు' : 'OUR SECTIONS'}</span>
              </div>
              <h2
                className={`text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[#111811] leading-[1.12] tracking-tight ${
                  isTelugu ? 'font-krishna' : ''
                }`}
              >
                {isTelugu ? (
                  <>
                    ఆత్మీయ ఎదుగుదలకు అవసరమైన{' '}
                    <span className="font-serif italic font-normal text-[#2D4A22]">అన్ని వనరులు</span>
                  </>
                ) : (
                  <>
                    Everything your{' '}
                    <span className="font-serif italic font-normal text-[#2D4A22]">
                      faith journey needs
                    </span>
                  </>
                )}
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-5 max-w-md">
              <p className={`text-xs sm:text-[13px] text-[#5A635A] leading-relaxed ${isTelugu ? 'font-telugu' : ''}`}>
                {isTelugu
                  ? 'ఆరాధన, బైబిల్ సత్యం, కుటుంబ సహవాసం మరియు సేవా కార్యక్రమాలు ఒకే వేదికపై.'
                  : 'We organize the complete ministry experience across worship, doctrine, family fellowship, and outreach — zero clutter.'}
              </p>

              {/* Circular Carousel Controls (< outlined white, > dark forest green) */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollCarousel(-1)}
                  aria-label="Previous sections"
                  className="w-10 h-10 rounded-full border border-slate-300 bg-white hover:border-[#162A13] text-[#162A13] flex items-center justify-center transition cursor-pointer shadow-2xs"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel(1)}
                  aria-label="Next sections"
                  className="w-10 h-10 rounded-full bg-[#162A13] hover:bg-[#23411F] text-white flex items-center justify-center transition cursor-pointer shadow-sm"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Horizontal Scroll Carousel of Rounded Photo Cards */}
          <div
            ref={carouselRef}
            className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory scroll-smooth no-scrollbar"
            style={{ scrollbarWidth: 'none' }}
          >
            {enriched.map((cat) => (
              <div
                key={cat.categorySlug}
                onClick={() => navigate(cat.targetUrl)}
                className="group relative flex-none w-[285px] sm:w-[325px] lg:w-[355px] h-[390px] sm:h-[420px] rounded-[26px] overflow-hidden snap-start cursor-pointer bg-[#162A13] shadow-md hover:shadow-xl transition-all duration-500"
              >
                <img
                  src={cat.theme.image}
                  alt={cat.title}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D1A0B]/95 via-[#162A13]/35 to-black/20" />

                {/* Top Row: Translucent Category Pill + White Circular Icon Badge */}
                <div className="relative z-10 p-5 flex items-start justify-between gap-3">
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-black/35 backdrop-blur-md border border-white/25 text-[11px] font-semibold text-white">
                    {cat.rootPages.length > 0
                      ? `${cat.rootPages.length} Sections`
                      : cat.theme.eyebrow}
                  </span>

                  <span className="w-10 h-10 rounded-full bg-white text-[#162A13] shadow-md flex items-center justify-center shrink-0 group-hover:bg-[#C3EA4B] transition-colors">
                    <PortalIcon name={cat.iconName || 'BookOpen'} className="w-4 h-4" />
                  </span>
                </div>

                {/* Bottom Stack: Title, Description, White Pill CTA with Dark Green Circle Arrow */}
                <div className="relative z-10 px-5 pb-5 pt-2 flex flex-col justify-end h-[calc(100%-80px)] text-white">
                  <h3
                    className={`text-xl sm:text-[22px] font-bold text-white leading-snug line-clamp-1 ${
                      isTelugu ? 'font-telugu' : ''
                    }`}
                  >
                    {cat.title}
                  </h3>
                  <p
                    className={`text-xs sm:text-[13px] text-white/85 line-clamp-2 mt-1.5 leading-relaxed ${
                      isTelugu ? 'font-telugu' : ''
                    }`}
                  >
                    {cat.desc}
                  </p>

                  <div className="pt-4">
                    <span className="inline-flex items-center gap-2.5 pl-4 pr-1.5 py-1.5 rounded-full bg-white group-hover:bg-[#C3EA4B] text-[#162A13] text-xs font-bold shadow transition-colors">
                      <span>{isTelugu ? 'తెరవండి' : 'Learn More'}</span>
                      <span className="w-6 h-6 rounded-full bg-[#162A13] text-white group-hover:text-[#C3EA4B] flex items-center justify-center">
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 3. OUR PROCESS 4-CARD BENTO GRID (Matches LawnBuster Step 01-04) */}
      {/* ================================================================ */}
      <section className="bg-[#F7F8F7] border-t border-slate-200/70 py-16 sm:py-20">
        <div className="w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10">
          {/* Header Row with Vertical Dark Green Down Capsule */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="space-y-2.5 max-w-lg">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] uppercase text-[#5A635A]">
                <span className="w-2 h-2 rounded-full bg-[#3A8E24]" />
                <span>{isTelugu ? 'మా విధానం' : 'OUR PROCESS'}</span>
              </div>
              <h2
                className={`text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[#111811] leading-[1.12] tracking-tight ${
                  isTelugu ? 'font-krishna' : ''
                }`}
              >
                {isTelugu ? (
                  <>
                    మేము పనిచేసే విధానం,{' '}
                    <span className="font-serif italic font-normal text-[#2D4A22]">మొదటి నుండి చివరి వరకు</span>
                  </>
                ) : (
                  <>
                    How SNI works,
                    <br />
                    <span className="font-serif italic font-normal text-[#2D4A22]">start to finish</span>
                  </>
                )}
              </h2>
            </div>

            <div className="flex items-end gap-5 max-w-md">
              <p className={`text-xs sm:text-[13px] text-[#5A635A] leading-relaxed text-left md:text-right ${isTelugu ? 'font-telugu' : ''}`}>
                {isTelugu
                  ? 'నిర్దిష్టమైన ఆరాధన క్రమాలు, షెడ్యూల్ అప్‌డేట్‌లు మరియు సత్య బోధనలన్నీ ఒక్క క్లిక్‌లో పొందండి.'
                  : 'Structured study notes, scheduled worship guides, and connected applications built for clarity across your whole community.'}
              </p>
              <button
                type="button"
                onClick={() => scrollToSection('photos-section')}
                aria-label="Scroll to featured gallery"
                className="w-9 h-14 rounded-full bg-[#162A13] hover:bg-[#23411F] text-[#C3EA4B] flex items-center justify-center shrink-0 shadow-md transition cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 4-Card Asymmetric Bento Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Step 01 (Tall Left Card spanning 2 rows on lg, soft top-to-bottom white gradient over photo) */}
            <div
              onClick={() => navigate('/category/worship')}
              className="lg:col-span-4 lg:row-span-2 bg-white rounded-3xl border border-slate-200/60 shadow-[0_12px_32px_rgba(0,0,0,0.05)] overflow-hidden flex flex-col justify-between cursor-pointer group hover:shadow-xl transition-all min-h-[420px]"
            >
              <div className="p-6 sm:p-7 space-y-2 relative z-10">
                <span className="text-xs font-semibold text-[#5A635A] block">Step 01</span>
                <h3 className="text-xl sm:text-2xl font-bold text-[#111811] leading-snug group-hover:text-[#2F6818] transition-colors">
                  {isTelugu ? 'విభాగాల ఎంపిక & శోధన' : 'Open curated worship hub'}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#5A635A] leading-relaxed">
                  {isTelugu
                    ? 'ఆరాధనలు, సత్య బోధనలు మరియు పండుగల సమాచారం తక్షణమే చూడండి.'
                    : 'Find weekly worship orders, sermons, Sabbath School materials, and feast calendars with clean structure.'}
                </p>
              </div>

              <div className="relative h-64 sm:h-72 mt-2 overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=85"
                  alt="Step 01 worship hub"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  loading="lazy"
                />
                {/* Soft White Vertical Fade matching Step 01 in Pin */}
                <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-white via-white/80 to-transparent pointer-events-none" />
              </div>
            </div>

            {/* Step 02 (Top-Middle Card with Concentric Lime-Green Radial Glow Infographic) */}
            <div
              onClick={() => navigate('/page/worship/schedule')}
              className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/60 shadow-[0_12px_32px_rgba(0,0,0,0.05)] p-6 sm:p-7 flex flex-col justify-between cursor-pointer group hover:shadow-xl transition-all min-h-[255px] overflow-hidden"
            >
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#5A635A] block">Step 02</span>
                <h3 className="text-lg sm:text-xl font-bold text-[#111811] leading-snug group-hover:text-[#2F6818] transition-colors">
                  {isTelugu ? 'షెడ్యూల్ & క్యాలెండర్ ట్రాకింగ్' : 'Track your worship schedule'}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#5A635A] leading-relaxed">
                  {isTelugu
                    ? 'వారపు సబ్బాతు మరియు ప్రత్యేక కూడిక సమయాలను సులభంగా గమనించండి.'
                    : 'Stay aligned on weekly Sabbath services, sacred feasts, and fellowship announcements.'}
                </p>
              </div>

              {/* Concentric Lime Radial Infographic */}
              <div className="relative flex items-center justify-center pt-6 pb-2">
                {/* Connecting dashed arc line */}
                <div className="w-full max-w-[260px] flex items-center justify-between relative">
                  <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 border-t border-dashed border-[#A6D334]/70 pointer-events-none" />

                  {/* Left Circle Node */}
                  <div className="relative z-10 w-10 h-10 rounded-full bg-[#C3EA4B] text-[#162A13] flex items-center justify-center shadow-sm">
                    <Clock className="w-4 h-4" />
                  </div>

                  {/* Center Concentric Lime Glow & Diamond Node */}
                  <div className="relative z-10 flex items-center justify-center">
                    <div className="w-28 h-28 rounded-full bg-[#C3EA4B]/20 flex items-center justify-center">
                      <div className="w-20 h-20 rounded-full bg-[#C3EA4B]/35 flex items-center justify-center">
                        <div className="w-12 h-12 rounded-2xl rotate-45 bg-[#C3EA4B] shadow-md flex items-center justify-center group-hover:scale-110 transition-transform">
                          <ThumbsUp className="w-5 h-5 text-[#162A13] -rotate-45" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Circle Node */}
                  <div className="relative z-10 w-10 h-10 rounded-full bg-[#C3EA4B] text-[#162A13] flex items-center justify-center shadow-sm">
                    <Calendar className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </div>

            {/* Step 03 (Top-Right Card with Crisp Rounded Photo) */}
            <div
              onClick={() => navigate('/category/bible-truth')}
              className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/60 shadow-[0_12px_32px_rgba(0,0,0,0.05)] p-6 sm:p-7 flex flex-col justify-between cursor-pointer group hover:shadow-xl transition-all min-h-[255px]"
            >
              <div className="space-y-1.5 mb-4">
                <span className="text-xs font-semibold text-[#5A635A] block">Step 03</span>
                <h3 className="text-lg sm:text-xl font-bold text-[#111811] leading-snug group-hover:text-[#2F6818] transition-colors">
                  {isTelugu ? 'నోషన్ శైలి నోట్స్ & మీడియా' : 'Rich notes & video embeds'}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#5A635A] leading-relaxed">
                  {isTelugu
                    ? 'సత్య వ్యాసాలు, వీడియోలు మరియు లింక్‌లను స్పష్టమైన ఫార్మాట్‌లో చదవండి.'
                    : 'Read and author structured sermon outlines, study guides, and embedded video messages effortlessly.'}
                </p>
              </div>

              <div className="rounded-2xl overflow-hidden h-32 bg-slate-100">
                <img
                  src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80"
                  alt="Rich study articles and notes"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  loading="lazy"
                />
              </div>
            </div>

            {/* Step 04 (Wide Bottom-Right Olive Photographic Card with Floating Checklist Card) */}
            <div
              onClick={() =>
                navigate(
                  featuredUpdate
                    ? `/Home/${featuredUpdate.categorySlug || 'worship'}/${featuredUpdate.pageSlug || 'sermons'}/${featuredUpdate.id}`
                    : '/category/program'
                )
              }
              className="lg:col-span-8 relative rounded-3xl overflow-hidden shadow-[0_14px_34px_rgba(22,42,19,0.18)] bg-[#2F481E] text-white p-6 sm:p-8 flex flex-col md:flex-row items-stretch justify-between gap-6 cursor-pointer group min-h-[240px]"
            >
              {/* Olive Photo Backdrop */}
              <img
                src="https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80"
                alt="Connected portal ecosystem"
                className="absolute inset-0 w-full h-full object-cover opacity-35 group-hover:scale-105 transition-transform duration-700"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#213615]/95 via-[#304D1F]/85 to-[#3D6026]/65 pointer-events-none" />

              {/* Left Text Stack */}
              <div className="relative z-10 flex flex-col justify-between max-w-md space-y-3">
                <div className="space-y-2.5">
                  <span className="text-xs font-semibold text-white/75 block">Step 04</span>
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[11px] font-semibold text-white">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#C3EA4B] mr-1.5" />
                    {isTelugu ? 'సమగ్ర సేవా అనుభవం' : 'Trusted & Connected'}
                  </span>
                  <h3 className="text-2xl sm:text-[26px] font-bold text-white leading-tight pt-1">
                    {isTelugu ? 'ఒక్క వేదికపై సంపూర్ణ సహవాసం' : 'Connected apps across SNI'}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-white/85 leading-relaxed">
                    {isTelugu
                      ? 'స్టార్ గెలాక్సీ, సువార్త డైరీ, వీడియో లైబ్రరీ మరియు మరిన్ని సేవలను నేరుగా ఉపయోగించండి.'
                      : 'Launch Star Galaxy, Eva Portal, Evaluation, Gospel Diary, and the full Video Archive anytime.'}
                  </p>
                </div>
              </div>

              {/* Right Floating Verified Pill + Tilted White Checklist Card (Matching Pin Step 04) */}
              <div className="relative z-10 flex flex-col items-end justify-end shrink-0 mt-2 md:mt-0">
                {/* Floating Rating Strip */}
                <div className="bg-white text-[#111811] rounded-full px-3 py-1.5 shadow-lg flex items-center gap-2 mb-3 mr-2">
                  <span className="w-4 h-4 rounded-full bg-[#162A13] text-[#C3EA4B] text-[9px] font-black flex items-center justify-center">
                    S
                  </span>
                  <div className="flex items-center gap-0.5 text-amber-400">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} className="w-2.5 h-2.5 fill-current" />
                    ))}
                  </div>
                </div>

                {/* Tilted Completion Checklist Card */}
                <div className="w-60 sm:w-64 bg-white text-[#111811] rounded-2xl p-4 shadow-2xl border border-slate-100 -rotate-2 group-hover:rotate-0 transition-transform duration-300 relative">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-black text-[#162A13] leading-tight">
                        Portal Directory
                        <br />
                        Checklist
                      </h4>
                    </div>
                    <span className="w-10 h-10 rounded-full border-2 border-[#3A8E24] bg-[#C3EA4B]/30 text-[#162A13] flex items-center justify-center shrink-0">
                      <Check className="w-4 h-4 stroke-[3]" />
                    </span>
                  </div>

                  <div className="mt-3 space-y-2">
                    {[
                      { title: 'Worship & Feasts', sub: 'Weekly & Annual orders' },
                      { title: 'Scripture & Notes', sub: 'Rich editor & embeds' },
                      { title: 'Videos & Diary', sub: 'Synced fellowship tools' },
                    ].map((row) => (
                      <div key={row.title} className="flex items-center gap-2 text-left">
                        <span className="w-4 h-4 rounded bg-[#2E7D32] text-white flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-[#111811] truncate">{row.title}</p>
                          <p className="text-[9.5px] text-slate-400 truncate">{row.sub}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
