import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT_DIR = process.cwd();
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const EXCLUDED_PNG_FILES = new Set([
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
  'logo.webp.png',
  'tray.wbep.png',
]);

const PWA_ICONS = [
  { filename: 'icon-192.png', size: 192 },
  { filename: 'icon-512.png', size: 512 },
  { filename: 'apple-touch-icon.png', size: 180 },
];

/**
 * Recursively collect all eligible .png files under dir.
 */
async function collectPngFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const results = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await collectPngFiles(fullPath)));
    } else if (
      entry.isFile() &&
      entry.name.toLowerCase().endsWith('.png') &&
      !EXCLUDED_PNG_FILES.has(entry.name)
    ) {
      results.push(fullPath);
    }
  }

  return results.sort();
}

/**
 * Compress a single PNG into a sibling WebP file without modifying the source PNG.
 */
async function convertPngToWebp(pngPath) {
  const filename = path.basename(pngPath);
  const webpPath = pngPath.replace(/\.png$/i, '.webp');
  const isDipThumbnail = filename.startsWith('dip-');
  const maxWidth = isDipThumbnail ? 320 : 1000;

  const beforeStat = await fs.stat(pngPath);
  await sharp(pngPath)
    .resize({ width: maxWidth, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(webpPath);

  const afterStat = await fs.stat(webpPath);
  const meta = await sharp(webpPath).metadata();
  if (!afterStat.size || meta.format !== 'webp') {
    throw new Error(`Invalid WebP output generated for ${webpPath}`);
  }

  const relPng = path.relative(ROOT_DIR, pngPath).replace(/\\/g, '/');
  const relWebp = path.relative(ROOT_DIR, webpPath).replace(/\\/g, '/');
  const savedPct = (((beforeStat.size - afterStat.size) / beforeStat.size) * 100).toFixed(1);

  console.log(
    `${relPng} (${beforeStat.size} B) -> ${relWebp} (${afterStat.size} B) [${savedPct}% saved, ${meta.width}x${meta.height}]`,
  );

  return {
    relPng,
    relWebp,
    beforeBytes: beforeStat.size,
    afterBytes: afterStat.size,
  };
}

/**
 * Generate square PWA icons from public/logo.png with #0B0B0F dark padding.
 */
async function generatePwaIcons() {
  const logoPath = path.join(PUBLIC_DIR, 'logo.png');
  const trimmedLogoBuffer = await sharp(logoPath).trim().toBuffer();

  console.log('\nGenerating PWA icons from public/logo.png...');
  for (const { filename, size } of PWA_ICONS) {
    const outPath = path.join(PUBLIC_DIR, filename);
    const innerSize = Math.round(size * 0.8);

    const resizedLogo = await sharp(trimmedLogoBuffer)
      .resize({
        width: innerSize,
        height: innerSize,
        fit: 'contain',
        background: { r: 11, g: 11, b: 15, alpha: 0 },
      })
      .toBuffer();

    await sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: '#0B0B0F',
      },
    })
      .composite([{ input: resizedLogo, gravity: 'center' }])
      .png({ compressionLevel: 9 })
      .toFile(outPath);

    const stat = await fs.stat(outPath);
    const meta = await sharp(outPath).metadata();
    console.log(`public/${filename}: ${stat.size} B (${meta.width}x${meta.height})`);
  }
}

async function main() {
  const pngFiles = await collectPngFiles(PUBLIC_DIR);
  if (pngFiles.length === 0) {
    console.log('No eligible PNG files found in public/.');
    return;
  }

  console.log(`Optimizing ${pngFiles.length} PNG images to WebP...\n`);
  const results = [];
  for (const pngPath of pngFiles) {
    results.push(await convertPngToWebp(pngPath));
  }

  const totalBefore = results.reduce((sum, item) => sum + item.beforeBytes, 0);
  const totalAfter = results.reduce((sum, item) => sum + item.afterBytes, 0);
  const totalSaved = totalBefore - totalAfter;
  const totalSavedPct = ((totalSaved / totalBefore) * 100).toFixed(1);

  console.log('\nSummary:');
  console.log(`Converted files: ${results.length}`);
  console.log(`Total PNG before: ${totalBefore} bytes (${(totalBefore / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`Total WebP after: ${totalAfter} bytes (${(totalAfter / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`Total saved:      ${totalSaved} bytes (${(totalSaved / 1024 / 1024).toFixed(2)} MB, ${totalSavedPct}%)`);

  await generatePwaIcons();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
