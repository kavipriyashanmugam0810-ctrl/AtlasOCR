// ATLAS 2.0 — OCR enhancement build
// Browser-only processing. Multi-pass OCR is a strategy, not a guarantee of accuracy.
const $ = (s) => document.querySelector(s);
const input = $('#fileInput'), choose = $('#chooseFilesButton'), drop = $('#dropZone');
const list = $('#fileList'), analyze = $('#analyzeButton');
const MAX_BYTES = 20 * 1024 * 1024, MAX_PAGES = 10;
let files = [], pages = [], lastResult = null, previewRun = 0;
const allowedExt = /\.(pdf|png|jpe?g|webp)$/i;
function updateOfflineStatus() {
  const node = $('#offlineStatus');
  if (!node) return;
  node.textContent = navigator.onLine ? '● Online · local processing' : '● Offline · local processing';
  node.style.color = navigator.onLine ? '#78dcb1' : '#f0c674';
}
window.addEventListener('online', updateOfflineStatus);
window.addEventListener('offline', updateOfflineStatus);
updateOfflineStatus();


function toast(message) {
  const node = $('#toast'); node.textContent = message; node.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove('show'), 4000);
}
function isPdf(file) { return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'); }
function fileKey(file) { return `${file.name}:${file.size}:${file.lastModified}`; }

function renderFiles() {
  list.replaceChildren();
  $('#documentCount').textContent = String(files.length);
  if (!files.length) {
    list.textContent = 'No documents selected yet.';
    analyze.disabled = true; $('#previewPanel').hidden = true; pages = []; return;
  }
  files.forEach((file, index) => {
    const row = document.createElement('div'); row.className = 'file-row';
    const name = document.createElement('span');
    name.textContent = `${file.name} · ${(file.size / 1024).toFixed(0)} KB`;
    const remove = document.createElement('button'); remove.type = 'button';
    remove.className = 'secondary'; remove.textContent = 'Remove';
    remove.addEventListener('click', () => { files.splice(index, 1); renderFiles(); });
    row.append(name, remove); list.append(row);
  });
  preparePreview(files[0]);
}
function addFiles(fileList) {
  let added = 0;
  for (const file of Array.from(fileList || [])) {
    if (!allowedExt.test(file.name)) { toast(`Unsupported file: ${file.name}`); continue; }
    if (file.size > MAX_BYTES) { toast(`${file.name} exceeds the 20 MB limit.`); continue; }
    if (!files.some(f => fileKey(f) === fileKey(file))) { files.push(file); added++; }
  }
  renderFiles();
  if (added) toast(`${added} file(s) added.`);
}

// Reliable picker event handling: this script is a classic deferred script, not a module.
choose.addEventListener('click', event => { event.preventDefault(); input.click(); });
input.addEventListener('change', event => {
  const chosen = Array.from(event.target.files || []);
  if (chosen.length) addFiles(chosen);
  input.value = '';
});
for (const name of ['dragenter', 'dragover']) drop.addEventListener(name, e => {
  e.preventDefault(); drop.classList.add('dragover');
});
for (const name of ['dragleave', 'drop']) drop.addEventListener(name, e => {
  e.preventDefault(); drop.classList.remove('dragover');
});
drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));
drop.addEventListener('click', e => { if (e.target !== choose) input.click(); });

