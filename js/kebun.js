'use strict';
/* ==========================================================================
   kebun.js — game Kebun Ajaib. Peri memetik 8 bunga lalu pulang ke pohon ajaib sebelum senja,
   sambil menghindari hama yang mengejar. Memakai mesin.js: BFS (hama mengejar), A* (peri pemandu),
   Fuzzy (prioritas bunga, kecepatan hama), GA (urutan memetik bunga).
   ========================================================================== */
const KC = KEBUN_CONFIG, GCF = KC.game, BARIS = KC.peta, GW = BARIS[0].length, GH = BARIS.length, CS = 40;
const BIAYA_SEL = { '#': Infinity, s: KC.biaya.semak, r: KC.biaya.rawa };
const biayaSel = (x, y) => (x < 0 || y < 0 || x >= GW || y >= GH ? Infinity : (BIAYA_SEL[BARIS[y][x]] ?? KC.biaya.rumput));
const $ = (id) => document.getElementById(id);
const kanvas = $('kanvas'), g = kanvas.getContext('2d'); kanvas.width = GW * CS; kanvas.height = GH * CS;

/* ------------------------------ data peta -------------------------------- */
let pohon = { x: 1, y: 1 }; const posBunga = [], posHama = [];
BARIS.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'P') pohon = { x, y }; if (/[1-8]/.test(c)) posBunga[+c - 1] = { x, y }; if (c === 'H') posHama.push({ x, y }); }));
const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const WARNA_BUNGA = ['#ff6fa5', '#ffb347', '#b69cf2', '#6ec6ff', '#ff8a8a', '#ffd166', '#c490ff', '#7be0b5'];

/* ------------------------------- keadaan --------------------------------- */
let status = 'menu', level = 1, skor = 0, nyawa = 3, rekor = +(localStorage.getItem('kebun_rekor') || 0);
let senjaSisa = GCF.senja, tenaga = 100, lelah = false, kebal = 0, waktu = 0, guncang = 0;
let peri, hamaList = [], bungaList = [], percik = [], teks = [];
let oto = false, otoJalur = [], otoI = 0, otoUrutan = [], otoT = 0, labTerbuka = false;
const tombol = { sprint: false };

const buatEntitas = (x, y) => ({ x, y, tx: x, ty: y, p: 0, jalan: false, f: 1, arah: [0, 0] });
const px = (e) => e.x + (e.jalan ? (e.tx - e.x) * e.p : 0), py = (e) => e.y + (e.jalan ? (e.ty - e.y) * e.p : 0);
const selDari = (e) => (e.jalan && e.p > .5 ? { x: e.tx, y: e.ty } : { x: e.x, y: e.y });
const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function mulaiLevel(baru = true) {
  senjaSisa = GCF.senja; tenaga = 100; lelah = false; kebal = 1.5;
  peri = buatEntitas(pohon.x, pohon.y); peri.mau = [0, 0];
  hamaList = posHama.map((p) => ({ ...buatEntitas(p.x, p.y), awal: p }));
  if (baru) bungaList = posBunga.map((p, i) => ({ ...p, id: i + 1, layu: Math.floor(hash(i, level, 7) * 45) + 3 * level, ambil: false, goyang: hash(i, 3) * 6 }));
  percik = []; teks = []; otoJalur = []; otoT = 0;
}
function mulaiGame() { level = 1; skor = 0; nyawa = 3; mulaiLevel(true); status = 'main'; tutupKartu(); }

