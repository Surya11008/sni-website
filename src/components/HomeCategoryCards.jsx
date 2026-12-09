import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import PortalIcon from './PortalIcon';
import { ArrowRight, BookOpen, Flame, Globe, ShieldCheck, Sparkles, Users } from 'lucide-react';

// Curated high-clarity editorial visuals and restrained coastal accents per category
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

export default function HomeCategoryCards() {
  const { portalStructure } = usePortal();
  const { isCategoryPermitted, isPagePermitted } = useAuth();
  const { isTelugu } = useLanguage();
  const navigate = useNavigate();
  const [activeFilter, setActiveFilter] = useState('all');

  const permitted = (portalStructure || []).filter(isCategoryPermitted);
  if (permitted.length === 0) return null;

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
          : '/page/home/new-updates'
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

  // Filter options for Bento section
  const filterTabs = [
    { id: 'all', label: isTelugu ? 'అన్నీ' : 'All' },
    ...enriched.slice(0, 4).map((c) => ({ id: c.slug, label: c.title })),
  ];

  // Build 3 Bento showcase items dynamically based on active filter
  const getBentoCards = () => {
    if (activeFilter === 'all') {
      return enriched.slice(0, 3).map((cat) => ({
        key: cat.categorySlug,
        eyebrow: cat.theme.eyebrow,
        title: cat.title,
        desc: cat.desc,
        image: cat.theme.image,
        url: cat.targetUrl,
        badge: cat.rootPages[0]?.title || cat.title,
      }));
    }

    const selected = enriched.find((c) => c.slug === activeFilter) || enriched[0];
    if (!selected) return [];
    const subItems = selected.rootPages.slice(0, 2).map((rp, i) => ({
      key: `${selected.categorySlug}-${rp.pageSlug}`,
      eyebrow: selected.title,
      title: rp.title || (isTelugu ? rp.titleTe || rp.titleEn : rp.titleEn || rp.titleTe),
      desc: (isTelugu ? rp.descTe || rp.descEn : rp.descEn || rp.descTe) || selected.desc,
      image: CATEGORY_THEMES[enriched[(i + 1) % enriched.length]?.slug]?.image || selected.theme.image,
      url: `/page/${selected.categorySlug}/${rp.pageSlug}`,
      badge: selected.theme.eyebrow,
    }));

    const cards = [
      {
        key: `${selected.categorySlug}-main`,
        eyebrow: selected.theme.eyebrow,
        title: selected.title,
        desc: selected.desc,
        image: selected.theme.image,
        url: selected.targetUrl,
        badge: `${selected.rootPages.length} Sections`,
      },
      ...subItems,
    ];

    // Ensure 3 cards when a category has fewer than 2 root subpages
    for (const fallback of enriched) {
      if (cards.length >= 3) break;
      if (!cards.some((c) => c.key.startsWith(fallback.categorySlug))) {
        cards.push({
          key: fallback.categorySlug,
          eyebrow: fallback.theme.eyebrow,
          title: fallback.title,
          desc: fallback.desc,
          image: fallback.theme.image,
          url: fallback.targetUrl,
          badge: fallback.title,
        });
      }
    }
    return cards.slice(0, 3);
  };

  const bentoCards = getBentoCards();

  const missionPillars = [
    {
      icon: Flame,
      label: isTelugu ? 'పవిత్ర ఆరాధన' : 'Sacred Worship',
      url: '/category/worship',
    },
    {
      icon: BookOpen,
      label: isTelugu ? 'లేఖన అధ్యయనం' : 'Scripture Study',
      url: '/category/bible-truth',
    },
    {
      icon: Users,
      label: isTelugu ? 'కుటుంబ ఐక్యత' : 'Fellowship',
      url: '/category/family',
    },
    {
      icon: ShieldCheck,
      label: isTelugu ? 'సేవా సాధనాలు' : 'Ministry Tools',
      url: '/category/program',
    },
  ];

  return (
    <div id="portal-cards" className="bg-white font-sans">
      {/* ================================================================ */}
      {/* 1. OUR MISSION ASYMMETRIC SPLIT SECTION (Pinterest Reference)    */}
      {/* ================================================================ */}
      <section className="w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Collage */}
          <div className="lg:col-span-5 relative flex items-center justify-center py-4">
            <div className="absolute -inset-4 bg-[#EEF6FA] rounded-[48px] -rotate-3 pointer-events-none" />
            <div className="relative grid grid-cols-2 gap-3.5 w-full max-w-md z-10">
              <div className="space-y-3.5 pt-6">
                <div className="rounded-2xl overflow-hidden shadow-lg aspect-[4/5] bg-slate-100 border-4 border-white">
                  <img
                    src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80"
                    alt="Sacred creation"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="rounded-2xl overflow-hidden shadow-md aspect-[4/3] bg-slate-100 border-4 border-white">
                  <img
                    src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80"
                    alt="Global horizon"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              </div>
              <div className="space-y-3.5">
                <div className="rounded-2xl overflow-hidden shadow-lg aspect-[4/3] bg-slate-100 border-4 border-white">
                  <img
                    src="https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=800&q=80"
                    alt="Scripture study"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="rounded-2xl overflow-hidden shadow-lg aspect-[4/5] bg-slate-100 border-4 border-white">
                  <img
                    src="https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=800&q=80"
                    alt="Fellowship journey"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Copy & 4 Pillars */}
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em] uppercase text-[#1E6F7D]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isTelugu ? 'మా లక్ష్యం' : 'OUR MISSION'}</span>
            </span>

            <h2
              className={`text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#0B2530] leading-[1.15] tracking-tight ${
                isTelugu ? 'font-krishna' : ''
              }`}
            >
              {isTelugu ? (
                <>నిత్య నిరీక్షణతో కూడిన సత్యం &amp; <span className="font-serif italic font-normal text-[#1E6F7D]">ఆత్మీయ సేవ.</span></>
              ) : (
                <>Meaningful truth &amp; worship for a life centered on <span className="font-serif italic font-normal text-[#1E6F7D]">eternal hope.</span></>
              )}
            </h2>

            <p className={`text-sm sm:text-[15px] text-slate-600 leading-relaxed max-w-xl ${isTelugu ? 'font-telugu' : ''}`}>
              {isTelugu
                ? 'SNI పోర్టల్ ద్వారా పవిత్ర ఆరాధనా క్రమాలు, బైబిల్ సత్య గ్రంథాలు, నూతన కీర్తనలు, ప్రసంగాలు మరియు సంఘ కార్యక్రమాలన్నీ ఒకే చోట సులభంగా పొందవచ్చు.'
                : 'We bring together weekly Sabbath worship, annual feast guidance, deep scripture study, and connected ministry applications so every believer grows in unity and understanding.'}
            </p>

            {/* 4 Coastal Circle Pillars */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3">
              {missionPillars.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <Link
                    key={pillar.label}
                    to={pillar.url}
                    className="group flex flex-col items-start gap-2.5 p-3 rounded-2xl hover:bg-[#EEF6FA]/60 transition"
                  >
                    <div className="w-11 h-11 rounded-full bg-[#EEF6FA] group-hover:bg-[#A8E0DC]/45 text-[#1E6F7D] flex items-center justify-center transition">
                      <Icon className="w-5 h-5 stroke-[1.75]" />
                    </div>
                    <span className={`text-xs font-bold text-[#0B2530] group-hover:text-[#1E6F7D] transition ${isTelugu ? 'font-telugu' : ''}`}>
                      {pillar.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 2. WAVY ICE-BLUE FEATURED PORTAL BENTO SECTION                   */}
      {/* ================================================================ */}
      <section className="relative bg-[#EEF6FA] pt-14 sm:pt-18 pb-16 sm:pb-20 overflow-hidden">
        {/* Top Organic Curve */}
        <div className="absolute top-0 inset-x-0 overflow-hidden leading-none pointer-events-none">
          <svg viewBox="0 0 1440 48" preserveAspectRatio="none" className="w-full h-8 sm:h-11 text-white fill-current">
            <path d="M0,0 L1440,0 L1440,12 C1120,48 420,44 0,14 Z" />
          </svg>
        </div>

        <div className="relative w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 pt-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Filter & CTA Column */}
            <div className="lg:col-span-5 space-y-5">
              <span className="inline-block text-[11px] font-bold tracking-[0.2em] uppercase text-[#1E6F7D]">
                {isTelugu ? 'ముఖ్య విభాగాలు' : 'FEATURED SECTIONS'}
              </span>

              <h2 className={`text-3xl sm:text-4xl font-bold text-[#0B2530] leading-[1.15] tracking-tight ${isTelugu ? 'font-krishna' : ''}`}>
                {isTelugu ? 'విశ్వాస జీవిత మార్గదర్శక విభాగాలు' : `${enriched.length} curated pathways across SNI`}
              </h2>

              <p className={`text-sm text-slate-600 leading-relaxed max-w-md ${isTelugu ? 'font-telugu' : ''}`}>
                {isTelugu
                  ? 'సబ్‌పేజీలు, వీడియో ఉపదేశాలు మరియు దైనందిన బైబిల్ పఠన వనరులను విభాగాల వారీగా ఎంచుకోండి.'
                  : 'Browse sacred worship resources, sermon archives, family fellowship spaces, and global mission tools with one click.'}
              </p>

              {/* Filter Pills */}
              <div className="flex flex-wrap gap-2 pt-1">
                {filterTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveFilter(tab.id)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer border ${
                      activeFilter === tab.id
                        ? 'bg-[#0B2530] text-white border-[#0B2530] shadow-sm'
                        : 'bg-white/90 text-slate-700 border-slate-300/80 hover:border-[#1E6F7D] hover:text-[#0B2530]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Circle Action Button */}
              <div className="pt-2">
                <a
                  href="#all-experiences"
                  className="inline-flex items-center gap-3 group text-xs font-bold text-[#0B2530] hover:text-[#1E6F7D] transition"
                >
                  <span className="w-9 h-9 rounded-full bg-[#0B2530] group-hover:bg-[#1E6F7D] text-white flex items-center justify-center shadow-sm transition">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span>{isTelugu ? 'అన్ని విభాగాలు చూడండి' : 'View all portal sections'}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </span>
                </a>
              </div>
            </div>

            {/* Right 3-Card Bento Grid */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {bentoCards.map((card, i) => (
                <div
                  key={card.key}
                  onClick={() => navigate(card.url)}
                  className={`relative rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-500 group cursor-pointer bg-[#0B2530] ${
                    i === 0
                      ? 'sm:row-span-2 min-h-[290px] sm:min-h-[416px]'
                      : 'min-h-[200px]'
                  }`}
                >
                  <img
                    src={card.image}
                    alt={card.title}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#081F29]/90 via-[#081F29]/25 to-transparent" />

                  <div className="relative h-full p-5 flex flex-col justify-end text-white z-10">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#A8E0DC] mb-1">
                      <Globe className="w-3 h-3" />
                      <span>{card.badge}</span>
                    </span>

                    <div className="flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className={`${i === 0 ? 'text-xl sm:text-2xl' : 'text-lg'} font-bold leading-snug text-white line-clamp-1 ${isTelugu ? 'font-telugu' : ''}`}>
                          {card.title}
                        </h3>
                        <p className={`text-xs text-white/85 line-clamp-2 mt-1 ${isTelugu ? 'font-telugu' : ''}`}>
                          {card.desc}
                        </p>
                      </div>
                      <span className="w-8 h-8 rounded-full bg-white text-[#0B2530] group-hover:bg-[#A8E0DC] flex items-center justify-center shrink-0 shadow transition-colors">
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 3. 4-COLUMN "BEYOND EVERY GATHERING" EXPERIENCE CARDS            */}
      {/* ================================================================ */}
      <section id="all-experiences" className="relative bg-white pt-14 sm:pt-18 pb-16">
        <div className="w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#1E6F7D]">
                {isTelugu ? 'అన్ని పోర్టల్ విభాగాలు' : 'MORE ACROSS SNI'}
              </span>
              <h2 className={`text-2xl sm:text-4xl font-bold text-[#0B2530] tracking-tight ${isTelugu ? 'font-krishna' : ''}`}>
                {isTelugu ? 'ఆరాధన & సేవా అనుభవాలు' : 'Experiences beyond every gathering'}
              </h2>
            </div>

            <Link
              to="/category/worship"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B2530] hover:text-[#1E6F7D] transition group shrink-0"
            >
              <span>{isTelugu ? 'అన్ని విభాగాలు తెరవండి' : 'See all sections'}</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          {/* 4-Column Image Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {enriched.map((cat) => (
              <div
                key={cat.categorySlug}
                onClick={() => navigate(cat.targetUrl)}
                className="group relative h-[280px] sm:h-[300px] rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-500 cursor-pointer bg-[#0B2530]"
              >
                <img
                  src={cat.theme.image}
                  alt={cat.title}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#081F29]/90 via-[#081F29]/30 to-black/15" />

                {/* Top-Left White Circular Icon Badge */}
                <div className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white text-[#0B2530] shadow-md flex items-center justify-center z-10">
                  <PortalIcon name={cat.iconName || 'BookOpen'} className="w-4 h-4" />
                </div>

                {/* Bottom Caption & White Arrow Button */}
                <div className="relative h-full p-5 flex items-end justify-between gap-3 z-10 text-white">
                  <div className="min-w-0">
                    <h3 className={`text-lg font-bold text-white leading-snug line-clamp-1 ${isTelugu ? 'font-telugu' : ''}`}>
                      {cat.title}
                    </h3>
                    <p className={`text-xs text-white/85 line-clamp-2 mt-1 leading-relaxed ${isTelugu ? 'font-telugu' : ''}`}>
                      {cat.desc}
                    </p>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-white text-[#0B2530] group-hover:bg-[#A8E0DC] flex items-center justify-center shrink-0 shadow transition-colors">
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
