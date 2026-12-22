import { Sparkles, ClipboardCheck, BookOpen, Video, Search } from 'lucide-react';
import ExamIcon from '../components/ExamIcon';
import CountIcon from '../components/CountIcon';
import GameIcon from '../components/GameIcon';
import WorshipIcon from '../components/WorshipIcon';
import InfoIcon from '../components/InfoIcon';
import DaysIcon from '../components/DaysIcon';
import PbclIcon from '../components/PbclIcon';

export { ExamIcon, CountIcon, GameIcon, WorshipIcon, InfoIcon, DaysIcon, PbclIcon };

export const ECOSYSTEM_APPS = [
  {
    slug: 'star-galaxy',
    name: 'Star Galaxy',
    iframeSrc: 'https://star.sni.org.in',
    standaloneUrl: 'https://star.sni.org.in',
    icon: Sparkles,
    color: 'text-amber-600 bg-amber-50',
    isExternalHost: true,
  },
  {
    slug: 'exam',
    name: 'Exam',
    iframeSrc: 'https://exam.sni.org.in',
    standaloneUrl: 'https://exam.sni.org.in',
    icon: ExamIcon,
    color: 'bg-transparent overflow-hidden',
    fullBleed: true,
    isExternalHost: true,
  },
  {
    slug: 'evaluation',
    name: 'Evaluation',
    iframeSrc: '/evaluation/?embed=1',
    standaloneUrl: '/evaluation/',
    icon: ClipboardCheck,
    color: 'text-emerald-600 bg-emerald-50',
    isExternalHost: false,
  },
  {
    slug: 'diary',
    name: 'Gospel Diary',
    iframeSrc: '/diary.html?embed=1',
    standaloneUrl: '/diary.html',
    icon: BookOpen,
    color: 'text-sky-600 bg-sky-50',
    isExternalHost: false,
  },
  {
    slug: 'videos',
    name: 'Videos Library',
    iframeSrc: '/videos.html?embed=1',
    standaloneUrl: '/videos.html',
    icon: Video,
    color: 'text-rose-600 bg-rose-50',
    isExternalHost: false,
  },
  {
    slug: 'game',
    name: 'Game',
    iframeSrc: 'https://game.sni.org.in/?embed=1',
    fallbackIframeSrc: '/game/?embed=1',
    healthCheckUrl: 'https://game.sni.org.in/icon.svg',
    standaloneUrl: 'https://game.sni.org.in',
    icon: GameIcon,
    color: 'bg-transparent overflow-hidden',
    fullBleed: true,
    isExternalHost: true,
    forwardQueryParams: true,
  },
  {
    slug: 'count',
    name: 'Count',
    iframeSrc: 'https://count.sni.org.in',
    standaloneUrl: 'https://count.sni.org.in',
    icon: CountIcon,
    color: 'bg-transparent overflow-hidden',
    fullBleed: true,
    isExternalHost: true,
  },
  {
    slug: 'worship',
    name: 'Worship',
    iframeSrc: 'https://worship.sni.org.in',
    standaloneUrl: 'https://worship.sni.org.in',
    icon: WorshipIcon,
    color: 'bg-transparent overflow-hidden',
    fullBleed: true,
    isExternalHost: true,
  },
  {
    slug: 'info',
    name: 'Info',
    iframeSrc: 'https://info.sni.org.in',
    standaloneUrl: 'https://info.sni.org.in',
    icon: InfoIcon,
    color: 'bg-transparent overflow-hidden',
    fullBleed: true,
    isExternalHost: true,
  },
  {
    slug: 'days',
    name: 'Days',
    iframeSrc: 'https://days.sni.org.in',
    standaloneUrl: 'https://days.sni.org.in',
    icon: DaysIcon,
    color: 'bg-transparent overflow-hidden',
    fullBleed: true,
    isExternalHost: true,
  },
  {
    slug: 'pbcl',
    name: 'PBCL',
    iframeSrc: 'https://pbcl.sni.org.in',
    standaloneUrl: 'https://pbcl.sni.org.in',
    icon: PbclIcon,
    color: 'bg-transparent overflow-hidden',
    fullBleed: true,
    isExternalHost: true,
  },
];

// Kept for backward compatibility of existing /app/wordsearch bookmarks & free-game links
const LEGACY_ECOSYSTEM_APPS = [
  {
    slug: 'wordsearch',
    name: 'Word Search',
    iframeSrc: '/wordsearch.html?embed=1',
    standaloneUrl: '/wordsearch.html',
    icon: Search,
    color: 'text-violet-600 bg-violet-50',
    isExternalHost: false,
  },
];

export function findEcosystemAppBySlug(slug) {
  const clean = (slug || '').toLowerCase().trim();
  return (
    ECOSYSTEM_APPS.find((app) => app.slug === clean) ||
    LEGACY_ECOSYSTEM_APPS.find((app) => app.slug === clean) ||
    null
  );
}

export function resolveEcosystemRoute(url = '') {
  const normalized = (url || '').toLowerCase().trim();
  if (!normalized) return null;
  if (normalized.startsWith('/app/')) return normalized;
  if (normalized.includes('star.sni.org.in')) return '/app/star-galaxy';
  if (normalized.includes('exam.sni.org.in')) return '/app/exam';
  if (normalized.includes('/evaluation')) return '/app/evaluation';
  if (normalized.includes('diary')) return '/app/diary';
  if (normalized.includes('videos')) return '/app/videos';
  if (normalized.includes('game.sni.org.in/wordsearch')) return '/app/wordsearch';
  if (normalized.includes('game.sni.org.in')) return '/app/game';
  if (normalized.includes('wordsearch')) return '/app/wordsearch';
  if (normalized.includes('count.sni.org.in')) return '/app/count';
  if (normalized.includes('worship.sni.org.in')) return '/app/worship';
  if (normalized.includes('info.sni.org.in')) return '/app/info';
  if (normalized.includes('days.sni.org.in')) return '/app/days';
  if (normalized.includes('pbcl.sni.org.in')) return '/app/pbcl';
  return null;
}
