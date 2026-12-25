# 🌸 Kebun Ajaib — Peri Pemetik Bunga

Game taman bergaya pastel. Kamu adalah peri yang harus memetik **8 bunga** lalu pulang ke **pohon ajaib** sebelum senja, sambil menghindari **hama** yang mengejar. Bunga yang dibiarkan akan perlahan layu.

> Dibuat oleh: **Seraphim Virgine Tadja** — **101102400004** — **CE0701** — Teknik Komputer, Telkom University Surabaya

## 🎮 Main langsung dari link
**👉 https://virginetadja.github.io/kebun-ajaib/**

Game bisa **dimainkan langsung di browser lewat link di atas**, tanpa instalasi apa pun. Cukup klik link, tekan **MULAI**, lalu main dengan keyboard. Tekan `G` untuk melihat Peri Pemandu bermain sendiri dan `L` untuk membuka Laboratorium AI.

Atau jalankan lokal: unduh repositori ini lalu buka `index.html` di browser.

| Kontrol | Fungsi |
|---------|--------|
| `←↑↓→` / `WASD` | Bergerak |
| `Spasi` / `Shift` | Lari (tenaga terbatas) |
| `G` | Peri Pemandu (AI memetik bunga otomatis) |
| `L` | Laboratorium AI (eksperimen) |
| `P` | Jeda |

- Semak (biaya 2) dan rawa (biaya 3) memperlambat langkah peri dan hama.
- Bunga yang lebih segar memberi poin lebih besar; sisa waktu senja memberi bonus.
- Ada 3 nyawa; tiap level bunga layu lebih cepat dan hama lebih gesit.

## Kecerdasan Buatan (Tugas Besar Praktikum KB)
Semua modul ditulis sendiri dalam JavaScript, tanpa library, dan bekerja dalam satu sistem.

| Modul | Dipakai untuk | Lokasi kode |
|-------|---------------|-------------|
| **BFS** | Hama mengejar peri (jalur langkah paling sedikit); pembanding bagi A* | `cari()` di `js/mesin.js` |
| **A\*** | Pencarian jalur berbiaya (grid 4 arah, biaya 1/2/3); heuristik = Manhattan × biaya minimum (admissible). Melaporkan jalur, langkah, biaya, simpul diperiksa, waktu | `cari()` di `js/mesin.js` |
| **Fuzzy Mamdani** (2 masukan × 3 himpunan, 9 aturan) | (1) prioritas bunga = f(jarak ke hama, kelayuan); (2) kecepatan hama = f(jarak ke peri, sisa senja) | `SistemFuzzy`, `FUZZY_BUNGA`, `FUZZY_HAMA` |
| **Genetic Algorithm** | Urutan memetik bunga (kromosom = permutasi; turnamen, crossover OX, mutasi tukar/balik, elitisme) + pembanding brute force | `jalankanGA()`, `bruteForce()` |

**Alur:** fuzzy memberi prioritas bunga → A* menghitung matriks biaya → GA mencari urutan terbaik → jalur disambung. Di game ini dijalankan oleh **Peri Pemandu** (tombol G).

### Laboratorium AI (tombol L)
Tab **Pencarian** (BFS vs A*, 6 pasangan × 10 kali), **Fuzzy** (geser masukan, uji 9 kombinasi, grafik fungsi keanggotaan), **GA** (parameter, 4 kombinasi × 5 seed, kurva konvergensi, GA vs brute force), **Kondisi** (dua kondisi fuzzy menghasilkan urutan berbeda), dan **Konfigurasi** (ubah peta dan parameter tanpa menyentuh kode).

### Mengubah peta
Edit `js/config.js` (atau tab Konfigurasi): peta ASCII 24×16 (`#` pagar, `.` rumput, `s` semak, `r` rawa, `P` pohon, `1`–`8` bunga, `H` hama), tingkat biaya, parameter GA, pasangan titik uji, dan dua kondisi fuzzy.

## Eksperimen & laporan
- `results/lab_hasil.json` — data mentah (dari `LAB.runAll()`); `results/fig_*.png` — grafik laporan.
- Menjalankan ulang tanpa Node: `google-chrome --headless=new --allow-file-access-from-files --dump-dom file://$PWD/tools/headless.html`, lalu `python3 tools/buat_grafik.py results` dan `python3 tools/buat_laporan.py <logo.png> <folder> "Nama" NIM KELAS <tautan-repo>` (butuh `python-docx`, `matplotlib`, LibreOffice).
- `tools/gjs_load.js` + `tools/uji.js` menguji algoritma lewat `gjs`.

## Struktur proyek
```
├── index.html
├── css/style.css
├── js/
│   ├── config.js   # peta & parameter (bisa diubah tanpa menyentuh kode)
│   ├── mesin.js    # BFS, A*, fuzzy Mamdani, GA, brute force (tanpa DOM)
│   ├── kebun.js    # game, medan berbiaya, hama, Peri Pemandu
│   └── lab.js      # Laboratorium AI: eksperimen, grafik, editor konfigurasi
├── tools/ results/
```

## Sumber & bantuan AI
Kode ditulis dengan bantuan AI generatif (Claude, Anthropic); hal ini dicantumkan di Lampiran A laporan. Pustaka acuan: Russell & Norvig (AIMA 4e), Hart–Nilsson–Raphael (1968), Mamdani & Assilian (1975), Goldberg (1989), Davis (1985).
