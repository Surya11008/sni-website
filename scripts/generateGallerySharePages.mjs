import fs from 'fs';
import path from 'path';

const PROJECT_ID = 'sni-org-in';
const DEFAULT_PREVIEW_IMG = 'https://sni.org.in/Images/gallery-preview.png?v=1';

const AUTO_TITLE_PATTERNS = [
  /^\d{6,8}[_\s-]?\d{4,6}(\s*\(\d+\))?$/i,
  /^\d{10,16}(\s*\(\d+\))?$/i,
  /^(img|dsc|pxl|screenshot|screen\s*shot|photo|pasted\s*photo|web\s*photo|wa|vid|mov|mvimg|dji|image|picture|pic|snap)[_\s-]*[\d_\s-]*(\(\d+\))?$/i,
  /^(whatsapp|signal|telegram|facebook|instagram|fb|ig)\s*(image|video|photo|pic)?[\s\d_-]*$/i,
  /^featured\s*photo$/i,
  /^[\d\s._-]+$/,
];

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

function buildGalleryHtmlFromIndex(indexHtml, { title, description, url, imageUrl }) {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeUrl = escapeHtml(url);
  const safeImg = escapeHtml(imageUrl || DEFAULT_PREVIEW_IMG);

  return indexHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(/<meta name="description"[^>]*>/i, `<meta name="description" content="${safeDesc}" />`)
    .replace(/<meta property="og:title"[^>]*>/i, `<meta property="og:title" content="${safeTitle}" />`)
    .replace(/<meta property="og:description"[^>]*>/i, `<meta property="og:description" content="${safeDesc}" />`)
    .replace(/<meta property="og:url"[^>]*>/i, `<meta property="og:url" content="${safeUrl}" />`)
    .replace(/<meta property="og:image"[^>]*>/i, `<meta property="og:image" content="${safeImg}" />`)
    .replace(/<meta property="og:image:secure_url"[^>]*>/i, `<meta property="og:image:secure_url" content="${safeImg}" />`)
    .replace(/<meta property="og:image:alt"[^>]*>/i, `<meta property="og:image:alt" content="${safeTitle}" />`)
    .replace(/<meta name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${safeTitle}" />`)
    .replace(/<meta name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${safeDesc}" />`)
    .replace(/<meta name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${safeImg}" />`);
}

function buildRedirectSharePage({ title, description, shareUrl, targetUrl, imageUrl }) {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeShareUrl = escapeHtml(shareUrl);
  const safeImg = escapeHtml(imageUrl || DEFAULT_PREVIEW_IMG);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <meta name="description" content="${safeDesc}" />
  <meta property="og:site_name" content="SNI Visual Gallery" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${safeTitle}" />
  <meta property="og:description" content="${safeDesc}" />
  <meta property="og:url" content="${safeShareUrl}" />
  <meta property="og:image" content="${safeImg}" />
  <meta property="og:image:secure_url" content="${safeImg}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${safeTitle}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${safeTitle}" />
  <meta name="twitter:description" content="${safeDesc}" />
  <meta name="twitter:image" content="${safeImg}" />
  <meta http-equiv="refresh" content="0; url=${escapeHtml(targetUrl)}" />
  <script>window.location.replace(${JSON.stringify(targetUrl)});</script>
</head>
<body style="font-family:system-ui,sans-serif;background:#071B3B;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;">
  <p>Opening <a href="${escapeHtml(targetUrl)}" style="color:#F4B942;">${safeTitle}</a>...</p>
</body>
</html>
`;
}

async function fetchGalleryMetadataDocs() {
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
  ];
  const maskQuery = fields.map((f) => `mask.fieldPaths=${encodeURIComponent(f)}`).join('&');
  const allDocs = [];
  let pageToken = '';

  for (let i = 0; i < 15; i++) {
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/site_photos?pageSize=100&${maskQuery}${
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
  const indexHtmlPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) return;
  const baseIndexHtml = fs.readFileSync(indexHtmlPath, 'utf8');

  // 1. Write /gallery/index.html (200 OK Gallery SPA entry with bespoke OG embed card)
  const galleryHtml = buildGalleryHtmlFromIndex(baseIndexHtml, {
    title: 'SNI Visual Gallery • Event Albums & Photos',
    description: 'View sacred moments, event photo albums & HD highlights at sni.org.in.',
    url: 'https://sni.org.in/gallery/',
    imageUrl: DEFAULT_PREVIEW_IMG,
  });

  const distGalleryDir = path.join(distDir, 'gallery');
  const rootGalleryDir = path.resolve('gallery');
  fs.mkdirSync(distGalleryDir, { recursive: true });
  fs.mkdirSync(rootGalleryDir, { recursive: true });
  fs.writeFileSync(path.join(distGalleryDir, 'index.html'), galleryHtml, 'utf8');
  fs.writeFileSync(path.join(rootGalleryDir, 'index.html'), galleryHtml, 'utf8');

  // 2. Fetch lightweight photo & album metadata from Firestore to emit /g/album/* and /g/photo/*
  let docs = [];
  try {
    docs = await fetchGalleryMetadataDocs();
  } catch (err) {
    console.warn('[gallery-share] Could not fetch Firestore metadata:', err?.message || err);
  }

  const manifest = { albums: {}, photos: {}, generatedAt: new Date().toISOString() };
  const albumsMap = new Map();

  // Clean existing /g directories to stay in sync
  for (const gRoot of [path.join(distDir, 'g'), path.resolve('g')]) {
    if (fs.existsSync(gRoot)) {
      fs.rmSync(gRoot, { recursive: true, force: true });
    }
  }

  for (const d of docs) {
    const photoId = d.name.split('/').pop();
    const fields = d.fields || {};
    const albumId = String(fields.albumId?.stringValue || fields.albumTitle?.stringValue || '').trim();
    const albumTitle = String(fields.albumTitle?.stringValue || '').trim();
    const albumDate = String(fields.albumDate?.stringValue || '').trim();
    const albumDesc = String(fields.albumDesc?.stringValue || '').trim();
    const targetPage = String(fields.targetPage?.stringValue || 'home').trim();
    const explicitTitle = getExplicitTitle(fields);

    if (albumTitle && albumId) {
      if (!albumsMap.has(albumId)) {
        albumsMap.set(albumId, {
          id: albumId,
          title: albumTitle,
          date: albumDate,
          desc: albumDesc,
          targetPage,
          count: 0,
        });
      }
      albumsMap.get(albumId).count += 1;
    }

    const safePhotoSlug = photoId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (safePhotoSlug) {
      manifest.photos[photoId] = safePhotoSlug;
      const pTitle = explicitTitle
        ? `${explicitTitle} • SNI Gallery`
        : albumTitle
        ? `${albumTitle} • SNI Visual Gallery`
        : 'SNI Visual Gallery Photo';
      const pDesc = albumTitle
        ? `${albumTitle}${albumDate ? ` (${albumDate})` : ''} • Open fullscreen gallery on sni.org.in`
        : 'Open fullscreen HD photo in SNI Visual Gallery.';
      const targetQuery = new URLSearchParams({ photo: photoId });
      if (albumId) targetQuery.set('album', albumId);
      if (targetPage && targetPage !== 'home') targetQuery.set('page', targetPage);

      const pHtml = buildRedirectSharePage({
        title: pTitle,
        description: pDesc,
        shareUrl: `https://sni.org.in/g/photo/${safePhotoSlug}/`,
        targetUrl: `https://sni.org.in/gallery/?${targetQuery.toString()}`,
        imageUrl: DEFAULT_PREVIEW_IMG,
      });

      for (const baseDir of [distDir, path.resolve('.')]) {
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

    const aTitle = `${album.title} • SNI Event Album`;
    const aDesc = `${album.count} ${album.count === 1 ? 'Photo' : 'Photos'}${
      album.date ? ` • ${album.date}` : ''
    }${album.desc ? ` — ${album.desc}` : ' • View album in SNI Visual Gallery'}`;
    const targetQuery = new URLSearchParams({ album: album.id });
    if (album.targetPage && album.targetPage !== 'home') targetQuery.set('page', album.targetPage);

    const aHtml = buildRedirectSharePage({
      title: aTitle,
      description: aDesc,
      shareUrl: `https://sni.org.in/g/album/${safeAlbumSlug}/`,
      targetUrl: `https://sni.org.in/gallery/?${targetQuery.toString()}`,
      imageUrl: DEFAULT_PREVIEW_IMG,
    });

    for (const baseDir of [distDir, path.resolve('.')]) {
      const dir = path.join(baseDir, 'g', 'album', safeAlbumSlug);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'index.html'), aHtml, 'utf8');
    }
  }

  const manifestJson = JSON.stringify(manifest, null, 2) + '\n';
  fs.writeFileSync(path.join(distGalleryDir, 'manifest.json'), manifestJson, 'utf8');
  fs.writeFileSync(path.join(rootGalleryDir, 'manifest.json'), manifestJson, 'utf8');
  if (fs.existsSync(path.resolve('public'))) {
    fs.mkdirSync(path.resolve('public', 'gallery'), { recursive: true });
    fs.writeFileSync(path.resolve('public', 'gallery', 'manifest.json'), manifestJson, 'utf8');
  }

  console.log(
    `[gallery-share] Generated /gallery + ${Object.keys(manifest.albums).length} album pages & ${
      Object.keys(manifest.photos).length
    } photo share pages`
  );
}
