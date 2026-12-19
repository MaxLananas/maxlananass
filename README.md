# MaxLananas — field notes

A horizontal editorial portfolio. The page is one continuous row of chapters of
different widths, on a paper canvas: an index, a set of notes, selected work,
a plate archive, about and contact. Nothing scrolls vertically — the wheel, a drag,
the arrow keys, the swipe and the bottom scrubber all move you sideways, eased by
[Lenis](https://github.com/darkroomengineering/lenis).

## What is in here

- **Dithered plates** — `assets/plates` holds 34 photographs reduced at build time to
  four-colour pixel art. Hovering (or focusing/tapping) a plate wipes the print back to
  the photograph under the cursor and lights up a character layer, so the dither
  "resolves" where you point. The luminance grids live in `assets/plates/glyphs.json`.
- **Pixel icons** — every icon is an inline SVG `<symbol>`, taken from
  [Pixelarticons](https://pixelarticons.com) (MIT, © Gerrit Halfmann). No icon font,
  no Font Awesome, one shared sprite per page.
- **The dithered field** — the index is a solid black pixel mass traced cell by cell
  from the reference layout (`FIELD_ROWS` in `app.js`, 41 × 26). Every cell carries a
  registration tick, and the pointer carries a white light that is rendered as real
  character dithering: lit cells fade in a varied palette of Braille, mathematical
  marks, ornaments and print-like blocks, selected by a Bayer 4×4 ordered-dither
  matrix. The white light comes from the softly fading glyphs themselves, with no
  broad halo washing over the mass. The canvas only redraws while something moves.
- **Lenis** — horizontal smooth scroll (`assets/vendor/lenis.min.js`, MIT) drives the
  deck; `app.js` adds soft snapping, 1:1 dragging with momentum, keyboard, the scrubber
  and in-page links on top. If `window.Lenis` is missing, a one-gesture-per-chapter
  fallback takes over.

## Run locally

```sh
npm ci
npm run dev     # builds the plates, serves 0.0.0.0:4173
```

`npm start` serves the existing files without rebuilding.

## Build and validate

```sh
npm run build   # regenerate the dithered plates + copy the Lenis bundle
npm run check   # syntax check the server, the client and the build scripts
```

The build needs `sharp` and `@opendisplay/epaper-dithering`; both are build-time only,
nothing ships to the browser except static files. `npm run vendor:build` copies the
Lenis UMD bundle from `node_modules` into `assets/vendor/lenis.min.js`, which is
committed so the site works from a bare checkout.

## Adding or changing a plate

1. Drop a photograph into `assets/plates/source/<name>.jpg`.
2. Add an entry to `tools/plates.json` (slug, source, palette, mode, alt text).
3. `npm run build`.
4. Use it in HTML with `<figure class="plate" data-plate="<name>"></figure>` — the page
   fills in the print, the photograph, the character layer and the capture.

See `assets/plates/SOURCES.md` for where the current photographs come from.

## Deployment

GitHub Pages publishes `main` through `.github/workflows/pages.yml`, which installs,
builds the plates, assembles `dist/` and deploys it.