/* -------------------------------- gerak ---------------------------------- */
function gerak(e, dt, kecepatan, pilih) {
  let sisa = dt;
  while (sisa > 0) {
    if (!e.jalan) {
      const d = pilih(e); if (!d || (!d[0] && !d[1])) break;
      const nx = e.x + d[0], ny = e.y + d[1]; if (!isFinite(biayaSel(nx, ny))) break;
      e.tx = nx; e.ty = ny; e.jalan = true; e.p = 0; e.f = 1 / biayaSel(nx, ny); e.arah = d;
    }
    const laju = kecepatan * e.f, butuh = (1 - e.p) / laju;
    if (sisa >= butuh) { sisa -= butuh; e.x = e.tx; e.y = e.ty; e.p = 0; e.jalan = false; } else { e.p += laju * sisa; sisa = 0; }
  }
}
const pilihPeri = (e) => (oto ? pilihOto(e) : e.mau);
function pilihHama(e) {
  const pc = selDari(peri), hc = { x: e.x, y: e.y };
  if (manhattan(hc, pc) <= 11) {                                       // mengejar dengan BFS
    const r = cari('bfs', hc, pc, GW, GH, biayaSel);
    if (r.ketemu && r.jalur.length > 1) return [r.jalur[1].x - e.x, r.jalur[1].y - e.y];
  }
  const opsi = ARAH.filter((d) => isFinite(biayaSel(e.x + d[0], e.y + d[1])) && !(d[0] === -e.arah[0] && d[1] === -e.arah[1]));
  return (opsi.length ? opsi : ARAH.filter((d) => isFinite(biayaSel(e.x + d[0], e.y + d[1]))))[Math.floor(Math.random() * 4) % Math.max(1, opsi.length)] || null;
}
const kecepatanHama = (h) => {
  const jarak = manhattan({ x: h.x, y: h.y }, selDari(peri)), r = FUZZY_HAMA.infer(jarak, senjaSisa / GCF.senja);
  return GCF.kecepatanHama * pengaliHama(r) * (1 + .05 * (level - 1));
};

/* ---------------------------- Peri Pemandu (AI) -------------------------- */
/** Fuzzy memberi prioritas bunga -> A* membangun matriks biaya -> GA mengurutkan -> jalur A* disambung. */
function biayaOto(x, y) {
  const c = biayaSel(x, y); if (!isFinite(c)) return c;
  let pen = 0; for (const h of hamaList) { const d = Math.abs(h.x - x) + Math.abs(h.y - y); if (d <= 3) pen = Math.max(pen, (4 - d) * 4); }
  return c + pen;                                                       // hanya menambah biaya, jadi h Manhattan tetap admissible
}
const hamaTerdekat = () => Math.min(99, ...hamaList.map((h) => manhattan({ x: h.x, y: h.y }, selDari(peri))));
function rencanaOto() {
  const sisa = bungaList.filter((b) => !b.ambil), n = sisa.length, pc = selDari(peri);
  const titik = [pc, ...sisa.map((b) => ({ x: b.x, y: b.y })), pohon];
  const w = bobotBunga(sisa, hamaList.map((h) => ({ x: h.x, y: h.y })), true, KC.ambangLayu, KC.ambangJarak);
  const m = bangunMatriks(titik, GW, GH, biayaOto, 'astar');
  let urutan = [], catatan = 'menuju pohon';
  if (n > 0) {
    const ga = jalankanGA(n, buatFitness(m.D, w, KC.alfa), { populasi: GCF.pemanduGA.populasi, generasi: GCF.pemanduGA.generasi, seed: (Math.random() * 1e6) | 0 });
    urutan = ga.terbaik; catatan = `GA ${ga.ms.toFixed(0)} ms, fitness ${ga.fitness.toFixed(0)}`;
  }
  otoJalur = []; let p = 0;
  for (const j of [...urutan.map((j) => j + 1), n + 1]) { const r = m.ruas[p + '>' + j]; otoJalur.push(...(otoJalur.length ? r.jalur.slice(1) : r.jalur)); p = j; }
  otoI = 0; otoUrutan = urutan.map((j) => sisa[j].id);
  $('info').textContent = `🧚 Peri Pemandu · ${n} bunga · biaya rute ${biayaRute(m.D, urutan)} · ${catatan} · A* ${m.ekspansi} simpul / ${m.ms.toFixed(0)} ms`;
}
function pilihOto(e) {
  if (!otoJalur.length) rencanaOto();
  let k = -1; for (let i = otoI; i < otoJalur.length; i++) if (otoJalur[i].x === e.x && otoJalur[i].y === e.y) { k = i; break; }
  if (k < 0) { rencanaOto(); k = 0; }
  const n = otoJalur[k + 1]; otoI = k; return n ? [n.x - e.x, n.y - e.y] : null;
}
function ubahOto(v) {
  oto = v === undefined ? !oto : v; $('btn-oto').classList.toggle('nyala', oto); $('btn-oto').textContent = oto ? '🧚 Pemandu: ON' : '🧚 Peri Pemandu';
  if (oto) { otoJalur = []; if (status === 'main') rencanaOto(); } else { $('info').textContent = ''; peri.mau = [0, 0]; }
}

