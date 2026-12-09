import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import PortalIcon from './PortalIcon';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  ExternalLink,
  FileText,
  Globe,
  LayoutGrid,
  List as ListIcon,
  Plus,
  Search,
  Sparkles,
  Table2,
  Tv,
} from 'lucide-react';

const CATEGORY_IMAGES = {
  worship: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=85',
  'bible-truth': 'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=1000&q=85',
  family: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1000&q=85',
  grow: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=85',
  'go-come': 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=85',
  program: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1000&q=85',
  home: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1000&q=85',
  more: 'https://images.unsplash.com/photo-1458668383970-8ddd3927deed?auto=format&fit=crop&w=1000&q=85',
};

const PASTEL_TAGS = {
  worship: 'bg-[#DBEDDB] text-[#1C3829]',
  'bible-truth': 'bg-[#D3E5EF] text-[#183347]',
  family: 'bg-[#E8DEEE] text-[#412454]',
  grow: 'bg-[#FDECC8] text-[#402C1B]',
  'go-come': 'bg-[#FFE2DD] text-[#5D1715]',
  program: 'bg-[#F5E0E9] text-[#4C2337]',
  home: 'bg-[#E3E2E0] text-[#32302C]',
  more: 'bg-[#EEE0DA] text-[#442A1E]',
};

function extractMediaThumb(post, fallbackIdx = 0) {
  if (post?.imageUrl) return post.imageUrl;
  const html = post?.content || post?.contentEn || '';
  const ytMatch = html.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=))([\w-]{11})/);
  if (ytMatch) return `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`;
  const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch) return imgMatch[1];
  const keys = Object.values(CATEGORY_IMAGES);
  return (
    CATEGORY_IMAGES[(post?.categorySlug || '').toLowerCase()] ||
    keys[fallbackIdx % keys.length]
  );
}

