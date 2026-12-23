import { useState, useEffect, useRef, useMemo } from 'react';
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth, isAdminAccount } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { normalizeImageUrl, upgradeToFullHdUrl } from './notion/NotionCover';
import { uploadToSniDriveOrFallback } from '../utils/googleDriveUpload';
import {
  Image as ImageIcon,
  Plus,
  Pencil,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Upload,
  LayoutGrid,
  SlidersHorizontal,
  Link as LinkIcon,
  Loader2,
  Check,
  FolderPlus,
  Calendar,
  QrCode,
} from 'lucide-react';
import FullscreenPhotoLightbox from './FullscreenPhotoLightbox';
import GalleryShareModal from './GalleryShareModal';
import { getExplicitPhotoTitle } from '../utils/galleryHelpers';

function isVideoMediaUrl(url = '') {
  if (!url || typeof url !== 'string') return false;
  return (
    url.startsWith('data:video/') ||
    url.includes('sni_type=video') ||
    /\.(mp4|webm|ogg|mov|m4v|mkv|avi|flv|wmv|3gp)(\?.*)?$/i.test(url)
  );
}

/**
 * Cute single-photo-sized Album Card that automatically slides through all photos
 * inside the album with a buttery-soft 0.6s slide + crossfade transition.
 */
const GALLERY_CACHE_PREFIX = 'sni_gallery_cache_v1_';

