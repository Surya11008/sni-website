import React, { useState, useEffect } from 'react';
import {
  Music,
  FileText,
  Globe,
  ExternalLink,
  Maximize2,
  Minimize2,
  RotateCw,
  Download,
  Copy,
  Check,
} from 'lucide-react';

export interface EmbedInfo {
  type:
    | 'unknown'
    | 'youtube'
    | 'vimeo'
    | 'image'
    | 'video-file'
    | 'spotify'
    | 'pdf'
    | 'google-doc'
    | 'audio'
    | 'webpage';
  embedUrl?: string;
  rawUrl?: string;
  id?: string;
  isShort?: boolean;
  thumbnail?: string;
  url?: string;
}

export function getEmbedInfo(url = ''): EmbedInfo {
  if (!url) return { type: 'unknown', url: '' };
  const trimmed = url.trim();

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

  if (trimmed.startsWith('data:image/') || /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?.*)?$/i.test(trimmed)) {
    return { type: 'image', embedUrl: trimmed, rawUrl: trimmed };
  }

  if (trimmed.startsWith('data:video/') || /\.(mp4|webm|ogg|mov|m4v|mkv|avi)(\?.*)?$/i.test(trimmed)) {
    return { type: 'video-file', embedUrl: trimmed, rawUrl: trimmed };
  }

  if (trimmed.includes('open.spotify.com/')) {
    const spotifyPath = trimmed.split('open.spotify.com/')[1];
    return { type: 'spotify', embedUrl: `https://open.spotify.com/embed/${spotifyPath}` };
  }

  if (trimmed.includes('drive.google.com/file/d/')) {
    const fileId = trimmed.match(/file\/d\/([a-zA-Z0-9_-]+)/)?.[1];
    if (fileId) {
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

  if (/\.(mp3|wav|ogg|m4a|aac)(\?.*)?$/i.test(trimmed)) {
    return { type: 'audio', embedUrl: trimmed };
  }

  if (/\.pdf(\?.*)?$/i.test(trimmed)) {
    return { type: 'pdf', embedUrl: trimmed, rawUrl: trimmed };
  }

  return {
    type: 'webpage',
    embedUrl: trimmed.startsWith('http') ? trimmed : `https://${trimmed}`,
    rawUrl: trimmed,
  };
}

interface MediaEmbedProps {
  url?: string;
  title?: string;
  height?: number;
  aspectRatio?: string;
  customWidth?: string;
  align?: 'left' | 'center' | 'right';
  allowFullscreen?: boolean;
  className?: string;
}

export const MediaEmbed: React.FC<MediaEmbedProps> = ({
  url = '',
  title = 'Embedded Content',
  height = 450,
  aspectRatio: propAspectRatio = '',
  customWidth = '',
  align = 'center',
  allowFullscreen = true,
  className = '',
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [detectedRatioState, setDetectedRatioState] = useState({ url: '', ratio: '' });
  const detectedRatio = detectedRatioState.url === url ? detectedRatioState.ratio : '';
  const sizedStyle = customWidth ? { width: customWidth, maxWidth: '100%' } : undefined;
  const alignClass =
    align === 'left' ? 'mr-auto ml-0' : align === 'right' ? 'ml-auto mr-0' : 'mx-auto';

  const info = url ? getEmbedInfo(url) : { type: 'unknown' as const, url: '' };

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

  if (info.type === 'image') {
    return (
      <figure
        style={sizedStyle}
        className={`my-4 ${customWidth ? 'max-w-full' : 'w-fit max-w-full'} ${alignClass} rounded-xl overflow-hidden border border-[#e9e9e7] dark:border-[#2f2f2f] ${className}`}
      >
        <img
          src={info.embedUrl}
          alt={title}
          className={`${customWidth ? 'w-full' : 'w-auto'} max-w-full h-auto block mx-auto`}
          loading="lazy"
        />
      </figure>
    );
  }

  if (info.type === 'video-file') {
    return (
      <div
        style={sizedStyle}
        className={`my-4 ${customWidth ? 'max-w-full' : 'w-fit max-w-full'} ${alignClass} rounded-xl overflow-hidden border border-[#e9e9e7] dark:border-[#2f2f2f] bg-black ${className}`}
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

  if (info.type === 'youtube' || info.type === 'vimeo') {
    const activeRatio = propAspectRatio || detectedRatio || (info.isShort ? '9 / 16' : '16 / 9');
    const parts = activeRatio.split('/').map((n) => parseFloat(n.trim()));
    const isPortraitVideo = parts.length === 2 && parts[0] > 0 && parts[1] > parts[0];

    return (
      <div
        style={sizedStyle}
        className={`my-4 rounded-xl overflow-hidden border border-[#e9e9e7] dark:border-[#2f2f2f] bg-black ${alignClass} ${
          customWidth ? 'max-w-full' : isPortraitVideo ? 'max-w-[400px] w-full' : 'w-full'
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

  if (info.type === 'audio') {
    return (
      <div
        style={sizedStyle}
        className={`my-4 p-4 rounded-xl bg-neutral-900 text-white border border-neutral-800 space-y-2.5 ${alignClass} ${className}`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Music className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-semibold">{title || 'Audio Player'}</span>
          </div>
          <a href={url} download className="p-1 text-neutral-300 hover:text-white" title="Download">
            <Download className="w-3.5 h-3.5" />
          </a>
        </div>
        <audio controls className="w-full h-9 rounded-lg" src={info.embedUrl} preload="metadata" />
      </div>
    );
  }

  if (info.type === 'spotify') {
    return (
      <div
        style={sizedStyle}
        className={`my-4 rounded-xl overflow-hidden border border-[#e9e9e7] dark:border-[#2f2f2f] ${alignClass} ${className}`}
      >
        <iframe
          src={info.embedUrl}
          width="100%"
          height="152"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          className="w-full border-0"
        />
      </div>
    );
  }

  if (info.type === 'pdf' || info.type === 'google-doc') {
    return (
      <div
        style={isFullscreen ? undefined : sizedStyle}
        className={`my-4 rounded-xl border border-[#e9e9e7] dark:border-[#2f2f2f] bg-white dark:bg-[#202020] overflow-hidden ${alignClass} ${
          isFullscreen ? 'fixed inset-4 z-50 flex flex-col' : ''
        } ${className}`}
      >
        <div className="px-3 py-2 bg-[#f7f6f3] dark:bg-[#252525] border-b border-[#e9e9e7] dark:border-[#2f2f2f] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 font-medium truncate">
            <FileText className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span className="truncate">{title || 'Document Preview'}</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
              title="Reload"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            {allowFullscreen && (
              <button
                type="button"
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>
        <iframe
          key={reloadKey}
          src={info.embedUrl}
          title={title}
          style={{ height: isFullscreen ? '100%' : `${height}px` }}
          className="w-full border-0"
        />
      </div>
    );
  }

  return (
    <div
      style={isFullscreen ? undefined : sizedStyle}
      className={`my-4 rounded-xl border border-[#e9e9e7] dark:border-[#2f2f2f] bg-white dark:bg-[#202020] overflow-hidden ${alignClass} ${
        isFullscreen ? 'fixed inset-4 z-50 flex flex-col' : ''
      } ${className}`}
    >
      <div className="px-3 py-2 bg-[#f7f6f3] dark:bg-[#252525] border-b border-[#e9e9e7] dark:border-[#2f2f2f] flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 min-w-0 truncate">
          <Globe className="w-3.5 h-3.5 text-blue-500 shrink-0" />
          <span className="truncate font-medium">{info.embedUrl}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
            title="Reload"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <a
            href={info.embedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
            title="Open in new tab"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
      <iframe
        key={reloadKey}
        src={info.embedUrl}
        title={title}
        style={{ height: isFullscreen ? '100%' : `${height}px` }}
        className="w-full border-0 bg-white"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      />
    </div>
  );
};

interface LinkBookmarkCardProps {
  url?: string;
  title?: string;
  description?: string;
  className?: string;
}

export const LinkBookmarkCard: React.FC<LinkBookmarkCardProps> = ({
  url = '',
  title = '',
  description = '',
  className = '',
}) => {
  const [copied, setCopied] = useState(false);
  if (!url) return null;

  let hostname = url;
  try {
    hostname = new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace(/^www\./, '');
  } catch {
    hostname = url;
  }

  const faviconUrl = `https://www.google.com/s2/favicons?domain=${hostname}&sz=32`;
  const href = url.startsWith('http') ? url : `https://${url}`;

  const handleCopy = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`group my-2 block rounded-lg border border-[#e9e9e7] dark:border-[#2f2f2f] bg-white dark:bg-[#202020] hover:bg-[#f7f6f3] dark:hover:bg-[#252525] transition overflow-hidden text-left no-underline ${className}`}
    >
      <div className="p-3.5 flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <img
              src={faviconUrl}
              alt=""
              className="w-4 h-4 rounded-xs shrink-0 object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
            <span className="text-xs font-medium text-[#787774] dark:text-neutral-400 truncate">
              {hostname}
            </span>
          </div>
          <div className="text-sm font-medium text-[#37352f] dark:text-[#ebebeb] truncate group-hover:underline">
            {title || hostname}
          </div>
          <div className="text-xs text-[#9b9a97] truncate">{description || url}</div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded text-[#9b9a97] hover:text-[#37352f] dark:hover:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/10"
            title="Copy URL"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <ExternalLink className="w-3.5 h-3.5 text-[#9b9a97]" />
        </div>
      </div>
    </a>
  );
};
