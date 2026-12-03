import test from 'node:test';
import assert from 'node:assert/strict';
test('ATLAS OCR build includes the expected preprocessing pipeline', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(source, /makeOcrVariants/);
  assert.match(source, /runOcr/);
  assert.match(source, /threshold/);
  assert.match(source, /myKadCandidates/);
});
