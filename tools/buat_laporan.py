"""Membuat laporan DOCX (lalu PDF) dari results/lab_hasil.json + grafik.
Pemakaian: python3 tools/buat_laporan.py <logo.png> <folder_keluaran> ["Nama Lengkap" NIM KELAS] [tautan_repo]"""
import json, sys, subprocess
from pathlib import Path
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

LOGO, OUT = Path(sys.argv[1]), Path(sys.argv[2]); R = Path("results")
d = json.load(open(R / "lab_hasil.json", encoding="utf-8"))
NAMA = sys.argv[3] if len(sys.argv) > 3 else "Virgine [ISI NAMA LENGKAP]"
NIM = sys.argv[4] if len(sys.argv) > 4 else "[ISI NIM]"
KELAS = sys.argv[5] if len(sys.argv) > 5 else "[ISI KELAS]"
REPO = sys.argv[6] if len(sys.argv) > 6 else "https://github.com/[USERNAME]/kebun-ajaib"
DEMO = REPO.replace("github.com/", "").replace("https://", "")
DEMO = "https://" + DEMO.split("/")[0] + ".github.io/" + DEMO.split("/")[1] + "/" if "[" not in REPO else "https://[USERNAME].github.io/kebun-ajaib/"
JUDUL = "Kebun Ajaib: Peri Pemetik Bunga dengan Pencarian Jalur, Fuzzy, dan Genetic Algorithm"
MODUL = "BFS, A*, Logika Fuzzy, Genetic Algorithm"

doc = Document()
st = doc.styles["Normal"]; st.font.name = "Times New Roman"; st.font.size = Pt(10.5)
st.element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
for s in doc.sections: s.page_width, s.page_height = Cm(21), Cm(29.7); s.left_margin = s.right_margin = Cm(2.3); s.top_margin = s.bottom_margin = Cm(2.0)

def para(t="", bold=False, size=None, align=None, italic=False, after=6, before=0, keep=False):
    p = doc.add_paragraph(); r = p.add_run(t); r.bold = bold; r.italic = italic
    if size: r.font.size = Pt(size)
    p.alignment = align if align is not None else WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.space_after = Pt(after); p.paragraph_format.space_before = Pt(before); p.paragraph_format.line_spacing = 1.05
    if keep: p.paragraph_format.keep_with_next = True
    return p
def rich(parts, after=6):
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY; p.paragraph_format.space_after = Pt(after); p.paragraph_format.line_spacing = 1.12
    for t, b in parts: r = p.add_run(t); r.bold = b
    return p
def H1(t): para(t, True, 13, WD_ALIGN_PARAGRAPH.LEFT, before=10, after=5, keep=True)
def H2(t): para(t, True, 11, WD_ALIGN_PARAGRAPH.LEFT, before=6, after=3, keep=True)
def bullet(t):
    p = doc.add_paragraph(style="List Bullet"); p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY; p.paragraph_format.space_after = Pt(2); p.paragraph_format.line_spacing = 1.1
    p.add_run(t)
def shade(cell, col):
    tcPr = cell._tc.get_or_add_tcPr(); sh = OxmlElement("w:shd"); sh.set(qn("w:val"), "clear"); sh.set(qn("w:fill"), col); tcPr.append(sh)
def table(head, rows, widths=None, size=8.5, caption=None):
    if caption: para(caption, True, 9.5, WD_ALIGN_PARAGRAPH.CENTER, after=2, before=4, keep=True)
    t = doc.add_table(rows=1, cols=len(head)); t.style = "Table Grid"; t.alignment = 1
    for i, h in enumerate(head):
        c = t.rows[0].cells[i]; c.text = ""; r = c.paragraphs[0].add_run(h); r.bold = True; r.font.size = Pt(size); shade(c, "D9D9D9")
    for row in rows:
        cs = t.add_row().cells
        for i, v in enumerate(row):
            cs[i].text = ""; r = cs[i].paragraphs[0].add_run(str(v)); r.font.size = Pt(size)
    for row in t.rows:
        for i, c in enumerate(row.cells):
            for p in c.paragraphs: p.paragraph_format.space_after = Pt(0); p.paragraph_format.space_before = Pt(0)
            if widths: c.width = Cm(widths[i])
    doc.add_paragraph().paragraph_format.space_after = Pt(2)
