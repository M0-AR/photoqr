# PhotoQR

A local-first picture QR code generator. Pick a photo, choose a link or message, and the QR pattern is woven into the picture — all in your browser.

![PhotoQR screenshot](docs/screenshot.png)

No account, no upload, no watermark. Uploaded photos never leave the device.

**Live demo:** <https://m0-ar.github.io/photoqr/>

## Features

- **8 input types** — URL, text, email, phone, SMS, WiFi, vCard 3.0, and bulk (up to 50 codes).
- **3 styles**
  - *Picture in the centre* — classic QR code with a small image in the middle.
  - *Picture with small dots* — the photo fills the code; the pattern is drawn as small dots over it.
  - *Picture inside a QR code* — a blurred full pattern sits behind the dots.
- **Live controls** — QR block size / scannability (0–100) and picture zoom (0.2×–1.8×).
- **Exports** — 666×666 PNG, 4000×4000 PNG, and a self-contained SVG with the image embedded.
- **Built-in pictures** — eight curated photos, or upload your own image (max 10 MB).
- **Safe limits** — over-capacity content is rejected with a clear message; oversized bulk lines are flagged and disabled.

## How it works

1. The payload is encoded as a QR code at error-correction level H (the highest), with automatic version selection.
2. The selected picture is drawn as the background of the code area.
3. Each data module is drawn as a black or white dot. The **scannability** slider controls dot size: at 100 the dots fill their cells and the result is a classic code; lower values shrink the dots so the picture shows through.
4. Finder, alignment, timing and format modules are always drawn at full size.
5. The *layered* style adds a blurred copy of the full pattern behind the dots.

This is a deterministic approximation of a picture QR code, not a content-aware halftone encoder. Busy or low-contrast photos can still hurt scanning — test before printing, and move the slider toward **Classic** if a scan hesitates.

## Run locally

No build step and no dependencies. Serve the folder:

```bash
cd photoqr
python3 -m http.server 8000
```

Open <http://localhost:8000>.

Opening `index.html` directly from disk also works in most browsers, but a local server is closer to production and avoids `file://` restrictions in some browsers.

## Deploy with GitHub Pages

1. Push this repository to GitHub.
2. Open the repository's **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. Save. The site appears at `https://<user>.github.io/<repo>/`.

All paths are relative, so the site also works from a subdirectory.

## Verification

Outputs were generated and decoded locally with [zxing-cpp](https://github.com/zxing-cpp/zxing-cpp). These payloads were checked in the dots, centred and layered styles:

- `https://example.com`
- long text (QR version 17)
- `mailto:...`
- `tel:+15551234567`
- `SMSTO:+15551234567:Hello`
- `WIFI:T:WPA;S:MyNet;P:secret123;;`
- a vCard 3.0 record
- bulk batches of 1–3 URLs
- PNG at 666 px and 4000 px, and the exported SVG

## Credits

- QR encoding: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT), vendored in `vendor/`.
- Example photos: Unsplash contributors, served via [Picsum](https://picsum.photos/). Author and source links are in [`assets/pictures/CREDITS.json`](assets/pictures/CREDITS.json).
- Product inspiration: [pictureqrcode.com](https://pictureqrcode.com/). PhotoQR is an independent project, not affiliated with Picture QR Code.

## Analysis

See [ANALYSIS.md](ANALYSIS.md) for a written analysis of the original product and its public API.

## License

[MIT](LICENSE)
