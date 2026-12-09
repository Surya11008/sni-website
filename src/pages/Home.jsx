import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { doc, getDoc, setDoc, collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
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
  Sparkles,
  Clock,
  Search,
  SquarePen,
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
  const { currentUser, userProfile } = useAuth();
  const { isTelugu } = useLanguage();
  const navigate = useNavigate();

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
  const [totalPublishedCount, setTotalPublishedCount] = useState(0);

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
        if (isMounted) {
          setTotalPublishedCount(items.length);
          setRecentUpdates(items);
        }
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

  const activeMeta = HERO_SLIDE_META[currentSlideIndex % HERO_SLIDE_META.length];
  const displayName = userProfile?.displayName || currentUser?.email?.split('@')[0] || 'Member';
  const recentlyVisitedCards = recentUpdates.slice(0, 4);

  return (
    <div className="bg-white text-[#37352F] font-sans min-h-screen">
      {/* ============================================================== */}
      {/* 1. NOTION PAGE COVER BANNER (Preserves Admin Hero Slideshow)   */}
      {/* ============================================================== */}
      <section
        className="relative w-full h-44 sm:h-56 overflow-hidden bg-[#F7F6F3] border-b border-[#E9E9E7] select-none group"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {heroSettings.bgImages.map((imgUrl, idx) => (
          <div
            key={idx}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              idx === currentSlideIndex ? 'opacity-100 z-0' : 'opacity-0 pointer-events-none'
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
                alt={`Cover slide ${idx + 1}`}
                loading={idx === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className="w-full h-full object-cover object-center select-none"
              />
            )}
          </div>
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-black/10 pointer-events-none" />

        {/* Notion-style Top-Right Cover Controls */}
        <div className="absolute bottom-3 right-4 z-20 flex items-center gap-1.5 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          {heroSettings.bgImages.length > 1 && (
            <div className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/90 text-[#37352F] text-xs shadow-sm border border-[#E9E9E7]">
              <button type="button" onClick={handlePrevSlide} className="p-0.5 hover:bg-black/5 rounded cursor-pointer" title="Previous cover">
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={handleNextSlide} className="p-0.5 hover:bg-black/5 rounded cursor-pointer" title="Next cover">
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsManuallyPaused((p) => !p)}
                className="p-0.5 hover:bg-black/5 rounded cursor-pointer"
                title={isManuallyPaused ? 'Play cover slideshow' : 'Pause cover slideshow'}
              >
                {isManuallyPaused ? <Play className="w-3 h-3 fill-current" /> : <Pause className="w-3 h-3 fill-current" />}
              </button>
            </div>
          )}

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
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/95 hover:bg-white text-[#37352F] border border-[#E9E9E7] text-xs font-medium shadow-sm transition cursor-pointer"
            >
              <Pencil className="w-3 h-3 text-[#787774]" />
              <span>Change cover ({heroSettings.bgImages.length})</span>
            </button>
          )}
        </div>
      </section>

      {/* ============================================================== */}
      {/* 2. NOTION WORKSPACE HEADER, GREETING & RECENTLY VISITED CARDS  */}
      {/* ============================================================== */}
      <div className="w-full max-w-[1080px] mx-auto px-4 sm:px-8 pt-6 pb-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <div className="-mt-12 w-16 h-16 rounded-2xl bg-white border border-[#E9E9E7] shadow-md flex items-center justify-center relative z-10 p-2">
                <img
                  src="/logo.png"
                  alt="SNI"
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/Images/sni-logo.png';
                  }}
                />
              </div>
              <span className="text-xs font-medium text-[#787774] pt-1">
                {isTelugu ? 'అధికారిక SNI నోషన్ వర్క్‌స్పేస్' : 'Official SNI Workspace'}
              </span>
            </div>

            <h1 className={`text-2xl sm:text-4xl font-bold tracking-tight text-[#37352F] ${isTelugu ? 'font-krishna' : ''}`}>
              {isTelugu ? `స్వాగతం, ${displayName}` : `Welcome back, ${displayName}`}
            </h1>
            <p className={`text-sm text-[#787774] max-w-2xl ${isTelugu ? 'font-telugu' : ''}`}>
              {isTelugu ? activeMeta.subTe : activeMeta.subEn}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('sni-open-search'))}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-[#E9E9E7] bg-white hover:bg-[rgba(55,53,47,0.04)] text-xs font-medium text-[#5F5E5B] transition cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[#9B9A97]" />
              <span>Search workspace</span>
              <kbd className="text-[10px] px-1 rounded bg-[#F7F6F3] border border-[#E9E9E7] text-[#9B9A97]">⌘K</kbd>
            </button>

            <Link
              to="/notes"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#2383E2] hover:bg-[#0070D7] text-white text-xs font-semibold transition shadow-2xs"
            >
              <SquarePen className="w-3.5 h-3.5" />
              <span>{isTelugu ? 'కొత్త నోట్' : 'New note'}</span>
            </Link>
          </div>
        </div>

        {/* Recently Visited Horizontal Notion Cards */}
        {recentlyVisitedCards.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#787774]">
              <Clock className="w-3.5 h-3.5" />
              <span>{isTelugu ? 'ఇటీవలి అప్‌డేట్స్' : 'Recently updated'}</span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {recentlyVisitedCards.map((item) => {
                const targetUrl = `/Home/${item.categorySlug || 'worship'}/${item.pageSlug || 'sermons'}/${item.id}`;
                return (
                  <div
                    key={item.id}
                    onClick={() => navigate(targetUrl)}
                    className="group cursor-pointer rounded-xl border border-[#E9E9E7] bg-white overflow-hidden hover:bg-[rgba(55,53,47,0.025)] hover:shadow-sm transition"
                  >
                    <div className="h-12 bg-[#F7F6F3] overflow-hidden relative border-b border-[#E9E9E7]">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt=""
                          className="w-full h-full object-cover opacity-85"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-r from-[#F7F6F3] to-[#EFECE6]" />
                      )}
                    </div>
                    <div className="px-3 pb-3 pt-1">
                      <div className="-mt-4 mb-1.5 w-7 h-7 rounded-md bg-white border border-[#E9E9E7] shadow-2xs flex items-center justify-center text-sm relative z-10">
                        {item.icon || '📄'}
                      </div>
                      <h3 className="text-[13px] font-semibold text-[#37352F] line-clamp-1">
                        {item.title || item.titleEn || item.titleTe || 'Untitled'}
                      </h3>
                      <p className="text-[11px] text-[#9B9A97] mt-0.5 truncate uppercase">
                        {item.pageSlug || item.categorySlug || 'Workspace'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* ============================================================== */}
      {/* 3. NOTION DATABASES (TABLE/GALLERY/LIST) & WORKSPACE DIRECTORY */}
      {/* ============================================================== */}
      <HomeCategoryCards
        recentUpdates={recentUpdates}
        totalPublishedCount={totalPublishedCount}
      />

      {/* ============================================================== */}
      {/* 4. FEATURED PHOTOS GALLERY                                     */}
      {/* ============================================================== */}
      <div id="photos-section" className="border-t border-[#E9E9E7] bg-white">
        <div className="w-full max-w-[1080px] mx-auto px-4 sm:px-8">
          <PhotoGalleryManager
            targetPage="home"
            sectionTitleEn="Media & Photo Gallery"
            sectionTitleTe="ముఖ్య ఛాయాచిత్రాలు & విశేషాలు"
          />
        </div>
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
