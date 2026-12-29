import fs from 'fs';
import path from 'path';
import { generateGalleryShareArtifacts } from './generateGallerySharePages.mjs';
import { generatePostShareArtifacts } from './generatePostSharePages.mjs';
import { generateSectionShareArtifacts } from './generateSectionSharePages.mjs';

const distDir = path.resolve('dist');
const distAssetsDir = path.join(distDir, 'assets');
const rootAssetsDir = path.resolve('assets');
const rootIndex = path.resolve('index.html');
const root404 = path.resolve('404.html');
const distIndex = path.join(distDir, 'index.html');

// 1. Ensure root assets directory exists & clean old assets
if (fs.existsSync(rootAssetsDir)) {
  const existingAssets = fs.readdirSync(rootAssetsDir);
  for (const f of existingAssets) {
    try {
      fs.unlinkSync(path.join(rootAssetsDir, f));
    } catch {
      // ignore
    }
  }
} else {
  fs.mkdirSync(rootAssetsDir, { recursive: true });
}

// 2. Copy dist/assets/* to root assets/
if (fs.existsSync(distAssetsDir)) {
  const files = fs.readdirSync(distAssetsDir);
  for (const file of files) {
    fs.copyFileSync(path.join(distAssetsDir, file), path.join(rootAssetsDir, file));
    console.log(`[postbuild] Synced dist/assets/${file} -> assets/${file}`);
  }
}

// 3. Copy dist/index.html to root index.html, 404.html, and admin.html
if (fs.existsSync(distIndex)) {
  const htmlContent = fs.readFileSync(distIndex, 'utf8');
  fs.writeFileSync(rootIndex, htmlContent, 'utf8');
  fs.writeFileSync(root404, htmlContent, 'utf8');
  fs.writeFileSync(path.resolve('admin.html'), htmlContent, 'utf8');
  fs.writeFileSync(path.join(distDir, 'admin.html'), htmlContent, 'utf8');
  console.log('[postbuild] Synced dist/index.html -> index.html, 404.html & admin.html');
}

// 3b. Sync dist/version.json to root and public so open browsers & PWAs auto-detect new builds
const distVersion = path.join(distDir, 'version.json');
if (fs.existsSync(distVersion)) {
  const versionJson = fs.readFileSync(distVersion, 'utf8');
  fs.writeFileSync(path.resolve('version.json'), versionJson, 'utf8');
  if (fs.existsSync(path.resolve('public'))) {
    fs.writeFileSync(path.resolve('public', 'version.json'), versionJson, 'utf8');
  }
  console.log('[postbuild] Synced dist/version.json -> version.json & public/version.json');
}

// 4. Copy static public files to dist
const publicDir = path.resolve('public');
if (fs.existsSync(publicDir)) {
  const publicFiles = fs.readdirSync(publicDir);
  for (const file of publicFiles) {
    const src = path.join(publicDir, file);
    const dest = path.join(distDir, file);
    if (fs.statSync(src).isFile()) {
      fs.copyFileSync(src, dest);
    }
  }
  console.log('[postbuild] Synced all public files to dist');
}

// 5. Ensure signin.html, join.html, auth.html are synced
const rootAuth = path.resolve('auth.html');
if (fs.existsSync(rootAuth)) {
  const authHtml = fs.readFileSync(rootAuth, 'utf8');
  fs.writeFileSync(path.resolve('signin.html'), authHtml, 'utf8');
  fs.writeFileSync(path.resolve('join.html'), authHtml, 'utf8');
  fs.writeFileSync(path.join(distDir, 'signin.html'), authHtml, 'utf8');
  fs.writeFileSync(path.join(distDir, 'join.html'), authHtml, 'utf8');
  fs.writeFileSync(path.join(distDir, 'auth.html'), authHtml, 'utf8');
  fs.writeFileSync(path.join(publicDir, 'signin.html'), authHtml, 'utf8');
  fs.writeFileSync(path.join(publicDir, 'join.html'), authHtml, 'utf8');
  fs.writeFileSync(path.join(publicDir, 'auth.html'), authHtml, 'utf8');
  console.log('[postbuild] Synced auth.html -> signin.html, join.html in root, dist & public');
}