/* ------------------------------- pembaruan ------------------------------- */
const tulisTeks = (x, y, t, warna) => teks.push({ x, y, t, warna, umur: 1.1 });
function ledakan(x, y, warna, n = 14) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 3; percik.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, umur: .7 + Math.random() * .5, warna, r: 2 + Math.random() * 3 }); } }
function perbarui(dt) {
  waktu += dt; kebal = Math.max(0, kebal - dt); guncang = Math.max(0, guncang - dt);
  for (const p of percik) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 4 * dt; p.umur -= dt; } percik = percik.filter((p) => p.umur > 0);
  for (const t of teks) { t.y -= .8 * dt; t.umur -= dt; } teks = teks.filter((t) => t.umur > 0);
  if (status !== 'main') return;
  senjaSisa -= dt; if (senjaSisa <= 0) { status = 'kalah'; tampilKartu('kalah', 'Senja tiba! 🌇', 'Bunga belum semua terkumpul sebelum matahari terbenam.'); return; }
  for (const b of bungaList) if (!b.ambil) b.layu = Math.min(100, b.layu + dt * (.9 + .06 * level));
  if (oto) { otoT -= dt; if (otoT <= 0) { otoT = .6; rencanaOto(); } }
  const lari = (tombol.sprint || (oto && hamaTerdekat() <= 4)) && !lelah && (peri.jalan || peri.mau[0] || peri.mau[1] || oto);
  if (lari && tenaga > 0) { tenaga -= 35 * dt; if (tenaga <= 0) { tenaga = 0; lelah = true; } } else { tenaga = Math.min(100, tenaga + 14 * dt); if (lelah && tenaga > 35) lelah = false; }
  gerak(peri, dt, GCF.kecepatanPeri * (lari && tenaga > 0 ? 1.5 : 1), pilihPeri);
  for (const h of hamaList) gerak(h, dt, kecepatanHama(h), pilihHama);
  // memetik bunga
  const pc = selDari(peri);
  for (const b of bungaList) if (!b.ambil && b.x === pc.x && b.y === pc.y && Math.abs(px(peri) - b.x) < .6 && Math.abs(py(peri) - b.y) < .6) {
    b.ambil = true; const poin = Math.round(120 - b.layu); skor += poin; otoJalur = []; otoT = 0;
    tulisTeks(b.x, b.y, `+${poin}`, '#ff6fa5'); ledakan(b.x + .5, b.y + .5, WARNA_BUNGA[b.id - 1], 18);
  }
  // pulang ke pohon
  if (bungaList.every((b) => b.ambil) && Math.abs(px(peri) - pohon.x) < .3 && Math.abs(py(peri) - pohon.y) < .3) {
    const bonus = Math.round(senjaSisa * 3); skor += 100 + bonus; if (skor > rekor) { rekor = skor; localStorage.setItem('kebun_rekor', rekor); }
    status = 'menang'; tampilKartu('menang', `Level ${level} selesai! 🌼`, `Semua bunga dipetik. Bonus waktu +${bonus}.`);
    ledakan(pohon.x + .5, pohon.y + .5, '#ffd166', 40); return;
  }
  // tertangkap hama
  if (kebal <= 0) for (const h of hamaList) if (Math.hypot(px(h) - px(peri), py(h) - py(peri)) < .62) {
    nyawa--; guncang = .35; ledakan(px(peri) + .5, py(peri) + .5, '#ff8a8a', 24);
    if (nyawa <= 0) { status = 'kalah'; if (skor > rekor) { rekor = skor; localStorage.setItem('kebun_rekor', rekor); } tampilKartu('kalah', 'Kamu tertangkap! 🐞', `Skor ${skor}.`); return; }
    const sisaWaktu = senjaSisa; mulaiLevel(false); senjaSisa = sisaWaktu; kebal = 2; return;
  }
}