def fig(path, w, cap):
    if not (R / path).exists(): return
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_after = Pt(1); p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(str(R / path), width=Cm(w))
    para(cap, False, 9.5, WD_ALIGN_PARAGRAPH.CENTER, italic=True, after=7)
def page_field(section):
    p = section.footer.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER; run = p.add_run()
    for typ, txt in (("begin", None), (None, "PAGE"), ("end", None)):
        if typ: e = OxmlElement("w:fldChar"); e.set(qn("w:fldCharType"), typ)
        else: e = OxmlElement("w:instrText"); e.set(qn("xml:space"), "preserve"); e.text = txt
        run._r.append(e)

# ============================ COVER ============================
para("", after=40)
para("LAPORAN TUGAS BESAR", True, 16, WD_ALIGN_PARAGRAPH.CENTER, after=0)
para("PRAKTIKUM KECERDASAN BUATAN", True, 16, WD_ALIGN_PARAGRAPH.CENTER, after=14)
para("Judul Karya:", False, 11, WD_ALIGN_PARAGRAPH.CENTER, after=2)
para(JUDUL, True, 13, WD_ALIGN_PARAGRAPH.CENTER, after=14)
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.add_run().add_picture(str(LOGO), width=Cm(5.2)); p.paragraph_format.space_after = Pt(22)
t = doc.add_table(rows=4, cols=3); t.autofit = False
for i, (a, b) in enumerate([("Nama", NAMA), ("NIM", NIM), ("Kelas", KELAS), ("Modul yang dipilih", MODUL)]):
    for j, v in enumerate((a, ":", b)):
        c = t.rows[i].cells[j]; c.text = ""; c.paragraphs[0].add_run(v).font.size = Pt(11)
    t.rows[i].cells[0].width = Cm(4.2); t.rows[i].cells[1].width = Cm(0.6); t.rows[i].cells[2].width = Cm(10.5)
para("", after=18)
for ln in ["PROGRAM STUDI TEKNIK KOMPUTER", "FAKULTAS TEKNIK ELEKTRO", "TELKOM UNIVERSITY", "SURABAYA", "2026"]:
    para(ln, True, 14, WD_ALIGN_PARAGRAPH.CENTER, after=2)
sec = doc.add_section(WD_SECTION.NEW_PAGE); sec.footer.is_linked_to_previous = False; page_field(sec)

cari, ga, bf, kon, tp = d["cari"], d["ga_exp"], d["bf"], d["kondisi"], d["terpadu"]
avg = {a["algo"]: a for a in cari["rata"]}; gk = {r["nama"]: r for r in ga["baris"]}; A, B_, Cc = kon[0], kon[1], kon[2]

