// node build.mjs: packs the site into one Worker script (dist/worker.mjs) for `wrangler deploy`.
// ponytail: files are inlined because asset uploads fail through this environment's proxy; switch wrangler.jsonc to "assets" when deploying from a normal machine.
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
const types = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', json: 'application/manifest+json', svg: 'image/svg+xml', jpg: 'image/jpeg' };
const files = ['index.html', 'app.css', 'tokens.css', 'base.css', 'app.js', 'manifest.json', 'icon.svg', ...readdirSync('img').map((f) => 'img/' + f)];
const map = Object.fromEntries(files.map((f) => ['/' + f, [types[f.split('.').pop()], readFileSync(f).toString('base64')]]));
mkdirSync('dist', { recursive: true });
writeFileSync('dist/worker.mjs', `const F = ${JSON.stringify(map)};
const bin = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
export default { fetch(req) {
  const p = new URL(req.url).pathname, f = F[p === '/' ? '/index.html' : p];
  if (!f) return new Response('Not found', { status: 404 });
  return new Response(bin(f[1]), { headers: { 'content-type': f[0], 'cache-control': p.startsWith('/img/') ? 'public, max-age=86400' : 'no-cache' } });
} };
`);
console.log('dist/worker.mjs', files.length, 'files');
