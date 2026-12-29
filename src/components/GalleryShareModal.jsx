import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  X,
  Copy,
  Check,
  QrCode,
  Download,
  ExternalLink,
  Share2,
  FolderOpen,
  Image as ImageIcon,
} from 'lucide-react';
import {
  buildGalleryShareUrl,
  getExplicitPhotoTitle,
  loadGalleryShareManifest,
} from '../utils/galleryHelpers';

export default function GalleryShareModal({ open, onClose, shareItem, isTelugu = false }) {
  const [manifest, setManifest] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    loadGalleryShareManifest().then((m) => {
      if (m) setManifest(m);
    });
  }, [open]);

  const isAlbum = shareItem?.type === 'album';
  const album = isAlbum ? shareItem?.album : null;
  const photo = !isAlbum ? shareItem?.photo : null;
  const targetPage = shareItem?.targetPage || 'home';

  const shareUrl = open
    ? buildGalleryShareUrl({
        type: isAlbum ? 'album' : 'photo',
        albumId: isAlbum ? album?.id : photo?.albumId || photo?.albumTitle || '',
        photoId: photo?.id || '',
        targetPage,
        manifest,
      })
    : '';

  const itemTitle = isAlbum
    ? album?.title || 'SNI Event Album'
    : getExplicitPhotoTitle(photo, isTelugu) ||
      (photo?.albumTitle ? `${photo.albumTitle} • SNI Gallery` : 'SNI Visual Gallery Photo');

  const itemSubtitle = isAlbum
    ? `${album?.photos?.length || 0} Photos${album?.date ? ` • ${album.date}` : ''}`
    : photo?.albumTitle
    ? `Album: ${photo.albumTitle}`
    : 'SNI Official Visual Gallery';

  const previewImg = isAlbum
    ? album?.coverPhoto || album?.photos?.[0]?.imageUrl || ''
    : photo?.imageUrl || '';

  const activeQrDataUrl = open && shareUrl ? qrDataUrl : '';

  useEffect(() => {
    if (!open || !shareUrl) {
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 520,
      margin: 2,
      color: {
        dark: '#0F294A',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [open, shareUrl]);

  if (!open || !shareItem || typeof document === 'undefined') return null;

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const inp = document.createElement('input');
      inp.value = shareUrl;
      document.body.appendChild(inp);
      inp.select();
      document.execCommand('copy');
      document.body.removeChild(inp);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleWhatsAppShare = () => {
    if (!shareUrl) return;
    const text = `👑 ${itemTitle}\n${itemSubtitle}\n${shareUrl}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadQr = () => {
    if (!activeQrDataUrl) return;
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 780;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // White card background with navy & gold header
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#0F294A';
    ctx.fillRect(0, 0, canvas.width, 118);

    ctx.fillStyle = '#F4B942';
    ctx.fillRect(0, 118, canvas.width, 6);

    ctx.fillStyle = '#F4B942';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SNI VISUAL GALLERY', canvas.width / 2, 46);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 28px sans-serif';
    const trimmedTitle = itemTitle.length > 34 ? itemTitle.slice(0, 31) + '...' : itemTitle;
    ctx.fillText(trimmedTitle, canvas.width / 2, 88);

    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.drawImage(qrImg, 90, 155, 460, 460);
      ctx.fillStyle = '#475569';
      ctx.font = '600 18px sans-serif';
      ctx.fillText(itemSubtitle, canvas.width / 2, 665);

      ctx.fillStyle = '#0F294A';
      ctx.font = '700 16px sans-serif';
      ctx.fillText('Scan QR Code to Open in Fullscreen Gallery', canvas.width / 2, 710);

      const safeName = itemTitle.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'sni_gallery';
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `${safeName}_QR.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };
    qrImg.src = activeQrDataUrl;
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9995] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gallery-share-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#071B3B] to-[#0F294A] px-5 py-4 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5 text-[#F4B942]" />
            </div>
            <div className="min-w-0">
              <h3 id="gallery-share-modal-title" className="text-sm font-extrabold tracking-tight truncate">
                {isAlbum ? 'Share Event Album & QR' : 'Share Photo Link & QR'}
              </h3>
              <p className="text-[11px] text-amber-200/85 truncate">{itemSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Item Preview Card */}
          <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="w-16 h-12 rounded-xl overflow-hidden bg-slate-200 shrink-0 flex items-center justify-center">
              {previewImg ? (
                <img src={previewImg} alt="" className="w-full h-full object-cover" draggable={false} />
              ) : isAlbum ? (
                <FolderOpen className="w-6 h-6 text-[#9A6B16]" />
              ) : (
                <ImageIcon className="w-6 h-6 text-[#9A6B16]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-[#0F294A] truncate">{itemTitle}</p>
              <p className="text-[11px] text-slate-500 truncate">{itemSubtitle}</p>
            </div>
          </div>

          {/* QR Code Showcase */}
          <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-white border-2 border-amber-200/70 shadow-xs">
            {activeQrDataUrl ? (
              <img
                src={activeQrDataUrl}
                alt="Gallery Share QR Code"
                className="w-48 h-48 sm:w-52 sm:h-52 rounded-xl"
              />
            ) : (
              <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">
                Generating QR Code...
              </div>
            )}
            <span className="mt-2 text-[11px] font-bold text-slate-500">
              Scan to open directly in SNI Gallery
            </span>
          </div>

          {/* Copyable Link Box */}
          <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-slate-100 border border-slate-200">
            <input
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.target.select()}
              className="flex-1 bg-transparent px-2.5 py-1.5 text-[11px] font-mono text-slate-700 outline-none min-w-0"
            />
            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#0F294A] hover:bg-[#173B6B] text-white'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy Link'}</span>
            </button>
          </div>

          {/* Quick Share Actions */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer shadow-xs"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadQr}
              disabled={!activeQrDataUrl}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#92400E] border border-amber-200 text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save QR</span>
            </button>
            <a
              href={shareUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open</span>
            </a>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
