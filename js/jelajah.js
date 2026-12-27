/* Jelajah: koleksi buku gratis. Koleksi pilihan disimpan di folder lib/, pencarian penuh Project Gutenberg hanya di APK. */
window.Jelajah = (() => {
  const LV = { 1: 'Mudah', 2: 'Menengah', 3: 'Sulit' };
  const CATS = [['semua', 'Semua'], ['komik', 'Komik'], ['klasik', 'Klasik'], ['misteri', 'Misteri'], ['anak', 'Cerita anak'], ['petualangan', 'Petualangan']];
  const ROWS = { klasik: ['Klasik populer', 'Bahasa Inggris, bisa diterjemahkan'], misteri: ['Misteri', 'Detektif dan teka-teki'], anak: ['Cerita anak', 'Bahasa Inggris yang lebih ringan'], petualangan: ['Petualangan', 'Laut, hutan, dan dunia lain'], komik: ['Komik bahasa Indonesia', 'Pepper&Carrot karya David Revoy'] };
  const PICKS = ['pg1661', 'pg55', 'pg215', 'pg46', 'pg11', 'pg103', 'pg902', 'pg2852'];
  const EASY = ['pg55', 'pg16', 'pg902', 'pg236', 'pg113', 'pg11'];
  const SVG = { play: '<svg viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg>', check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>', out: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>', down: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M5 12.5a10 10 0 0 1 4-2.4M2 9a15 15 0 0 1 4.5-2.8M10.5 5a15 15 0 0 1 11.5 4M14.5 10.4a10 10 0 0 1 4.5 2.1M8.5 16a5 5 0 0 1 7 0M12 20h.01"/></svg>' };
  let cat = null, catP = null, sel = 'semua', extra = {};
  const canNet = () => { try { return !!(window.JBNative && JBNative.hasNet && JBNative.hasNet()); } catch (e) { return false; } };
  const net = u => '__jbnet/?u=' + encodeURIComponent(u);
  const week = () => Math.floor(Date.now() / 6048e5);

  function load() {
    if (cat) return Promise.resolve(cat);
    return catP || (catP = fetch('lib/katalog.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(d => { d.comics.forEach(c => { c.k = ['komik']; }); return cat = d; }).finally(() => { catP = null; }));
  }
  const all = () => cat ? [...cat.books, ...cat.comics] : [];
  const byId = id => all().find(x => x.id === id) || extra[id];
  const owned = id => books.find(b => b.src === id);
  const of = k => k === 'komik' ? cat.comics : cat.books.filter(b => b.k.includes(k));
  const isComic = x => x.id.startsWith('pc');
  const size = b => b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(1).replace('.', ',') + ' MB';
  const level = x => x.l ? `<small class="lv lv${x.l}">${LV[x.l]}</small>` : '';

  function tile(x) {
    const has = owned(x.id);
    return `<button class="ex-tile ${isComic(x) ? 'wide' : ''}" data-ex="${esc(x.id)}"><span class="ex-cv"><img src="${esc(x.c)}" alt="" loading="lazy">${has ? `<i class="ex-has" title="Sudah di rak">${SVG.check}</i>` : ''}</span><b>${esc(x.t)}</b><small>${isComic(x) ? `Episode ${x.n} · ${x.p} halaman` : esc(x.a)}</small>${level(x)}</button>`;
  }
  const story = s => `<button class="ex-tile sq" data-story="${esc(s.id)}"><span class="ex-cv"><img src="${esc(s.c)}" alt="" loading="lazy"><i class="ex-out">${SVG.out}</i></span><b>${esc(s.t)}</b><small>${esc(s.a)}</small></button>`;
  const row = (k, items) => `<div class="hrow"><div class="row-head"><div><h2>${ROWS[k][0]}</h2><small>${esc(ROWS[k][1])}</small></div><button class="link-btn" data-more="${k}">Semua ›</button></div><div class="hscroll">${items.map(tile).join('')}</div></div>`;
  const feat = (x, kick) => `<div class="ex-feat"><img class="bg" src="${x.c}" alt=""><button class="cv" data-ex="${x.id}" aria-label="Detail ${esc(x.t)}"><img src="${x.c}" alt=""></button><div><small class="kick">${kick}</small><b>${esc(x.t)}</b><p>${esc(x.s.split('. ')[0].replace(/\.$/, ''))}.</p><button class="btn-mint" data-read="${x.id}">${SVG.play}Baca sekarang</button></div></div>`;

  function offline(el) {
    el.innerHTML = `<div class="ex-off"><span>${SVG.off}</span><b>Tidak ada internet</b><p>Buku baru butuh internet untuk diunduh. Buku yang sudah ada di rak tetap bisa dibaca.</p><div><button class="btn-mint" data-retry>Coba lagi</button><button class="gbtn wide" data-shelf>Buka rak</button></div></div>`;
  }
  function body() {
    const el = $('#exBody');
    $('#exChips').innerHTML = CATS.map(([k, n]) => `<button class="chip ${k === sel ? 'on' : ''}" role="tab" aria-selected="${k === sel}" data-cat="${k}">${n}</button>`).join('');
    if (!cat || !navigator.onLine) { $('#exChips').hidden = true; offline(el); return; }
    $('#exChips').hidden = false;
    if (sel !== 'semua') { el.innerHTML = `<div class="ex-grid ${sel === 'komik' ? 'wide' : ''}">${of(sel).map(tile).join('')}</div>`; return; }
    const pick = byId(PICKS[week() % PICKS.length]); let easy = byId(EASY[week() % EASY.length]); if (easy === pick) easy = byId(EASY[(week() + 1) % EASY.length]);
    el.innerHTML = `<div class="ex-feats">${feat(pick, 'Pilihan minggu ini')}${feat(easy, 'Mudah untuk pemula')}</div>` + ['komik', 'klasik', 'misteri', 'anak', 'petualangan'].map(k => row(k, of(k))).join('')
      + `<div class="hrow"><div class="row-head"><div><h2>Cerita bergambar Indonesia</h2><small>Dari StoryWeaver, dibuka di Browser</small></div></div><div class="hscroll">${cat.stories.map(story).join('')}</div></div>
      <p class="ex-note">Buku dari Project Gutenberg (domain publik). Komik Pepper&amp;Carrot oleh David Revoy, terjemahan Aldrian Obaja Muis, CC BY 4.0. Cerita StoryWeaver berlisensi CC BY 4.0.</p>`;
  }
  async function open() { try { await load(); } catch (e) {} body(); }

  /* daftar satu kategori + saring level */
  let listK = 'klasik', listL = 0;
  function list() {
    $('#exListTitle').textContent = ROWS[listK][0];
    $('#exLevels').hidden = listK === 'komik';
    $('#exLevels').innerHTML = [[0, 'Semua'], [1, 'Mudah'], [2, 'Menengah'], [3, 'Sulit']].map(([v, n]) => `<button class="chip ${v === listL ? 'on' : ''}" role="tab" aria-selected="${v === listL}" data-lv="${v}">${n}</button>`).join('');
    const it = of(listK).filter(x => !listL || x.l === listL);
    $('#exGrid').className = 'ex-grid' + (listK === 'komik' ? ' wide' : '');
    $('#exGrid').innerHTML = it.length ? it.map(tile).join('') : '<p class="ex-none">Belum ada buku di level ini.</p>';
  }

  /* lembar detail */
  function detail(id) {
    const x = byId(id); if (!x) return;
    const has = owned(id), com = isComic(x);
    const facts = com ? [['Indonesia', 'bahasa'], [x.p, 'halaman'], [size(x.b), 'unduhan']] : [x.l ? [LV[x.l], 'level bahasa', 'lv' + x.l] : ['Inggris', 'bahasa'], x.p ? ['± ' + x.p, 'halaman'] : ['EPUB', 'format'], x.b ? [size(x.b), 'unduhan'] : ['Gratis', 'domain publik']];
    const sh = openSheet(`${com ? `<img class="ex-dwide" src="${esc(x.c)}" alt="">` : ''}<div class="ex-dhead">${com ? '' : `<img src="${esc(x.c)}" alt="">`}<div><b>${esc(x.t)}</b><span>${com ? `Pepper&amp;Carrot, episode ${x.n} · David Revoy` : esc(x.a)}</span><small>${com ? 'peppercarrot.com · CC BY 4.0' : 'Project Gutenberg · domain publik'}</small></div></div>
      <div class="ex-facts">${facts.map(f => `<span><b class="${f[2] || ''}">${esc(f[0])}</b><small>${f[1]}</small></span>`).join('')}</div>
      <p class="ex-syn">${esc(x.s || (com ? 'Kisah penyihir muda bernama Pepper dan kucingnya, Carrot. Balon teksnya sudah berbahasa Indonesia, jadi tidak perlu diterjemahkan.' : ''))}</p>
      <div class="ex-acts">${has ? `<button class="btn-mint" data-a="open">${SVG.play}${has.opened ? 'Lanjut baca' : 'Buka dari rak'}</button>` : `<button class="gbtn" data-a="save">${SVG.down}Simpan</button><button class="btn-mint" data-a="read">${SVG.play}Baca sekarang</button>`}</div>`);
    sh.classList.add('ex-sheet');
    sh.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { closeSheet(); const a = b.dataset.a; if (a === 'open') openBook(has.id); else get(x, a === 'read'); });
  }

  /* unduh lalu masuk rak */
  let job = null;
  const dataUrl = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
  async function get(x, read) {
    const old = owned(x.id); if (old) { if (read) openBook(old.id); return; }
    if (job) return;
    const j = job = { ctl: new AbortController() };
    if (read) {
      $('#exGetBg').style.backgroundImage = `url("${x.c}")`; $('#exGetCover').src = x.c; $('#exGetCover').classList.toggle('wide', isComic(x));
      $('#exGetT').textContent = 'Menyiapkan buku'; prog(0, x.b); show('exget');
    } else toast(`Menyimpan ${x.t}…`, null, null, 60000);
    let id = null, err = null;
    try {
      const r = await fetch(x.f, { signal: j.ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const total = x.b || +r.headers.get('X-Size') || 0, parts = []; let n = 0;
      const rd = r.body.getReader();
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (read) prog(n, total); }
      if (read) { $('#exGetT').textContent = 'Membuka buku'; prog(1, 1, ''); }
      const name = x.t.replace(/[\\/:*?"<>|]/g, '') + (isComic(x) ? '.cbz' : '.epub');
      const file = new File(parts, name, { type: isComic(x) ? 'application/vnd.comicbook+zip' : 'application/epub+zip' });
      const doc = await Parsers.parseFile(file);
      let cover = null; try { const c = await (await fetch(x.c)).blob(); if (/^image/.test(c.type) && c.size > 500) cover = await dataUrl(c); } catch (e) {}
      if (j.ctl.signal.aborted) throw new DOMException('batal', 'AbortError');
      id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      const title = isComic(x) ? `Pepper&Carrot ${x.n}: ${x.t}` : x.t;
      await DB.put('files', file, id);
      await DB.put('books', { id, title, author: x.a || '', type: doc.type, size: file.size, name, folder: '', src: x.id, added: Date.now(), opened: 0, sec: 0, blk: 0, pct: 0, nSec: doc.sections.length, cover: cover || doc.cover || null, posLabel: 'Belum dibuka' });
      docCache.set(id, doc); await loadBooks();
    } catch (e) { err = e; id = null; }
    job = null;
    const here = cur() === 'exget';
    if (id) {
      if (read && here) { stack.pop(); openBook(id); }
      else { refresh(); toast(`${x.t} masuk ke rak`, 'Buka', () => openBook(id), 5000); }
      return;
    }
    if (read && here) popScreen(); else hideToast();
    if (err && err.name === 'AbortError') return;
    console.warn(err);
    toast(navigator.onLine ? 'Buku belum bisa diunduh' : 'Tidak ada internet', 'Coba lagi', () => get(x, read), 7000);
  }
  function prog(n, total, txt) {
    $('#exGetBar').style.width = total ? Math.min(100, n / total * 100) + '%' : '30%';
    $('#exGetN').textContent = txt != null ? txt : total ? `${size(n).replace(/ (KB|MB)$/, m => /MB/.test(size(total)) === /MB/.test(m) ? '' : m)} dari ${size(total)}` : n ? size(n) : '';
  }
  function refresh() { const c = cur(); if (c === 'explore') body(); else if (c === 'exlist') list(); else if (c === 'exfind') found(); else if (c === 'home') renderHome(); }

  /* cari */
  let q = '', hits = [], more = 0, state = '', findGen = 0;
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const local = () => { const w = norm(q).split(/\s+/).filter(Boolean); return w.length ? all().filter(x => { const h = norm(x.t + ' ' + x.a + ' ' + x.k.join(' ') + (isComic(x) ? ' pepper carrot' : '')); return w.every(k => h.includes(k)); }) : []; };
  const hit = x => { const has = owned(x.id); return `<div class="ex-hit"><button class="m" data-ex="${esc(x.id)}"><img src="${esc(x.c)}" alt="" loading="lazy"><span><b>${esc(x.t)}</b><small>${esc(x.a)}${x.p ? ` · ${isComic(x) ? '' : '± '}${x.p} hal` : ''}</small>${level(x)}</span></button><button class="g ${has ? 'has' : ''}" data-${has ? 'open' : 'save'}="${esc(has ? has.id : x.id)}" aria-label="${has ? 'Buka dari rak' : 'Simpan ke rak'}">${has ? SVG.check : SVG.down}</button></div>`; };
  function found() {
    const el = $('#exFound'); $('#exQx').hidden = !$('#exQ').value;
    if (!q) { el.innerHTML = '<p class="ex-none">Contoh: sherlock, oz, atau jules verne.</p>'; return; }
    const loc = local(), ids = new Set(loc.map(x => x.id)), far = hits.filter(x => !ids.has(x.id));
    let h = loc.map(hit).join('');
    if (canNet()) {
      if (state === 'load') h += '<p class="ex-none">Mencari di Project Gutenberg…</p>';
      else if (state === 'err') h += '<p class="ex-none">Katalog Project Gutenberg belum bisa dimuat. <button class="link-btn" data-far>Coba lagi</button></p>';
      else if (far.length) h += '<h3 class="kicker">Dari Project Gutenberg</h3>' + far.map(hit).join('') + (more ? `<p class="ex-none">Masih ada ${more} buku lain. Tambahkan kata supaya lebih tepat.</p>` : '');
      else if (state === 'done' && !loc.length) h += '<p class="ex-none">Tidak ada buku gratis dengan kata itu. Coba judul bahasa Inggrisnya atau nama penulisnya.</p>';
      else if (!state) h += '<p class="ex-none"><button class="link-btn" data-far>Cari juga di seluruh Project Gutenberg</button></p>';
    } else h += `<p class="ex-none">${loc.length ? '' : 'Tidak ada di koleksi pilihan. '}Pencarian ke seluruh Project Gutenberg tersedia di aplikasi Android.</p>`;
    el.innerHTML = h;
  }
  /* indeks katalog resmi Project Gutenberg (lib/gutenberg.json): hanya teks Inggris yang pengarang & penerjemahnya wafat lebih dari 70 tahun lalu */
  let idx = null;
  async function index() {
    if (idx) return idx;
    const r = await fetch('lib/gutenberg.json'); if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json(), out = [];
    for (let i = 0; i < d.b.length; i += 3) { const a = d.a[d.b[i + 2]]; out.push([d.b[i], d.b[i + 1], a, norm(d.b[i + 1] + ' ' + a)]); }
    return idx = out;
  }
  const PG = 'https://www.gutenberg.org/';
  async function searchFar() {
    if (!q || !canNet()) return;
    const g = ++findGen; state = 'load'; hits = []; found();
    try {
      const all = await index(); if (g !== findGen) return;
      const nq = norm(q), w = nq.split(/\s+/).filter(Boolean), res = [], seen = new Set();
      for (const b of all) {
        if (!w.every(k => b[3].includes(k))) continue;
        const key = norm(b[1]) + b[2]; if (seen.has(key)) continue; seen.add(key); // satu edisi per judul
        const t = norm(b[1]), a = norm(b[2]), by = w.length > 1 ? w.every(k => a.includes(k)) : a.split(' ').pop() === nq; res.push([t === nq ? 0 : by ? 1 : t.startsWith(nq) ? 2 : t.includes(nq) ? 3 : 4, b]);
      }
      res.sort((x, y) => x[0] - y[0] || x[1][0] - y[1][0]);
      more = Math.max(0, res.length - 60);
      hits = res.slice(0, 60).map(([, b]) => { const id = 'pg' + b[0]; return byId(id) || (extra[id] = { id, t: b[1], a: b[2], k: [], s: 'Buku klasik berbahasa Inggris dari Project Gutenberg. Sinopsisnya belum tersedia.', c: net(`${PG}cache/epub/${b[0]}/pg${b[0]}.cover.medium.jpg`), f: net(`${PG}ebooks/${b[0]}.epub3.images`) }); });
      state = 'done';
    } catch (e) { if (g !== findGen) return; state = 'err'; }
    found();
  }

  /* beranda */
  async function home() {
    try { await load(); } catch (e) { $('#rowFree').hidden = $('#freeStrip').hidden = true; fitHome(); return; }
    const w = week(), n = cat.books.length, mix = [];
    for (let i = 0; i < 6; i++) { mix.push(cat.books[(w * 5 + i * 7) % n]); if (i === 1) mix.push(cat.comics[w % cat.comics.length]); }
    const uniq = [...new Set(mix)].filter(x => !owned(x.id));
    $('#rowFree').hidden = $('#freeStrip').hidden = false;
    $('#freeMini').innerHTML = uniq.map(x => `<button class="book ${isComic(x) ? 'wide' : ''}" data-ex="${x.id}" aria-label="${esc(x.t)}"><img class="free-cv" src="${x.c}" alt=""></button>`).join('');
    $('#freeImgs').innerHTML = uniq.slice(0, 3).map(x => `<img src="${x.c}" alt="">`).join('');
    fitHome();
  }

  document.addEventListener('error', e => { const t = e.target; if (t.tagName === 'IMG' && /__jbnet/.test(t.src)) t.src = 'icons/icon-192.png'; }, true);

  /* ketukan */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-ex],[data-story],[data-read],[data-more],[data-cat],[data-lv],[data-save],[data-explore],[data-retry],[data-shelf],[data-far]');
    if (!t || !t.closest('#s-explore,#s-exlist,#s-exfind,#s-home')) return;
    const d = t.dataset;
    if (d.ex) detail(d.ex);
    else if (d.read) get(byId(d.read), true);
    else if (d.save) get(byId(d.save), false);
    else if (d.story) { const s = cat.stories.find(x => x.id === d.story); if (window.JBNative) JBNative.openSite(s.u, 'id'); else window.open(s.u, '_blank', 'noopener'); }
    else if (d.more) { listK = d.more; listL = 0; show('exlist'); }
    else if (d.cat) { sel = d.cat; body(); $('#exScroll').scrollTop = 0; }
    else if (d.lv) { listL = +d.lv; list(); }
    else if ('explore' in d) { stack = ['home', 'explore']; render('home'); }
    else if ('retry' in d) open();
    else if ('shelf' in d) { stack = ['home', 'shelf']; render(cur()); }
    else if ('far' in d) searchFar();
  });
  $('#exFound').addEventListener('click', e => { const o = e.target.closest('[data-open]'); if (o) openBook(o.dataset.open); });
  $('#exSearchBtn').onclick = () => { show('exfind'); $('#exQ').focus(); };
  $('#exQ').oninput = () => { q = $('#exQ').value.trim(); findGen++; state = ''; hits = []; found(); };
  $('#exFindForm').onsubmit = e => { e.preventDefault(); $('#exQ').blur(); searchFar(); };
  $('#exQx').onclick = () => { $('#exQ').value = ''; $('#exQ').oninput(); $('#exQ').focus(); };
  $('#exGetX').onclick = () => onBack();
  addEventListener('online', () => { if (cur() === 'explore') open(); }); addEventListener('offline', () => { if (cur() === 'explore') body(); });
  onShow.explore = open; onShow.exlist = list; onShow.exfind = async () => { try { await load(); } catch (e) {} found(); };
  onHide.exget = () => { if (job) job.ctl.abort(); };
  return { home, load, detail, get, byId, _far: searchFar };
})();
if (cur() === 'home') renderHome();
