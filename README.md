# ATLAS 2.0 — OCR accuracy improvement build

This ZIP is a complete static browser project. It includes the upload interface, image/PDF preview, multilingual Tesseract OCR, three preprocessing passes (original, grayscale, thresholded), per-page best-pass selection, editable recognised text, suggested fields, and TXT/JSON/CSV exports.

## Run
1. Extract the ZIP.
2. Open the folder in VS Code.
3. Start a local static server (for example, Live Server).
4. Open the served `index.html`.

GitHub Pages: upload the contents of this folder to the root of a new repository, then enable Pages from `main` / root.

## Important accuracy note
This version adds multi-pass preprocessing to improve OCR in some cases. It does **not** guarantee 85% accuracy. The displayed Tesseract confidence is an engine-level estimate, not field-level exact-match accuracy. The MyKad candidate score is a heuristic and is not a probability. An 85% target must be tested against a representative, consented, redacted/synthetic dataset and measured using exact-match rate per field and language.

Do not upload real IC/passport images to a public GitHub repository. Do not use OCR output as proof of identity or document authenticity. Files are processed in the browser, but OCR libraries and language data are downloaded from CDNs; this is not fully offline.
