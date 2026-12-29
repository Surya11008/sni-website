import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  collection,
  query,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth, isAdminAccount } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { uploadToSniDriveOrFallback } from '../utils/googleDriveUpload';
import FullscreenPhotoLightbox from './FullscreenPhotoLightbox';
import { AutoSlidingAlbumCard } from './PhotoGalleryManager';
import { upgradeToFullHdUrl } from './notion/NotionCover';
import { buildGalleryShareUrl, loadGalleryShareManifest } from '../utils/galleryHelpers';
import {
  Camera,
  FolderOpen,
  FolderPlus,
  Image as ImageIcon,
  Video,
  Search,
  Plus,
  ArrowLeft,
  LayoutGrid,
  Columns3,
  Trash2,
  X,
  Upload,
  Check,
  Sparkles,
  Calendar,
  Maximize2,
  Play,
} from 'lucide-react';

const isVideoUrl = (url = '') => {
  const s = String(url || '').toLowerCase();
  return (
    s.startsWith('data:video/') ||
    /\.(mp4|webm|ogg|mov|m4v|mkv|avi|3gp)($|\?)/i.test(s)
  );
};

const GALLERY_ROOM_CACHE_KEY = 'sni_gallery_room_photos_v1';

function readGalleryRoomCache() {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(GALLERY_ROOM_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function GalleryAlbumsRoom() {
  const { currentUser, userProfile } = useAuth();
  const { isTelugu } = useLanguage();
  const isAdmin = isAdminAccount(currentUser, userProfile);

  const [initialPhotos] = useState(() => readGalleryRoomCache());
  const [photos, setPhotos] = useState(initialPhotos);
  const [loading, setLoading] = useState(initialPhotos.length === 0);

  // Room Navigation & Filters
  const [activeAlbumId, setActiveAlbumId] = useState(null); // null = Hall overview
  const [activeTab, setActiveTab] = useState('albums'); // 'albums' | 'photos' | 'videos'
  const [layoutMode, setLayoutMode] = useState('masonry'); // 'masonry' | 'grid'
  const [searchQuery, setSearchQuery] = useState('');

  // Lightbox
  const [lightboxIndex, setLightboxIndex] = useState(null);

  // Upload Modal
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadMode, setUploadMode] = useState('album'); // 'album' | 'single'
  const [albumTitleInput, setAlbumTitleInput] = useState('');
  const [albumDescInput, setAlbumDescInput] = useState('');
  const [albumDateInput, setAlbumDateInput] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [photoTitleInput, setPhotoTitleInput] = useState('');
  const [pendingFiles, setPendingFiles] = useState([]); // { url, fileName, mimeType }
  const [urlInput, setUrlInput] = useState('');
  const [uploadingFiles, setUploadingFiles] = useState(0);
  const [saving, setSaving] = useState(false);

  // Live Firestore subscription to all site_photos (unified with home gallery)
  useEffect(() => {
    const q = query(collection(db, 'site_photos'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = [];
        snap.forEach((d) => {
          const data = d.data();
          if (data?.imageUrl) {
            items.push({ id: d.id, ...data });
          }
        });
        items.sort((a, b) => {
          const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : a.createdAtMs || 0;
          const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : b.createdAtMs || 0;
          return tB - tA;
        });
        setPhotos(items);
        try {
          const compact = items
            .filter((p) => !(typeof p.imageUrl === 'string' && p.imageUrl.startsWith('data:') && p.imageUrl.length > 50000))
            .slice(0, 300)
            .map((p) => ({
              ...p,
              createdAtMs: p.createdAt?.toMillis ? p.createdAt.toMillis() : p.createdAtMs || 0,
            }));
          window.localStorage.setItem(GALLERY_ROOM_CACHE_KEY, JSON.stringify(compact));
        } catch {
          // ignore quota errors
        }
        setLoading(false);
      },
      (err) => {
        console.warn('Gallery room load error:', err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Derive albums from photos
  const albums = useMemo(() => {
    const map = {};
    photos.forEach((p) => {
      if (!p.albumTitle) return;
      const key = p.albumId || p.albumTitle;
      if (!map[key]) {
        map[key] = {
          id: key,
          title: p.albumTitle,
          desc: p.albumDesc || '',
          date: p.albumDate || '',
          coverPhoto: p.imageUrl,
          photos: [],
        };
      }
      map[key].photos.push(p);
    });
    return Object.values(map).sort((a, b) => {
      if (a.date && b.date) return b.date.localeCompare(a.date);
      return b.photos.length - a.photos.length;
    });
  }, [photos]);

  const videoItems = useMemo(
    () => photos.filter((p) => isVideoUrl(p.imageUrl)),
    [photos]
  );

  const activeAlbum = useMemo(
    () => albums.find((a) => a.id === activeAlbumId) || null,
    [albums, activeAlbumId]
  );

  const filteredAlbums = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return albums;
    return albums.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.desc.toLowerCase().includes(q)
    );
  }, [albums, searchQuery]);

  const displayedMedia = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let base = activeAlbum
      ? activeAlbum.photos
      : activeTab === 'videos'
      ? videoItems
      : photos;
    if (!q) return base;
    return base.filter(
      (p) =>
        (p.title || '').toLowerCase().includes(q) ||
        (p.caption || '').toLowerCase().includes(q) ||
        (p.albumTitle || '').toLowerCase().includes(q)
    );
  }, [activeAlbum, activeTab, photos, videoItems, searchQuery]);

  // Multi-file upload handler (images + videos + any media)
  const handleFilesSelected = useCallback((e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (e.target) e.target.value = '';
    setUploadingFiles((c) => c + files.length);

    files.forEach((file) => {
      const mime = String(file.type || '').toLowerCase();
      const isStaticImg =
        mime.startsWith('image/') && !mime.includes('gif') && !mime.includes('svg');

      if (isStaticImg) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = async () => {
            try {
              const canvas = document.createElement('canvas');
              let w = img.width;
              let h = img.height;
              const maxDim = 2200;
              if (w > maxDim || h > maxDim) {
                if (w > h) {
                  h = Math.round((h * maxDim) / w);
                  w = maxDim;
                } else {
                  w = Math.round((w * maxDim) / h);
                  h = maxDim;
                }
              }
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d', { alpha: false });
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(img, 0, 0, w, h);
              const compressed = canvas.toDataURL('image/jpeg', 0.92);
              const uploaded = await uploadToSniDriveOrFallback(compressed, {
                fileName: file.name || `gallery_${Date.now()}.jpg`,
                mimeType: 'image/jpeg',
                subFolder: 'Gallery',
                fallbackDataUrl: compressed,
              });
              setPendingFiles((prev) => [
                ...prev,
                {
                  url: uploaded.url,
                  fileName: file.name || '',
                  mimeType: 'image/jpeg',
                },
              ]);
            } finally {
              setUploadingFiles((c) => Math.max(0, c - 1));
            }
          };
          img.onerror = () => setUploadingFiles((c) => Math.max(0, c - 1));
          img.src = ev.target.result;
        };
        reader.onerror = () => setUploadingFiles((c) => Math.max(0, c - 1));
        reader.readAsDataURL(file);
        return;
      }

      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const uploaded = await uploadToSniDriveOrFallback(file, {
            fileName: file.name || `gallery_${Date.now()}`,
            mimeType: file.type || 'application/octet-stream',
            subFolder: 'Gallery',
            fallbackDataUrl: ev.target.result,
          });
          setPendingFiles((prev) => [
            ...prev,
            {
              url: uploaded.url,
              fileName: file.name || '',
              mimeType: file.type || '',
            },
          ]);
        } finally {
          setUploadingFiles((c) => Math.max(0, c - 1));
        }
      };
      reader.onerror = () => setUploadingFiles((c) => Math.max(0, c - 1));
      reader.readAsDataURL(file);
    });
  }, []);

  const openUploadModal = (mode = 'album', presetAlbum = null) => {
    setUploadMode(mode);
    setPendingFiles([]);
    setUrlInput('');
    setPhotoTitleInput('');
    if (presetAlbum) {
      setAlbumTitleInput(presetAlbum.title);
      setAlbumDescInput(presetAlbum.desc || '');
      setAlbumDateInput(presetAlbum.date || new Date().toISOString().slice(0, 10));
    } else {
      setAlbumTitleInput('');
      setAlbumDescInput('');
      setAlbumDateInput(new Date().toISOString().slice(0, 10));
    }
    setIsUploadOpen(true);
  };

  const handleSaveUploads = async (e) => {
    e.preventDefault();
    if (pendingFiles.length === 0) {
      alert(isTelugu ? 'కనీసం ఒక ఫోటో లేదా వీడియో ఎంచుకోండి.' : 'Please add at least one photo or video.');
      return;
    }
    if (uploadMode === 'album' && !albumTitleInput.trim()) {
      alert(isTelugu ? 'దయచేసి ఆల్బమ్ పేరు ఇవ్వండి.' : 'Please enter an album title.');
      return;
    }
    setSaving(true);
    try {
      const nowMs = Date.now();
      const albumTitle = uploadMode === 'album' ? albumTitleInput.trim() : '';
      const albumId =
        uploadMode === 'album'
          ? (activeAlbum && activeAlbum.title === albumTitle
              ? activeAlbum.id
              : `${albumTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${nowMs.toString(36)}`)
          : '';

      await Promise.all(
        pendingFiles.map((item, idx) =>
          addDoc(collection(db, 'site_photos'), {
            imageUrl: item.url,
            title: photoTitleInput.trim() || '',
            caption: '',
            targetPage: 'home',
            albumId,
            albumTitle,
            albumDesc: uploadMode === 'album' ? albumDescInput.trim() : '',
            albumDate: uploadMode === 'album' ? albumDateInput : '',
            createdAt: serverTimestamp(),
            createdAtMs: nowMs + idx,
          })
        )
      );
      setIsUploadOpen(false);
      if (albumId) {
        setActiveAlbumId(albumId);
      }
    } catch (err) {
      console.error('Upload save failed:', err);
      alert('Failed to save: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePhoto = async (photoId, e) => {
    if (e) e.stopPropagation();
    if (!isAdmin) return;
    if (!window.confirm(isTelugu ? 'ఈ ఫోటోను తొలగించాలా?' : 'Delete this photo?')) return;
    try {
      await deleteDoc(doc(db, 'site_photos', photoId));
    } catch (err) {
      alert('Delete failed: ' + err.message);
    }
  };

  const handleDeleteAlbum = async (album, e) => {
    if (e) e.stopPropagation();
    if (!isAdmin || !album?.photos?.length) return;
    if (
      !window.confirm(
        isTelugu
          ? `"${album.title}" ఆల్బమ్‌లోని ${album.photos.length} ఫోటోలను తొలగించాలా?`
          : `Delete "${album.title}" album (${album.photos.length} photos)?`
      )
    ) {
      return;
    }
    try {
      await Promise.all(
        album.photos.map((p) => deleteDoc(doc(db, 'site_photos', p.id)))
      );
      if (activeAlbumId === album.id) setActiveAlbumId(null);
    } catch (err) {
      alert('Failed to delete album: ' + err.message);
    }
  };

  const handleShareAlbum = async (album, e) => {
    if (e) e.stopPropagation();
    const manifest = await loadGalleryShareManifest();
    const shareUrl = buildGalleryShareUrl({
      type: 'album',
      albumId: album.id,
      targetPage: 'home',
      manifest,
    });
    const shareText = `👑 ${album.title} — SNI Event Album`;
    try {
      if (navigator.share) {
        await navigator.share({ title: shareText, text: shareText, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        alert(isTelugu ? 'ఆల్బమ్ లింక్ కాపీ చేయబడింది!' : 'Album link copied!');
      }
    } catch {
      // ignore cancelled share
    }
  };

  const handleAddUrl = () => {
    const u = urlInput.trim();
    if (!u) return;
    setPendingFiles((prev) => [...prev, { url: u, fileName: 'Link', mimeType: '' }]);
    setUrlInput('');
  };

  return (
    <div className="space-y-8 pb-16">
      {/* ============================================================== */}
      {/* 1. COMPACT TOOLBAR (no bulky banner — straight to photos!)      */}
      {/* ============================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
        <div className="flex items-center gap-2 min-w-0">
          {activeAlbum ? (
            <>
              <button
                type="button"
                onClick={() => setActiveAlbumId(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isTelugu ? 'ఆల్బమ్స్' : 'Albums'}</span>
              </button>
              <h1 className="text-base sm:text-lg font-extrabold text-[#0F294A] truncate">
                {activeAlbum.title}
              </h1>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                {activeAlbum.photos?.length || 0}
              </span>
            </>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 font-bold text-[#0F294A]">
                <FolderOpen className="w-3.5 h-3.5 text-[#C59B27]" />
                {albums.length} {isTelugu ? 'ఆల్బమ్స్' : 'Albums'}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 font-bold text-[#0F294A]">
                <ImageIcon className="w-3.5 h-3.5 text-sky-600" />
                {photos.length} {isTelugu ? 'ఫోటోలు' : 'Photos'}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          <div className="relative flex-1 sm:flex-none sm:w-52">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isTelugu ? 'వెతకండి...' : 'Search...'}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-800 placeholder:text-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F294A]/15"
            />
          </div>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => openUploadModal('album', activeAlbum)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4B942] hover:bg-amber-300 text-[#071B3B] font-extrabold text-xs shadow-xs transition cursor-pointer shrink-0"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>{activeAlbum ? (isTelugu ? 'జోడించు' : 'Add Photos') : (isTelugu ? 'కొత్త ఆల్బమ్' : 'New Album')}</span>
              </button>
              <button
                type="button"
                onClick={() => openUploadModal('single')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold text-xs shadow-xs transition cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isTelugu ? 'అప్‌లోడ్' : 'Upload'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. ROOM CONTROLS BAR (Albums / All Photos / Videos + Layout)   */}
      {/* ============================================================== */}
      {!activeAlbum && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-100 border border-slate-200/80">
            {[
              { id: 'albums', label: isTelugu ? 'ఆల్బమ్స్' : 'Albums', count: albums.length, icon: FolderOpen },
              { id: 'photos', label: isTelugu ? 'అన్ని ఫోటోలు' : 'All Photos', count: photos.length, icon: ImageIcon },
              { id: 'videos', label: isTelugu ? 'వీడియోలు' : 'Videos', count: videoItems.length, icon: Video },
            ].map((t) => {
              const IconComp = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[#0F294A] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <IconComp className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-600'}`}>
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          {activeTab !== 'albums' && (
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
              <button
                type="button"
                onClick={() => setLayoutMode('masonry')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                  layoutMode === 'masonry' ? 'bg-white text-[#0F294A] shadow-2xs' : 'text-slate-500'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>Masonry</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('grid')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                  layoutMode === 'grid' ? 'bg-white text-[#0F294A] shadow-2xs' : 'text-slate-500'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Grid</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. LOADING STATE                                               */}
      {/* ============================================================== */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="aspect-[16/11] rounded-3xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : activeTab === 'albums' && !activeAlbum ? (
        /* ============================================================== */
        /* 4A. ALBUMS EXHIBITION SHELF (Layered Stack Album Cards)        */
        /* ============================================================== */
        filteredAlbums.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50/70 py-20 px-6 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#0F294A]/10 text-[#0F294A] flex items-center justify-center">
              <FolderOpen className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-extrabold text-slate-900">
              {isTelugu ? 'ఇంకా ఆల్బమ్స్ లేవు' : 'Your Photo Albums Room is Ready'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {isTelugu
                ? 'మొదటి ఫోటో ఆల్బమ్ క్రియేట్ చేసి మీ ఈవెంట్స్ మరియు ఆరాధన ఫోటోలను అందంగా అమర్చండి.'
                : 'Create your first curated album to arrange event photos and memories inside this room.'}
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => openUploadModal('album')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold text-xs shadow-lg cursor-pointer transition"
              >
                <FolderPlus className="w-4 h-4 text-[#F4B942]" />
                <span>{isTelugu ? 'మొదటి ఆల్బమ్ క్రియేట్ చేయండి' : 'Create First Album'}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAlbums.map((album, idx) => (
              <AutoSlidingAlbumCard
                key={album.id}
                album={album}
                index={idx}
                isAdmin={isAdmin}
                isTelugu={isTelugu}
                onOpenAlbum={(a) => setActiveAlbumId(a.id)}
                onShareAlbum={(a, e) => handleShareAlbum(a, e)}
                onAddToAlbum={(a) => openUploadModal('album', a)}
                onDeleteAlbum={(a, e) => handleDeleteAlbum(a, e)}
              />
            ))}
          </div>
        )
      ) : (
        /* ============================================================== */
        /* 4B. PHOTO WALL (Masonry or Clean Grid)                         */
        /* ============================================================== */
        displayedMedia.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50/70 py-16 text-center text-sm text-slate-500">
            {isTelugu ? 'ఫోటోలు ఏవీ దొరకలేదు.' : 'No media items found.'}
          </div>
        ) : (
          <div
            className={
              layoutMode === 'masonry'
                ? 'columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4'
            }
          >
            {displayedMedia.map((photo, idx) => {
              const video = isVideoUrl(photo.imageUrl);
              const fullUrl = upgradeToFullHdUrl(photo.imageUrl, 1600);
              return (
                <div
                  key={photo.id}
                  onClick={() => setLightboxIndex(idx)}
                  className={`group relative cursor-pointer rounded-2xl overflow-hidden bg-slate-900 border border-slate-200/80 shadow-sm hover:shadow-xl transition-all duration-300 ${
                    layoutMode === 'masonry' ? 'break-inside-avoid' : 'aspect-[4/3]'
                  }`}
                >
                  {video ? (
                    <>
                      <video
                        src={fullUrl}
                        className="w-full h-full object-cover block"
                        muted
                        playsInline
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                        <div className="w-12 h-12 rounded-full bg-white/90 text-[#0F294A] flex items-center justify-center shadow-lg">
                          <Play className="w-5 h-5 fill-current ml-0.5" />
                        </div>
                      </div>
                    </>
                  ) : (
                    <img
                      src={fullUrl}
                      alt={photo.title || photo.albumTitle || 'Gallery photo'}
                      loading="lazy"
                      className={`w-full block group-hover:scale-105 transition-transform duration-500 ${
                        layoutMode === 'masonry' ? 'h-auto' : 'h-full object-cover'
                      }`}
                    />
                  )}

                  {/* Hover Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-between p-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <span className="p-1.5 rounded-lg bg-black/60 text-white backdrop-blur-sm">
                        <Maximize2 className="w-3.5 h-3.5" />
                      </span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => handleDeletePhoto(photo.id, e)}
                          className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {(photo.title || photo.albumTitle) && (
                      <div className="text-white">
                        {photo.title && (
                          <div className="text-xs font-bold line-clamp-1">{photo.title}</div>
                        )}
                        {!activeAlbum && photo.albumTitle && (
                          <div className="text-[10.5px] text-amber-200 line-clamp-1">
                            {photo.albumTitle}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* ============================================================== */}
      {/* 5. FULLSCREEN LIGHTBOX                                         */}
      {/* ============================================================== */}
      {lightboxIndex !== null && displayedMedia[lightboxIndex] && (
        <FullscreenPhotoLightbox
          photos={displayedMedia}
          activeIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onChangeIndex={(idx) => setLightboxIndex(idx)}
          isAdmin={isAdmin}
          isTelugu={isTelugu}
          onSharePhoto={async (p) => {
            const manifest = await loadGalleryShareManifest();
            const url = buildGalleryShareUrl({
              type: 'photo',
              albumId: p.albumId || p.albumTitle || '',
              photoId: p.id,
              targetPage: p.targetPage || 'home',
              manifest,
            });
            const shareTitle = `👑 ${p.title || p.albumTitle || 'SNI Visual Gallery Photo'}`;
            if (navigator.share) {
              navigator.share({ title: shareTitle, text: shareTitle, url }).catch(() => {});
            } else if (navigator.clipboard) {
              navigator.clipboard.writeText(url).catch(() => {});
            }
          }}
        />
      )}

      {/* ============================================================== */}
      {/* 6. ADMIN ALBUM & PHOTO UPLOAD MODAL                            */}
      {/* ============================================================== */}
      {isUploadOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <FolderPlus className="w-5 h-5 text-[#C59B27]" />
                <h3 className="text-base font-extrabold text-[#0F294A]">
                  {uploadMode === 'album'
                    ? (isTelugu ? 'ఆల్బమ్ & ఫోటోలు జోడించండి' : 'Create / Add to Photo Album')
                    : (isTelugu ? 'ఫోటోలు / వీడియోలు అప్‌లోడ్ చేయండి' : 'Upload Photos & Videos')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUploads} className="flex-1 overflow-y-auto py-4 space-y-4 text-xs pr-1">
              {/* Mode Toggle */}
              <div className="flex bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setUploadMode('album')}
                  className={`flex-1 py-2 rounded-lg font-bold cursor-pointer transition ${
                    uploadMode === 'album' ? 'bg-white text-[#0F294A] shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  Album Batch
                </button>
                <button
                  type="button"
                  onClick={() => setUploadMode('single')}
                  className={`flex-1 py-2 rounded-lg font-bold cursor-pointer transition ${
                    uploadMode === 'single' ? 'bg-white text-[#0F294A] shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  Standalone Photos
                </button>
              </div>

              {uploadMode === 'album' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">Album Name *</label>
                    <input
                      type="text"
                      value={albumTitleInput}
                      onChange={(e) => setAlbumTitleInput(e.target.value)}
                      placeholder="e.g., Passover 2026, Sabbath Gathering..."
                      className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Date (Optional)</label>
                    <input
                      type="date"
                      value={albumDateInput}
                      onChange={(e) => setAlbumDateInput(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Description (Optional)</label>
                    <input
                      type="text"
                      value={albumDescInput}
                      onChange={(e) => setAlbumDescInput(e.target.value)}
                      placeholder="Short note about this album..."
                      className="w-full p-2.5 rounded-xl border border-slate-300 bg-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Photo Caption / Title (Optional)</label>
                <input
                  type="text"
                  value={photoTitleInput}
                  onChange={(e) => setPhotoTitleInput(e.target.value)}
                  placeholder="Optional title for uploaded photos..."
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white"
                />
              </div>

              {/* Unlimited File Upload */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-dashed border-slate-300 space-y-3 text-center">
                <label className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold cursor-pointer shadow-md transition">
                  <Upload className="w-4 h-4 text-[#F4B942]" />
                  <span>
                    {uploadingFiles > 0
                      ? `Uploading (${uploadingFiles})...`
                      : 'Select Unlimited Photos / Videos'}
                  </span>
                  <input
                    type="file"
                    accept="*/*"
                    multiple
                    onChange={handleFilesSelected}
                    className="hidden"
                  />
                </label>

                <div className="flex gap-2">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="Or paste photo/video URL (https://...)"
                    className="flex-1 p-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddUrl}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Pending Preview Grid */}
              {pendingFiles.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {pendingFiles.map((f, idx) => (
                    <div key={idx} className="relative aspect-square rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                      {isVideoUrl(f.url) ? (
                        <video src={f.url} className="w-full h-full object-cover" muted />
                      ) : (
                        <img src={f.url} alt="" className="w-full h-full object-cover" />
                      )}
                      <button
                        type="button"
                        onClick={() => setPendingFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingFiles > 0 || pendingFiles.length === 0}
                  className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : `Save (${pendingFiles.length})`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
