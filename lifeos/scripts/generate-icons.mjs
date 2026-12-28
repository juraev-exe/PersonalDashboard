// Makes every icon of the website, the Android app and the Windows app from one drawing.
// Run it after changing the drawing: node scripts/generate-icons.mjs
// Then, for Windows: npx tauri icon app-icon.png
import sharp from 'sharp';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const GREEN = '#1E3823';
const LEAF = '#C2D4A6';

/** The leaf on its own. `vein` is the colour of the line through it. */
const leaf = (color, vein) => `
  <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" fill="${color}"/>
  <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
  ${vein ? `<path d="M6.4 15.2C9.5 14.52 12 13 13 12" fill="none" stroke="${vein}" stroke-width="1.6" stroke-linecap="round"/>` : ''}`;

/** `size`: pixels. `scale`: how much of the picture the leaf fills. `radius`: corner, as a part of the size. */
function icon({ size, scale, background, radius = 0, color = LEAF, vein = GREEN }) {
  const inner = 24 / scale;
  const offset = (inner - 23) / 2;
  const corner = radius * inner;
  return sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${inner} ${inner}">
      ${background ? `<rect width="${inner}" height="${inner}" rx="${corner}" fill="${background}"/>` : ''}
      <g transform="translate(${offset} ${offset})">${leaf(color, vein)}</g></svg>`)
  ).png();
}

async function write(file, options) {
  const target = path.join(root, file);
  mkdirSync(path.dirname(target), { recursive: true });
  await icon(options).toFile(target);
  console.log('wrote', file);
}

const pwa = 'public/icons/pwa';
await write(`${pwa}/icon-192.png`, { size: 192, scale: 0.6, background: GREEN, radius: 0.23 });
await write(`${pwa}/icon-512.png`, { size: 512, scale: 0.6, background: GREEN, radius: 0.23 });
// Android cuts its own shape out of this one, so the leaf stays well inside.
await write(`${pwa}/maskable-icon-512.png`, { size: 512, scale: 0.48, background: GREEN });
await write(`${pwa}/apple-touch-icon.png`, { size: 180, scale: 0.6, background: GREEN });
await write('app-icon.png', { size: 1024, scale: 0.6, background: GREEN, radius: 0.23 });

const res = 'android/app/src/main/res';
if (existsSync(path.join(root, res))) {
  for (const [density, factor] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
    await write(`${res}/mipmap-${density}/ic_launcher.png`, { size: 48 * factor, scale: 0.6, background: GREEN, radius: 0.23 });
    await write(`${res}/mipmap-${density}/ic_launcher_round.png`, { size: 48 * factor, scale: 0.55, background: GREEN, radius: 0.5 });
    await write(`${res}/mipmap-${density}/ic_launcher_foreground.png`, { size: 108 * factor, scale: 0.4 });
    // The small icon next to the clock may only be white on transparent.
    await write(`${res}/drawable-${density}/ic_stat_lifeos.png`, { size: 24 * factor, scale: 0.92, color: '#FFFFFF', vein: null });
  }
}