# ============================ BAB I ============================
H1("BAB I  PENDAHULUAN")
H2("1.1 Latar Belakang Tema dan Permasalahan")
para("Kebun Ajaib adalah game bertema taman. Pemain berperan sebagai seorang peri yang harus memetik delapan bunga langka lalu pulang ke pohon ajaib sebelum senja tiba. Di taman ada hama kumbang yang mengejar peri, dan bunga yang dibiarkan akan perlahan layu. Tema ini dipilih karena memuat hal yang diminta tugas: agen yang berpindah di lingkungan, banyak titik tujuan yang harus dikunjungi, dan keputusan di bawah kondisi tidak pasti (posisi hama yang bergerak dan kelayuan bunga yang terus naik).")
para("Permasalahan yang diselesaikan: (1) mencari jalur berbiaya minimum di taman yang medannya berbeda biaya (rumput, semak, dan rawa); (2) menentukan urutan memetik delapan bunga sebelum pulang ke pohon, dengan mempertimbangkan kelayuan bunga dan bahaya dari hama; dan (3) membuat hama mengejar peri secara efisien.")
H2("1.2 Modul yang Dipilih dan Alasannya")
para(f"Modul yang dipilih adalah {MODUL}, yang bekerja dalam satu sistem. Alasannya:")
bullet("BFS: dipakai hama untuk mengejar peri lewat jalur langkah paling sedikit, dan menjadi pembanding bagi A* pada pencarian berbiaya.")
bullet("A*: pencarian berbobot yang dipakai Peri Pemandu untuk menghitung biaya jalur antar semua titik dan menyusun jalur akhir.")
bullet("Logika Fuzzy: dua sistem Mamdani, satu memberi prioritas tiap bunga dan satu mengatur kecepatan hama.")
bullet("Genetic Algorithm: mengoptimasi urutan memetik bunga (masalah mirip TSP) dan diverifikasi terhadap brute force pada 8 tujuan.")
H2("1.3 Pendalaman yang Dikerjakan")
para("Selain spesifikasi minimum, dikerjakan game real-time yang dapat dimainkan di browser, mode Peri Pemandu (tombol G) yang menjalankan seluruh alur secara langsung di dalam game, Laboratorium AI (tombol L) untuk menjalankan semua eksperimen dan mengubah masukan fuzzy, serta pengubah peta lewat berkas konfigurasi. Seluruh algoritma ditulis sendiri dalam JavaScript tanpa library.")

