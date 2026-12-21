import { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth, isAdminAccount } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { upgradeToFullHdUrl } from '../components/notion/NotionCover';
import FullscreenPhotoLightbox from '../components/FullscreenPhotoLightbox';
import GalleryShareModal from '../components/GalleryShareModal';
import { getExplicitPhotoTitle } from '../utils/galleryHelpers';
import {
  Image as ImageIcon,
  FolderOpen,
  Folder,
  Calendar,
  Maximize2,
  QrCode,
  ArrowLeft,
  Layers,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

function isVideoUrl(url = '') {
  if (!url || typeof url !== 'string') return false;
  return (
    url.startsWith('data:video/') ||
    url.includes('sni_type=video') ||
    /\.(mp4|webm|ogg|mov|m4v|mkv|avi|flv|wmv|3gp)(\?.*)?$/i.test(url)
  );
}

export default function GalleryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { currentUser, userProfile } = useAuth();
  const { isTelugu } = useLanguage();
  const isAdmin = isAdminAccount(currentUser, userProfile);

  const albumParam = searchParams.get('album') || '';
  const photoParam = searchParams.get('photo') || '';
  const pageParam = searchParams.get('page') || '';

  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedAlbumId, setSelectedAlbumId] = useState(albumParam || 'all');
  const [trackedAlbumParam, setTrackedAlbumParam] = useState(albumParam);
  const [previewPhotoIndex, setPreviewPhotoIndex] = useState(null);
  const [shareItem, setShareItem] = useState(null);
  const initialPhotoHandledRef = useRef(false);

  if (trackedAlbumParam !== albumParam) {
    setTrackedAlbumParam(albumParam);
    setSelectedAlbumId(albumParam || 'all');
  }

  useEffect(() => {
    const q = pageParam
      ? query(collection(db, 'site_photos'), where('targetPage', '==', pageParam))
      : query(collection(db, 'site_photos'));

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const items = [];
        snapshot.forEach((d) => items.push({ id: d.id, ...d.data() }));
        items.sort((a, b) => {
          const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return timeB - timeA;
        });
        setPhotos(items);
        setLoading(false);
        if (photoParam && !initialPhotoHandledRef.current && items.length > 0) {
          const activeList =
            albumParam && albumParam !== 'all'
              ? items.filter((p) => p.albumId === albumParam || p.albumTitle === albumParam)
              : items;
          const targetIdx = activeList.findIndex((p) => p.id === photoParam);
          if (targetIdx >= 0) {
            setPreviewPhotoIndex(targetIdx);
          } else {
            const globalIdx = items.findIndex((p) => p.id === photoParam);
            if (globalIdx >= 0) {
              setSelectedAlbumId('all');
              setPreviewPhotoIndex(globalIdx);
            }
          }
          initialPhotoHandledRef.current = true;
        }
      },
      (err) => {
        console.warn('Error loading shared gallery:', err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [pageParam, albumParam, photoParam]);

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
            targetPage: p.targetPage || 'home',
            photos: [],
          };
        }
        map[id].photos.push(p);
      }
    });
    return Object.values(map);
  }, [photos]);

  const activeAlbum = useMemo(() => {
    if (selectedAlbumId === 'all') return null;
    return (
      albums.find(
        (a) => a.id === selectedAlbumId || a.title.toLowerCase() === selectedAlbumId.toLowerCase()
      ) || null
    );
  }, [albums, selectedAlbumId]);

  const displayedPhotos = useMemo(() => {
    if (selectedAlbumId === 'all') return photos;
    return photos.filter(
      (p) =>
        p.albumId === selectedAlbumId ||
        p.albumTitle === selectedAlbumId ||
        (activeAlbum && (p.albumId === activeAlbum.id || p.albumTitle === activeAlbum.title))
    );
  }, [photos, selectedAlbumId, activeAlbum]);

  // Dynamic browser tab title
  useEffect(() => {
    if (activeAlbum) {
      document.title = `${activeAlbum.title} • SNI Visual Gallery`;
    } else if (photoParam) {
      const target = photos.find((p) => p.id === photoParam);
      const t = getExplicitPhotoTitle(target, isTelugu);
      document.title = t ? `${t} • SNI Visual Gallery` : 'SNI Visual Gallery';
    } else {
      document.title = 'SNI Visual Gallery';
    }
  }, [activeAlbum, photoParam, photos, isTelugu]);

  const selectAlbum = (id) => {
    setSelectedAlbumId(id);
    const next = new URLSearchParams(searchParams);
    next.delete('photo');
    if (id === 'all') next.delete('album');
    else next.set('album', id);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-6 sm:py-10 px-3 sm:px-6 md:px-10 max-w-[1720px] mx-auto">
      {/* Top Breadcrumb & Protection Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          {currentUser ? (
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-[#0F294A] border border-slate-200 text-xs font-bold shadow-2xs transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </Link>
          ) : (
            <a
              href="/signin"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white text-xs font-bold shadow-2xs transition"
            >
              <span>SNI Sign In</span>
            </a>
          )}
          <div className="flex items-center gap-1.5 text-[#9A6B16] text-xs font-bold uppercase tracking-widest">
            <ImageIcon className="w-4 h-4" />
            <span>{isTelugu ? 'దృశ్య చిత్రమాలిక' : 'SNI Visual Gallery'}</span>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-600">
          <ShieldCheck className="w-3.5 h-3.5 text-[#9A6B16]" />
          <span>Protected Gallery View</span>
        </div>
      </div>

      {/* Active Album Showcase Banner */}
      {activeAlbum ? (
        <div className="mb-6 p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-[#92400E] border border-amber-200 font-bold text-[10px] uppercase tracking-wider flex items-center gap-1">
                <FolderOpen className="w-3 h-3 text-[#9A6B16]" />
                <span>Event Album</span>
              </span>
              {activeAlbum.date && (
                <span className="text-xs text-slate-600 flex items-center gap-1 font-semibold">
                  <Calendar className="w-3 h-3 text-[#9A6B16]" />
                  <span>{activeAlbum.date}</span>
                </span>
              )}
              <span className="text-xs text-slate-600 font-semibold bg-slate-100 px-2.5 py-0.5 rounded-full">
                {activeAlbum.photos.length} {activeAlbum.photos.length === 1 ? 'Photo' : 'Photos'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#0F294A] font-serif">
              {activeAlbum.title}
            </h1>
            {activeAlbum.desc && (
              <p className="text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
                {activeAlbum.desc}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() =>
                setShareItem({
                  type: 'album',
                  album: activeAlbum,
                  targetPage: activeAlbum.targetPage || 'home',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#92400E] border border-amber-200 font-bold text-xs uppercase tracking-wider transition cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-[#9A6B16]" />
              <span>Link & QR</span>
            </button>
            {displayedPhotos.length > 0 && (
              <button
                type="button"
                onClick={() => setPreviewPhotoIndex(0)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold text-xs uppercase tracking-wider transition shadow-xs cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
                <span>Full Screen Slides</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="mb-6">
          <h1 className="text-2xl sm:text-4xl font-black text-[#0F294A] font-serif tracking-tight">
            {isTelugu ? 'ముఖ్య ఛాయాచిత్రాలు & ఆల్బమ్‌లు' : 'Featured Photos & Event Albums'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Tap any photo to open full screen, swipe between slides, and pinch to zoom.
          </p>
        </div>
      )}

      {/* Albums Filter Bar */}
      {albums.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-3 mb-6 border-b border-slate-200 text-xs">
          <button
            type="button"
            onClick={() => selectAlbum('all')}
            className={`px-3.5 py-1.5 rounded-xl font-bold whitespace-nowrap transition cursor-pointer border flex items-center gap-1.5 ${
              selectedAlbumId === 'all'
                ? 'bg-[#0F294A] text-white border-[#0F294A] shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Photos ({photos.length})</span>
          </button>
          {albums.map((album) => {
            const isSelected = activeAlbum?.id === album.id;
            return (
              <button
                key={album.id}
                type="button"
                onClick={() => selectAlbum(isSelected ? 'all' : album.id)}
                className={`px-3.5 py-1.5 rounded-xl font-bold whitespace-nowrap transition cursor-pointer border flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#0F294A] text-white border-[#0F294A] shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Folder className={`w-3.5 h-3.5 ${isSelected ? 'text-[#F4B942]' : 'text-[#9A6B16]'}`} />
                <span>{album.title}</span>
                <span
                  className={`px-1.5 rounded-full text-[10px] font-extrabold ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {album.photos.length}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Gallery Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin text-[#9A6B16] mb-2" />
          <p className="text-xs font-semibold uppercase tracking-wider">Loading gallery...</p>
        </div>
      ) : displayedPhotos.length === 0 ? (
        <div className="text-center py-16 px-4 rounded-3xl bg-white border border-dashed border-slate-300">
          <ImageIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-600">No photos found in this album.</p>
        </div>
      ) : (
        <div className="columns-2 sm:columns-3 md:columns-4 lg:columns-5 gap-3 sm:gap-4 space-y-3 sm:space-y-4">
          {displayedPhotos.map((photo, idx) => {
            const explicitTitle = getExplicitPhotoTitle(photo, isTelugu);
            const fullHdSrc = upgradeToFullHdUrl(photo.imageUrl, 1920);
            const isVideo = isVideoUrl(photo.imageUrl);

            return (
              <div
                key={photo.id}
                onClick={() => setPreviewPhotoIndex(idx)}
                onContextMenu={(e) => {
                  if (!isAdmin) e.preventDefault();
                }}
                className="group relative rounded-2xl overflow-hidden bg-slate-900/5 border border-slate-200/80 shadow-xs hover:shadow-xl transition-all duration-300 cursor-pointer break-inside-avoid mb-3 sm:mb-4"
              >
                {isVideo ? (
                  <video src={photo.imageUrl} className="w-full h-auto block" muted playsInline />
                ) : (
                  <img
                    src={fullHdSrc}
                    alt={explicitTitle || 'Gallery Photo'}
                    draggable={false}
                    className="w-full h-auto block group-hover:scale-[1.03] transition-transform duration-500 ease-out pointer-events-none select-none"
                    loading="lazy"
                  />
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShareItem({
                      type: 'photo',
                      photo,
                      targetPage: photo.targetPage || 'home',
                    });
                  }}
                  className="absolute bottom-2.5 right-2.5 z-10 p-1.5 rounded-full bg-black/55 hover:bg-black/85 text-white shadow-md backdrop-blur-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer"
                  title="Share Photo Link & QR"
                >
                  <QrCode className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Fullscreen Swipe & Pinch-Zoom Lightbox */}
      <FullscreenPhotoLightbox
        photos={displayedPhotos}
        activeIndex={previewPhotoIndex}
        onChangeIndex={setPreviewPhotoIndex}
        onClose={() => setPreviewPhotoIndex(null)}
        onSharePhoto={(photo) =>
          setShareItem({
            type: 'photo',
            photo,
            targetPage: photo.targetPage || 'home',
          })
        }
        isAdmin={isAdmin}
        isTelugu={isTelugu}
      />

      {/* Share Link & QR Modal */}
      <GalleryShareModal
        open={Boolean(shareItem)}
        onClose={() => setShareItem(null)}
        shareItem={shareItem}
        isTelugu={isTelugu}
      />
    </div>
  );
}
