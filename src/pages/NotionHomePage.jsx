import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Plus,
  Clock,
  Star,
  Database,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotionWorkspace } from '../context/NotionWorkspaceContext';

export default function NotionHomePage() {
  const { currentUser, userProfile } = useAuth();
  const { isDark } = useTheme();
  const { pages, loading, createPage } = useNotionWorkspace();
  const navigate = useNavigate();

  const displayName =
    userProfile?.displayName ||
    currentUser?.displayName ||
    currentUser?.email?.split('@')[0] ||
    'SNI Member';

  const greeting = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const recentPages = useMemo(() => {
    return [...pages]
      .sort((a, b) => {
        const tA = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : a.updatedAt?.seconds || 0;
        const tB = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : b.updatedAt?.seconds || 0;
        return tB - tA;
      })
      .slice(0, 8);
  }, [pages]);

  const favoritePages = useMemo(() => pages.filter((p) => p.isFavorite), [pages]);
  const databasePages = useMemo(() => pages.filter((p) => p.isDatabase), [pages]);

  const handleNewPage = async (asDatabase = false) => {
    const newId = await createPage({
      parentId: null,
      title: '',
      isDatabase: asDatabase,
    });
    if (newId) navigate(`/page/${newId}`);
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center text-[#9B9A97]">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  return (
    <div
      className={`min-h-[calc(100vh-44px)] px-6 sm:px-10 py-10 sm:py-14 transition-colors ${
        isDark ? 'bg-[#191919] text-[#EDEDEC]' : 'bg-white text-[#37352F]'
      }`}
    >
      <div className="max-w-[820px] mx-auto space-y-10">
        {/* Clean Centered Notion Greeting */}
        <div className="text-center space-y-3 pt-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {greeting}, {displayName}
          </h1>

          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleNewPage(false)}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md bg-[#2383E2] hover:bg-[#1a73cc] text-white text-[13px] font-medium transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New page</span>
            </button>
            <button
              type="button"
              onClick={() => handleNewPage(true)}
              className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md border text-[13px] font-medium transition cursor-pointer ${
                isDark
                  ? 'border-white/[0.12] hover:bg-white/[0.06] text-neutral-200'
                  : 'border-[#E9E9E7] hover:bg-[rgba(55,53,47,0.04)] text-[#37352F]'
              }`}
            >
              <Database className="w-3.5 h-3.5 opacity-75" />
              <span>New database</span>
            </button>
          </div>
        </div>

        {/* Favorites */}
        {favoritePages.length > 0 && (
          <section className="space-y-3">
            <div
              className={`flex items-center gap-1.5 text-[12px] font-medium ${
                isDark ? 'text-neutral-400' : 'text-[#787774]'
              }`}
            >
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span>Favorites</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {favoritePages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => navigate(`/page/${p.id}`)}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition cursor-pointer ${
                    isDark
                      ? 'bg-[#202020] border-white/[0.08] hover:border-white/[0.18]'
                      : 'bg-white border-[#E9E9E7] hover:bg-[rgba(55,53,47,0.03)]'
                  }`}
                >
                  {p.icon ? (
                    <span className="text-lg leading-none shrink-0">{p.icon}</span>
                  ) : (
                    <FileText className="w-4 h-4 opacity-60 shrink-0" />
                  )}
                  <span className="text-[13.5px] font-medium truncate">
                    {p.title || 'Untitled'}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Recently Visited */}
        <section className="space-y-3">
          <div
            className={`flex items-center gap-1.5 text-[12px] font-medium ${
              isDark ? 'text-neutral-400' : 'text-[#787774]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Recently visited</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {recentPages.map((page) => {
              const updatedText = page.updatedAt?.toDate
                ? page.updatedAt.toDate().toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })
                : 'Just now';

              return (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => navigate(`/page/${page.id}`)}
                  className={`group rounded-2xl border overflow-hidden text-left transition cursor-pointer flex flex-col justify-between min-h-[126px] ${
                    isDark
                      ? 'bg-[#202020] border-white/[0.08] hover:border-white/[0.18]'
                      : 'bg-white border-[#E9E9E7] hover:border-[#D3D1CB] shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
                  }`}
                >
                  {/* Subtle Top Cover Strip */}
                  <div
                    className={`h-11 w-full relative ${
                      page.coverUrl
                        ? ''
                        : isDark
                          ? 'bg-white/[0.04]'
                          : 'bg-[#F7F6F3]'
                    }`}
                  >
                    {page.coverUrl && (
                      <img
                        src={page.coverUrl}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div
                      className={`absolute -bottom-3 left-3.5 w-7 h-7 rounded-md flex items-center justify-center border ${
                        isDark
                          ? 'bg-[#252525] border-white/[0.1]'
                          : 'bg-white border-[#E9E9E7]'
                      }`}
                    >
                      {page.icon ? (
                        <span className="text-base leading-none">{page.icon}</span>
                      ) : page.isDatabase ? (
                        <Database className="w-3.5 h-3.5 opacity-60" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 opacity-60" />
                      )}
                    </div>
                  </div>

                  <div className="px-3.5 pt-5 pb-3 space-y-1">
                    <div className="text-[13.5px] font-medium truncate group-hover:underline">
                      {page.title || 'Untitled'}
                    </div>
                    <div
                      className={`text-[11px] ${
                        isDark ? 'text-neutral-500' : 'text-[#9B9A97]'
                      }`}
                    >
                      {updatedText}
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Always offer quick + New Page tile */}
            <button
              type="button"
              onClick={() => handleNewPage(false)}
              className={`rounded-2xl border border-dashed min-h-[126px] flex flex-col items-center justify-center gap-2 transition cursor-pointer ${
                isDark
                  ? 'border-white/[0.12] text-neutral-400 hover:bg-white/[0.04] hover:text-neutral-200'
                  : 'border-[#E9E9E7] text-[#9B9A97] hover:bg-[rgba(55,53,47,0.03)] hover:text-[#37352F]'
              }`}
            >
              <Plus className="w-5 h-5" />
              <span className="text-[12.5px] font-medium">New page</span>
            </button>
          </div>
        </section>

        {/* Databases Shortcut Section */}
        {databasePages.length > 0 && (
          <section className="space-y-3">
            <div
              className={`flex items-center gap-1.5 text-[12px] font-medium ${
                isDark ? 'text-neutral-400' : 'text-[#787774]'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>Workspace Databases</span>
            </div>
            <div
              className={`rounded-xl border divide-y ${
                isDark
                  ? 'bg-[#202020] border-white/[0.08] divide-white/[0.06]'
                  : 'bg-white border-[#E9E9E7] divide-[#E9E9E7]'
              }`}
            >
              {databasePages.map((dbPage) => (
                <button
                  key={dbPage.id}
                  type="button"
                  onClick={() => navigate(`/page/${dbPage.id}`)}
                  className={`w-full flex items-center justify-between px-4 py-2.5 text-left transition cursor-pointer ${
                    isDark ? 'hover:bg-white/[0.04]' : 'hover:bg-[rgba(55,53,47,0.03)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 text-[13.5px] font-medium">
                    {dbPage.icon ? (
                      <span>{dbPage.icon}</span>
                    ) : (
                      <Database className="w-4 h-4 opacity-60" />
                    )}
                    <span>{dbPage.title || 'Untitled Database'}</span>
                  </span>
                  <span
                    className={`text-[12px] ${
                      isDark ? 'text-neutral-500' : 'text-[#9B9A97]'
                    }`}
                  >
                    Open ↗
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Quick Notion Tips Footer */}
        <div
          className={`pt-4 border-t flex items-center justify-center gap-2 text-[12px] ${
            isDark ? 'border-white/[0.07] text-neutral-500' : 'border-[#E9E9E7] text-[#9B9A97]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Tip: Press Ctrl+K to search anywhere, or type / inside any page for Notion blocks & embeds.</span>
        </div>
      </div>
    </div>
  );
}
