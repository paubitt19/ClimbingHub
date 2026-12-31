/** Reads text from images on the phone itself. The recognition files (about 7 MB) load on first use and are then kept for offline use. */
export async function readImages(files: File[], onProgress: (done: number, part: number) => void): Promise<string[]> {
  const { createWorker } = await import('tesseract.js');
  const base = new URL('ocr', document.baseURI).href; let n = 0;
  const w = await createWorker('eng', 1, { workerPath: `${base}/worker.min.js`, corePath: `${base}/core.wasm.js`, langPath: base, workerBlobURL: false, cacheMethod: 'none', gzip: true, logger: m => { if (m.status === 'recognizing text') onProgress(n, m.progress); } });
  try { const out: string[] = []; for (const f of files) { const { data } = await w.recognize(await prepare(f), {}, { text: true, blocks: true });
      // Photos and icons turn into nonsense with a low confidence, so those lines are dropped.
      const lines = data.blocks?.flatMap(b => b.paragraphs.flatMap(p => p.lines)); out.push(lines ? lines.filter(l => l.confidence >= 60).map(l => l.text.trim()).join('\n') : data.text); n++; onProgress(n, 0); } return out; }
  finally { void w.terminate(); }
}
/** Larger, grey and dark on light: this is what the recognition reads best. */
async function prepare(f: File): Promise<HTMLCanvasElement> {
  const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(), u = URL.createObjectURL(f); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error(`${f.name} is not an image`)); }; i.src = u; });
  const s = Math.min(3, Math.max(0.5, 1500 / img.naturalWidth)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  const g = c.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data; let sum = 0;
  for (let i = 0; i < p.length; i += 4) { p[i] = p[i + 1] = p[i + 2] = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]; sum += p[i]; }
  if (sum / (p.length / 4) < 115) for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 255 - p[i];
  g.putImageData(d, 0, 0); return c;
}
