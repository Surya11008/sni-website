import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc, setDoc, collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import PhotoGalleryManager from '../components/PhotoGalleryManager';
import HomeCategoryCards from '../components/HomeCategoryCards';
import { normalizeImageUrl } from '../components/notion/NotionCover';
import {
  Image as ImageIcon,
  Pencil,
  Trash2,
  X,
  Check,
  Upload,
  ChevronLeft,
  ChevronRight,
  Plus,
  Play,
  Pause,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  Search,
  ShieldCheck,
  Star,
} from 'lucide-react';

const HERO_CACHE_KEY = 'sni_hero_settings_cache_v3';

// Explicitly filter out the old church sanctuary photo so it NEVER displays again
// eslint-disable-next-line react-refresh/only-export-components
export const isOldChurchPhoto = (url) => {
  if (!url || typeof url !== 'string') return false;
  return (
    url.includes('1519491050282-cf00c82424b4') ||
    url.includes('photo-1519491050282') ||
    url.includes('church-pews-old')
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const isHeroVideo = (url) => {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim().toLowerCase();
  return (
    trimmed.startsWith('data:video/') ||
    /\.(mp4|webm|ogg|mov|m4v|mkv|avi|flv|wmv|3gp)($|\?)/i.test(trimmed)
  );
};

// Crystal-clear Ultra HD default wallpapers (No church pews)
const DEFAULT_HERO_PHOTOS = [
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=2560&q=95',
  'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=2560&q=95',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2560&q=95',
  'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=2560&q=95',
];

const HERO_SLIDE_META = [
  {
    titleEn: 'Super Natural Intelligence',
    titleTe: 'సూపర్ నేచురల్ ఇంటెలిజెన్స్',
    subEn: 'A unified portal bringing together sacred worship resources, scripture study, fellowship updates, and connected ministry applications.',
    subTe: 'ఆరాధన, సత్య వాక్య అధ్యయనం, కుటుంబ ఐక్యత మరియు సంస్థ అనుసంధానిత సేవలన్నింటికీ ఒకే ఏకీకృత కేంద్రం.',
    target: '#portal-cards',
  },
  {
    titleEn: 'Worship & Sacred Feasts',
    titleTe: 'ఆరాధన & పవిత్ర పండుగలు',
    subEn: 'Explore weekly Sabbath observances, annual feasts, New Songs praise collection, and reverent service orders.',
    subTe: 'వారపు విశ్రాంతి దిన ఆరాధనలు, వార్షిక పండుగలు, నూతన కీర్తనలు మరియు ఆరాధనా క్రమములను వీక్షించండి.',
    target: '/category/worship',
  },
  {
    titleEn: 'Scripture & Truth',
    titleTe: 'లేఖనముల సత్యం',
    subEn: 'Dive into biblical prophecies, preaching outlines, clarifying truths, and structured personal reading plans.',
    subTe: 'బైబిల్ ప్రవచనములు, సువార్త ప్రకటనా గ్రంథం మరియు దైనందిన బైబిల్ పఠన ప్రణాళికలను అధ్యయనం చేయండి.',
    target: '/category/bible-truth',
  },
  {
    titleEn: 'Global Mission & Programs',
    titleTe: 'సువార్త సేవ & కార్యక్రమాలు',
    subEn: 'Stay connected with Star Galaxy, Gospel Diary, sermons archive, and community activity milestones.',
    subTe: 'స్టార్ గెలాక్సీ, సువార్త డైరీ, ప్రసంగాల లైబ్రరీ మరియు సంఘ కార్యక్రమాలతో ఎప్పుడూ అనుసంధానమై ఉండండి.',
    target: '/category/program',
  },
];

const getCachedHeroSettings = () => {
  try {
    const raw = localStorage.getItem(HERO_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.bgImages) && parsed.bgImages.length > 0) {
        const clean = parsed.bgImages.filter((u) => Boolean(u) && !isOldChurchPhoto(u));
        if (clean.length > 0) {
          return {
            bgImages: clean,
            slideInterval: parsed.slideInterval || 4500,
            autoSlide: parsed.autoSlide !== false,
          };
        }
      }
    }
  } catch (err) {
    console.warn('Hero cache read error:', err);
  }
  return null;
};

