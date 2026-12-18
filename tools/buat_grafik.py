"""Membuat grafik laporan dari results/lab_hasil.json (hasil LAB.runAll() di browser)."""
import json, sys
from pathlib import Path
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch
from PIL import Image

R = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("results")
d = json.load(open(R / "lab_hasil.json", encoding="utf-8"))
C = ["#ff6fa5", "#ffb347", "#6ec6ff", "#3f9c5a"]

def trap(x, a, b, c, dd):
    up = 1.0 if b == a else (x - a) / (b - a); dn = 1.0 if dd == c else (dd - x) / (dd - c)
    return max(0.0, min(up, 1.0, dn))

fig, axs = plt.subplots(2, 3, figsize=(11, 5.6))
for r, (k, ttl) in enumerate([("bunga", "Fuzzy Prioritas Bunga"), ("hama", "Fuzzy Kecepatan Hama")]):
    df = d["mf"][k]; defs = df["masukan"] + [{"nama": "keluaran (0-100)", "rentang": [0, 100], "himpunan": df["keluaran"]}]
    for c, dv in enumerate(defs):
        ax = axs[r][c]; lo, hi = dv["rentang"]; xs = [lo + (hi - lo) * i / 300 for i in range(301)]
        for j, (nm, p) in enumerate(dv["himpunan"].items()): ax.plot(xs, [trap(x, *p) for x in xs], lw=2, color=C[j], label=nm)
        ax.set_title(f"{ttl}: {dv['nama']}", fontsize=9); ax.set_ylim(-.03, 1.08); ax.grid(alpha=.3); ax.legend(fontsize=7)
        if c == 0: ax.set_ylabel("derajat keanggotaan")
fig.tight_layout(); fig.savefig(R / "fig_fuzzy.png", dpi=170); plt.close(fig)

fig, ax = plt.subplots(figsize=(6.4, 3.4))
for j, cv in enumerate(d["ga_exp"]["kurva"]): ax.plot(cv["data"], color=C[j], lw=2, label=cv["label"])
ax.axhline(d["ga_exp"]["bf"]["fitness"], color="k", ls="--", lw=1, label="optimum (brute force)")
ax.set_xlim(0, 120); ax.set_xlabel("generasi"); ax.set_ylabel("fitness terbaik (rata-rata 5 seed)"); ax.grid(alpha=.3); ax.legend(fontsize=8)
fig.tight_layout(); fig.savefig(R / "fig_ga.png", dpi=170); plt.close(fig)

av = d["cari"]["rata"]; nm = [a["algo"] for a in av]
fig, axs = plt.subplots(1, 3, figsize=(10, 3))
for ax, (key, t) in zip(axs, [("biaya", "Biaya rata-rata"), ("ekspansi", "Simpul diperiksa"), ("ms", "Waktu (ms)")]):
    b = ax.bar(nm, [a[key] for a in av], color=C[:len(nm)], width=.5); ax.set_title(t, fontsize=10); ax.grid(axis="y", alpha=.3)
    for r_, a in zip(b, av): ax.text(r_.get_x() + r_.get_width() / 2, r_.get_height(), f"{a[key]:.1f}" if key != "ms" else f"{a[key]:.2f}", ha="center", va="bottom", fontsize=8)
fig.tight_layout(); fig.savefig(R / "fig_cari.png", dpi=170); plt.close(fig)

fig, ax = plt.subplots(figsize=(10, 3.6)); ax.axis("off"); ax.set_xlim(0, 100); ax.set_ylim(0, 40)
def box(x, y, w, h, t, col):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.4", fc=col, ec="#333", lw=1)); ax.text(x + w / 2, y + h / 2, t, ha="center", va="center", fontsize=8)
def arr(x1, y1, x2, y2): ax.annotate("", (x2, y2), (x1, y1), arrowprops=dict(arrowstyle="->", lw=1.3))
box(1, 27, 20, 10, "Peta & parameter\n(config.js)", "#e8e8e8")
box(27, 27, 22, 10, "Fuzzy Prioritas Bunga\njarak ke hama x kelayuan\n-> prioritas", "#ffe9a8")
box(27, 4, 22, 10, "Pencarian jalur\nBFS / A*\n-> matriks biaya", "#bfe3ff")
box(56, 15, 20, 10, "Genetic Algorithm\nurutan memetik bunga\n(fitness = biaya + prioritas)", "#c9f0c9")
box(82, 15, 17, 10, "Peri Pemandu:\njalur A* disambung\n-> peri bergerak", "#f6c9c9")
box(56, 1, 20, 8, "Fuzzy Kecepatan Hama\njarak x sisa senja", "#ffe9a8")
box(82, 1, 17, 8, "Hama: BFS\nmengejar peri", "#f6c9c9")
arr(21, 32, 27, 32); arr(11, 27, 27, 11); arr(49, 32, 58, 25); arr(49, 9, 58, 15); arr(76, 20, 82, 20); arr(76, 5, 82, 5)
ax.text(1, 14, "Fuzzy mengubah bobot\nfitness GA dan kecepatan hama", fontsize=8, style="italic")
fig.tight_layout(); fig.savefig(R / "fig_alur.png", dpi=170); plt.close(fig)

def crop(src, box, dst):
    p = R / src
    if p.exists(): Image.open(p).crop(box).save(R / dst)
crop("_shot_game.png", (62, 86, 1038, 742), "fig_game.png")
crop("_shot_kondisi.png", (595, 243, 1192, 435), "fig_kondisi.png")
crop("_shot_kondisi.png", (58, 146, 566, 470), "fig_peta.png")
print("grafik selesai")
