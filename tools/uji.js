const C = KEBUN_CONFIG, W = C.peta[0].length, H = C.peta.length, B = C.biaya;
const biaya = (x, y) => ({ '#': Infinity, s: B.semak, r: B.rawa }[C.peta[y][x]] ?? B.rumput);
const pos = {}, hama = [];
C.peta.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'P' || /[1-8]/.test(ch)) pos[ch] = { x, y }; if (ch === 'H') hama.push({ x, y }); }));
for (const [a, b] of C.pasangan) print(a + '>' + b + ' ' + DAFTAR_ALGO.map((al) => { const r = cari(al, pos[a], pos[b], W, H, biaya); return NAMA_ALGO[al] + ':c' + r.biaya + '/s' + r.langkah + '/n' + r.ekspansi; }).join('  '));
let buruk = 0, tot = 0; const ks = Object.keys(pos);
for (const a of ks) for (const b of ks) if (a !== b) { tot++; if (cari('astar', pos[a], pos[b], W, H, biaya).biaya !== cari('astar', pos[a], pos[b], W, H, biaya, 0).biaya) buruk++; }
print('A* vs Dijkstra tidak sama: ' + buruk + '/' + tot);
const tujuan = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => pos[i]), m = bangunMatriks([pos.P, ...tujuan, pos.P], W, H, biaya, 'astar');
for (const k of C.kondisi) {
  for (const fz of [true, false]) {
    const bunga = tujuan.map((t, i) => ({ ...t, layu: k.layu[i] })), w = bobotBunga(bunga, k.hama.map(([x, y]) => ({ x, y })), fz, C.ambangLayu, C.ambangJarak), fit = buatFitness(m.D, w, C.alfa);
    const ga = jalankanGA(8, fit, C.ga), bf = bruteForce(8, fit);
    print(k.nama + ' fuzzy=' + fz + ' w=' + w.map((x) => x.toFixed(2)).join(',') + ' GA=' + ga.terbaik.map((i) => i + 1).join('') + ' f=' + ga.fitness.toFixed(1) + ' BF=' + bf.terbaik.map((i) => i + 1).join('') + ' f=' + bf.fitness.toFixed(1));
  }
}
