import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import { useLongPressReorder } from '../hooks/useLongPressReorder';
import PortalIcon from './PortalIcon';
import {
  LogIn,
  LogOut,
  Menu,
  X,
  Shield,
  ChevronDown,
  ChevronRight,
  User,
  ArrowRight,
  ExternalLink,
  Lock,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  GripVertical,
} from 'lucide-react';

/**
 * Recursive Multi-Level Dropdown Item for Pages & Subpages
 * - Level 1: Parent Pages
 * - Level 2: Subpages (expandable list: "kindaki list laga ravali")
 * - Level 3: Child pages (expandable list: "akkada list mida click chesthe inka oka list ravali")
 */
function HierarchicalDropdownItem({
  page,
  allPages,
  categorySlug,
  isTelugu,
  onNavigate,
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const navigate = useNavigate();
  const pageTitle = isTelugu ? page.titleTe || page.titleEn : page.titleEn || page.titleTe;

  // Direct children of this page
  const childPages = allPages.filter(
    (p) => (p.parentPageSlug || '').toLowerCase() === (page.pageSlug || '').toLowerCase()
  );
  const hasChildren = childPages.length > 0;

  // Use direct href navigation to guarantee page content updates on click.
  const handleNavClick = (e, url) => {
    e.preventDefault();
    if (onNavigate) onNavigate();
    window.location.href = url;
  };

  return (
    <div
      className="flex flex-col"
      onMouseEnter={() => {
        if (hasChildren) setIsExpanded(true);
      }}
      onMouseLeave={() => {
        setIsExpanded(false);
      }}
    >
      <div className="flex items-center justify-between rounded-lg hover:bg-slate-100/90 group text-xs font-medium transition-colors">
        {page.externalUrl ? (
          <a
            href={page.externalUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => { setTimeout(() => { if (onNavigate) onNavigate(); }, 0); }}
            className="flex items-center gap-2 px-2 py-1.5 flex-1 min-w-0 text-slate-700 hover:text-[#0F294A]"
          >
            <div className="w-5 h-5 rounded-md bg-amber-50 text-[#9A6B16] flex items-center justify-center shrink-0">
              <PortalIcon name={page.iconName} className="w-3 h-3" />
            </div>
            <span className={`truncate flex-1 ${isTelugu ? 'font-telugu' : ''}`}>{pageTitle}</span>
            <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-[#9A6B16] shrink-0" />
          </a>
        ) : (
          <Link
            to={`/page/${categorySlug}/${page.pageSlug}`}
            onClick={(e) => handleNavClick(e, `/page/${categorySlug}/${page.pageSlug}`)}
            className="flex items-center gap-2 px-2 py-1.5 flex-1 min-w-0 text-slate-700 hover:text-[#0F294A]"
          >
            <div className="w-5 h-5 rounded-md bg-slate-100 text-[#0F294A] group-hover:bg-[#0F294A] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
              <PortalIcon name={page.iconName} className="w-3 h-3" />
            </div>
            <span className={`truncate flex-1 ${isTelugu ? 'font-telugu' : ''}`}>{pageTitle}</span>
          </Link>
        )}

        {hasChildren && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsExpanded((prev) => !prev);
            }}
            className="p-1 text-slate-500 hover:text-[#0F294A] hover:bg-amber-50 rounded-md transition-colors mr-1 cursor-pointer flex items-center gap-0.5 text-[10px] font-bold"
            title={`${isExpanded ? 'Collapse' : 'Expand'} subpages (${childPages.length})`}
          >
            <span className="text-[9px] text-[#9A6B16] bg-amber-50 px-1 rounded-sm">
              {childPages.length}
            </span>
            <ChevronDown
              className={`w-3 h-3 transition-transform duration-200 ${
                isExpanded ? 'rotate-180 text-[#9A6B16]' : ''
              }`}
            />
          </button>
        )}
      </div>

      {/* Expanded Subpages (Level 2 / Level 3) */}
      {hasChildren && isExpanded && (
        <div className="pl-3.5 pr-1 py-1 my-0.5 border-l-2 border-[#C59B27]/50 bg-slate-50/80 rounded-r-lg space-y-0.5 animate-in fade-in duration-150">
          {childPages.map((child) => (
            <HierarchicalDropdownItem
              key={child.pageSlug}
              page={child}
              allPages={allPages}
              categorySlug={categorySlug}
              isTelugu={isTelugu}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const {
    currentUser,
    userProfile,
    updateUserPassword,
    logout,
    isCategoryPermitted,
    isPagePermitted,
  } = useAuth();
  const { t, isTelugu } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const { portalStructure, saveCategoryOrder } = usePortal();
  const [mobileExpandedCat, setMobileExpandedCat] = useState(null);

  // User Dropdown & Change Password Modal states
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const navigate = useNavigate();
  const location = useLocation();
  const dropdownRef = useRef(null);
  const userMenuRef = useRef(null);

  // Close dropdown when route changes or user clicks outside
  useEffect(() => {
    setActiveDropdown(null);
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setActiveDropdown(null);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    }
    function handleResize() {
      if (window.innerWidth >= 1280) {
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const handleNavClick = (e, url) => {
    if (e && e.preventDefault) e.preventDefault();
    setActiveDropdown(null);
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
    window.location.href = url;
  };

  const handleLogout = async () => {
    try {
      setUserMenuOpen(false);
      await logout();
      window.location.href = '/signin';
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (!newPassword || newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    try {
      setPasswordLoading(true);
      await updateUserPassword(newPassword);
      setPasswordSuccess('Password successfully updated!');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setPasswordModalOpen(false);
        setPasswordSuccess('');
      }, 1500);
    } catch (err) {
      console.error('Password update failed:', err);
      setPasswordError(err.message || 'Failed to update password. Please re-login and try again.');
    } finally {
      setPasswordLoading(false);
    }
  };

  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'ADMIN';

  const visibleCategories = portalStructure.filter(isCategoryPermitted);

  // ── Drag-to-reorder main categories (admin only) using useLongPressReorder ─
  const {
    containerRef: catNavContainerRef,
    list: localCategories,
    draggingIdx: draggingCatIdx,
    getItemProps: getCatItemProps,
  } = useLongPressReorder({
    items: visibleCategories,
    enabled: isAdmin,
    onReorder: (newList) => {
      if (saveCategoryOrder) saveCategoryOrder(newList);
    },
  });

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-xs font-sans">
      {/* Main Sleek & Compact Navbar Bar */}
      <div className="w-full max-w-[1720px] mx-auto px-3 sm:px-6 md:px-8 2xl:px-12">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2 2xl:gap-4">
          {/* Brand Emblem & Title on the Far Left */}
          <Link
            to="/"
            onClick={(e) => handleNavClick(e, '/')}
            className="flex items-center gap-2.5 sm:gap-3 group shrink-0 cursor-pointer"
          >
            <div className="relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
              <img
                src="/logo.png"
                alt="SNI - S Natural Intelligence"
                className="w-10 h-10 sm:w-11 sm:h-11 object-contain drop-shadow-xs"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/Images/sni-logo.png';
                }}
              />
            </div>

            <div className="flex flex-col justify-center">
              <span className="text-xl sm:text-2xl font-black tracking-[0.08em] text-[#0F294A] leading-none font-sans">
                SNI
              </span>
              <span className="text-[8.5px] sm:text-[10px] font-semibold tracking-[0.14em] text-slate-500 uppercase leading-none mt-1 whitespace-nowrap">
                S NATURAL INTELLIGENCE
              </span>
            </div>
          </Link>

          {/* Spacer to push pages header towards right side leaving good gap from SNI */}
          <div className="flex-1" />

          {/* Main Categories Menu sitting closer together on the right side */}
          <nav
            ref={(el) => {
              dropdownRef.current = el;
              catNavContainerRef.current = el;
            }}
            className="hidden xl:flex items-center gap-0.5 2xl:gap-1 relative shrink-0"
            onMouseLeave={() => setActiveDropdown(null)}
          >
            {localCategories.map((cat, idx) => {
              const catTitle = isTelugu ? cat.titleTe : cat.titleEn;
              const isOpen = activeDropdown === cat.categorySlug;
              const isCategoryActive =
                location.pathname.startsWith(`/category/${cat.categorySlug}`) ||
                location.pathname.startsWith(`/page/${cat.categorySlug}`) ||
                location.pathname.toLowerCase().startsWith(`/home/${cat.categorySlug.toLowerCase()}`) ||
                (cat.categorySlug === 'home' &&
                  (location.pathname === '/' || location.pathname.toLowerCase() === '/home'));
              const isDraggingThis = draggingCatIdx === idx;

              // Filter allowed pages under this category
              const catAllowedPages = (cat.pages || []).filter((page) =>
                typeof isPagePermitted === 'function' ? isPagePermitted(cat.categorySlug, page) : true
              );

              // Extract Root/Parent Pages (pages without parentPageSlug)
              const rootPages = catAllowedPages.filter((p) => !p.parentPageSlug);

              return (
                <div
                  key={cat.categorySlug}
                  {...getCatItemProps(idx)}
                  className={`relative select-none transition-all duration-100 ${
                    isDraggingThis
                      ? 'opacity-60 scale-95 ring-2 ring-[#C59B27]/80 bg-amber-50 rounded-lg cursor-grabbing'
                      : 'cursor-pointer'
                  }`}
                  onMouseEnter={() => {
                    if (draggingCatIdx === null) setActiveDropdown(cat.categorySlug);
                  }}
                >
                  <Link
                    to={cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`}
                    onClick={(e) => handleNavClick(e, cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`)}
                    className={`inline-flex items-center gap-1 px-2 2xl:px-2.5 py-1.5 rounded-lg text-[11px] 2xl:text-xs font-bold uppercase tracking-wide 2xl:tracking-wider whitespace-nowrap transition-colors ${
                      isOpen || isCategoryActive
                        ? 'text-[#0F294A] bg-amber-50/90 border-b-2 border-[#C59B27]'
                        : 'text-slate-600 hover:text-[#0F294A] hover:bg-slate-100/80'
                    } ${isTelugu ? 'font-telugu normal-case text-xs' : ''}`}
                  >
                    <span>{catTitle}</span>
                    <ChevronDown
                      className={`w-3 h-3 transition-transform ${
                        isOpen ? 'rotate-180 text-[#9A6B16]' : 'text-slate-400'
                      }`}
                    />
                  </Link>

                  {/* Dropdown Menu Panel for this category */}
                  {isOpen && (
                    <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-0.5 pt-1.5 w-[300px] z-50 animate-in fade-in zoom-in-95 duration-150">
                      {/* Invisible hover bridge ensuring the cursor never disconnects across frames */}
                      <div className="absolute -top-3 inset-x-0 h-4 bg-transparent" />

                      {/* Little top pointer arrow connecting button directly to dropdown card */}
                      <div className="w-3 h-3 bg-white rotate-45 border-t border-l border-slate-200/90 mx-auto -mb-1.5 relative z-20 shadow-xs" />

                      <div className="bg-white rounded-2xl shadow-xl border border-slate-200/90 p-2 relative z-10">
                        {/* Compact Dropdown Header linking to main Category page */}
                        <Link
                          to={cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`}
                          onClick={(e) => handleNavClick(e, cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`)}
                          className="flex items-center justify-between px-2.5 py-1.5 mb-1.5 border-b border-slate-100 hover:bg-slate-50 rounded-lg group"
                        >
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-lg bg-[#0F294A] text-white flex items-center justify-center">
                              <PortalIcon name={cat.iconName} className="w-3.5 h-3.5" />
                            </div>
                            <div
                              className={`text-xs font-bold text-[#0F294A] truncate group-hover:text-[#9A6B16] ${
                                isTelugu ? 'font-telugu' : ''
                              }`}
                            >
                              {catTitle}
                            </div>
                          </div>
                          <span className="text-[10px] font-bold text-[#9A6B16] flex items-center gap-0.5">
                            <span>Main</span>
                            <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                          </span>
                        </Link>

                        {/* Hierarchical Parent Pages & Expandable Subpages */}
                        <div className="flex flex-col gap-0.5 max-h-[380px] overflow-y-auto pr-0.5">
                          {rootPages.map((page) => (
                            <HierarchicalDropdownItem
                              key={page.pageSlug}
                              page={page}
                              allPages={catAllowedPages}
                              categorySlug={cat.categorySlug}
                              isTelugu={isTelugu}
                              onNavigate={() => setTimeout(() => setActiveDropdown(null), 0)}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Right Section: Admin, Member/Login */}
          <div className="hidden lg:flex items-center gap-2 2xl:gap-2.5 shrink-0 whitespace-nowrap">
            {currentUser ? (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                {/* Admin Button */}
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={(e) => handleNavClick(e, '/admin')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100/90 text-[#92400E] border border-amber-200/90 text-xs font-bold transition shadow-2xs cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5 text-[#9A6B16]" />
                    <span>{t('navAdmin')}</span>
                  </Link>
                )}

                {/* User Profile Menu Button */}
                <div className="relative" ref={userMenuRef}>
                  <button
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 transition cursor-pointer text-left"
                    title="User account settings"
                  >
                    <div className="w-6 h-6 rounded-full bg-[#0F294A] text-white flex items-center justify-center font-bold text-xs uppercase shadow-2xs">
                      {userProfile?.displayName ? (
                        userProfile.displayName.charAt(0)
                      ) : (
                        <User className="w-3 h-3" />
                      )}
                    </div>
                    <span className="text-xs font-bold text-slate-800 max-w-[110px] truncate">
                      {userProfile?.displayName || currentUser.email?.split('@')[0]}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                        userMenuOpen ? 'rotate-180 text-[#0F294A]' : ''
                      }`}
                    />
                  </button>

                  {/* User Dropdown Menu */}
                  {userMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                      <div className="px-3 py-2 border-b border-slate-100">
                        <div className="text-xs font-bold text-[#0F294A] truncate">
                          {userProfile?.displayName || 'User'}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {currentUser.email}
                        </div>
                        <div className="mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-[#92400E] border border-amber-200/70 uppercase tracking-wider">
                          {userProfile?.role || 'Member'}
                        </div>
                      </div>

                      <div className="pt-1.5 space-y-1">
                        <button
                          onClick={() => {
                            setUserMenuOpen(false);
                            setPasswordModalOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:text-[#0F294A] hover:bg-slate-100 rounded-xl transition text-left cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4 text-[#9A6B16]" />
                          <span>Change Password</span>
                        </button>

                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-xl transition text-left cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 text-rose-500" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <a
                href="/signin"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs uppercase font-bold tracking-wider transition shadow-xs"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className={isTelugu ? 'font-telugu tracking-normal normal-case' : ''}>
                  {t('navSignIn')}
                </span>
              </a>
            )}
          </div>

          {/* Mobile Menu Actions & Hamburger */}
          <div className="flex xl:hidden items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl text-slate-700 hover:text-[#0F294A] hover:bg-slate-100 transition focus:outline-none cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu with Multi-Tier Accordion */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-2.5 shadow-xl max-h-[85vh] overflow-y-auto">
          {/* User Status / Login */}
          <div className="pb-3 border-b border-slate-200">
            {currentUser ? (
              <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#0F294A] text-white flex items-center justify-center font-bold">
                    {userProfile?.displayName ? userProfile.displayName.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#0F294A]">
                      {userProfile?.displayName || currentUser.email}
                    </div>
                    <div className="text-[10px] text-slate-500 capitalize">
                      {userProfile?.role || 'Member'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={(e) => handleNavClick(e, '/admin')}
                      className="p-2 text-[#9A6B16] hover:bg-amber-50 rounded-lg text-xs font-bold cursor-pointer"
                      title="Admin Panel"
                    >
                      <Shield className="w-4 h-4 text-[#9A6B16]" />
                    </Link>
                  )}
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setPasswordModalOpen(true);
                    }}
                    className="p-2 text-slate-700 hover:bg-slate-200/70 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                    title="Change Password"
                  >
                    <KeyRound className="w-4 h-4 text-[#9A6B16]" />
                    <span>Password</span>
                  </button>
                  <button
                    onClick={handleLogout}
                    className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                    title="Sign Out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <a
                href="/signin"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center justify-center gap-2 p-2.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold text-xs uppercase"
              >
                <LogIn className="w-4 h-4" />
                <span>{t('navSignIn')}</span>
              </a>
            )}
          </div>

          {/* Accordion Categories - Role Filtered */}
          <div className="space-y-1.5">
            {localCategories.map((cat) => {
              const catTitle = isTelugu ? cat.titleTe : cat.titleEn;
              const isExpanded = mobileExpandedCat === cat.categorySlug;

              const catAllowedPages = (cat.pages || []).filter((page) =>
                typeof isPagePermitted === 'function' ? isPagePermitted(cat.categorySlug, page) : true
              );
              const rootPages = catAllowedPages.filter((p) => !p.parentPageSlug);

              return (
                <div
                  key={cat.categorySlug}
                  className="border border-slate-200 rounded-xl overflow-hidden bg-white"
                >
                  <div className="w-full flex items-center justify-between p-2.5 hover:bg-slate-50 text-left font-bold text-xs text-slate-800 transition">
                    <Link
                      to={cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`}
                      onClick={(e) => handleNavClick(e, cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`)}
                      className="flex items-center gap-2 flex-1 cursor-pointer"
                    >
                      <PortalIcon name={cat.iconName} className="w-4 h-4 text-[#9A6B16]" />
                      <span className={isTelugu ? 'font-telugu' : ''}>{catTitle}</span>
                    </Link>
                    <button
                      onClick={() =>
                        setMobileExpandedCat(isExpanded ? null : cat.categorySlug)
                      }
                      className="p-1.5 text-slate-400 hover:text-[#0F294A]"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${
                          isExpanded ? 'rotate-180 text-[#9A6B16]' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="p-2 bg-slate-50 space-y-1 border-t border-slate-200">
                      {rootPages.map((page) => (
                        <HierarchicalDropdownItem
                          key={page.pageSlug}
                          page={page}
                          allPages={catAllowedPages}
                          categorySlug={cat.categorySlug}
                          isTelugu={isTelugu}
                          onNavigate={() => setMobileMenuOpen(false)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {passwordModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => {
                setPasswordModalOpen(false);
                setPasswordError('');
                setPasswordSuccess('');
                setNewPassword('');
                setConfirmPassword('');
              }}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#9A6B16] flex items-center justify-center border border-amber-200">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F294A]">Change Password</h3>
                <p className="text-xs text-slate-500">Set a new secure password for your account</p>
              </div>
            </div>

            {passwordError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{passwordError}</span>
              </div>
            )}

            {passwordSuccess && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                <span>{passwordSuccess}</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password (min. 6 characters)"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs placeholder-slate-400 focus:outline-none focus:border-[#0F294A] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs placeholder-slate-400 focus:outline-none focus:border-[#0F294A] focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPasswordModalOpen(false);
                    setPasswordError('');
                    setPasswordSuccess('');
                    setNewPassword('');
                    setConfirmPassword('');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#0F294A] hover:bg-[#173B6B] text-white transition shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {passwordLoading ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
