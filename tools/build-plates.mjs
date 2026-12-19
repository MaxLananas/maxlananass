import sharp from 'sharp';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { ditherImage, Palette } from '@opendisplay/epaper-dithering';

/**
 * Builds the dithered plate artwork from the curated photographic sources in
 * assets/plates/source. For every plate we emit:
 *   - <slug>.webp         the photograph, used by the hover reveal
 *   - <slug>-dither.png  the same photograph reduced to a 4 colour dither
 *   - a manifest that lets the page reveal each original photograph on hover.
 */

const palettes = {
  ink: ['#0b0d09', '#3f4634', '#9aa48c', '#f3f1e4'],
  blue: ['#070a3d', '#2026c9', '#7c82f5', '#eef0ff'],
  lime: ['#12300a', '#3f7a16', '#a8ef25', '#f2ffd0'],
  rust: ['#250c05', '#8a3a1d', '#e0763f', '#ffe6d2'],
  mono: ['#000000', '#3a3a3a', '#a3a3a3', '#ffffff'],
};

const hexToRgb = (hex) => ({
  r: Number.parseInt(hex.slice(1, 3), 16),
  g: Number.parseInt(hex.slice(3, 5), 16),
  b: Number.parseInt(hex.slice(5, 7), 16),
});

const items = JSON.parse(await readFile('tools/plates.json', 'utf8'));
await mkdir('assets/plates', { recursive: true });

const manifest = [];
for (const item of items) {
  const { slug, source, palette: paletteName, mode, alt } = item;
  const colors = palettes[paletteName] || palettes.ink;

  const photoPath = `assets/plates/${slug}.webp`;
  await sharp(source)
    .rotate()
    .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82, effort: 5 })
    .toFile(photoPath);
  const photoMeta = await sharp(photoPath).metadata();

  // A small source keeps the pixel grid chunky and the file tiny.
  const width = 216;
  const { data, info } = await sharp(source)
    .rotate()
    .resize({ width, fit: 'inside' })
    .normalise({ lower: 2, upper: 98 })
    .linear(1.12, -10)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const palette = Palette.fromSrgb(colors.map((hex) => ({ rgb: hexToRgb(hex) })));
  const result = ditherImage({ width: info.width, height: info.height, data }, palette, { mode });

  const rgb = Buffer.alloc(info.width * info.height * 3);
  for (let i = 0; i < result.indices.length; i += 1) {
    const color = result.palette[result.indices[i]];
    rgb[i * 3] = color.r;
    rgb[i * 3 + 1] = color.g;
    rgb[i * 3 + 2] = color.b;
  }

  const ditherPath = `assets/plates/${slug}-dither.png`;
  await sharp(rgb, { raw: { width: info.width, height: info.height, channels: 3 } })
    .png({ palette: true, colors: 8, effort: 10, compressionLevel: 9 })
    .toFile(ditherPath);

  const { size: ditherSize } = await stat(ditherPath);
  const { size: photoSize } = await stat(photoPath);

  manifest.push({
    slug,
    alt,
    palette: paletteName,
    colors,
    mode,
    width: photoMeta.width,
    height: photoMeta.height,
    dither: { src: `${slug}-dither.png`, width: info.width, height: info.height, bytes: ditherSize },
    photo: { src: `${slug}.webp`, width: photoMeta.width, height: photoMeta.height, bytes: photoSize },
  });
  console.log(`${slug.padEnd(12)} photo ${String(photoSize).padStart(6)} B   dither ${String(ditherSize).padStart(6)} B`);
}

await writeFile('assets/plates/manifest.json', `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`\n${manifest.length} plates written to assets/plates/manifest.json`);
