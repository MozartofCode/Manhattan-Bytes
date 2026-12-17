import fs from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const DATA = 'data/curated.json';
/** Where the site lives, for link previews and search engines. Vercel fills this in by itself; elsewhere set SITE_URL. */
const domain = process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
const site = domain?.replace(/\/+$/, '') ?? '';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
interface Row { id: string; name: string; neighborhood: string; address: string; cuisine: string[]; verdict: string }

/** The licenses of everything that ends up in the built site, which those licenses ask us to pass on. */
function licenses(): string {
  const { packages } = JSON.parse(fs.readFileSync('package-lock.json', 'utf8')) as { packages: Record<string, { version: string; license?: string; dev?: boolean; optional?: boolean }> };
  const parts = ['Manhattan Bytes is built on these open source packages.'];
  for (const [path, p] of Object.entries(packages)) {
    if (!path || p.dev || p.optional || !fs.existsSync(path)) continue;
    const file = fs.readdirSync(path).find((f) => /^(licen[cs]e|copying)/i.test(f));
    parts.push(`${'='.repeat(72)}\n${path.replace(/^.*node_modules\//, '')} ${p.version} (${p.license ?? 'see below'})\n\n${file ? fs.readFileSync(`${path}/${file}`, 'utf8').trim() : 'No license file in the package.'}`);
  }
  return `${parts.join('\n\n')}\n`;
}

/**
 * Writes a page for every restaurant, so a shared link works on any static host and
 * shows that restaurant's name and summary in previews. Also publishes the data on its
 * own, which open pages re-read to stay current, and the licenses we have to pass on.
 */
const restaurantPages = (): Plugin => ({
  name: 'restaurant-pages',
  configureServer(server) {
    server.middlewares.use('/places.json', (_req, res) => { res.setHeader('Content-Type', 'application/json'); res.end(fs.readFileSync(DATA)); });
    server.middlewares.use('/licenses.txt', (_req, res) => { res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.end(licenses()); });
  },
  writeBundle({ dir }) {
    // The build once dropped the blur behind the panels, which leaves map labels showing through the text.
    const css = fs.readdirSync(`${dir}/assets`).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(`${dir}/assets/${f}`, 'utf8')).join('');
    if (!/[;{]backdrop-filter:blur/.test(css)) throw new Error('The panels lost their blur: check .glass in tokens.css');
    const raw = fs.readFileSync(DATA, 'utf8');
    const { places } = JSON.parse(raw) as { places: Row[] };
    const html = fs.readFileSync(`${dir}/index.html`, 'utf8').replace('content="/share.png"', `content="${site}/share.png"`);
    // The address of each page, once we know the site's own.
    const at = (page: string, path: string) => (site ? page.replace('</title>', `</title>\n    <link rel="canonical" href="${site}${path}" />\n    <meta property="og:url" content="${site}${path}" />`) : page);
    fs.writeFileSync(`${dir}/places.json`, JSON.stringify(JSON.parse(raw)));
    fs.writeFileSync(`${dir}/licenses.txt`, licenses());
    fs.writeFileSync(`${dir}/404.html`, html.replace('<title>', '<meta name="robots" content="noindex" />\n    <title>'));
    fs.writeFileSync(`${dir}/index.html`, at(html, '/'));
    for (const p of places) {
      const title = esc(`${p.name}, ${p.neighborhood} | Manhattan Bytes`);
      const text = esc(`${p.verdict ? `${p.verdict} ` : ''}${upper(p.cuisine[0] ?? 'food')} in ${p.neighborhood}, at ${p.address}.`);
      const page = html
        .replace(/<title>.*?<\/title>/, () => `<title>${title}</title>`)
        .replace(/(<meta (?:name|property)="(?:og:)?description" content=")[^"]*/g, (_m, a: string) => a + text)
        .replace(/(<meta property="og:title" content=")[^"]*/, (_m, a: string) => a + title);
      fs.mkdirSync(`${dir}/r/${p.id}`, { recursive: true });
      fs.writeFileSync(`${dir}/r/${p.id}/index.html`, at(page, `/r/${p.id}`));
    }
    fs.writeFileSync(`${dir}/robots.txt`, `User-agent: *\nAllow: /\n${site ? `\nSitemap: ${site}/sitemap.xml\n` : ''}`);
    if (site) fs.writeFileSync(`${dir}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', '/about/', ...places.map((p) => `/r/${p.id}`)].map((u) => `<url><loc>${site}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
  },
});

// `npm run preview` answers with the same security headers as the real site, so a blocked request shows up here first.
const everywhere = (JSON.parse(fs.readFileSync('vercel.json', 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] }).headers.find((h) => h.source === '/(.*)')!;

export default defineConfig({
  plugins: [react(), tailwindcss(), restaurantPages()],
  define: { __COUNT_VISITS__: JSON.stringify(process.env.VERCEL_ENV === 'production') },
  worker: { format: 'es' },
  build: { chunkSizeWarningLimit: 3000, rolldownOptions: { input: ['index.html', 'about/index.html'] } },
  preview: { headers: Object.fromEntries(everywhere.headers.map((h) => [h.key, h.value])) },
});
