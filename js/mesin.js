'use strict';
/* ==========================================================================
   mesin.js — otak Kebun Ajaib (tanpa DOM; dipakai game, Laboratorium, dan pengujian)
   1. Pencarian jalur berbobot : BFS dan A*
   2. Logika Fuzzy Mamdani     : 2 masukan x 3 himpunan, 9 aturan
   3. Genetic Algorithm        : kromosom permutasi, OX, mutasi, elitisme + brute force
   Semua ditulis sendiri, tanpa library.
   ========================================================================== */
const ARAH = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const DAFTAR_ALGO = ['bfs', 'astar'];
const NAMA_ALGO = { bfs: 'BFS', astar: 'A*' };
const sekarang = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/* ---------------------------- antrian prioritas -------------------------- */
class Tumpukan {
  constructor() { this.d = []; }
  get ukuran() { return this.d.length; }
  bandingkan(a, b) { return a[0] - b[0] || a[1] - b[1]; }
  tambah(kunci, urut, nilai) {
    const d = this.d; d.push([kunci, urut, nilai]); let i = d.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (this.bandingkan(d[p], d[i]) <= 0) break; [d[p], d[i]] = [d[i], d[p]]; i = p; }
  }
  ambil() {
    const d = this.d, atas = d[0], akhir = d.pop();
    if (d.length) {
      d[0] = akhir; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < d.length && this.bandingkan(d[l], d[m]) < 0) m = l;
        if (r < d.length && this.bandingkan(d[r], d[m]) < 0) m = r;
        if (m === i) break; [d[m], d[i]] = [d[i], d[m]]; i = m;
      }
    }
    return atas;
  }
}

/**
 * Pencarian jalur pada grid 4 arah berbobot.
 * biaya(x,y) = biaya MASUK sel (Infinity = pagar). hmin = biaya masuk terkecil di peta (untuk heuristik A*).
 * Mengembalikan jalur, langkah, total biaya, jumlah simpul diperiksa, dan waktu (ms).
 */
function cari(algo, awal, tujuan, W, H, biaya, hmin = 1) {
  const t0 = sekarang(), N = W * H, s = awal.y * W + awal.x, g = tujuan.y * W + tujuan.x;
  const cx = (i) => i % W, cy = (i) => (i / W) | 0;
  const tetangga = (i) => {
    const out = [];
    for (const [dx, dy] of ARAH) {
      const nx = cx(i) + dx, ny = cy(i) + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && isFinite(biaya(nx, ny))) out.push(ny * W + nx);
    }
    return out;
  };
  const h = (i) => (Math.abs(cx(i) - tujuan.x) + Math.abs(cy(i) - tujuan.y)) * hmin;   // Manhattan x biaya minimum
  const induk = new Int32Array(N).fill(-2), dikunjungi = []; let ketemu = false;

  if (algo === 'bfs') {                    // antrian FIFO: langkah paling sedikit, biaya medan diabaikan
    const antri = [s]; induk[s] = -1;
    for (let k = 0; k < antri.length; k++) {
      const c = antri[k]; dikunjungi.push(c);
      if (c === g) { ketemu = true; break; }
      for (const n of tetangga(c)) if (induk[n] === -2) { induk[n] = c; antri.push(n); }
    }
  } else if (algo === 'astar') {           // f = g + h
    const gs = new Float64Array(N).fill(Infinity), tutup = new Uint8Array(N), pq = new Tumpukan(); let urut = 0;
    gs[s] = 0; induk[s] = -1; pq.tambah(h(s), urut++, s);
    while (pq.ukuran) {
      const c = pq.ambil()[2];
      if (tutup[c]) continue;
      tutup[c] = 1; dikunjungi.push(c);
      if (c === g) { ketemu = true; break; }
      for (const n of tetangga(c)) {
        const ng = gs[c] + biaya(cx(n), cy(n));
        if (ng < gs[n]) { gs[n] = ng; induk[n] = c; pq.tambah(ng + h(n), urut++, n); }
      }
    }
  } else throw new Error('algoritma tidak dikenal: ' + algo);

  const jalur = []; let total = 0;
  if (ketemu) {
    for (let c = g; c !== -1; c = induk[c]) { jalur.push({ x: cx(c), y: cy(c) }); if (c !== s) total += biaya(cx(c), cy(c)); }
    jalur.reverse();
  }
  return { algo, ketemu, jalur, dikunjungi, langkah: ketemu ? jalur.length - 1 : 0, biaya: ketemu ? total : Infinity, ekspansi: dikunjungi.length, ms: sekarang() - t0 };
}

/* ------------------------------ fuzzy Mamdani ---------------------------- */
const trapesium = (x, a, b, c, d) => Math.max(0, Math.min(b > a ? (x - a) / (b - a) : 1, 1, d > c ? (d - x) / (d - c) : 1));

