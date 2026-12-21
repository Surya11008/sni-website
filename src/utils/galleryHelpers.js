// Helpers for SNI Visual Gallery titles, share URLs, and embed metadata

const AUTO_TITLE_PATTERNS = [
  /^\d{6,8}[_\s-]?\d{4,6}(\s*\(\d+\))?$/i, // e.g. 20261219 203310, 20261219_203310
  /^\d{10,16}(\s*\(\d+\))?$/i, // unix timestamps or camera sequence numbers
  /^(img|dsc|pxl|screenshot|screen\s*shot|photo|pasted\s*photo|web\s*photo|wa|vid|mov|mvimg|dji|image|picture|pic|snap)[_\s-]*[\d_\s-]*(\(\d+\))?$/i,
  /^(whatsapp|signal|telegram|facebook|instagram|fb|ig)\s*(image|video|photo|pic)?[\s\d_-]*$/i,
  /^featured\s*photo$/i,
  /^[\d\s._-]+$/,
];

let manifestPromise = null;
let cachedManifest = null;

export function loadGalleryShareManifest() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (cachedManifest) return Promise.resolve(cachedManifest);
  if (!manifestPromise) {
    manifestPromise = fetch('/gallery/manifest.json', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        cachedManifest = data && typeof data === 'object' ? data : null;
        return cachedManifest;
      })
      .catch(() => null);
  }
  return manifestPromise;
}

/**
 * Return photo title ONLY if it was explicitly set by the admin/editor,
 * suppressing automatic filenames (e.g., "20261219 203310"), "Featured Photo", or album duplicates.
 */
export function getExplicitPhotoTitle(photo, isTelugu = false) {
  if (!photo || photo.hasCustomTitle === false) return '';
  const raw = String(
    isTelugu
      ? photo.titleTe || photo.titleEn || photo.title || ''
      : photo.titleEn || photo.titleTe || photo.title || ''
  ).trim();
  if (!raw) return '';

  if (photo.hasCustomTitle === true) return raw;

  // Suppress legacy auto-generated titles unless explicitly confirmed custom
  for (const pat of AUTO_TITLE_PATTERNS) {
    if (pat.test(raw)) return '';
  }

  // Batch uploads previously fell back to albumTitle as photo.title
  const albumTitle = String(photo.albumTitle || '').trim();
  if (albumTitle && raw.toLowerCase() === albumTitle.toLowerCase()) {
    return '';
  }

  return raw;
}

export function getCanonicalOrigin() {
  if (typeof window === 'undefined') return 'https://sni.org.in';
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') {
    return window.location.origin;
  }
  return 'https://sni.org.in';
}

/**
 * Builds the best shareable URL with rich OpenGraph embed support:
 * - For photos/albums published into `/g/...` build manifest -> returns `/g/album/<id>/` or `/g/photo/<id>/`
 *   (static GitHub Pages HTML with exact per-photo/album `og:image` + title + instant redirect to `/gallery/`).
 * - For brand-new live uploads not yet in the static manifest -> returns `/gallery/?album=<id>` or `/gallery/?photo=<id>`
 *   (served with HTTP 200 OK by `/gallery/index.html` and bespoke Visual Gallery OG preview card).
 */
export function buildGalleryShareUrl({
  type = 'photo',
  albumId = '',
  photoId = '',
  targetPage = 'home',
  manifest = cachedManifest,
}) {
  const origin = getCanonicalOrigin();

  if (type === 'album' && albumId) {
    if (manifest?.albums && manifest.albums[albumId]) {
      return `${origin}/g/album/${encodeURIComponent(manifest.albums[albumId])}/`;
    }
    const url = new URL(`${origin}/gallery/`);
    url.searchParams.set('album', albumId);
    if (targetPage && targetPage !== 'home') url.searchParams.set('page', targetPage);
    return url.toString();
  }

  if (type === 'photo' && photoId) {
    if (manifest?.photos && manifest.photos[photoId]) {
      return `${origin}/g/photo/${encodeURIComponent(manifest.photos[photoId])}/`;
    }
    const url = new URL(`${origin}/gallery/`);
    url.searchParams.set('photo', photoId);
    if (albumId) url.searchParams.set('album', albumId);
    if (targetPage && targetPage !== 'home') url.searchParams.set('page', targetPage);
    return url.toString();
  }

  return `${origin}/gallery/`;
}
