'use strict';
/* config.js — peta dan parameter eksperimen Kebun Ajaib. Bisa diubah tanpa menyentuh kode lain
   (atau lewat tab Konfigurasi di Laboratorium). Legenda peta:
   # pagar (tak bisa dilewati) · . rumput (biaya 1) · s semak (biaya 2) · r rawa (biaya 3)
   P pohon ajaib (awal sekaligus tujuan akhir) · 1-8 bunga (titik tujuan) · H posisi awal hama */
const KEBUN_CONFIG = {
  judul: 'Kebun Ajaib',
  peta: [
    '########################',
    '#P..ss......#.....1..rr#',
    '#...ss..#..#....#..rr..#',
    '#.##....#..2...s...#...#',
    '#.#..rr....#.......#.s.#',
    '#...#rr....H....rr....3#',
    '#.s.#..###.....rr.###..#',
    '#.ss.....#.....s.....s.#',
    '#..4..rr.#..###.....s..#',
    '#.....rr......#...rr...#',
    '#.###..ss..#.....rr.##.#',
    '#.#5..s...H..#.....#...#',
    '#.#....ss.....#.7....s.#',
    '#...6..#..ss.....rr....#',
    '#..s...#.....8...ss....#',
    '########################'
  ],
  biaya: { rumput: 1, semak: 2, rawa: 3 },
  pasangan: [['P', '5'], ['P', '3'], ['7', '6'], ['2', '4'], ['8', 'P'], ['1', '7']],
  alfa: 1,                 // bobot hukuman keterlambatan di fitness GA
  ambangLayu: 60,          // tanpa Fuzzy: bunga "darurat" bila layu >= ambang dan hama cukup jauh
  ambangJarak: 6,
  ga: { populasi: 80, generasi: 150, pc: 0.9, pm: 0.2, elitisme: 2, turnamen: 3, seed: 1 },
  gaKombinasi: [
    { nama: 'K1 kecil', populasi: 10, generasi: 12, pc: 0.9, pm: 0.1, elitisme: 1 },
    { nama: 'K2 bawaan', populasi: 80, generasi: 150, pc: 0.9, pm: 0.2, elitisme: 2 },
    { nama: 'K3 mutasi tinggi', populasi: 80, generasi: 150, pc: 0.6, pm: 0.6, elitisme: 2 },
    { nama: 'K4 besar', populasi: 150, generasi: 250, pc: 0.9, pm: 0.2, elitisme: 5 }
  ],
  // Dua kondisi masukan fuzzy berbeda (kelayuan tiap bunga 1..8 dan posisi hama)
  kondisi: [
    { nama: 'Kondisi A', layu: [10, 85, 20, 90, 15, 80, 25, 30], hama: [[11, 5], [10, 11]] },
    { nama: 'Kondisi B', layu: [90, 15, 85, 10, 80, 20, 75, 25], hama: [[3, 8], [20, 9]] }
  ],
  game: { kecepatanPeri: 4.4, kecepatanHama: 2.5, senja: 110, pemanduGA: { populasi: 40, generasi: 60 } }
};
if (typeof module !== 'undefined') module.exports = KEBUN_CONFIG;