class SistemFuzzy {
  /** def = { masukan:[{nama,satuan,rentang,himpunan:{nama:[a,b,c,d]}} x2], keluaran:{nama:[a,b,c,d]}, aturan:{himpunan1:{himpunan2:keluaran}} } */
  constructor(def) { this.def = def; }
  infer(x1, x2) {
    const [m1, m2] = this.def.masukan, nilai = [x1, x2], derajat = this.def.masukan.map((m, i) => {
      const o = {}; for (const k in m.himpunan) o[k] = trapesium(nilai[i], ...m.himpunan[k]); return o;
    });
    const aktif = [], potong = {};
    for (const a in m1.himpunan) for (const b in m2.himpunan) {
      const kekuatan = Math.min(derajat[0][a], derajat[1][b]), o = this.def.aturan[a][b];      // AND = min
      aktif.push({ a, b, keluar: o, w: kekuatan });
      potong[o] = Math.max(potong[o] || 0, kekuatan);                                           // agregasi = max
    }
    let pembilang = 0, penyebut = 0;                                                            // centroid, 101 titik
    for (let i = 0; i <= 100; i++) {
      let mu = 0; for (const o in potong) mu = Math.max(mu, Math.min(potong[o], trapesium(i, ...this.def.keluaran[o])));
      pembilang += i * mu; penyebut += mu;
    }
    return { tegas: penyebut ? pembilang / penyebut : 50, derajat, aktif: aktif.filter((r) => r.w > 0) };
  }
}
const KELUARAN3 = { rendah: [0, 0, 20, 50], sedang: [20, 50, 50, 80], tinggi: [50, 80, 100, 100] };

/** Prioritas bunga untuk dipetik: jarak bunga ke hama terdekat x kelayuan bunga -> prioritas 0..100 */
const FUZZY_BUNGA = new SistemFuzzy({
  masukan: [
    { nama: 'jarak ke hama', satuan: 'petak', rentang: [0, 30], himpunan: { dekat: [0, 0, 3, 7], sedang: [3, 7, 7, 12], jauh: [7, 12, 30, 30] } },
    { nama: 'kelayuan', satuan: '%', rentang: [0, 100], himpunan: { segar: [0, 0, 20, 50], sedang: [20, 50, 50, 80], layu: [50, 80, 100, 100] } }
  ],
  keluaran: KELUARAN3,
  aturan: {
    dekat:  { segar: 'rendah', sedang: 'rendah', layu: 'sedang' },
    sedang: { segar: 'rendah', sedang: 'sedang', layu: 'tinggi' },
    jauh:   { segar: 'sedang', sedang: 'tinggi', layu: 'tinggi' }
  }
});

/** Kecepatan hama: jarak ke peri x sisa waktu senja -> pengali kecepatan hama. Hama makin agresif bila peri dekat dan senja hampir habis. */
const FUZZY_HAMA = new SistemFuzzy({
  masukan: [
    { nama: 'jarak ke peri', satuan: 'petak', rentang: [0, 30], himpunan: { dekat: [0, 0, 3, 7], sedang: [3, 7, 7, 12], jauh: [7, 12, 30, 30] } },
    { nama: 'sisa senja', satuan: 'rasio', rentang: [0, 1], himpunan: { sedikit: [0, 0, .2, .5], sedang: [.2, .5, .5, .8], banyak: [.5, .8, 1, 1] } }
  ],
  keluaran: { lambat: KELUARAN3.rendah, sedang: KELUARAN3.sedang, cepat: KELUARAN3.tinggi },
  aturan: {
    dekat:  { sedikit: 'cepat', sedang: 'sedang', banyak: 'sedang' },
    sedang: { sedikit: 'cepat', sedang: 'sedang', banyak: 'lambat' },
    jauh:   { sedikit: 'sedang', sedang: 'lambat', banyak: 'lambat' }
  }
});
const pengaliHama = (r) => 0.7 + 0.5 * r.tegas / 100;

/* ----------------------- perencana rute: matriks + GA -------------------- */
/** titik[0]=awal, titik[1..n]=bunga, titik[n+1]=pohon. D[i][j] = biaya jalur i->j (i dalam 0..n, j dalam 1..n+1) */
function bangunMatriks(titik, W, H, biaya, algo) {
  const n = titik.length - 2, D = Array.from({ length: n + 2 }, () => new Array(n + 2).fill(0)), ruas = {};
  let ekspansi = 0, ms = 0;
  for (let i = 0; i <= n; i++) for (let j = 1; j <= n + 1; j++) {
    if (i === j) continue;
    const r = cari(algo, titik[i], titik[j], W, H, biaya);
    ruas[i + '>' + j] = r; D[i][j] = r.biaya; ekspansi += r.ekspansi; ms += r.ms;
  }
  return { D, ruas, ekspansi, ms, n };
}
const biayaRute = (D, urutan) => { let t = 0, p = 0; for (const j of urutan) { t += D[p][j + 1]; p = j + 1; } return t + D[p][urutan.length + 1]; };