/* ------------------------------- gambar ---------------------------------- */
function bunga(x, y, warna, layu, id, t, label) {
  const cx = (x + .5) * CS, cy = (y + .5) * CS, segar = 1 - layu / 100, ayun = Math.sin(t * 2 + id) * 2 * segar;
  g.strokeStyle = '#3f9c5a'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy + 14); g.quadraticCurveTo(cx + ayun, cy + 4, cx + ayun * 1.4, cy); g.stroke();
  const mix = (a, b, f) => Math.round(a + (b - a) * f), c = warna.match(/\w\w/g).map((h) => parseInt(h, 16)), kelabu = [160, 140, 110];
  const rgb = `rgb(${mix(kelabu[0], c[0], segar)},${mix(kelabu[1], c[1], segar)},${mix(kelabu[2], c[2], segar)})`, r = 5 + 4 * segar;
  if (segar > .5) { g.fillStyle = warna + '33'; g.beginPath(); g.arc(cx + ayun * 1.4, cy, 17, 0, 7); g.fill(); }
  g.fillStyle = rgb; for (let i = 0; i < 6; i++) { const a = i * 1.047 + t * .3 * segar; g.beginPath(); g.ellipse(cx + ayun * 1.4 + Math.cos(a) * r, cy + Math.sin(a) * r + (1 - segar) * 3, r * .8, r * .55, a, 0, 7); g.fill(); }
  g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(cx + ayun * 1.4, cy + (1 - segar) * 2, 4, 0, 7); g.fill();
  if (label) { g.fillStyle = '#fff'; g.strokeStyle = '#a04a78'; g.lineWidth = 3; g.font = '700 14px Fredoka, sans-serif'; g.textAlign = 'center'; g.strokeText(label, cx + 14, cy - 10); g.fillText(label, cx + 14, cy - 10); }
}
function gambarPeta(t) {
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const c = BARIS[y][x], X = x * CS, Y = y * CS; g.fillStyle = (x + y) % 2 ? '#b4e497' : '#a9dd8b'; g.fillRect(X, Y, CS, CS);
    if (c === 's') { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#3f9c5a' : '#4fb06b'; g.beginPath(); g.arc(X + 10 + hash(x, y, i) * 20, Y + 12 + hash(x, y, i + 9) * 18, 9, 0, 7); g.fill(); } g.fillStyle = '#ffffff55'; g.beginPath(); g.arc(X + 14, Y + 12, 4, 0, 7); g.fill(); }
    else if (c === 'r') { g.fillStyle = '#7fb8ae'; g.fillRect(X, Y, CS, CS); g.strokeStyle = '#ffffff77'; g.lineWidth = 2; for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(X + 14 + i * 12, Y + 18 + i * 6, 5 + 3 * ((t * 1.2 + i + hash(x, y)) % 1), 0, 7); g.stroke(); } g.fillStyle = '#9b7e5a88'; g.beginPath(); g.arc(X + 8, Y + 30, 3, 0, 7); g.arc(X + 32, Y + 10, 2.5, 0, 7); g.fill(); }
    else if (c === '#') { g.fillStyle = '#2f7d4f'; g.beginPath(); g.roundRect(X + 1, Y + 1, CS - 2, CS - 2, 10); g.fill(); g.fillStyle = '#4fa86c'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(X + 6 + hash(x, y, i) * 28, Y + 6 + hash(x, y, i + 5) * 28, 4, 0, 7); g.fill(); } g.fillStyle = '#ffd0e355'; g.beginPath(); g.arc(X + 28, Y + 12, 3, 0, 7); g.fill(); }
    else if (hash(x, y, 3) > .7) { g.strokeStyle = '#7cc66a'; g.lineWidth = 2; g.beginPath(); g.moveTo(X + 12, Y + 30); g.lineTo(X + 10, Y + 24); g.moveTo(X + 15, Y + 30); g.lineTo(X + 16, Y + 23); g.stroke(); }
  }
}
function gambarPohon(t, terbuka) {
  const X = (pohon.x + .5) * CS, Y = (pohon.y + .5) * CS;
  if (terbuka) { g.strokeStyle = `rgba(255,214,102,${.5 + .3 * Math.sin(t * 4)})`; g.lineWidth = 4; g.beginPath(); g.arc(X, Y, 22 + 3 * Math.sin(t * 4), 0, 7); g.stroke(); }
  g.fillStyle = '#8b5a3c'; g.fillRect(X - 5, Y + 2, 10, 17); g.fillStyle = '#5fb86f'; for (const [dx, dy, r] of [[-10, -4, 12], [10, -4, 12], [0, -12, 14], [0, 2, 12]]) { g.beginPath(); g.arc(X + dx, Y + dy, r, 0, 7); g.fill(); }
  g.fillStyle = '#ff8fb8'; for (const [dx, dy] of [[-8, -8], [8, -2], [0, -16], [-2, 3]]) { g.beginPath(); g.arc(X + dx, Y + dy, 3, 0, 7); g.fill(); }
}
function gambarPeri(t) {
  const X = (px(peri) + .5) * CS, Y = (py(peri) + .5) * CS, kedip = kebal > 0 && Math.floor(t * 12) % 2;
  if (kedip) return;
  const sayap = Math.sin(t * 22) * .5, glow = g.createRadialGradient(X, Y, 2, X, Y, 28); glow.addColorStop(0, 'rgba(255,255,255,.7)'); glow.addColorStop(1, 'rgba(255,200,230,0)'); g.fillStyle = glow; g.beginPath(); g.arc(X, Y, 28, 0, 7); g.fill();
  g.fillStyle = 'rgba(190,225,255,.85)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(X + s * 9, Y - 6, 10, 5 + sayap * 3, s * (.6 + sayap * .3), 0, 7); g.fill(); }
  g.fillStyle = '#ff9ec7'; g.beginPath(); g.ellipse(X, Y + 3, 6, 8, 0, 0, 7); g.fill(); g.fillStyle = '#ffe9d6'; g.beginPath(); g.arc(X, Y - 7, 6, 0, 7); g.fill();
  g.fillStyle = '#ffd166'; g.beginPath(); g.arc(X, Y - 12, 3, 0, 7); g.fill(); g.fillStyle = '#7a4a68'; g.beginPath(); g.arc(X - 2, Y - 7, 1, 0, 7); g.arc(X + 2, Y - 7, 1, 0, 7); g.fill();
  if (lelah) { g.font = '700 12px Fredoka'; g.fillStyle = '#7a4a68'; g.textAlign = 'center'; g.fillText('huh…', X, Y - 24); }
}
function gambarHama(h, t) {
  const X = (px(h) + .5) * CS, Y = (py(h) + .5) * CS, a = Math.atan2(h.arah[1], h.arah[0] || .0001);
  g.save(); g.translate(X, Y); g.rotate(a + 1.57); g.fillStyle = '#e8495b'; g.beginPath(); g.ellipse(0, 1, 10, 12, 0, 0, 7); g.fill(); g.fillStyle = '#3b2a3f'; g.beginPath(); g.arc(0, -11, 6, 0, 7); g.fill(); g.fillRect(-.8, -10, 1.6, 22);
  for (const [dx, dy] of [[-5, -2], [5, 3], [-4, 7], [5, -4]]) { g.beginPath(); g.arc(dx, dy, 2.2, 0, 7); g.fill(); }
  g.strokeStyle = '#3b2a3f'; g.lineWidth = 1.5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 9, -2 + Math.sin(t * 14) * 1.5); g.lineTo(s * 15, -4); g.moveTo(s * 9, 5); g.lineTo(s * 15, 7); g.stroke(); }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(-2.5, -12, 1.4, 0, 7); g.arc(2.5, -12, 1.4, 0, 7); g.fill(); g.restore();
}
function gambar(t) {
  g.save(); if (guncang > 0) g.translate((Math.random() - .5) * 8, (Math.random() - .5) * 8);
  gambarPeta(t);
  const semua = bungaList.every((b) => b.ambil); gambarPohon(t, semua);
  if (oto && otoJalur.length) {
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 4; g.setLineDash([8, 7]); g.beginPath();
    otoJalur.slice(Math.max(0, otoI)).forEach((s, i) => (i ? g.lineTo : g.moveTo).call(g, (s.x + .5) * CS, (s.y + .5) * CS)); g.stroke(); g.setLineDash([]);
  }
  for (const b of bungaList) if (!b.ambil) bunga(b.x, b.y, WARNA_BUNGA[b.id - 1], b.layu, b.id, t, oto ? String(otoUrutan.indexOf(b.id) + 1 || '') : '');
  for (const h of hamaList) gambarHama(h, t);
  gambarPeri(t);
  for (const p of percik) { g.globalAlpha = Math.max(0, p.umur); g.fillStyle = p.warna; g.beginPath(); g.arc(p.x * CS, p.y * CS, p.r, 0, 7); g.fill(); } g.globalAlpha = 1;
  g.font = '700 20px Fredoka'; g.textAlign = 'center'; for (const x of teks) { g.globalAlpha = Math.min(1, x.umur); g.fillStyle = x.warna; g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeText(x.t, (x.x + .5) * CS, x.y * CS); g.fillText(x.t, (x.x + .5) * CS, x.y * CS); } g.globalAlpha = 1;
  // langit senja: makin sore makin jingga
  const gelap = 1 - senjaSisa / GCF.senja; g.fillStyle = `rgba(255,120,90,${.28 * gelap * gelap})`; g.fillRect(0, 0, kanvas.width, kanvas.height);
  g.restore();
}
function hud() {
  $('h-level').textContent = level; $('h-skor').textContent = skor; $('h-rekor').textContent = rekor;
  $('h-bunga').textContent = `${bungaList.filter((b) => b.ambil).length}/${bungaList.length || 8}`; $('h-nyawa').textContent = '💗'.repeat(Math.max(0, nyawa)) + '🤍'.repeat(Math.max(0, 3 - nyawa));
  $('h-senja').style.width = Math.max(0, senjaSisa / GCF.senja * 100) + '%'; $('h-tenaga').style.width = tenaga + '%';
}

