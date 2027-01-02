import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import PortalIcon from './PortalIcon';
import { ExamIcon, CountIcon, GameIcon, WorshipIcon, InfoIcon, DaysIcon, PbclIcon, SurveyIcon, AttIcon, CareIcon } from '../config/ecosystemApps';
import { upgradeToFullHdUrl } from './notion/NotionCover';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  ExternalLink,
  FileText,
  Flame,
  Music,
  Play,
  Sparkles,
  Tv,
} from 'lucide-react';

const CATEGORY_IMAGES = {
  worship: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=95',
  'bible-truth': 'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=1920&q=95',
  family: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1920&q=95',
  grow: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=95',
  'go-come': 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1920&q=95',
  program: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1920&q=95',
  home: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1920&q=95',
  more: 'https://images.unsplash.com/photo-1458668383970-8ddd3927deed?auto=format&fit=crop&w=1920&q=95',
};

const DEFAULT_FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=95',
  'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=1920&q=95',
  'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1920&q=95',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=95',
];

function extractMediaThumb(post, fallbackIdx = 0) {
  if (post?.imageUrl) return upgradeToFullHdUrl(post.imageUrl, 1920);
  const html = post?.content || post?.contentEn || '';
  const ytMatch = html.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=))([\w-]{11})/);
  if (ytMatch) {
    return `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`;
  }
  const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch) return upgradeToFullHdUrl(imgMatch[1], 1920);
  return (
    CATEGORY_IMAGES[(post?.categorySlug || '').toLowerCase()] ||
    DEFAULT_FALLBACK_IMAGES[fallbackIdx % DEFAULT_FALLBACK_IMAGES.length]
  );
}