# ============================ BAB II ============================
H1("BAB II  RANCANGAN SISTEM")
H2("2.1 Model Lingkungan")
para("Lingkungan berupa grid 24 x 16 sel (384 sel, di atas minimal 15 x 15) dengan gerak empat arah. Peta eksperimen disimpan di js/config.js dan dapat diubah tanpa membongkar kode (juga lewat tab Konfigurasi di Laboratorium AI).")
table(["Simbol", "Arti", "Biaya masuk sel"], [["#", "Pagar (rintangan tertutup)", "tak dapat dilalui"], [".", "Rumput", "1"], ["s", "Semak", "2"], ["r", "Rawa", "3"], ["P", "Pohon ajaib (awal sekaligus tujuan akhir)", "1"], ["1 - 8", "Delapan bunga (titik tujuan)", "1"], ["H", "Posisi awal hama (masukan fuzzy)", "1"]], [2.2, 8, 4], caption="Tabel 2.1 Legenda peta dan tingkat biaya")
fig("fig_game.png", 11.5, "Gambar 2.1 Tampilan game Kebun Ajaib saat Peri Pemandu aktif: garis putus-putus = rute, angka di bunga = urutan petik; bunga yang layu tampak pudar")
para("Biaya sel merepresentasikan waktu tempuh: kecepatan agen di sel berbiaya c adalah 1/c, sehingga jalur berbiaya minimum adalah jalur tercepat. Terdapat tiga tingkat biaya (1, 2, 3), satu titik awal, dan delapan titik tujuan.")
H2("2.2 Alur Sistem")
fig("fig_alur.png", 12.5, "Gambar 2.2 Alur sistem yang menghubungkan fuzzy, pencarian jalur, dan GA")
para("Alurnya: (1) fuzzy menilai tiap bunga dari jaraknya ke hama terdekat dan kelayuannya, menghasilkan prioritas 0-100; (2) algoritma pencarian menghitung biaya jalur antar semua pasangan titik (P, 8 bunga, P); (3) GA mencari urutan memetik dengan fitness terendah; (4) jalur-jalur disambung menjadi satu rute yang diikuti peri. Secara terpisah, fuzzy kedua menentukan kecepatan hama yang mengejar peri dengan BFS.")
H2("2.3 Rancangan Pencarian Jalur")
para("BFS dan A* ditulis sendiri (antrian FIFO untuk BFS, min-heap untuk A*). Tiap pencarian melaporkan jalur, jumlah langkah, total biaya, jumlah simpul yang diekspansi, dan waktu eksekusi. A* memakai f(n) = g(n) + h(n).")
rich([("Heuristik dan alasan admissible. ", True), ("h(n) = jarak Manhattan ke tujuan x 1, dengan 1 adalah biaya masuk sel terkecil di peta. Tiap langkah menggeser tepat satu satuan jarak Manhattan dan berbiaya minimal 1, sehingga biaya sebenarnya tidak pernah lebih kecil dari h: heuristik admissible (dan konsisten). Hal ini diverifikasi: biaya A* sama dengan Dijkstra (h = 0) pada ", False), (f"{cari['admissible']['pasangan'] - cari['admissible']['tidakSama']} dari {cari['admissible']['pasangan']} pasangan titik", True), (". Pada Peri Pemandu, bahaya dari hama hanya menambah biaya sel (tidak pernah mengurangi), sehingga heuristik tetap admissible.", False)])
H2("2.4 Rancangan Logika Fuzzy")
para("Kedua sistem memakai inferensi Mamdani: fuzzifikasi dengan fungsi trapesium/segitiga, AND = min, implikasi = min, agregasi = max, dan defuzzifikasi centroid (101 titik). Setiap sistem punya 2 masukan x 3 himpunan dan 1 keluaran x 3 himpunan, dengan basis aturan lengkap 3 x 3 = 9 aturan.")
table(["Sistem", "Masukan 1", "Masukan 2", "Keluaran", "Dampak pada sistem"], [["Prioritas bunga", "Jarak bunga ke hama terdekat (petak): dekat / sedang / jauh", "Kelayuan bunga (%): segar / sedang / layu", "Prioritas: rendah / sedang / tinggi", "Bobot keterlambatan di fitness GA"], ["Kecepatan hama", "Jarak hama ke peri (petak): dekat / sedang / jauh", "Sisa senja (rasio): sedikit / sedang / banyak", "Kecepatan: lambat / sedang / cepat", "Pengali kecepatan 0,7 - 1,2"]], [2.1, 4.2, 3.6, 3.2, 3.2], caption="Tabel 2.2 Variabel fuzzy")
table(["Jarak \\ Kelayuan", "segar", "sedang", "layu"], [["dekat", "rendah", "rendah", "sedang"], ["sedang", "rendah", "sedang", "tinggi"], ["jauh", "sedang", "tinggi", "tinggi"]], [3, 3, 3, 3], caption="Tabel 2.3 Aturan fuzzy prioritas bunga (9 aturan; isi tabel = prioritas)")
table(["Jarak \\ Sisa senja", "sedikit", "sedang", "banyak"], [["dekat", "cepat", "sedang", "sedang"], ["sedang", "cepat", "sedang", "lambat"], ["jauh", "sedang", "lambat", "lambat"]], [4, 3, 3, 3], caption="Tabel 2.4 Aturan fuzzy kecepatan hama (9 aturan; isi tabel = kecepatan)")
para("Logikanya: bunga yang sudah layu dan jauh dari hama perlu segera dipetik (prioritas tinggi), sedangkan bunga segar yang dekat hama bisa ditunda. Hama makin cepat bila peri dekat dan senja hampir habis, serta melambat bila peri jauh dan waktu masih banyak.")
H2("2.5 Rancangan Genetic Algorithm")
bullet("Kromosom: permutasi 0..n-1 dari urutan memetik n bunga (rute selalu P -> urutan bunga -> P).")
bullet("Fitness (diminimalkan) = total biaya rute + alfa x jumlah(bobot_k x waktu tiba di bunga k), dengan bobot_k = prioritas fuzzy / 100 dan alfa = 1. Bunga berprioritas tinggi yang dipetik terlambat dihukum, sehingga fuzzy benar-benar memengaruhi urutan.")
bullet("Seleksi turnamen (k = 3); crossover Order Crossover (OX) yang selalu menghasilkan permutasi valid; mutasi tukar posisi atau balik segmen; elitisme 2 individu terbaik.")
bullet("Bila fuzzy dimatikan dipakai ambang tegas: bunga berbobot 1 bila layu >= 60% dan jarak ke hama >= 6 petak, selain itu 0. Pengacak memakai PRNG ber-seed agar hasil dapat diulang.")