/** Fitness (diminimalkan) = biaya rute + alfa x jumlah(bobot_k x waktu tiba di bunga k) */
function buatFitness(D, bobot, alfa) {
  const n = bobot.length;
  return (urutan) => {
    let t = 0, hukuman = 0, p = 0;
    for (const j of urutan) { t += D[p][j + 1]; hukuman += bobot[j] * t; p = j + 1; }
    return t + D[p][n + 1] + alfa * hukuman;
  };
}
function pembangkit(seed) {                      // PRNG mulberry32 ber-seed
  let a = seed | 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function silangOX(a, b, acak) {                  // Order Crossover: salin potongan induk a, sisanya mengikuti urutan induk b
  const n = a.length; let i = Math.floor(acak() * n), j = Math.floor(acak() * n); if (i > j) [i, j] = [j, i];
  const anak = new Array(n).fill(-1), dipakai = new Set();
  for (let k = i; k <= j; k++) { anak[k] = a[k]; dipakai.add(a[k]); }
  let p = 0; for (let k = 0; k < n; k++) if (anak[k] === -1) { while (dipakai.has(b[p])) p++; anak[k] = b[p++]; }
  return anak;
}
function mutasiKromosom(k, acak) {               // tukar dua posisi atau balik satu segmen
  const c = k.slice(), n = c.length; let i = Math.floor(acak() * n), j = Math.floor(acak() * n); if (i > j) [i, j] = [j, i];
  if (acak() < .5) [c[i], c[j]] = [c[j], c[i]];
  else { const seg = c.slice(i, j + 1).reverse(); c.splice(i, seg.length, ...seg); }
  return c;
}
function jalankanGA(n, fitness, p = {}) {
  const { populasi = 80, generasi = 150, pc = .9, pm = .2, elitisme = 2, turnamen = 3, seed = 1 } = p;
  const acak = pembangkit(seed), t0 = sekarang();
  const acakUrutan = () => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(acak() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let pop = Array.from({ length: populasi }, acakUrutan), evaluasi = 0; const terbaik = [], rata = [], urutanTerbaik = [];
  const pilih = (fit) => { let b = -1; for (let k = 0; k < turnamen; k++) { const i = Math.floor(acak() * pop.length); if (b < 0 || fit[i] < fit[b]) b = i; } return pop[b]; };
  for (let g = 0; g <= generasi; g++) {
    const fit = pop.map(fitness); evaluasi += pop.length;
    const idx = fit.map((_, i) => i).sort((a, b) => fit[a] - fit[b]);
    terbaik.push(fit[idx[0]]); rata.push(fit.reduce((a, b) => a + b, 0) / fit.length); urutanTerbaik.push(pop[idx[0]].slice());
    if (g === generasi) return { terbaik: pop[idx[0]], fitness: fit[idx[0]], riwayatTerbaik: terbaik, riwayatRata: rata, urutanTerbaik, evaluasi, ms: sekarang() - t0 };
    const baru = idx.slice(0, elitisme).map((i) => pop[i].slice());                      // elitisme
    while (baru.length < populasi) {
      const a = pilih(fit), b = pilih(fit); let c = acak() < pc ? silangOX(a, b, acak) : a.slice();
      if (acak() < pm) c = mutasiKromosom(c, acak); baru.push(c);
    }
    pop = baru;
  }
}
function bruteForce(n, fitness) {
  const t0 = sekarang(), a = Array.from({ length: n }, (_, i) => i); let terbaik = null, nilai = Infinity, hitung = 0;
  (function permutasi(k) {
    if (k === n) { const f = fitness(a); hitung++; if (f < nilai) { nilai = f; terbaik = a.slice(); } return; }
    for (let i = k; i < n; i++) { [a[k], a[i]] = [a[i], a[k]]; permutasi(k + 1); [a[k], a[i]] = [a[i], a[k]]; }
  })(0);
  return { terbaik, fitness: nilai, evaluasi: hitung, ms: sekarang() - t0 };
}

/** Bobot tiap bunga (0..1). Dengan Fuzzy: prioritas/100. Tanpa Fuzzy: ambang tegas (darurat = 1, selain itu 0). */
function bobotBunga(bunga, hama, pakaiFuzzy, ambangLayu, ambangJarak) {
  return bunga.map((b) => {
    const d = hama.length ? Math.min(...hama.map((h) => Math.abs(h.x - b.x) + Math.abs(h.y - b.y))) : 30;
    return pakaiFuzzy ? FUZZY_BUNGA.infer(d, b.layu).tegas / 100 : (b.layu >= ambangLayu && d >= ambangJarak ? 1 : 0);
  });
}

if (typeof module !== 'undefined') module.exports = { ARAH, DAFTAR_ALGO, NAMA_ALGO, cari, SistemFuzzy, FUZZY_BUNGA, FUZZY_HAMA, pengaliHama, bangunMatriks, biayaRute, buatFitness, jalankanGA, bruteForce, bobotBunga, pembangkit };