function canvasQuality(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const w = Math.min(500, canvas.width), h = Math.min(500, canvas.height);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  let sum = 0, sum2 = 0, count = pixels.length / 4;
  for (let i = 0; i < pixels.length; i += 4) {
    const g = .299*pixels[i] + .587*pixels[i+1] + .114*pixels[i+2];
    sum += g; sum2 += g*g;
  }
  const mean = sum / count;
  return { brightness: mean, contrast: Math.sqrt(Math.max(0, sum2/count - mean*mean)) };
}
async function renderFile(file) {
  if (isPdf(file)) {
    if (!window.pdfjsLib) throw new Error('PDF reader did not load. Refresh and try again.');
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    if (pdf.numPages > MAX_PAGES) { await pdf.destroy(); throw new Error(`PDF has ${pdf.numPages} pages; limit is ${MAX_PAGES}.`); }
    const output = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n), base = page.getViewport({ scale: 1 });
      const scale = Math.min(2.2, 2800 / Math.max(base.width, base.height));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      output.push(canvas); page.cleanup();
    }
    await pdf.destroy(); return output;
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1.5, 2800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.(); return [canvas];
}
async function preparePreview(file) {
  const run = ++previewRun;
  analyze.disabled = true; $('#previewPanel').hidden = false;
  $('#previewStatus').textContent = 'Preparing preview…'; $('#previewContent').replaceChildren();
  try {
    const prepared = await renderFile(file);
    if (run !== previewRun) return;
    pages = prepared;
    for (let i = 0; i < pages.length; i++) {
      const box = document.createElement('div'); box.className = 'preview-page';
      const label = document.createElement('p'); label.textContent = pages.length > 1 ? `PAGE ${i+1}` : 'IMAGE PREVIEW';
      const preview = document.createElement('canvas'); preview.width = pages[i].width; preview.height = pages[i].height;
      preview.getContext('2d').drawImage(pages[i], 0, 0);
      box.append(label, preview); $('#previewContent').append(box);
    }
    $('#previewStatus').textContent = `${pages.length} page(s) ready`;
    analyze.disabled = false;
  } catch (error) {
    if (run !== previewRun) return;
    $('#previewStatus').textContent = `Preview error: ${error.message}`;
    toast(error.message);
  }
}
$('#languageSelect').addEventListener('change', e => {
  $('#languageSummary').textContent = e.target.selectedOptions[0].textContent;
});

