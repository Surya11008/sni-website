import fs from 'fs';
import path from 'path';

export const SITE_ORIGIN = 'https://sni.org.in';
export const DEFAULT_POST_PREVIEW_IMG = `${SITE_ORIGIN}/Images/social-preview.png?v=2`;
export const DEFAULT_GALLERY_PREVIEW_IMG = `${SITE_ORIGIN}/Images/gallery-preview.png?v=1`;

const SUBTYPE_TO_EXT = {
  jpeg: 'jpg',
  jpg: 'jpg',
  png: 'png',
  webp: 'webp',
  gif: 'gif',
};

const EXT_TO_MIME = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function decodeHtmlEntities(str = '') {
  return String(str)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCodePoint(n) : '';
    });
}

export function stripHtmlToExcerpt(raw = '', maxLen = 165) {
  const plain = decodeHtmlEntities(
    String(raw || '')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\uFFFC/g, '')
  )
    .replace(/\s+/g, ' ')
    .trim();

  if (!plain) return '';
  if (plain.length <= maxLen) return plain;
  const slice = plain.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.6 ? slice.slice(0, lastSpace) : slice).trim()}...`;
}

export function guessMimeFromUrl(url = '') {
  const clean = String(url).split('?')[0].split('#')[0].toLowerCase();
  const m = clean.match(/\.([a-z0-9]+)$/);
  if (m && EXT_TO_MIME[m[1]]) return EXT_TO_MIME[m[1]];
  return 'image/jpeg';
}

export function extractYouTubeId(url = '') {
  const raw = String(url || '').trim();
  if (!raw) return '';
  const match = raw.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i
  );
  return match ? match[1] : '';
}

export function normalizeGoogleDriveImageUrl(url = '') {
  const raw = String(url || '').trim();
  if (!raw) return '';
  const fileMatch = raw.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i);
  if (fileMatch) return `https://lh3.googleusercontent.com/d/${fileMatch[1]}=w1200`;
  const idMatch = raw.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([A-Za-z0-9_-]+)/i);
  if (idMatch) return `https://lh3.googleusercontent.com/d/${idMatch[1]}=w1200`;
  return raw;
}

export function extractFirstImageSrcFromHtml(html = '') {
  const raw = String(html || '');
  if (!raw) return '';
  const match = raw.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match ? decodeHtmlEntities(match[1].trim()) : '';
}

/**
 * Resolves an image source into a publicly reachable HTTPS URL suitable for
 * WhatsApp, Telegram, Facebook, X, Discord, and LinkedIn Open Graph embeds.
 *
 * If the source is a `data:image/...;base64,...` URI (which crawlers ignore),
 * this decodes it and writes a real static file to:
 *   - `<distDir>/og-images/<bucket>/<safeId>.<ext>`
 *   - `<rootDir>/og-images/<bucket>/<safeId>.<ext>`
 */
export function resolveAndSaveOgImage({
  imageUrl = '',
  htmlContent = '',
  videoUrl = '',
  bucket = 'post',
  safeId = '',
  distDir = path.resolve('dist'),
  rootDir = path.resolve('.'),
  fallbackUrl = DEFAULT_POST_PREVIEW_IMG,
}) {
  const candidates = [];
  if (imageUrl && typeof imageUrl === 'string') candidates.push(imageUrl.trim());
  const embeddedImg = extractFirstImageSrcFromHtml(htmlContent);
  if (embeddedImg) candidates.push(embeddedImg);

  for (const candidate of candidates) {
    if (!candidate) continue;

    // Case 1: data:image/...;base64,... -> decode & save as static file
    if (candidate.startsWith('data:image/')) {
      const m = candidate.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,([\s\S]+)$/);
      if (m && safeId) {
        const rawSubtype = m[1].toLowerCase().replace('+xml', '');
        const ext = SUBTYPE_TO_EXT[rawSubtype];
        if (!ext) continue; // skip svg+xml etc. for OG compatibility
        const mime = EXT_TO_MIME[ext] || 'image/jpeg';
        const base64Data = m[2].replace(/\s+/g, '');
        try {
          const buf = Buffer.from(base64Data, 'base64');
          if (buf.length < 256) continue;
          const relPath = path.join('og-images', bucket, `${safeId}.${ext}`);
          for (const base of [distDir, rootDir]) {
            const fullPath = path.join(base, relPath);
            fs.mkdirSync(path.dirname(fullPath), { recursive: true });
            fs.writeFileSync(fullPath, buf);
          }
          return {
            url: `${SITE_ORIGIN}/og-images/${bucket}/${safeId}.${ext}`,
            type: mime,
            isDefault: false,
          };
        } catch {
          // fall through to next candidate
        }
      }
      continue;
    }

    // Case 2: Public HTTP(S) image URL
    if (/^https?:\/\//i.test(candidate)) {
      const normalized = normalizeGoogleDriveImageUrl(candidate);
      return {
        url: normalized,
        type: guessMimeFromUrl(normalized),
        isDefault: false,
      };
    }

    // Case 3: Site-relative path like /Images/foo.jpg
    if (candidate.startsWith('/') && !candidate.startsWith('//')) {
      const abs = `${SITE_ORIGIN}${candidate}`;
      return {
        url: abs,
        type: guessMimeFromUrl(abs),
        isDefault: false,
      };
    }
  }

  // Case 4: YouTube video thumbnail fallback
  const ytId = extractYouTubeId(videoUrl);
  if (ytId) {
    return {
      url: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
      type: 'image/jpeg',
      isDefault: false,
    };
  }

  // Case 5: Default site preview banner
  return {
    url: fallbackUrl,
    type: guessMimeFromUrl(fallbackUrl),
    isDefault: true,
    width: 1200,
    height: 630,
  };
}

