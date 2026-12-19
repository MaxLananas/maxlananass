import { build } from 'esbuild';

await build({
  entryPoints: ['tools/dither-engine-entry.js'],
  outfile: 'assets/dither-engine.js',
  bundle: true,
  minify: true,
  format: 'esm',
  platform: 'browser',
  target: ['es2022'],
  legalComments: 'none',
});
console.log('Built the local browser dithering engine.');
