import sharp from 'sharp';
import { ditherImage, Palette } from '@opendisplay/epaper-dithering';
import { stat, copyFile, mkdir } from 'node:fs/promises';

const palette = Palette.fromSrgb(['#14231a', '#56714a', '#c7c9a2', '#f2efe3'].map((hex) => ({
  rgb: { r: Number.parseInt(hex.slice(1, 3), 16), g: Number.parseInt(hex.slice(3, 5), 16), b: Number.parseInt(hex.slice(5, 7), 16) },
})));
const stories = ['fawe', 'student', 'gwadloup', 'iprof', 'colorflow', 'built-worlds', 'riptide'];
await mkdir('assets/vendor', { recursive: true });
await copyFile('node_modules/lenis/dist/lenis.min.js', 'assets/vendor/lenis.min.js');
await copyFile('node_modules/lenis/dist/lenis.css', 'assets/vendor/lenis.css');
await copyFile('node_modules/lenis/LICENSE', 'assets/vendor/LENIS-LICENSE.txt');

for (const slug of stories) {
  const photo = `assets/notes/${slug}-cover.webp`;
  const dither = `assets/notes/${slug}-dither.png`;

  // A small four-colour Floyd–Steinberg plate gives the photographs a tactile,
  // print-like texture without flattening the actual image used underneath.
  const { data, info } = await sharp(photo)
    .rotate()
    .resize({ width: 280, height: 190, fit: 'inside' })
    .normalise({ lower: 2, upper: 98 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const result = ditherImage({ width: info.width, height: info.height, data }, palette, { mode: 'floyd_steinberg' });
  const rgb = Buffer.alloc(info.width * info.height * 3);
  for (let index = 0; index < result.indices.length; index += 1) {
    const color = result.palette[result.indices[index]];
    rgb[index * 3] = color.r;
    rgb[index * 3 + 1] = color.g;
    rgb[index * 3 + 2] = color.b;
  }
  await sharp(rgb, { raw: { width: info.width, height: info.height, channels: 3 } })
    .png({ palette: true, colors: 4, effort: 10, compressionLevel: 9 })
    .toFile(dither);

  const photoSize = (await stat(photo)).size;
  const ditherSize = (await stat(dither)).size;
  console.log(`${slug.padEnd(12)} photo ${(photoSize / 1024).toFixed(0)} KB · dither ${(ditherSize / 1024).toFixed(0)} KB`);
}
