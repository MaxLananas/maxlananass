# MaxLananas — field notes

A horizontal editorial portfolio. The page is one continuous row of chapters of
different widths, on a paper canvas: an index, a set of notes, selected work,
a plate archive, about and contact. Nothing scrolls vertically — the wheel, a drag,
the arrow keys, the swipe and the bottom scrubber all move you sideways.

## What is in here

- **Dithered plates** — `assets/plates` holds 34 photographs reduced at build time to
  four-colour pixel art. Hovering (or focusing/tapping) a plate wipes the print back to
  the photograph under the cursor and lights up a character layer, so the dither
  "resolves" where you point. The luminance grids live in `assets/plates/glyphs.json`.
- **Pixel icons** — every icon is an inline SVG `<symbol>`, taken from
  [Pixelarticons](https://pixelarticons.com) (MIT, © Gerrit Halfmann). No icon font,
  no Font Awesome, one shared sprite per page.
- **One scroll engine** — `app.js` eases towards whole panels (soft snapping), converts
  every wheel gesture into at least one chapter whatever the device reports, supports
  1:1 dragging with momentum, keyboard, the scrubber and in-page links.

## Run locally

```sh
npm ci
npm run dev     # builds the plates, serves 0.0.0.0:4173
```

`npm start` serves the existing files without rebuilding.

## Build and validate

```sh
npm run build   # regenerate the dithered plates from assets/plates/source
npm run check   # syntax check the server, the client and the plate builder
```

The build needs `sharp` and `@opendisplay/epaper-dithering`; both are build-time only,
nothing ships to the browser except static files.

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