# ============================ BAB III ============================
H1("BAB III  HASIL PENGUJIAN")
para("Seluruh pengujian dijalankan dari fungsi yang sama dengan Laboratorium AI (Chrome, satu mesin), dan data mentah tersimpan di results/lab_hasil.json. Game memakai peta yang sama dengan eksperimen, tetapi kelayuan bunga di dalam game berubah terhadap waktu, sedangkan eksperimen memakai kelayuan tetap dari config.js agar hasilnya dapat diulang dan dibandingkan.")
fig("fig_peta.png", 6.8, "Gambar 3.1 Peta uji: P pohon, 1-8 bunga, H hama; hijau pucat = semak (2), biru-hijau = rawa (3)")
H2("3.1 Pencarian Jalur")
table(["Pasangan", "Algoritma", "Langkah", "Biaya", "Simpul diperiksa", "Waktu rata-rata 10x (ms)"], [[r["pasangan"], r["algo"], r["langkah"], r["biaya"], r["ekspansi"], f"{r['ms']:.3f}"] for r in cari["baris"]], [2.4, 2.6, 2.2, 2.0, 3.2, 3.6], size=8, caption="Tabel 3.1 Hasil pencarian pada 6 pasangan titik")
table(["Algoritma", "Biaya rata-rata", "Simpul rata-rata", "Waktu rata-rata (ms)"], [[a["algo"], f"{a['biaya']:.1f}", f"{a['ekspansi']:.1f}", f"{a['ms']:.3f}"] for a in cari["rata"]], [3.5, 3.5, 3.5, 3.8], caption="Tabel 3.2 Rata-rata seluruh pasangan")
fig("fig_cari.png", 12.5, "Gambar 3.2 Perbandingan biaya, simpul, dan waktu antar algoritma")
w = cari["lebih"]; ex = max(w, key=lambda x: x["biaya"] - x["astar"]) if w else None
if ex: para(f"Kasus BFS berbiaya lebih besar dari A*: pada {ex['pasangan']}, BFS berbiaya {ex['biaya']:g} dengan {ex['langkah']} langkah, sedangkan A* berbiaya {ex['astar']:g} dengan {ex['langkahAstar']} langkah. BFS menjamin langkah paling sedikit tetapi tidak melihat biaya medan, sehingga melintasi semak atau rawa yang bisa dihindari A*. Secara keseluruhan terdapat {len(w)} dari {len(cari['baris'])//2} pasangan di mana BFS berbiaya lebih besar dari A*.")
H2("3.2 Fuzzy")
table(["Jarak ke hama", "Kelayuan (%)", "Prioritas", "Aturan aktif (derajat)"], [[r["m1"], r["m2"], f"{r['tegas']:.1f}", r["aturan"].replace("→", "->")] for r in d["fuzzy"]["bunga"]], [2.6, 2.2, 2.2, 8.6], size=8, caption="Tabel 3.3 Uji fuzzy prioritas bunga pada 9 kombinasi masukan, termasuk nilai batas")
table(["Jarak ke peri", "Sisa senja", "Keluaran", "Pengali kecepatan"], [[r["m1"], r["m2"], f"{r['tegas']:.1f}", f"{r['nilai']:.2f}"] for r in d["fuzzy"]["hama"]], [3.4, 3.4, 3, 3.6], size=8, caption="Tabel 3.4 Uji fuzzy kecepatan hama pada 9 kombinasi masukan")
fig("fig_fuzzy.png", 13.5, "Gambar 3.3 Grafik fungsi keanggotaan kedua sistem fuzzy")
H2("3.3 Genetic Algorithm")
para(f"Pengujian memakai {len(ga['baris'])} kombinasi parameter, masing-masing 5 kali dengan seed berbeda (11, 22, 33, 44, 55), pada Kondisi A dan A* sebagai pencari jalur.")
table(["Konfigurasi", "Pop", "Gen", "Pc", "Pm", "Elit", "Terbaik", "Rata-rata", "Std", "Capai optimum", "Waktu (ms)"], [[r["nama"], r["populasi"], r["generasi"], r["pc"], r["pm"], r["elitisme"], f"{r['terbaik']:.1f}", f"{r['rata']:.1f}", f"{r['sd']:.2f}", f"{r['capai']}/5", f"{r['ms']:.1f}"] for r in ga["baris"]], [3.0, 1.0, 1.0, 0.9, 0.9, 1.0, 1.5, 1.6, 1.1, 1.8, 1.6], size=8, caption="Tabel 3.5 Hasil GA, 4 kombinasi x 5 seed")
fig("fig_ga.png", 9.5, "Gambar 3.4 Kurva konvergensi GA (rata-rata 5 seed)")
H2("3.4 GA vs Brute Force (8 tujuan)")
table(["Metode", "Urutan", "Fitness", "Biaya rute", "Evaluasi fitness", "Waktu (ms)"], [["Brute force (8! = 40.320)", bf["bf"]["urutan"], f"{bf['bf']['fitness']:.1f}", bf["bf"]["biaya"], bf["bf"]["evaluasi"], f"{bf['bf']['ms']:.1f}"], ["GA (bawaan, seed 1)", bf["ga"]["urutan"], f"{bf['ga']['fitness']:.1f}", bf["ga"]["biaya"], bf["ga"]["evaluasi"], f"{bf['ga']['ms']:.1f}"]], [4.4, 2.4, 2, 2.2, 3.2, 2.4], caption="Tabel 3.6 Perbandingan GA dan brute force")
H2("3.5 Bukti Fuzzy Mengubah Perilaku Sistem")
table(["Kondisi", "Kelayuan bunga 1..8", "Posisi hama", "Urutan", "Biaya rute", "Fitness"], [[k["nama"], k["layu"], k["hama"], k["urutan"], k["biaya"], f"{k['fitness']:.1f}"] for k in kon], [4.4, 4.2, 2.8, 2.2, 1.6, 1.6], size=8, caption="Tabel 3.7 Dua kondisi masukan fuzzy berbeda menghasilkan urutan memetik berbeda")
fig("fig_kondisi.png", 12.5, "Gambar 3.5 Rute pada Kondisi A (kiri) dan Kondisi B (kanan); angka di bunga menunjukkan urutan")
table(["Algoritma jalur", "Urutan GA", "Biaya rute", "Fitness", "Total simpul", "Waktu cari (ms)"], [[t["algo"], t["urutan"], t["biaya"], f"{t['fitness']:.1f}", t["ekspansi"], f"{t['ms']:.0f}"] for t in tp], [3.2, 2.8, 2.4, 2.4, 2.8, 3.0], caption="Tabel 3.8 Pengaruh pilihan algoritma jalur terhadap hasil akhir sistem terpadu (Kondisi A)")
H2("3.6 Pengujian di Dalam Game")
para("Mode Peri Pemandu diuji dengan simulasi tanpa tampilan (headless): dari 4 percobaan pada level 1, keempatnya menyelesaikan level, dengan sisa nyawa 2-3 karena pemandu tidak sempurna menghindari hama. Ini pengamatan awal, bukan pengujian statistik.")

