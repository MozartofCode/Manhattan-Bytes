import fs from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const DATA = 'data/curated.json';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
interface Row { id: string; name: string; neighborhood: string; verdict: string }

/**
 * Writes a page for every restaurant, so a shared link works on any static host and
 * shows that restaurant's name and summary in previews. Also publishes the data on its
 * own, which open pages re-read to stay current.
 */
const restaurantPages = (): Plugin => ({
  name: 'restaurant-pages',
  configureServer(server) {
    server.middlewares.use('/places.json', (_req, res) => { res.setHeader('Content-Type', 'application/json'); res.end(fs.readFileSync(DATA)); });
  },
  writeBundle({ dir }) {
    const raw = fs.readFileSync(DATA, 'utf8');
    const html = fs.readFileSync(`${dir}/index.html`, 'utf8');
    fs.writeFileSync(`${dir}/places.json`, raw);
    fs.writeFileSync(`${dir}/404.html`, html);
    for (const p of (JSON.parse(raw) as { places: Row[] }).places) {
      const title = esc(`${p.name}, ${p.neighborhood} | Manhattan Bytes`); const text = esc(p.verdict);
      const page = html
        .replace(/<title>.*?<\/title>/, () => `<title>${title}</title>`)
        .replace(/(<meta (?:name|property)="(?:og:)?description" content=")[^"]*/g, (_m, a: string) => a + text)
        .replace(/(<meta property="og:title" content=")[^"]*/, (_m, a: string) => a + title);
      fs.mkdirSync(`${dir}/r/${p.id}`, { recursive: true });
      fs.writeFileSync(`${dir}/r/${p.id}/index.html`, page);
    }
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), restaurantPages()],
  worker: { format: 'es' },
  build: { chunkSizeWarningLimit: 1400 },
});
