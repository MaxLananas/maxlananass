# Plate archive — sources

Every plate in `assets/plates` starts as a photograph in `assets/plates/source`, and is
reduced at build time by `tools/build-plates.mjs` (palette dithering through
`@opendisplay/epaper-dithering`) into two files: a photographic WebP used by the hover
reveal, and a small 4-colour PNG used as the printed plate.

| Plate | Source | Note |
| --- | --- | --- |
| `storm-01` | Pexels — photo 18245685 | Free to use under the Pexels licence |
| `storm-02` | Pexels — photo 3933949 | Free to use |
| `storm-03` | Pexels — photo 9837044 | Free to use |
| `storm-04` | Pexels — photo 22484263 | Free to use |
| `cloud-01` | Pexels — photo 4749894 | Free to use |
| `cloud-02` | Pexels — photo 9036179 | Free to use |
| `cloud-03` | Pexels — photo 4207904 | Free to use |
| `cloud-04` | Pexels — photo 11299606 | Free to use |
| `cloud-05` | Pexels — photo 33490612 | Free to use |
| `statue-01` | Pexels — photo 20529523 | Free to use |
| `statue-02` | Pexels — photo 13586596 | Free to use |
| `statue-03` | Pexels — photo 16110949 | Free to use |
| `statue-04` | Pexels — photo 9019132 | Free to use |
| `statue-05` | Pexels — photo 6711454 | Free to use |
| `chamber-01` | US House Press Gallery — press conference gallery | US federal government photography, public domain |
| `chamber-02` | US House Press Gallery — press conference gallery | Public domain |
| `chamber-03` | US House Press Gallery — press conference gallery | Public domain |
| `paper-01` | Pexels — photo 7233127 | Free to use |
| `paper-02` | Pexels — photo 18418360 | Free to use |
| `paper-03` | Pexels — photo 24285677 | Free to use |
| `paper-04` | Pexels — photo 11605085 | Free to use |
| `paper-05` | Pexels — photo 7002678 | Free to use |
| `keys-01` | Pexels — photo 35471659 | Free to use |
| `keys-02` | Pexels — photo 35471655 | Free to use |
| `keys-03` | Pexels — photo 35471661 | Free to use |
| `keys-04` | Pexels — photo 35595045 | Free to use |
| `bloom-01` | Pexels — photo 33820106 | Free to use |
| `bloom-02` | Pexels — photo 41960 | Free to use |
| `bloom-03` | Pexels — photo 69092 | Free to use |
| `bloom-04` | Pexels — photo 13722302 | Free to use |
| `bloom-05` | Pexels — photo 60702 | Free to use |
| `crowd-01` | Pexels — photo 4570692 | Free to use |
| `crowd-02` | Pexels — photo 12334707 | Free to use |
| `crowd-03` | Pexels — photo 37832835 | Free to use |

**Before publishing**, double-check the current licence of each photograph on its source
page (Pexels licences are broad but not identical to public domain). To swap an image:
replace the file in `assets/plates/source`, keep the plate name, and rebuild.

Dithering palettes and algorithms live in `tools/plates.json`:

```json
{ "slug": "storm-01", "source": "assets/plates/source/storm-01.jpg", "palette": "blue", "mode": "ordered", "alt": "Storm cell over the bay" }
```

Available palettes: `ink`, `blue`, `lime`, `rust`, `mono`. Available modes come from
`@opendisplay/epaper-dithering`: `ordered`, `atkinson`, `floyd_steinberg`, `sierra`,
`sierra_lite`, `stucki`, `burkes`, `jarvis_judice_ninke`, `dizzy`, `none`.
