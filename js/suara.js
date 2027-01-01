/* Suara pembaca: suara AI Google (Chirp 3 HD) bila diaktifkan, dengan suara ponsel sebagai cadangan */
const CloudVoice = (() => {
  const API = 'https://texttospeech.googleapis.com/v1/', CACHE = 'jendela-baca-suara', KEEP = 300;
  const LANG = { 'id-ID': 'id-ID', 'en-US': 'en-US', 'ja-JP': 'ja-JP', 'ko-KR': 'ko-KR', 'zh-CN': 'cmn-CN' };
  const fail = (code, msg) => Object.assign(new Error(msg), { code, user: msg });
  // Google menghitung jatah per bulan menurut waktu Pasifik
  const month = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }).slice(0, 7);
  const used = () => { const u = Settings.get('ttsUse'); return u && u.m === month() ? u.n : 0; };
  const addUse = n => { Settings.set('ttsUse', { m: month(), n: Math.max(0, used() + n) }); Settings.flush(); };
  const limit = () => Settings.get('ttsLimit') || 900000;
  const key = () => Settings.get('ttsKey') || '';
  const on = () => Settings.get('ttsMode') === 'ai' && !!key();
  let coolUntil = 0; // setelah gagal, pakai suara ponsel dulu sebentar

  async function call(path, body, k = key()) {
    if (!navigator.onLine) throw fail('offline', 'Sedang offline');
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
    let r, j;
    try {
      r = await fetch(API + path, { method: body ? 'POST' : 'GET', signal: ac.signal, headers: Object.assign({ 'X-Goog-Api-Key': k }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
      j = await r.json().catch(() => ({}));
    } catch (e) { throw fail('net', 'Google tidak bisa dihubungi'); } finally { clearTimeout(t); }
    if (r.ok) return j;
    const err = j.error || {}, why = ((err.details || []).find(d => d.reason) || {}).reason || '', txt = why + ' ' + (err.message || '');
    const e = /API_KEY_INVALID|not valid/i.test(txt) ? fail('key', 'Kunci tidak dikenali Google. Salin ulang kuncinya')
      : /REFERRER/i.test(txt) ? fail('key', 'Kunci ini tidak mengizinkan situs iiddon.github.io')
      : /SERVICE_BLOCKED/i.test(txt) ? fail('key', 'Kunci ini tidak mengizinkan Cloud Text-to-Speech API')
      : /SERVICE_DISABLED|has not been used/i.test(txt) ? fail('key', 'Cloud Text-to-Speech API belum diaktifkan di Google Cloud')
      : /billing/i.test(txt) ? fail('key', 'Penagihan belum aktif di Google Cloud')
      : r.status === 429 ? fail('busy', 'Google membatasi permintaan untuk sementara')
      : fail(r.status === 401 || r.status === 403 ? 'key' : 'other', 'Google menolak permintaan (' + r.status + ')');
    e.rejected = true; throw e;
  }
  // potong di akhir kalimat; kalimat yang terlalu panjang dipotong di koma atau spasi
  function split(text, max = 450) {
    const out = []; let cur = '';
    const push = () => { if (/[\p{L}\p{N}]/u.test(cur)) out.push(cur.trim()); cur = ''; };
    const sents = [];
    for (const s of text.replace(/\s+/g, ' ').match(/[^.!?…。！？]+[.!?…。！？]*["'”’」)\]]*\s*|[.!?…。！？]+\s*/g) || []) {
      const last = sents.length - 1; // titik di tengah angka atau singkatan (1.500, a.n.) bukan akhir kalimat
      if (last >= 0 && !/(\s|[。！？]["'”’」)\]]*)$/.test(sents[last])) sents[last] += s; else sents.push(s);
    }
    for (let s of sents) {
      while (s.length > max) { if (cur) push(); let c = Math.max(s.lastIndexOf(', ', max), s.lastIndexOf('、', max)) + 1; if (c < 80) c = s.lastIndexOf(' ', max); if (c < 80) c = max; cur = s.slice(0, c); push(); s = s.slice(c); }
      if (cur && (cur + s).length > max) push();
      cur += s;
    }
    push(); return out;
  }
  async function idOf(s) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
  const wait = new Map();
  // satu potongan suara: dari simpanan dulu, baru dari Google (potongan yang sama tidak ditagih dua kali)
  function clip(text, lang, voice = Settings.get('ttsVoice') || 'Kore') {
    const name = `${LANG[lang]}-Chirp3-HD-${voice}`, k = name + '|' + text;
    if (wait.has(k)) return wait.get(k);
    const p = (async () => {
      let c = null, url = '';
      try { c = await caches.open(CACHE); url = 'https://suara.invalid/' + await idOf(k); const hit = await c.match(url); if (hit) return await hit.blob(); } catch (e) {}
      if (Date.now() < coolUntil) throw fail('cool', '');
      const n = [...text].length;
      if (used() + n > limit()) throw fail('limit', 'Batas suara AI bulan ini sudah tercapai');
      addUse(n); // dicatat sebelum dikirim supaya batas tidak pernah terlewati
      let j;
      try { j = await call('text:synthesize', { input: { text }, voice: { languageCode: LANG[lang], name }, audioConfig: { audioEncoding: 'MP3' } }); }
      catch (e) { if (e.rejected || e.code === 'offline') addUse(-n); coolUntil = Date.now() + (e.code === 'key' ? 300000 : e.code === 'other' ? 0 : 20000); throw e; }
      if (!j.audioContent) throw fail('other', 'Google tidak mengirim suara');
      const blob = new Blob([Uint8Array.from(atob(j.audioContent), ch => ch.charCodeAt(0))], { type: 'audio/mpeg' });
      try { if (c) { await c.put(url, new Response(blob)); const ks = await c.keys(); for (const q of ks.slice(0, Math.max(0, ks.length - KEEP))) await c.delete(q); } } catch (e) {}
      return blob;
    })();
    wait.set(k, p); p.catch(() => {}).then(() => wait.delete(k));
    return p;
  }

  const audio = new Audio(); let primed = false, endNow = null;
  // Safari hanya mengizinkan suara yang dimulai dari ketukan, jadi pemutar "dibuka" dulu dengan suara kosong
  function prime() {
    if (primed) return; primed = true;
    audio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
    const p = audio.play(); if (p) p.catch(() => {});
  }
  // 'end' selesai, 'stop' dihentikan, 'err' gagal diputar
  function play(blob, rate) {
    return new Promise(res => {
      const url = URL.createObjectURL(blob);
      const fin = v => { if (endNow !== fin) return; endNow = null; audio.onended = audio.onerror = null; URL.revokeObjectURL(url); res(v); };
      endNow = fin;
      audio.onended = () => fin('end'); audio.onerror = () => fin('err');
      audio.src = url; audio.defaultPlaybackRate = audio.playbackRate = rate; audio.preservesPitch = true;
      audio.play().catch(e => { if (e.name !== 'AbortError') fin('err'); });
    });
  }
  function stop() { const f = endNow; if (f) { audio.pause(); f('stop'); } }
  // Android menjeda suara saat aplikasi di latar belakang: lanjutkan saat kembali
  document.addEventListener('visibilitychange', () => { if (!document.hidden && endNow && audio.paused) audio.play().catch(() => {}); });

  async function voices(k) {
    const j = await call('voices?languageCode=id-ID', null, k);
    return (j.voices || []).filter(v => /^id-ID-Chirp3-HD-\w+$/.test(v.name)).map(v => ({ n: v.name.split('-').pop(), f: v.ssmlGender === 'FEMALE' })).sort((a, b) => b.f - a.f || a.n.localeCompare(b.n));
  }
  return { on, used, limit, split, clip, play, stop, prime, voices, has: l => l in LANG, retry: () => { coolUntil = 0; }, async clear() { try { await caches.delete(CACHE); } catch (e) {} } };
})();

const Say = (() => {
  let gen = 0, told = '';
  const note = e => { if (e.code === 'cool' || told === e.code) return; told = e.code; toast(`${e.user || 'Suara AI sedang bermasalah'}. Sementara memakai suara ponsel.`, null, null, 5000); };
  // next = paragraf setelah ini, disiapkan lebih dulu supaya tidak ada jeda
  async function speak(text, lang = 'en-US', rate = 1, next = null) {
    const me = ++gen;
    if (!CloudVoice.on() || !CloudVoice.has(lang)) return PhoneSay.speak(text, lang, rate);
    CloudVoice.prime();
    const parts = CloudVoice.split(text);
    for (let i = 0; i < parts.length; i++) {
      let r = 'err';
      try {
        const blob = await CloudVoice.clip(parts[i], lang);
        if (me !== gen) return false;
        if (i + 1 < parts.length) CloudVoice.clip(parts[i + 1], lang).catch(() => {});
        else if (next && CloudVoice.has(next.lang)) { const p = CloudVoice.split(next.text)[0]; if (p) CloudVoice.clip(p, next.lang).catch(() => {}); }
        r = await CloudVoice.play(blob, rate);
        if (r === 'end') told = '';
      } catch (e) { if (me !== gen) return false; note(e); }
      if (me !== gen || r === 'stop') return false;
      if (r === 'err') return PhoneSay.supported() ? PhoneSay.speak(parts.slice(i).join(' '), lang, rate) : false;
    }
    return true;
  }
  function stop() { gen++; CloudVoice.stop(); PhoneSay.stop(); }
  return { speak, stop, supported: () => CloudVoice.on() || PhoneSay.supported(), forget: () => { told = ''; } };
})();

/* Lembar pengaturan suara */
const VoiceUI = (() => {
  const SAMPLE = 'Halo, aku siap membacakan buku untukmu. Kita mulai dari halaman mana hari ini?';
  const GUIDE = 'https://iiddon.github.io/jendela-baca/panduan-suara.html';
  const num = n => n.toLocaleString('id-ID');
  let pick = null, busy = false, seq = 0;
  const summary = () => CloudVoice.on() ? `Suara AI Google · ${Settings.get('ttsVoice') || 'Kore'}` : 'Suara ponsel';
  function open() { pick = Settings.get('ttsVoice') || 'Kore'; busy = false; openSheet('', () => { seq++; Say.stop(); if (cur() === 'settings') renderSettings(); }); draw(); }
  function draw() {
    const sh = $('#sheet'), top = sh.scrollTop, ai = Settings.get('ttsMode') === 'ai', has = !!Settings.get('ttsKey'), list = Settings.get('ttsVoices') || [];
    const u = CloudVoice.used(), l = CloudVoice.limit(), chosen = Settings.get('ttsVoice') || 'Kore';
    const o = (k, v, t, cur) => `<button data-${k}="${v}" class="${cur ? 'on' : ''}" aria-pressed="${!!cur}">${t}</button>`;
    const group = (t, f) => `<p class="vo-h">${t}</p><div class="vo-list">${list.filter(v => v.f === f).map(v => `<button class="chip ${v.n === pick ? 'on' : ''}" data-v="${esc(v.n)}" aria-pressed="${v.n === pick}">${esc(v.n)}${v.n === chosen ? ' ✓' : ''}</button>`).join('')}</div>`;
    sh.innerHTML = `<div class="grab"></div><h3>Suara pembaca</h3><div class="opts vo-mode">${o('mode', 'phone', 'Suara ponsel', !ai)}${o('mode', 'ai', 'Suara AI Google', ai)}</div>` + (!ai
      ? '<p class="vo-p">Memakai suara bawaan perangkat. Gratis dan bisa offline.</p>'
      : !has
        ? `<p class="vo-p">Suaranya paling natural. Kamu perlu kunci API dari Google Cloud. Saat baca keras dipakai, teks yang dibacakan dikirim ke Google.</p>
          <button class="btn block" data-act="guide">Cara mendapatkan kunci</button>
          <input id="voKey" class="input vo-key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Tempel kunci API di sini" aria-label="Kunci API Google">
          <p class="vo-p" id="voMsg" role="status">Kunci hanya disimpan di perangkat ini.</p>
          <button class="btn primary block" data-act="connect">Sambungkan</button>`
        : `<p class="vo-p" id="voMsg" role="status">Ketuk nama untuk mendengar contohnya.</p>${group('Perempuan', true)}${group('Laki-laki', false)}
          <button class="btn primary block" data-act="use" ${pick === chosen ? 'disabled' : ''}>${pick === chosen ? `${esc(chosen)} sedang dipakai` : `Pakai suara ${esc(pick)}`}</button>
          <p class="vo-h">Pemakaian bulan ini</p><div class="vo-use"><span class="pbar"><i style="width:${Math.min(100, u / l * 100)}%"></i></span><small>${num(u)} dari ${num(l)} karakter</small></div>
          <div class="set-row"><span class="lbl">Batas per bulan<small>Setelah tercapai, aplikasi memakai suara ponsel</small></span><div class="opts">${[[250000, '250 rb'], [450000, '450 rb'], [900000, '900 rb']].map(([v, t]) => o('lim', v, t, v === l)).join('')}</div></div>
          <p class="vo-p">Hitungan ini hanya untuk perangkat ini. Jatah gratis Google 1 juta karakter per bulan dipakai bersama, jadi pilih 450 rb bila memakai dua perangkat.</p>
          <button class="btn block" data-act="forget">Hapus kunci dari perangkat ini</button>`);
    sh.scrollTop = top;
  }
  const msg = t => { const m = $('#voMsg'); if (m) m.textContent = t; };
  async function connect() {
    const k = $('#voKey').value.trim(); if (busy) return;
    if (!k) { msg('Tempel dulu kunci API-nya.'); return; }
    busy = true; const b = $('#sheet [data-act=connect]'), me = ++seq; b.disabled = true; b.textContent = 'Memeriksa…';
    try {
      const list = await CloudVoice.voices(k);
      if (!list.length) throw Object.assign(new Error(), { user: 'Google tidak memberikan suara Indonesia untuk kunci ini' });
      Settings.set('ttsKey', k); Settings.set('ttsVoices', list);
      if (!list.some(v => v.n === Settings.get('ttsVoice'))) Settings.set('ttsVoice', (list.find(v => v.n === 'Kore') || list[0]).n);
      pick = Settings.get('ttsVoice'); Settings.flush(); CloudVoice.retry(); Say.forget();
      if (me === seq) draw();
    } catch (e) { if (me === seq) { msg((e.user || 'Kunci gagal diperiksa') + '.'); b.disabled = false; b.textContent = 'Sambungkan'; } }
    busy = false;
  }
  async function sample(v) {
    const me = ++seq; Say.stop(); CloudVoice.prime(); CloudVoice.retry(); pick = v; draw(); msg(`Menyiapkan suara ${v}…`);
    try { const b = await CloudVoice.clip(SAMPLE, 'id-ID', v); if (me !== seq) return; draw(); msg(`Memutar contoh suara ${v}.`); await CloudVoice.play(b, Settings.get('rate') || 1); if (me === seq) msg('Ketuk nama untuk mendengar contohnya.'); }
    catch (e) { if (me === seq) msg((e.user || 'Contoh gagal diputar') + '.'); }
  }
  document.getElementById('sheet').addEventListener('click', async e => {
    const b = e.target.closest('[data-mode],[data-v],[data-lim],[data-act]'); if (!b || !b.closest('#sheet') || !$('#sheet .vo-mode')) return;
    const d = b.dataset;
    if (d.mode) { seq++; Say.stop(); Settings.set('ttsMode', d.mode); draw(); }
    else if (d.lim) { Settings.set('ttsLimit', +d.lim); Say.forget(); draw(); }
    else if (d.v) sample(d.v);
    else if (d.act === 'guide') { if (window.JBNative) JBNative.openExternal(GUIDE); else window.open(GUIDE, '_blank', 'noopener'); }
    else if (d.act === 'connect') connect();
    else if (d.act === 'use') { Settings.set('ttsVoice', pick); draw(); }
    else if (d.act === 'forget') {
      if (!await confirmDlg({ title: 'Hapus kunci suara AI?', text: 'Aplikasi kembali memakai suara ponsel. Kuncinya tetap ada di Google Cloud.', ok: 'Hapus', danger: true })) return;
      Say.stop(); Settings.set('ttsKey', ''); Settings.set('ttsMode', 'phone'); Settings.flush(); await CloudVoice.clear(); draw();
    }
  });
  return { open, summary };
})();
