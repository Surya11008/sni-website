import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Share2,
  QrCode,
  Download,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import { upgradeToFullHdUrl } from './notion/NotionCover';
import { getExplicitPhotoTitle } from '../utils/galleryHelpers';

function isVideoMedia(url = '') {
  if (!url || typeof url !== 'string') return false;
  return (
    url.startsWith('data:video/') ||
    url.includes('sni_type=video') ||
    /\.(mp4|webm|ogg|mov|m4v|mkv|avi|flv|wmv|3gp)(\?.*)?$/i.test(url)
  );
}

function getTouchDistance(t1, t2) {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
}

function getTouchMidpoint(t1, t2) {
  return {
    x: (t1.clientX + t2.clientX) / 2,
    y: (t1.clientY + t2.clientY) / 2,
  };
}

export default function FullscreenPhotoLightbox({
  photos = [],
  activeIndex = null,
  onChangeIndex,
  onClose,
  onSharePhoto,
  onDownloadPhoto,
  isAdmin = false,
  isTelugu = false,
}) {
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isInteracting, setIsInteracting] = useState(false);
  const [trackedIndex, setTrackedIndex] = useState(activeIndex);
  const [slideDir, setSlideDir] = useState(0); // 1 = next (from right), -1 = prev (from left)

  if (trackedIndex !== activeIndex) {
    if (trackedIndex !== null && activeIndex !== null && photos.length > 1) {
      const isWrapNext = trackedIndex === photos.length - 1 && activeIndex === 0;
      const isWrapPrev = trackedIndex === 0 && activeIndex === photos.length - 1;
      if (isWrapNext) setSlideDir(1);
      else if (isWrapPrev) setSlideDir(-1);
      else setSlideDir(activeIndex > trackedIndex ? 1 : -1);
    } else {
      setSlideDir(0);
    }
    setTrackedIndex(activeIndex);
    setScale(1);
    setRotation(0);
    setPan({ x: 0, y: 0 });
    setDragOffsetX(0);
    setIsInteracting(false);
  }

  const stageRef = useRef(null);
  const touchStateRef = useRef({
    mode: 'idle', // 'idle' | 'swipe' | 'pan' | 'pinch'
    startX: 0,
    startY: 0,
    startTime: 0,
    startPan: { x: 0, y: 0 },
    pinchStartDist: 0,
    pinchStartScale: 1,
    pinchStartMid: { x: 0, y: 0 },
    lastTapAt: 0,
    lastTapX: 0,
    lastTapY: 0,
  });
  const mouseStateRef = useRef({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    startPan: { x: 0, y: 0 },
  });
  const wheelLockRef = useRef(0);

  const isOpen = activeIndex !== null && photos[activeIndex];
  const currentPhoto = isOpen ? photos[activeIndex] : null;
  const hasMultiple = photos.length > 1;

  const resetZoom = useCallback(() => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const clampPan = useCallback((nextX, nextY, nextScale) => {
    if (nextScale <= 1.02) return { x: 0, y: 0 };
    const rect = stageRef.current?.getBoundingClientRect();
    const w = rect?.width || window.innerWidth;
    const h = rect?.height || window.innerHeight;
    const maxX = ((nextScale - 1) * w) / 2 + 40;
    const maxY = ((nextScale - 1) * h) / 2 + 40;
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  }, []);

  const goPrev = useCallback(() => {
    if (!hasMultiple) return;
    resetZoom();
    setDragOffsetX(0);
    onChangeIndex(activeIndex === 0 ? photos.length - 1 : activeIndex - 1);
  }, [hasMultiple, activeIndex, photos.length, onChangeIndex, resetZoom]);

  const goNext = useCallback(() => {
    if (!hasMultiple) return;
    resetZoom();
    setDragOffsetX(0);
    onChangeIndex(activeIndex === photos.length - 1 ? 0 : activeIndex + 1);
  }, [hasMultiple, activeIndex, photos.length, onChangeIndex, resetZoom]);

  const applyZoom = useCallback(
    (targetScale, focalClientX = null, focalClientY = null) => {
      const clampedScale = Math.max(1, Math.min(5, Number(targetScale.toFixed(3))));
      if (clampedScale <= 1.02) {
        setScale(1);
        setPan({ x: 0, y: 0 });
        return;
      }
      if (focalClientX !== null && focalClientY !== null && stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const ratio = clampedScale / scale;
        const dx = focalClientX - cx;
        const dy = focalClientY - cy;
        const nextX = dx - (dx - pan.x) * ratio;
        const nextY = dy - (dy - pan.y) * ratio;
        setScale(clampedScale);
        setPan(clampPan(nextX, nextY, clampedScale));
      } else {
        setScale(clampedScale);
        setPan((prev) => clampPan(prev.x, prev.y, clampedScale));
      }
    },
    [scale, pan, clampPan]
  );

  // Lock body scroll while lightbox is open + keyboard controls
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === '+' || e.key === '=') applyZoom(scale + 0.5);
      if (e.key === '-') applyZoom(scale - 0.5);
      if (e.key === '0') resetZoom();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose, goPrev, goNext, scale, applyZoom, resetZoom]);

  // Touch Gestures: 2-finger pinch zoom + 1-finger swipe / pan + double-tap zoom
  const handleTouchStart = (e) => {
    if (!currentPhoto || isVideoMedia(currentPhoto.imageUrl)) return;
    const ts = touchStateRef.current;

    if (e.touches.length === 2) {
      e.preventDefault();
      setIsInteracting(true);
      setDragOffsetX(0);
      ts.mode = 'pinch';
      ts.pinchStartDist = getTouchDistance(e.touches[0], e.touches[1]) || 1;
      ts.pinchStartScale = scale;
      ts.pinchStartMid = getTouchMidpoint(e.touches[0], e.touches[1]);
      ts.startPan = { ...pan };
      return;
    }

    if (e.touches.length === 1) {
      const t = e.touches[0];
      const now = Date.now();
      // Check double-tap to zoom in/out
      if (
        now - ts.lastTapAt < 280 &&
        Math.hypot(t.clientX - ts.lastTapX, t.clientY - ts.lastTapY) < 28
      ) {
        e.preventDefault();
        ts.lastTapAt = 0;
        if (scale > 1.1) {
          resetZoom();
        } else {
          applyZoom(2.5, t.clientX, t.clientY);
        }
        return;
      }

      ts.lastTapAt = now;
      ts.lastTapX = t.clientX;
      ts.lastTapY = t.clientY;
      ts.startX = t.clientX;
      ts.startY = t.clientY;
      ts.startTime = now;
      ts.startPan = { ...pan };
      ts.mode = scale > 1.04 ? 'pan' : 'swipe';
      setIsInteracting(true);
    }
  };

  const handleTouchMove = (e) => {
    const ts = touchStateRef.current;
    if (e.touches.length === 2 && ts.mode === 'pinch') {
      e.preventDefault();
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const mid = getTouchMidpoint(e.touches[0], e.touches[1]);
      const ratio = dist / (ts.pinchStartDist || 1);
      const nextScale = Math.max(1, Math.min(5, ts.pinchStartScale * ratio));
      const panShiftX = mid.x - ts.pinchStartMid.x;
      const panShiftY = mid.y - ts.pinchStartMid.y;
      setScale(nextScale);
      setPan(
        clampPan(
          ts.startPan.x + panShiftX,
          ts.startPan.y + panShiftY,
          nextScale
        )
      );
      return;
    }

    if (e.touches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - ts.startX;
      const dy = t.clientY - ts.startY;

      if (ts.mode === 'pan') {
        e.preventDefault();
        setPan(clampPan(ts.startPan.x + dx, ts.startPan.y + dy, scale));
      } else if (ts.mode === 'swipe') {
        // Horizontal drag for slide switching
        if (Math.abs(dx) > 6) {
          e.preventDefault();
          const damped = !hasMultiple ? dx * 0.25 : dx;
          setDragOffsetX(damped);
        }
      }
    }
  };

  const handleTouchEnd = (e) => {
    const ts = touchStateRef.current;

    if (ts.mode === 'pinch' && e.touches.length === 1) {
      // Transition cleanly from 2-finger pinch to 1-finger pan if zoomed
      ts.mode = scale > 1.04 ? 'pan' : 'idle';
      ts.startX = e.touches[0].clientX;
      ts.startY = e.touches[0].clientY;
      ts.startPan = { ...pan };
      return;
    }

    if (e.touches.length === 0) {
      setIsInteracting(false);
      if (ts.mode === 'swipe') {
        const dt = Date.now() - ts.startTime;
        const threshold = 55;
        const isFastFlick = Math.abs(dragOffsetX) > 28 && dt < 280;
        if (hasMultiple && (Math.abs(dragOffsetX) > threshold || isFastFlick)) {
          if (dragOffsetX < 0) goNext();
          else goPrev();
        } else {
          setDragOffsetX(0);
        }
      }
      if (scale <= 1.04) {
        setScale(1);
        setPan({ x: 0, y: 0 });
      }
      ts.mode = 'idle';
    }
  };

  // Mouse drag swipe / pan on Desktop
  const handleMouseDown = (e) => {
    if (e.button !== 0 || (currentPhoto && isVideoMedia(currentPhoto.imageUrl))) return;
    e.preventDefault();
    const ms = mouseStateRef.current;
    ms.dragging = true;
    ms.moved = false;
    ms.startX = e.clientX;
    ms.startY = e.clientY;
    ms.startTime = Date.now();
    ms.startPan = { ...pan };
    setIsInteracting(true);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onMouseMove = (e) => {
      const ms = mouseStateRef.current;
      if (!ms.dragging) return;
      const dx = e.clientX - ms.startX;
      const dy = e.clientY - ms.startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) ms.moved = true;
      if (scale > 1.04) {
        setPan(clampPan(ms.startPan.x + dx, ms.startPan.y + dy, scale));
      } else {
        setDragOffsetX(hasMultiple ? dx : dx * 0.25);
      }
    };
    const onMouseUp = (e) => {
      const ms = mouseStateRef.current;
      if (!ms.dragging) return;
      ms.dragging = false;
      setIsInteracting(false);
      if (scale <= 1.04) {
        const dx = e.clientX - ms.startX;
        const dt = Date.now() - ms.startTime;
        const isFastFlick = Math.abs(dx) > 28 && dt < 280;
        if (hasMultiple && (Math.abs(dx) > 65 || isFastFlick)) {
          if (dx < 0) goNext();
          else goPrev();
        } else {
          setDragOffsetX(0);
        }
      }
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isOpen, scale, hasMultiple, goNext, goPrev, clampPan]);

  // Wheel Zoom (Ctrl+Wheel pinch on trackpad or wheel over photo) & Trackpad horizontal slide
  const handleWheel = (e) => {
    if (!currentPhoto || isVideoMedia(currentPhoto.imageUrl)) return;
    if (e.ctrlKey || scale > 1.02 || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
      e.preventDefault();
      const zoomStep = e.ctrlKey ? -e.deltaY * 0.012 : -e.deltaY * 0.0025;
      applyZoom(scale + zoomStep, e.clientX, e.clientY);
      return;
    }
    // Trackpad horizontal swipe when at 1x zoom
    if (hasMultiple && Math.abs(e.deltaX) > 30) {
      const now = Date.now();
      if (now - wheelLockRef.current > 360) {
        wheelLockRef.current = now;
        if (e.deltaX > 0) goNext();
        else goPrev();
      }
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const explicitTitle = getExplicitPhotoTitle(currentPhoto, isTelugu);
  const rawCaption = String(
    isTelugu
      ? currentPhoto.captionTe || currentPhoto.captionEn || currentPhoto.caption || ''
      : currentPhoto.captionEn || currentPhoto.captionTe || currentPhoto.caption || ''
  ).trim();
  const explicitCaption =
    currentPhoto.albumDesc && rawCaption === String(currentPhoto.albumDesc).trim()
      ? ''
      : rawCaption;

  const showBottomCaption =
    scale <= 1.05 && Boolean(explicitTitle || explicitCaption || currentPhoto.linkUrl);

  const isVideo = isVideoMedia(currentPhoto.imageUrl);

  return createPortal(
    <div
      className="fixed inset-0 z-[9990] w-screen h-[100dvh] bg-black flex flex-col select-none overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen Photo Gallery Viewer"
      onContextMenu={(e) => {
        if (!isAdmin) e.preventDefault();
      }}
    >
      {/* Floating Translucent Top Controls Bar */}
      <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-6 py-3 sm:py-4 bg-gradient-to-b from-black/75 via-black/35 to-transparent pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-white text-xs font-bold border border-white/15">
            {activeIndex + 1} / {photos.length}
          </span>
          {currentPhoto.albumTitle && (
            <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full bg-black/45 backdrop-blur-md text-[#F4B942] text-xs font-bold border border-white/10 max-w-[220px] truncate">
              {currentPhoto.albumTitle}
            </span>
          )}
          {scale > 1.04 && (
            <button
              type="button"
              onClick={resetZoom}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500 text-[#071B3B] text-xs font-extrabold cursor-pointer shadow-lg"
              title="Reset zoom"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{scale.toFixed(1)}x</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          {!isVideo && (
            <div className="hidden sm:inline-flex items-center rounded-full bg-white/10 backdrop-blur-md border border-white/15 p-0.5">
              <button
                type="button"
                onClick={() => applyZoom(scale - 0.5)}
                disabled={scale <= 1}
                className="p-1.5 rounded-full text-white hover:bg-white/15 disabled:opacity-35 transition cursor-pointer"
                title="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => applyZoom(scale + 0.5)}
                disabled={scale >= 5}
                className="p-1.5 rounded-full text-white hover:bg-white/15 disabled:opacity-35 transition cursor-pointer"
                title="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <span className="w-px h-4 bg-white/20 mx-0.5" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setRotation((r) => (r - 90) % 360)}
                className="p-1.5 rounded-full text-white hover:bg-white/15 transition cursor-pointer"
                title="Rotate left"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="p-1.5 rounded-full text-white hover:bg-white/15 transition cursor-pointer"
                title="Rotate right"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            </div>
          )}

          {onSharePhoto && (
            <button
              type="button"
              onClick={() => onSharePhoto(currentPhoto)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs font-bold border border-white/15 transition cursor-pointer"
              title="Share Link & QR Code"
            >
              <QrCode className="w-4 h-4 text-[#F4B942]" />
              <Share2 className="w-3.5 h-3.5 hidden sm:inline" />
              <span className="hidden sm:inline">Share / QR</span>
            </button>
          )}

          {isAdmin && onDownloadPhoto && (
            <button
              type="button"
              onClick={(e) => onDownloadPhoto(currentPhoto, e)}
              className="p-2 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-white border border-white/15 transition cursor-pointer"
              title="Download Photo (Admin)"
            >
              <Download className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-rose-600 backdrop-blur-md text-white flex items-center justify-center border border-white/20 transition cursor-pointer"
            title="Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Subtle Desktop Prev/Next Hover Controls (touch screens swipe naturally) */}
      {hasMultiple && scale <= 1.04 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            className="hidden md:flex fixed left-4 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-black/35 hover:bg-black/75 text-white/75 hover:text-white items-center justify-center border border-white/15 backdrop-blur-xs transition cursor-pointer"
            title="Previous (←)"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={goNext}
            className="hidden md:flex fixed right-4 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-black/35 hover:bg-black/75 text-white/75 hover:text-white items-center justify-center border border-white/15 backdrop-blur-xs transition cursor-pointer"
            title="Next (→)"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </>
      )}

      {/* Main Full-Viewport Gesture & Media Stage */}
      <div
        ref={stageRef}
        style={{ touchAction: isVideo ? 'auto' : 'none' }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onDoubleClick={(e) => {
          if (isVideo) return;
          if (scale > 1.1) resetZoom();
          else applyZoom(2.5, e.clientX, e.clientY);
        }}
        onWheel={handleWheel}
        className={`relative flex-1 w-full h-full flex items-center justify-center overflow-hidden ${
          scale > 1.04 ? 'cursor-grab active:cursor-grabbing' : hasMultiple && !isVideo ? 'cursor-ew-resize' : 'cursor-default'
        }`}
      >
        <div
          style={{
            transform: `translate3d(${pan.x + dragOffsetX}px, ${pan.y}px, 0) scale(${scale}) rotate(${rotation}deg)`,
            transition: isInteracting ? 'none' : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: 'transform',
          }}
          className="relative w-full h-full flex items-center justify-center"
        >
          {/* Smooth Prev / Current / Next horizontal slide track matching AutoSlidingAlbumCard */}
          {hasMultiple && scale <= 1.04 && rotation % 360 === 0 && (
            <>
              <div
                aria-hidden="true"
                className="w-full h-full flex items-center justify-center shrink-0 pointer-events-none"
                style={{ position: 'absolute', top: 0, bottom: 0, left: '-100%', width: '100%' }}
              >
                {(() => {
                  const prevPhoto = photos[activeIndex === 0 ? photos.length - 1 : activeIndex - 1];
                  if (!prevPhoto || isVideoMedia(prevPhoto.imageUrl)) return null;
                  return (
                    <img
                      src={upgradeToFullHdUrl(prevPhoto.imageUrl, 2560)}
                      alt=""
                      draggable={false}
                      className="w-full h-full max-w-full max-h-full object-contain select-none"
                    />
                  );
                })()}
              </div>
              <div
                aria-hidden="true"
                className="w-full h-full flex items-center justify-center shrink-0 pointer-events-none"
                style={{ position: 'absolute', top: 0, bottom: 0, left: '100%', width: '100%' }}
              >
                {(() => {
                  const nextPhoto = photos[activeIndex === photos.length - 1 ? 0 : activeIndex + 1];
                  if (!nextPhoto || isVideoMedia(nextPhoto.imageUrl)) return null;
                  return (
                    <img
                      src={upgradeToFullHdUrl(nextPhoto.imageUrl, 2560)}
                      alt=""
                      draggable={false}
                      className="w-full h-full max-w-full max-h-full object-contain select-none"
                    />
                  );
                })()}
              </div>
            </>
          )}
          {isVideo ? (
            <video
              key={currentPhoto.id || activeIndex}
              src={currentPhoto.imageUrl}
              controls
              controlsList={!isAdmin ? 'nodownload' : undefined}
              disablePictureInPicture={!isAdmin}
              autoPlay
              playsInline
              className="w-full h-full max-w-full max-h-full object-contain"
            />
          ) : (
            <img
              key={currentPhoto.id || activeIndex}
              src={upgradeToFullHdUrl(currentPhoto.imageUrl, 2560)}
              alt={explicitTitle || 'Gallery Photo'}
              draggable={false}
              className="w-full h-full max-w-full max-h-full object-contain pointer-events-none select-none transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={
                !isInteracting && slideDir !== 0
                  ? { animation: slideDir === 1 ? 'sniLightboxSlideFromRight 460ms cubic-bezier(0.22, 1, 0.36, 1)' : 'sniLightboxSlideFromLeft 460ms cubic-bezier(0.22, 1, 0.36, 1)' }
                  : undefined
              }
            />
          )}
        </div>
        <style>{`
          @keyframes sniLightboxSlideFromRight {
            0% { transform: translate3d(28%, 0, 0); opacity: 0.72; }
            100% { transform: translate3d(0, 0, 0); opacity: 1; }
          }
          @keyframes sniLightboxSlideFromLeft {
            0% { transform: translate3d(-28%, 0, 0); opacity: 0.72; }
            100% { transform: translate3d(0, 0, 0); opacity: 1; }
          }
        `}</style>

        {/* Protective transparent surface blocking long-press save / drag / right-click on the image */}
        {!isVideo && !isAdmin && (
          <div
            className="absolute inset-0 z-10 pointer-events-none"
            aria-hidden="true"
          />
        )}
      </div>

      {/* Swipe Hint Dots on bottom when multiple photos & no bottom caption */}
      {hasMultiple && scale <= 1.05 && !showBottomCaption && (
        <div className="absolute bottom-4 inset-x-0 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/40 backdrop-blur-md border border-white/10">
            {photos.slice(Math.max(0, activeIndex - 4), Math.min(photos.length, activeIndex + 5)).map((p, idx) => {
              const realIdx = Math.max(0, activeIndex - 4) + idx;
              return (
                <span
                  key={p.id || realIdx}
                  className={`rounded-full transition-all ${
                    realIdx === activeIndex ? 'w-5 h-1.5 bg-[#F4B942]' : 'w-1.5 h-1.5 bg-white/40'
                  }`}
                />
              );
            })}
          </div>
          <span className="text-[10px] font-medium text-white/55 tracking-wide">
            Swipe to slide • Pinch or double-tap to zoom
          </span>
        </div>
      )}

      {/* Optional Explicit Title & Caption Footer (ONLY shown when user explicitly gave a title/caption) */}
      {showBottomCaption && (
        <div className="absolute bottom-0 inset-x-0 z-30 px-4 sm:px-8 py-4 sm:py-5 bg-gradient-to-t from-black/85 via-black/55 to-transparent text-white flex flex-col sm:flex-row sm:items-end justify-between gap-3 pointer-events-none">
          <div className="space-y-1 max-w-3xl pointer-events-auto">
            {explicitTitle && (
              <h3 className={`text-base sm:text-xl font-bold text-white drop-shadow ${isTelugu ? 'font-telugu' : ''}`}>
                {explicitTitle}
              </h3>
            )}
            {explicitCaption && (
              <p className={`text-xs sm:text-sm text-white/80 line-clamp-2 ${isTelugu ? 'font-telugu' : ''}`}>
                {explicitCaption}
              </p>
            )}
          </div>
          {currentPhoto.linkUrl && (
            <a
              href={currentPhoto.linkUrl}
              target="_blank"
              rel="noreferrer"
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs font-bold border border-white/20 shrink-0 self-start sm:self-end"
            >
              <span>Open Link</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}
    </div>,
    document.body
  );
}
