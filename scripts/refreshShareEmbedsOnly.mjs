/**
 * Safe CI-only share embed refresher.
 * Regenerates static royal Open Graph HTML pages & OG thumbnails from Firestore
 * WITHOUT running `vite build` or overwriting `assets/`, `index.html`, `404.html`, or `admin.html`.
 * This guarantees GitHub Actions can NEVER overwrite the production JS bundle with empty env vars.
 */
import fs from 'fs';
import path from 'path';
import { generateGalleryShareArtifacts } from './generateGallerySharePages.mjs';
import { generatePostShareArtifacts } from './generatePostSharePages.mjs';
import { generateSectionShareArtifacts } from './generateSectionSharePages.mjs';

const rootDir = path.resolve('.');
const rootIndexHtml = path.join(rootDir, 'index.html');
const distDir = path.join(rootDir, 'dist');
const distIndexHtml = path.join(distDir, 'index.html');

if (!fs.existsSync(rootIndexHtml)) {
  console.error('[share-refresh] Missing root index.html — aborting.');
  process.exit(1);
}

// Stage root index.html inside dist/index.html so existing generators reuse the live asset hashes
fs.mkdirSync(distDir, { recursive: true });
fs.copyFileSync(rootIndexHtml, distIndexHtml);

const gallerySummary = await generateGalleryShareArtifacts(distDir);
const postSummary = await generatePostShareArtifacts(distDir);
await generateSectionShareArtifacts(distDir, {
  posts: postSummary?.posts || {},
  albums: gallerySummary?.albums || {},
  photos: gallerySummary?.photos || {},
  categoryImages: postSummary?.categoryImages || {},
  pageImages: postSummary?.pageImages || {},
});

console.log('[share-refresh] Completed safely without touching assets/ or root index.html.');
