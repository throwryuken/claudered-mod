#!/usr/bin/env node
// Build the playable site (tools/build_dist.js) plus the favicon/manifest set the raw
// checkout is missing, copy them into android/app/src/main/assets/, stamp the Back->B
// bridge into the packaged index.html only, and write launcher mipmaps from the same
// pixel POKé BALL the site uses. Does not touch game source.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const ASSETS = path.join(__dirname, 'app/src/main/assets');
const RES = path.join(__dirname, 'app/src/main/res');
const BRIDGE = path.join(__dirname, 'back-bridge.js');

function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status || 1);
}

console.log('1/4  tools/build_dist.js  (index.html + src/ + preview.png)');
run(process.execPath, [path.join(ROOT, 'tools/build_dist.js')]);

// Favicon set: same pixel POKé BALL as tools/build_site.js (ball / padded / ico / svg).
console.log('2/4  favicons + manifest into dist/');
const H = require(path.join(ROOT, 'tools/headless.js'));
const G = H.loadGame({ search: '?map=PalletTown&x=5&y=6' }).G;
G.boot();
const { Surface, hex } = G.gfx;

function ball(N) {
  const s = new Surface(N, N), R = N / 2 - 0.5, ow = Math.max(1, Math.round(N / 16)), band = Math.max(0.6, N / 22), cr = N * 0.17;
  const red = hex('#e04848'), redL = hex('#f47a6e'), redD = hex('#a82c34'), white = hex('#f8f8f8'), grey = hex('#c8c8d8'), ink = hex('#1b1a2e');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x + 0.5 - N / 2, dy = y + 0.5 - N / 2, d = Math.hypot(dx, dy);
    if (d > R + 0.5) continue;
    let c = dy < 0 ? (dx < -R * 0.25 && dy < -R * 0.35 ? redL : dx > R * 0.35 ? redD : red) : (dx > R * 0.35 ? grey : white);
    if (Math.abs(dy) < band || d > R + 0.5 - ow) c = ink;
    if (d < cr + ow) c = d < cr ? (d < cr * 0.55 ? white : white) : ink;
    if (d < cr && d > cr - ow * 0.9) c = ink;
    if (d < cr - ow * 0.9) c = white;
    s.pset(x, y, c);
  }
  return s;
}
function padded(N, art, pad) {
  const s = new Surface(N, N);
  s.rect(0, 0, N, N, hex('#0d0c16'));
  const b = ball(art), k = Math.floor((N - pad * 2) / art), o = Math.floor((N - art * k) / 2);
  for (let y = 0; y < art; y++) for (let x = 0; x < art; x++) {
    const c = b.data[y * art + x];
    if (c >>> 24) s.rect(o + x * k, o + y * k, k, k, c);
  }
  return s;
}
const png = (surf, file, scale) => {
  const p = path.join(DIST, file);
  H.savePNG(surf, p, scale || 1);
  return fs.readFileSync(p);
};
const icons = [16, 32, 48].map(n => png(ball(n), `favicon-${n}.png`));
{
  const head = Buffer.alloc(6 + 16 * icons.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(icons.length, 4);
  let off = head.length;
  [16, 32, 48].forEach((n, i) => {
    const e = 6 + i * 16;
    head[e] = n; head[e + 1] = n;
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(icons[i].length, e + 8); head.writeUInt32LE(off, e + 12);
    off += icons[i].length;
  });
  fs.writeFileSync(path.join(DIST, 'favicon.ico'), Buffer.concat([head, ...icons]));
}
{
  const b = ball(32);
  let rects = '';
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32;) {
    const c = b.data[y * 32 + x];
    if (!(c >>> 24)) { x++; continue; }
    let w = 1;
    while (x + w < 32 && b.data[y * 32 + x + w] === c) w++;
    rects += `<rect x="${x}" y="${y}" width="${w}" height="1" fill="#${[c & 255, (c >>> 8) & 255, (c >>> 16) & 255].map(v => v.toString(16).padStart(2, '0')).join('')}"/>`;
    x += w;
  }
  fs.writeFileSync(path.join(DIST, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">${rects}</svg>`);
}
png(padded(180, 32, 18), 'apple-touch-icon.png');
png(padded(192, 32, 20), 'icon-192.png');
png(padded(512, 32, 56), 'icon-512.png');
fs.writeFileSync(path.join(DIST, 'site.webmanifest'), JSON.stringify({
  name: 'POKéMON THROWRYUKEN EDITION',
  short_name: 'THROWRYUKEN',
  description: 'Pokémon Red, remade from raw pixels. Offline Android build.',
  start_url: './',
  display: 'fullscreen',
  orientation: 'landscape',
  background_color: '#0d0c16',
  theme_color: '#0d0c16',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
  ]
}, null, 2));

console.log('3/4  copy dist/ -> android/app/src/main/assets/ (game + icons only)');
fs.rmSync(ASSETS, { recursive: true, force: true });
fs.mkdirSync(ASSETS, { recursive: true });
const WANT = new Set([
  'index.html', 'preview.png', 'favicon.ico', 'favicon.svg',
  'favicon-16.png', 'favicon-32.png', 'favicon-48.png',
  'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'site.webmanifest'
]);
for (const name of fs.readdirSync(DIST)) {
  const src = path.join(DIST, name);
  if (name === 'src' && fs.statSync(src).isDirectory()) {
    fs.cpSync(src, path.join(ASSETS, 'src'), { recursive: true });
    continue;
  }
  if (WANT.has(name) && fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(ASSETS, name));
}
fs.copyFileSync(BRIDGE, path.join(ASSETS, '__android_bridge.js'));
let html = fs.readFileSync(path.join(ASSETS, 'index.html'), 'utf8');
if (!html.includes('__android_bridge.js')) {
  html = html.replace('</body>', '<script src="__android_bridge.js"></script>\n</body>');
  fs.writeFileSync(path.join(ASSETS, 'index.html'), html);
}

console.log('4/4  launcher mipmaps from the same POKé BALL');
const mips = [
  ['mipmap-mdpi', 48, 16, 5],
  ['mipmap-hdpi', 72, 16, 8],
  ['mipmap-xhdpi', 96, 32, 10],
  ['mipmap-xxhdpi', 144, 32, 16],
  ['mipmap-xxxhdpi', 192, 32, 20]
];
for (const [dir, n, art, pad] of mips) {
  const destDir = path.join(RES, dir);
  fs.mkdirSync(destDir, { recursive: true });
  H.savePNG(padded(n, art, pad), path.join(destDir, 'ic_launcher.png'));
}

let bytes = 0;
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p); else bytes += st.size;
  }
})(ASSETS);
console.log('assets ready:', (bytes / 1048576).toFixed(2), 'MB under android/app/src/main/assets/');
