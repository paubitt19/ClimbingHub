import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
/** Text recognition for screenshots, served from our own site and loaded only when used. */
const OCR: [string, string][] = [['worker.min.js', 'tesseract.js/dist/worker.min.js'], ['core.wasm.js', 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js'], ['eng.traineddata.gz', '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz']];
/** Writes a service worker that caches the whole app for offline use. */
const sw = (): Plugin => ({
  name: 'climbinghub-sw', apply: 'build',
  generateBundle(_, bundle) {
    for (const [fileName, from] of OCR) this.emitFile({ type: 'asset', fileName: 'ocr/' + fileName, source: readFileSync('node_modules/' + from) });
    const pub = readdirSync('public'), files = [...new Set(['./', ...Object.keys(bundle).filter(f => !f.endsWith('.map') && !f.endsWith('.woff') && !f.startsWith('ocr/') && f !== 'index.html'), ...pub])];
    const h = createHash('sha256'); for (const f of Object.values(bundle)) h.update(f.type === 'chunk' ? f.code : f.source); pub.forEach(f => h.update(readFileSync('public/' + f))); h.update(readFileSync('index.html'));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync('src/sw.js', 'utf8').replace('__FILES__', JSON.stringify(files)).replace('__HASH__', h.digest('hex').slice(0, 12)) });
  },
});
export default defineConfig({ base: './', plugins: [preact(), sw()], define: { __VERSION__: JSON.stringify(version) }, build: { target: 'es2021', assetsInlineLimit: 0 } });
