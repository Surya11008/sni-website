import { useState, useEffect, useRef, useCallback } from 'react';
import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth, isAdminAccount } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePortal } from '../context/PortalContext';
import PhotoGalleryManager from '../components/PhotoGalleryManager';
import HomeCategoryCards from '../components/HomeCategoryCards';
import { normalizeImageUrl, upgradeToFullHdUrl } from '../components/notion/NotionCover';
import { uploadToSniDriveOrFallback } from '../utils/googleDriveUpload';
import {
  HERO_ANIMATION_GROUPS,
  resolveHeroAnimationKey,
} from '../utils/heroAnimations';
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
  ArrowLeft,
  ArrowRight,
  Sparkles,
  FileText,
} from 'lucide-react';

const HERO_CACHE_KEY = 'sni_hero_settings_cache_v4';

const SLIDE_TIMING_OPTIONS = [
  { value: 500, label: '0.5 sec (Ultra Fast)' },
  { value: 1000, label: '1 sec' },
  { value: 1500, label: '1.5 sec' },
  { value: 2000, label: '2 sec' },
  { value: 3000, label: '3 sec (Fast)' },
  { value: 4500, label: '4.5 sec (Standard)' },
  { value: 6000, label: '6 sec (Relaxed)' },
  { value: 8000, label: '8 sec (Slow)' },
  { value: 10000, label: '10 sec' },
  { value: 15000, label: '15 sec' },
  { value: 20000, label: '20 sec' },
  { value: 30000, label: '30 sec' },
];

// 50 curated smooth hero animations are imported from ../utils/heroAnimations

const TEXT_POSITION_OPTIONS = [
  { value: 'top-left', label: 'Top Left' },
  { value: 'top-center', label: 'Top Center' },
  { value: 'top-right', label: 'Top Right' },
  { value: 'center-left', label: 'Middle Left' },
  { value: 'center', label: 'Center' },
  { value: 'center-right', label: 'Middle Right' },
  { value: 'bottom-left', label: 'Bottom Left' },
  { value: 'bottom-center', label: 'Bottom Center' },
  { value: 'bottom-right', label: 'Bottom Right' },
];

const TEXT_POSITION_CLASSES = {
  'top-left': 'top-4 left-4 sm:top-6 sm:left-8 items-start text-left',
  'top-center': 'top-4 left-1/2 -translate-x-1/2 sm:top-6 items-center text-center',
  'top-right': 'top-4 right-4 sm:top-6 sm:right-8 items-end text-right',
  'center-left': 'top-1/2 -translate-y-1/2 left-4 sm:left-8 items-start text-left',
  center: 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 items-center text-center',
  'center-right': 'top-1/2 -translate-y-1/2 right-4 sm:right-8 items-end text-right',
  'bottom-left': 'bottom-12 left-4 sm:bottom-14 sm:left-8 items-start text-left',
  'bottom-center': 'bottom-12 left-1/2 -translate-x-1/2 sm:bottom-14 items-center text-center',
  'bottom-right': 'bottom-12 right-4 sm:bottom-14 sm:right-8 items-end text-right',
};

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
export const isHeroVideo = (url, mimeType = '') => {
  if (mimeType && String(mimeType).toLowerCase().startsWith('video/')) return true;
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim().toLowerCase();
  return (
    trimmed.startsWith('data:video/') ||
    /\.(mp4|webm|ogg|mov|m4v|mkv|avi|flv|wmv|3gp)($|\?)/i.test(trimmed)
  );
};

const isHeroImage = (url, mimeType = '') => {
  if (mimeType && String(mimeType).toLowerCase().startsWith('image/')) return true;
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim().toLowerCase();
  if (trimmed.startsWith('data:image/')) return true;
  if (isHeroVideo(trimmed, mimeType)) return false;
  if (/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|zip|rar|txt|csv|mp3|wav|m4a)($|\?)/i.test(trimmed)) {
    return false;
  }
  return true;
};

const createSlideObject = (raw) => {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const cleanUrl = raw.trim();
    if (!cleanUrl || isOldChurchPhoto(cleanUrl)) return null;
    return {
      url: cleanUrl,
      mimeType: '',
      fileName: '',
      text: '',
      textPosition: 'bottom-center',
      duration: null,
      animation: '',
    };
  }
  if (typeof raw === 'object' && raw.url) {
    const cleanUrl = String(raw.url).trim();
    if (!cleanUrl || isOldChurchPhoto(cleanUrl)) return null;
    return {
      url: cleanUrl,
      mimeType: raw.mimeType || '',
      fileName: raw.fileName || '',
      text: raw.text || '',
      textPosition: TEXT_POSITION_CLASSES[raw.textPosition] ? raw.textPosition : 'bottom-center',
      duration: Number(raw.duration) >= 500 ? Number(raw.duration) : null,
      animation: raw.animation || '',
    };
  }
  return null;
};

