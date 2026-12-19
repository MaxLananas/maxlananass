# MaxLananas — portfolio

A horizontal, full-screen portfolio with custom halftone artwork and a locally bundled dithering engine. The site is static HTML/CSS/JS; `@opendisplay/epaper-dithering` is compiled into a separate local browser asset and loaded without a CDN.

## Run locally

```sh
npm ci
npm run dev
```

The development server binds to `0.0.0.0:4173`. Set `PORT` to use another port. Scrolling vertically with a wheel, swiping vertically on touch, dragging, the arrow keys and the on-screen controls all move horizontally between panels.

## Build and validate

```sh
npm run build
npm run check
```
