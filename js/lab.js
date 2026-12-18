'use strict';
/* ==========================================================================
   lab.js — Laboratorium AI: jalankan dan lihat eksperimen langsung di browser.
   Tab: Pencarian · Fuzzy · GA · Kondisi (bukti fuzzy) · Konfigurasi.
   Fungsi eksperimen (exp*) murni; LAB.runAll() dipakai juga untuk membuat laporan.
   ========================================================================== */
(function () {
  const $l = (id) => document.getElementById(id);
  const SEED = [11, 22, 33, 44, 55];
  let cfg = JSON.parse(JSON.stringify(KEBUN_CONFIG)), M = baca(cfg);
  const st = { tab: 'cari', layu: 60, jarak: 12 };
  const f1 = (v) => (+v).toFixed(1), f0 = (v) => (+v).toFixed(0), teksUrut = (o) => o.map((i) => i + 1).join('');
  const WARNA = ['#ff6fa5', '#ffb347', '#6ec6ff', '#3f9c5a', '#b69cf2', '#e8495b', '#7be0b5', '#8a7a90'];

  /* ---------------------------- model peta dari config -------------------- */
  function baca(c) {
    const r = c.peta, H = r.length, W = r[0].length, B = c.biaya, pos = {}, hama = [];
    if (r.some((s) => s.length !== W)) throw new Error('Semua baris peta harus sama panjang');
    r.forEach((s, y) => [...s].forEach((ch, x) => { if (ch === 'P' || /[1-9]/.test(ch)) pos[ch] = { x, y }; if (ch === 'H') hama.push({ x, y }); }));
    if (!pos.P) throw new Error("Peta wajib punya 'P' (pohon)");
    const bunga = []; for (let i = 1; pos[i]; i++) bunga.push({ id: i, ...pos[i] });
    if (bunga.length < 2) throw new Error('Minimal 2 bunga bernomor 1,2,3…');
    const biaya = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? Infinity : ({ '#': Infinity, s: B.semak, r: B.rawa }[r[y][x]] ?? B.rumput));
    return { W, H, baris: r, pos, hama, bunga, biaya };
  }
  const T = (id) => M.pos[id], titikAwal = () => [M.pos.P, ...M.bunga, M.pos.P];
  const cache = {}, matriks = (algo) => (cache[algo + JSON.stringify(cfg.peta) + JSON.stringify(cfg.biaya)] ||= bangunMatriks(titikAwal(), M.W, M.H, M.biaya, algo));
  const objHama = (a) => a.map((h) => (Array.isArray(h) ? { x: h[0], y: h[1] } : h));
  function perencana(algo, kondisi, pakaiFuzzy) {
    const m = matriks(algo), bunga = M.bunga.map((b, i) => ({ ...b, layu: kondisi.layu[i] ?? 50 })), w = bobotBunga(bunga, objHama(kondisi.hama), pakaiFuzzy, cfg.ambangLayu, cfg.ambangJarak);
    return { m, w, fit: buatFitness(m.D, w, cfg.alfa) };
  }

  /* -------------------------------- eksperimen ---------------------------- */
  function expCari() {
    const baris = [], lebih = [];
    for (const [a, b] of cfg.pasangan) {
      const hasil = {};
      for (const al of DAFTAR_ALGO) {
        const r = cari(al, T(a), T(b), M.W, M.H, M.biaya); let tot = 0;
        for (let k = 0; k < 10; k++) tot += cari(al, T(a), T(b), M.W, M.H, M.biaya).ms;
        hasil[al] = r; baris.push({ pasangan: a + '→' + b, algo: NAMA_ALGO[al], langkah: r.langkah, biaya: r.biaya, ekspansi: r.ekspansi, ms: tot / 10 });
      }
      if (hasil.bfs.biaya > hasil.astar.biaya) lebih.push({ pasangan: a + '→' + b, algo: 'BFS', biaya: hasil.bfs.biaya, astar: hasil.astar.biaya, langkah: hasil.bfs.langkah, langkahAstar: hasil.astar.langkah });
    }
    const rata = DAFTAR_ALGO.map((al) => { const rr = baris.filter((r) => r.algo === NAMA_ALGO[al]), m = (k) => rr.reduce((s, r) => s + r[k], 0) / rr.length; return { algo: NAMA_ALGO[al], biaya: m('biaya'), ekspansi: m('ekspansi'), ms: m('ms') }; });
    const ids = Object.keys(M.pos); let salah = 0, total = 0;     // admissible: A* (h Manhattan) harus sama dengan Dijkstra (h = 0)
    for (const a of ids) for (const b of ids) if (a !== b) { total++; if (cari('astar', T(a), T(b), M.W, M.H, M.biaya).biaya !== cari('astar', T(a), T(b), M.W, M.H, M.biaya, 0).biaya) salah++; }
    return { baris, lebih, rata, admissible: { pasangan: total, tidakSama: salah } };
  }
  const UJI = { bunga: [[0, 0], [0, 100], [3, 20], [7, 50], [12, 80], [30, 0], [30, 100], [5, 35], [10, 65]], hama: [[0, 0], [0, 1], [3, .2], [7, .5], [12, .8], [30, 0], [30, 1], [5, .35], [10, .65]] };
  function expFuzzy() {
    const out = {};
    for (const [nama, sis, ubah] of [['bunga', FUZZY_BUNGA, (c) => c], ['hama', FUZZY_HAMA, (c) => pengaliHama({ tegas: c })]]) {
      out[nama] = UJI[nama].map(([a, b]) => { const r = sis.infer(a, b); return { m1: a, m2: b, tegas: r.tegas, nilai: ubah(r.tegas), aturan: r.aktif.map((x) => `${x.a}&${x.b}→${x.keluar}(${x.w.toFixed(2)})`).join('; ') }; });
    }
    return out;
  }
  function expGA(algo = 'astar') {
    const pl = perencana(algo, cfg.kondisi[0], true), n = M.bunga.length, bf = n <= 9 ? bruteForce(n, pl.fit) : null, baris = [], kurva = [];
    for (const c of cfg.gaKombinasi) {
      const rs = SEED.map((s) => jalankanGA(n, pl.fit, { ...cfg.ga, ...c, seed: s })), fs = rs.map((r) => r.fitness);
      const rata = fs.reduce((a, b) => a + b, 0) / fs.length, sd = Math.sqrt(fs.reduce((a, b) => a + (b - rata) ** 2, 0) / fs.length);
      baris.push({ nama: c.nama, populasi: c.populasi, generasi: c.generasi, pc: c.pc, pm: c.pm, elitisme: c.elitisme, terbaik: Math.min(...fs), rata, sd, capai: bf ? fs.filter((x) => Math.abs(x - bf.fitness) < 1e-9).length : null, ms: rs.reduce((a, r) => a + r.ms, 0) / rs.length });
      kurva.push({ label: c.nama, data: rs[0].riwayatTerbaik.map((_, i) => rs.reduce((a, r) => a + r.riwayatTerbaik[Math.min(i, r.riwayatTerbaik.length - 1)], 0) / rs.length) });
    }
    return { baris, kurva, bf: bf && { urutan: teksUrut(bf.terbaik), fitness: bf.fitness, ms: bf.ms, evaluasi: bf.evaluasi } };
  }
  function expBF(algo = 'astar') {
    const pl = perencana(algo, cfg.kondisi[0], true), n = M.bunga.length, ga = jalankanGA(n, pl.fit, cfg.ga), bf = bruteForce(n, pl.fit);
    const rinci = (r) => ({ urutan: teksUrut(r.terbaik), fitness: r.fitness, biaya: biayaRute(pl.m.D, r.terbaik), evaluasi: r.evaluasi, ms: r.ms });
    return { n, ga: rinci(ga), bf: rinci(bf) };
  }
  function expKondisi() {
    const baris = [], jalan = (nama, k, fz) => { const pl = perencana('astar', k, fz), ga = jalankanGA(M.bunga.length, pl.fit, cfg.ga); baris.push({ nama, layu: k.layu.join(' '), hama: k.hama.map((p) => `(${p[0]},${p[1]})`).join(' '), fuzzy: fz, w: pl.w, urutan: teksUrut(ga.terbaik), biaya: biayaRute(pl.m.D, ga.terbaik), fitness: ga.fitness, terbaik: ga.terbaik, m: pl.m }); };
    for (const k of cfg.kondisi) jalan(k.nama + ' (Fuzzy)', k, true);
    jalan(cfg.kondisi[0].nama + ' (ambang tegas, tanpa Fuzzy)', cfg.kondisi[0], false);
    return baris;
  }
  function expTerpadu() {
    const k = cfg.kondisi[0];
    return DAFTAR_ALGO.map((al) => { const pl = perencana(al, k, true), ga = jalankanGA(M.bunga.length, pl.fit, cfg.ga); return { algo: NAMA_ALGO[al], urutan: teksUrut(ga.terbaik), biaya: biayaRute(pl.m.D, ga.terbaik), fitness: ga.fitness, ekspansi: pl.m.ekspansi, ms: pl.m.ms }; });
  }
  function runAll() {
    return { judul: cfg.judul, peta: cfg.peta, biaya: cfg.biaya, pasangan: cfg.pasangan, ga: cfg.ga, alfa: cfg.alfa, cari: expCari(), fuzzy: expFuzzy(), ga_exp: expGA(), bf: expBF(),
      kondisi: expKondisi().map((r) => ({ ...r, m: undefined })), terpadu: expTerpadu(), mf: { bunga: FUZZY_BUNGA.def, hama: FUZZY_HAMA.def } };
  }

  /* --------------------------------- gambar ------------------------------- */
  function gambarPeta(cv, o = {}) {
    const C = Math.floor(cv.width / M.W), c = cv.getContext('2d'); cv.height = C * M.H; c.clearRect(0, 0, cv.width, cv.height);
    for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) {
      const ch = M.baris[y][x]; c.fillStyle = ch === '#' ? '#2f7d4f' : ch === 's' ? '#6fbf7a' : ch === 'r' ? '#7fb8ae' : ((x + y) % 2 ? '#b4e497' : '#a9dd8b'); c.fillRect(x * C, y * C, C - 1, C - 1);
      if (ch === 's') { c.fillStyle = '#3f9c5a'; c.beginPath(); c.arc((x + .5) * C, (y + .5) * C, C * .3, 0, 7); c.fill(); }
    }
    if (o.dikunjungi) { c.fillStyle = 'rgba(255,111,165,.28)'; for (const i of o.dikunjungi) c.fillRect((i % M.W) * C, ((i / M.W) | 0) * C, C - 1, C - 1); }
    (o.jalur || []).forEach((p) => { c.strokeStyle = p.warna; c.lineWidth = p.tebal || 3; c.setLineDash(p.putus || []); c.beginPath(); p.titik.forEach((s, i) => (i ? c.lineTo : c.moveTo).call(c, (s.x + .5) * C, (s.y + .5) * C)); c.stroke(); c.setLineDash([]); });
    c.font = `700 ${C * .55}px Fredoka, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const titik = (x, y, warna, t) => { c.fillStyle = warna; c.beginPath(); c.arc((x + .5) * C, (y + .5) * C, C * .4, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillText(t, (x + .5) * C, (y + .55) * C); };
    for (const h of (o.hama || M.hama)) titik(h.x, h.y, '#e8495b', 'H');
    titik(M.pos.P.x, M.pos.P.y, '#3f9c5a', 'P');
    M.bunga.forEach((b, i) => titik(b.x, b.y, WARNA[i % WARNA.length], o.label ? o.label[i] : b.id));
  }
  function jalurRute(m, urutan) {
    const out = []; let p = 0;
    urutan.forEach((j, k) => { out.push({ titik: m.ruas[p + '>' + (j + 1)].jalur, warna: WARNA[k % WARNA.length], tebal: 3 }); p = j + 1; });
    out.push({ titik: m.ruas[p + '>' + (urutan.length + 1)].jalur, warna: '#8a7a90', tebal: 3, putus: [6, 4] }); return out;
  }
  function grafikGaris(cv, seri, acuan) {
    const c = cv.getContext('2d'), w = cv.width, h = cv.height, kiri = 46, bawah = 24, atas = 10, kanan = 10; c.clearRect(0, 0, w, h);
    const semua = seri.flatMap((s) => s.data).concat(acuan != null ? [acuan] : []), lo = Math.min(...semua), hi = Math.max(...semua), xs = Math.max(...seri.map((s) => s.data.length)) - 1;
    const Y = (v) => atas + (h - atas - bawah) * (1 - (v - lo) / ((hi - lo) || 1)), X = (i) => kiri + (w - kiri - kanan) * i / (xs || 1);
    c.strokeStyle = 'rgba(120,90,130,.25)'; c.fillStyle = '#8a7a90'; c.font = '11px Fredoka'; c.textAlign = 'right';
    for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4, y = Y(v); c.beginPath(); c.moveTo(kiri, y); c.lineTo(w - kanan, y); c.stroke(); c.fillText(f0(v), kiri - 5, y + 4); }
    c.textAlign = 'center'; c.fillText('generasi (0–' + xs + ')', w / 2, h - 5);
    if (acuan != null) { c.strokeStyle = '#4a3a4f'; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(kiri, Y(acuan)); c.lineTo(w - kanan, Y(acuan)); c.stroke(); c.setLineDash([]); }
    seri.forEach((s, k) => { c.strokeStyle = WARNA[k]; c.lineWidth = 2; c.beginPath(); s.data.forEach((v, i) => (i ? c.lineTo : c.moveTo).call(c, X(i), Y(v))); c.stroke(); });
  }
  function grafikMF(cv, sis, nilai) {
    const c = cv.getContext('2d'), w = cv.width, h = cv.height, defs = [...sis.def.masukan, { nama: 'keluaran (0–100)', rentang: [0, 100], himpunan: sis.def.keluaran }], gw = w / 3;
    c.clearRect(0, 0, w, h); c.font = '11px Fredoka'; c.textAlign = 'center';
    defs.forEach((d, i) => {
      const [lo, hi] = d.rentang, x0 = i * gw + 12, pw = gw - 24, ph = h - 34; c.fillStyle = '#8a7a90'; c.fillText(d.nama, x0 + pw / 2, h - 4);
      Object.keys(d.himpunan).forEach((k, j) => {
        c.strokeStyle = WARNA[j]; c.lineWidth = 2; c.beginPath();
        for (let s = 0; s <= 100; s++) { const v = lo + (hi - lo) * s / 100, y = 8 + ph * (1 - trapesium(v, ...d.himpunan[k])); (s ? c.lineTo : c.moveTo).call(c, x0 + pw * s / 100, y); } c.stroke();
        c.fillStyle = WARNA[j]; c.fillText(k, x0 + 20 + j * 46, 14);
      });
      if (nilai && nilai[i] != null) { const x = x0 + pw * (nilai[i] - lo) / (hi - lo); c.strokeStyle = '#4a3a4f'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(x, 8); c.lineTo(x, 8 + ph); c.stroke(); c.setLineDash([]); }
    });
  }

  /* --------------------------------- tampilan ----------------------------- */
  const tabel = (kepala, baris) => `<table><thead><tr>${kepala.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${baris.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const angka = (id, label, v, step = 1) => `<label>${label}<input type="number" id="${id}" value="${v}" step="${step}"></label>`;
  const pilihAlgo = (id, cur) => `<select id="${id}">${DAFTAR_ALGO.map((a) => `<option value="${a}" ${a === cur ? 'selected' : ''}>${NAMA_ALGO[a]}</option>`).join('')}</select>`;
  const pilihKondisi = (id) => `<select id="${id}">${cfg.kondisi.map((k, i) => `<option value="${i}">${k.nama}</option>`).join('')}</select>`;
  const TAB = [['cari', '🧭 Pencarian'], ['fuzzy', '🌫️ Fuzzy'], ['ga', '🧬 GA'], ['kondisi', '🔗 Kondisi'], ['cfg', '⚙️ Konfigurasi']];
  function bangun() {
    $l('lab').innerHTML = `<div class="lab-kartu"><div class="lab-kepala"><h2>🔬 Laboratorium AI</h2><div class="tab">${TAB.map(([k, n]) => `<button data-t="${k}">${n}</button>`).join('')}</div><button class="x" id="lab-tutup" title="Tutup (Esc)">✕</button></div>
      <div class="lab-isi"><div><canvas id="lab-peta" width="500"></canvas><div class="legenda kecil"><i style="background:#a9dd8b"></i>rumput (${cfg.biaya.rumput}) <i style="background:#6fbf7a"></i>semak (${cfg.biaya.semak}) <i style="background:#7fb8ae"></i>rawa (${cfg.biaya.rawa}) <i style="background:#2f7d4f"></i>pagar · P pohon · 1–${M.bunga.length} bunga · H hama</div><div id="lab-cat" class="catatan"></div></div>
      <div id="lab-panel"></div></div></div>`;
    $l('lab-tutup').onclick = tutup; document.querySelectorAll('.tab button').forEach((b) => (b.onclick = () => tampil(b.dataset.t)));
  }
  function tampil(t) { st.tab = t; document.querySelectorAll('.tab button').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); gambarPeta($l('lab-peta')); $l('lab-cat').textContent = ''; PANEL[t](); }

  const PANEL = {
    cari() {
      $l('lab-panel').innerHTML = `<p class="petunjuk">BFS dan A* ditulis sendiri. Biaya = total biaya medan sepanjang jalur. Waktu = rata-rata 10× eksekusi.</p>
        <div class="baris"><label>Pasangan<select id="s-pas">${cfg.pasangan.map(([a, b], i) => `<option value="${i}">${a} → ${b}</option>`).join('')}</select></label><label>Algoritma${pilihAlgo('s-al', 'astar')}</label><button class="biasa" id="s-lihat">Lihat jalur</button><button class="utama" id="s-semua">Jalankan semua pasangan</button></div><div id="s-hasil"></div>`;
      const lihat = () => { const [a, b] = cfg.pasangan[+$l('s-pas').value], r = cari($l('s-al').value, T(a), T(b), M.W, M.H, M.biaya); gambarPeta($l('lab-peta'), { dikunjungi: r.dikunjungi, jalur: [{ titik: r.jalur, warna: '#ffffff', tebal: 4 }] }); $l('lab-cat').textContent = `${NAMA_ALGO[r.algo]} ${a}→${b}: ${r.langkah} langkah · biaya ${r.biaya} · ${r.ekspansi} simpul diperiksa (area merah muda) · ${r.ms.toFixed(3)} ms`; };
      $l('s-lihat').onclick = lihat; $l('s-pas').onchange = lihat; $l('s-al').onchange = lihat; lihat();
      $l('s-semua').onclick = () => { const d = expCari(); $l('s-hasil').innerHTML = tabel(['Pasangan', 'Algoritma', 'Langkah', 'Biaya', 'Simpul', 'Waktu (ms)'], d.baris.map((r) => [r.pasangan, r.algo, r.langkah, r.biaya, r.ekspansi, r.ms.toFixed(3)])) + '<h4>Rata-rata per algoritma</h4>' + tabel(['Algoritma', 'Biaya', 'Simpul', 'Waktu (ms)'], d.rata.map((r) => [r.algo, f1(r.biaya), f1(r.ekspansi), r.ms.toFixed(3)])) + `<p class="petunjuk">Admissible: A* (h = Manhattan × ${Math.min(cfg.biaya.rumput, cfg.biaya.semak, cfg.biaya.rawa)}) sama dengan Dijkstra (h = 0) pada ${d.admissible.pasangan - d.admissible.tidakSama}/${d.admissible.pasangan} pasangan titik.</p>`; };
    },
    fuzzy() {
      const sis = { bunga: FUZZY_BUNGA, hama: FUZZY_HAMA }, jdl = { bunga: 'Prioritas bunga: jarak bunga→hama × kelayuan → prioritas', hama: 'Kecepatan hama: jarak ke peri × sisa senja → pengali kecepatan' };
      const rg = { bunga: [[0, 30, 1, st.jarak], [0, 100, 1, st.layu]], hama: [[0, 30, 1, 6], [0, 1, .01, .5]] };
      $l('lab-panel').innerHTML = `<p class="petunjuk">Mamdani: 2 masukan × 3 himpunan, 9 aturan, AND = min, agregasi max, defuzzifikasi centroid.</p>` + ['bunga', 'hama'].map((k) => `<div><h4>${jdl[k]}</h4><canvas id="fz-${k}" width="560" height="120"></canvas><div class="baris">${sis[k].def.masukan.map((d, i) => `<label>${d.nama} <b id="fv-${k}${i}"></b><input type="range" id="fr-${k}${i}" min="${rg[k][i][0]}" max="${rg[k][i][1]}" step="${rg[k][i][2]}" value="${rg[k][i][3]}"></label>`).join('')}</div><div id="fo-${k}" class="catatan"></div></div>`).join('') + `<button class="utama" id="fz-uji">Uji 9 kombinasi (termasuk nilai batas)</button><div id="fz-hasil"></div>`;
      const ubah = (k) => { const a = +$l(`fr-${k}0`).value, b = +$l(`fr-${k}1`).value, r = sis[k].infer(a, b); $l(`fv-${k}0`).textContent = a; $l(`fv-${k}1`).textContent = b; grafikMF($l('fz-' + k), sis[k], [a, b, r.tegas]); $l('fo-' + k).innerHTML = `Keluaran = <b>${f1(r.tegas)}</b>${k === 'hama' ? ` → pengali kecepatan ×${pengaliHama(r).toFixed(2)}` : ''}<br>Aturan aktif: ${r.aktif.map((x) => `${x.a}&${x.b}→${x.keluar} (${x.w.toFixed(2)})`).join(' · ')}`; };
      ['bunga', 'hama'].forEach((k) => [0, 1].forEach((i) => { $l(`fr-${k}${i}`).oninput = () => ubah(k); }) || ubah(k));
      $l('fz-uji').onclick = () => { const d = expFuzzy(); $l('fz-hasil').innerHTML = ['bunga', 'hama'].map((k) => `<h4>${k}</h4>` + tabel(['Masukan 1', 'Masukan 2', 'Keluaran', k === 'hama' ? 'Pengali' : 'Prioritas', 'Aturan aktif'], d[k].map((r) => [r.m1, r.m2, f1(r.tegas), k === 'hama' ? r.nilai.toFixed(2) : f1(r.nilai), r.aturan]))).join(''); };
    },
    ga() {
      const g = cfg.ga;
      $l('lab-panel').innerHTML = `<p class="petunjuk">Kromosom = urutan memetik bunga (permutasi). Fitness = biaya rute P→…→P + α·Σ(prioritas × waktu tiba). Seleksi turnamen, crossover OX, mutasi, elitisme.</p>
        <div class="baris">${angka('g-pop', 'Populasi', g.populasi)}${angka('g-gen', 'Generasi', g.generasi)}${angka('g-pc', 'P crossover', g.pc, .05)}${angka('g-pm', 'P mutasi', g.pm, .05)}${angka('g-el', 'Elitisme', g.elitisme)}${angka('g-seed', 'Seed', g.seed)}</div>
        <div class="baris"><label>Kondisi${pilihKondisi('g-kon')}</label><label>Algoritma jalur${pilihAlgo('g-al', 'astar')}</label><label><span>Fuzzy</span><select id="g-fz"><option value="1">Pakai Fuzzy</option><option value="0">Ambang tegas</option></select></label></div>
        <div class="baris"><button class="utama" id="g-jalan">Jalankan GA</button><button class="biasa" id="g-exp">Eksperimen 4 kombinasi × 5 seed</button><button class="biasa" id="g-bf">GA vs Brute Force</button></div><canvas id="g-grafik" width="560" height="190"></canvas><div id="g-hasil"></div>`;
      $l('g-jalan').onclick = () => {
        const p = { populasi: +$l('g-pop').value, generasi: +$l('g-gen').value, pc: +$l('g-pc').value, pm: +$l('g-pm').value, elitisme: +$l('g-el').value, seed: +$l('g-seed').value };
        const k = cfg.kondisi[+$l('g-kon').value], pl = perencana($l('g-al').value, k, $l('g-fz').value === '1'), ga = jalankanGA(M.bunga.length, pl.fit, p);
        gambarPeta($l('lab-peta'), { jalur: jalurRute(pl.m, ga.terbaik), label: M.bunga.map((_, i) => ga.terbaik.indexOf(i) + 1), hama: objHama(k.hama) });
        $l('lab-cat').textContent = `Angka di bunga = urutan petik. Urutan ${teksUrut(ga.terbaik)} · biaya rute ${biayaRute(pl.m.D, ga.terbaik)} · fitness ${f1(ga.fitness)} · ${ga.ms.toFixed(0)} ms`;
        grafikGaris($l('g-grafik'), [{ data: ga.riwayatTerbaik }, { data: ga.riwayatRata }]);
        $l('g-hasil').innerHTML = `<p class="petunjuk">Kurva: <b style="color:${WARNA[0]}">terbaik</b> dan <b style="color:${WARNA[1]}">rata-rata populasi</b>. Bobot bunga: ${pl.w.map((v, i) => `${i + 1}:${v.toFixed(2)}`).join(' ')}</p>`;
      };
      $l('g-exp').onclick = () => { const d = expGA($l('g-al').value); grafikGaris($l('g-grafik'), d.kurva, d.bf && d.bf.fitness); $l('g-hasil').innerHTML = `<p class="petunjuk">Garis putus-putus = optimum brute force (${d.bf ? f1(d.bf.fitness) : '-'}).</p>` + tabel(['Konfigurasi', 'Pop', 'Gen', 'Pc', 'Pm', 'Elit', 'Terbaik', 'Rata-rata', 'Std', 'Capai optimum', 'ms'], d.baris.map((r) => [r.nama, r.populasi, r.generasi, r.pc, r.pm, r.elitisme, f1(r.terbaik), f1(r.rata), r.sd.toFixed(2), r.capai == null ? '-' : r.capai + '/5', f0(r.ms)])); };
      $l('g-bf').onclick = () => { const d = expBF($l('g-al').value); $l('g-hasil').innerHTML = `<h4>GA vs Brute Force (${d.n} tujuan, ${d.n}! = ${d.bf.evaluasi} urutan)</h4>` + tabel(['Metode', 'Urutan', 'Fitness', 'Biaya rute', 'Evaluasi', 'Waktu (ms)'], [['Brute force', d.bf.urutan, f1(d.bf.fitness), d.bf.biaya, d.bf.evaluasi, f0(d.bf.ms)], ['GA', d.ga.urutan, f1(d.ga.fitness), d.ga.biaya, d.ga.evaluasi, f0(d.ga.ms)]]); };
    },
    kondisi() {
      $l('lab-panel').innerHTML = `<p class="petunjuk">Bukti fuzzy mengubah perilaku: dua kondisi masukan berbeda (kelayuan bunga + posisi hama, lihat config) → urutan dan rute berbeda.</p>
        <div class="baris"><label>Algoritma jalur${pilihAlgo('k-al', 'astar')}</label><button class="utama" id="k-jalan">Bandingkan kondisi</button></div>
        <div class="dua"><div><canvas id="k-a" width="320"></canvas><div class="catatan" id="k-an"></div></div><div><canvas id="k-b" width="320"></canvas><div class="catatan" id="k-bn"></div></div></div><div id="k-hasil"></div>`;
      $l('k-jalan').onclick = () => {
        const baris = expKondisi(); [['a', 0], ['b', 1]].forEach(([id, i]) => { const r = baris[i], mm = matriks($l('k-al').value); gambarPeta($l('k-' + id), { jalur: jalurRute(mm, r.terbaik), hama: objHama(cfg.kondisi[i].hama), label: M.bunga.map((_, j) => r.terbaik.indexOf(j) + 1) }); $l('k-' + id + 'n').textContent = `${r.nama}: urutan ${r.urutan}`; });
        $l('k-hasil').innerHTML = tabel(['Kondisi', 'Kelayuan 1…n', 'Hama', 'Urutan GA', 'Biaya rute', 'Fitness', 'Bobot 1…n'], baris.map((r) => [r.nama, r.layu, r.hama, `<b>${r.urutan}</b>`, r.biaya, f1(r.fitness), r.w.map((v) => v.toFixed(2)).join(' ')])) + '<h4>Algoritma pencarian di dalam sistem terpadu (Kondisi A)</h4>' + tabel(['Algoritma jalur', 'Urutan GA', 'Biaya rute', 'Fitness', 'Total simpul', 'Waktu cari (ms)'], expTerpadu().map((r) => [r.algo, r.urutan, r.biaya, f1(r.fitness), r.ekspansi, f0(r.ms)]));
      };
    },
    cfg() {
      $l('lab-panel').innerHTML = `<p class="petunjuk">Peta dan parameter dibaca dari <code>js/config.js</code>. Ubah JSON di bawah (peta, biaya, parameter GA, kondisi, pasangan) lalu <b>Terapkan</b>, tanpa mengubah kode. Peta minimal 15×15 dengan bunga bernomor 1…n (n ≥ 8).</p>
        <textarea id="c-teks" spellcheck="false">${JSON.stringify(cfg, null, 1).replace(/</g, '&lt;')}</textarea><div class="baris"><button class="utama" id="c-ok">Terapkan</button><button class="biasa" id="c-reset">Reset ke bawaan</button></div><div id="c-pesan" class="catatan"></div>`;
      $l('c-ok').onclick = () => { try { const c = JSON.parse($l('c-teks').value), m = baca(c); cfg = c; M = m; bangun(); tampil('cfg'); $l('c-pesan').textContent = `Diterapkan: peta ${m.W}×${m.H}, ${m.bunga.length} bunga, ${m.hama.length} hama.`; } catch (e) { $l('c-pesan').textContent = 'Galat: ' + e.message; } };
      $l('c-reset').onclick = () => { cfg = JSON.parse(JSON.stringify(KEBUN_CONFIG)); M = baca(cfg); bangun(); tampil('cfg'); };
    }
  };
  function buka() { bangun(); $l('lab').classList.remove('sembunyi'); if (typeof setLabTerbuka === 'function') setLabTerbuka(true); tampil(st.tab); }
  function tutup() { $l('lab').classList.add('sembunyi'); if (typeof setLabTerbuka === 'function') setLabTerbuka(false); }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$l('lab').classList.contains('sembunyi')) tutup(); else if ((e.key === 'l' || e.key === 'L') && document.activeElement.tagName !== 'TEXTAREA' && document.activeElement.tagName !== 'INPUT') { $l('lab').classList.contains('sembunyi') ? buka() : tutup(); } });
  if ($l('btn-lab')) $l('btn-lab').onclick = () => ($l('lab').classList.contains('sembunyi') ? buka() : tutup());
  window.LAB = { runAll, expCari, expFuzzy, expGA, expBF, expKondisi, expTerpadu, buka, tutup };
})();
