import { mkdir, readFile, writeFile } from 'node:fs/promises';

// Lenis is vendored so the site stays static: no CDN, no runtime bundler.
await mkdir('assets/vendor', { recursive: true });
const source = await readFile('node_modules/lenis/dist/lenis.min.js', 'utf8');
const banner = '/* Lenis 1.3.32 — MIT, darkroom.engineering — https://github.com/darkroomengineering/lenis */\n';
const bundle = source.replace(/\/\/# sourceMappingURL=.*$/m, '').trimEnd();
await writeFile('assets/vendor/lenis.min.js', `${banner}${bundle}\n`);
console.log('Vendored Lenis.');