function readGalleryCache(targetPage) {
  try {
    const raw = localStorage.getItem(GALLERY_CACHE_PREFIX + targetPage);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGalleryCache(targetPage, items) {
  try {
    const lightweight = (items || [])
      .filter((p) => p && typeof p.imageUrl === 'string' && !p.imageUrl.startsWith('data:'))
      .slice(0, 80)
      .map((p) => ({
        id: p.id,
        targetPage: p.targetPage,
        imageUrl: p.imageUrl,
        title: p.title || '',
        titleEn: p.titleEn || '',
        titleTe: p.titleTe || '',
        caption: p.caption || '',
        captionEn: p.captionEn || '',
        captionTe: p.captionTe || '',
        linkUrl: p.linkUrl || null,
        albumId: p.albumId || null,
        albumTitle: p.albumTitle || null,
        albumDate: p.albumDate || null,
        albumDesc: p.albumDesc || null,
        createdAtMs: p.createdAt?.toMillis ? p.createdAt.toMillis() : p.createdAtMs || 0,
      }));
    localStorage.setItem(GALLERY_CACHE_PREFIX + targetPage, JSON.stringify(lightweight));
  } catch {
    // ignore storage quota errors
  }
}

export function AutoSlidingAlbumCard({
  album,
  index = 0,
  isAdmin = false,
  isTelugu = false,
  onOpenAlbum,
  onShareAlbum,
  onAddToAlbum,
  onDeleteAlbum,
  className = '',
}) {
  const photos = useMemo(() => album?.photos || [], [album]);
  const count = photos.length;
  // Append first photo at the end so looping last -> first glides forward seamlessly with zero rewind/flash
  const trackPhotos = useMemo(() => (count > 1 ? [...photos, photos[0]] : photos), [photos, count]);

  const [trackIndex, setTrackIndex] = useState(0);
  const [withTransition, setWithTransition] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const resetTimerRef = useRef(null);

  const safeIdx = count > 0 ? trackIndex % count : 0;

  // Smart rolling preload: warm upcoming 5 photos in browser cache at fast card resolution (800px)
  // so slide 0 loads instantly while upcoming slides are already decoded with zero flash!
  useEffect(() => {
    if (count === 0) return;
    const ahead = Math.min(count, 5);
    for (let step = 0; step < ahead; step += 1) {
      const target = photos[(safeIdx + step) % count];
      if (!target || isVideoMediaUrl(target.imageUrl)) continue;
      const img = new Image();
      img.decoding = 'async';
      img.src = upgradeToFullHdUrl(target.imageUrl, 800);
    }
  }, [safeIdx, count, photos]);

  useEffect(() => {
    if (count <= 1) return undefined;
    let intervalId = null;
    const staggerMs = (index % 4) * 200;
    const startTimer = setTimeout(() => {
      intervalId = setInterval(() => {
        if (document.hidden) return;
        setWithTransition(true);
        setTrackIndex((curr) => (curr >= count ? count : curr + 1));
      }, 1000);
    }, staggerMs);

    return () => {
      clearTimeout(startTimer);
      if (intervalId) clearInterval(intervalId);
    };
  }, [count, index]);

  // After sliding onto the cloned first slide (index === count), silently snap back to 0 without transition
  useEffect(() => {
    if (count <= 1 || trackIndex !== count) return undefined;
    resetTimerRef.current = setTimeout(() => {
      setWithTransition(false);
      setTrackIndex(0);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setWithTransition(true);
        });
      });
    }, 660);
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, [trackIndex, count]);

  if (count === 0) return null;

  const dotCount = Math.min(count, 6);
  const activeDot = count <= 6 ? safeIdx : Math.round((safeIdx / (count - 1)) * (dotCount - 1));

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpenAlbum(album)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenAlbum(album);
        }
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onContextMenu={(e) => {
        if (!isAdmin) e.preventDefault();
      }}
      className={`group relative aspect-[16/10] rounded-[26px] overflow-hidden bg-slate-100 border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,41,74,0.22)] hover:shadow-[0_20px_45px_-16px_rgba(15,41,74,0.32)] hover:-translate-y-1 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B27] ${className}`}
      aria-label={`Open ${album.title} album (${count} photos)`}
    >
      {/* Seamless horizontal side-scroll track (zero flash, zero opacity blink) */}
      <div
        style={{
          transform: `translate3d(-${trackIndex * 100}%, 0, 0)`,
          transition: withTransition ? 'transform 0.65s cubic-bezier(0.25, 0.9, 0.3, 1)' : 'none',
          willChange: 'transform',
        }}
        className="flex h-full w-full"
      >
        {trackPhotos.map((photo, idx) => {
          const isImmediate = idx <= 2 || idx === trackPhotos.length - 1;
          const isNearCurrent =
            Math.abs(idx - trackIndex) <= 3 || (trackIndex >= count - 2 && idx <= 2);
          return (
            <div key={`${photo.id || idx}-${idx}`} className="w-full h-full shrink-0 relative overflow-hidden">
              {isVideoMediaUrl(photo.imageUrl) ? (
                <video
                  src={photo.imageUrl}
                  className={`w-full h-full object-cover transition-transform duration-500 ease-out ${
                    isHovered ? 'scale-[1.04]' : 'scale-100'
                  }`}
                  muted
                  playsInline
                  autoPlay
                  loop
                />
              ) : (
                <img
                  src={upgradeToFullHdUrl(photo.imageUrl, 800)}
                  alt={idx < count ? getExplicitPhotoTitle(photo, isTelugu) || album.title || 'Album Photo' : ''}
                  draggable={false}
                  loading={isImmediate || isNearCurrent ? 'eager' : 'lazy'}
                  fetchPriority={idx === 0 ? 'high' : 'auto'}
                  decoding="async"
                  className={`w-full h-full object-cover pointer-events-none select-none transition-transform duration-500 ease-out ${
                    isHovered ? 'scale-[1.04]' : 'scale-100'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Soft warm gradient scrim for cute minimal caption readability */}
      <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[#071B3B]/75 via-[#071B3B]/25 to-transparent pointer-events-none" />

      {/* Minimal Top-Left Photo Counter Pill */}
      <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/88 backdrop-blur-md text-[#0F294A] text-[11px] font-bold shadow-sm border border-white/60">
        <ImageIcon className="w-3 h-3 text-[#9A6B16]" />
        <span>
          {safeIdx + 1} / {count}
        </span>
      </div>

      {/* Admin Hover Controls */}
      {isAdmin && (
        <div
          className="absolute top-3 right-3 flex items-center gap-1.5 z-20 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition duration-300"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddToAlbum(album);
            }}
            className="p-1.5 rounded-full bg-white/92 hover:bg-white text-[#9A6B16] shadow-md backdrop-blur-md transition hover:scale-110 cursor-pointer"
            title="Add more photos to album"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => onDeleteAlbum(album, e)}
            className="p-1.5 rounded-full bg-white/92 hover:bg-white text-rose-600 shadow-md backdrop-blur-md transition hover:scale-110 cursor-pointer"
            title="Delete album"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bottom Album Label, Cute Dots & Subtle Share Pill */}
      <div className="absolute inset-x-0 bottom-0 z-10 px-4 pb-3.5 pt-2 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <h3
            className={`text-white text-sm sm:text-base font-extrabold tracking-tight drop-shadow-sm truncate ${
              isTelugu ? 'font-telugu' : ''
            }`}
          >
            {album.title}
          </h3>
          {count > 1 && (
            <div className="flex items-center gap-1.5 mt-1.5">
              {Array.from({ length: dotCount }).map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-500 ease-[cubic-bezier(0.25,0.9,0.3,1)] ${
                    i === activeDot ? 'w-5 bg-[#F4B942]' : 'w-1.5 bg-white/55'
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onShareAlbum(album);
          }}
          className="p-1.5 rounded-full bg-white/20 hover:bg-white/35 text-white backdrop-blur-md border border-white/25 transition shrink-0 cursor-pointer"
          title="Share Album Link & QR"
        >
          <QrCode className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Ultra-subtle smooth auto-slide progress line along the bottom */}
      {count > 1 && (
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/20 overflow-hidden pointer-events-none">
          <div
            key={`bar-${safeIdx}`}
            className="h-full bg-gradient-to-r from-[#F4B942] via-amber-200 to-[#F4B942] sni-album-progress"
          />
        </div>
      )}
    </div>
  );
}

export default function PhotoGalleryManager({
  targetPage = 'home',
  sectionTitleEn = 'Featured Photos & Visual Gallery',
  sectionTitleTe = 'ముఖ్య ఛాయాచిత్రాలు & విశేషాలు',
  className = '',
  initialAlbumId = '',
  initialPhotoId = '',
}) {
  const { userProfile, currentUser } = useAuth();
  const { isTelugu } = useLanguage();
  const isAdmin = isAdminAccount(currentUser, userProfile);

  const [photos, setPhotos] = useState(() => readGalleryCache(targetPage));
  const [loading, setLoading] = useState(() => readGalleryCache(targetPage).length === 0);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Album & Filter States
  const [selectedAlbumId, setSelectedAlbumId] = useState('all');
  const [viewingAlbum, setViewingAlbum] = useState(null); // Interactive Album Showcase modal

  // View Mode: 'slider' or 'grid'
  const [viewMode, setViewMode] = useState('slider');

  // Slider state
  const sliderRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  // Upload Mode: 'single' (one photo) | 'album' (batch multi-photo event album)
  const [uploadMode, setUploadMode] = useState('single');

  // Single Photo form states
  const [imageUrl, setImageUrl] = useState('');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [inputSourceTab, setInputSourceTab] = useState('upload'); // 'upload' | 'link'
  const [linkInput, setLinkInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [pasteNotice, setPasteNotice] = useState('');
  const fileInputRef = useRef(null);

  // Album Batch Upload form states
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumDate, setAlbumDate] = useState('');
  const [albumDesc, setAlbumDesc] = useState('');
  const [batchPhotos, setBatchPhotos] = useState([]); // Array of { id, url, name }
  const [batchUrlsInput, setBatchUrlsInput] = useState('');
  const [batchUploadProgress, setBatchUploadProgress] = useState({ current: 0, total: 0, active: false });
  const batchFileInputRef = useRef(null);

  // Active enlarged photo view in Lightbox
  const [previewPhotoIndex, setPreviewPhotoIndex] = useState(null);
  const [lightboxPhotosOverride, setLightboxPhotosOverride] = useState(null);

  // Share Link & QR Modal state
  const [shareItem, setShareItem] = useState(null);
  const initialDeepLinkHandledRef = useRef(false);

  // Real-time listener for photos for this targetPage
  useEffect(() => {
    try {
      const q = query(
        collection(db, 'site_photos'),
        where('targetPage', '==', targetPage)
      );

      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const items = [];
          snapshot.forEach((d) => {
            items.push({ id: d.id, ...d.data() });
          });
          // Sort client-side by order or createdAt descending
          items.sort((a, b) => {
            const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : a.createdAtMs || 0;
            const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : b.createdAtMs || 0;
            return timeB - timeA;
          });
          setPhotos(items);
          writeGalleryCache(targetPage, items);
          setLoading(false);

          if (!initialDeepLinkHandledRef.current && items.length > 0 && (initialAlbumId || initialPhotoId)) {
            let targetAlbumId = '';
            if (initialAlbumId) {
              const matching = items.find(
                (p) => p.albumId === initialAlbumId || p.albumTitle === initialAlbumId
              );
              if (matching) {
                targetAlbumId = matching.albumId || matching.albumTitle;
                setSelectedAlbumId(targetAlbumId);
              }
            }
            if (initialPhotoId) {
              const filtered = targetAlbumId
                ? items.filter((p) => (p.albumId || p.albumTitle) === targetAlbumId)
                : items;
              const idx = filtered.findIndex((p) => p.id === initialPhotoId);
              if (idx >= 0) {
                setPreviewPhotoIndex(idx);
              } else {
                const allIdx = items.findIndex((p) => p.id === initialPhotoId);
                if (allIdx >= 0) {
                  setSelectedAlbumId('all');
                  setPreviewPhotoIndex(allIdx);
                }
              }
            }
            initialDeepLinkHandledRef.current = true;
          }
        },
        (err) => {
          console.warn('Error fetching site_photos:', err);
          setLoading(false);
        }
      );

      return () => unsub();
    } catch (err) {
      console.warn('Error setting up site_photos listener:', err);
      Promise.resolve().then(() => setLoading(false));
    }
  }, [targetPage, initialAlbumId, initialPhotoId]);

  // Derive unique event albums from photos
  const albums = useMemo(() => {
    const map = {};
    photos.forEach((p) => {
      if (p.albumTitle) {
        const id = p.albumId || p.albumTitle;
        if (!map[id]) {
          map[id] = {
            id,
            title: p.albumTitle,
            desc: p.albumDesc || '',
            date: p.albumDate || '',
            coverPhoto: p.imageUrl,
            photos: [],
          };
        }
        map[id].photos.push(p);
      }
    });
    return Object.values(map);
  }, [photos]);

  // Filtered photos based on album selection
  const displayedPhotos = useMemo(() => {
    if (selectedAlbumId === 'all') return photos;
    return photos.filter((p) => (p.albumId || p.albumTitle) === selectedAlbumId);
  }, [photos, selectedAlbumId]);

  // Standalone photos that do not belong to any event album
  const standalonePhotos = useMemo(() => {
    return photos.filter((p) => !p.albumTitle);
  }, [photos]);

  // Unified showcase cards: each album is ONE auto-sliding photo-sized card, followed by any standalone photos
  const galleryCards = useMemo(() => {
    const cards = albums.map((album) => ({
      type: 'album',
      id: `album_${album.id}`,
      album,
    }));
    standalonePhotos.forEach((photo) => {
      cards.push({
        type: 'photo',
        id: `photo_${photo.id}`,
        photo,
      });
    });
    return cards;
  }, [albums, standalonePhotos]);

  const activeLightboxPhotos = lightboxPhotosOverride || displayedPhotos;

  // Check slider scroll position
  const checkSliderScroll = () => {
    if (!sliderRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = sliderRef.current;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
  };

  const handleScrollSlider = (direction) => {
    if (!sliderRef.current) return;
    const scrollAmount = sliderRef.current.clientWidth * 0.75;
    sliderRef.current.scrollBy({
      left: direction * scrollAmount,
      behavior: 'smooth',
    });
    setTimeout(checkSliderScroll, 350);
  };

  // Open Form for Adding New Photo or Album
  const handleOpenAdd = (mode = 'single', existingAlbum = null) => {
    setEditingPhoto(null);
    setImageUrl('');
    setLinkInput('');
    setTitle('');
    setCaption('');
    setLinkUrl('');
    setInputSourceTab('upload');
    setUploadMode(mode);

    if (existingAlbum) {
      setAlbumTitle(existingAlbum.title);
      setAlbumDate(existingAlbum.date || '');
      setAlbumDesc(existingAlbum.desc || '');
    } else {
      setAlbumTitle('');
      setAlbumDate('');
      setAlbumDesc('');
    }

    setBatchPhotos([]);
    setBatchUrlsInput('');
    setBatchUploadProgress({ current: 0, total: 0, active: false });
    setIsFormOpen(true);
  };

  // Open Form for Editing Existing Photo
  const handleOpenEdit = (photo, e) => {
    if (e) e.stopPropagation();
    setEditingPhoto(photo);
    const photoUrl = photo.imageUrl || '';
    setImageUrl(photoUrl);
    setLinkInput(photoUrl.startsWith('data:') ? '' : photoUrl);
    setTitle(getExplicitPhotoTitle(photo, false));
    setCaption(photo.caption || photo.captionEn || photo.captionTe || '');
    setLinkUrl(photo.linkUrl || '');
    setAlbumTitle(photo.albumTitle || '');
    setAlbumDate(photo.albumDate || '');
    setAlbumDesc(photo.albumDesc || '');
    setInputSourceTab(photoUrl.startsWith('data:') ? 'upload' : 'link');
    setUploadMode('single');
    setIsFormOpen(true);
  };

  // Delete individual photo
  const handleDelete = async (photoId, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this photo?')) return;
    try {
      await deleteDoc(doc(db, 'site_photos', photoId));
      if (previewPhotoIndex !== null) setPreviewPhotoIndex(null);
    } catch (err) {
      alert('Failed to delete photo: ' + err.message);
    }
  };

  // Delete entire album
  const handleDeleteAlbum = async (album, e) => {
    if (e) e.stopPropagation();
    if (
      !window.confirm(
        `Are you sure you want to delete the entire album "${album.title}" and all its ${album.photos.length} photos? This cannot be undone.`
      )
    )
      return;

    try {
      for (const p of album.photos) {
        await deleteDoc(doc(db, 'site_photos', p.id));
      }
      setSelectedAlbumId('all');
      if (viewingAlbum?.id === album.id) {
        setViewingAlbum(null);
      }
      alert('Album deleted successfully.');
    } catch (err) {
      alert('Failed to delete album: ' + err.message);
    }
  };

  // Helper to detect if a file or URL is a video
  const isVideoFile = (file) => {
    return (
      file?.type?.startsWith('video/') ||
      /\.(mp4|webm|ogg|mov|m4v|mkv|avi|flv|wmv|3gp)$/i.test(file?.name || '')
    );
  };

  const isVideoUrl = (url = '') => {
    if (!url || typeof url !== 'string') return false;
    return (
      url.startsWith('data:video/') ||
      url.includes('sni_type=video') ||
      /\.(mp4|webm|ogg|mov|m4v|mkv|avi|flv|wmv|3gp)(\?.*)?$/i.test(url)
    );
  };

  // High-res canvas image compressor (fast & lightweight)
  const compressImageFile = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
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
          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, width, height);
          }
          resolve(canvas.toDataURL('image/jpeg', 0.94));
        };
        img.onerror = reject;
        img.src = event.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  // Process any image or video file and upload to admin11008@gmail.com Drive -> SNI folder
  const processMediaFile = async (file) => {
    if (isVideoFile(file)) {
      const localDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const uploaded = await uploadToSniDriveOrFallback(file, {
        fileName: file.name,
        mimeType: file.type || 'video/mp4',
        subFolder: 'Videos',
        fallbackDataUrl: localDataUrl,
      });
      return uploaded.url;
    }
    const compressed = await compressImageFile(file);
    const uploaded = await uploadToSniDriveOrFallback(compressed, {
      fileName: file.name ? file.name.replace(/\.[^/.]+$/, '.jpg') : `photo_${Date.now()}.jpg`,
      mimeType: 'image/jpeg',
      subFolder: 'Photos',
      fallbackDataUrl: compressed,
    });
    return uploaded.url;
  };

  // Upload single photo or video from device
  const handleDeviceUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (files.length === 1) {
      setIsProcessingFile(true);
      try {
        const processed = await processMediaFile(files[0]);
        setImageUrl(processed);
      } catch (err) {
        alert('Failed to process file: ' + (err.message || 'Unknown error'));
      } finally {
        setIsProcessingFile(false);
      }
      return;
    }

    // If user selected multiple files in single mode, switch to album mode automatically!
    if (files.length > 1) {
      setUploadMode('album');
      setIsProcessingFile(true);
      try {
        const newItems = [];
        for (let i = 0; i < files.length; i++) {
          const processed = await processMediaFile(files[i]);
          newItems.push({
            id: `${Date.now()}_${i}_${Math.random().toString(36).substring(2, 7)}`,
            url: processed,
            name: '',
          });
        }
        setBatchPhotos(newItems);
      } catch (err) {
        alert('Failed to process some files: ' + (err.message || 'Unknown error'));
      } finally {
        setIsProcessingFile(false);
      }
    }
  };

  // Multi-photo/video batch selection for Album upload
  const handleBatchFilesSelected = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsProcessingFile(true);
    try {
      const newItems = [];
      for (let i = 0; i < files.length; i++) {
        const processed = await processMediaFile(files[i]);
        newItems.push({
          id: `${Date.now()}_${i}_${Math.random().toString(36).substring(2, 7)}`,
          url: processed,
          name: '',
        });
      }
      setBatchPhotos((prev) => [...prev, ...newItems]);
    } catch (err) {
      alert('Failed to process some files: ' + (err.message || 'Unknown error'));
    } finally {
      setIsProcessingFile(false);
    }
  };

  // Add URL links to batch photos
  const handleApplyBatchUrls = () => {
    if (!batchUrlsInput.trim()) return;
    const lines = batchUrlsInput.split(/\r?\n|,/).map((u) => u.trim()).filter(Boolean);
    const validUrls = [];
    lines.forEach((url, i) => {
      const normalized = normalizeImageUrl(url);
      if (normalized) {
        validUrls.push({
          id: `${Date.now()}_url_${i}_${Math.random().toString(36).substring(2, 7)}`,
          url: normalized,
          name: '',
        });
      }
    });
    if (validUrls.length > 0) {
      setBatchPhotos((prev) => [...prev, ...validUrls]);
      setBatchUrlsInput('');
    } else {
      alert('No valid image URLs found.');
    }
  };

  // Clipboard Paste (Ctrl + V) listener when the photo form is open
  useEffect(() => {
    if (!isFormOpen) return;

    const handleWindowPaste = async (e) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'TEXTAREA' || activeTag === 'INPUT') return;

      const items = e.clipboardData?.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.indexOf('image') !== -1) {
            const blob = items[i].getAsFile();
            if (blob) {
              e.preventDefault();
              setPasteNotice('Pasting copied photo from clipboard...');
              setIsProcessingFile(true);
              try {
                const compressed = await compressImageFile(blob);
                if (uploadMode === 'album') {
                  setBatchPhotos((prev) => [
                    ...prev,
                    {
                      id: `${Date.now()}_paste_${Math.random().toString(36).substring(2, 7)}`,
                      url: compressed,
                      name: '',
                    },
                  ]);
                } else {
                  setImageUrl(compressed);
                }
                setPasteNotice('');
              } catch {
                alert('Failed to paste copied photo.');
              } finally {
                setIsProcessingFile(false);
              }
              return;
            }
          }
        }
      }

      const text = e.clipboardData?.getData('text');
      if (text && (text.startsWith('http') || text.includes('google.') || text.startsWith('data:image/'))) {
        const normalized = normalizeImageUrl(text);
        if (normalized) {
          e.preventDefault();
          setPasteNotice('Applying pasted photo URL...');
          if (uploadMode === 'album') {
            setBatchPhotos((prev) => [
              ...prev,
              {
                id: `${Date.now()}_paste_url`,
                url: normalized,
                name: '',
              },
            ]);
          } else {
            setImageUrl(normalized);
            setLinkInput(normalized);
          }
          setTimeout(() => setPasteNotice(''), 1000);
        }
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [isFormOpen, uploadMode]);

  // Handle Submit (Single photo or Album Batch)
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Mode A: Album Multi-Photo Batch Upload
    if (uploadMode === 'album') {
      if (!albumTitle.trim()) {
        alert('Please enter an Album / Event Title (ఆల్బమ్ లేదా ఈవెంట్ శీర్షిక ఇవ్వండి).');
        return;
      }
      if (batchPhotos.length === 0) {
        alert('Please select or paste at least one photo for the album (కనీసం ఒక ఫోటో అయినా జోడించండి).');
        return;
      }

      setSubmitting(true);
      setBatchUploadProgress({ current: 0, total: batchPhotos.length, active: true });

      try {
        const cleanAlbumTitle = albumTitle.trim();
        const generatedAlbumId = editingPhoto?.albumId || `album_${Date.now()}`;
        const createdPhotos = [];

        for (let i = 0; i < batchPhotos.length; i++) {
          setBatchUploadProgress({ current: i + 1, total: batchPhotos.length, active: true });
          const item = batchPhotos[i];
          const explicitItemTitle = (item.name || '').trim();
          const photoPayload = {
            targetPage,
            imageUrl: item.url,
            title: explicitItemTitle,
            titleEn: explicitItemTitle,
            titleTe: explicitItemTitle,
            hasCustomTitle: Boolean(explicitItemTitle),
            caption: albumDesc.trim() || null,
            captionEn: albumDesc.trim() || null,
            captionTe: albumDesc.trim() || null,
            albumId: generatedAlbumId,
            albumTitle: cleanAlbumTitle,
            albumDate: albumDate || null,
            albumDesc: albumDesc.trim() || null,
            order: photos.length + i,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          const addedDoc = await addDoc(collection(db, 'site_photos'), photoPayload);
          createdPhotos.push({ id: addedDoc.id, ...photoPayload });
        }

        setIsFormOpen(false);
        setSelectedAlbumId(generatedAlbumId);
        setBatchPhotos([]);
        setShareItem({
          type: 'album',
          album: {
            id: generatedAlbumId,
            title: cleanAlbumTitle,
            date: albumDate || '',
            desc: albumDesc.trim() || '',
            coverPhoto: createdPhotos[0]?.imageUrl || '',
            photos: createdPhotos,
          },
          targetPage,
        });
      } catch (err) {
        alert('Failed during album upload: ' + err.message);
      } finally {
        setSubmitting(false);
        setBatchUploadProgress({ current: 0, total: 0, active: false });
      }
      return;
    }

    // Mode B: Single Photo Upload
    if (!imageUrl || !imageUrl.trim()) {
      alert('Please select or paste a photo.');
      return;
    }

    setSubmitting(true);
    try {
      const cleanTitle = title.trim();
      const cleanCaption = caption.trim();
      const resolvedAlbumId = albumTitle.trim()
        ? (editingPhoto?.albumId ||
          albums.find((a) => a.title.toLowerCase() === albumTitle.trim().toLowerCase())?.id ||
          `album_${Date.now()}`)
        : null;
      const payload = {
        targetPage,
        imageUrl: imageUrl.trim(),
        title: cleanTitle,
        titleEn: cleanTitle,
        titleTe: cleanTitle,
        hasCustomTitle: Boolean(cleanTitle),
        caption: cleanCaption,
        captionEn: cleanCaption,
        captionTe: cleanCaption,
        linkUrl: linkUrl.trim() || null,
        albumTitle: albumTitle.trim() || null,
        albumId: resolvedAlbumId,
        albumDate: albumDate || null,
        albumDesc: albumDesc.trim() || null,
        updatedAt: serverTimestamp(),
      };

      let savedPhotoId = editingPhoto?.id || '';
      if (editingPhoto?.id) {
        await updateDoc(doc(db, 'site_photos', editingPhoto.id), payload);
      } else {
        payload.createdAt = serverTimestamp();
        const createdRef = await addDoc(collection(db, 'site_photos'), payload);
        savedPhotoId = createdRef.id;
      }

      setIsFormOpen(false);
      if (!editingPhoto?.id && savedPhotoId) {
        setShareItem({
          type: 'photo',
          photo: { id: savedPhotoId, ...payload },
          targetPage,
        });
      }
      setEditingPhoto(null);
      setImageUrl('');
      setLinkInput('');
      setTitle('');
      setCaption('');
      setLinkUrl('');
    } catch (err) {
      console.error('Failed to save photo:', err);
      alert('Failed to save photo: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Download high-resolution photo (Admin only)
  const handleDownloadPhoto = (photo, e) => {
    if (e) e.stopPropagation();
    if (!isAdmin) return;
    const link = document.createElement('a');
    link.href = photo.imageUrl;
    link.download = `${(getExplicitPhotoTitle(photo, isTelugu) || 'sni_photo').replace(/[^a-zA-Z0-9]/g, '_')}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!loading && photos.length === 0 && !isAdmin) {
    return null;
  }

  return (
    <section className={`py-10 px-3 sm:px-6 md:px-8 lg:px-12 w-full max-w-[1720px] mx-auto ${className}`}>
      {/* ============================================================== */}
      {/* 1. MAIN SECTION HEADER BAR                                     */}
      {/* ============================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-5 pb-4 border-b border-slate-200 gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#9A6B16] text-xs font-bold uppercase tracking-widest mb-1">
            <ImageIcon className="w-4 h-4 text-[#9A6B16]" />
            <span>{isTelugu ? 'ఫొటోలు & విశేషాలు' : 'Visual Gallery'}</span>
          </div>
          <h2
            className={`text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#0F294A] tracking-tight ${
              isTelugu ? 'font-krishna' : 'font-serif'
            }`}
          >
            {isTelugu ? sectionTitleTe : sectionTitleEn}
          </h2>
        </div>

        {/* View Switcher & Admin Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Slider vs Grid Toggle */}
          {displayedPhotos.length > 0 && (
            <div className="inline-flex items-center rounded-2xl bg-white p-1 border border-slate-200 text-xs shadow-2xs">
              <button
                type="button"
                onClick={() => setViewMode('slider')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                  viewMode === 'slider'
                    ? 'bg-[#0F294A] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Sliding Carousel View"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{isTelugu ? 'స్లైడర్' : 'Slider'}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#0F294A] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{isTelugu ? 'గ్రిడ్' : 'Grid'}</span>
              </button>
            </div>
          )}

          {/* Admin Multi-Photo Event Album Button */}
          {isAdmin && (
            <button
              onClick={() => handleOpenAdd('album')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-amber-50 text-[#0F294A] border border-slate-200 hover:border-amber-300 font-bold text-xs uppercase tracking-wider transition shadow-2xs cursor-pointer shrink-0"
              title="Upload an entire event photo album at once"
            >
              <FolderPlus className="w-4 h-4 text-[#9A6B16]" />
              <span>{isTelugu ? 'ఈవెంట్ ఆల్బమ్' : 'Event Album'}</span>
            </button>
          )}

          {/* Admin Add Single Photo Button */}
          {isAdmin && (
            <button
              onClick={() => handleOpenAdd('single')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold text-xs uppercase tracking-wider transition shadow-xs cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{isTelugu ? 'ఫొటో' : 'Add Photo'}</span>
            </button>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. ADMIN ADD / EDIT FORM MODAL                                  */}
      {/* ============================================================== */}
      {isFormOpen && (
        <div className="mb-10 p-6 rounded-3xl bg-white border border-[#C59B27]/40 shadow-xl animate-in fade-in duration-200">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-[#071B3B] flex items-center gap-2">
              {uploadMode === 'album' ? (
                <FolderPlus className="w-5 h-5 text-[#C59B27]" />
              ) : (
                <ImageIcon className="w-5 h-5 text-[#C59B27]" />
              )}
              <span>
                {uploadMode === 'album'
                  ? 'Create / Upload Event Photo Album (మొత్తం ఈవెంట్ ఫొటోలు ఒకేసారి)'
                  : editingPhoto
                  ? 'Edit Photo Details'
                  : 'Add Single Photo to Gallery'}
              </span>
            </h3>
            <button
              onClick={() => setIsFormOpen(false)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* Mode Switcher: Single vs Album */}
            {!editingPhoto && (
              <div className="flex items-center gap-2 p-1.5 bg-slate-100 rounded-2xl border border-slate-200 mb-2">
                <button
                  type="button"
                  onClick={() => setUploadMode('single')}
                  className={`flex-1 py-2 px-3 rounded-xl flex items-center justify-center gap-2 font-bold text-xs transition cursor-pointer ${
                    uploadMode === 'single'
                      ? 'bg-[#0F294A] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>Single Photo Upload</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUploadMode('album')}
                  className={`flex-1 py-2 px-3 rounded-xl flex items-center justify-center gap-2 font-bold text-xs transition cursor-pointer ${
                    uploadMode === 'album'
                      ? 'bg-[#0F294A] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FolderPlus className="w-4 h-4 text-[#F4B942]" />
                  <span>Event Album (Multi-Photo Batch Upload)</span>
                </button>
              </div>
            )}

            {/* Quick Paste Notification Badge */}
            {pasteNotice && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2 animate-in fade-in">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C59B27]" />
                <span className="font-semibold">{pasteNotice}</span>
              </div>
            )}

            {/* -------------------------------------------------------- */}
            {/* IF ALBUM BATCH UPLOAD MODE                               */}
            {/* -------------------------------------------------------- */}
            {uploadMode === 'album' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Event / Album Title (ఈవెంట్ / ఆల్బమ్ శీర్షిక) *
                    </label>
                    <input
                      type="text"
                      required
                      value={albumTitle}
                      onChange={(e) => setAlbumTitle(e.target.value)}
                      placeholder="e.g. 2026 Sacred Passover Celebration / New Song Festival..."
                      className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs bg-white font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Event Date (ఈవెంట్ తేదీ - Optional)
                    </label>
                    <input
                      type="date"
                      value={albumDate}
                      onChange={(e) => setAlbumDate(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Album Description / Summary (వివరణ - Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={albumDesc}
                    onChange={(e) => setAlbumDesc(e.target.value)}
                    placeholder="Brief description of the event or gathering..."
                    className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs bg-white"
                  />
                </div>

                {/* Batch Multi-Photo Selector */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block font-bold text-slate-700">
                      Select Photos & Videos for this Album ({batchPhotos.length} chosen) *
                    </label>
                    <span className="text-[11px] text-slate-400">
                      Select multiple photos or videos, drag & drop, or paste URLs
                    </span>
                  </div>

                  <input
                    ref={batchFileInputRef}
                    type="file"
                    accept="image/*,video/*,.jpg,.jpeg,.png,.gif,.webp,.svg,.bmp,.heic,.heif,.mp4,.webm,.ogg,.mov,.m4v,.mkv,.avi,.flv,.wmv,.3gp"
                    multiple
                    onChange={handleBatchFilesSelected}
                    className="hidden"
                  />

                  <div
                    onClick={() => !isProcessingFile && batchFileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      const files = e.dataTransfer?.files;
                      if (files && files.length > 0) {
                        handleBatchFilesSelected({ target: { files } });
                      }
                    }}
                    className={`border-2 border-dashed rounded-3xl p-6 text-center cursor-pointer transition ${
                      isDragging
                        ? 'border-amber-500 bg-amber-100/50 scale-[1.01]'
                        : isProcessingFile
                        ? 'border-amber-400 bg-amber-50/50'
                        : 'border-slate-300 hover:border-[#C59B27] bg-slate-50/70 hover:bg-amber-50/20'
                    }`}
                  >
                    {isProcessingFile ? (
                      <div className="flex flex-col items-center justify-center gap-2 py-3 text-slate-600">
                        <Loader2 className="w-8 h-8 text-[#C59B27] animate-spin" />
                        <p className="font-bold text-slate-800">Processing & preparing media files...</p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1.5 text-slate-600">
                        <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center text-[#C59B27] mb-1">
                          <Upload className="w-6 h-6" />
                        </div>
                        <p className="font-black text-slate-800 text-sm">
                          Click to choose multiple photos or videos from device or drag & drop here
                        </p>
                        <p className="text-xs text-slate-500">
                          Supports all image & video formats (JPG, PNG, WebP, GIF, SVG, HEIC, MP4, WebM, MOV, AVI, etc.)
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Or paste multiple links */}
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="font-bold text-slate-700 block">Or Paste Photo URLs (Google Images / Drive):</span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={batchUrlsInput}
                      onChange={(e) => setBatchUrlsInput(e.target.value)}
                      placeholder="Paste image link(s) separated by commas or new lines..."
                      className="flex-1 p-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleApplyBatchUrls}
                      className="px-3 py-1.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold text-xs shrink-0 cursor-pointer"
                    >
                      Add URL
                    </button>
                  </div>
                </div>

                {/* Batch Photo Thumbnails Preview Strip */}
                {batchPhotos.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-slate-800 text-xs">
                        Album Photos Preview ({batchPhotos.length}):
                      </span>
                      <button
                        type="button"
                        onClick={() => setBatchPhotos([])}
                        className="text-rose-600 hover:underline text-[11px] font-bold cursor-pointer"
                      >
                        Clear All
                      </button>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5 max-h-56 overflow-y-auto p-1.5 bg-slate-50 rounded-2xl border border-slate-200">
                      {batchPhotos.map((item, idx) => (
                        <div
                          key={item.id || idx}
                          className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 group bg-white shadow-2xs"
                        >
                          {isVideoUrl(item.url) ? (
                            <video src={item.url} className="w-full h-full object-cover" muted playsInline />
                          ) : (
                            <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                          )}
                          <button
                            type="button"
                            onClick={() => setBatchPhotos((prev) => prev.filter((_, i) => i !== idx))}
                            className="absolute top-1 right-1 p-1 rounded-md bg-black/60 hover:bg-rose-600 text-white transition cursor-pointer"
                            title="Remove photo"
                          >
                            <X className="w-3 h-3" />
                          </button>
                          <span className="absolute bottom-1 left-1 right-1 px-1 py-0.5 rounded bg-black/60 text-[9px] text-white truncate font-medium">
                            #{idx + 1}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Batch Upload Progress Indicator */}
                {batchUploadProgress.active && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2 animate-in fade-in">
                    <div className="flex items-center justify-between text-xs font-bold text-amber-900">
                      <span>Uploading Album Photos...</span>
                      <span>
                        {batchUploadProgress.current} / {batchUploadProgress.total} (
                        {Math.round((batchUploadProgress.current / batchUploadProgress.total) * 100)}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-amber-200 overflow-hidden">
                      <div
                        className="h-full bg-[#071B3B] transition-all duration-200"
                        style={{
                          width: `${(batchUploadProgress.current / batchUploadProgress.total) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* -------------------------------------------------------- */
              /* IF SINGLE PHOTO UPLOAD MODE                              */
              /* -------------------------------------------------------- */
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block font-bold text-slate-800 text-xs">
                      Photo (Upload, Copy-Paste, or Paste Any Link) *
                    </label>
                    <span className="text-[11px] text-slate-400">
                      Accepts Google Images, Drive, Device Upload, or Ctrl+V
                    </span>
                  </div>

                  {/* Source Tabs */}
                  <div className="flex items-center gap-1 mb-3 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setInputSourceTab('upload')}
                      className={`flex-1 py-1.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        inputSourceTab === 'upload'
                          ? 'bg-white text-[#071B3B] shadow-xs font-bold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5 text-[#C59B27]" />
                      <span>Upload from Device / Copy-Paste</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputSourceTab('link')}
                      className={`flex-1 py-1.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        inputSourceTab === 'link'
                          ? 'bg-white text-[#071B3B] shadow-xs font-bold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <LinkIcon className="w-3.5 h-3.5 text-[#C59B27]" />
                      <span>Paste Any Link / Google Photo</span>
                    </button>
                  </div>

                  {/* TAB 1: DEVICE UPLOAD & DRAG & DROP & CTRL+V */}
                  {inputSourceTab === 'upload' && (
                    <div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,video/*,.jpg,.jpeg,.png,.gif,.webp,.svg,.bmp,.heic,.heif,.mp4,.webm,.ogg,.mov,.m4v,.mkv,.avi,.flv,.wmv,.3gp"
                        multiple
                        onChange={handleDeviceUpload}
                        className="hidden"
                      />
                      <div
                        onClick={() => !isProcessingFile && fileInputRef.current?.click()}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragging(false);
                          const files = e.dataTransfer?.files;
                          if (files && files.length > 0) {
                            handleDeviceUpload({ target: { files } });
                          }
                        }}
                        className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition ${
                          isDragging
                            ? 'border-amber-500 bg-amber-100/50 scale-[1.01]'
                            : isProcessingFile
                            ? 'border-amber-400 bg-amber-50/50'
                            : 'border-slate-300 hover:border-[#C59B27] bg-slate-50/70 hover:bg-amber-50/20'
                        }`}
                      >
                        {isProcessingFile ? (
                          <div className="flex flex-col items-center justify-center gap-2 py-2 text-slate-600">
                            <Loader2 className="w-7 h-7 text-[#C59B27] animate-spin" />
                            <p className="font-bold text-slate-700">Processing media file...</p>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center gap-1.5 py-1 text-slate-600">
                            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-center justify-center text-[#C59B27] mb-1">
                              <Upload className="w-5 h-5" />
                            </div>
                            <p className="font-bold text-slate-800 text-xs">
                              Click to choose photo or video from device or drag & drop here
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Supports all photo & video formats (JPG, PNG, WebP, GIF, SVG, HEIC, MP4, WebM, MOV, etc.)
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: LINK / GOOGLE PHOTO */}
                  {inputSourceTab === 'link' && (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          id="photo-gallery-url-input"
                          type="text"
                          value={linkInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLinkInput(val);
                            if (val.trim()) {
                              const normalized = normalizeImageUrl(val);
                              setImageUrl(normalized);
                            }
                          }}
                          placeholder="Paste image link, Google search photo link, or Google Drive URL..."
                          className="flex-1 p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs bg-white font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (linkInput.trim()) {
                              const normalized = normalizeImageUrl(linkInput);
                              setImageUrl(normalized);
                              setLinkInput(normalized);
                            }
                          }}
                          className="px-4 py-2 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold text-xs shrink-0 cursor-pointer"
                        >
                          Apply Link
                        </button>
                      </div>
                    </div>
                  )}

                  {/* PHOTO PREVIEW CARD */}
                  {imageUrl && (
                    <div className="mt-3 p-3 rounded-2xl border border-amber-200/80 bg-amber-50/40 flex items-center justify-between gap-4 animate-in fade-in duration-150">
                      <div className="flex items-center gap-3">
                        <div className="relative w-20 h-16 rounded-xl overflow-hidden border border-slate-200 bg-black shadow-xs shrink-0 flex items-center justify-center">
                          {isVideoUrl(imageUrl) ? (
                            <video src={imageUrl} controls className="w-full h-full object-cover" playsInline />
                          ) : (
                            <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div>
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            <Check className="w-3 h-3" />
                            <span>{isVideoUrl(imageUrl) ? 'Video Ready to Save' : 'Photo Ready to Save'}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-xs sm:max-w-md">
                            {imageUrl.startsWith('data:') ? 'Uploaded from device' : imageUrl}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setImageUrl('');
                          setLinkInput('');
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-lg transition shrink-0"
                        title="Remove Photo"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Title (Optional / శీర్షిక)
                    </label>
                    <input
                      id="gallery-title-input"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Photo title / శీర్షిక (optional)..."
                      className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs bg-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Assign to Album (ఆల్బమ్ - Optional)
                    </label>
                    <input
                      type="text"
                      value={albumTitle}
                      onChange={(e) => setAlbumTitle(e.target.value)}
                      placeholder="e.g. 2026 Sacred Passover Assembly"
                      className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Caption / Description (Optional / వివరణ)
                  </label>
                  <textarea
                    id="gallery-caption-input"
                    rows={2}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Photo caption or description (optional)..."
                    className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Optional Redirect Link / URL
                  </label>
                  <input
                    type="text"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="/page/... or https://..."
                    className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs bg-white"
                  />
                </div>
              </div>
            )}

            {/* Form Footer Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || isProcessingFile}
                className="px-6 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold text-xs uppercase tracking-wider transition shadow-sm disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : isProcessingFile ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Processing Photos...</span>
                  </>
                ) : uploadMode === 'album' ? (
                  <span>Publish Event Album ({batchPhotos.length} Photos)</span>
                ) : editingPhoto ? (
                  <span>Update Photo</span>
                ) : (
                  <span>Save Photo</span>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. GALLERY SHOWCASE (Auto-Sliding Album Cards)                  */}
      {/* ============================================================== */}
      {galleryCards.length === 0 ? (
        loading ? (
          <div className="w-full max-w-[540px] aspect-[16/10] rounded-[26px] bg-slate-200/70 animate-pulse border border-slate-200/60" />
        ) : (
          <div className="text-center py-12 px-4 rounded-3xl bg-white border border-dashed border-slate-300 shadow-2xs">
            <ImageIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-xs text-slate-500 font-medium">
              {isAdmin
                ? 'No photos uploaded yet for this page. Click "Event Album" or "Add Photo" to showcase photos here.'
                : 'Visual highlights will appear here soon.'}
            </p>
          </div>
        )
      ) : viewMode === 'slider' ? (
        /* AUTO-SLIDING ALBUM CARDS SHOWCASE */
        <div className="relative group/slider">
          {galleryCards.length > 1 && canScrollLeft && (
            <button
              type="button"
              onClick={() => handleScrollSlider(-1)}
              className="absolute -left-2 sm:-left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#071B3B] flex items-center justify-center shadow-lg border border-slate-200/80 transition hover:scale-110 active:scale-95 cursor-pointer"
              title="Slide Left"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {galleryCards.length > 1 && canScrollRight && (
            <button
              type="button"
              onClick={() => handleScrollSlider(1)}
              className="absolute -right-2 sm:-right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#071B3B] flex items-center justify-center shadow-lg border border-slate-200/80 transition hover:scale-110 active:scale-95 cursor-pointer"
              title="Slide Right"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          <div
            ref={sliderRef}
            onScroll={checkSliderScroll}
            className={`flex items-stretch gap-5 overflow-x-auto scrollbar-none scroll-smooth py-2 px-0.5 ${
              galleryCards.length === 1 ? 'justify-center sm:justify-start' : ''
            }`}
          >
            {galleryCards.map((card, cardIdx) => {
              const cardSizeClass =
                galleryCards.length === 1
                  ? 'w-full max-w-[540px]'
                  : 'w-[86vw] sm:w-[390px] md:w-[440px] shrink-0';

              if (card.type === 'album') {
                return (
                  <AutoSlidingAlbumCard
                    key={card.id}
                    album={card.album}
                    index={cardIdx}
                    isAdmin={isAdmin}
                    isTelugu={isTelugu}
                    onOpenAlbum={(album) => setViewingAlbum(album)}
                    onShareAlbum={(album) => setShareItem({ type: 'album', album, targetPage })}
                    onAddToAlbum={(album) => handleOpenAdd('album', album)}
                    onDeleteAlbum={handleDeleteAlbum}
                    className={cardSizeClass}
                  />
                );
              }

              const photo = card.photo;
              const explicitTitle = getExplicitPhotoTitle(photo, isTelugu);
              const fullHdSrc = upgradeToFullHdUrl(photo.imageUrl, 1600);
              const isVideo = isVideoUrl(photo.imageUrl);

              return (
                <div
                  key={card.id}
                  onClick={() => {
                    const idx = standalonePhotos.findIndex((p) => p.id === photo.id);
                    setLightboxPhotosOverride(standalonePhotos);
                    setPreviewPhotoIndex(idx >= 0 ? idx : 0);
                  }}
                  onContextMenu={(e) => {
                    if (!isAdmin) e.preventDefault();
                  }}
                  className={`group relative aspect-[16/10] rounded-[26px] overflow-hidden bg-slate-100 border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,41,74,0.22)] hover:shadow-[0_20px_45px_-16px_rgba(15,41,74,0.32)] hover:-translate-y-1 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${cardSizeClass}`}
                >
                  {isVideo ? (
                    <video
                      src={photo.imageUrl}
                      className="w-full h-full object-cover block"
                      muted
                      playsInline
                    />
                  ) : (
                    <img
                      src={fullHdSrc}
                      alt={explicitTitle || 'Gallery Photo'}
                      draggable={false}
                      className="w-full h-full object-cover block group-hover:scale-[1.05] transition-transform duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none select-none"
                      loading="lazy"
                    />
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShareItem({ type: 'photo', photo, targetPage });
                    }}
                    className="absolute bottom-3 right-3 z-10 p-1.5 rounded-full bg-black/50 hover:bg-black/80 text-white shadow-md backdrop-blur-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer"
                    title="Share Photo Link & QR"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                  </button>

                  {isAdmin && (
                    <div
                      className="absolute top-3 right-3 flex items-center gap-1.5 z-10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={(e) => handleOpenEdit(photo, e)}
                        className="p-1.5 rounded-full bg-white/92 hover:bg-white text-amber-700 shadow-md backdrop-blur-md transition hover:scale-110 cursor-pointer"
                        title="Edit Photo"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => handleDelete(photo.id, e)}
                        className="p-1.5 rounded-full bg-white/92 hover:bg-white text-rose-600 shadow-md backdrop-blur-md transition hover:scale-110 cursor-pointer"
                        title="Delete Photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* RESPONSIVE GRID VIEW OF ALBUM & PHOTO CARDS */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {galleryCards.map((card, cardIdx) => {
            if (card.type === 'album') {
              return (
                <AutoSlidingAlbumCard
                  key={card.id}
                  album={card.album}
                  index={cardIdx}
                  isAdmin={isAdmin}
                  isTelugu={isTelugu}
                  onOpenAlbum={(album) => setViewingAlbum(album)}
                  onShareAlbum={(album) => setShareItem({ type: 'album', album, targetPage })}
                  onAddToAlbum={(album) => handleOpenAdd('album', album)}
                  onDeleteAlbum={handleDeleteAlbum}
                  className="w-full"
                />
              );
            }

            const photo = card.photo;
            const explicitTitle = getExplicitPhotoTitle(photo, isTelugu);
            const fullHdSrc = upgradeToFullHdUrl(photo.imageUrl, 1600);
            const isVideo = isVideoUrl(photo.imageUrl);

            return (
              <div
                key={card.id}
                onClick={() => {
                  const idx = standalonePhotos.findIndex((p) => p.id === photo.id);
                  setLightboxPhotosOverride(standalonePhotos);
                  setPreviewPhotoIndex(idx >= 0 ? idx : 0);
                }}
                onContextMenu={(e) => {
                  if (!isAdmin) e.preventDefault();
                }}
                className="group relative aspect-[16/10] rounded-[26px] overflow-hidden bg-slate-100 border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,41,74,0.22)] hover:shadow-[0_20px_45px_-16px_rgba(15,41,74,0.32)] hover:-translate-y-1 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
              >
                {isVideo ? (
                  <video
                    src={photo.imageUrl}
                    className="w-full h-full object-cover block"
                    muted
                    playsInline
                  />
                ) : (
                  <img
                    src={fullHdSrc}
                    alt={explicitTitle || 'Gallery Photo'}
                    draggable={false}
                    className="w-full h-full object-cover block group-hover:scale-[1.05] transition-transform duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none select-none"
                    loading="lazy"
                  />
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShareItem({ type: 'photo', photo, targetPage });
                  }}
                  className="absolute bottom-3 right-3 z-10 p-1.5 rounded-full bg-black/50 hover:bg-black/80 text-white shadow-md backdrop-blur-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer"
                  title="Share Photo Link & QR"
                >
                  <QrCode className="w-3.5 h-3.5" />
                </button>

                {isAdmin && (
                  <div
                    className="absolute top-3 right-3 flex items-center gap-1.5 z-10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={(e) => handleOpenEdit(photo, e)}
                      className="p-1.5 rounded-full bg-white/92 hover:bg-white text-amber-700 shadow-md backdrop-blur-md transition hover:scale-110 cursor-pointer"
                      title="Edit Photo"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => handleDelete(photo.id, e)}
                      className="p-1.5 rounded-full bg-white/92 hover:bg-white text-rose-600 shadow-md backdrop-blur-md transition hover:scale-110 cursor-pointer"
                      title="Delete Photo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================== */}
      {/* 5. INTERACTIVE ALBUM SHOWCASE MODAL                            */}
      {/* ============================================================== */}
      {viewingAlbum && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-6"
          onClick={() => setViewingAlbum(null)}
        >
          <div
            className="sni-modal-pop bg-white rounded-[28px] w-full max-w-6xl max-h-[92vh] overflow-hidden shadow-2xl flex flex-col border border-slate-200/80"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Top Header */}
            <div className="p-4 sm:p-6 bg-slate-50/90 text-slate-900 flex items-center justify-between gap-3 border-b border-slate-200/80">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-[#92400E] border border-amber-200 font-bold text-[10px] uppercase tracking-wider">
                    {viewingAlbum.photos.length} Photos
                  </span>
                  {viewingAlbum.date && (
                    <span className="text-xs text-slate-600 font-semibold flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-[#9A6B16]" />
                      <span>{viewingAlbum.date}</span>
                    </span>
                  )}
                </div>
                <h3 className="text-lg sm:text-3xl font-black text-[#0F294A] font-serif truncate">
                  {viewingAlbum.title}
                </h3>
                {viewingAlbum.desc && (
                  <p className="text-xs sm:text-sm text-slate-600 max-w-3xl line-clamp-2">
                    {viewingAlbum.desc}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShareItem({ type: 'album', album: viewingAlbum, targetPage })}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#92400E] border border-amber-200 font-bold text-xs uppercase tracking-wider transition cursor-pointer"
                  title="Share Album Link & QR Code"
                >
                  <QrCode className="w-3.5 h-3.5 text-[#9A6B16]" />
                  <span className="hidden sm:inline">Link & QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLightboxPhotosOverride(viewingAlbum.photos);
                    setPreviewPhotoIndex(0);
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold text-xs uppercase tracking-wider transition shadow-xs cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Slide View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingAlbum(null)}
                  className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 transition cursor-pointer"
                  title="Close Album"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Pure Photo Grid inside Album */}
            <div className="p-3 sm:p-6 overflow-y-auto max-h-[75vh] bg-slate-50/70">
              <div className="columns-2 sm:columns-3 md:columns-4 lg:columns-5 gap-3 sm:gap-4 space-y-3 sm:space-y-4">
                {viewingAlbum.photos.map((photo, idx) => {
                  const explicitTitle = getExplicitPhotoTitle(photo, isTelugu);
                  return (
                    <div
                      key={photo.id}
                      onClick={() => {
                        setLightboxPhotosOverride(viewingAlbum.photos);
                        setPreviewPhotoIndex(idx);
                      }}
                      onContextMenu={(e) => {
                        if (!isAdmin) e.preventDefault();
                      }}
                      className="group relative rounded-2xl overflow-hidden bg-white border border-slate-200/80 shadow-xs hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer break-inside-avoid mb-3 sm:mb-4"
                    >
                      {isVideoUrl(photo.imageUrl) ? (
                        <video
                          src={photo.imageUrl}
                          className="w-full h-auto block"
                          muted
                          playsInline
                        />
                      ) : (
                        <img
                          src={upgradeToFullHdUrl(photo.imageUrl, 1920)}
                          alt={explicitTitle || 'Gallery Photo'}
                          draggable={false}
                          className="w-full h-auto block group-hover:scale-[1.04] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none select-none"
                          loading="lazy"
                        />
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShareItem({ type: 'photo', photo, targetPage });
                        }}
                        className="absolute bottom-2 right-2 z-10 p-1.5 rounded-full bg-black/55 hover:bg-black/85 text-white shadow-md backdrop-blur-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer"
                        title="Share Photo Link & QR"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 6. TRUE FULLSCREEN SWIPE & PINCH-ZOOM LIGHTBOX                 */}
      {/* ============================================================== */}
      <FullscreenPhotoLightbox
        photos={activeLightboxPhotos}
        activeIndex={previewPhotoIndex}
        onChangeIndex={setPreviewPhotoIndex}
        onClose={() => {
          setPreviewPhotoIndex(null);
          setLightboxPhotosOverride(null);
        }}
        onSharePhoto={(photo) => setShareItem({ type: 'photo', photo, targetPage })}
        onDownloadPhoto={handleDownloadPhoto}
        isAdmin={isAdmin}
        isTelugu={isTelugu}
      />

      {/* ============================================================== */}
      {/* 7. ALBUM / PHOTO / NEW-UPLOAD SHARE LINK & QR MODAL            */}
      {/* ============================================================== */}
      <GalleryShareModal
        open={Boolean(shareItem)}
        onClose={() => setShareItem(null)}
        shareItem={shareItem}
        isTelugu={isTelugu}
      />
    </section>
  );
}
