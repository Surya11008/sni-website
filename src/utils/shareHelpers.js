/**
 * Royal Share & Open Graph Metadata Helpers for SNI
 * - Dynamically updates document title, og:*, twitter:*, canonical, and theme-color on SPA navigation
 * - Builds smart canonical share URLs using /share-manifest.json (existing static pages on sni.org.in)
 * - Seamlessly falls back to the dynamic share Worker URL for brand-new posts/photos created
 *   between scheduled static builds (when configured via `app_config/share` or localStorage).
 */

export const SITE_ORIGIN = 'https://sni.org.in';
export const ROYAL_SITE_NAME = 'SNI • Official Royal Portal';
export const ROYAL_THEME_COLOR = '#071B3B';
export const DEFAULT_ROYAL_PREVIEW = `${SITE_ORIGIN}/Images/social-preview.png?v=2`;

let manifestCache = null;
let manifestPromise = null;

export function loadShareManifest() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (manifestCache) return Promise.resolve(manifestCache);
  if (!manifestPromise) {
    manifestPromise = fetch('/share-manifest.json', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        manifestCache = data && typeof data === 'object' ? data : null;
        return manifestCache;
      })
      .catch(() => null);
  }
  return manifestPromise;
}

export function normalizeShareImageUrl(rawUrl = '') {
  const raw = String(rawUrl || '').trim();
  if (!raw) return DEFAULT_ROYAL_PREVIEW;
  if (raw.startsWith('data:')) return DEFAULT_ROYAL_PREVIEW;

  const fileMatch = raw.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i);
  if (fileMatch) return `https://lh3.googleusercontent.com/d/${fileMatch[1]}=w1200`;

  const idMatch = raw.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([A-Za-z0-9_-]+)/i);
  if (idMatch) return `https://lh3.googleusercontent.com/d/${idMatch[1]}=w1200`;

  if (/^https?:\/\/lh3\.googleusercontent\.com\/d\/[A-Za-z0-9_-]+/i.test(raw)) {
    const clean = raw.split('?')[0].replace(/=[sw]\d+(-h\d+)?(-c|-rw|-no)?$/i, '');
    return `${clean}=w1200`;
  }

  if (raw.startsWith('/') && !raw.startsWith('//')) {
    return `${SITE_ORIGIN}${raw}`;
  }
  if (/^https?:\/\//i.test(raw)) return raw;
  return DEFAULT_ROYAL_PREVIEW;
}

export function formatRoyalTitle(rawTitle = '', suffix = 'SNI') {
  const clean = String(rawTitle || '')
    .replace(/\uFFFC/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '👑 SNI — Official Royal Portal';
  return `👑 ${clean} — ${suffix}`;
}

export function formatRoyalDescription({ badge = '', excerpt = '', fallback = 'Explore on SNI Official Portal (sni.org.in).' } = {}) {
  const cleanBadge = String(badge || '').trim();
  const cleanExcerpt = String(excerpt || '').trim();
  if (cleanBadge && cleanExcerpt) return `✦ ${cleanBadge} • ${cleanExcerpt}`;
  if (cleanBadge) return `✦ ${cleanBadge} — ${fallback}`;
  if (cleanExcerpt) return `${cleanExcerpt} — sni.org.in`;
  return `✦ ${fallback}`;
}

function getDynamicShareWorkerBase() {
  if (typeof window === 'undefined') return '';
  try {
    return String(localStorage.getItem('sni_share_worker_url') || '').replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function buildCanonicalOrigin() {
  if (typeof window === 'undefined') return SITE_ORIGIN;
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') {
    return window.location.origin;
  }
  return SITE_ORIGIN;
}

/**
 * Returns the best share URL for a post:
 * - Pre-built static royal embed on sni.org.in (instant 200 OK with exact thumbnail)
 * - Optional dynamic share Worker endpoint for brand-new posts not yet rebuilt
 * - Clean canonical pathname otherwise
 */
export function buildSmartPostShareUrl({ postId = '', categorySlug = '', pageSlug = '', manifest = manifestCache } = {}) {
  const origin = buildCanonicalOrigin();
  if (postId && manifest?.posts?.[postId]) {
    return `${origin}${manifest.posts[postId]}`;
  }

  const workerBase = getDynamicShareWorkerBase();
  if (postId && workerBase && origin === SITE_ORIGIN) {
    return `${workerBase}/share/post/${encodeURIComponent(postId)}`;
  }

  if (typeof window !== 'undefined') {
    const rawPath = window.location.pathname.endsWith('/')
      ? window.location.pathname
      : `${window.location.pathname}/`;
    return `${origin}${rawPath}`;
  }

  if (postId && categorySlug && pageSlug) {
    const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
    return `${origin}/Home/${cap(categorySlug)}/${cap(pageSlug)}/${postId}/`;
  }
  return `${origin}/`;
}

function setMetaTag(attrName, attrValue, content) {
  if (typeof document === 'undefined' || !content) return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonicalLink(url) {
  if (typeof document === 'undefined' || !url) return;
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', url);
}

/**
 * Updates live document <title>, Open Graph, Twitter Card, canonical, and royal theme-color
 * tags for client-side route transitions.
 */
export function updatePageOgMeta({
  title,
  description,
  image,
  url,
  type = 'website',
  siteName = ROYAL_SITE_NAME,
  section = '',
} = {}) {
  if (typeof document === 'undefined') return;
  const finalTitle = title ? formatRoyalTitle(title) : 'SNI';
  const finalDesc = description || 'Explore worship, scripture truth, sermons & SNI apps at sni.org.in.';
  const finalImage = normalizeShareImageUrl(image);
  const finalUrl = url || (typeof window !== 'undefined' ? window.location.href : SITE_ORIGIN);

  document.title = finalTitle;
  setCanonicalLink(finalUrl);
  setMetaTag('name', 'theme-color', ROYAL_THEME_COLOR);
  setMetaTag('name', 'description', finalDesc);
  setMetaTag('property', 'og:site_name', siteName);
  setMetaTag('property', 'og:type', type);
  setMetaTag('property', 'og:title', finalTitle);
  setMetaTag('property', 'og:description', finalDesc);
  setMetaTag('property', 'og:url', finalUrl);
  setMetaTag('property', 'og:image', finalImage);
  setMetaTag('property', 'og:image:secure_url', finalImage);
  setMetaTag('property', 'og:image:alt', finalTitle);
  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', finalTitle);
  setMetaTag('name', 'twitter:description', finalDesc);
  setMetaTag('name', 'twitter:image', finalImage);
  setMetaTag('name', 'twitter:image:alt', finalTitle);
  if (type === 'article' && section) {
    setMetaTag('property', 'article:section', section);
  }
}
