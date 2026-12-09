import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { launchEcosystemApp } from '../utils/sso';
import {
  Award,
  ClipboardCheck,
  BookOpen,
  Video,
  Search,
  ExternalLink,
  Shield,
  Lock,
  ChevronRight,
} from 'lucide-react';

export default function Footer() {
  const { currentUser, userProfile } = useAuth();
  const { t, isTelugu } = useLanguage();

  const ecosystemLinks = [
    {
      name: 'Eva',
      url: 'https://eva.sni.org.in',
      icon: Award,
      badge: 'eva.sni.org.in',
      isExternal: true,
    },
    {
      name: 'Evaluation',
      url: '/evaluation/',
      icon: ClipboardCheck,
      badge: 'System',
      isExternal: false,
    },
    {
      name: 'Gospel Diary',
      url: '/diary.html',
      icon: BookOpen,
      badge: 'Diary',
      isExternal: false,
    },
    {
      name: 'Videos Library',
      url: '/videos.html',
      icon: Video,
      badge: 'Media',
      isExternal: false,
    },
    {
      name: 'Word Search',
      url: '/wordsearch.html',
      icon: Search,
      badge: 'Study',
      isExternal: false,
    },
  ];

  return (
    <footer className="bg-white text-slate-600 border-t border-slate-200 selection:bg-amber-200 selection:text-[#0F294A]">
      {/* Subtle top gold hairline accent */}
      <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-[#C59B27]/50 to-transparent" />

      {/* Structured Multi-Column Institutional Footer */}
      <div className="w-full max-w-[1720px] mx-auto py-12 sm:py-14 px-3 sm:px-6 md:px-8 lg:px-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Column 1: Organization Seal & Mission (Spans 2 columns on desktop) */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3.5">
              <img
                src="/logo.png"
                alt="Super Natural Intelligence"
                className="w-12 h-12 object-contain"
              />
              <div className="flex flex-col justify-center">
                <span className="text-2xl font-black tracking-tight text-[#0F294A] leading-none font-sans">
                  SNI
                </span>
                <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.2em] text-[#9A6B16] uppercase leading-none mt-1">
                  SUPER NATURAL INTELLIGENCE
                </span>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 max-w-sm leading-relaxed">
              {isTelugu
                ? 'ఆరాధన, సత్య వాక్య అధ్యయనం, కుటుంబ ఐక్యత మరియు సంస్థ అనుసంధానిత సేవల ఏకీకృత వేదిక.'
                : 'A unified portal for worship resources, scripture study, fellowship updates, and connected ministry tools.'}
            </p>
          </div>

          {/* Column 2: Categories Navigation */}
          <div>
            <h4 className="text-[#0F294A] text-xs font-bold uppercase tracking-wider mb-4 border-b border-slate-200 pb-2 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C59B27]" />
              <span>{isTelugu ? 'విభాగాలు' : 'Categories'}</span>
            </h4>
            <ul className="space-y-2 text-xs text-slate-600">
              <li>
                <Link to="/" className="hover:text-[#0F294A] font-medium transition">
                  {isTelugu ? 'స్వాగతం' : 'Home'}
                </Link>
              </li>
              <li>
                <Link to="/category/worship" className="hover:text-[#0F294A] font-medium transition">
                  {isTelugu ? 'ఆరాధన' : 'Worship'}
                </Link>
              </li>
              <li>
                <Link to="/category/bible-truth" className="hover:text-[#0F294A] font-medium transition">
                  {isTelugu ? 'సత్యం' : 'Truth'}
                </Link>
              </li>
              <li>
                <Link to="/category/family" className="hover:text-[#0F294A] font-medium transition">
                  {isTelugu ? 'కుటుంబం' : 'Family'}
                </Link>
              </li>
              <li>
                <Link to="/category/grow" className="hover:text-[#0F294A] font-medium transition">
                  {isTelugu ? 'ఎదుగుదల' : 'Grow'}
                </Link>
              </li>
              <li>
                <Link to="/category/go-come" className="hover:text-[#0F294A] font-medium transition">
                  {isTelugu ? 'గో & కమ్' : 'Go & Come'}
                </Link>
              </li>
              <li>
                <Link to="/category/program" className="hover:text-[#0F294A] font-medium transition">
                  {isTelugu ? 'కార్యక్రమాలు' : 'Program'}
                </Link>
              </li>
              <li>
                <Link to="/category/more" className="hover:text-[#0F294A] font-medium transition">
                  {isTelugu ? 'మరిన్ని' : 'More'}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Ministry Tools */}
          <div>
            <h4 className="text-[#0F294A] text-xs font-bold uppercase tracking-wider mb-4 border-b border-slate-200 pb-2 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C59B27]" />
              <span>Web Ecosystem</span>
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-600">
              <li>
                <a
                  href="https://eva.sni.org.in"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#0F294A] font-medium transition flex items-center gap-1.5"
                >
                  <span>Eva (eva.sni.org.in)</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
              </li>
              <li>
                <a href="/evaluation/" className="hover:text-[#0F294A] font-medium transition">
                  Evaluation System
                </a>
              </li>
              <li>
                <a href="/diary.html" className="hover:text-[#0F294A] font-medium transition">
                  Gospel Diary (సువార్త డైరీ)
                </a>
              </li>
              <li>
                <a href="/videos.html" className="hover:text-[#0F294A] font-medium transition">
                  Videos & Sermon Archive
                </a>
              </li>
              <li>
                <a href="/wordsearch.html" className="hover:text-[#0F294A] font-medium transition">
                  Scripture Word Search
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Institutional Governance */}
          <div>
            <h4 className="text-[#0F294A] text-xs font-bold uppercase tracking-wider mb-4 border-b border-slate-200 pb-2 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C59B27]" />
              <span>Security & Access</span>
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-600">
              <li className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                <span>Cloud Firestore RBAC</span>
              </li>
              <li>
                <span>Firebase Auth TLS 1.3</span>
              </li>
              <li>
                <span>Sacred Feasts Calendar</span>
              </li>
              <li>
                <span>Member Verification Policy</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="bg-slate-50 border-t border-slate-200 py-5 px-3 sm:px-6 md:px-8 lg:px-12">
        <div className="w-full max-w-[1720px] mx-auto flex items-center justify-center text-xs text-slate-500">
          <p className="text-center tracking-wide">
            © 2026 <span className="text-[#0F294A] font-semibold">SNI — Super Natural Intelligence</span>. All Rights Reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
