import fs from 'fs';
import path from 'path';
import { DEFAULT_PORTAL_STRUCTURE } from '../src/config/portalStructure.js';
import {
  DEFAULT_POST_PREVIEW_IMG,
  ROYAL_APPS_SITE_NAME,
  ROYAL_SITE_NAME,
  SITE_ORIGIN,
  applyOgMetaTags,
  formatRoyalDescription,
  formatRoyalTitle,
  guessMimeFromUrl,
} from './ogEmbedUtils.mjs';

const PROJECT_ID = 'sni-org-in';

function cap(str = '') {
  const s = String(str || '').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

function sanitizeSlug(str = '') {
  return String(str || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '');
}

const APP_EMBED_META = [
  {
    slug: 'star-galaxy',
    name: 'Star Galaxy',
    desc: 'Interactive spiritual milestones, team coordination, news & academies at star.sni.org.in.',
    image: 'https://star.sni.org.in/og-image.png?v=1',
  },
  {
    slug: 'exam',
    name: 'Exam Portal',
    desc: 'Online exams, assessments, results, and study evaluations at exam.sni.org.in.',
    image: 'https://exam.sni.org.in/og-image.png?v=2',
  },
  {
    slug: 'evaluation',
    name: 'Evaluation',
    desc: 'Structured ministry evaluations, feedback sheets, and progress insights on SNI.',
    image: DEFAULT_POST_PREVIEW_IMG,
    isDefault: true,
  },
  {
    slug: 'diary',
    name: 'Gospel Diary',
    desc: 'Record testimonies, daily spiritual reflections, and ministry goals on SNI.',
    image: DEFAULT_POST_PREVIEW_IMG,
    isDefault: true,
  },
  {
    slug: 'videos',
    name: 'Videos Library',
    desc: 'Curated sermons, worship sessions, choir recordings, and featured SNI videos.',
    image: DEFAULT_POST_PREVIEW_IMG,
    isDefault: true,
  },
  {
    slug: 'game',
    name: 'SNI Games Hub',
    desc: 'Play Word Search (1000 Stages), Bible Quiz Battle & upcoming interactive games at game.sni.org.in.',
    image: 'https://game.sni.org.in/Images/game-preview.png?v=1',
  },
  {
    slug: 'wordsearch',
    name: 'Word Search (1000 Stages)',
    desc: 'Interactive Scripture Word Search with 1000 stages & live multiplayer rooms on SNI.',
    image: `${SITE_ORIGIN}/Images/wordsearch-preview.png`,
  },
  {
    slug: 'count',
    name: 'Count',
    desc: 'Track preaching counters, calendar goals, and live multi-session QR sync at count.sni.org.in.',
    image: DEFAULT_POST_PREVIEW_IMG,
    isDefault: true,
  },
  {
    slug: 'worship',
    name: 'Worship Companion',
    desc: 'Worship Diary, Service Notes, and Ministry Companion at worship.sni.org.in.',
    image: 'https://worship.sni.org.in/og-image.png?v=2',
  },
  {
    slug: 'info',
    name: 'Info Live Totals',
    desc: 'Live attendance counting with Group / Zion totals, audit stamps, and QR sharing at info.sni.org.in.',
    image: 'https://info.sni.org.in/og-image.png',
  },
  {
    slug: 'days',
    name: 'Days Tracker',
    desc: 'Live countdowns & countups for every moment — with photos, videos, folders & calendar at days.sni.org.in.',
    image: DEFAULT_POST_PREVIEW_IMG,
    isDefault: true,
  },
  {
    slug: 'pbcl',
    name: 'PBCL Tracker',
    desc: 'Daily check tracker for meetings, preaching, connections, visiting, study & Bible chapters at pbcl.sni.org.in.',
    image: 'https://pbcl.sni.org.in/og-image.png',
  },
  {
    slug: 'survey',
    name: 'Survey Pro',
    desc: 'Create, manage, and analyze SNI surveys and forms at s.sni.org.in.',
    image: DEFAULT_POST_PREVIEW_IMG,
    isDefault: true,
  },
  {
    slug: 'attendance',
    name: 'Attendance Workspace',
    desc: 'Fast multi-management & multi-year attendance analytics workspace at att.sni.org.in.',
    image: DEFAULT_POST_PREVIEW_IMG,
    isDefault: true,
  },
  {
    slug: 'care',
    name: 'Care Tracker',
    desc: 'Community & Ministry Care Tracker for member follow-ups and pastoral support at care.sni.org.in.',
    image: DEFAULT_POST_PREVIEW_IMG,
    isDefault: true,
  },
];

async function fetchCustomPortalPages() {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/portal_pages?pageSize=200`;
  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.documents) ? data.documents : [];
  } catch {
    return [];
  }
}

function writeSpaEmbedPage(baseDirs, relUrlPath, html) {
  const cleanParts = relUrlPath.split('/').filter(Boolean);
  for (const baseDir of baseDirs) {
    const dir = path.join(baseDir, ...cleanParts);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
  }
}

function normalizeImageMeta(imgObjOrUrl, isDefaultFlag = false) {
  if (imgObjOrUrl && typeof imgObjOrUrl === 'object' && imgObjOrUrl.url) {
    return imgObjOrUrl;
  }
  const url = typeof imgObjOrUrl === 'string' && imgObjOrUrl.trim() ? imgObjOrUrl.trim() : DEFAULT_POST_PREVIEW_IMG;
  const isDefault = Boolean(isDefaultFlag || url === DEFAULT_POST_PREVIEW_IMG);
  return {
    url,
    type: guessMimeFromUrl(url),
    isDefault,
    ...(isDefault ? { width: 1200, height: 630 } : {}),
  };
}

/**
 * Generates royal static Open Graph / Twitter Card embed pages for:
 *   - All categories (`/category/<slug>/`, `/Home/<Cat>/`)
 *   - All pages & subpages (`/page/<cat>/<slug>/`, `/Home/<Cat>/<Page>/`) — including custom Firestore pages
 *   - All ecosystem apps (`/app/<slug>/`)
 *   - Member dashboard (`/dashboard/`)
 * And writes unified `/share-manifest.json` so client-side share helpers know
 * which URLs already have pre-built static royal embeds.
 */
export async function generateSectionShareArtifacts(
  distDir,
  { posts = {}, albums = {}, photos = {}, categoryImages = {}, pageImages = {} } = {}
) {
  const rootDir = path.resolve('.');
  const indexHtmlPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) return;
  const baseIndexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  const baseDirs = [distDir, rootDir];

  // Clean previous generated section directories
  for (const dirToClean of [
    path.join(distDir, 'category'),
    path.join(rootDir, 'category'),
    path.join(distDir, 'page'),
    path.join(rootDir, 'page'),
    path.join(distDir, 'app'),
    path.join(rootDir, 'app'),
    path.join(distDir, 'dashboard'),
    path.join(rootDir, 'dashboard'),
  ]) {
    if (fs.existsSync(dirToClean)) {
      fs.rmSync(dirToClean, { recursive: true, force: true });
    }
  }

  const defaultImg = normalizeImageMeta(DEFAULT_POST_PREVIEW_IMG, true);
  const categoriesManifest = {};
  const pagesManifest = {};
  const appsManifest = {};

  let pageCount = 0;

  // 1. Categories & Pages from static PORTAL_STRUCTURE
  const seenPages = new Set();
  for (const cat of DEFAULT_PORTAL_STRUCTURE || []) {
    const catSlug = String(cat.categorySlug || '').trim().toLowerCase();
    const safeCat = sanitizeSlug(catSlug);
    if (!safeCat) continue;

    const catTitle = cat.titleEn || cat.titleTe || cap(catSlug);
    const catImg = categoryImages[catSlug] || defaultImg;
    const catUrl = `${SITE_ORIGIN}/category/${safeCat}/`;
    const catHtml = applyOgMetaTags(baseIndexHtml, {
      title: formatRoyalTitle(catTitle, 'SNI'),
      description: formatRoyalDescription({
        badge: 'SNI Category',
        excerpt: cat.descriptionEn || cat.descriptionTe || `Explore ${catTitle} resources on SNI.`,
      }),
      url: catUrl,
      siteName: ROYAL_SITE_NAME,
      ogType: 'website',
      image: catImg,
    });

    writeSpaEmbedPage(baseDirs, `/category/${safeCat}`, catHtml);
    categoriesManifest[catSlug] = `/category/${safeCat}/`;
    pageCount += 1;

    for (const pg of cat.pages || []) {
      const pgSlug = String(pg.pageSlug || '').trim().toLowerCase();
      const safePg = sanitizeSlug(pgSlug);
      if (!safePg) continue;
      const key = `${catSlug}/${pgSlug}`;
      seenPages.add(key);

      const pgTitle = pg.titleEn || pg.titleTe || cap(pgSlug);
      const pgImg = pageImages[key] || catImg || defaultImg;
      const pgUrl = `${SITE_ORIGIN}/page/${safeCat}/${safePg}/`;
      const pgHtml = applyOgMetaTags(baseIndexHtml, {
        title: formatRoyalTitle(`${pgTitle}`, `SNI ${catTitle}`),
        description: formatRoyalDescription({
          badge: `${catTitle} › ${pgTitle}`,
          excerpt: pg.descEn || pg.descTe || `Open ${pgTitle} on SNI Official Portal.`,
        }),
        url: pgUrl,
        siteName: ROYAL_SITE_NAME,
        ogType: 'website',
        image: pgImg,
      });

      writeSpaEmbedPage(baseDirs, `/page/${safeCat}/${safePg}`, pgHtml);
      pagesManifest[key] = `/page/${safeCat}/${safePg}/`;
      pageCount += 1;
    }
  }

  // 2. Custom Pages created in Firestore (`portal_pages`)
  const customDocs = await fetchCustomPortalPages();
  for (const d of customDocs) {
    const f = d.fields || {};
    const catSlug = String(f.categorySlug?.stringValue || 'more').trim().toLowerCase();
    const pgSlug = String(f.pageSlug?.stringValue || d.name.split('/').pop() || '').trim().toLowerCase();
    const safeCat = sanitizeSlug(catSlug);
    const safePg = sanitizeSlug(pgSlug);
    if (!safeCat || !safePg) continue;

    const key = `${catSlug}/${pgSlug}`;
    if (seenPages.has(key)) continue;
    seenPages.add(key);

    const pgTitle = String(f.titleEn?.stringValue || f.title?.stringValue || f.titleTe?.stringValue || cap(pgSlug)).trim();
    const pgDesc = String(f.descEn?.stringValue || f.desc?.stringValue || f.descTe?.stringValue || '').trim();
    const pgImg = pageImages[key] || categoryImages[catSlug] || defaultImg;
    const pgUrl = `${SITE_ORIGIN}/page/${safeCat}/${safePg}/`;

    const pgHtml = applyOgMetaTags(baseIndexHtml, {
      title: formatRoyalTitle(pgTitle, `SNI ${cap(catSlug)}`),
      description: formatRoyalDescription({
        badge: `${cap(catSlug)} › ${pgTitle}`,
        excerpt: pgDesc || `Open ${pgTitle} on SNI Official Portal.`,
      }),
      url: pgUrl,
      siteName: ROYAL_SITE_NAME,
      ogType: 'website',
      image: pgImg,
    });

    writeSpaEmbedPage(baseDirs, `/page/${safeCat}/${safePg}`, pgHtml);
    pagesManifest[key] = `/page/${safeCat}/${safePg}/`;
    pageCount += 1;
  }

  // 3. Ecosystem Apps (`/app/<slug>/`)
  for (const app of APP_EMBED_META) {
    const safeSlug = sanitizeSlug(app.slug);
    if (!safeSlug) continue;
    const appImg = normalizeImageMeta(app.image, app.isDefault);
    const appUrl = `${SITE_ORIGIN}/app/${safeSlug}/`;
    const appHtml = applyOgMetaTags(baseIndexHtml, {
      title: formatRoyalTitle(app.name, 'SNI'),
      description: formatRoyalDescription({
        badge: 'SNI Ecosystem App',
        excerpt: app.desc,
      }),
      url: appUrl,
      siteName: ROYAL_APPS_SITE_NAME,
      ogType: 'website',
      image: appImg,
    });

    writeSpaEmbedPage(baseDirs, `/app/${safeSlug}`, appHtml);
    appsManifest[safeSlug] = `/app/${safeSlug}/`;
    pageCount += 1;
  }

  // 4. Member Dashboard (`/dashboard/`)
  const dashHtml = applyOgMetaTags(baseIndexHtml, {
    title: formatRoyalTitle('Member Dashboard', 'SNI'),
    description: formatRoyalDescription({
      badge: 'Official Member Portal',
      excerpt: 'Access your personalized SNI ministry workspace, bookmarks, and updates.',
    }),
    url: `${SITE_ORIGIN}/dashboard/`,
    siteName: ROYAL_SITE_NAME,
    ogType: 'website',
    image: defaultImg,
  });
  writeSpaEmbedPage(baseDirs, '/dashboard', dashHtml);
  pageCount += 1;

  // 5. Write unified `/share-manifest.json`
  const shareManifest = {
    generatedAt: new Date().toISOString(),
    posts,
    albums,
    photos,
    categories: categoriesManifest,
    pages: pagesManifest,
    apps: appsManifest,
  };
  const json = JSON.stringify(shareManifest, null, 2) + '\n';
  for (const target of [
    path.join(distDir, 'share-manifest.json'),
    path.join(rootDir, 'share-manifest.json'),
    path.join(rootDir, 'public', 'share-manifest.json'),
  ]) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, json, 'utf8');
  }

  console.log(
    `[section-share] Generated ${pageCount} royal pages (${Object.keys(categoriesManifest).length} categories, ${Object.keys(pagesManifest).length} pages, ${Object.keys(appsManifest).length} apps) + share-manifest.json`
  );
}