# ============================ BAB IV ============================
H1("BAB IV  ANALISIS")
H2("4.1 Pencarian Jalur")
bullet(f"BFS: menjamin langkah paling sedikit tetapi mengabaikan biaya medan; biaya rata-rata {avg['BFS']['biaya']:.1f} (vs A* {avg['A*']['biaya']:.1f}) dan memeriksa lebih banyak simpul ({avg['BFS']['ekspansi']:.0f} rata-rata, A* {avg['A*']['ekspansi']:.0f}).")
bullet(f"A*: biaya paling kecil ({avg['A*']['biaya']:.1f}) dan terbukti optimal pada {cari['admissible']['pasangan'] - cari['admissible']['tidakSama']}/{cari['admissible']['pasangan']} pasangan, dengan simpul jauh lebih sedikit karena heuristik mengarahkan pencarian ke tujuan.")
para("A* paling sesuai untuk tema ini karena medan berbiaya membuat optimalitas dalam biaya (waktu) penting. BFS tetap berguna untuk hama: peta kecil dan hama hanya perlu jalur singkat, sehingga langkah paling sedikit sudah memadai dan implementasinya sederhana. Batasan: waktu yang dilaporkan bersifat kasar (peta kecil, selisih di bawah 1 ms), sehingga keunggulan A* terlihat jelas pada biaya dan jumlah simpul, bukan pada waktu.")
H2("4.2 Fuzzy")
para(f"Fuzzy terbukti mengubah perilaku: dengan kelayuan dan posisi hama berbeda (Tabel 3.7), urutan berubah dari {A['urutan']} (Kondisi A) menjadi {B_['urutan']} (Kondisi B). Dibanding ambang tegas pada kondisi yang sama, urutan fuzzy ({A['urutan']}) berbeda dari ambang tegas ({Cc['urutan']}): ambang tegas hanya mengenal bobot 0 atau 1 (hanya bunga 4 dan 6 yang dianggap darurat), sedangkan fuzzy memberi nilai bertahap ({min(A['w']):.2f} sampai {max(A['w']):.2f}) sehingga tiap bunga diperlakukan sedikit berbeda. Kelebihan fuzzy: transisi halus dan aturan mudah dibaca. Kekurangan: bentuk himpunan dan aturan ditentukan manual sehingga perlu penalaan, dan pada Kondisi A dan B biaya rute akhirnya sama ({A['biaya']}) walau urutannya berbeda.")
H2("4.3 Genetic Algorithm")
para(f"GA mencapai optimum brute force (fitness {bf['bf']['fitness']:.1f}) pada seluruh 5 seed untuk konfigurasi bawaan, mutasi tinggi, dan besar. Konfigurasi kecil (populasi {gk['K1 kecil']['populasi']}, {gk['K1 kecil']['generasi']} generasi) tidak pernah mencapai optimum ({gk['K1 kecil']['capai']}/5) dengan rata-rata {gk['K1 kecil']['rata']:.1f} dan simpangan baku {gk['K1 kecil']['sd']:.2f}, jadi populasi dan generasi yang terlalu kecil menyebabkan konvergen prematur. Konfigurasi besar tidak memberi hasil lebih baik daripada bawaan tetapi memakan waktu lebih lama ({gk['K4 besar']['ms']:.1f} ms vs {gk['K2 bawaan']['ms']:.1f} ms). Pada 8 tujuan, GA menemukan urutan yang sama dengan brute force ({bf['ga']['urutan']}) memakai {bf['ga']['evaluasi']} evaluasi melawan {bf['bf']['evaluasi']}, namun waktu keduanya setara ({bf['ga']['ms']:.1f} ms vs {bf['bf']['ms']:.1f} ms) karena fitness murah dan ruangnya kecil. Jadi pada ukuran ini brute force masih praktis; keunggulan GA baru terasa bila jumlah bunga jauh lebih banyak (n! tumbuh sangat cepat). Batasannya, GA tidak menjamin optimum, dan hasil ini hanya berlaku untuk satu peta dan dua kondisi.")
para(f"Pilihan algoritma jalur memengaruhi hasil akhir (Tabel 3.8): dengan urutan yang sama ({tp[0]['urutan']}), biaya rute BFS {tp[0]['biaya']} lebih besar daripada A* {tp[1]['biaya']}, karena jalur BFS tidak menghindari medan mahal.")
H2("4.4 Keterbatasan Umum")
para("Peta uji hanya satu (walau dapat diganti lewat config) dan ukurannya kecil, sehingga selisih waktu eksekusi sangat kecil dan sensitif terhadap mesin. Matriks biaya dihitung dengan memanggil pencarian untuk setiap pasangan titik, yang bisa mahal bila jumlah tujuan sangat banyak. Peri Pemandu bersifat reaktif (rencana ulang tiap 0,6 detik) dan tidak menjamin selamat dari hama.")