/* ------------------------------ kartu & input ---------------------------- */
function tampilKartu(jenis, judul, isi) {
  const menu = jenis === 'menu';
  $('lapisan').innerHTML = `<div class="kartu"><h2>${judul}</h2><p>${isi}</p>` + (menu ? `<ul>
    <li><span class="k">←↑↓→</span> atau <span class="k">WASD</span> gerak · <span class="k">Spasi</span> lari</li>
    <li>🌸 Petik 8 bunga sebelum bunga layu dan senja habis, lalu pulang ke 🌳.</li>
    <li>🌿 Semak (biaya 2) dan 🟫 rawa (biaya 3) memperlambat langkah.</li>
    <li>🐞 Hama mengejar dengan BFS, kecepatannya diatur Fuzzy.</li>
    <li><span class="k">G</span> Peri Pemandu (Fuzzy + A* + GA) · <span class="k">L</span> Lab AI</li></ul>` : '') +
    `<button class="tombol" id="btn-mulai">${menu ? 'MULAI' : jenis === 'menang' ? 'Level berikutnya ▶' : 'Main lagi'}</button></div>`;
  $('btn-mulai').onclick = () => { if (jenis === 'menang') { level++; mulaiLevel(true); status = 'main'; tutupKartu(); } else mulaiGame(); };
}
const tutupKartu = () => { $('lapisan').innerHTML = ''; };
const KUNCI = { ArrowUp: [0, -1], w: [0, -1], W: [0, -1], ArrowDown: [0, 1], s: [0, 1], S: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0], ArrowRight: [1, 0], d: [1, 0], D: [1, 0] };
addEventListener('keydown', (e) => {
  if (labTerbuka) return;
  if (KUNCI[e.key]) { e.preventDefault(); if (peri) peri.mau = KUNCI[e.key]; if (oto) ubahOto(false); }
  else if (e.key === ' ' || e.key === 'Shift') { e.preventDefault(); tombol.sprint = true; }
  else if (e.key === 'g' || e.key === 'G') ubahOto();
  else if (e.key === 'p' || e.key === 'P') { if (status === 'main') status = 'jeda'; else if (status === 'jeda') status = 'main'; }
  else if (e.key === 'Enter' && status !== 'main' && status !== 'jeda') $('btn-mulai') && $('btn-mulai').click();
});
addEventListener('keyup', (e) => { if (KUNCI[e.key] && peri && peri.mau === KUNCI[e.key]) peri.mau = [0, 0]; if (e.key === ' ' || e.key === 'Shift') tombol.sprint = false; });
$('btn-oto').onclick = () => { if (status === 'main' || status === 'jeda') ubahOto(); };
function setLabTerbuka(v) { labTerbuka = v; if (v && status === 'main') status = 'jeda'; }

mulaiLevel(true); status = 'menu'; tampilKartu('menu', '🌸 Kebun Ajaib', 'Bantu peri memetik semua bunga sebelum senja!');
let terakhir = performance.now();
function putar(now) { const dt = Math.min(.05, (now - terakhir) / 1000); terakhir = now; if (status !== 'jeda') perbarui(dt); else waktu += 0; gambar(waktu); hud(); requestAnimationFrame(putar); }
requestAnimationFrame(putar);
