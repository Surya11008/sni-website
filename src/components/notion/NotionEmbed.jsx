import { useState, useEffect, useRef } from 'react';
import {
  Music,
  FileText,
  Globe,
  ExternalLink,
  Maximize2,
  Minimize2,
  RotateCw,
  Download,
} from 'lucide-react';

/**
 * Helper to identify embed type and clean URLs
 */
// eslint-disable-next-line react-refresh/only-export-components
export function getEmbedInfo(url = '') {
  if (!url) return { type: 'unknown', url: '' };

  const trimmed = url.trim();

  // 1. YouTube (watch, youtu.be, embed, shorts, live)
  const ytMatch = trimmed.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([\w-]{11})/
  );
  if (ytMatch) {
    return {
      type: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}`,
      id: ytMatch[1],
      isShort: /youtube\.com\/shorts\//.test(trimmed),
      rawUrl: trimmed,
      thumbnail: `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`,
    };
  }

  // 2. Vimeo
  const vimeoMatch = trimmed.match(
    /vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)/
  );
  if (vimeoMatch) {
    return {
      type: 'vimeo',
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[3]}`,
      id: vimeoMatch[3],
      rawUrl: trimmed,
    };
  }

  // 2b. Direct Image / Data Image
  if (trimmed.startsWith('data:image/') || /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?.*)?$/i.test(trimmed)) {
    return {
      type: 'image',
      embedUrl: trimmed,
      rawUrl: trimmed,
    };
  }

  // 2c. Direct Video File / Data Video / Drive Video tagged by SNI uploader
  if (
    trimmed.startsWith('data:video/') ||
    /[?&]sni_type=video\b/i.test(trimmed) ||
    /\.(mp4|webm|ogg|mov|m4v|mkv|avi)(\?.*)?$/i.test(trimmed)
  ) {
    const driveVideoMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (driveVideoMatch) {
      return {
        type: 'pdf',
        embedUrl: `https://drive.google.com/file/d/${driveVideoMatch[1]}/preview`,
        rawUrl: trimmed,
      };
    }
    return {
      type: 'video-file',
      embedUrl: trimmed,
      rawUrl: trimmed,
    };
  }

  // 3. Spotify
  if (trimmed.includes('open.spotify.com/')) {
    const spotifyPath = trimmed.split('open.spotify.com/')[1];
    return {
      type: 'spotify',
      embedUrl: `https://open.spotify.com/embed/${spotifyPath}`,
    };
  }

  // 4. Google Drive / Docs / Sheets / Slides / Forms
  if (trimmed.includes('drive.google.com/file/d/')) {
    const fileId = trimmed.match(/file\/d\/([a-zA-Z0-9_-]+)/)?.[1];
    if (fileId) {
      if (/[?&]sni_type=audio\b/i.test(trimmed)) {
        return {
          type: 'audio',
          embedUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
          rawUrl: trimmed,
        };
      }
      return {
        type: 'pdf',
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        rawUrl: trimmed,
      };
    }
  }

  if (trimmed.includes('docs.google.com/')) {
    return {
      type: 'google-doc',
      embedUrl: trimmed.replace(/\/edit.*$/, '/preview'),
      rawUrl: trimmed,
    };
  }

  // 5. Direct Audio (mp3, wav, ogg, m4a, data:audio)
  if (trimmed.startsWith('data:audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|opus|wma)(\?.*)?$/i.test(trimmed)) {
    return {
      type: 'audio',
      embedUrl: trimmed,
    };
  }

  // 6. Direct PDF / Data PDF
  if (trimmed.startsWith('data:application/pdf') || /\.pdf(\?.*)?$/i.test(trimmed)) {
    return {
      type: 'pdf',
      embedUrl: trimmed,
      rawUrl: trimmed,
    };
  }

  // 7. General Webpage / Form / Live App
  return {
    type: 'webpage',
    embedUrl: trimmed.startsWith('http') ? trimmed : `https://${trimmed}`,
    rawUrl: trimmed,
  };
}

/**
 * NotionEmbed
 * Embeds Videos, Audio, PDFs, and Live Web applications in true Notion interactive frames.
 */
