import fs from 'fs';
import path from 'path';
import {
  DEFAULT_POST_PREVIEW_IMG,
  ROYAL_SITE_NAME,
  SITE_ORIGIN,
  applyOgMetaTags,
  formatRoyalDescription,
  formatRoyalTitle,
  resolveAndSaveOgImage,
  stripHtmlToExcerpt,
} from './ogEmbedUtils.mjs';

const PROJECT_ID = 'sni-org-in';

function cap(str = '') {
  const s = String(str || '').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

function humanizeSlug(str = '') {
  const s = String(str || '').trim().replace(/[-_]+/g, ' ');
  return s ? s.replace(/\b\w/g, (ch) => ch.toUpperCase()) : '';
}

function sanitizeSlug(str = '') {
  return String(str || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '');
}

async function fetchCollectionDocs(collectionName, fieldPaths) {
  const maskQuery = fieldPaths.map((f) => `mask.fieldPaths=${encodeURIComponent(f)}`).join('&');
  const allDocs = [];
  let pageToken = '';

  for (let i = 0; i < 30; i++) {
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collectionName}?pageSize=50&${maskQuery}${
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

function writeSpaEmbedPage(baseDirs, relUrlPath, html) {
  const cleanParts = relUrlPath.split('/').filter(Boolean);
  for (const baseDir of baseDirs) {
    const dir = path.join(baseDir, ...cleanParts);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
  }
}

function extractPublishedTime(docObj) {
  const f = docObj?.fields || {};
  const ts =
    f.publishedAt?.timestampValue ||
    f.createdAt?.timestampValue ||
    f.updatedAt?.timestampValue ||
    docObj?.createTime ||
    '';
  if (ts) return String(ts);
  const dateStr = f.date?.stringValue || '';
  if (dateStr) {
    const d = new Date(dateStr);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return '';
}

/**
 * Generates static full-SPA HTML pages with royal Open Graph / Twitter Card
 * metadata AND extracted static `og-images/post/<id>.<ext>` thumbnails for every post in
 * `page_contents` and `announcements`.
 *
 * Returns a summary map of posts, category thumbnails, and page thumbnails so
 * `generateSectionSharePages.mjs` and `share-manifest.json` can reuse them.
 */
export async function generatePostShareArtifacts(distDir) {
  const rootDir = path.resolve('.');
  const indexHtmlPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    return { posts: {}, categoryImages: {}, pageImages: {} };
  }
  const baseIndexHtml = fs.readFileSync(indexHtmlPath, 'utf8');

  const fields = [
    'title',
    'titleEn',
    'titleTe',
    'desc',
    'descEn',
    'descTe',
    'content',
    'imageUrl',
    'coverImage',
    'videoUrl',
    'categorySlug',
    'pageSlug',
    'targetPages',
    'date',
    'createdAt',
    'updatedAt',
  ];

  let pageContentDocs = [];
  let announcementDocs = [];
  try {
    [pageContentDocs, announcementDocs] = await Promise.all([
      fetchCollectionDocs('page_contents', fields),
      fetchCollectionDocs('announcements', fields),
    ]);
  } catch (err) {
    console.warn('[post-share] Could not fetch Firestore posts:', err?.message || err);
    return { posts: {}, categoryImages: {}, pageImages: {} };
  }

  // Deduplicate by doc ID (page_contents wins over announcements)
  const docsById = new Map();
  for (const d of announcementDocs) {
    const id = d.name.split('/').pop();
    if (id) docsById.set(id, { doc: d, source: 'announcements' });
  }
  for (const d of pageContentDocs) {
    const id = d.name.split('/').pop();
    if (id) docsById.set(id, { doc: d, source: 'page_contents' });
  }

  // Clean existing generated folders so removed posts don't leave stale embeds
  for (const dirToClean of [
    path.join(distDir, 'content'),
    path.join(rootDir, 'content'),
    path.join(distDir, 'Home'),
    path.join(rootDir, 'Home'),
    path.join(distDir, 'og-images', 'post'),
    path.join(rootDir, 'og-images', 'post'),
  ]) {
    if (fs.existsSync(dirToClean)) {
      fs.rmSync(dirToClean, { recursive: true, force: true });
    }
  }

  const baseDirs = [distDir, rootDir];
  let postCount = 0;
  let realImageCount = 0;
  let routeFileCount = 0;

  const postManifest = {};
  const categoryImages = {};
  const pageImages = {};

  for (const [postId, { doc: d }] of docsById.entries()) {
    const safeId = sanitizeSlug(postId);
    if (!safeId) continue;

    const f = d.fields || {};
    const rawTitle = String(
      f.title?.stringValue ||
        f.titleEn?.stringValue ||
        f.titleTe?.stringValue ||
        'SNI Post'
    )
      .replace(/\uFFFC/g, '')
      .trim();
    const title = formatRoyalTitle(rawTitle || 'SNI Post', 'SNI');

    const rawCat = String(f.categorySlug?.stringValue || 'worship').trim() || 'worship';
    const rawPage = String(f.pageSlug?.stringValue || 'sermons').trim() || 'sermons';
    const safeCatCap = sanitizeSlug(cap(rawCat)) || 'Worship';
    const safePageCap = sanitizeSlug(cap(rawPage)) || 'Sermons';
    const sectionLabel = `${humanizeSlug(rawCat)} › ${humanizeSlug(rawPage)}`;

    const rawBody =
      f.desc?.stringValue ||
      f.content?.stringValue ||
      f.descEn?.stringValue ||
      f.descTe?.stringValue ||
      '';
    const excerpt = stripHtmlToExcerpt(rawBody, 155);
    const description = formatRoyalDescription({
      badge: sectionLabel,
      excerpt,
      fallback: 'Read on SNI Official Portal (sni.org.in).',
    });

    const canonicalRelPath = `/Home/${safeCatCap}/${safePageCap}/${safeId}/`;
    const canonicalUrl = `${SITE_ORIGIN}${canonicalRelPath}`;

    const rawImageUrl = f.imageUrl?.stringValue || f.coverImage?.stringValue || '';
    const videoUrl = f.videoUrl?.stringValue || '';
    const image = resolveAndSaveOgImage({
      imageUrl: rawImageUrl,
      htmlContent: rawBody,
      videoUrl,
      bucket: 'post',
      safeId,
      distDir,
      rootDir,
      fallbackUrl: DEFAULT_POST_PREVIEW_IMG,
    });
    if (!image.isDefault) {
      realImageCount += 1;
      const catKey = rawCat.toLowerCase();
      const pageKey = `${catKey}/${rawPage.toLowerCase()}`;
      if (!categoryImages[catKey]) categoryImages[catKey] = image;
      if (!pageImages[pageKey]) pageImages[pageKey] = image;
    }

    const html = applyOgMetaTags(baseIndexHtml, {
      title,
      description,
      url: canonicalUrl,
      siteName: ROYAL_SITE_NAME,
      ogType: 'article',
      section: sectionLabel,
      publishedTime: extractPublishedTime(d),
      image,
    });

    const pathsToWrite = new Set([
      `/content/${safeId}`,
      `/Home/${safeCatCap}/${safePageCap}/${safeId}`,
    ]);

    const tpValues = f.targetPages?.arrayValue?.values || [];
    for (const v of tpValues) {
      const tp = sanitizeSlug(cap(v?.stringValue || ''));
      if (tp && tp !== safePageCap) {
        pathsToWrite.add(`/Home/${safeCatCap}/${tp}/${safeId}`);
      }
    }

    for (const relPath of pathsToWrite) {
      writeSpaEmbedPage(baseDirs, relPath, html);
      routeFileCount += 1;
    }

    postManifest[postId] = canonicalRelPath;
    postCount += 1;
  }

  console.log(
    `[post-share] Generated ${postCount} posts (${routeFileCount} route pages, ${realImageCount} real OG photos)`
  );

  return { posts: postManifest, categoryImages, pageImages };
}