/**
 * Replaces title / Open Graph / Twitter Card meta tags inside a built SPA index.html.
 * Preserves fixed 1200x630 dimensions ONLY for default preview banners so real photos
 * render with their natural aspect ratio across WhatsApp, Telegram, Facebook, and X.
 */
export function applyOgMetaTags(
  indexHtml,
  {
    title,
    description,
    url,
    siteName = 'SNI',
    ogType = 'website',
    image,
  }
) {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeUrl = escapeHtml(url);
  const safeSiteName = escapeHtml(siteName);
  const safeImg = escapeHtml(image?.url || DEFAULT_POST_PREVIEW_IMG);
  const safeMime = escapeHtml(image?.type || 'image/jpeg');

  let html = indexHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(/<meta name="description"[^>]*>/i, `<meta name="description" content="${safeDesc}" />`)
    .replace(/<meta property="og:site_name"[^>]*>/i, `<meta property="og:site_name" content="${safeSiteName}" />`)
    .replace(/<meta property="og:type"[^>]*>/i, `<meta property="og:type" content="${escapeHtml(ogType)}" />`)
    .replace(/<meta property="og:title"[^>]*>/i, `<meta property="og:title" content="${safeTitle}" />`)
    .replace(/<meta property="og:description"[^>]*>/i, `<meta property="og:description" content="${safeDesc}" />`)
    .replace(/<meta property="og:url"[^>]*>/i, `<meta property="og:url" content="${safeUrl}" />`)
    .replace(/<meta property="og:image"[^>]*>/i, `<meta property="og:image" content="${safeImg}" />`)
    .replace(
      /<meta property="og:image:secure_url"[^>]*>/i,
      `<meta property="og:image:secure_url" content="${safeImg}" />`
    )
    .replace(/<meta property="og:image:type"[^>]*>/i, `<meta property="og:image:type" content="${safeMime}" />`)
    .replace(/<meta property="og:image:alt"[^>]*>/i, `<meta property="og:image:alt" content="${safeTitle}" />`)
    .replace(/<meta name="twitter:card"[^>]*>/i, `<meta name="twitter:card" content="summary_large_image" />`)
    .replace(/<meta name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${safeTitle}" />`)
    .replace(/<meta name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${safeDesc}" />`)
    .replace(/<meta name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${safeImg}" />`);

  if (!image?.isDefault) {
    html = html
      .replace(/^\s*<meta property="og:image:width"[^>]*>\r?\n?/im, '')
      .replace(/^\s*<meta property="og:image:height"[^>]*>\r?\n?/im, '');
  } else if (image.width && image.height) {
    html = html
      .replace(/<meta property="og:image:width"[^>]*>/i, `<meta property="og:image:width" content="${image.width}" />`)
      .replace(
        /<meta property="og:image:height"[^>]*>/i,
        `<meta property="og:image:height" content="${image.height}" />`
      );
  }

  return html;
}
