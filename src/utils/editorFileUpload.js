import { uploadToSniDriveOrFallback } from './googleDriveUpload';
import { validateUploadFile, createRateLimiter } from './security';

const editorUploadLimiter = createRateLimiter({
  key: 'sni_editor_upload_rl',
  maxAttempts: 20,
  windowMs: 60_000,
});

/**
 * Format bytes into a readable string (e.g. "2.4 MB", "145 KB").
 */
export function formatFileSize(bytes = 0) {
  const num = Number(bytes) || 0;
  if (num <= 0) return '';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  if (num < 1024 * 1024 * 1024) return `${(num / (1024 * 1024)).toFixed(1)} MB`;
  return `${(num / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/**
 * Classify any uploaded file into a display/embed category.
 */
export function classifyFile(fileOrMeta = {}) {
  const name = String(fileOrMeta.name || fileOrMeta.fileName || '').toLowerCase();
  const mime = String(fileOrMeta.type || fileOrMeta.mimeType || '').toLowerCase();
  const extMatch = name.match(/\.([a-z0-9]+)$/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : '';

  if (
    mime.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif', 'heic', 'heif', 'ico'].includes(ext)
  ) {
    return { kind: 'image', label: ext ? ext.toUpperCase() : 'IMAGE', icon: '🖼️', color: 'emerald' };
  }
  if (
    mime.startsWith('video/') ||
    ['mp4', 'webm', 'mov', 'm4v', 'mkv', 'avi', 'flv', 'wmv', '3gp', 'ogv'].includes(ext)
  ) {
    return { kind: 'video', label: ext ? ext.toUpperCase() : 'VIDEO', icon: '🎬', color: 'rose' };
  }
  if (
    mime.startsWith('audio/') ||
    ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'wma', 'opus', 'amr'].includes(ext)
  ) {
    return { kind: 'audio', label: ext ? ext.toUpperCase() : 'AUDIO', icon: '🎧', color: 'indigo' };
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return { kind: 'pdf', label: 'PDF', icon: '📕', color: 'red' };
  }
  if (['doc', 'docx', 'odt', 'rtf'].includes(ext) || mime.includes('wordprocessing') || mime.includes('msword')) {
    return { kind: 'document', label: ext ? ext.toUpperCase() : 'DOC', icon: '📘', color: 'blue' };
  }
  if (['xls', 'xlsx', 'ods', 'csv'].includes(ext) || mime.includes('spreadsheet') || mime.includes('excel') || mime === 'text/csv') {
    return { kind: 'spreadsheet', label: ext ? ext.toUpperCase() : 'SHEET', icon: '📗', color: 'green' };
  }
  if (['ppt', 'pptx', 'odp', 'key'].includes(ext) || mime.includes('presentation') || mime.includes('powerpoint')) {
    return { kind: 'presentation', label: ext ? ext.toUpperCase() : 'SLIDES', icon: '📙', color: 'amber' };
  }
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext) || mime.includes('zip') || mime.includes('compressed') || mime.includes('archive')) {
    return { kind: 'archive', label: ext ? ext.toUpperCase() : 'ZIP', icon: '🗜️', color: 'slate' };
  }
  if (['txt', 'md', 'json', 'xml', 'html', 'css', 'js', 'ts', 'py', 'sql', 'yaml', 'yml'].includes(ext) || mime.startsWith('text/')) {
    return { kind: 'text', label: ext ? ext.toUpperCase() : 'TEXT', icon: '📄', color: 'sky' };
  }
  return { kind: 'file', label: ext ? ext.toUpperCase() : 'FILE', icon: '📎', color: 'slate' };
}

/**
 * Compress large raster images before upload/inline fallback.
 */
function compressImageForEditor(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (
        !dataUrl ||
        typeof dataUrl !== 'string' ||
        file.type === 'image/svg+xml' ||
        dataUrl.length < 450000
      ) {
        resolve(dataUrl || '');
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
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => resolve(String(ev.target?.result || ''));
    reader.onerror = () => reject(new Error(`Could not read ${file.name || 'file'}`));
    reader.readAsDataURL(file);
  });
}

/**
 * Upload ANY file (Image, Video, Audio, PDF, Word, Excel, PPT, ZIP, TXT, etc.)
 * to SNI Google Drive (with graceful inline DataURL fallback for smaller files).
 */
export async function uploadEditorFile(file, { subFolder = 'Articles' } = {}) {
  if (!file) throw new Error('No file selected.');
  const rate = editorUploadLimiter.check('editor');
  if (!rate.allowed) {
    throw new Error(`Too many uploads. Please wait ${rate.retryAfterSec}s before uploading again.`);
  }

  const info = classifyFile(file);
  const rawFileName = file.name || `sni_file_${Date.now()}`;
  const rawMimeType = file.type || 'application/octet-stream';
  const size = file.size || 0;

  // Strictly validate extension, MIME type, and file size (blocks executables, SVG, HTML, JS, PHP, SH)
  const validated = validateUploadFile(rawFileName, rawMimeType, size);
  const fileName = validated.safeName;
  const mimeType = validated.mimeType;

  if (size > 35 * 1024 * 1024) {
    throw new Error(
      `File "${fileName}" is ${formatFileSize(size)}. Google Apps Script upload limit is ~35 MB per file — please upload it directly to your Google Drive SNI folder and paste the link using "Link / Embed".`
    );
  }

  let fallbackDataUrl = '';
  let uploadInput = file;

  if (info.kind === 'image') {
    const compressed = await compressImageForEditor(file);
    if (compressed) {
      fallbackDataUrl = compressed;
      uploadInput = compressed;
    }
  } else if (size <= 4 * 1024 * 1024) {
    // Prepare safe fallback for files up to 4 MB in case Drive is offline/unconfigured
    try {
      fallbackDataUrl = await readFileAsDataUrl(file);
    } catch {
      fallbackDataUrl = '';
    }
  }

  const uploaded = await uploadToSniDriveOrFallback(uploadInput, {
    fileName,
    mimeType,
    subFolder,
    fallbackDataUrl,
  });

  if (!uploaded.url) {
    throw new Error(
      uploaded.error ||
        `File "${fileName}" is too large (${formatFileSize(size)}) without Google Drive connected. Please connect Google Drive in Admin settings.`
    );
  }

  return {
    url: uploaded.url,
    downloadUrl: uploaded.directUrl || uploaded.url,
    previewUrl: uploaded.previewUrl || uploaded.url,
    name: fileName,
    mimeType,
    size,
    sizeLabel: formatFileSize(size),
    kind: info.kind,
    typeLabel: info.label,
    icon: info.icon,
    storedInDrive: Boolean(uploaded.storedInDrive),
  };
}

/**
 * Generate safe inline HTML for a file card (used by RichTextEditor).
 */
export function buildUploadedFileHtml(meta) {
  const safeName = String(meta.name || 'Attached File')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const safeUrl = String(meta.url || '').replace(/"/g, '&quot;');
  const safeDownloadUrl = String(meta.downloadUrl || meta.url || '').replace(/"/g, '&quot;');
  const safeSize = String(meta.sizeLabel || '');
  const safeType = String(meta.typeLabel || 'FILE');
  const icon = meta.icon || '📎';

  if (meta.kind === 'image') {
    return `<p style="text-align:center;margin:16px 0;"><img src="${safeUrl}" alt="${safeName}" style="max-width:100%;height:auto;border-radius:12px;box-shadow:0 4px 12px rgba(0,0,0,0.08);" /></p><p><br/></p>`;
  }

  if (meta.kind === 'video') {
    return `<div style="margin:16px 0;"><video controls playsinline style="width:100%;max-height:75vh;border-radius:12px;background:#000;"><source src="${safeUrl}" type="${meta.mimeType || 'video/mp4'}">Your browser does not support video playback.</video><p style="margin:6px 0 0;font-size:12px;color:#475569;">${icon} ${safeName}${safeSize ? ` · ${safeSize}` : ''} · <a href="${safeDownloadUrl}" target="_blank" rel="noopener noreferrer" download="${safeName}" style="color:#C59B27;font-weight:700;">Download</a></p></div><p><br/></p>`;
  }

  if (meta.kind === 'audio') {
    return `<div style="margin:16px 0;padding:14px 16px;border-radius:14px;background:#0F294A;color:#fff;"><div style="font-size:13px;font-weight:700;margin-bottom:8px;">${icon} ${safeName}${safeSize ? ` <span style="opacity:0.75;font-weight:500;">(${safeSize})</span>` : ''}</div><audio controls style="width:100%;height:36px;" src="${safeUrl}">Your browser does not support audio playback.</audio></div><p><br/></p>`;
  }

  if (meta.kind === 'pdf' && /^https?:\/\//i.test(meta.url || '')) {
    return `<div style="margin:16px 0;border:1px solid #cbd5e1;border-radius:14px;overflow:hidden;background:#fff;"><div style="padding:10px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:12px;"><span style="font-size:13px;font-weight:700;color:#0F294A;">${icon} ${safeName}${safeSize ? ` (${safeSize})` : ''}</span><a href="${safeDownloadUrl}" target="_blank" rel="noopener noreferrer" download="${safeName}" style="font-size:12px;font-weight:700;color:#C59B27;text-decoration:none;">Download ↗</a></div><iframe src="${safeUrl}" title="${safeName}" style="width:100%;height:460px;border:0;"></iframe></div><p><br/></p>`;
  }

  return `<div data-sni-file="true" data-url="${safeUrl}" data-download-url="${safeDownloadUrl}" data-name="${safeName}" data-size="${safeSize}" data-type="${safeType}" data-mime="${meta.mimeType || ''}" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;margin:14px 0;border:1px solid #cbd5e1;border-radius:14px;background:#f8fafc;"><div style="display:flex;align-items:center;gap:12px;min-width:0;"><span style="font-size:24px;line-height:1;">${icon}</span><div style="min-width:0;"><div style="font-size:14px;font-weight:700;color:#0F294A;word-break:break-word;">${safeName}</div><div style="font-size:11.5px;color:#64748b;margin-top:2px;">${safeType}${safeSize ? ` · ${safeSize}` : ''}</div></div></div><div style="display:flex;align-items:center;gap:8px;flex-shrink:0;"><a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="padding:6px 12px;border-radius:8px;background:#ffffff;border:1px solid #cbd5e1;color:#0F294A;font-size:12px;font-weight:700;text-decoration:none;">Open</a><a href="${safeDownloadUrl}" target="_blank" rel="noopener noreferrer" download="${safeName}" style="padding:6px 12px;border-radius:8px;background:#0F294A;color:#ffffff;font-size:12px;font-weight:700;text-decoration:none;">Download</a></div></div><p><br/></p>`;
}