# ============================ BAB V ============================
H1("BAB V  KESIMPULAN")
bullet("Tujuan 1: permasalahan dimodelkan sebagai grid 24 x 16 berbobot dengan tiga tingkat biaya, satu titik awal, dan delapan tujuan, yang dapat diubah lewat config.")
bullet(f"Tujuan 2: BFS dan A* diimplementasikan dan dibandingkan. A* memberi biaya terendah ({avg['A*']['biaya']:.1f} rata-rata) dan terbukti optimal; BFS optimal hanya dalam jumlah langkah.")
bullet("Tujuan 3: dua sistem fuzzy Mamdani (masing-masing 9 aturan) memengaruhi bobot fitness GA dan kecepatan hama; dua kondisi masukan berbeda menghasilkan urutan memetik berbeda.")
bullet("Tujuan 4: GA permutasi (OX, mutasi, elitisme) menemukan urutan optimum yang sama dengan brute force pada 8 tujuan, dan semua modul bekerja dalam satu game yang dapat dimainkan.")
bullet("Tujuan 5: kelebihan, kekurangan, dan batasan tiap metode dianalisis dari data percobaan pada Bab IV. A* paling sesuai untuk tema ini.")
para("Saran pengembangan: memakai beberapa peta uji dan menguji statistik lebih banyak; menambahkan lebih banyak bunga agar keunggulan GA terhadap brute force terukur langsung; serta membuat peri pemandu lebih tangguh dengan memprediksi gerak hama.", before=3)