const normalizeSlidesList = (data) => {
  if (Array.isArray(data?.slides) && data.slides.length > 0) {
    const list = data.slides.map(createSlideObject).filter(Boolean);
    if (list.length > 0) return list;
  }
  if (Array.isArray(data?.bgImages) && data.bgImages.length > 0) {
    const list = data.bgImages.map(createSlideObject).filter(Boolean);
    if (list.length > 0) return list;
  }
  if (data?.bgImageUrl) {
    const single = createSlideObject(data.bgImageUrl);
    if (single) return [single];
  }
  return [];
};

// Crystal-clear Ultra HD default wallpapers
const DEFAULT_HERO_PHOTOS = [
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=2560&q=95',
  'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=2560&q=95',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2560&q=95',
  'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=2560&q=95',
];

const DEFAULT_HERO_SLIDES = DEFAULT_HERO_PHOTOS.map((url) => createSlideObject(url));

const getCachedHeroSettings = () => {
  try {
    const raw =
      localStorage.getItem(HERO_CACHE_KEY) ||
      localStorage.getItem('sni_hero_settings_cache_v3');
    if (raw) {
      const parsed = JSON.parse(raw);
      const slides = normalizeSlidesList(parsed);
      if (slides.length > 0) {
        return {
          slides,
          slideInterval: Number(parsed.slideInterval) >= 500 ? Number(parsed.slideInterval) : 4500,
          slideAnimation: parsed.slideAnimation || 'fade',
          autoSlide: parsed.autoSlide !== false,
          globalText: typeof parsed.globalText === 'string' ? parsed.globalText : '',
          globalTextPosition: TEXT_POSITION_CLASSES[parsed.globalTextPosition]
            ? parsed.globalTextPosition
            : 'bottom-center',
        };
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
  const { pageContents, homeRecentUpdates, pageContentsLoading } = usePortal();

  const isAdmin = isAdminAccount(currentUser, userProfile);

  // Load from local storage cache immediately (0ms delay) so no fallback photo ever flashes
  const [heroSettings, setHeroSettings] = useState(() => {
    const cached = getCachedHeroSettings();
    if (cached) return cached;
    return {
      slides: DEFAULT_HERO_SLIDES,
      slideInterval: 4500,
      slideAnimation: 'fade',
      autoSlide: true,
      globalText: '',
      globalTextPosition: 'bottom-center',
    };
  });

  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [prevSlideIndex, setPrevSlideIndex] = useState(null);
  const [transitionTick, setTransitionTick] = useState(0);
  const prevSlideClearTimerRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);

  const goToSlide = useCallback((nextIndexOrUpdater) => {
    setCurrentSlideIndex((prev) => {
      const total = heroSettings.slides.length || 1;
      const rawNext =
        typeof nextIndexOrUpdater === 'function' ? nextIndexOrUpdater(prev) : nextIndexOrUpdater;
      const normalized = ((rawNext % total) + total) % total;
      if (normalized === prev) return prev;
      setPrevSlideIndex(prev);
      setTransitionTick((t) => t + 1);
      if (prevSlideClearTimerRef.current) clearTimeout(prevSlideClearTimerRef.current);
      prevSlideClearTimerRef.current = setTimeout(() => {
        setPrevSlideIndex(null);
      }, 1250);
      return normalized;
    });
  }, [heroSettings.slides.length]);

  useEffect(() => () => {
    if (prevSlideClearTimerRef.current) clearTimeout(prevSlideClearTimerRef.current);
  }, []);
  const recentUpdates = pageContents && pageContents.length > 0 ? pageContents : (homeRecentUpdates || []);
  const totalPublishedCount = recentUpdates.length;

  // Modal State
  const [isHeroModalOpen, setIsHeroModalOpen] = useState(false);
  const isHeroModalOpenRef = useRef(false);
  useEffect(() => {
    isHeroModalOpenRef.current = isHeroModalOpen;
  }, [isHeroModalOpen]);
  const [heroForm, setHeroForm] = useState(() => ({
    slides: heroSettings.slides.map((s) => ({ ...s })),
    slideInterval: heroSettings.slideInterval || 4500,
    slideAnimation: heroSettings.slideAnimation || 'fade',
    autoSlide: heroSettings.autoSlide !== false,
    globalText: heroSettings.globalText || '',
    globalTextPosition: heroSettings.globalTextPosition || 'bottom-center',
  }));
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [savingHero, setSavingHero] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);

  // Touch Swipe Ref for Mobile
  const touchStartX = useRef(null);
  const touchEndX = useRef(null);

  // 1. Subscribe to Hero Settings from Firestore in real-time & sync cache
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'site_settings', 'home_hero'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          let slides = normalizeSlidesList(data);
          if (slides.length === 0) slides = DEFAULT_HERO_SLIDES.map((s) => ({ ...s }));

          const loaded = {
            slides,
            slideInterval: Number(data.slideInterval) >= 500 ? Number(data.slideInterval) : 4500,
            slideAnimation: data.slideAnimation || 'fade',
            autoSlide: data.autoSlide !== false,
            globalText: typeof data.globalText === 'string' ? data.globalText : '',
            globalTextPosition: TEXT_POSITION_CLASSES[data.globalTextPosition]
              ? data.globalTextPosition
              : 'bottom-center',
          };
          setHeroSettings(loaded);
          if (!isHeroModalOpenRef.current) {
            setHeroForm({
              slides: loaded.slides.map((s) => ({ ...s })),
              slideInterval: loaded.slideInterval,
              slideAnimation: loaded.slideAnimation,
              autoSlide: loaded.autoSlide,
              globalText: loaded.globalText,
              globalTextPosition: loaded.globalTextPosition,
            });
          }
          setCurrentSlideIndex((prev) => (prev >= loaded.slides.length ? 0 : prev));
          try {
            localStorage.setItem(HERO_CACHE_KEY, JSON.stringify(loaded));
          } catch (cacheErr) {
            console.warn('Hero cache write warning:', cacheErr);
          }
        } else {
          const fallback = {
            slides: DEFAULT_HERO_SLIDES.map((s) => ({ ...s })),
            slideInterval: 4500,
            slideAnimation: 'fade',
            autoSlide: true,
          };
          setHeroSettings(fallback);
          if (!isHeroModalOpenRef.current) {
            setHeroForm(fallback);
          }
        }
      },
      (err) => {
        console.warn('Could not listen to hero settings:', err);
      }
    );
    return () => unsub();
  }, []);

  // Upload unlimited files of ANY format (images, GIFs, SVGs, videos, PDFs, audio, etc.)
  const handleMultipleFilesSelect = useCallback((e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (e.target) e.target.value = '';

    setUploadingCount((c) => c + files.length);

    files.forEach((file) => {
      const mime = String(file.type || '').toLowerCase();
      const lowerName = String(file.name || '').toLowerCase();
      const isStaticRasterImage =
        mime.startsWith('image/') &&
        !mime.includes('gif') &&
        !mime.includes('svg') &&
        !/\.(gif|svg)$/i.test(lowerName);

      if (isStaticRasterImage) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const img = new Image();
          img.onload = async () => {
            try {
              const canvas = document.createElement('canvas');
              let width = img.width;
              let height = img.height;
              const maxDim = 2560;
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

              const compressed = canvas.toDataURL('image/jpeg', 0.94);
              const uploaded = await uploadToSniDriveOrFallback(compressed, {
                fileName: file.name ? file.name.replace(/\.[^/.]+$/, '.jpg') : `hero_${Date.now()}.jpg`,
                mimeType: 'image/jpeg',
                subFolder: 'Hero',
                fallbackDataUrl: compressed,
              });

              const slide = createSlideObject({
                url: uploaded.url,
                mimeType: 'image/jpeg',
                fileName: file.name || '',
              });
              if (slide) {
                setHeroForm((prev) => ({
                  ...prev,
                  slides: [...prev.slides, slide],
                }));
              }
            } finally {
              setUploadingCount((c) => Math.max(0, c - 1));
            }
          };
          img.onerror = async () => {
            try {
              const uploaded = await uploadToSniDriveOrFallback(file, {
                fileName: file.name || `hero_${Date.now()}`,
                mimeType: file.type || 'application/octet-stream',
                subFolder: 'Hero',
                fallbackDataUrl: event.target.result,
              });
              const slide = createSlideObject({
                url: uploaded.url,
                mimeType: file.type || '',
                fileName: file.name || '',
              });
              if (slide) {
                setHeroForm((prev) => ({
                  ...prev,
                  slides: [...prev.slides, slide],
                }));
              }
            } finally {
              setUploadingCount((c) => Math.max(0, c - 1));
            }
          };
          img.src = event.target.result;
        };
        reader.onerror = () => setUploadingCount((c) => Math.max(0, c - 1));
        reader.readAsDataURL(file);
        return;
      }

      // Any other file format (GIF, SVG, Video, PDF, Audio, Document, etc.)
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const uploaded = await uploadToSniDriveOrFallback(file, {
            fileName: file.name || `hero_${Date.now()}`,
            mimeType: file.type || 'application/octet-stream',
            subFolder: 'Hero',
            fallbackDataUrl: event.target.result,
          });
          const slide = createSlideObject({
            url: uploaded.url,
            mimeType: file.type || '',
            fileName: file.name || '',
          });
          if (slide) {
            setHeroForm((prev) => ({
              ...prev,
              slides: [...prev.slides, slide],
            }));
          }
        } finally {
          setUploadingCount((c) => Math.max(0, c - 1));
        }
      };
      reader.onerror = () => setUploadingCount((c) => Math.max(0, c - 1));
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
          if (items[i].kind === 'file') {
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

  const activeSlide = heroSettings.slides[currentSlideIndex] || heroSettings.slides[0];
  const currentSlideDurationMs =
    Number(activeSlide?.duration) >= 500
      ? Number(activeSlide.duration)
      : Number(heroSettings.slideInterval) >= 500
      ? Number(heroSettings.slideInterval)
      : 4500;

  // 3. Auto-sliding timer honoring per-slide timing (0.5s minimum)
  useEffect(() => {
    if (!heroSettings.autoSlide || isHovered || heroSettings.slides.length <= 1) return;
    const timer = setTimeout(() => {
      goToSlide((prev) => (prev + 1) % heroSettings.slides.length);
    }, currentSlideDurationMs);

    return () => clearTimeout(timer);
  }, [
    heroSettings.autoSlide,
    isHovered,
    heroSettings.slides.length,
    currentSlideIndex,
    currentSlideDurationMs,
    goToSlide,
  ]);

  // Slide navigation
  const handlePrevSlide = (e) => {
    if (e) e.stopPropagation();
    goToSlide((prev) =>
      prev === 0 ? heroSettings.slides.length - 1 : prev - 1
    );
  };

  const handleNextSlide = (e) => {
    if (e) e.stopPropagation();
    goToSlide((prev) => (prev + 1) % heroSettings.slides.length);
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

  // Compress an oversized data:image URL so Firestore's 1 MiB document limit is never exceeded
  const compressDataImageUrl = (dataUrl, maxDim = 1280, quality = 0.72) =>
    new Promise((resolve) => {
      if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d', { alpha: false });
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });

  // Save to Firestore & local cache (with auto-compression + 15s timeout guard)
  const handleSaveHero = async (e) => {
    e.preventDefault();
    let cleanSlides = heroForm.slides
      .map((s) => createSlideObject(s))
      .filter(Boolean);
    if (cleanSlides.length === 0) {
      alert('Please have at least one item in the slideshow.');
      return;
    }
    setSavingHero(true);
    try {
      const normalizedInterval = Math.max(500, Number(heroForm.slideInterval) || 4500);
      const hasDataUrls = cleanSlides.some((s) => String(s.url || '').startsWith('data:'));

      // Estimate payload size; if large data:image URLs exist, compress them to fit Firestore's 1 MiB limit
      const estimateSize = (slides) => JSON.stringify(slides).length;
      if (hasDataUrls && estimateSize(cleanSlides) > 850000) {
        cleanSlides = await Promise.all(
          cleanSlides.map(async (s) =>
            String(s.url || '').startsWith('data:image/')
              ? { ...s, url: await compressDataImageUrl(s.url, 1200, 0.7) }
              : s
          )
        );
      }
      if (hasDataUrls && estimateSize(cleanSlides) > 880000) {
        cleanSlides = await Promise.all(
          cleanSlides.map(async (s) =>
            String(s.url || '').startsWith('data:image/')
              ? { ...s, url: await compressDataImageUrl(s.url, 860, 0.58) }
              : s
          )
        );
      }

      const finalBytes = new Blob([JSON.stringify(cleanSlides)]).size;
      if (finalBytes > 980000) {
        const kb = Math.round(finalBytes / 1024);
        alert(
          `Cannot save: total slide data is ${kb} KB (Firestore limit is ~1000 KB). ` +
            'Connect Google Drive or paste direct image URLs for large photos/videos, or remove heavy base64 slides.'
        );
        return;
      }

      // Only duplicate compact http(s) URLs in legacy bgImages/bgImageUrl fields (never duplicate large data: URLs!)
      const compactUrls = cleanSlides
        .map((s) => s.url)
        .filter((u) => /^https?:\/\//i.test(String(u || '')));

      const payload = {
        slides: cleanSlides,
        bgImages: compactUrls,
        bgImageUrl: compactUrls[0] || '',
        slideInterval: normalizedInterval,
        slideAnimation: heroForm.slideAnimation || 'fade',
        autoSlide: heroForm.autoSlide !== false,
        globalText: typeof heroForm.globalText === 'string' ? heroForm.globalText : '',
        globalTextPosition: TEXT_POSITION_CLASSES[heroForm.globalTextPosition]
          ? heroForm.globalTextPosition
          : 'bottom-center',
        badge: '',
        title: '',
        subtitle: '',
      };

      const savePromise = setDoc(doc(db, 'site_settings', 'home_hero'), payload);
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error('Save timed out after 15 seconds. Please check your connection or use smaller images / URLs.')),
          15000
        )
      );
      await Promise.race([savePromise, timeoutPromise]);

      const updated = {
        slides: cleanSlides,
        slideInterval: normalizedInterval,
        slideAnimation: heroForm.slideAnimation || 'fade',
        autoSlide: heroForm.autoSlide !== false,
        globalText: payload.globalText,
        globalTextPosition: payload.globalTextPosition,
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
      alert('Failed to save: ' + (err?.message || 'Unknown error'));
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
    if (url.includes('images.unsplash.com') && !url.includes('w=')) {
      url += (url.includes('?') ? '&' : '?') + 'auto=format&fit=crop&w=2560&q=95';
    }
    const slide = createSlideObject({ url });
    if (slide) {
      setHeroForm((prev) => ({
        ...prev,
        slides: [...prev.slides, slide],
      }));
    }
    setNewPhotoUrl('');
  };

  const handleUpdateSlideField = (index, field, value) => {
    setHeroForm((prev) => ({
      ...prev,
      slides: prev.slides.map((s, idx) =>
        idx === index ? { ...s, [field]: value } : s
      ),
    }));
  };

  const handleRemoveSlide = (indexToRemove) => {
    setHeroForm((prev) => ({
      ...prev,
      slides: prev.slides.filter((_, idx) => idx !== indexToRemove),
    }));
  };

  const handleMoveSlide = (index, direction) => {
    const newSlides = [...heroForm.slides];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= newSlides.length) return;
    const temp = newSlides[index];
    newSlides[index] = newSlides[targetIndex];
    newSlides[targetIndex] = temp;
    setHeroForm((prev) => ({ ...prev, slides: newSlides }));
  };

  const isAutoPlaying = heroSettings.autoSlide && !isHovered && heroSettings.slides.length > 1;

  return (
    <div className="bg-white text-slate-900 font-sans">
      {/* ============================================================== */}
      {/* 1. ADAPTIVE FULL-HD PHOTO HERO BANNER (PHONE / TAB / PC)       */}
      {/* ============================================================== */}
      <section
        className="relative w-full min-h-[180px] overflow-hidden bg-[#071B3B] select-none group"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Dual-Layer Blink-Free Slides (Outgoing stays solid underneath while Incoming glides in on top) */}
        {heroSettings.slides.map((slide, idx) => {
          const mediaUrl = upgradeToFullHdUrl(slide.url, 2560);
          const totalSlides = heroSettings.slides.length;
          const nextSlideIndex = totalSlides > 1 ? (currentSlideIndex + 1) % totalSlides : 0;
          const isActive = idx === currentSlideIndex;
          const isOutgoing = prevSlideIndex !== null && idx === prevSlideIndex && !isActive;
          const shouldPreload = isActive || isOutgoing || idx === nextSlideIndex || idx === 0;
          const rawAnimKey = slide.animation || heroSettings.slideAnimation || 'fade';
          const resolvedAnimKey = resolveHeroAnimationKey(rawAnimKey, transitionTick);
          const animClass = isActive && transitionTick > 0 ? `sni-hero-anim-${resolvedAnimKey}` : '';
          const posClass =
            TEXT_POSITION_CLASSES[slide.textPosition] || TEXT_POSITION_CLASSES['bottom-center'];
          const videoSlide = isHeroVideo(mediaUrl, slide.mimeType);
          const imageSlide = isHeroImage(mediaUrl, slide.mimeType);

          return (
            <div
              key={slide.url || `hero-slide-${idx}`}
              className={
                isActive
                  ? `relative z-[2] w-full flex items-center justify-center opacity-100 will-change-transform ${animClass}`
                  : isOutgoing
                  ? 'absolute inset-0 z-[1] w-full flex items-center justify-center opacity-100 pointer-events-none'
                  : 'absolute inset-0 z-0 w-full flex items-center justify-center opacity-0 pointer-events-none'
              }
            >
              {/* Soft Ambient Wide-Screen Fill (for wide PC monitors) */}
              {imageSlide && (
                <img
                  src={mediaUrl}
                  alt=""
                  aria-hidden="true"
                  loading={shouldPreload ? 'eager' : 'lazy'}
                  decoding="async"
                  className="hidden sm:block absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45 pointer-events-none select-none"
                />
              )}

              {videoSlide ? (
                <video
                  src={mediaUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="relative z-1 w-auto max-w-full h-auto max-h-[68dvh] sm:max-h-[70dvh] lg:max-h-[min(72dvh,560px)] mx-auto block select-none"
                />
              ) : imageSlide ? (
                <img
                  src={mediaUrl}
                  alt={slide.text || slide.fileName || `Hero slide ${idx + 1}`}
                  loading={shouldPreload ? 'eager' : 'lazy'}
                  fetchPriority={isActive || idx === nextSlideIndex ? 'high' : 'auto'}
                  decoding={isActive || isOutgoing ? 'sync' : 'async'}
                  className="relative z-1 w-auto max-w-full h-auto max-h-[68dvh] sm:max-h-[70dvh] lg:max-h-[min(72dvh,560px)] mx-auto block select-none shadow-2xl"
                />
              ) : (
                <a
                  href={mediaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="relative z-1 flex flex-col items-center justify-center gap-3 px-8 py-16 text-white hover:text-amber-300 transition"
                >
                  <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/25 flex items-center justify-center backdrop-blur-sm">
                    <FileText className="w-8 h-8" />
                  </div>
                  <span className="text-sm font-bold tracking-wide max-w-md text-center truncate">
                    {slide.fileName || 'Open Uploaded File'}
                  </span>
                </a>
              )}

              {/* Optional Per-Slide Text Overlay (or Shared Global Text Overlay across all slides) */}
              {(() => {
                const effectiveText =
                  slide.text && slide.text.trim()
                    ? slide.text
                    : heroSettings.globalText && heroSettings.globalText.trim()
                    ? heroSettings.globalText
                    : '';
                const effectivePosClass =
                  slide.text && slide.text.trim()
                    ? posClass
                    : TEXT_POSITION_CLASSES[heroSettings.globalTextPosition] ||
                      TEXT_POSITION_CLASSES['bottom-center'];
                if (!effectiveText) return null;
                return (
                  <div
                    className={`absolute z-10 max-w-[85%] sm:max-w-xl flex flex-col pointer-events-none ${effectivePosClass}`}
                  >
                    <div className="px-4 py-2 sm:px-5 sm:py-2.5 rounded-2xl bg-black/50 backdrop-blur-md border border-white/15 text-white text-sm sm:text-lg lg:text-xl font-bold leading-snug shadow-xl whitespace-pre-wrap">
                      {effectiveText}
                    </div>
                  </div>
                );
              })()}
            </div>
          );
        })}

        {/* Subtle Bottom Gradient Scrim for Slide Controls */}
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/40 via-black/15 to-transparent pointer-events-none z-10" />

        {/* Admin Edit Hero Button */}
        {isAdmin && (
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
            <button
              type="button"
              onClick={() => {
                setHeroForm({
                  slides: heroSettings.slides.map((s) => ({ ...s })),
                  slideInterval: heroSettings.slideInterval || 4500,
                  slideAnimation: heroSettings.slideAnimation || 'fade',
                  autoSlide: heroSettings.autoSlide !== false,
                  globalText: heroSettings.globalText || '',
                  globalTextPosition: heroSettings.globalTextPosition || 'bottom-center',
                });
                setIsHeroModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white text-slate-900 font-bold text-[11px] shadow-md transition cursor-pointer"
            >
              <Pencil className="w-3 h-3 text-[#0F294A]" />
              <span>Edit Hero ({heroSettings.slides.length})</span>
            </button>
          </div>
        )}

        {/* Hero Slideshow Timing Progress Bars (Prev/Next buttons removed per user request) */}
        {heroSettings.slides.length > 1 && (
          <div className="absolute inset-x-0 bottom-0 z-20 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-3 sm:pb-5 flex items-center justify-end gap-4">
            {/* Bottom Carousel Timing Progress Bars */}
            <div className="flex items-center gap-1.5 flex-wrap justify-end max-w-full">
              {heroSettings.slides.map((_, idx) => {
                const isActive = idx === currentSlideIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => goToSlide(idx)}
                    className={`relative h-1.5 rounded-full overflow-hidden transition-all cursor-pointer ${
                      isActive ? 'w-10 bg-white/35' : 'w-2.5 bg-white/40 hover:bg-white/75'
                    }`}
                    aria-label={`Go to slide ${idx + 1}`}
                  >
                    {isActive && (
                      <span
                        key={`${currentSlideIndex}-${currentSlideDurationMs}-${isAutoPlaying ? 'play' : 'hold'}`}
                        className="absolute inset-0 bg-white origin-left rounded-full"
                        style={
                          isAutoPlaying
                            ? {
                                animation: `sniHeroProgress ${currentSlideDurationMs}ms linear forwards`,
                              }
                            : { transform: 'scaleX(1)' }
                        }
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* ============================================================== */}
      {/* 2. HOME SECTIONS (Recent Updates + Official Portal Photo Cards) */}
      {/* ============================================================== */}
      <HomeCategoryCards
        recentUpdates={recentUpdates}
        totalPublishedCount={totalPublishedCount}
        recentLoading={pageContentsLoading}
      />

      {/* ============================================================== */}
      {/* 3. DYNAMIC PHOTO SHOWCASE & VISUAL GALLERY                     */}
      {/* ============================================================== */}
      <div id="photos-section" className="bg-white border-t border-slate-100">
        <PhotoGalleryManager
          targetPage="home"
          sectionTitleEn="Featured Photos & Visual Gallery"
          sectionTitleTe="ముఖ్య ఛాయాచిత్రాలు & విశేషాలు"
        />
      </div>

      {/* ============================================================== */}
      {/* ADMIN HERO SLIDESHOW MODAL (Unlimited Uploads, Per-Slide Config)*/}
      {/* ============================================================== */}
      {isHeroModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 flex-wrap">
                <ImageIcon className="w-5 h-5 text-[#C59B27]" />
                <h3 className="text-base font-bold text-[#071B3B]">
                  Manage Hero Slideshow
                </h3>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <Sparkles className="w-3 h-3 text-emerald-600" />
                  Unlimited • Any Format
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsHeroModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveHero} className="flex-1 overflow-y-auto space-y-5 text-xs py-4 pr-1">
              {/* 1. Global Slideshow Settings */}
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
                    Auto-slide automatically
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <label className="text-slate-600 font-semibold">Default speed:</label>
                    <select
                      value={heroForm.slideInterval}
                      onChange={(e) =>
                        setHeroForm({
                          ...heroForm,
                          slideInterval: Number(e.target.value),
                        })
                      }
                      className="p-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-800"
                    >
                      {SLIDE_TIMING_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-slate-600 font-semibold">All slides animation:</label>
                    <select
                      value={heroForm.slideAnimation}
                      onChange={(e) =>
                        setHeroForm({
                          ...heroForm,
                          slideAnimation: e.target.value,
                        })
                      }
                      className="p-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-800"
                    >
                      {HERO_ANIMATION_GROUPS.map((grp) => (
                        <optgroup key={grp.group} label={grp.group}>
                          {grp.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Shared Text Overlay for ALL Slides */}
                <div className="w-full pt-2 mt-1 border-t border-slate-200/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <label className="text-slate-600 font-semibold text-xs whitespace-nowrap">
                    All slides text overlay:
                  </label>
                  <input
                    type="text"
                    value={heroForm.globalText || ''}
                    onChange={(e) =>
                      setHeroForm({
                        ...heroForm,
                        globalText: e.target.value,
                      })
                    }
                    placeholder="Optional shared text overlay for all slides..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                  <select
                    value={heroForm.globalTextPosition || 'bottom-center'}
                    onChange={(e) =>
                      setHeroForm({
                        ...heroForm,
                        globalTextPosition: e.target.value,
                      })
                    }
                    title="Shared text position"
                    className="p-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700"
                  >
                    {TEXT_POSITION_OPTIONS.map((pos) => (
                      <option key={pos.value} value={pos.value}>
                        {pos.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 2. Add Unlimited Files (Any Format) */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block font-bold text-slate-800 text-xs">
                    + Upload Unlimited Files (Images, GIF, SVG, Videos, PDFs, Any Format)
                  </label>
                  <span className="text-[11px] text-amber-700 font-medium">
                    Also supports Copy-Paste (Ctrl+V)
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-bold cursor-pointer transition shadow-sm">
                    <Upload className="w-4 h-4 text-[#F4B942]" />
                    <span>
                      {uploadingCount > 0
                        ? `Uploading (${uploadingCount})...`
                        : 'Upload Any File Format'}
                    </span>
                    <input
                      type="file"
                      accept="*/*"
                      multiple
                      onChange={handleMultipleFilesSelect}
                      className="hidden"
                    />
                  </label>
                  <span className="text-[11px] text-slate-500">
                    No upload limit — select as many files as you want.
                  </span>
                </div>

                <div className="flex gap-2 pt-1">
                  <input
                    type="url"
                    value={newPhotoUrl}
                    onChange={(e) => setNewPhotoUrl(e.target.value)}
                    placeholder="Or paste any image/video/file URL (https://...)"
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

              {/* 3. Active Slides with Per-Slide Optional Text, Place, Timing & Animation */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-bold text-slate-800 text-xs">
                    Current Slides ({heroForm.slides.length} items)
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Optional text, position, custom time & animation per upload
                  </span>
                </div>

                {heroForm.slides.length === 0 ? (
                  <p className="text-center py-6 text-rose-500 font-semibold bg-rose-50 rounded-xl">
                    No items added. Please add at least 1 file.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {heroForm.slides.map((slide, idx) => {
                      const videoSlide = isHeroVideo(slide.url, slide.mimeType);
                      const imageSlide = isHeroImage(slide.url, slide.mimeType);
                      return (
                        <div
                          key={idx}
                          className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-2xs flex flex-col"
                        >
                          {/* Preview + Reorder/Delete */}
                          <div className="relative group aspect-video bg-slate-900 overflow-hidden">
                            {videoSlide ? (
                              <video
                                src={slide.url}
                                className="w-full h-full object-cover"
                                muted
                                playsInline
                              />
                            ) : imageSlide ? (
                              <img
                                src={slide.url}
                                alt={`Slide ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center text-white/85 gap-1 p-3">
                                <FileText className="w-7 h-7" />
                                <span className="text-[11px] font-semibold truncate max-w-full">
                                  {slide.fileName || 'Uploaded File'}
                                </span>
                              </div>
                            )}

                            {/* Slide Badge */}
                            <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/75 text-white font-bold text-[10px] shadow-sm">
                              #{idx + 1}
                            </div>

                            {/* Action buttons overlay */}
                            <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleMoveSlide(idx, -1)}
                                  className="p-1.5 bg-white/90 hover:bg-white text-slate-800 rounded-lg shadow-sm transition cursor-pointer"
                                  title="Move Left"
                                >
                                  <ArrowLeft className="w-3 h-3" />
                                </button>
                              )}
                              {idx < heroForm.slides.length - 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleMoveSlide(idx, 1)}
                                  className="p-1.5 bg-white/90 hover:bg-white text-slate-800 rounded-lg shadow-sm transition cursor-pointer"
                                  title="Move Right"
                                >
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveSlide(idx)}
                                className="p-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-sm transition cursor-pointer"
                                title="Delete this slide"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          {/* Per-Slide Optional Settings */}
                          <div className="p-3 space-y-2 bg-slate-50/70">
                            <input
                              type="text"
                              value={slide.text || ''}
                              onChange={(e) => handleUpdateSlideField(idx, 'text', e.target.value)}
                              placeholder="Optional text overlay for this slide..."
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                            />
                            <div className="grid grid-cols-3 gap-1.5">
                              <select
                                value={slide.textPosition || 'bottom-center'}
                                onChange={(e) =>
                                  handleUpdateSlideField(idx, 'textPosition', e.target.value)
                                }
                                title="Text position"
                                className="px-1.5 py-1 rounded-lg border border-slate-300 bg-white text-[10.5px] font-medium text-slate-700"
                              >
                                {TEXT_POSITION_OPTIONS.map((pos) => (
                                  <option key={pos.value} value={pos.value}>
                                    {pos.label}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={slide.duration || ''}
                                onChange={(e) =>
                                  handleUpdateSlideField(
                                    idx,
                                    'duration',
                                    e.target.value ? Number(e.target.value) : null
                                  )
                                }
                                title="Custom slide timing"
                                className="px-1.5 py-1 rounded-lg border border-slate-300 bg-white text-[10.5px] font-medium text-slate-700"
                              >
                                <option value="">Time: Global</option>
                                {SLIDE_TIMING_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label.split(' (')[0]}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={slide.animation || ''}
                                onChange={(e) =>
                                  handleUpdateSlideField(idx, 'animation', e.target.value)
                                }
                                title="Custom slide animation"
                                className="px-1.5 py-1 rounded-lg border border-slate-300 bg-white text-[10.5px] font-medium text-slate-700"
                              >
                                <option value="">Anim: Global</option>
                                {HERO_ANIMATION_GROUPS.map((grp) => (
                                  <optgroup key={grp.group} label={grp.group}>
                                    {grp.options.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </optgroup>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer Save & Cancel Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 sticky bottom-0 bg-white">
                <button
                  type="button"
                  onClick={() => setIsHeroModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingHero || uploadingCount > 0 || heroForm.slides.length === 0}
                  className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold uppercase tracking-wider transition shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {uploadingCount > 0
                      ? `Uploading (${uploadingCount})...`
                      : savingHero
                      ? 'Saving...'
                      : 'Save Slideshow'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
