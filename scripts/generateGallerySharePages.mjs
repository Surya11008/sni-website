import fs from 'fs';
import path from 'path';
import {
  DEFAULT_GALLERY_PREVIEW_IMG,
  ROYAL_GALLERY_SITE_NAME,
  SITE_ORIGIN,
  applyOgMetaTags,
  escapeHtml,
  formatRoyalDescription,
  formatRoyalTitle,
  resolveAndSaveOgImage,
} from './ogEmbedUtils.mjs';

const PROJECT_ID = 'sni-org-in';

const AUTO_TITLE_PATTERNS = [
  /^\d{6,8}[_\s-]?\d{4,6}(\s*\(\d+\))?$/i,
  /^\d{10,16}(\s*\(\d+\))?$/i,
  /^(img|dsc|pxl|screenshot|screen\s*shot|photo|pasted\s*photo|web\s*photo|wa|vid|mov|mvimg|dji|image|picture|pic|snap)[_\s-]*[\d_\s-]*(\(\d+\))?$/i,
  /^(whatsapp|signal|telegram|facebook|instagram|fb|ig)\s*(image|video|photo|pic)?[\s\d_-]*$/i,
  /^featured\s*photo$/i,
  /^[\d\s._-]+$/,
];

function getExplicitTitle(fields) {
  if (fields?.hasCustomTitle?.booleanValue === false) return '';
  const raw = String(
    fields?.titleEn?.stringValue ||
      fields?.titleTe?.stringValue ||
      fields?.title?.stringValue ||
      ''
  ).trim();
  if (!raw) return '';
  if (fields?.hasCustomTitle?.booleanValue === true) return raw;
  for (const pat of AUTO_TITLE_PATTERNS) {
    if (pat.test(raw)) return '';
  }
  const albumTitle = String(fields?.albumTitle?.stringValue || '').trim();
  if (albumTitle && raw.toLowerCase() === albumTitle.toLowerCase()) return '';
  return raw;
}

function buildRedirectSharePage({ title, description, shareUrl, targetUrl, image }) {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeShareUrl = escapeHtml(shareUrl);
  const safeImg = escapeHtml(image?.url || DEFAULT_GALLERY_PREVIEW_IMG);
  const safeMime = escapeHtml(image?.type || 'image/jpeg');
  const sizeMeta = image?.isDefault
    ? `\n  <meta property="og:image:width" content="${image.width || 1200}" />\n  <meta property="og:image:height" content="${image.height || 630}" />`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#071B3B" />
  <title>${safeTitle}</title>
  <link rel="canonical" href="${safeShareUrl}" />
  <meta name="description" content="${safeDesc}" />
  <meta property="og:locale" content="en_IN" />
  <meta property="og:site_name" content="${escapeHtml(ROYAL_GALLERY_SITE_NAME)}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${safeTitle}" />
  <meta property="og:description" content="${safeDesc}" />
  <meta property="og:url" content="${safeShareUrl}" />
  <meta property="og:image" content="${safeImg}" />
  <meta property="og:image:secure_url" content="${safeImg}" />
  <meta property="og:image:type" content="${safeMime}" />${sizeMeta}
  <meta property="og:image:alt" content="${safeTitle}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${safeTitle}" />
  <meta name="twitter:description" content="${safeDesc}" />
  <meta name="twitter:image" content="${safeImg}" />
  <meta name="twitter:image:alt" content="${safeTitle}" />
  <meta http-equiv="refresh" content="0; url=${escapeHtml(targetUrl)}" />
  <script>window.location.replace(${JSON.stringify(targetUrl)});</script>
</head>
<body style="font-family:system-ui,sans-serif;background:radial-gradient(circle at 50% 40%,#0f2c58 0%,#071b3b 55%,#030916 100%);color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;padding:24px;">
  <div style="border:1px solid rgba(244,185,66,0.35);background:rgba(7,27,59,0.72);border-radius:20px;padding:28px 34px;max-width:420px;box-shadow:0 24px 60px rgba(0,0,0,0.45);">
    <div style="font-size:28px;margin-bottom:10px;">👑</div>
    <p style="margin:0 0 8px;font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:#F4B942;font-weight:700;">SNI Official Gallery</p>
    <p style="margin:0;font-size:15px;color:#E2E8F0;">Opening <a href="${escapeHtml(targetUrl)}" style="color:#F4B942;font-weight:700;text-decoration:none;">${safeTitle}</a>...</p>
  </div>
</body>
</html>
`;
}

async function fetchGalleryDocs() {
  const fields = [
    'title',
    'titleEn',
    'titleTe',
    'hasCustomTitle',
    'albumId',
    'albumTitle',
    'albumDesc',
    'albumDate',
    'targetPage',
    'imageUrl',
    'thumbnailUrl',
    'url',
  ];
  const maskQuery = fields.map((f) => `mask.fieldPaths=${encodeURIComponent(f)}`).join('&');
  const allDocs = [];
  let pageToken = '';

  for (let i = 0; i < 20; i++) {
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/site_photos?pageSize=50&${maskQuery}${
      pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''
    }`;
    const res = await fetch(url);
    if (!res.ok) break;
    const data = await res.json();
    if (Array.isArray(data.documents)) {
      allDocs.push(...data.documents);
    }
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  return allDocs;
}