H1("DAFTAR PUSTAKA")
for r in ["Russell, S. dan Norvig, P., 2021. Artificial Intelligence: A Modern Approach, edisi ke-4. Pearson.",
          "Hart, P. E., Nilsson, N. J., dan Raphael, B., 1968. A Formal Basis for the Heuristic Determination of Minimum Cost Paths. IEEE Transactions on Systems Science and Cybernetics, 4(2), 100-107.",
          "Zadeh, L. A., 1965. Fuzzy Sets. Information and Control, 8(3), 338-353.",
          "Mamdani, E. H. dan Assilian, S., 1975. An Experiment in Linguistic Synthesis with a Fuzzy Logic Controller. International Journal of Man-Machine Studies, 7(1), 1-13.",
          "Goldberg, D. E., 1989. Genetic Algorithms in Search, Optimization, and Machine Learning. Addison-Wesley.",
          "Davis, L., 1985. Applying Adaptive Algorithms to Epistatic Domains. Proceedings of IJCAI-85, 162-164. (Order Crossover)",
          "Modul Praktikum Kecerdasan Buatan dan dokumen Tugas Besar, Program Studi Teknik Komputer, Telkom University Surabaya, 2026.",
          f"Kode sumber karya ini: {REPO} (js/mesin.js, js/kebun.js, js/lab.js, js/config.js). Fungsi pengacak mulberry32 (PRNG domain publik oleh Tommy Ettinger) dipakai untuk pengacak ber-seed."]:
    p = para(r, after=3); p.paragraph_format.left_indent = Cm(0.8); p.paragraph_format.first_line_indent = Cm(-0.8)

H1("LAMPIRAN")
H2("Lampiran A. Pernyataan Penggunaan Bantuan AI dan Sumber Kode")
para("Dalam pengerjaan karya ini digunakan bantuan AI generatif (Claude, Anthropic) untuk menyusun kerangka dan sebagian besar kode (mesin pencarian, fuzzy, GA, game, Laboratorium AI), menjalankan pengujian otomatis, serta menyusun draf laporan ini. Penulis memeriksa hasilnya, menjalankan program dan pengujian, dan bertanggung jawab menjelaskan seluruh program bila didemokan. Tidak ada library AI atau pencarian eksternal yang digunakan; seluruh algoritma ditulis sendiri.")
H2("Lampiran B. Tautan")
bullet(f"Repositori GitHub: {REPO}")
bullet(f"Game dan Laboratorium AI (tanpa instalasi, buka di browser): {DEMO}")
H2("Lampiran C. Cara Menjalankan")
para("Buka index.html di browser (atau tautan demo). Tombol G menyalakan Peri Pemandu; tombol L membuka Laboratorium AI untuk memilih algoritma, mengubah masukan fuzzy, menjalankan eksperimen, dan mengedit peta lewat tab Konfigurasi.")

OUT.mkdir(parents=True, exist_ok=True)
f = OUT / "Laporan_Tugas_Besar_KB_KebunAjaib.docx"; doc.save(f)
subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", str(OUT), str(f)], capture_output=True)
print("selesai:", f)
