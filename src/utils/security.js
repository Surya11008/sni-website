import DOMPurify from 'dompurify';

/**
 * Centralized client-side security utilities for SNI:
 *  - XSS HTML sanitization (DOMPurify with strict safe iframe allowlist)
 *  - Plain HTML escaping for standalone strings
 *  - File upload validation (strict MIME/extension blocklist + allowlist + size limits)
 *  - Safe filename sanitization (strips path traversal & special chars)
 *  - CSV / Google Sheets formula injection escaping
 *  - Generic error message sanitization (never exposes stack traces/keys)
 *  - Lightweight rate limiter for login, form submits, uploads & API requests
 */

const BLOCKED_EXTENSIONS = new Set([
  'exe', 'msi', 'dll', 'bat', 'cmd', 'com', 'scr', 'pif', 'ps1', 'vbs', 'vbe',
  'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'sh', 'bash', 'zsh', 'csh',
  'php', 'phtml', 'php5', 'asp', 'aspx', 'jsp', 'cgi', 'pl', 'py', 'rb', 'jar',
  'html', 'htm', 'xhtml', 'shtml', 'svg', 'svgz', 'xml', 'swf', 'hta', 'reg',
]);

const ALLOWED_EXTENSIONS = new Set([
  // Raster Images (SVG intentionally blocked to prevent stored XSS)
  'jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'avif', 'heic', 'heif',
  // Audio
  'mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'wma', 'opus', 'amr',
  // Video
  'mp4', 'webm', 'mov', 'm4v', 'mkv', 'avi', 'ogv', '3gp',
  // Documents
  'pdf', 'doc', 'docx', 'odt', 'rtf', 'txt', 'md', 'csv',
  'xls', 'xlsx', 'ods', 'ppt', 'pptx', 'odp',
  // Safe Archives
  'zip',
]);

const ALLOWED_IFRAME_HOSTS = new Set([
  'www.youtube.com',
  'www.youtube-nocookie.com',
  'player.vimeo.com',
  'open.spotify.com',
  'drive.google.com',
  'docs.google.com',
  'star.sni.org.in',
  'exam.sni.org.in',
  'game.sni.org.in',
  'count.sni.org.in',
  'worship.sni.org.in',
  'info.sni.org.in',
  'days.sni.org.in',
  'pbcl.sni.org.in',
  's.sni.org.in',
  'att.sni.org.in',
  'care.sni.org.in',
]);

const IMAGE_MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const DOC_MAX_BYTES = 25 * 1024 * 1024; // 25 MB
const MEDIA_MAX_BYTES = 35 * 1024 * 1024; // 35 MB (matches Apps Script safe ceiling)

let purifyHookInstalled = false;

function ensurePurifyHooks() {
  if (purifyHookInstalled || typeof window === 'undefined') return;
  purifyHookInstalled = true;

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    const tag = (node.tagName || '').toUpperCase();

    // Enforce safe external links (prevent reverse tabnabbing & javascript: URLs)
    if (tag === 'A') {
      const href = String(node.getAttribute('href') || '').trim();
      if (/^\s*(javascript|vbscript|data):/i.test(href)) {
        node.removeAttribute('href');
      }
      if (node.getAttribute('target') === '_blank') {
        node.setAttribute('rel', 'noopener noreferrer');
      }
    }

    // Restrict embedded iframes strictly to trusted hosts
    if (tag === 'IFRAME') {
      const src = String(node.getAttribute('src') || '').trim();
      try {
        const parsed = new URL(src, window.location.origin);
        if (parsed.protocol !== 'https:' || !ALLOWED_IFRAME_HOSTS.has(parsed.hostname.toLowerCase())) {
          node.parentNode?.removeChild(node);
          return;
        }
        node.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-presentation');
        node.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      } catch {
        node.parentNode?.removeChild(node);
      }
    }

    // Block unsafe data: URIs on media except raster images
    if (tag === 'IMG') {
      const src = String(node.getAttribute('src') || '').trim();
      if (/^data:image\/svg\+xml/i.test(src) || /^\s*(javascript|vbscript):/i.test(src)) {
        node.removeAttribute('src');
      }
    }
  });
}

/**
 * Sanitize untrusted HTML string before rendering with dangerouslySetInnerHTML.
 */
export function sanitizeHtml(dirtyHtml = '') {
  if (!dirtyHtml) return '';
  if (typeof window === 'undefined') return String(dirtyHtml);
  ensurePurifyHooks();
  return DOMPurify.sanitize(String(dirtyHtml), {
    USE_PROFILES: { html: true },
    ADD_TAGS: ['iframe', 'video', 'audio', 'source'],
    ADD_ATTR: [
      'target', 'rel', 'allow', 'allowfullscreen', 'frameborder', 'scrolling',
      'controls', 'playsinline', 'preload', 'loading', 'referrerpolicy', 'sandbox',
      'data-sni-font', 'data-sni-embed', 'data-sni-callout', 'data-sni-file',
      'data-sni-mention', 'data-url', 'data-download-url', 'data-name', 'data-size',
      'data-type', 'data-mime', 'data-icon', 'data-tone', 'data-width', 'data-align',
      'data-text-alignment', 'data-background-color', 'data-text-color', 'data-content-type',
    ],
    FORBID_TAGS: ['script', 'style', 'object', 'embed', 'applet', 'form', 'base', 'meta', 'link', 'svg'],
    FORBID_ATTR: [
      'onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur',
      'oninput', 'onchange', 'onsubmit', 'onanimationstart', 'formaction',
    ],
  });
}