// Generate distinct OCR-friendly variants without changing the original preview.
function makeOcrVariants(source) {
  const variants = [source];
  const gray = document.createElement('canvas');
  gray.width = source.width; gray.height = source.height;
  const gctx = gray.getContext('2d', { willReadFrequently: true });
  gctx.drawImage(source, 0, 0);
  const image = gctx.getImageData(0, 0, gray.width, gray.height);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const y = Math.round(.299*data[i] + .587*data[i+1] + .114*data[i+2]);
    data[i] = data[i+1] = data[i+2] = y;
  }
  gctx.putImageData(image, 0, 0);
  variants.push(gray);

  const threshold = document.createElement('canvas');
  threshold.width = gray.width; threshold.height = gray.height;
  const tctx = threshold.getContext('2d', { willReadFrequently: true });
  tctx.drawImage(gray, 0, 0);
  const ti = tctx.getImageData(0, 0, threshold.width, threshold.height);
  // Adaptive-ish global threshold based on sampled brightness; retain a grayscale variant too.
  const q = canvasQuality(gray);
  const cut = Math.max(105, Math.min(190, q.brightness * .82));
  for (let i = 0; i < ti.data.length; i += 4) {
    const v = ti.data[i] > cut ? 255 : 0;
    ti.data[i] = ti.data[i+1] = ti.data[i+2] = v;
  }
  tctx.putImageData(ti, 0, 0);
  variants.push(threshold);
  return variants;
}
function normaliseOcrNumber(text) {
  return text.toUpperCase().replace(/[OQＤ]/g, '0').replace(/[IL|]/g, '1')
    .replace(/[SB]/g, m => m === 'S' ? '5' : '8');
}
function myKadCandidates(text) {
  const compact = normaliseOcrNumber(text).replace(/\s/g, '');
  const found = [];
  const re = /(\d{6})[- ]?(\d{2})[- ]?(\d{4})/g;
  let match;
  while ((match = re.exec(compact))) {
    const raw = `${match[1]}-${match[2]}-${match[3]}`;
    const yy = Number(match[1].slice(0,2)), mm = Number(match[1].slice(2,4)), dd = Number(match[1].slice(4,6));
    const datePlausible = mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31;
    found.push({ label: 'Possible MyKad number', value: raw,
      confidence: datePlausible ? 75 : 35,
      note: 'Pattern and date-segment check only. Confirm every digit against the original card.' });
  }
  return found;
}
function extractFields(text, profile) {
  const fields = [];
  const emails = text.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/);
  if (emails) fields.push({ label: 'Email', value: emails[0], confidence: 90, note: 'Pattern match; verify spelling.' });
  const date = text.match(/\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})\b/);
  if (date) fields.push({ label: 'Date', value: date[0], confidence: 75, note: 'Date format candidate; day/month order may be ambiguous.' });
  if (profile === 'mykad' || profile === 'auto') fields.push(...myKadCandidates(text));
  if (profile === 'passport') {
    const mrz = text.toUpperCase().split(/\r?\n/).map(x => x.replace(/\s/g,'')).find(x => /^P<[A-Z]{3}/.test(x));
    if (mrz) fields.push({ label: 'Passport MRZ line 1', value: mrz, confidence: 50, note: 'MRZ line candidate only; full TD3 validation is not yet applied in this build.' });
  }
  return fields;
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function renderFields(fields) {
  const host = $('#fieldsContainer'); host.replaceChildren();
  if (!fields.length) { host.textContent = 'No structured fields detected. Review the recognised text below.'; return; }
  fields.forEach(field => {
    const card = document.createElement('div'); card.className = 'field-card';
    const title = document.createElement('strong'); title.textContent = field.label;
    const value = document.createElement('p'); value.textContent = field.value;
    const confidence = document.createElement('small'); confidence.textContent = `Field heuristic: ${field.confidence}% · ${field.note}`;
    card.append(title, value, confidence); host.append(card);
  });
}
async function runOcr(canvas, worker) {
  const variants = makeOcrVariants(canvas);
  let best = null;
  for (let i = 0; i < variants.length; i++) {
    toast(`OCR pass ${i+1} of ${variants.length}…`);
    const result = await worker.recognize(variants[i]);
    const candidate = { text: result.data.text || '', confidence: Number(result.data.confidence || 0), pass: i+1 };
    if (!best || candidate.confidence > best.confidence) best = candidate;
  }
  return best || { text: '', confidence: 0 };
}
analyze.addEventListener('click', async () => {
  if (!files.length || !pages.length) return;
  analyze.disabled = true; $('#resultStatus').textContent = 'PROCESSING';
  let worker;
  try {
    if (!window.Tesseract) throw new Error('OCR engine did not load. Check internet and refresh.');
    const language = $('#languageSelect').value;
    worker = await Tesseract.createWorker(language, 1, { cacheMethod: 'write' });
    const results = [];
    for (let i = 0; i < pages.length; i++) {
      toast(`Analysing page ${i+1} of ${pages.length}…`);
      results.push(await runOcr(pages[i], worker));
    }
    const recognisedText = results.map(r => r.text).join('\n\n');
    const avgConfidence = results.reduce((s,r) => s+r.confidence, 0) / results.length;
    const fields = extractFields(recognisedText, $('#profileSelect').value);
    lastResult = { fileName: files[0].name, language, text: recognisedText,
      ocrConfidence: avgConfidence, chosenPasses: results.map(r => r.pass), fields };
    $('#ocrText').value = recognisedText;
    renderFields(fields);
    $('#validationNotes').textContent =
      `OCR engine confidence: ${avgConfidence.toFixed(1)}% (not field accuracy). ` +
      `Best preprocessing pass per page: ${results.map(r => r.pass).join(', ')}. ` +
      'Field scores are heuristic indicators, not measured probabilities. Verify all values against the original.';
    $('#resultsContent').hidden = false; $('#resultsPlaceholder').hidden = true;
    $('#resultStatus').textContent = 'REVIEW REQUIRED';
    $('#pageCount').textContent = String(pages.length);
    toast('Multi-pass OCR completed. Please review the extracted values.');
  } catch (error) {
    console.error(error); $('#resultStatus').textContent = 'ERROR'; toast(error.message);
  } finally {
    if (worker) await worker.terminate();
    analyze.disabled = !files.length || !pages.length;
  }
});
$('#copyTextButton').addEventListener('click', () =>
  navigator.clipboard.writeText($('#ocrText').value).then(() => toast('Copied.')).catch(() => toast('Clipboard unavailable.')));
$('#exportTxtButton').addEventListener('click', () => download('atlas-text.txt', $('#ocrText').value, 'text/plain;charset=utf-8'));
$('#exportJsonButton').addEventListener('click', () => {
  if (!lastResult) return;
  download('atlas-result.json', JSON.stringify({ ...lastResult, text: $('#ocrText').value }, null, 2), 'application/json');
});
$('#exportCsvButton').addEventListener('click', () => {
  if (!lastResult) return;
  const rows = [['label','value','heuristic_confidence','note'], ...lastResult.fields.map(f => [f.label,f.value,f.confidence,f.note])];
  const csv = rows.map(row => row.map(v => `"${String(v ?? '').replaceAll('"','""')}"`).join(',')).join('\r\n');
  download('atlas-fields.csv', csv, 'text/csv;charset=utf-8');
});
$('#themeToggle').addEventListener('click', () => document.body.classList.toggle('light'));