function formatPostDate(post) {
  const raw = post?.createdAt;
  let d = null;
  if (raw?.toDate) d = raw.toDate();
  else if (raw?.seconds) d = new Date(raw.seconds * 1000);
  else if (raw) d = new Date(raw);
  if (!d || Number.isNaN(d.getTime())) return 'Latest';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function HomeCategoryCards({ recentUpdates = [], totalPublishedCount = 0, recentLoading = false }) {
  const { portalStructure } = usePortal();
  const { isCategoryPermitted, isPagePermitted, isServicePermitted } = useAuth();
  const { isTelugu } = useLanguage();
  const navigate = useNavigate();
  const [mediaTab, setMediaTab] = useState('recent');

  const permitted = (portalStructure || []).filter(isCategoryPermitted);
  if (permitted.length === 0) return null;

  const enrichCategory = (cat) => {
    const slug = (cat.categorySlug || '').toLowerCase();
    const allPages = (cat.pages || []).filter((p) =>
      typeof isPagePermitted === 'function' ? isPagePermitted(cat.categorySlug, p) : true
    );
    const rootPages = allPages.filter((p) => !p.parentPageSlug);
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
      allPages,
      rootPages,
      title,
      desc: desc || 'Explore worship orders, scripture guides, and community updates.',
      image: CATEGORY_IMAGES[slug] || DEFAULT_FALLBACK_IMAGES[0],
      targetUrl,
    };
  };

  const categories = permitted.map(enrichCategory);
  const totalPagesCount = categories.reduce((acc, c) => acc + c.allPages.length, 0);

  // Build 4 highlight cards for Band 2 ("Recent Updates")
  const top4Updates = recentUpdates.slice(0, 4);
  const recentCards =
    top4Updates.length >= 4
      ? top4Updates.map((item, idx) => ({
          id: item.id,
          category: (item.pageSlug || item.categorySlug || 'Update').replace(/-/g, ' '),
          title: item.title || item.titleEn || item.titleTe || 'Sacred Update',
          date: formatPostDate(item),
          image: item.hasPendingImage && !item.imageUrl ? null : extractMediaThumb(item, idx),
          url: `/Home/${item.categorySlug || 'worship'}/${item.pageSlug || 'sermons'}/${item.id}`,
        }))
      : [
          ...top4Updates.map((item, idx) => ({
            id: item.id,
            category: (item.pageSlug || item.categorySlug || 'Update').replace(/-/g, ' '),
            title: item.title || item.titleEn || item.titleTe || 'Sacred Update',
            date: formatPostDate(item),
            image: item.hasPendingImage && !item.imageUrl ? null : extractMediaThumb(item, idx),
            url: `/Home/${item.categorySlug || 'worship'}/${item.pageSlug || 'sermons'}/${item.id}`,
          })),
          ...categories.slice(0, Math.max(0, 4 - top4Updates.length)).map((c) => ({
            id: `cat-${c.categorySlug}`,
            category: c.title,
            title: c.rootPages[0]?.titleEn || `${c.title} Overview & Guides`,
            date: `${c.allPages.length} Sections`,
            image: c.image,
            url: c.targetUrl,
          })),
        ].slice(0, 4);

  // Quick 4 intro items directly below Recent Updates (WATV 4-column Intro row)
  const introStrip = [
    {
      title: isTelugu ? 'SNI పరిచయం' : 'Introduction to SNI',
      desc: isTelugu
        ? 'ఆరాధన, బైబిల్ సత్యం మరియు విశ్వాసుల ఐక్యత కోసం రూపొందించిన వేదిక.'
        : 'Unified portal bringing together sacred worship resources, truth study notes, and ministry updates.',
      url: '/category/worship',
      badge: 'SNI',
      accent: 'bg-sky-50 text-sky-700',
    },
    {
      title: isTelugu ? 'ప్రశ్నలు & జవాబులు' : 'Sermons & Worship Orders',
      desc: isTelugu
        ? 'ప్రతి సబ్బాతు మరియు వార్షిక పండుగల ఆరాధన క్రమములను తెలుసుకోండి.'
        : 'Read weekly Sabbath services, sermons, prayers, and sacred feast observances in clean structure.',
      url: '/page/worship/sermons',
      badge: 'Q&A',
      accent: 'bg-amber-50 text-amber-700',
    },
    {
      title: isTelugu ? 'లేఖనముల సత్యం' : 'Introduction to the Truth',
      desc: isTelugu
        ? 'బైబిల్ ప్రవచనాలు మరియు సువార్త సత్య బోధనల సమగ్ర వివరణలు చదవండి.'
        : 'Study foundational biblical prophecies, clarifying teachings, and structured reading companions.',
      url: '/category/bible-truth',
      badge: 'Bible',
      accent: 'bg-indigo-50 text-indigo-700',
    },
    {
      title: isTelugu ? 'నూతన కీర్తనలు & మీడియా' : 'New Songs & Media Archive',
      desc: isTelugu
        ? 'భక్తి గీతాలు, వీడియో సందేశాలు మరియు సువార్త డైరీ విశేషాలను వీక్షించండి.'
        : 'Listen to praise collections, sermons, and video recordings shared across Zion.',
      url: '/page/worship/new-songs',
      badge: 'Media',
      accent: 'bg-emerald-50 text-emerald-700',
    },
  ];

  // Band 3 ("Portal News / Featured Sections") 4 photo cards
  const featuredNewsCards = categories.slice(0, 4).map((cat, idx) => ({
    key: cat.categorySlug,
    tag: `${cat.allPages.length} Subpages`,
    title: cat.title,
    desc: cat.desc,
    date: `${cat.rootPages.length} Core Modules`,
    image: upgradeToFullHdUrl(cat.image, 1920) || DEFAULT_FALLBACK_IMAGES[idx % DEFAULT_FALLBACK_IMAGES.length],
    url: cat.targetUrl,
  }));

  // Ecosystem Quick Boxes below Band 3 (WATV "Official Website ↗" row) with real site preview photos
  const officialApps = [
    {
      slug: 'star-galaxy',
      title: 'Star Galaxy',
      desc: 'Explore interactive spiritual milestones, team coordination, and Star Galaxy tools.',
      url: '/app/star-galaxy',
      external: false,
      icon: Sparkles,
      image: 'https://star.sni.org.in/og-image.png?v=1',
      fallbackBg: 'from-indigo-950 via-[#0F294A] to-amber-900',
    },
    {
      slug: 'exam',
      title: 'Exam',
      desc: 'Access online exams, assessments, results, and study evaluations at exam.sni.org.in.',
      url: '/app/exam',
      external: false,
      icon: ExamIcon,
      image: 'https://exam.sni.org.in/og-image.png?v=2',
      fallbackBg: 'from-violet-600 via-purple-700 to-indigo-900',
    },
    {
      slug: 'diary',
      title: 'Gospel Diary',
      desc: 'Record testimonies, daily spiritual reflections, and ministry goals alongside community events.',
      url: '/app/diary',
      external: false,
      icon: BookOpen,
      image: CATEGORY_IMAGES['bible-truth'],
      fallbackBg: 'from-[#071B3B] via-sky-900 to-sky-700',
    },
    {
      slug: 'videos',
      title: 'SNI Videos Archive',
      desc: 'Watch curated sermons, worship sessions, choir recordings, and featured SNI videos.',
      url: '/app/videos',
      external: false,
      icon: Tv,
      image: '/Images/social-preview.png?v=2',
      fallbackBg: 'from-[#071B3B] via-[#0F294A] to-rose-900',
    },
    {
      slug: 'count',
      title: 'Count',
      desc: 'Track preaching counters, calendar goals, and live multi-session QR sync at count.sni.org.in.',
      url: '/app/count',
      external: true,
      icon: CountIcon,
      fullBleed: true,
      fallbackBg: 'from-emerald-500 via-emerald-700 to-teal-950',
    },
    {
      slug: 'game',
      title: 'Game',
      desc: 'Play Word Search (1000 Stages) & upcoming interactive SNI games at game.sni.org.in.',
      url: '/app/game',
      external: true,
      icon: GameIcon,
      fullBleed: true,
      image: 'https://game.sni.org.in/Images/game-preview.png?v=1',
      fallbackBg: 'from-blue-600 via-indigo-700 to-slate-900',
    },
    {
      slug: 'worship',
      title: 'Worship',
      desc: 'Worship Diary, Service Notes, and Ministry Companion at worship.sni.org.in.',
      url: '/app/worship',
      external: true,
      icon: WorshipIcon,
      fullBleed: true,
      image: 'https://worship.sni.org.in/og-image.png?v=2',
      fallbackBg: 'from-amber-900 via-stone-800 to-stone-950',
    },
    {
      slug: 'info',
      title: 'Info',
      desc: 'Live attendance counting with Group / Zion totals, audit stamps, and QR sharing at info.sni.org.in.',
      url: '/app/info',
      external: true,
      icon: InfoIcon,
      fullBleed: true,
      image: 'https://info.sni.org.in/og-image.png',
      fallbackBg: 'from-blue-700 via-blue-900 to-slate-950',
    },
    {
      slug: 'days',
      title: 'Days',
      desc: 'Live countdowns & countups for every moment — with photos, videos, folders and calendar at days.sni.org.in.',
      url: '/app/days',
      external: true,
      icon: DaysIcon,
      fullBleed: true,
      fallbackBg: 'from-cyan-500 via-sky-600 to-blue-900',
    },
    {
      slug: 'pbcl',
      title: 'PBCL',
      desc: 'Daily check tracker for meetings, preaching, connections, visiting, study, and Bible chapters at pbcl.sni.org.in.',
      url: '/app/pbcl',
      external: true,
      icon: PbclIcon,
      fullBleed: true,
      image: 'https://pbcl.sni.org.in/og-image.png',
      fallbackBg: 'from-violet-600 via-indigo-700 to-slate-950',
    },
    {
      slug: 'survey',
      title: 'Survey Pro',
      desc: 'Create, manage, and analyze SNI surveys and forms at s.sni.org.in.',
      url: '/app/survey',
      external: true,
      icon: SurveyIcon,
      fullBleed: true,
      fallbackBg: 'from-indigo-600 via-blue-700 to-slate-950',
    },
    {
      slug: 'attendance',
      title: 'Attendance',
      desc: 'Colorful, fast multi-management & multi-year attendance analytics workspace at att.sni.org.in.',
      url: '/app/attendance',
      external: true,
      icon: AttIcon,
      fullBleed: true,
      fallbackBg: 'from-indigo-500 via-purple-600 to-cyan-600',
    },
    {
      slug: 'care',
      title: 'Care',
      desc: 'Community & Ministry Care Tracker for member follow-ups and pastoral support at care.sni.org.in.',
      url: '/app/care',
      external: true,
      icon: CareIcon,
      fullBleed: true,
      fallbackBg: 'from-pink-500 via-rose-500 to-violet-700',
    },
  ];
  const visibleOfficialApps = officialApps.filter((app) =>
    typeof isServicePermitted === 'function' ? isServicePermitted(app.slug) : true
  );

  // Band 4: 4 Full-Width Edge-to-Edge Vertical Category Pillars (WATV "Global Conferences / Ministries / Partnership / Education")
  const fourPillars = [
    {
      title: isTelugu ? 'ఆరాధన & పండుగలు' : 'Sacred Worship',
      desc: isTelugu
        ? 'వారపు విశ్రాంతి దినం, వార్షిక పండుగలు మరియు ఆరాధనా క్రమములు.'
        : 'Weekly Sabbath services, annual feasts, orders, and praise collections.',
      image: CATEGORY_IMAGES.worship,
      bgTop: 'bg-[#1D4ED8]',
      url: '/category/worship',
    },
    {
      title: isTelugu ? 'సత్య వాక్యం' : 'Bible & Truth',
      desc: isTelugu
        ? 'లోతైన లేఖన అధ్యయనం, ప్రవచన గ్రంథాలు మరియు ఉపదేశాలు.'
        : 'Clarifying truths, prophetic books, and structured scripture reading plans.',
      image: CATEGORY_IMAGES['bible-truth'],
      bgTop: 'bg-[#0F294A]',
      url: '/category/bible-truth',
    },
    {
      title: isTelugu ? 'కుటుంబ సహవాసం' : 'Family & Unity',
      desc: isTelugu
        ? 'కుటుంబ ఆత్మీయ ఐక్యత, యువత మరియు సంఘ సహవాస వనరులు.'
        : 'Unity among members, testimonies, family wisdom, and mutual encouragement.',
      image: CATEGORY_IMAGES.family,
      bgTop: 'bg-[#0E4A6F]',
      url: '/category/family',
    },
    {
      title: isTelugu ? 'సువార్త సేవ' : 'Mission & Grow',
      desc: isTelugu
        ? 'సువార్త ప్రయాణం, శిక్షణ కార్యక్రమాలు మరియు ప్రపంచ సేవా వేదికలు.'
        : 'Connected outreach modules, training guides, and global gospel initiatives.',
      image: CATEGORY_IMAGES['go-come'],
      bgTop: 'bg-[#1E3A5F]',
      url: '/category/go-come',
    },
  ];

  // Band 5 Right Side: SNI Media Cast 4-card grid filtered cleanly per mediaTab
  const getMediaCastCards = () => {
    const tabMatches = (item) => {
      const slug = `${item.categorySlug || ''} ${item.pageSlug || ''}`.toLowerCase();
      if (mediaTab === 'recent') return true;
      if (mediaTab === 'worship') return slug.includes('worship') || slug.includes('feast') || slug.includes('order');
      if (mediaTab === 'sermons') return slug.includes('sermon') || slug.includes('vs-te') || slug.includes('mx') || slug.includes('lale') || slug.includes('scds');
      if (mediaTab === 'bible') return slug.includes('bible') || slug.includes('truth') || slug.includes('sabbath-school');
      return slug.includes(mediaTab);
    };

    const filtered = recentUpdates.filter(tabMatches);
    const tabFallbacks = {
      recent: [
        { id: 'r1', title: 'Sabbath Service Orders & Readings', badge: 'WORSHIP', image: CATEGORY_IMAGES.worship, url: '/page/worship/orders' },
        { id: 'r2', title: 'Sermons & Scripture Expositions', badge: 'SERMONS', image: CATEGORY_IMAGES['bible-truth'], url: '/page/worship/sermons' },
        { id: 'r3', title: 'Annual Sacred Feasts Calendar', badge: 'FEASTS', image: CATEGORY_IMAGES.family, url: '/page/worship/yearly-feasts' },
        { id: 'r4', title: 'Sabbath School Curriculum Archive', badge: 'STUDY', image: CATEGORY_IMAGES.grow, url: '/page/worship/sabbath-school' },
      ],
      worship: [
        { id: 'w1', title: 'Weekly Sabbath Service Orders', badge: 'ORDERS', image: CATEGORY_IMAGES.worship, url: '/page/worship/orders' },
        { id: 'w2', title: 'Morning & Sabbath Prayers', badge: 'PRAYERS', image: CATEGORY_IMAGES.family, url: '/page/worship/prayers' },
        { id: 'w3', title: 'New Songs & Praise Lyrics', badge: 'NEW SONGS', image: CATEGORY_IMAGES.grow, url: '/page/worship/new-songs' },
        { id: 'w4', title: 'Weekly & Annual Sacred Feasts', badge: 'FEASTS', image: CATEGORY_IMAGES.home, url: '/page/worship/yearly-feasts' },
      ],
      sermons: [
        { id: 's1', title: 'Telugu & English Sermon Messages', badge: 'SERMONS', image: CATEGORY_IMAGES['bible-truth'], url: '/page/worship/sermons' },
        { id: 's2', title: 'Worship Audio & Video Archive', badge: 'VIDEOS', image: CATEGORY_IMAGES.worship, url: '/app/videos' },
        { id: 's3', title: 'Festival Prophetic Sermons', badge: 'FEASTS', image: CATEGORY_IMAGES.program, url: '/page/worship/yearly-feasts' },
        { id: 's4', title: 'Sabbath Service Expositions', badge: 'SABBATH', image: CATEGORY_IMAGES.more, url: '/page/worship/weekly-feasts' },
      ],
      bible: [
        { id: 'b1', title: 'Introduction to the Bible & Truth', badge: 'TRUTH', image: CATEGORY_IMAGES['bible-truth'], url: '/category/bible-truth' },
        { id: 'b2', title: 'Sabbath School Curriculum Archive', badge: 'STUDY', image: CATEGORY_IMAGES.grow, url: '/page/worship/sabbath-school' },
        { id: 'b3', title: 'Biblical Feasts & Covenant Prophecy', badge: 'PROPHECY', image: CATEGORY_IMAGES['go-come'], url: '/page/worship/yearly-feasts' },
        { id: 'b4', title: 'Scripture Word Search Reference', badge: 'SEARCH', image: CATEGORY_IMAGES.home, url: '/category/bible-truth' },
      ],
    };

    const cards = filtered.slice(0, 4).map((item, idx) => ({
      id: item.id,
      title: item.title || item.titleEn || item.titleTe || 'SNI Message',
      badge: (item.pageSlug || 'Featured').toUpperCase(),
      image: extractMediaThumb(item, idx),
      url: `/Home/${item.categorySlug || 'worship'}/${item.pageSlug || 'sermons'}/${item.id}`,
    }));

    const fallbacks = tabFallbacks[mediaTab] || tabFallbacks.recent;
    for (const fb of fallbacks) {
      if (cards.length >= 4) break;
      cards.push(fb);
    }
    return cards.slice(0, 4);
  };

  const mediaCards = getMediaCastCards();

  // Band 7: Minimalist 8-item Services Icon Matrix
  const portalServices = [
    { label: 'Sabbath Orders', icon: FileText, url: '/page/worship/orders' },
    { label: 'Daily Prayers', icon: Flame, url: '/page/worship/prayers' },
    { label: 'New Songs', icon: Music, url: '/page/worship/new-songs' },
    { label: 'Sermons Library', icon: Tv, url: '/page/worship/sermons' },
    { label: 'Annual Feasts', icon: Sparkles, url: '/page/worship/yearly-feasts' },
    { label: 'Weekly Feasts', icon: Calendar, url: '/page/worship/weekly-feasts' },
    { label: 'Sabbath School', icon: BookOpen, url: '/page/worship/sabbath-school' },
    { label: 'Service Schedule', icon: Compass, url: '/page/worship/schedule' },
  ];

  // Band 8: Bottom 4 Light Feature Showcase Cards (WATV footer cards)
  const bottomShowcase = [
    {
      title: isTelugu ? 'ఆరాధన కేంద్రం' : 'Worship Hub',
      desc: 'Weekly Sabbath orders, songs of praise, prayers, and sacred feast guides.',
      image: CATEGORY_IMAGES.worship,
      url: '/category/worship',
      tint: 'from-slate-50 to-slate-100',
    },
    {
      title: isTelugu ? 'బైబిల్ & సత్యం' : 'Scripture & Truth',
      desc: 'Explore prophecy books, gospel doctrine, and verse-by-verse teaching notes.',
      image: CATEGORY_IMAGES['bible-truth'],
      url: '/category/bible-truth',
      tint: 'from-amber-50/50 to-stone-100',
    },
    {
      title: isTelugu ? 'SNI వీడియో కాస్ట్' : 'SNI Media Cast',
      desc: 'Watch worship broadcasts, sermons, and special events anytime online.',
      image: CATEGORY_IMAGES.family,
      url: '/app/videos',
      external: false,
      tint: 'from-sky-50/70 to-slate-100',
    },
    {
      title: isTelugu ? 'అన్ని విభాగాలు' : 'All Portal Sections',
      desc: 'Navigate every active category, year archive, and community calendar.',
      image: CATEGORY_IMAGES.program,
      url: '/category/program',
      tint: 'from-slate-50 to-sky-50/60',
    },
  ];

  return (
    <div id="portal-cards" className="bg-white font-sans text-slate-900">
      {/* ================================================================ */}
      {/* 1. RECENT UPDATES — 4-COLUMN PHOTO CARDS + 4-COLUMN INTRO ROW    */}
      {/* ================================================================ */}
      <section className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-10">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-bold text-slate-900 tracking-tight">
            {isTelugu ? 'తాజా అప్‌డేట్స్' : 'Recent Updates'}
          </h2>
          <Link
            to="/page/home/new-updates"
            className="text-xs font-semibold text-slate-500 hover:text-[#0F294A] transition inline-flex items-center gap-1"
          >
            <span>{isTelugu ? 'అన్నీ చూడండి' : 'More'}</span>
            <span>›</span>
          </Link>
        </div>

        {/* 4 Equal Photo Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {recentLoading && recentUpdates.length === 0
            ? [0, 1, 2, 3].map((i) => (
                <div key={`skeleton-${i}`} className="flex flex-col animate-pulse">
                  <div className="rounded-lg aspect-[16/10] bg-slate-200/80 mb-3" />
                  <div className="h-3 w-20 bg-slate-200/80 rounded mb-2" />
                  <div className="h-4 w-full bg-slate-200/80 rounded mb-1" />
                  <div className="h-4 w-2/3 bg-slate-200/80 rounded mb-2" />
                  <div className="h-3 w-24 bg-slate-100 rounded" />
                </div>
              ))
              : recentCards.map((card) => (
                <div
                  key={card.id}
                  onClick={() => navigate(card.url)}
                  className="group cursor-pointer flex flex-col"
                >
                  <div className="rounded-lg overflow-hidden aspect-[16/10] bg-slate-100 mb-3 border border-slate-100">
                    {card.image ? (
                      <img
                        key={`${card.id}-${card.image}`}
                        src={card.image}
                        alt={card.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="eager"
                        decoding="sync"
                      />
                    ) : (
                      <div className="w-full h-full bg-slate-200/80 animate-pulse" />
                    )}
                  </div>
                  <span className="text-[11px] font-bold text-amber-700 capitalize truncate">
                    {card.category}
                  </span>
                  <h3 className="text-[15px] font-bold text-slate-900 leading-snug mt-0.5 line-clamp-2 group-hover:text-[#0F294A] transition-colors">
                    {card.title}
                  </h3>
                  <span className="text-[11px] text-slate-400 mt-1.5">{card.date}</span>
                </div>
              ))}
        </div>
      </section>

      {/* ================================================================ */}
      {/* 2. FEATURED PORTAL HIGHLIGHTS + OFFICIAL ECOSYSTEM STRIP         */}
      {/* ================================================================ */}
      <section className="bg-slate-50/70 border-y border-slate-100 py-10">
        <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          {/* Ecosystem Boxes ("Official Website ↗" WATV Pattern) with Site Photos */}
          {visibleOfficialApps.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {visibleOfficialApps.map((app) => {
              const IconComp = app.icon;
              const isExternal = app.url.startsWith('http');
              const cardClass = 'group flex flex-col rounded-xl bg-white border border-slate-200/80 hover:border-[#0F294A]/40 hover:shadow-md transition overflow-hidden touch-manipulation cursor-pointer';
              const cardInner = (
                <>
                  {/* Site Preview Photo Banner */}
                  <div className={`relative aspect-[1200/630] w-full overflow-hidden bg-gradient-to-br ${app.fallbackBg || 'from-[#071B3B] to-[#173B6B]'} flex items-center justify-center`}>
                    <IconComp
                      className={
                        app.fullBleed
                          ? 'w-14 h-14 rounded-2xl shadow-lg group-hover:scale-105 transition-transform duration-500'
                          : 'w-10 h-10 text-white/90 group-hover:scale-110 transition-transform duration-500'
                      }
                    />
                    {app.image && (
                      <img
                        src={app.image}
                        alt={`${app.title} preview`}
                        loading="lazy"
                        className="absolute inset-0 w-full h-full object-contain group-hover:scale-105 transition-transform duration-500"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                  </div>

                  {/* Card Info */}
                  <div className="flex flex-col flex-1 justify-between p-4">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="space-y-1 min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 group-hover:text-[#0F294A] line-clamp-1">
                          {app.title}
                        </h4>
                        <p className="text-[11.5px] text-slate-500 leading-relaxed line-clamp-2">
                          {app.desc}
                        </p>
                      </div>
                      <span className="w-8 h-8 rounded-lg bg-slate-100 text-[#0F294A] flex items-center justify-center shrink-0 overflow-hidden">
                        <IconComp className={app.fullBleed ? 'w-8 h-8' : 'w-4 h-4'} />
                      </span>
                    </div>
                    <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 group-hover:text-[#0F294A]">
                      <span>Official Portal</span>
                      <ExternalLink className="w-3 h-3" />
                    </div>
                  </div>
                </>
              );
              return isExternal ? (
                <a
                  key={app.title}
                  href={app.url}
                  target="_blank"
                  rel="noreferrer"
                  className={cardClass}
                >
                  {cardInner}
                </a>
              ) : (
                <Link
                  key={app.title}
                  to={app.url}
                  className={cardClass}
                >
                  {cardInner}
                </Link>
              );
            })}
          </div>
          )}
        </div>
      </section>
    </div>
  );
}
