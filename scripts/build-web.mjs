// Builds the installable web app into dist/.
//
//   npm run build:web                                   site served from the domain root
//   EXPO_BASE_URL=/Adventurer-s-Codex npm run build:web site served from a sub-path (GitHub Pages)
//
// After Expo's export this adds what browsers need to install the app and run it offline:
// a web manifest, a service worker that stores every file of the build, icons and
// home-screen tags in index.html, and a 404.html so deep links work on static hosts.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '');
const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;

if (base && !base.startsWith('/')) {
  console.error(`EXPO_BASE_URL must start with "/" (got "${base}").`);
  process.exit(1);
}

if (!process.argv.includes('--skip-export')) {
  const result = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', 'dist', '--clear'], {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// 1. Web manifest
const manifest = {
  id: `${base}/`,
  name: app.web?.name ?? app.name,
  short_name: app.web?.shortName ?? app.name,
  description: app.description,
  start_url: `${base}/`,
  scope: `${base}/`,
  display: 'standalone',
  orientation: 'any',
  background_color: app.web?.backgroundColor ?? app.backgroundColor,
  theme_color: app.web?.themeColor ?? app.backgroundColor,
  categories: ['games', 'entertainment', 'productivity'],
  icons: [
    { src: `${base}/icons/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: `${base}/icons/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: `${base}/icons/maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
writeFileSync(join(dist, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

// 2. Home-screen tags and service worker registration in index.html
const indexPath = join(dist, 'index.html');
// Remove anything a previous run added, so running this again is safe.
let html = readFileSync(indexPath, 'utf8')
  .replace(/\s*<!-- install -->[\s\S]*?<!-- \/install -->/, '')
  .replace(/\s*<meta name="theme-color"[^>]*>/, '');
const head = [
  `<meta name="description" content="${escapeHtml(app.description ?? '')}">`,
  `<meta name="theme-color" content="${manifest.theme_color}">`,
  `<link rel="manifest" href="${base}/manifest.webmanifest">`,
  `<link rel="apple-touch-icon" href="${base}/icons/apple-touch-icon.png">`,
  `<meta name="mobile-web-app-capable" content="yes">`,
  `<meta name="apple-mobile-web-app-capable" content="yes">`,
  `<meta name="apple-mobile-web-app-title" content="${escapeHtml(manifest.short_name)}">`,
  `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`,
  `<style>html,body{background:${manifest.background_color}}</style>`,
  `<script>if('serviceWorker' in navigator){addEventListener('load',function(){navigator.serviceWorker.register('${base}/sw.js',{scope:'${base}/'}).catch(function(e){console.warn('Offline support unavailable:',e)})})}</script>`,
].join('\n    ');
html = html.replace('</head>', `    <!-- install -->\n    ${head}\n    <!-- /install -->\n  </head>`);
writeFileSync(indexPath, html);

// GitHub Pages serves 404.html for unknown paths, which lets deep links open the app.
copyFileSync(indexPath, join(dist, '404.html'));
// Stop GitHub Pages' Jekyll step from hiding the _expo folder.
writeFileSync(join(dist, '.nojekyll'), '');

// 3. Service worker that stores every file in the build
const skip = new Set(['sw.js', '404.html', '.nojekyll', 'metadata.json']);
const files = walk(dist).filter((f) => !skip.has(f));
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join(dist, f)));
const version = hash.digest('hex').slice(0, 12);
// Write paths exactly as the browser will request them (it leaves [id] unencoded).
const precache = files.map((f) => (f === 'index.html' ? `${base}/` : new URL(`${base}/${f}`, 'https://x').pathname));

const sw = readFileSync(join(root, 'scripts', 'sw-template.js'), 'utf8')
  .replace('__VERSION__', version)
  .replace('__BASE__', base)
  .replace('[/*__PRECACHE__*/]', JSON.stringify(precache, null, 2));
writeFileSync(join(dist, 'sw.js'), sw);

const size = files.reduce((n, f) => n + statSync(join(dist, f)).size, 0);
console.log(
  `\nInstallable web app ready in dist/ (base "${base || '/'}", ${files.length} files, ` +
    `${(size / 1024 / 1024).toFixed(1)} MB stored for offline use, version ${version}).`,
);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [relative(dist, full).split(sep).join('/')];
  });
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}
