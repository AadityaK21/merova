import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

export const PAGES = ['index', 'contact', 'brand', 'privacy', 'terms', 'refund', 'shipping', 'delete-account', 'foundry', 'work/foundry', 'work/after-you', 'work/balloon-dog', '404'];
const read = f => fs.readFileSync(path.resolve(import.meta.dirname, f), 'utf8');
const attr = s => s.trim().replace(/&(?!\w+;)/g, '&amp;').replace(/"/g, '&quot;');
// <!-- @head path | title | description | theme colour -->, <!-- @bar -->, <!-- @papers -->, <!-- @doc name -->
function partials(html) {
  return html
    .replace(/<!-- @head (.+?) -->/s, (_, a) => { const [url, title, desc, color] = a.split(' | '); return read('src/partials/head.html').replaceAll('{url}', attr(url)).replaceAll('{title}', attr(title)).replaceAll('{desc}', attr(desc)).replaceAll('{color}', attr(color)); })
    .replace('<!-- @bar -->', () => read('src/partials/bar.html')).replace('<!-- @papers -->', () => read('src/partials/papers.html'))
    .replace(/<!-- @doc ([\w-]+) -->/, (_, d) => read(`src/docs/${d}.html`))
    .replace(/<!--[\s\S]*?-->\n?/g, '');
}
// the live site serves /fit, not /fit.html; do the same locally
const clean = root => s => { s.middlewares.use((req, _res, next) => { const [u, q] = req.url.split('?'); if (/^\/[\w/-]*[\w-]$/.test(u) && fs.existsSync(path.join(root(s), u.slice(1) + '.html'))) req.url = u + '.html' + (q ? '?' + q : ''); next(); }); };

// preview answers with the same security headers as the live site, so a blocked script shows up here first
const live = Object.fromEntries(read('public/_headers').split(/^\/.*$/m)[1].trim().split(/\r?\n/).map(l => l.trim().replace('; upgrade-insecure-requests', '').split(/: (.*)/s)).filter(([k]) => k !== 'Strict-Transport-Security'));

export default defineConfig({
  preview: { headers: live },
  plugins: [{
    // Rapier ships its engine as 4 MB of base64 text. Point it at the real .wasm file instead: a quarter smaller, and it streams.
    name: 'rapier-as-a-file', apply: 'build', enforce: 'pre',
    transform(code, id) {
      if (!/rapier3d-compat[\\/]dist[\\/]rapier\.mjs$/.test(id)) return;
      const out = code.replace(/\w+\.toByteArray\("AGFzbQ[A-Za-z0-9+/=]+"\)\.buffer/, '__rapierWasm'); if (out === code) throw new Error('Rapier changed its layout; update vite.config.js');
      return { code: `import __rapierWasm from './rapier_wasm3d_bg.wasm?url';\n${out}`, map: null };
    },
  }, {
    name: 'the-building',
    transformIndexHtml: { order: 'pre', handler: partials },
    configureServer: clean(s => s.config.root), configurePreviewServer: clean(s => path.resolve(s.config.root, s.config.build.outDir)),
    handleHotUpdate({ file, server }) { if (/src.(partials|docs)/.test(file)) server.ws.send({ type: 'full-reload' }); },
  }],
  build: {
    target: 'es2022', assetsDir: 'build', assetsInlineLimit: 0, chunkSizeWarningLimit: 2500, modulePreload: { polyfill: false },
    rollupOptions: { input: Object.fromEntries(PAGES.map(p => [p, path.resolve(import.meta.dirname, p + '.html')])) },
  },
});
