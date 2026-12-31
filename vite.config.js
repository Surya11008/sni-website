import fs from 'fs'
import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const BUILD_VERSION = Date.now().toString(36)

export default defineConfig({
  define: {
    __SNI_BUILD_VERSION__: JSON.stringify(BUILD_VERSION),
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/') ||
            id.includes('/node_modules/react-router/') ||
            id.includes('/node_modules/react-router-dom/') ||
            id.includes('\\node_modules\\react\\') ||
            id.includes('\\node_modules\\react-dom\\') ||
            id.includes('\\node_modules\\scheduler\\') ||
            id.includes('\\node_modules\\react-router\\') ||
            id.includes('\\node_modules\\react-router-dom\\')
          ) {
            return 'react-vendor';
          }
          if (id.includes('firebase') || id.includes('@firebase')) {
            return 'firebase-vendor';
          }
          if (id.includes('lucide-react')) {
            return 'icons-vendor';
          }
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'sni-version-manifest',
      writeBundle(options) {
        const outDir = options?.dir || path.resolve('dist')
        if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true })
        fs.writeFileSync(
          path.join(outDir, 'version.json'),
          JSON.stringify({ version: BUILD_VERSION, builtAt: new Date().toISOString() }, null, 2) + '\n',
          'utf8'
        )
      },
    },
    {
      name: 'html-dev-transform',
      transformIndexHtml: {
        order: 'pre',
        handler(html, ctx) {
          // If in dev server mode or during build preparation, inject /src/main.jsx
          let processed = html
            .replace(/<script type="module" crossorigin src="\/assets\/[^"]+"><\/script>/g, '')
            .replace(/<link rel="stylesheet" crossorigin href="\/assets\/[^"]+">/g, '')
            .replace(/<link rel="modulepreload" crossorigin href="\/assets\/[^"]+">/g, '')
            .replace(/\n{3,}/g, '\n\n');
          if (!processed.includes('/src/main.jsx')) {
            processed = processed.replace('</body>', '  <script type="module" src="/src/main.jsx"></script>\n</body>');
          }
          return processed;
        }
      }
    }
  ],
})
