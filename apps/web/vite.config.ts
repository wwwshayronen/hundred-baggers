import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Tells the service worker which files make up this version of the app, so a phone keeps the whole app (not just
 * the screens you happened to open) and every release brings a new sw.js that swaps the copy in one go.
 */
function precacheList(): Plugin {
  return {
    name: 'hb-precache-list',
    apply: 'build',
    generateBundle(_, bundle) {
      const sw = bundle['sw.js'];
      if (sw?.type !== 'chunk') return;
      const files = Object.keys(bundle).filter((f) => f.startsWith('assets/')).sort().map((f) => `/${f}`);
      const version = createHash('sha256').update(files.join()).update(readFileSync('index.html')).digest('hex').slice(0, 10);
      sw.code = sw.code.replaceAll('__HB_VERSION__', version).replaceAll('__HB_PRECACHE__', files.join());
    },
  };
}

/** Writes .br and .gz next to every text file; the server sends those (see apps/server/src/http/staticFiles.ts). */
function precompress(): Plugin {
  let outDir = '';
  return {
    name: 'hb-precompress',
    apply: 'build',
    enforce: 'post',
    configResolved(c) { outDir = path.resolve(c.root, c.build.outDir); },
    closeBundle() {
      for (const f of readdirSync(outDir, { recursive: true, encoding: 'utf8' })) {
        if (!/\.(js|css|html|svg|webmanifest)$/.test(f)) continue;
        const file = path.join(outDir, f);
        const raw = readFileSync(file);
        writeFileSync(`${file}.br`, brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }));
        writeFileSync(`${file}.gz`, gzipSync(raw, { level: 9 }));
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), precacheList(), precompress()],
  server: {
    proxy: { '/api': 'http://localhost:8787' },
  },
  build: {
    chunkSizeWarningLimit: 700, // the database library alone is this big; it's cached apart from our own code
    rollupOptions: {
      // The service worker is built from TypeScript and emitted at the site root as /sw.js.
      input: { main: 'index.html', sw: 'src/sw.ts' },
      output: {
        entryFileNames: (chunk) => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js'),
        // Libraries change rarely: in files of their own they stay on the phone when a release changes only our code.
        manualChunks: (id) =>
          /node_modules\/(@?firebase|re2js|idb)\//.test(id) ? 'firebase'
            : /node_modules\/(react|react-dom|scheduler)\//.test(id) ? 'react'
              : undefined,
      },
    },
  },
});