export async function generateGalleryShareArtifacts(distDir) {
  const rootDir = path.resolve('.');
  const indexHtmlPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    return { albums: {}, photos: {} };
  }
  const baseIndexHtml = fs.readFileSync(indexHtmlPath, 'utf8');

  // 1. Write /gallery/index.html (200 OK Gallery SPA entry with royal OG embed card)
  const galleryHtml = applyOgMetaTags(baseIndexHtml, {
    title: formatRoyalTitle('Visual Gallery • Event Albums & HD Photos', 'SNI'),
    description: formatRoyalDescription({
      badge: 'Official Visual Gallery',
      excerpt: 'Explore sacred moments, event photo albums & HD highlights at sni.org.in.',
    }),
    url: `${SITE_ORIGIN}/gallery/`,
    siteName: ROYAL_GALLERY_SITE_NAME,
    ogType: 'website',
    image: {
      url: DEFAULT_GALLERY_PREVIEW_IMG,
      type: 'image/png',
      isDefault: true,
      width: 1200,
      height: 630,
    },
  });

  const distGalleryDir = path.join(distDir, 'gallery');
  const rootGalleryDir = path.join(rootDir, 'gallery');
  fs.mkdirSync(distGalleryDir, { recursive: true });
  fs.mkdirSync(rootGalleryDir, { recursive: true });
  fs.writeFileSync(path.join(distGalleryDir, 'index.html'), galleryHtml, 'utf8');
  fs.writeFileSync(path.join(rootGalleryDir, 'index.html'), galleryHtml, 'utf8');

  // 2. Fetch photo & album metadata + image from Firestore to emit /g/album/* and /g/photo/*
  let docs = [];
  try {
    docs = await fetchGalleryDocs();
  } catch (err) {
    console.warn('[gallery-share] Could not fetch Firestore metadata:', err?.message || err);
  }

  const manifest = { albums: {}, photos: {}, generatedAt: new Date().toISOString() };
  const albumsMap = new Map();

  for (const dirToClean of [
    path.join(distDir, 'g'),
    path.join(rootDir, 'g'),
    path.join(distDir, 'og-images', 'photo'),
    path.join(rootDir, 'og-images', 'photo'),
  ]) {
    if (fs.existsSync(dirToClean)) {
      fs.rmSync(dirToClean, { recursive: true, force: true });
    }
  }

  let savedRealPhotos = 0;

  for (const d of docs) {
    const photoId = d.name.split('/').pop();
    const fields = d.fields || {};
    const albumId = String(fields.albumId?.stringValue || fields.albumTitle?.stringValue || '').trim();
    const albumTitle = String(fields.albumTitle?.stringValue || '').trim();
    const albumDate = String(fields.albumDate?.stringValue || '').trim();
    const albumDesc = String(fields.albumDesc?.stringValue || '').trim();
    const targetPage = String(fields.targetPage?.stringValue || 'home').trim();
    const explicitTitle = getExplicitTitle(fields);
    const rawImageUrl =
      fields.imageUrl?.stringValue ||
      fields.thumbnailUrl?.stringValue ||
      fields.url?.stringValue ||
      '';

    const safePhotoSlug = photoId.replace(/[^a-zA-Z0-9_-]/g, '');
    const photoImage = resolveAndSaveOgImage({
      imageUrl: rawImageUrl,
      bucket: 'photo',
      safeId: safePhotoSlug,
      distDir,
      rootDir,
      fallbackUrl: DEFAULT_GALLERY_PREVIEW_IMG,
    });
    if (!photoImage.isDefault) savedRealPhotos += 1;

    if (albumTitle && albumId) {
      if (!albumsMap.has(albumId)) {
        albumsMap.set(albumId, {
          id: albumId,
          title: albumTitle,
          date: albumDate,
          desc: albumDesc,
          targetPage,
          count: 0,
          coverImage: photoImage.isDefault ? null : photoImage,
        });
      }
      const albumEntry = albumsMap.get(albumId);
      albumEntry.count += 1;
      if (!albumEntry.coverImage && !photoImage.isDefault) {
        albumEntry.coverImage = photoImage;
      }
    }

    if (safePhotoSlug) {
      manifest.photos[photoId] = safePhotoSlug;
      const pTitle = formatRoyalTitle(
        explicitTitle || (albumTitle ? `${albumTitle} Photo` : 'Visual Gallery Photo'),
        'SNI Gallery'
      );
      const pDesc = formatRoyalDescription({
        badge: albumTitle ? `${albumTitle}${albumDate ? ` • ${albumDate}` : ''}` : 'Official Visual Gallery',
        excerpt: 'Open fullscreen HD photo in SNI Visual Gallery (sni.org.in).',
      });
      const targetQuery = new URLSearchParams({ photo: photoId });
      if (albumId) targetQuery.set('album', albumId);
      if (targetPage && targetPage !== 'home') targetQuery.set('page', targetPage);

      const pHtml = buildRedirectSharePage({
        title: pTitle,
        description: pDesc,
        shareUrl: `${SITE_ORIGIN}/g/photo/${safePhotoSlug}/`,
        targetUrl: `${SITE_ORIGIN}/gallery/?${targetQuery.toString()}`,
        image: photoImage,
      });

      for (const baseDir of [distDir, rootDir]) {
        const dir = path.join(baseDir, 'g', 'photo', safePhotoSlug);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), pHtml, 'utf8');
      }
    }
  }

  for (const album of albumsMap.values()) {
    const safeAlbumSlug = album.id.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeAlbumSlug) continue;
    manifest.albums[album.id] = safeAlbumSlug;

    const aTitle = formatRoyalTitle(`${album.title} • Event Album`, 'SNI');
    const aDesc = formatRoyalDescription({
      badge: `${album.count} ${album.count === 1 ? 'Photo' : 'Photos'}${album.date ? ` • ${album.date}` : ''}`,
      excerpt: album.desc || 'View full HD event album in SNI Visual Gallery.',
    });
    const targetQuery = new URLSearchParams({ album: album.id });
    if (album.targetPage && album.targetPage !== 'home') targetQuery.set('page', album.targetPage);

    const aImage = album.coverImage || {
      url: DEFAULT_GALLERY_PREVIEW_IMG,
      type: 'image/png',
      isDefault: true,
      width: 1200,
      height: 630,
    };

    const aHtml = buildRedirectSharePage({
      title: aTitle,
      description: aDesc,
      shareUrl: `${SITE_ORIGIN}/g/album/${safeAlbumSlug}/`,
      targetUrl: `${SITE_ORIGIN}/gallery/?${targetQuery.toString()}`,
      image: aImage,
    });

    for (const baseDir of [distDir, rootDir]) {
      const dir = path.join(baseDir, 'g', 'album', safeAlbumSlug);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'index.html'), aHtml, 'utf8');
    }
  }

  const manifestJson = JSON.stringify(manifest, null, 2) + '\n';
  fs.writeFileSync(path.join(distGalleryDir, 'manifest.json'), manifestJson, 'utf8');
  fs.writeFileSync(path.join(rootGalleryDir, 'manifest.json'), manifestJson, 'utf8');
  if (fs.existsSync(path.join(rootDir, 'public'))) {
    fs.mkdirSync(path.join(rootDir, 'public', 'gallery'), { recursive: true });
    fs.writeFileSync(path.join(rootDir, 'public', 'gallery', 'manifest.json'), manifestJson, 'utf8');
  }

  console.log(
    `[gallery-share] Generated /gallery + ${Object.keys(manifest.albums).length} album pages & ${
      Object.keys(manifest.photos).length
    } photo share pages (${savedRealPhotos} real OG photos)`
  );

  return { albums: manifest.albums, photos: manifest.photos };
}