// 5b. Sync sni-protection.js to root & inject into all HTML pages across website
const publicProtectionJs = path.join(publicDir, 'sni-protection.js');
if (fs.existsSync(publicProtectionJs)) {
  fs.copyFileSync(publicProtectionJs, path.resolve('sni-protection.js'));
  fs.copyFileSync(publicProtectionJs, path.join(distDir, 'sni-protection.js'));
}

function injectProtectionScriptIntoHtmlFiles(baseDir, skipDirs = new Set(['node_modules', '.git', 'scratch', 'g', 'og-images', 'content', 'Home', 'home', 'category', 'page', 'app', 'dashboard'])) {
  if (!fs.existsSync(baseDir)) return 0;
  let updated = 0;
  const entries = fs.readdirSync(baseDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (skipDirs.has(entry.name)) continue;
      updated += injectProtectionScriptIntoHtmlFiles(path.join(baseDir, entry.name), skipDirs);
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      const filePath = path.join(baseDir, entry.name);
      const html = fs.readFileSync(filePath, 'utf8');
      if (!html.includes('/sni-protection.js') && /<\/head>/i.test(html)) {
        const nextHtml = html.replace(/<\/head>/i, '  <script src="/sni-protection.js"></script>\n</head>');
        fs.writeFileSync(filePath, nextHtml, 'utf8');
        updated += 1;
      }
    }
  }
  return updated;
}

const injectedCount =
  injectProtectionScriptIntoHtmlFiles(path.resolve('.')) +
  injectProtectionScriptIntoHtmlFiles(distDir) +
  injectProtectionScriptIntoHtmlFiles(publicDir);
if (injectedCount > 0) {
  console.log(`[postbuild] Injected /sni-protection.js into ${injectedCount} HTML pages`);
}

// 6. Generate static /gallery and /g/album/* + /g/photo/* royal OpenGraph embed pages
const gallerySummary = await generateGalleryShareArtifacts(distDir);

// 7. Generate static /content/* and /Home/<Cat>/<Page>/* royal OpenGraph embed pages for all posts
const postSummary = await generatePostShareArtifacts(distDir);

// 7b. Generate static /category/*, /page/*, /app/*, /dashboard royal embed pages + unified share-manifest.json
await generateSectionShareArtifacts(distDir, {
  posts: postSummary?.posts || {},
  albums: gallerySummary?.albums || {},
  photos: gallerySummary?.photos || {},
  categoryImages: postSummary?.categoryImages || {},
  pageImages: postSummary?.pageImages || {},
});

// 8. Safety sync: ensure any existing static share HTML pages always point to the current build's JS/CSS hashes
if (fs.existsSync(distIndex)) {
  const latestHtml = fs.readFileSync(distIndex, 'utf8');
  const assetTags =
    latestHtml.match(
      /^[ \t]*(?:<script[^>]+src="\/assets\/[^"]+"[^>]*><\/script>|<link[^>]+href="\/assets\/[^"]+"[^>]*>)/gm
    ) || [];
  const assetBlock = assetTags.join('\n');
  if (assetBlock.includes('/assets/index-')) {
    let syncedPages = 0;
    const syncShareHtmlAssets = (dir) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          syncShareHtmlAssets(fullPath);
        } else if (entry.name === 'index.html') {
          const cur = fs.readFileSync(fullPath, 'utf8');
          if (!/\/assets\/index-/.test(cur)) continue;
          const stripped = cur
            .replace(/^[ \t]*<script[^>]+src="\/assets\/[^"]+"[^>]*><\/script>[ \t]*\r?\n?/gm, '')
            .replace(/^[ \t]*<link[^>]+href="\/assets\/[^"]+"[^>]*>[ \t]*\r?\n?/gm, '');
          const next = stripped.replace(/<\/head>/i, `${assetBlock}\n</head>`);
          if (next !== cur) {
            fs.writeFileSync(fullPath, next, 'utf8');
            syncedPages += 1;
          }
        }
      }
    };
    ['Home', 'content', 'gallery', 'g', 'category', 'page', 'app', 'dashboard'].forEach((folder) => syncShareHtmlAssets(path.resolve(folder)));
    if (syncedPages > 0) {
      console.log(`[postbuild] Synced latest asset hashes into ${syncedPages} share HTML pages`);
    }
  }
}
