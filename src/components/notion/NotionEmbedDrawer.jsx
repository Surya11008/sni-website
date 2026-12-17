import { useState } from 'react';
import {
  X,
  Link as LinkIcon,
  Play,
  Image as ImageIcon,
  FileText,
  Globe,
  Sparkles,
  Check,
  Upload,
} from 'lucide-react';
import { getEmbedInfo } from './NotionEmbed';
import NotionLinkPreview from './NotionLinkPreview';
import NotionEmbed from './NotionEmbed';
import { uploadToSniDriveOrFallback } from '../../utils/googleDriveUpload';

function readAndCompressImage(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (!dataUrl || typeof dataUrl !== 'string' || file.type === 'image/svg+xml' || dataUrl.length < 450000) {
        resolve(dataUrl);
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        const maxW = 1280;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export default function NotionEmbedDrawer({
  isOpen = false,
  onClose,
  onInsert,
}) {
  const [url, setUrl] = useState('');
  const [embedType, setEmbedType] = useState('auto'); // 'auto', 'image', 'bookmark', 'video', 'audio', 'pdf', 'webpage'
  const [previewMode, setPreviewMode] = useState(false);

  if (!isOpen) return null;

  const detectedInfo = getEmbedInfo(url);
  const mappedDetectedType =
    detectedInfo.type === 'youtube' || detectedInfo.type === 'vimeo' || detectedInfo.type === 'video-file'
      ? 'video'
      : detectedInfo.type;
  const activeType = embedType === 'auto' ? mappedDetectedType : embedType;

  const handleImageFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await readAndCompressImage(file);
    if (compressed) {
      const uploaded = await uploadToSniDriveOrFallback(compressed, {
        fileName: file.name ? file.name.replace(/\.[^/.]+$/, '.jpg') : `embed_${Date.now()}.jpg`,
        mimeType: 'image/jpeg',
        subFolder: 'Embeds',
        fallbackDataUrl: compressed,
      });
      setUrl(uploaded.url);
      setEmbedType('image');
      setPreviewMode(true);
    }
    e.target.value = '';
  };

  const handleApply = (e) => {
    e.preventDefault();
    if (!url.trim()) return;

    if (onInsert) {
      onInsert({
        url: url.trim(),
        type: activeType,
        embedUrl: detectedInfo.embedUrl || url.trim(),
      });
    }

    setUrl('');
    setEmbedType('auto');
    setPreviewMode(false);
    if (onClose) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl p-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-[#C59B27] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#071B3B]">
                Embed or Link Preview
              </h3>
              <p className="text-xs text-slate-400">
                Paste any web link, video, audio, or document
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-600">
              URL / Web Address
            </label>
            <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-[#071B3B] text-[11px] font-semibold cursor-pointer transition border border-slate-200">
              <Upload className="w-3 h-3 text-[#C59B27]" />
              <span>Upload Image</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageFileUpload}
                className="hidden"
              />
            </label>
          </div>
          <div className="relative">
            <input
              type="url"
              value={url.startsWith('data:image/') ? 'Uploaded Image Ready' : url}
              onChange={(e) => {
                setUrl(e.target.value);
                setPreviewMode(Boolean(e.target.value.trim()));
              }}
              placeholder="Paste Image URL, YouTube/Video link, or any website link..."
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59B27] focus:border-transparent"
              autoFocus
            />
            <LinkIcon className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          </div>
        </div>

        {/* Type Selector Pills */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Format as
          </span>
          <div className="grid grid-cols-3 gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setEmbedType('auto')}
              className={`p-2 rounded-xl border font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                embedType === 'auto'
                  ? 'bg-amber-50 text-[#071B3B] border-[#C59B27] shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C59B27]" />
              <span>Auto Detect</span>
            </button>

            <button
              type="button"
              onClick={() => setEmbedType('image')}
              className={`p-2 rounded-xl border font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                embedType === 'image'
                  ? 'bg-amber-50 text-[#071B3B] border-[#C59B27] shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Image</span>
            </button>

            <button
              type="button"
              onClick={() => setEmbedType('video')}
              className={`p-2 rounded-xl border font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                embedType === 'video'
                  ? 'bg-amber-50 text-[#071B3B] border-[#C59B27] shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>Video</span>
            </button>

            <button
              type="button"
              onClick={() => setEmbedType('bookmark')}
              className={`p-2 rounded-xl border font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                embedType === 'bookmark'
                  ? 'bg-amber-50 text-[#071B3B] border-[#C59B27] shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span>Bookmark</span>
            </button>

            <button
              type="button"
              onClick={() => setEmbedType('webpage')}
              className={`p-2 rounded-xl border font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                embedType === 'webpage'
                  ? 'bg-amber-50 text-[#071B3B] border-[#C59B27] shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Link Embed</span>
            </button>

            <button
              type="button"
              onClick={() => setEmbedType('pdf')}
              className={`p-2 rounded-xl border font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                embedType === 'pdf'
                  ? 'bg-amber-50 text-[#071B3B] border-[#C59B27] shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>PDF / Audio</span>
            </button>
          </div>
        </div>

        {/* Live Preview Box */}
        {previewMode && url.trim() && (
          <div className="space-y-1.5 max-h-48 overflow-y-auto rounded-2xl bg-slate-50 p-2.5 border border-slate-200">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Live Preview
            </span>
            {activeType === 'bookmark' ? (
              <NotionLinkPreview url={url} />
            ) : (
              <NotionEmbed url={url} height={180} />
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-bold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={!url.trim()}
            className="px-5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#071B3B] text-[#F4B942] text-xs font-bold flex items-center gap-1.5 shadow-md disabled:opacity-50 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Insert</span>
          </button>
        </div>
      </div>
    </div>
  );
}