export default function NotionEmbed({
  url = '',
  title = 'Embedded Content',
  height = 450,
  aspectRatio: propAspectRatio = '',
  customWidth = '',
  align = 'center',
  allowFullscreen = true,
  className = '',
}) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [detectedRatioState, setDetectedRatioState] = useState({ url: '', ratio: '' });
  const containerRef = useRef(null);
  const heightStorageKey = url ? `sni_embed_h_${url.slice(0, 120)}` : '';
  const widthStorageKey = url ? `sni_embed_w_${url.slice(0, 120)}` : '';
  const [customHeight, setCustomHeight] = useState(() => {
    try {
      if (!heightStorageKey || typeof window === 'undefined') return null;
      const saved = Number(window.localStorage.getItem(heightStorageKey));
      return Number.isFinite(saved) && saved >= 200 ? saved : null;
    } catch {
      return null;
    }
  });
  const [resizedWidth, setResizedWidth] = useState(() => {
    try {
      if (!widthStorageKey || typeof window === 'undefined') return null;
      const saved = Number(window.localStorage.getItem(widthStorageKey));
      return Number.isFinite(saved) && saved >= 240 ? saved : null;
    } catch {
      return null;
    }
  });
  const [resizeMode, setResizeMode] = useState(null); // 'v' | 'h' | 'both' | null
  const isResizing = resizeMode !== null;
  const activeHeight = customHeight || height;

  const startResize = (mode) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const rect = containerRef.current?.getBoundingClientRect();
    const startW = resizedWidth || Math.round(rect?.width || 720);
    const startH = activeHeight;
    setResizeMode(mode);

    const onMove = (ev) => {
      if (mode === 'v' || mode === 'both') {
        const deltaY = ev.clientY - startY;
        const nextH = Math.max(200, Math.round(startH + deltaY));
        setCustomHeight(nextH);
        try {
          if (heightStorageKey) window.localStorage.setItem(heightStorageKey, String(nextH));
        } catch {
          // ignore quota errors
        }
      }
      if (mode === 'h' || mode === 'both') {
        const deltaX = ev.clientX - startX;
        const multiplier = mode === 'h' ? 2 : 2;
        const nextW = Math.max(240, Math.round(startW + deltaX * multiplier));
        setResizedWidth(nextW);
        try {
          if (widthStorageKey) window.localStorage.setItem(widthStorageKey, String(nextW));
        } catch {
          // ignore quota errors
        }
      }
    };

    const onUp = () => {
      setResizeMode(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const resetEmbedSize = () => {
    setCustomHeight(null);
    setResizedWidth(null);
    try {
      if (heightStorageKey) window.localStorage.removeItem(heightStorageKey);
      if (widthStorageKey) window.localStorage.removeItem(widthStorageKey);
    } catch {
      // ignore
    }
  };

  const sizedStyle = customWidth ? { width: customWidth, maxWidth: '100%' } : undefined;
  const frameBoxStyle = isFullscreen
    ? undefined
    : resizedWidth
    ? {
        width: `${resizedWidth}px`,
        maxWidth: 'none',
        position: 'relative',
        left: '50%',
        transform: 'translateX(-50%)',
      }
    : sizedStyle;

  const renderResizeHandles = () => (
    <>
      {/* Unlimited Right-Edge Horizontal Resize Handle */}
      <div
        onPointerDown={startResize('h')}
        role="separator"
        aria-orientation="vertical"
        title="Drag right/left to resize width (unlimited)"
        className="group absolute top-0 right-0 bottom-4 w-3.5 bg-transparent hover:bg-amber-400/20 flex items-center justify-center cursor-ew-resize select-none touch-none transition z-20"
      >
        <span className="h-14 w-1 rounded-full bg-slate-300/80 group-hover:bg-[#C59B27] transition" />
      </div>

      {/* Bottom Vertical + Bottom-Right Corner Resize Bar */}
      <div className="relative flex items-center w-full h-5 bg-slate-100 border-t border-slate-200 select-none">
        <div
          onPointerDown={startResize('v')}
          role="separator"
          aria-orientation="horizontal"
          title="Drag down/up to resize height (unlimited)"
          className="group flex-1 h-full hover:bg-amber-50 flex items-center justify-center cursor-ns-resize touch-none transition"
        >
          <span className="w-14 h-1 rounded-full bg-slate-300 group-hover:bg-[#C59B27] transition" />
          {(isResizing || customHeight || resizedWidth) && (
            <button
              type="button"
              onPointerDown={(ev) => ev.stopPropagation()}
              onClick={resetEmbedSize}
              title="Click to reset embed size"
              className="ml-2 px-1.5 py-0.5 rounded bg-white/90 border border-slate-200 text-[10px] font-bold text-[#0F294A] tabular-nums hover:border-[#C59B27] cursor-pointer"
            >
              {resizedWidth ? `${resizedWidth}w` : '100%'} × {activeHeight}h
              {!isResizing && ' · reset'}
            </button>
          )}
        </div>
        <div
          onPointerDown={startResize('both')}
          role="separator"
          aria-label="Drag corner to resize width and height"
          title="Drag corner to resize both width & height"
          className="group w-7 h-full flex items-center justify-center cursor-nwse-resize touch-none hover:bg-amber-100 border-l border-slate-200 transition shrink-0"
        >
          <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-slate-400 group-hover:border-[#C59B27] rounded-br-[2px]" />
        </div>
      </div>
    </>
  );
  const detectedRatio = detectedRatioState.url === url ? detectedRatioState.ratio : '';
  const alignClass =
    align === 'left' ? 'mr-auto ml-0' : align === 'right' ? 'ml-auto mr-0' : 'mx-auto';

  const info = url ? getEmbedInfo(url) : { type: 'unknown', url: '' };

  useEffect(() => {
    if (!url || propAspectRatio) return;
    if (info.type !== 'youtube' && info.type !== 'vimeo') return;

    const controller = new AbortController();
    fetch(`https://noembed.com/embed?url=${encodeURIComponent(info.rawUrl || url)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.width && data?.height && Number(data.width) > 0 && Number(data.height) > 0) {
          setDetectedRatioState({
            url,
            ratio: `${Number(data.width)} / ${Number(data.height)}`,
          });
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [url, propAspectRatio, info.type, info.rawUrl]);

  if (!url) return null;

  // 1. Image Embed (Preserve exact natural dimensions unless customWidth set)
  if (info.type === 'image') {
    return (
      <figure
        style={sizedStyle}
        className={`my-5 ${customWidth ? 'max-w-full' : 'w-fit max-w-full'} ${alignClass} rounded-xl overflow-hidden border border-slate-200/80 ${className}`}
      >
        <img
          src={info.embedUrl}
          alt={title || 'Embedded Image'}
          className={`${customWidth ? 'w-full' : 'w-auto'} max-w-full h-auto block mx-auto`}
          loading="lazy"
        />
      </figure>
    );
  }

  // 1b. Direct Video File Player (Preserve native video dimensions unless customWidth set)
  if (info.type === 'video-file') {
    return (
      <div
        style={sizedStyle}
        className={`my-5 ${customWidth ? 'max-w-full' : 'w-fit max-w-full'} ${alignClass} rounded-2xl overflow-hidden border border-slate-200/90 bg-black shadow-md ${className}`}
      >
        <video
          src={info.embedUrl}
          controls
          playsInline
          className={`${customWidth ? 'w-full' : 'w-auto'} max-w-full max-h-[85vh] h-auto block mx-auto`}
        />
      </div>
    );
  }

  // 1c. YouTube & Vimeo Video Embed (Preserve true video aspect ratio)
  if (info.type === 'youtube' || info.type === 'vimeo') {
    const activeRatio = propAspectRatio || detectedRatio || (info.isShort ? '9 / 16' : '16 / 9');
    const isPortraitVideo = (() => {
      const parts = activeRatio.split('/').map((n) => parseFloat(n.trim()));
      return parts.length === 2 && parts[0] > 0 && parts[1] > parts[0];
    })();

    return (
      <div
        style={sizedStyle}
        className={`my-5 rounded-2xl overflow-hidden border border-slate-200/90 bg-black shadow-md ${alignClass} ${
          customWidth
            ? 'max-w-full'
            : isPortraitVideo
              ? 'max-w-[400px] w-full'
              : 'w-full'
        } ${className}`}
      >
        <div className="w-full" style={{ aspectRatio: activeRatio }}>
          <iframe
            key={reloadKey}
            src={info.embedUrl}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full block border-0"
          />
        </div>
      </div>
    );
  }

  // 2. Audio Embed
  if (info.type === 'audio') {
    return (
      <div style={sizedStyle} className={`my-4 p-4 rounded-2xl bg-gradient-to-r from-[#071B3B] to-[#0F294A] text-white border border-[#1A3860] shadow-md space-y-2.5 ${alignClass} ${className}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-400/20 text-[#F4B942] flex items-center justify-center">
              <Music className="w-3.5 h-3.5" />
            </div>
            <div>
              <h4 className="text-xs font-bold">{title || 'Audio Player'}</h4>
              <p className="text-[10px] text-slate-300">Attached audio playback</p>
            </div>
          </div>
          <a
            href={url}
            download
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
            title="Download Audio"
          >
            <Download className="w-3.5 h-3.5" />
          </a>
        </div>
        <audio controls className="w-full h-9 rounded-lg outline-none" src={info.embedUrl} preload="metadata">
          Your browser does not support the audio element.
        </audio>
      </div>
    );
  }

  // 3. Spotify Embed
  if (info.type === 'spotify') {
    return (
      <div style={sizedStyle} className={`my-4 rounded-2xl overflow-hidden shadow-md border border-slate-200 ${alignClass} ${className}`}>
        <iframe
          src={info.embedUrl}
          width="100%"
          height="152"
          frameBorder="0"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          className="w-full"
        />
      </div>
    );
  }

  // 4. PDF or Google Doc Embed
  if (info.type === 'pdf' || info.type === 'google-doc') {
    return (
      <div
        ref={containerRef}
        style={frameBoxStyle}
        className={`relative my-4 rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-md ${
          resizedWidth ? '' : alignClass
        } ${isFullscreen ? 'fixed inset-4 z-50 flex flex-col' : ''} ${className}`}
      >
        {/* Frame Toolbar */}
        <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-slate-700 font-bold">
            <FileText className="w-4 h-4 text-rose-500" />
            <span className="truncate max-w-xs sm:max-w-md">{title || 'Document Preview'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition"
              title="Reload frame"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            {allowFullscreen && (
              <button
                type="button"
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition"
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            )}
            <a
              href={info.rawUrl || url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-slate-200/60 transition"
              title="Open document in new tab"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Embedded Viewer */}
        <div
          className={`w-full ${isFullscreen ? 'flex-1' : ''}`}
          style={{ height: isFullscreen ? '100%' : `${activeHeight}px` }}
        >
          <iframe
            key={reloadKey}
            src={info.embedUrl}
            title={title}
            className="w-full h-full border-0"
            style={isResizing ? { pointerEvents: 'none' } : undefined}
            allowFullScreen
          />
        </div>
        {!isFullscreen && renderResizeHandles()}
      </div>
    );
  }

  // 5. Interactive Live Website / App / Form Embed
  return (
    <div
      ref={containerRef}
      style={frameBoxStyle}
      className={`relative my-4 rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-md ${
        resizedWidth ? '' : alignClass
      } ${isFullscreen ? 'fixed inset-4 z-50 flex flex-col' : ''} ${className}`}
    >
      {/* Frame Toolbar */}
      <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 text-slate-700 font-bold truncate">
          <Globe className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="truncate max-w-xs sm:max-w-md">{title || url}</span>
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200 hidden sm:inline">
            Interactive Embed
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition"
            title="Reload frame"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          {allowFullscreen && (
            <button
              type="button"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          )}
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-slate-200/60 transition"
            title="Open in new tab"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Embedded Iframe */}
      <div
        className={`w-full ${isFullscreen ? 'flex-1' : ''}`}
        style={
          isFullscreen
            ? { height: '100%' }
            : customHeight
            ? { height: `${customHeight}px` }
            : propAspectRatio
            ? { aspectRatio: propAspectRatio }
            : { height: `${activeHeight}px` }
        }
      >
        <iframe
          key={reloadKey}
          src={info.embedUrl}
          title={title}
          className="w-full h-full border-0"
          style={isResizing ? { pointerEvents: 'none' } : undefined}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation"
          allowFullScreen
        />
      </div>
      {!isFullscreen && renderResizeHandles()}
    </div>
  );
}
