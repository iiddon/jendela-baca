/* Pekerja pembaca RAR (untuk komik .cbr). Build:
   npm i node-unrar-js@2.0.2 esbuild
   npx esbuild tools/unrar/worker.js --bundle --minify --format=iife --platform=browser --external:fs --external:path --loader:.wasm=binary --legal-comments=inline --outfile=vendor/unrar.worker.min.js */
/*! node-unrar-js 2.0.2 (MIT, (c) 2017 Jianrong Yu). Memuat UnRAR (c) Alexander Roshal: bebas dipakai untuk membuka arsip RAR, tidak boleh dipakai untuk membuat ulang algoritme kompresi RAR. */
import { createExtractorFromData } from 'node-unrar-js';
import wasmBinary from 'node-unrar-js/esm/js/unrar.wasm';

const IMG = /\.(jpe?g|png|webp|gif|avif|bmp)$/i;
let cur = null; // hanya satu arsip yang dipegang di memori

async function open(key, blob) {
  if (cur && cur.key === key) return cur;
  cur = null;
  const ex = await createExtractorFromData({ wasmBinary, data: await blob.arrayBuffer() });
  const { arcHeader, fileHeaders } = ex.getFileList();
  const files = [...fileHeaders].filter(h => !h.flags.directory);
  cur = { key, ex, files, flags: arcHeader.flags, all: null };
  return cur;
}
function take(a, name) { // ambil hasil lalu lepaskan dari memori
  const k = a.ex.getExtractedFileName(name), d = a.ex.dataFiles[k];
  delete a.ex.dataFiles[k];
  return d ? new Blob([d.file.readAll()]) : null;
}
function readPage(a, name) {
  if (a.flags.solid) {
    // arsip solid harus dibuka berurutan dari awal, jadi sekali jalan untuk semua halaman
    if (!a.all) {
      a.all = new Map();
      try { for (const f of a.ex.extract({ files: h => !h.flags.directory && IMG.test(h.name) }).files) a.all.set(f.fileHeader.name, take(a, f.fileHeader.name)); } catch (e) {}
    }
    return a.all.get(name) || null;
  }
  // putaran harus selesai sendiri (tanpa return di tengah): arsip baru ditutup di akhir putaran
  let out = null;
  try { for (const f of a.ex.extract({ files: [name] }).files) out = take(a, f.fileHeader.name); } catch (e) { take(a, name); }
  return out;
}

let queue = Promise.resolve();
onmessage = ({ data: m }) => {
  queue = queue.then(async () => {
    try {
      const a = await open(m.key, m.blob);
      if (m.name == null) postMessage({ id: m.id, res: { names: a.files.map(h => h.name), encrypted: a.files.some(h => h.flags.encrypted), volume: a.flags.volume } });
      else postMessage({ id: m.id, res: readPage(a, m.name) });
    } catch (e) { cur = null; postMessage({ id: m.id, err: String(e && e.message || e), reason: e && e.reason || '' }); }
  });
};