export default function Home() {
  const { currentUser, userProfile, isCategoryPermitted, isPagePermitted } = useAuth();
  const { isTelugu } = useLanguage();
  const { portalStructure } = usePortal();
  const navigate = useNavigate();
  const [heroSearch, setHeroSearch] = useState('');

  const isAdmin =
    (userProfile?.role === 'admin' || userProfile?.role === 'ADMIN') &&
    (String(currentUser?.uid || userProfile?.uid || '').toLowerCase() === 'surya11008' ||
      currentUser?.email === 'surya11008@sni.org.in' ||
      currentUser?.email === 'admin@sni.org.in' ||
      userProfile?.email === 'surya11008@sni.org.in' ||
      userProfile?.email === 'admin@sni.org.in');

  // Load from local storage cache immediately (0ms delay) so no fallback photo ever flashes
  const [heroSettings, setHeroSettings] = useState(() => {
    const cached = getCachedHeroSettings();
    if (cached) return cached;
    return {
      bgImages: DEFAULT_HERO_PHOTOS,
      slideInterval: 4500,
      autoSlide: true,
    };
  });

  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isManuallyPaused, setIsManuallyPaused] = useState(false);
  const [recentUpdates, setRecentUpdates] = useState([]);

  // Modal State
  const [isHeroModalOpen, setIsHeroModalOpen] = useState(false);
  const [heroForm, setHeroForm] = useState(() => ({
    bgImages: [...heroSettings.bgImages],
    slideInterval: heroSettings.slideInterval || 4500,
    autoSlide: heroSettings.autoSlide !== false,
  }));
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [savingHero, setSavingHero] = useState(false);

  // Touch Swipe Ref for Mobile
  const touchStartX = useRef(null);
  const touchEndX = useRef(null);

  // 1. Fetch Hero Settings from Firestore & sync cache
  useEffect(() => {
    let isMounted = true;
    async function loadHero() {
      try {
        const snap = await getDoc(doc(db, 'site_settings', 'home_hero'));
        if (snap.exists() && isMounted) {
          const data = snap.data();
          let images = [];
          if (Array.isArray(data.bgImages) && data.bgImages.length > 0) {
            images = data.bgImages.filter(Boolean);
          } else if (data.bgImageUrl) {
            images = [data.bgImageUrl];
          }

          // Strict filter against old church photo
          images = images.filter((u) => !isOldChurchPhoto(u));

          if (images.length === 0) images = [...DEFAULT_HERO_PHOTOS];

          const loaded = {
            bgImages: images,
            slideInterval: data.slideInterval || 4500,
            autoSlide: data.autoSlide !== false,
          };
          setHeroSettings(loaded);
          setHeroForm(loaded);
          try {
            localStorage.setItem(HERO_CACHE_KEY, JSON.stringify(loaded));
          } catch (cacheErr) {
            console.warn('Hero cache write warning:', cacheErr);
          }
        }
      } catch (err) {
        console.warn('Could not load hero settings:', err);
      }
    }
    loadHero();
    return () => {
      isMounted = false;
    };
  }, []);

  // Load latest 3 updates for the Recent Updates bar below hero
  useEffect(() => {
    let isMounted = true;
    async function loadRecent() {
      try {
        const snap = await getDocs(collection(db, 'page_contents'));
        const items = [];
        snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
        items.sort((a, b) => {
          const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds || 0);
          const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds || 0);
          return tB - tA;
        });
        if (isMounted) setRecentUpdates(items.slice(0, 3));
      } catch (err) {
        console.warn('Could not load recent updates:', err);
      }
    }
    loadRecent();
    return () => {
      isMounted = false;
    };
  }, []);

  // Compress & upload multiple files with Ultra HD / 4K Clarity (Supports Photos & Videos)
  const handleMultipleFilesSelect = useCallback((e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    files.forEach((file) => {
      const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|ogg|mov|m4v|mkv|avi|flv|wmv|3gp)$/i.test(file.name);
      
      if (isVideo) {
        const reader = new FileReader();
        reader.onload = (event) => {
          setHeroForm((prev) => ({
            ...prev,
            bgImages: [...prev.bgImages.filter((u) => !isOldChurchPhoto(u)), event.target.result],
          }));
        };
        reader.readAsDataURL(file);
        return;
      }

      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const maxDim = 2560; // 2.5K/4K max dimension preserves ultra-sharp details
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d', { alpha: false });
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);

          // 0.94 high-fidelity quality prevents compression artifacts
          const compressed = canvas.toDataURL('image/jpeg', 0.94);

          setHeroForm((prev) => ({
            ...prev,
            bgImages: [...prev.bgImages.filter((u) => !isOldChurchPhoto(u)), compressed],
          }));
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    });
  }, []);

  // 2. Global Paste Handler when Hero Modal is Open
  useEffect(() => {
    if (!isHeroModalOpen) return;
    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.indexOf('image') !== -1) {
            const file = items[i].getAsFile();
            if (file) {
              e.preventDefault();
              handleMultipleFilesSelect({ target: { files: [file] } });
              return;
            }
          }
        }
      }
      const text = e.clipboardData?.getData('text');
      if (text && /^https?:\/\//i.test(text.trim())) {
        const normalized = normalizeImageUrl(text.trim());
        if (!isOldChurchPhoto(normalized)) {
          setNewPhotoUrl(normalized);
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isHeroModalOpen, handleMultipleFilesSelect]);

  // 2. Auto-sliding timer
  useEffect(() => {
    if (!heroSettings.autoSlide || isPaused || isManuallyPaused || heroSettings.bgImages.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % heroSettings.bgImages.length);
    }, heroSettings.slideInterval || 4500);

    return () => clearInterval(timer);
  }, [heroSettings.autoSlide, isPaused, isManuallyPaused, heroSettings.bgImages.length, heroSettings.slideInterval]);

  // Slide navigation
  const handlePrevSlide = (e) => {
    if (e) e.stopPropagation();
    setCurrentSlideIndex((prev) =>
      prev === 0 ? heroSettings.bgImages.length - 1 : prev - 1
    );
  };

  const handleNextSlide = (e) => {
    if (e) e.stopPropagation();
    setCurrentSlideIndex((prev) => (prev + 1) % heroSettings.bgImages.length);
  };

  // Touch swipe support
  const handleTouchStart = (e) => {
    touchStartX.current = e.targetTouches[0].clientX;
  };
  const handleTouchMove = (e) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };
  const handleTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const diff = touchStartX.current - touchEndX.current;
    if (diff > 50) handleNextSlide();
    if (diff < -50) handlePrevSlide();
    touchStartX.current = null;
    touchEndX.current = null;
  };

  // Save to Firestore & local cache
  const handleSaveHero = async (e) => {
    e.preventDefault();
    const cleanImages = heroForm.bgImages.filter((u) => Boolean(u) && !isOldChurchPhoto(u));
    if (cleanImages.length === 0) {
      alert('Please have at least one photo in the slideshow.');
      return;
    }
    setSavingHero(true);
    try {
      const payload = {
        bgImages: cleanImages,
        bgImageUrl: cleanImages[0] || '',
        slideInterval: Number(heroForm.slideInterval) || 4500,
        autoSlide: heroForm.autoSlide !== false,
        badge: '',
        title: '',
        subtitle: '',
      };
      await setDoc(doc(db, 'site_settings', 'home_hero'), payload);
      const updated = {
        bgImages: cleanImages,
        slideInterval: Number(heroForm.slideInterval) || 4500,
        autoSlide: heroForm.autoSlide !== false,
      };
      setHeroSettings(updated);
      try {
        localStorage.setItem(HERO_CACHE_KEY, JSON.stringify(updated));
      } catch (cacheErr) {
        console.warn('Hero cache update warning:', cacheErr);
      }
      setCurrentSlideIndex(0);
      setIsHeroModalOpen(false);
    } catch (err) {
      console.error('Failed to save hero settings:', err);
      alert('Failed to save: ' + err.message);
    } finally {
      setSavingHero(false);
    }
  };

  const handleAddUrl = () => {
    if (!newPhotoUrl.trim()) return;
    let url = normalizeImageUrl(newPhotoUrl.trim());
    if (isOldChurchPhoto(url)) {
      alert('This photo is deprecated and cannot be added.');
      setNewPhotoUrl('');
      return;
    }
    // Boost resolution if Unsplash link
    if (url.includes('images.unsplash.com') && !url.includes('w=')) {
      url += (url.includes('?') ? '&' : '?') + 'auto=format&fit=crop&w=2560&q=95';
    }
    setHeroForm((prev) => ({
      ...prev,
      bgImages: [...prev.bgImages.filter((u) => !isOldChurchPhoto(u)), url],
    }));
    setNewPhotoUrl('');
  };

  const handleRemovePhoto = (indexToRemove) => {
    setHeroForm((prev) => ({
      ...prev,
      bgImages: prev.bgImages.filter((_, idx) => idx !== indexToRemove),
    }));
  };

  const handleMovePhoto = (index, direction) => {
    const newImages = [...heroForm.bgImages];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= newImages.length) return;
    const temp = newImages[index];
    newImages[index] = newImages[targetIndex];
    newImages[targetIndex] = temp;
    setHeroForm((prev) => ({ ...prev, bgImages: newImages }));
  };

  const handleScrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleHeroSearchSubmit = (e) => {
    e.preventDefault();
    const q = heroSearch.trim().toLowerCase();
    if (!q) {
      handleScrollTo('portal-cards');
      return;
    }
    const permittedCats = (portalStructure || []).filter(isCategoryPermitted);
    for (const cat of permittedCats) {
      const pages = (cat.pages || []).filter((p) =>
        typeof isPagePermitted === 'function' ? isPagePermitted(cat.categorySlug, p) : true
      );
      const matchedPage = pages.find(
        (p) =>
          (p.titleEn || '').toLowerCase().includes(q) ||
          (p.titleTe || '').toLowerCase().includes(q) ||
          (p.pageSlug || '').toLowerCase().includes(q)
      );
      if (matchedPage) {
        navigate(`/page/${cat.categorySlug}/${matchedPage.pageSlug}`);
        return;
      }
      if (
        (cat.titleEn || '').toLowerCase().includes(q) ||
        (cat.titleTe || '').toLowerCase().includes(q) ||
        (cat.categorySlug || '').toLowerCase().includes(q)
      ) {
        navigate(cat.categorySlug === 'home' ? '/' : `/category/${cat.categorySlug}`);
        return;
      }
    }
    handleScrollTo('portal-cards');
  };

  const activeMeta = HERO_SLIDE_META[currentSlideIndex % HERO_SLIDE_META.length];

  const nextStepItem = recentUpdates[0];
  const nextStepUrl = nextStepItem
    ? `/Home/${nextStepItem.categorySlug || 'worship'}/${nextStepItem.pageSlug || 'sermons'}/${nextStepItem.id}`
    : '/videos.html';
  const nextStepTitle = nextStepItem
    ? (nextStepItem.title || nextStepItem.titleEn || nextStepItem.titleTe)
    : (isTelugu ? 'SNI వీడియోలు & ప్రసంగాలు' : 'Worship & Message Archive');
  const nextStepImage =
    nextStepItem?.imageUrl ||
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=85';

  return (
    <div className="bg-white text-[#111811] selection:bg-[#C3EA4B]/40 selection:text-[#162A13] font-sans">
      {/* ============================================================== */}
      {/* 1. PINTEREST-STYLE ROUNDED HERO (LawnBuster Editorial Layout)  */}
      {/* ============================================================== */}
      <div className="bg-white px-3 sm:px-6 lg:px-10 pt-3 sm:pt-4 pb-2">
        <section
          className="relative w-full max-w-[1380px] mx-auto rounded-[28px] sm:rounded-[34px] min-h-[540px] sm:min-h-[600px] lg:h-[630px] overflow-hidden flex flex-col justify-between bg-[#162A13] shadow-xl select-none group"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {/* Layered Photos with Ultra HD Clarity */}
          {heroSettings.bgImages.map((imgUrl, idx) => (
            <div
              key={idx}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                idx === currentSlideIndex
                  ? 'opacity-100 z-0'
                  : 'opacity-0 pointer-events-none'
              }`}
            >
              {isHeroVideo(imgUrl) ? (
                <video
                  src={imgUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover object-center select-none"
                />
              ) : (
                <img
                  src={imgUrl}
                  alt={`Hero slide ${idx + 1}`}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  fetchPriority={idx === 0 ? 'high' : 'low'}
                  decoding="async"
                  className="w-full h-full object-cover object-center select-none"
                  style={{
                    imageRendering: '-webkit-optimize-contrast',
                    filter: 'contrast(1.03) saturate(1.04) brightness(0.92)',
                  }}
                />
              )}
            </div>
          ))}

          {/* Deep Olive-Charcoal Vignette Overlays for Crisp Readability */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0E1C0D]/90 via-[#162A13]/55 to-black/25 pointer-events-none z-1" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0E1C0D]/90 via-transparent to-black/25 pointer-events-none z-1" />

          {/* Top Floating White Pill Quick-Bar Inside Hero (Matching Pin Top Pill Bar) */}
          <div className="relative z-20 px-4 sm:px-8 pt-4 sm:pt-5 flex items-center justify-between gap-3">
            <div className="hidden md:flex items-center justify-between gap-4 w-full px-4 py-2 rounded-full bg-white/95 backdrop-blur-md shadow-xl border border-white/80">
              {/* Quick Navigation Pills */}
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#162A13]">
                <button
                  type="button"
                  onClick={() => handleScrollTo('portal-cards')}
                  className="px-3.5 py-1.5 rounded-full bg-[#C3EA4B] text-[#162A13] font-bold cursor-pointer"
                >
                  {isTelugu ? 'హోమ్' : 'Home'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/category/worship')}
                  className="px-3 py-1.5 rounded-full hover:bg-slate-100 transition cursor-pointer"
                >
                  {isTelugu ? 'ఆరాధన' : 'Worship'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/category/bible-truth')}
                  className="px-3 py-1.5 rounded-full hover:bg-slate-100 transition cursor-pointer"
                >
                  {isTelugu ? 'సత్యం' : 'Truth'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/category/family')}
                  className="px-3 py-1.5 rounded-full hover:bg-slate-100 transition cursor-pointer"
                >
                  {isTelugu ? 'కుటుంబం' : 'Family'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/category/program')}
                  className="px-3 py-1.5 rounded-full hover:bg-slate-100 transition cursor-pointer"
                >
                  {isTelugu ? 'కార్యక్రమాలు' : 'Programs'}
                </button>
              </div>

              {/* Right Quick Search + Dark Forest Pill CTA */}
              <div className="flex items-center gap-2.5 shrink-0">
                <form
                  onSubmit={handleHeroSearchSubmit}
                  className="relative flex items-center bg-slate-100 rounded-full overflow-hidden w-52 lg:w-60 border border-slate-200/80"
                >
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder={isTelugu ? 'అంశాలు వెతకండి...' : 'Search topics...'}
                    className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder-slate-500 font-medium bg-transparent focus:outline-none"
                  />
                </form>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setHeroForm({
                        bgImages: [...heroSettings.bgImages.filter((u) => !isOldChurchPhoto(u))],
                        slideInterval: heroSettings.slideInterval || 4500,
                        autoSlide: heroSettings.autoSlide !== false,
                      });
                      setIsHeroModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#162A13] font-bold text-[11px] cursor-pointer transition"
                  >
                    <Pencil className="w-3 h-3 text-[#3A8E24]" />
                    <span>Edit Hero ({heroSettings.bgImages.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleScrollTo('our-sections')}
                  className="inline-flex items-center gap-2.5 pl-4 pr-1 py-1 rounded-full bg-[#162A13] hover:bg-[#23411F] text-white text-xs font-bold transition cursor-pointer shadow-sm"
                >
                  <span>{isTelugu ? 'విభాగాలు' : 'Explore Portal'}</span>
                  <span className="w-6 h-6 rounded-full bg-[#C3EA4B] text-[#162A13] flex items-center justify-center">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>
            </div>

            {/* Mobile Admin Edit Button */}
            {isAdmin && (
              <div className="md:hidden ml-auto">
                <button
                  onClick={() => {
                    setHeroForm({
                      bgImages: [...heroSettings.bgImages.filter((u) => !isOldChurchPhoto(u))],
                      slideInterval: heroSettings.slideInterval || 4500,
                      autoSlide: heroSettings.autoSlide !== false,
                    });
                    setIsHeroModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 text-[#162A13] font-bold text-[11px] shadow cursor-pointer"
                >
                  <Pencil className="w-3 h-3 text-[#3A8E24]" />
                  <span>Edit Hero</span>
                </button>
              </div>
            )}
          </div>

          {/* Prev/Next Arrows */}
          {heroSettings.bgImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrevSlide}
                className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/25 hover:bg-black/60 text-white items-center justify-center transition backdrop-blur-md border border-white/20 cursor-pointer"
                title="Previous Photo"
                aria-label="Previous Photo"
              >
                <ChevronLeft className="w-5 h-5 -ml-0.5" />
              </button>
              <button
                type="button"
                onClick={handleNextSlide}
                className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/25 hover:bg-black/60 text-white items-center justify-center transition backdrop-blur-md border border-white/20 cursor-pointer"
                title="Next Photo"
                aria-label="Next Photo"
              >
                <ChevronRight className="w-5 h-5 ml-0.5" />
              </button>
            </>
          )}

          {/* Main Hero Overlay Stack */}
          <div className="relative w-full px-5 sm:px-10 lg:px-12 pb-6 sm:pb-8 pt-6 z-10 flex flex-col justify-end gap-5">
            <div className="flex flex-col lg:flex-row items-start lg:items-end justify-between gap-8">
              {/* Left Copy: Proof Badge + 3 Frosted Pills + Editorial Mixed Serif Headline + Lime CTA */}
              <div className="max-w-xl space-y-4">
                {/* Social Proof Row matching Pin */}
                <div className="flex items-center gap-2.5 text-white/95">
                  <div className="flex -space-x-1.5">
                    <span className="w-5 h-5 rounded-full bg-white text-[#162A13] text-[10px] font-black flex items-center justify-center shadow">
                      S
                    </span>
                    <span className="w-5 h-5 rounded-full bg-[#C3EA4B] text-[#162A13] text-[10px] font-black flex items-center justify-center shadow">
                      N
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 text-amber-400">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} className="w-3 h-3 fill-current" />
                    ))}
                  </div>
                  <span className="text-[11px] font-bold text-white">5.0</span>
                  <span className="text-[11px] text-white/75">
                    {isTelugu ? 'అధికారిక SNI పోర్టల్' : 'Official Unified Portal'}
                  </span>
                </div>

                {/* 3 Frosted Dark-Olive Category Pills */}
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { label: isTelugu ? 'ఆరాధన' : 'Sacred Worship', url: '/category/worship' },
                    { label: isTelugu ? 'సత్య గ్రంథం' : 'Bible & Truth', url: '/category/bible-truth' },
                    { label: isTelugu ? 'కార్యక్రమాలు' : 'Ministry Programs', url: '/category/program' },
                  ].map((pill) => (
                    <button
                      key={pill.label}
                      type="button"
                      onClick={() => navigate(pill.url)}
                      className="px-3 py-1 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-md border border-white/20 text-[11px] font-medium text-white/95 transition cursor-pointer"
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                <h1
                  className={`text-3xl sm:text-5xl lg:text-[50px] font-semibold text-white leading-[1.08] tracking-tight drop-shadow-md ${
                    isTelugu ? 'font-krishna' : ''
                  }`}
                >
                  {currentSlideIndex === 0 && !isTelugu ? (
                    <>
                      Super Natural
                      <br />
                      Intelligence,{' '}
                      <span className="font-serif italic font-normal text-[#C3EA4B]">unified</span>{' '}
                      now
                    </>
                  ) : (
                    isTelugu ? activeMeta.titleTe : activeMeta.titleEn
                  )}
                </h1>

                <p className={`text-xs sm:text-[14px] text-white/85 leading-relaxed max-w-lg ${isTelugu ? 'font-telugu' : ''}`}>
                  {isTelugu ? activeMeta.subTe : activeMeta.subEn}
                </p>

                {/* Mobile Quick Search */}
                <form
                  onSubmit={handleHeroSearchSubmit}
                  className="flex md:hidden relative items-center bg-white/95 rounded-full shadow-lg overflow-hidden"
                >
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder={isTelugu ? 'విభాగాలు & అంశాలు వెతకండి...' : 'Search topics or pages...'}
                    className="w-full pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-slate-500 font-medium bg-transparent focus:outline-none"
                  />
                </form>

                {/* Primary Lime Pill CTA + Underlined Video Link */}
                <div className="flex flex-wrap items-center gap-5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeMeta.target.startsWith('#')) {
                        handleScrollTo(activeMeta.target.slice(1));
                      } else {
                        navigate(activeMeta.target);
                      }
                    }}
                    className="inline-flex items-center gap-3 pl-5 pr-1.5 py-1.5 rounded-full bg-[#C3EA4B] hover:bg-[#d5f56e] text-[#162A13] font-bold text-xs sm:text-[13px] transition shadow-lg cursor-pointer group shrink-0"
                  >
                    <span className={isTelugu ? 'font-telugu' : ''}>
                      {isTelugu ? 'SNI విభాగాలు చూడండి' : 'Explore Portal'}
                    </span>
                    <span className="w-7 h-7 rounded-full bg-[#162A13] text-[#C3EA4B] flex items-center justify-center group-hover:scale-105 transition-transform">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </button>

                  <a
                    href="/videos.html"
                    className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold text-white underline underline-offset-4 decoration-white/50 hover:decoration-white transition"
                  >
                    <span>{isTelugu ? 'వీడియోలు చూడండి' : 'Watch Videos'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* Right Column: Trust Guarantees + Frosted Dark-Olive Highlight Widget */}
              <div className="hidden lg:flex flex-col items-end gap-5 shrink-0">
                <div className="text-right space-y-1.5">
                  <div className="w-6 h-6 rounded-md bg-[#C3EA4B] text-[#162A13] inline-flex items-center justify-center ml-auto mb-1 shadow">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <p className="text-[11.5px] font-medium text-white/95">Worship &amp; Sacred Feasts</p>
                  <p className="text-[11.5px] font-medium text-white/95">Verified Scripture Notes</p>
                  <p className="text-[11.5px] font-medium text-white/95">Connected SNI Ministry Apps</p>
                </div>

                {/* Frosted Dark Olive Bottom-Right Glass Widget (2-Part Card) */}
                <div
                  onClick={() => {
                    if (nextStepUrl.endsWith('.html')) {
                      window.location.href = nextStepUrl;
                    } else {
                      navigate(nextStepUrl);
                    }
                  }}
                  className="flex items-center gap-4 p-3 rounded-2xl bg-[#162A13]/80 hover:bg-[#162A13]/95 backdrop-blur-md border border-white/20 shadow-2xl cursor-pointer group/card transition"
                >
                  <div className="pl-2 pr-1 space-y-2 text-white">
                    <div>
                      <div className="text-2xl font-bold leading-none">
                        {(portalStructure || []).length || 8}+
                      </div>
                      <div className="text-[11px] text-white/80 font-medium mt-1">
                        {isTelugu ? 'పోర్టల్ విభాగాలు' : 'Core Portals'}
                      </div>
                    </div>
                    <div className="flex -space-x-2">
                      {['W', 'T', 'F', 'P'].map((letter, idx) => (
                        <span
                          key={letter}
                          className={`w-6 h-6 rounded-full border border-[#162A13] text-[9.5px] font-black flex items-center justify-center ${
                            idx % 2 === 0 ? 'bg-[#C3EA4B] text-[#162A13]' : 'bg-white text-[#162A13]'
                          }`}
                        >
                          {letter}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Video / Message Thumbnail with Centered Lime Play Button */}
                  <div className="relative w-36 h-24 rounded-xl overflow-hidden bg-slate-900 shrink-0">
                    <img
                      src={nextStepImage}
                      alt={nextStepTitle}
                      className="w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                      <span className="w-8 h-8 rounded-full bg-[#C3EA4B] text-[#162A13] flex items-center justify-center shadow-lg group-hover/card:scale-110 transition-transform">
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Slide Dots + Pause Toggle */}
            {heroSettings.bgImages.length > 1 && (
              <div className="flex items-center justify-center gap-2">
                <div className="inline-flex items-center gap-1.5 bg-black/30 backdrop-blur-md px-3 py-1 rounded-full border border-white/15">
                  {heroSettings.bgImages.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCurrentSlideIndex(idx)}
                      className={`transition-all duration-300 rounded-full cursor-pointer ${
                        idx === currentSlideIndex
                          ? 'w-7 h-1.5 bg-[#C3EA4B]'
                          : 'w-2 h-1.5 bg-white/45 hover:bg-white/80'
                      }`}
                      title={`Slide ${idx + 1}`}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setIsManuallyPaused((p) => !p)}
                    className="ml-1.5 pl-1.5 border-l border-white/20 text-white/85 hover:text-white cursor-pointer flex items-center"
                    title={isManuallyPaused ? 'Play slideshow' : 'Pause slideshow'}
                    aria-label={isManuallyPaused ? 'Play slideshow' : 'Pause slideshow'}
                  >
                    {isManuallyPaused ? (
                      <Play className="w-3 h-3 fill-current" />
                    ) : (
                      <Pause className="w-3 h-3 fill-current" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ============================================================== */}
      {/* 2. MONOCHROME ECOSYSTEM & PARTNER APPS STRIP (Pin Strip Style) */}
      {/* ============================================================== */}
      <div className="bg-white border-b border-slate-100">
        <div className="w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-6 flex flex-wrap items-center justify-between gap-4">
          {[
            { label: 'STAR GALAXY', url: 'https://star.sni.org.in', external: true },
            { label: 'EVA PORTAL', url: 'https://eva.sni.org.in', external: true },
            { label: 'EVALUATION', url: '/evaluation.html', external: true },
            { label: 'GOSPEL DIARY', url: '/gospel-diary', external: true },
            { label: 'VIDEOS ARCHIVE', url: '/videos.html', external: true },
          ].map((item) =>
            item.external ? (
              <a
                key={item.label}
                href={item.url}
                target={item.url.startsWith('http') ? '_blank' : '_self'}
                rel={item.url.startsWith('http') ? 'noreferrer' : undefined}
                className="text-xs sm:text-sm font-extrabold tracking-[0.16em] text-slate-400 hover:text-[#162A13] transition px-2 py-1"
              >
                {item.label}
              </a>
            ) : (
              <button
                key={item.label}
                type="button"
                onClick={() => navigate(item.url)}
                className="text-xs sm:text-sm font-extrabold tracking-[0.16em] text-slate-400 hover:text-[#162A13] transition px-2 py-1 cursor-pointer"
              >
                {item.label}
              </button>
            )
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. ABOUT SNI SPLIT, OUR SECTIONS CAROUSEL & OUR PROCESS BENTO  */}
      {/* ============================================================== */}
      <HomeCategoryCards recentUpdates={recentUpdates} />

      {/* ============================================================== */}
      {/* 4. DYNAMIC PHOTO SHOWCASE & VISUAL GALLERY                     */}
      {/* ============================================================== */}
      <div id="photos-section" className="bg-white border-t border-slate-100">
        <PhotoGalleryManager
          targetPage="home"
          sectionTitleEn="Featured Photos & Visual Gallery"
          sectionTitleTe="ముఖ్య ఛాయాచిత్రాలు & విశేషాలు"
        />
      </div>

      {/* ============================================================== */}
      {/* ADMIN HERO SLIDESHOW MODAL (Add more photos & set sliding)     */}
      {/* ============================================================== */}
      {isHeroModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#C59B27]" />
                <h3 className="text-base font-bold text-[#071B3B]">
                  Manage Hero Photos & Slideshow
                </h3>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <Sparkles className="w-3 h-3 text-emerald-600" />
                  Ultra HD Clarity
                </span>
              </div>
              <button
                onClick={() => setIsHeroModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveHero} className="flex-1 overflow-y-auto space-y-5 text-xs py-3 pr-1">
              {/* 1. Add Photos Section */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-800 text-xs">
                    + Add High Clarity Photos & Videos to Hero Slideshow
                  </label>
                  <span className="text-[11px] text-amber-700 font-medium">
                    Supports All Images & Videos, 4K/2K resolution & Copy-Paste (Ctrl+V)
                  </span>
                </div>

                {/* Option A: Upload Multiple from Device */}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-bold cursor-pointer transition shadow-sm">
                    <Upload className="w-4 h-4 text-[#F4B942]" />
                    <span>Upload Multiple Photos & Videos</span>
                    <input
                      type="file"
                      accept="image/*,video/*,.jpg,.jpeg,.png,.gif,.webp,.svg,.bmp,.heic,.heif,.mp4,.webm,.ogg,.mov,.m4v,.mkv,.avi,.flv,.wmv,.3gp"
                      multiple
                      onChange={handleMultipleFilesSelect}
                      className="hidden"
                    />
                  </label>
                  <span className="text-[11px] text-slate-500">
                    (Select one or many photos/videos at once)
                  </span>
                </div>

                {/* Option B: Add by Image/Video URL */}
                <div className="flex gap-2 pt-1">
                  <input
                    type="url"
                    value={newPhotoUrl}
                    onChange={(e) => setNewPhotoUrl(e.target.value)}
                    placeholder="Or paste photo/video URL / Google link (https://...)"
                    className="flex-1 p-2 rounded-xl border border-slate-300 bg-white text-xs focus:ring-2 focus:ring-amber-500/20"
                  />
                  <button
                    type="button"
                    onClick={handleAddUrl}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl transition cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#F4B942]" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {/* 2. Photo Gallery Grid of Active Slides */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-bold text-slate-800 text-xs">
                    Current Slides ({heroForm.bgImages.length} items)
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Use arrows to reorder or trash can to delete
                  </span>
                </div>

                {heroForm.bgImages.length === 0 ? (
                  <p className="text-center py-6 text-rose-500 font-semibold bg-rose-50 rounded-xl">
                    No items added. Please add at least 1 photo or video.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {heroForm.bgImages.map((url, idx) => (
                      <div
                        key={idx}
                        className="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-900 aspect-video shadow-xs"
                      >
                        {isHeroVideo(url) ? (
                          <video
                            src={url}
                            className="w-full h-full object-cover"
                            muted
                            playsInline
                          />
                        ) : (
                          <img
                            src={url}
                            alt={`Slide ${idx + 1}`}
                            className="w-full h-full object-cover"
                            style={{ imageRendering: '-webkit-optimize-contrast' }}
                          />
                        )}

                        {/* Slide Badge */}
                        <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/70 text-white font-bold text-[10px] shadow-sm">
                          #{idx + 1}
                        </div>

                        {/* Action buttons overlay */}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 p-2">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => handleMovePhoto(idx, -1)}
                              className="p-1.5 bg-white/90 hover:bg-white text-slate-800 rounded-lg shadow-sm transition"
                              title="Move Left"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(idx)}
                            className="p-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-sm transition"
                            title="Delete this photo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>

                          {idx < heroForm.bgImages.length - 1 && (
                            <button
                              type="button"
                              onClick={() => handleMovePhoto(idx, 1)}
                              className="p-1.5 bg-white/90 hover:bg-white text-slate-800 rounded-lg shadow-sm transition"
                              title="Move Right"
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Slideshow Transition Settings */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="autoSlideCheck"
                    checked={heroForm.autoSlide}
                    onChange={(e) =>
                      setHeroForm({ ...heroForm, autoSlide: e.target.checked })
                    }
                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                  />
                  <label
                    htmlFor="autoSlideCheck"
                    className="font-bold text-slate-700 cursor-pointer"
                  >
                    Auto-slide photos automatically
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-slate-600">Slide speed:</label>
                  <select
                    value={heroForm.slideInterval}
                    onChange={(e) =>
                      setHeroForm({
                        ...heroForm,
                        slideInterval: Number(e.target.value),
                      })
                    }
                    className="p-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                  >
                    <option value={3000}>3 seconds (Fast)</option>
                    <option value={4500}>4.5 seconds (Standard)</option>
                    <option value={6000}>6 seconds (Relaxed)</option>
                    <option value={8000}>8 seconds (Slow)</option>
                  </select>
                </div>
              </div>

              {/* Footer Save & Cancel Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsHeroModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingHero || heroForm.bgImages.length === 0}
                  className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold uppercase tracking-wider transition shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{savingHero ? 'Saving...' : 'Save Slideshow'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
