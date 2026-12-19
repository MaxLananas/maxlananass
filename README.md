# MaxLananas — field notes

An editorial portfolio with a continuous horizontal canvas on desktop: an index,
notes, selected work, a plate archive, about and contact. Wheel and trackpad input
move through it continuously; there is no forced chapter snap or scroll library.
Touch-sized screens use a conventional vertical page so content stays easy to read.

## What is in here

- **Dithered plates** — `assets/plates` holds photographs reduced at build time to
  four-colour pixel prints. Hovering, focusing or tapping reveals the clean source
  photograph through the print; there is no second character layer stacked over the
  dithered image.
- **Pixel icons** — every icon is an inline SVG `<symbol>`, taken from
  [Pixelarticons](https://pixelarticons.com) (MIT, © Gerrit Halfmann). No icon font,
  no Font Awesome, one shared sprite per page.
- **The dithered field** — the index is a solid black pixel mass traced cell by cell
  from the reference layout (`FIELD_ROWS` in `app.js`, 41 × 26). Every cell carries a
  registration tick, and pointer movement leaves a narrow white character trail.
  Its recent path is interpolated into a continuous ribbon, then fades over time;
  cells use a restrained ASCII density ramp (` .:-=+*#%@`) with Bayer 4×4
  dithering. There is no radial glow or circular cursor spot, and the canvas sleeps
  when the trail has faded.
- **Horizontal navigation** — desktop scrolling uses the browser's native overflow
  position, eased wheel input, trackpad movement, mouse drag and keyboard navigation.
  Small screens switch to normal vertical scrolling. Chapter reveals are progressive
  and one-time, with reduced-motion support.

## Run locally

```sh
npm ci
npm run dev     # builds the plates, serves 0.0.0.0:4173
```

`npm start` serves the existing files without rebuilding.

## Build and validate

```sh
npm run build   # regenerate the dithered plates
npm run check   # syntax check the server, the client and the build scripts
```

The build needs `sharp` and `@opendisplay/epaper-dithering`; both are build-time only.
Nothing ships to the browser except static files.

## Adding or changing a plate

1. Drop a photograph into `assets/plates/source/<name>.jpg`.
2. Add an entry to `tools/plates.json` (slug, source, palette, mode, alt text).
3. `npm run build`.
4. Use it in HTML with `<figure class="plate" data-plate="<name>"></figure>` — the page
   fills in the print, the source photograph and the caption.

See `assets/plates/SOURCES.md` for where the current photographs come from.

## Deployment

GitHub Pages publishes `main` through `.github/workflows/pages.yml`, which installs,
builds the plates, assembles `dist/` and deploys it.