export function escapeHtml(str = '') {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Prevent CSV / Google Sheets formula injection (`=`, `+`, `-`, `@`, tab, CR).
 */
export function escapeCsvCell(value = '') {
  const raw = String(value ?? '');
  const trimmed = raw.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Strip path traversal (`../`, `\`), null bytes, and unsafe characters from filenames.
 */
export function sanitizeFilename(rawName = '', fallback = 'sni_upload') {
  const base = String(rawName || '')
    .replace(/\0/g, '')
    .replace(/\\/g, '/')
    .split('/')
    .pop() || '';
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 120);
  return cleaned || `${fallback}_${Date.now()}`;
}

/**
 * Extract safe lowercase extension (without dot) from a filename.
 */
export function getFileExtension(fileName = '') {
  const clean = String(fileName || '').split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  if (idx < 0 || idx === clean.length - 1) return '';
  return clean.slice(idx + 1).toLowerCase().trim();
}

/**
 * Validate an uploaded file's extension, MIME type, and size strictly.
 * Throws a safe, user-friendly Error if invalid; returns sanitized metadata otherwise.
 */
export function validateUploadFile(fileName = '', mimeType = '', sizeBytes = 0, options = {}) {
  const safeName = sanitizeFilename(fileName);
  const ext = getFileExtension(safeName);
  const mime = String(mimeType || '').toLowerCase().trim();

  if (ext && BLOCKED_EXTENSIONS.has(ext)) {
    throw new Error(`File type ".${ext}" is blocked for security reasons.`);
  }
  if (
    mime === 'image/svg+xml' ||
    mime === 'text/html' ||
    mime === 'application/javascript' ||
    mime === 'text/javascript' ||
    mime === 'application/x-php' ||
    mime === 'application/x-sh' ||
    mime === 'application/x-msdownload'
  ) {
    throw new Error(`MIME type "${mime}" is blocked for security reasons.`);
  }
  if (ext && !ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(`File type ".${ext}" is not permitted for upload.`);
  }

  const size = Number(sizeBytes) || 0;
  const isImage = mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'avif', 'heic', 'heif'].includes(ext);
  const isMedia = mime.startsWith('audio/') || mime.startsWith('video/') || ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'mp4', 'webm', 'mov', 'm4v'].includes(ext);
  const defaultMax = isImage ? IMAGE_MAX_BYTES : isMedia ? MEDIA_MAX_BYTES : DOC_MAX_BYTES;
  const maxBytes = Number(options.maxBytes) > 0 ? Number(options.maxBytes) : defaultMax;

  if (size > maxBytes) {
    const mb = (maxBytes / (1024 * 1024)).toFixed(0);
    throw new Error(`File exceeds maximum allowed size (${mb} MB).`);
  }

  return {
    safeName,
    ext,
    mimeType: mime || 'application/octet-stream',
    size,
  };
}

/**
 * Strip internal stack traces, Firebase internal URLs, or API keys from user-facing errors.
 */
export function sanitizeErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  const raw = String(err?.message || err || '').trim();
  if (!raw) return fallback;
  if (/AIza|private_key|stack|firestore\.googleapis|at\s+\w+\s*\(/i.test(raw)) {
    return fallback;
  }
  return raw.slice(0, 180);
}

/**
 * Lightweight client-side sliding-window rate limiter to prevent spam/quota exhaustion.
 */
export function createRateLimiter({ key = 'sni_rl', maxAttempts = 5, windowMs = 60_000 } = {}) {
  const memoryHits = new Map();

  const readHits = (bucket) => {
    const now = Date.now();
    let list = memoryHits.get(bucket) || [];
    try {
      const stored = JSON.parse(sessionStorage.getItem(`${key}:${bucket}`) || '[]');
      if (Array.isArray(stored) && stored.length > list.length) list = stored;
    } catch {
      // ignore storage errors
    }
    return list.filter((ts) => now - ts < windowMs);
  };

  const writeHits = (bucket, list) => {
    memoryHits.set(bucket, list);
    try {
      sessionStorage.setItem(`${key}:${bucket}`, JSON.stringify(list));
    } catch {
      // ignore storage errors
    }
  };

  return {
    check(bucket = 'default') {
      const hits = readHits(bucket);
      if (hits.length >= maxAttempts) {
        const retryAfterSec = Math.max(1, Math.ceil((windowMs - (Date.now() - hits[0])) / 1000));
        return { allowed: false, retryAfterSec };
      }
      hits.push(Date.now());
      writeHits(bucket, hits);
      return { allowed: true, remaining: Math.max(0, maxAttempts - hits.length) };
    },
    reset(bucket = 'default') {
      memoryHits.delete(bucket);
      try {
        sessionStorage.removeItem(`${key}:${bucket}`);
      } catch {
        // ignore
      }
    },
  };
}
