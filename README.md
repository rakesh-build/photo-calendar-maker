# Calendar Maker

**Make a beautiful 2027 photo calendar in your browser. Pick a design, add your photos, download it for your phone or for print.**

> Screenshot placeholder: main screen (template picker, live preview, photo list)
> Screenshot placeholder: a finished calendar (phone size)
> Screenshot placeholder: print poster with 12 month photos

## Try it live

Live: https://calendar.buildwithrakesh.com

You can also run it on your own computer in under a minute, see "Run it locally" below.

## What you can do

- **Choose from 11 designs:** Watercolor Girl, Pastel Doodle, Minimal Mono, Polaroid Wall, Month per Page, Midnight Neon, Rangoli Festive, Family Collage, Chalkboard Kids, Desk Planner and Botanical Arch. Some have colour options (for example Black or Off-white, or a glow colour).
- **Any year from 1900 to 2200** (the default is 2027). Weeks can start on Sunday or Monday.
- **Two shapes:** Phone wallpaper (9:16) or Print poster (A3 / A4 ratio). The layout adapts to the shape.
- **Zoom the preview** with the - and + buttons; 100% shows the whole page.
- **Add a photo to any month** (and to the big centre or hero frame where a design has one). Click a frame, or drag photos onto it. "Add several photos" fills the empty frames in order.
- **Move and zoom each photo** right on the calendar: drag to reposition, scroll or pinch to zoom, double-click to reset. A small toolbar has zoom buttons, sliders, Replace, Reset and Remove.
- **Re-order photos:** drag a photo from the photo list onto another month, or use the blue handle on the calendar, or pick **Move to** in the toolbar. An empty month receives the photo, a filled month swaps with it. Zoom and position travel with the photo, and every move has an **Undo**.
- **Remove a photo with Undo:** a short message lets you bring it back with the same zoom and position.
- **iPhone photos (HEIC / HEIF) work too.** They are converted to JPEG inside your browser. Nothing is uploaded.
- **Your work is saved in your browser**, so your photos and settings are still there after a reload.
- **Edit the title** (empty means "2027 CALENDAR").
- **Indian holidays marked:** every Sunday and the fixed holidays (26 Jan, 15 Aug, 2 Oct, 25 Dec) are shown in red. Movable festivals are not marked.
- **Download or print:**
  - PNG for phone (1080 x 1920)
  - PNG for print (A3, 2480 x 3508)
  - PDF through the browser print dialog (choose "Save as PDF")
  - In "Month per Page", export all 12 months (PNG as one ZIP) or just the month on screen.
- **Private by design:** no account, no server, no tracking. Your photos never leave your device.

## How to use

The page walks you through three steps, with the calendar preview on screen the whole time. Use Next and Back, or click a step at the top.

1. **Template:** pick a design.
2. **Photos:** click a month (or drag pictures in), fine-tune each photo on the calendar, and drag photos between months to re-order them. Year, week start, shape and title are on this step too.
3. **Download:** save your calendar as a phone PNG, a print PNG or a PDF.

## Run it locally

No install and no build step.

1. Download or clone this repository.
2. Double-click `index.html` (it works straight from disk), or serve the folder with any static server, for example `python3 -m http.server` and open http://localhost:8000.

Works in current Chrome, Edge, Firefox and Safari.

## Tech stack

- Plain HTML, CSS and vanilla JavaScript. No framework, no build step, no CDN, no backend.
- The calendar is drawn as one SVG, so the preview, the PNG and the print copy always match.
- Photos and settings are stored in the browser (IndexedDB).
- HEIC conversion uses libheif compiled to WebAssembly, loaded only when a HEIC file is added.
- Tests: Python with Playwright and Pillow (`python3 tests/e2e.py <output folder>`). They need Chrome: the default path is the Linux one (`/usr/bin/google-chrome`), set `CHROME_PATH` on other systems. The PDF checks also need the `pdfinfo`, `pdftotext` and `pdftoppm` tools (poppler).

## License

MIT, see [LICENSE](LICENSE). Fonts and libheif-js keep their own licenses, listed below.

## Third-party credits and licenses

- **Fonts**, all under the SIL Open Font License 1.1 (license files are in `fonts/`): Kaushan Script, Cormorant Garamond, Space Mono, Caveat, DM Serif Display, Fredoka, Patrick Hand, Orbitron, Rozha One, Inter, Kalam, Gaegu and Marcellus.
- **libheif-js 1.23.7** (libheif for the browser), **LGPL-3.0**, used unmodified for HEIC photos. Source: https://github.com/catdad-experiments/libheif-js. The license text and a source note are in `vendor/libheif/`.
- No other third-party code. The photos in `tests/fixtures/` are generated test shapes, not real people.

## Author

Made by **Rakesh Kumar**, [Build With Rakesh](https://github.com/rakesh-build).
GitHub: https://github.com/rakesh-build

## For contributors

Every design is one file in `js/templates/`. Rules: no external requests, no ES modules, dates only from `js/engine/calendar.js`, and no dash characters other than the plain hyphen in any text.
