# MaxLananas — home + Notes

A two-part portfolio: the existing home composition, followed by one immersive
Notes edition. The other portfolio chapters and the standalone iProf route have
been removed; individual stories open as fullscreen articles within Notes.

## Experience

- **Home** — retained as the landing page. Its Work / Archive / About / Contact
  links begin in the original top-right position and become one centered capsule
  as the visitor scrolls. No second top bar is added.
- **Notes** — seven unnumbered “Make it …” entries, with editorial typography,
  original SVG visual studies, and a cursor-following image preview on desktop.
  Touch screens get an inline image instead of a hover-only interaction.
- **Fullscreen articles** — selecting an entry expands its artwork to a full-screen
  cover and reveals a scrollable article. Escape and the close control return to
  the Notes list. Motion respects `prefers-reduced-motion`.
- **Dithered handoff** — a patterned image band bridges the retained homepage and
  Notes page using the existing plate artwork.
- **Accuracy** — FAWE-BIM implementation facts link to Modrinth and GitHub. The
  student-mobilisation story is identified as first-person testimony and includes
  all seven requested press links. Gwadloup Alert reach and media mentions are
  explicitly attributed to the creator; the dashboard’s 60-report figure is
  described as a dated public snapshot, not a permanent metric.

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

The build needs `sharp` and `@opendisplay/epaper-dithering`; both are build-time
only. Nothing ships to the browser except static files.

## Assets

- `assets/notes/` contains original vector visual studies for the seven Notes
  entries. These are illustrative images, not screenshots or documentary photos.
- `assets/plates/` retains the generated image set used by the homepage field and
  the dithered transition.

## Deployment

GitHub Pages publishes `main` through `.github/workflows/pages.yml`, which installs,
builds the plates, assembles `dist/` and deploys it.
