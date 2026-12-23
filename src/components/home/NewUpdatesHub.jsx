import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Search,
  X,
  Calendar,
  Clock,
  ArrowUpRight,
  LayoutGrid,
  List,
  Bell,
  FileText,
  CalendarCheck,
  CalendarClock,
  Megaphone,
  FolderPlus,
  RefreshCw,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { useLanguage } from '../../context/LanguageContext';
import { cleanObjectReplacementChars } from '../../utils/fontManager';
import { getItemTimestampMs, getTodayYMD } from '../../utils/calendarRecurrence';

function stripHtml(raw = '') {
  return cleanObjectReplacementChars(String(raw || ''))
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatRelativeTime(ms) {
  if (!ms) return 'Recent';
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function NewUpdatesHub({ isAdmin = false }) {
  const { pageContents, announcements, customPages, allAvailablePages } = usePortal();
  const { isTelugu } = useLanguage();
  const navigate = useNavigate();

  const [filterKind, setFilterKind] = useState('post'); // all | today | week | post | event | schedule | announcement | page
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('grid');

  const pageMetaMap = useMemo(() => {
    const map = new Map();
    (allAvailablePages || []).forEach((p) => {
      if (p?.pageSlug) map.set(p.pageSlug.toLowerCase(), p);
    });
    return map;
  }, [allAvailablePages]);

  // Automatically aggregate every newly created/updated item across the entire SNI website, newest at top
  const feedItems = useMemo(() => {
    const list = [];

    (pageContents || []).forEach((docItem) => {
      if (!isAdmin && docItem.visible === false) return;
      const slug = (docItem.pageSlug || '').toLowerCase();
      const kind =
        docItem.itemType === 'event' || slug === 'events'
          ? 'event'
          : docItem.itemType === 'schedule' || slug === 'schedule'
          ? 'schedule'
          : 'post';
      const meta = pageMetaMap.get(slug);
      const ts = getItemTimestampMs(docItem);
      const cat = docItem.categorySlug || meta?.categorySlug || 'worship';
      const pg = docItem.pageSlug || 'sermons';
      const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

      list.push({
        uid: `content-${docItem.id}`,
        id: docItem.id,
        kind,
        title: cleanObjectReplacementChars(docItem.title || docItem.titleEn || docItem.titleTe || 'Untitled'),
        summary: stripHtml(docItem.desc || docItem.content || docItem.descEn || ''),
        imageUrl: docItem.imageUrl || null,
        categoryTitle: meta?.categoryTitle || cap(cat),
        pageTitle: meta?.title || cap(pg),
        eventDate: docItem.eventDate || docItem.date || null,
        eventTime: docItem.eventTime || docItem.time || null,
        timestampMs: ts,
        route:
          kind === 'event'
            ? `/page/home/events`
            : kind === 'schedule'
            ? `/page/home/schedule`
            : `/Home/${cap(cat)}/${cap(pg)}/${docItem.id}`,
        raw: docItem,
      });
    });

    (announcements || []).forEach((ann) => {
      const ts = getItemTimestampMs(ann);
      list.push({
        uid: `ann-${ann.id}`,
        id: ann.id,
        kind: 'announcement',
        title: cleanObjectReplacementChars(ann.title || ann.titleEn || ann.titleTe || 'Announcement'),
        summary: stripHtml(ann.desc || ann.content || ann.descEn || ''),
        imageUrl: ann.imageUrl || null,
        categoryTitle: 'Home',
        pageTitle: 'Announcements',
        eventDate: ann.date || null,
        eventTime: null,
        timestampMs: ts,
        route: `/Home/Home/Announcements/${ann.id}`,
        raw: ann,
      });
    });

    (customPages || []).forEach((cp) => {
      if (!cp?.pageSlug) return;
      const ts = getItemTimestampMs(cp);
      list.push({
        uid: `page-${cp.id || cp.pageSlug}`,
        id: cp.id || cp.pageSlug,
        kind: 'page',
        title: cp.title || cp.titleEn || cp.pageSlug,
        summary: cp.description || `New portal section added under ${cp.categorySlug || 'Home'}`,
        imageUrl: null,
        categoryTitle: cp.categoryTitle || cp.categorySlug || 'Portal',
        pageTitle: 'New Section',
        eventDate: null,
        eventTime: null,
        timestampMs: ts,
        route: `/page/${cp.categorySlug || 'home'}/${cp.pageSlug}`,
        raw: cp,
      });
    });

    list.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
    return list;
  }, [pageContents, announcements, customPages, pageMetaMap, isAdmin]);

  const nowMs = Date.now();
  const todayYMD = getTodayYMD();

  const stats = useMemo(() => {
    const dayAgo = nowMs - 86400000;
    const weekAgo = nowMs - 7 * 86400000;
    return {
      total: feedItems.length,
      today: feedItems.filter((i) => i.timestampMs >= dayAgo || i.eventDate === todayYMD).length,
      week: feedItems.filter((i) => i.timestampMs >= weekAgo).length,
      posts: feedItems.filter((i) => i.kind === 'post').length,
      events: feedItems.filter((i) => i.kind === 'event').length,
      schedules: feedItems.filter((i) => i.kind === 'schedule').length,
    };
  }, [feedItems, nowMs, todayYMD]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const dayAgo = nowMs - 86400000;
    const weekAgo = nowMs - 7 * 86400000;

    return feedItems.filter((item) => {
      if (filterKind === 'today' && item.timestampMs < dayAgo && item.eventDate !== todayYMD) return false;
      if (filterKind === 'week' && item.timestampMs < weekAgo) return false;
      if (['post', 'event', 'schedule', 'announcement', 'page'].includes(filterKind) && item.kind !== filterKind) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.pageTitle.toLowerCase().includes(q) ||
        item.categoryTitle.toLowerCase().includes(q)
      );
    });
  }, [feedItems, filterKind, search, nowMs, todayYMD]);

  const kindBadge = (kind) => {
    switch (kind) {
      case 'event':
        return { label: 'Event', icon: CalendarCheck, cls: 'bg-purple-50 text-purple-700 border-purple-200' };
      case 'schedule':
        return { label: 'Schedule', icon: CalendarClock, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      case 'announcement':
        return { label: 'Announcement', icon: Megaphone, cls: 'bg-rose-50 text-rose-700 border-rose-200' };
      case 'page':
        return { label: 'New Page', icon: FolderPlus, cls: 'bg-sky-50 text-sky-700 border-sky-200' };
      default:
        return { label: 'Post / Content', icon: FileText, cls: 'bg-amber-50 text-amber-800 border-amber-200' };
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Automation Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#071B3B] via-[#0F294A] to-[#173B6B] text-white p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[#F4B942] text-[11px] font-black uppercase tracking-wider">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '6s' }} />
              <span>{isTelugu ? 'ఆటోమేటిక్ లైవ్ అప్‌డేట్స్' : 'Auto-Synced Live Updates'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isTelugu ? 'కొత్త అప్‌డేట్స్ ఫీడ్' : 'Latest Website Updates'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl">
              {isTelugu
                ? 'వెబ్‌సైట్‌లో ఎక్కడ కొత్త పోస్ట్, ఈవెంట్, షెడ్యూల్ లేదా ప్రకటన జోడించినా ఆటోమేటిక్‌గా ఇక్కడ పైభాగంలో కనిపిస్తాయి.'
                : 'Every new post, sermon, event, schedule, and section added anywhere across SNI automatically surfaces here in real time — newest at the top.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="px-4 py-3 rounded-2xl bg-white/10 border border-white/15 text-center">
              <div className="text-xl font-black text-[#F4B942]">{stats.today}</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-200">Today</div>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-white/10 border border-white/15 text-center">
              <div className="text-xl font-black text-emerald-300">{stats.week}</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-200">This Week</div>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-white/10 border border-white/15 text-center">
              <div className="text-xl font-black text-white">{stats.total}</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-200">All Items</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Pills + Search + View Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/90 p-3.5 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `All (${stats.total})` },
            { id: 'today', label: `Today (${stats.today})` },
            { id: 'week', label: `This Week (${stats.week})` },
            { id: 'post', label: `Posts (${stats.posts})` },
            { id: 'event', label: `Events (${stats.events})` },
            { id: 'schedule', label: `Schedules (${stats.schedules})` },
            { id: 'announcement', label: 'Announcements' },
            { id: 'page', label: 'New Pages' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterKind(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                filterKind === tab.id
                  ? 'bg-[#071B3B] text-[#F4B942] shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search updates..."
              className="w-full pl-8 pr-8 py-1.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#C59B27]/40"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg cursor-pointer ${viewMode === 'grid' ? 'bg-[#071B3B] text-[#F4B942]' : 'text-slate-500'}`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg cursor-pointer ${viewMode === 'list' ? 'bg-[#071B3B] text-[#F4B942]' : 'text-slate-500'}`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Live Updates Feed */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center rounded-3xl border border-dashed border-slate-300 bg-slate-50/50 space-y-2">
          <Bell className="w-8 h-8 text-[#C59B27] mx-auto" />
          <p className="text-sm font-bold text-slate-800">No updates match this filter yet.</p>
          <p className="text-xs text-slate-500">New posts, events, and schedules across SNI will appear here automatically.</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const badge = kindBadge(item.kind);
            const Icon = badge.icon;
            const isRecent = item.timestampMs > 0 && nowMs - item.timestampMs < 48 * 3600000;
            return (
              <article
                key={item.uid}
                onClick={() => navigate(item.route)}
                className="group rounded-2xl bg-white border border-slate-200 hover:border-[#C59B27] hover:shadow-lg transition overflow-hidden flex flex-col cursor-pointer"
              >
                {item.imageUrl && (
                  <div className="aspect-video w-full overflow-hidden bg-slate-100">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  </div>
                )}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}>
                        <Icon className="w-3 h-3" />
                        <span>{badge.label}</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isRecent && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black uppercase tracking-wider">
                            NEW
                          </span>
                        )}
                        <span className="text-[11px] font-semibold text-slate-400">
                          {formatRelativeTime(item.timestampMs)}
                        </span>
                      </div>
                    </div>

                    <h3 className="font-extrabold text-sm sm:text-base text-[#071B3B] group-hover:text-[#9A6B16] transition line-clamp-2">
                      {item.title}
                    </h3>

                    {item.summary && (
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{item.summary}</p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-bold text-slate-700 truncate">
                      {item.categoryTitle} › {item.pageTitle}
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-bold text-[#9A6B16] shrink-0">
                      Open <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          {filtered.map((item) => {
            const badge = kindBadge(item.kind);
            const Icon = badge.icon;
            const isRecent = item.timestampMs > 0 && nowMs - item.timestampMs < 48 * 3600000;
            return (
              <div
                key={item.uid}
                onClick={() => navigate(item.route)}
                className="p-4 hover:bg-amber-50/40 transition flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.title} className="w-16 h-12 rounded-xl object-cover shrink-0 border border-slate-200" />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 text-[#071B3B]">
                      <Icon className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}>
                        {badge.label}
                      </span>
                      {isRecent && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black uppercase">
                          NEW
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500 font-semibold">
                        {item.categoryTitle} › {item.pageTitle}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm text-[#071B3B] truncate">{item.title}</h3>
                    {item.summary && <p className="text-xs text-slate-500 truncate">{item.summary}</p>}
                  </div>
                </div>

                <div className="text-right shrink-0 space-y-1">
                  <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1 justify-end">
                    <Clock className="w-3 h-3" />
                    {formatRelativeTime(item.timestampMs)}
                  </div>
                  {item.eventDate && (
                    <div className="text-[10px] font-semibold text-[#9A6B16] flex items-center gap-1 justify-end">
                      <Calendar className="w-3 h-3" /> {item.eventDate}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
