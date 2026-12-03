# ATLAS 2.0 — Offline-first foundation

## What this update adds
- Installable PWA manifest and a service worker for caching the same-origin application shell.
- Online/offline status indicator in the workspace.
- Tesseract.js language-data cache writing enabled, so language packs downloaded during an online OCR session can be reused by Tesseract's browser cache.
- Documents continue to be processed in the browser; no document upload endpoint is used.

## Important offline limitation
This is an offline-ready foundation, not a claim that first launch or every OCR language works without internet. Open the hosted app while online, allow the service worker to install, and run OCR once for each language you need so the OCR engine and language data can be cached. Browser storage may be cleared by the user or the browser. PDF.js and Tesseract.js are currently loaded from CDNs, so their availability and caching still need an explicit offline verification pass.

## Next engineering milestones
1. Self-host and pin PDF.js and Tesseract.js runtime assets.
2. Add a language-pack manager with download status and storage checks.
3. Evaluate ONNX-based multilingual OCR models locally; compare them with Tesseract using labelled test images.
4. Add image deskewing, denoising and adaptive thresholding.
5. Build dedicated MyKad and passport extractors with field-level validation and review.
6. Measure character error rate, word error rate and exact-match field accuracy on a consented, redacted/synthetic test set.

## Run locally
Serve this folder over localhost (for example, VS Code Live Server). Service workers do not run reliably from file URLs.

## Privacy and accuracy
Do not commit real identity documents to a public repository. Do not treat OCR output or MRZ check digits as proof of identity or authenticity. The 85% target is a benchmark goal, not a measured result.
