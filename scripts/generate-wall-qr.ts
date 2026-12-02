/**
 * Intention wall QR plaque, for a piece shown in public.
 *
 * Usage:
 *   npm run generate:wall-qr -- UL-104 [UL-105 ...]
 *
 * Writes one SVG per piece to scripts/output/wall-qr/<pieceId>.svg: the
 * piece's title, one line of invitation, and a QR that encodes
 * https://mandalacodes.com/qr/wall/<pieceId>. That short path redirects to
 * the wall page (functions/qr/wall/[[path]].js), so the destination can move
 * without reprinting. The QR carries only the public piece id.
 */
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import QRCode from 'qrcode';
import { FULL_ARCHIVE } from '../data/mockData';

const BASE_URL = 'https://mandalacodes.com';
const W = 85; // mm
const H = 120; // mm
const PAPER = '#F7F3EA';
const INK = '#1F1B16';
const MUTED = '#7A6F60';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function plaque(pieceId: string, title: string): Promise<string> {
  const url = `${BASE_URL}/qr/wall/${encodeURIComponent(pieceId)}`;
  const qr = await QRCode.toString(url, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: INK, light: PAPER },
  });
  const inner = qr.replace(/^[\s\S]*?<svg[^>]*viewBox="([^"]+)"[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const viewBox = /viewBox="([^"]+)"/.exec(qr)?.[1] ?? '0 0 33 33';
  const size = 56;
  const x = (W - size) / 2;
  const y = 40;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${PAPER}"/>
  <text x="${W / 2}" y="16" text-anchor="middle" font-family="Cinzel, Palatino, serif" font-size="5" letter-spacing="0.6" fill="${INK}">${esc(title)}</text>
  <text x="${W / 2}" y="27" text-anchor="middle" font-family="'Cormorant Garamond', Garamond, Georgia, serif" font-size="4.6" fill="${INK}">Leave your intention in this piece</text>
  <text x="${W / 2}" y="33" text-anchor="middle" font-family="'Cormorant Garamond', Garamond, Georgia, serif" font-size="3.6" fill="${MUTED}">and read what others left here</text>
  <svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${viewBox}" shape-rendering="crispEdges">${inner}</svg>
  <text x="${W / 2}" y="${y + size + 10}" text-anchor="middle" font-family="Lato, Helvetica, sans-serif" font-size="3" letter-spacing="1.2" fill="${MUTED}">MANDALACODES.COM/WALL</text>
</svg>
`;
}

async function main() {
  const ids = process.argv.slice(2).filter((a) => a !== '--');
  if (ids.length === 0) {
    console.error('Name at least one piece id, e.g. npm run generate:wall-qr -- UL-104');
    process.exit(1);
  }
  const outDir = join(process.cwd(), 'scripts', 'output', 'wall-qr');
  mkdirSync(outDir, { recursive: true });
  for (const id of ids) {
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id)) {
      console.error(`Skipped "${id}": not a piece id`);
      continue;
    }
    const art = FULL_ARCHIVE.find((a) => a.id === id);
    const title = art ? art.title.replace(/\s*-\s*\d+$/, '') : id;
    const file = join(outDir, `${id}.svg`);
    writeFileSync(file, await plaque(id, title), 'utf8');
    console.log(`${file}${art ? '' : '  (not in the archive; titled by its id)'}`);
  }
}

main();
