/* The Light Codes page shows 68 artworks at once, small. The full pictures are
   1200 px, which made a phone download and hold several megabytes for a list of
   thumbnails. This writes a 540 px copy of each (three times its size on a
   phone). Run it again after changing a file in public/images/light-codes. */
import { mkdirSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

const source = new URL('../public/images/light-codes/', import.meta.url).pathname;
const target = `${source}small/`;
mkdirSync(target, { recursive: true });
for (const file of readdirSync(source).filter((name) => name.endsWith('.png'))) {
  await sharp(source + file)
    .resize({ width: 540, height: 540, fit: 'inside' })
    .webp({ quality: 80, effort: 6 })
    .toFile(target + file.replace('.png', '.webp'));
}
