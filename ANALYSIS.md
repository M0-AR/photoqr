# Product analysis: Picture QR Code

An independent analysis of [pictureqrcode.com](https://pictureqrcode.com/) and its public API, written while building this local-first clone. All observations are from the public website and API on **2026-12-11**. PhotoQR is not affiliated with Picture QR Code.

## Summary

Picture QR Code is a commercial, browser-based generator for "picture QR codes": the user's photo or logo fills the whole code instead of sitting as a small badge in the middle. The codes are static by default and never expire. A link can optionally become dynamic, with a scan dashboard. Rendering is deterministic — no AI — and uses error-correction level H.

The product is a clean static marketing site plus a JavaScript generator frontend that calls a dedicated rendering API. Monetisation is mostly output gating: resolution, vector export, watermark removal, commercial licensing, pattern controls and dynamic-code analytics. Pricing is CHF 39.90 for 12 months of Premium (non-renewing) or CHF 8.90 for a single code.

## User-facing product

- **Code types:** URL, text, email, phone, SMS, WiFi, vCard. The web UI also offers a Bulk tab (one payload per line); the public API documents the seven single-payload types.
- **Styles:**
  - `centered` — classic QR code with a small picture in the centre.
  - `dots` (default) — the picture fills the code and shows between small dots.
  - `layered` — the picture fills the code, with a faded full QR pattern over it.
- **Controls:** scannability / block size (0 = fancy, 100 = classic), picture scale (0.2–1.8), plus Premium pattern orientation, mirror and mask controls.
- **Languages:** English, German, Spanish, French, Dutch, Polish.
- **Free tier:** unlimited codes, 666×666 PNG download, attribution, private/non-profit/school use, dynamic codes with a 30-day scan dashboard.
- **Premium (CHF 39.90 / 12 months):** 4000×4000 PNG, SVG, no attribution, advanced pattern/mirror/mask controls, editable dynamic-code links, full scan statistics, commercial use. Codes keep working after the term.
- **Single code (CHF 8.90 one-time):** one design as 4000×4000 PNG and SVG, no attribution, commercial use.

## Public API

Base URL: `https://api.pictureqrcode.com`. No authentication for free use. CORS is allowed for `pictureqrcode.com`, `pictureqrcode.ch` and `http://localhost:*`. Premium features take a `premiumCode` query parameter.

| Endpoint | Purpose |
| --- | --- |
| `POST /upload-picture?fileName=<name>` | Raw image bytes (PNG, JPEG, SVG, GIF, WebP; max 10 MB). Returns a stored picture identifier as plain text. |
| `GET /example-picture-names` | JSON array of curated picture names. The client bundle also calls `GET /example-pictures`. |
| `GET /suggest-pictures?qrCode=<payload>` or `?qrType=wifi` | JSON array of suggested logos (`name`, `thumbnail`, `fileName`). |
| `GET /qr-code.png` | 666×666 PNG preview/download. |
| `GET /qr-code-high-resolution.png` | 4000×4000 PNG. Premium. |
| `GET /qr-code.svg` | Vector export. Premium. |

Render parameters: `qrCode`, `picture`, `style`, `scannability` (0–100), `scaleFactor` (0.2–1.8). The frontend bundle additionally references `orientation`, `maskPattern`, `useBestMaskPattern`, `mirror` and `premiumCode` for the advanced Premium controls.

Verified on 2026-12-11:

- `GET /example-picture-names` → `200 application/json` with 27 names.
- `GET /suggest-pictures?qrType=wifi` → `200 application/json` with an inline SVG thumbnail.
- `GET /qr-code.png?qrCode=...&picture=panda` → `200 image/png`.
- `GET /qr-code-high-resolution.png` and `GET /qr-code.svg` without `premiumCode` → `403`.

## Technique and claims

The FAQ states that the code uses the highest error-correction level, that the picture is used exactly as uploaded, and that the same picture plus link always produces the same code. Their engine reportedly removes pattern modules within the error-correction budget and prioritises keeping faces and text clear. That is a content-aware approach; this clone implements a simpler deterministic approximation (see below).

## Growth and discoverability

- An `/llms/` page and `/llms.txt` fact sheet written specifically for AI agents, with copy-paste API steps.
- Comparison page (`/compare/`) positioning picture QR codes against logo QR codes and AI QR art.
- Use-case landing pages (restaurant menus, advertising, business cards, weddings, real estate, design ideas) and an extensive FAQ.
- Six-language UI and a clear Premium page with transparent pricing.

## What PhotoQR (this repository) covers

| Capability | PhotoQR |
| --- | --- |
| Three styles (centred, dots, layered) | Yes |
| URL, text, email, phone, SMS, WiFi, vCard | Yes |
| Bulk generation (UI) | Yes, up to 50 |
| Photo upload (local, max 10 MB) | Yes |
| Built-in pictures | Six generated presets |
| 666×666 PNG | Yes |
| 4000×4000 PNG | Yes |
| SVG with embedded image | Yes |
| Capacity guard for oversized payloads | Yes |
| Works fully offline / local-first | Yes — no server calls |
| Dynamic short links, link editing, scan stats | Not implemented |
| Premium gating, watermark, commercial licensing | Not implemented |
| Pattern orientation, mirror, mask selection | Not implemented |
| Server-side curated picture catalogue | Not implemented |
| Content-aware face/text preservation | Not implemented (simple dot rendering) |
| Internationalisation | English only |

## Takeaways

- The core value is visual output plus a very low-friction editor; the rendering itself can be deterministic and dependency-light.
- The paid tier is primarily output gating (resolution, vector, watermark, licence) plus dynamic-code analytics, not a different visual result.
- Local-first generation is a credible differentiator: no upload, no account, instant previews, works offline.
- Agent-oriented documentation (`/llms/`, `/llms.txt`) is a deliberate distribution channel and is worth copying as a practice.