function formatPostDate(post) {
  const raw = post?.createdAt;
  let d = null;
  if (raw?.toDate) d = raw.toDate();
  else if (raw?.seconds) d = new Date(raw.seconds * 1000);
  else if (raw) d = new Date(raw);
  if (!d || Number.isNaN(d.getTime())) return 'Recent';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function HomeCategoryCards({ recentUpdates = [], totalPublishedCount = 0 }) {
  const { portalStructure } = usePortal();
  const { isCategoryPermitted, isPagePermitted } = useAuth();
  const { isTelugu } = useLanguage();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState('table'); // 'table' | 'gallery' | 'list'
  const [activeCatFilter, setActiveCatFilter] = useState('all');
  const [dbSearch, setDbSearch] = useState('');

  const permitted = (portalStructure || []).filter(isCategoryPermitted);
  if (permitted.length === 0) return null;

  const categories = permitted.map((cat) => {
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
      desc: desc || 'Structured notes, sermons, and study sections.',
      image: CATEGORY_IMAGES[slug] || CATEGORY_IMAGES.worship,
      targetUrl,
    };
  });

  // Build database rows from live Firestore page_contents
  const filteredRows = recentUpdates
    .filter((item) => {
      const catLow = (item.categorySlug || '').toLowerCase();
      if (activeCatFilter !== 'all' && catLow !== activeCatFilter) return false;
      if (dbSearch.trim()) {
        const q = dbSearch.trim().toLowerCase();
        const titleStr = (item.title || item.titleEn || item.titleTe || '').toLowerCase();
        const pageStr = (item.pageSlug || '').toLowerCase();
        return titleStr.includes(q) || pageStr.includes(q) || catLow.includes(q);
      }
      return true;
    })
    .slice(0, viewMode === 'table' ? 12 : 9);

  const officialApps = [
    { name: 'Star Galaxy', url: 'https://star.sni.org.in', icon: Sparkles, desc: 'Interactive workspace & stars' },
    { name: 'Eva Portal', url: 'https://eva.sni.org.in', icon: Globe, desc: 'Ministry updates & links' },
    { name: 'Gospel Diary', url: '/diary.html', icon: BookOpen, desc: 'Daily journal & notes' },
    { name: 'Videos Archive', url: '/videos.html', icon: Tv, desc: 'Recorded sermons & sessions' },
  ];

  return (
    <div id="portal-cards" className="w-full max-w-[1080px] mx-auto px-4 sm:px-8 pb-12 space-y-12 font-sans text-[#37352F]">
      {/* ================================================================ */}
      {/* 1. NOTION DATABASE: NOTES, SERMONS & PORTAL RECORDS              */}
      {/* ================================================================ */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-base">🗂️</span>
            <h2 className="text-sm font-semibold text-[#37352F]">
              {isTelugu ? 'పోర్టల్ డేటాబేస్ & తాజా నోట్స్' : 'Portal Content Database'}
            </h2>
            <span className="text-[11px] font-medium text-[#787774] px-1.5 py-0.5 rounded bg-[rgba(55,53,47,0.06)]">
              {totalPublishedCount || recentUpdates.length} records
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Inline Database Filter Input */}
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[#9B9A97] absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                value={dbSearch}
                onChange={(e) => setDbSearch(e.target.value)}
                placeholder="Filter..."
                className="pl-7 pr-2.5 py-1 rounded-md border border-[#E9E9E7] bg-white text-xs text-[#37352F] placeholder-[#9B9A97] focus:outline-none focus:border-[#2383E2] w-36 sm:w-44"
              />
            </div>

            <Link
              to="/notes"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#2383E2] hover:bg-[#0070D7] text-white text-xs font-medium transition shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </Link>
          </div>
        </div>

        {/* Notion Database View Tabs + Category Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9E9E7] pb-1.5">
          <div className="flex items-center gap-1">
            {[
              { id: 'table', label: 'Table', icon: Table2 },
              { id: 'gallery', label: 'Gallery', icon: LayoutGrid },
              { id: 'list', label: 'List', icon: ListIcon },
            ].map((tab) => {
              const TabIcon = tab.icon;
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[rgba(55,53,47,0.08)] text-[#37352F] font-semibold'
                      : 'text-[#787774] hover:bg-[rgba(55,53,47,0.05)] hover:text-[#37352F]'
                  }`}
                >
                  <TabIcon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveCatFilter('all')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer transition ${
                activeCatFilter === 'all'
                  ? 'bg-[#37352F] text-white'
                  : 'text-[#787774] hover:bg-[rgba(55,53,47,0.06)]'
              }`}
            >
              All
            </button>
            {categories.slice(0, 5).map((c) => (
              <button
                key={c.slug}
                type="button"
                onClick={() => setActiveCatFilter(c.slug)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer transition ${
                  activeCatFilter === c.slug
                    ? 'bg-[#37352F] text-white'
                    : 'text-[#787774] hover:bg-[rgba(55,53,47,0.06)]'
                }`}
              >
                {c.title}
              </button>
            ))}
          </div>
        </div>

        {/* VIEW 1: AUTHENTIC NOTION TABLE VIEW */}
        {viewMode === 'table' && (
          <div className="overflow-x-auto rounded-lg border border-[#E9E9E7] bg-white">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[#E9E9E7] text-[#787774] text-xs font-medium bg-[#FBFBFA]">
                  <th className="py-2 px-3 border-r border-[#E9E9E7] w-[44%]">Aa Name</th>
                  <th className="py-2 px-3 border-r border-[#E9E9E7]">⊞ Category</th>
                  <th className="py-2 px-3 border-r border-[#E9E9E7] hidden sm:table-cell">≡ Section</th>
                  <th className="py-2 px-3 border-r border-[#E9E9E7] hidden md:table-cell">📅 Updated</th>
                  <th className="py-2 px-3 text-right w-16">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E9E7]">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-[#787774]">
                      No matching Notion records found.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((item) => {
                    const catLow = (item.categorySlug || 'worship').toLowerCase();
                    const tagClass = PASTEL_TAGS[catLow] || 'bg-slate-100 text-slate-700';
                    const targetUrl = `/Home/${item.categorySlug || 'worship'}/${item.pageSlug || 'sermons'}/${item.id}`;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => navigate(targetUrl)}
                        className="group hover:bg-[rgba(55,53,47,0.04)] cursor-pointer transition-colors"
                      >
                        <td className="py-2 px-3 border-r border-[#E9E9E7] font-medium text-[#37352F]">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm shrink-0">{item.icon || '📄'}</span>
                            <span className="truncate max-w-[260px] sm:max-w-[360px]">
                              {item.title || item.titleEn || item.titleTe || 'Untitled Note'}
                            </span>
                          </div>
                        </td>
                        <td className="py-2 px-3 border-r border-[#E9E9E7]">
                          <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium capitalize ${tagClass}`}>
                            {catLow.replace(/-/g, ' ')}
                          </span>
                        </td>
                        <td className="py-2 px-3 border-r border-[#E9E9E7] text-xs text-[#787774] uppercase hidden sm:table-cell">
                          {item.pageSlug || '—'}
                        </td>
                        <td className="py-2 px-3 border-r border-[#E9E9E7] text-xs text-[#787774] hidden md:table-cell whitespace-nowrap">
                          {formatPostDate(item)}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded border border-[#E9E9E7] bg-white text-[10px] font-semibold text-[#787774] group-hover:text-[#37352F] group-hover:border-[#37352F]/30 transition">
                            Open ↗
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW 2: NOTION GALLERY VIEW */}
        {viewMode === 'gallery' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
            {filteredRows.map((item, idx) => {
              const catLow = (item.categorySlug || 'worship').toLowerCase();
              const tagClass = PASTEL_TAGS[catLow] || 'bg-slate-100 text-slate-700';
              const targetUrl = `/Home/${item.categorySlug || 'worship'}/${item.pageSlug || 'sermons'}/${item.id}`;
              return (
                <div
                  key={item.id}
                  onClick={() => navigate(targetUrl)}
                  className="group rounded-lg border border-[#E9E9E7] bg-white overflow-hidden cursor-pointer hover:bg-[rgba(55,53,47,0.02)] hover:shadow-sm transition"
                >
                  <div className="aspect-[16/9] bg-[#F7F6F3] overflow-hidden border-b border-[#E9E9E7]">
                    <img
                      src={extractMediaThumb(item, idx)}
                      alt={item.title || 'Note thumbnail'}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-3 space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold text-[13.5px] text-[#37352F]">
                      <span>{item.icon || '📄'}</span>
                      <span className="truncate">{item.title || item.titleEn || item.titleTe || 'Untitled'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className={`px-1.5 py-0.5 rounded font-medium capitalize ${tagClass}`}>
                        {catLow.replace(/-/g, ' ')}
                      </span>
                      <span className="text-[#9B9A97]">{formatPostDate(item)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* VIEW 3: NOTION CLEAN LIST VIEW */}
        {viewMode === 'list' && (
          <div className="rounded-lg border border-[#E9E9E7] bg-white divide-y divide-[#E9E9E7]">
            {filteredRows.map((item) => {
              const catLow = (item.categorySlug || 'worship').toLowerCase();
              const tagClass = PASTEL_TAGS[catLow] || 'bg-slate-100 text-slate-700';
              const targetUrl = `/Home/${item.categorySlug || 'worship'}/${item.pageSlug || 'sermons'}/${item.id}`;
              return (
                <div
                  key={item.id}
                  onClick={() => navigate(targetUrl)}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[rgba(55,53,47,0.04)] cursor-pointer transition"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 text-[#9B9A97] shrink-0" />
                    <span className="text-[13px] font-medium text-[#37352F] truncate">
                      {item.title || item.titleEn || item.titleTe || 'Untitled'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-[11px]">
                    <span className={`px-1.5 py-0.5 rounded font-medium capitalize ${tagClass}`}>
                      {item.pageSlug || catLow}
                    </span>
                    <span className="text-[#9B9A97] hidden sm:inline">{formatPostDate(item)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ================================================================ */}
      {/* 2. NOTION TEAMSPACES / PORTAL CATEGORIES WIKI DIRECTORY          */}
      {/* ================================================================ */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-base">📚</span>
            <h2 className="text-sm font-semibold text-[#37352F]">
              {isTelugu ? 'టీమ్‌స్పేస్ విభాగాలు (Wiki)' : 'Workspace Sections & Wiki Pages'}
            </h2>
          </div>
          <Link
            to="/category/worship"
            className="text-xs font-medium text-[#787774] hover:text-[#37352F] inline-flex items-center gap-1"
          >
            <span>Browse All</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {categories.map((cat) => (
            <div
              key={cat.categorySlug}
              onClick={() => navigate(cat.targetUrl)}
              className="group cursor-pointer rounded-lg border border-[#E9E9E7] bg-white p-3.5 hover:bg-[rgba(55,53,47,0.025)] transition flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-[rgba(55,53,47,0.06)] text-[#37352F] flex items-center justify-center shrink-0">
                      <PortalIcon name={cat.iconName || 'BookOpen'} className="w-3.5 h-3.5" />
                    </span>
                    <h3 className="text-[13.5px] font-semibold text-[#37352F] truncate">
                      {cat.title}
                    </h3>
                  </div>
                  <span className="text-[10.5px] font-medium text-[#9B9A97] shrink-0">
                    {cat.allPages.length}
                  </span>
                </div>
                <p className="text-xs text-[#787774] line-clamp-2 leading-relaxed">
                  {cat.desc}
                </p>
              </div>

              {cat.rootPages.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-[#E9E9E7] space-y-1">
                  {cat.rootPages.slice(0, 3).map((rp) => (
                    <div
                      key={rp.pageSlug}
                      className="text-[11.5px] text-[#5F5E5B] flex items-center gap-1.5 truncate"
                    >
                      <FileText className="w-3 h-3 text-[#9B9A97] shrink-0" />
                      <span className="truncate">{rp.titleEn || rp.title || rp.pageSlug}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ================================================================ */}
      {/* 3. CONNECTED APPS & QUICK TOOLS (Notion Link Blocks)             */}
      {/* ================================================================ */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#787774]" />
          <h2 className="text-sm font-semibold text-[#37352F]">
            {isTelugu ? 'అనుసంధానిత పోర్టల్స్' : 'Connected SNI Portals'}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {officialApps.map((app) => {
            const IconComp = app.icon;
            return (
              <a
                key={app.name}
                href={app.url}
                target={app.url.startsWith('http') ? '_blank' : '_self'}
                rel={app.url.startsWith('http') ? 'noreferrer' : undefined}
                className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#E9E9E7] bg-white hover:bg-[rgba(55,53,47,0.03)] transition group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-md bg-[rgba(55,53,47,0.06)] text-[#37352F] flex items-center justify-center shrink-0">
                    <IconComp className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#37352F] truncate">{app.name}</div>
                    <div className="text-[11px] text-[#787774] truncate">{app.desc}</div>
                  </div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-[#9B9A97] group-hover:text-[#37352F] shrink-0" />
              </a>
            );
          })}
        </div>
      </section>
    </div>
  );
}
