let library;
function loadLibrary() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!library)
    library = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/ocr/tesseract.min.js';
      script.onload = () =>
        window.Tesseract
          ? resolve(window.Tesseract)
          : reject(new Error('OCR library did not load.'));
      script.onerror = () => {
        library = undefined;
        script.remove();
        reject(new Error('Could not load OCR. Refresh and try again.'));
      };
      document.head.appendChild(script);
    });
  return library;
}

export function parseTsv(tsv, fallback = '') {
  const groups = new Map();
  for (const line of String(tsv || '')
    .split(/\r?\n/)
    .slice(1)) {
    const columns = line.split('\t');
    if (columns.length < 12 || columns[0] !== '5') continue;
    const word = columns.slice(11).join('\t').trim();
    if (!word) continue;
    const key = columns.slice(1, 5).join(':');
    const [x, y, w, h] = columns.slice(6, 10).map(Number);
    const confidence = Number(columns[10]);
    if (!groups.has(key))
      groups.set(key, {
        words: [],
        x,
        y,
        right: x + w,
        bottom: y + h,
        total: 0,
        count: 0,
      });
    const g = groups.get(key);
    g.words.push(word);
    g.x = Math.min(g.x, x);
    g.y = Math.min(g.y, y);
    g.right = Math.max(g.right, x + w);
    g.bottom = Math.max(g.bottom, y + h);
    if (confidence >= 0) {
      g.total += confidence;
      g.count++;
    }
  }
  const lines = [...groups.values()].map((g) => ({
    text: g.words.join(' '),
    confidence: g.count ? g.total / g.count / 100 : 0,
    box: [
      [g.x, g.y],
      [g.right, g.y],
      [g.right, g.bottom],
      [g.x, g.bottom],
    ],
  }));
  return lines.length
    ? lines
    : String(fallback)
        .split(/\r?\n/)
        .map((text) => text.trim())
        .filter(Boolean)
        .map((text) => ({ text, confidence: 0, box: [] }));
}

export async function recognizeImages(files, progress = () => {}) {
  const Tesseract = await loadLibrary();
  let index = 0;
  let worker;
  try {
    worker = await Tesseract.createWorker('eng', 1, {
      workerPath: '/ocr/worker.min.js',
      corePath: '/ocr/core',
      langPath: '/ocr/lang',
      workerBlobURL: false,
      logger: (m) => progress(index, files.length, m.status, m.progress),
    });
    const results = [];
    for (const file of files) {
      if (!file.type.startsWith('image/'))
        throw new Error('Choose image files for OCR.');
      if (file.size > 12 * 1024 * 1024)
        throw new Error('Each image must be 12 MB or smaller.');
      progress(index, files.length, 'recognizing image', 0);
      const { data } = await worker.recognize(
        file,
        {},
        { text: true, tsv: true },
      );
      results.push({ file: file.name, lines: parseTsv(data.tsv, data.text) });
      index++;
    }
    return results;
  } finally {
    if (worker) await worker.terminate();
  }
}
