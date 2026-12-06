// npm run docs:ppt — buat ulang docs/panduan-penggunaan.pptx (presentasi cara penggunaan aplikasi).
//
//   npm run docs:ppt                               tulis docs/panduan-penggunaan.pptx
//   npm run docs:ppt -- --keluar C:/tmp/dek.pptx   tulis ke file lain (mis. untuk dicek dulu)
//
// Isi slide ditulis di file ini dan mengikuti docs/panduan/. Gambar diambil dari docs/gambar/ (hasil
// npm run docs:screenshots), jadi jalankan skrip ini setelah screenshot dibuat ulang. Teks alternatif
// setiap gambar diambil dari dokumen panduan. Tidak butuh database, server, atau jaringan.
// Label tombol dan menu di slide ditulis tangan: jika label UI berubah, perbarui teks slide di sini juga.

import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";
import PptxGenJS from "pptxgenjs";
import sharp from "sharp";
import { applyThemeColors, collectAltTexts, estimateHeight, parseBold, stripBold, type ThemeColors } from "./docs/ppt-helpers";

const ROOT = process.cwd();
const GAMBAR = path.join(ROOT, "docs", "gambar");
const PANDUAN = path.join(ROOT, "docs", "panduan");
const DEFAULT_OUT = path.join(ROOT, "docs", "panduan-penggunaan.pptx");

const THEME_NAME = "Galeri dan Studio Karya";
// Warna dari tampilan awal Monokrom (src/lib/theme/defaults.ts): hitam, latar #F5F5F3, aksen ungu, lime Bento.
const THEME: ThemeColors = {
  dk1: "0A0A0A", lt1: "FFFFFF", dk2: "55555A", lt2: "F5F5F3",
  accent1: "6E4FD8", accent2: "C6F432", accent3: "ECE7FB", accent4: "E2E2DE",
  accent5: "B9B9BE", accent6: "1C1C1F", hlink: "6E4FD8", folHlink: "4B33A8",
};
const FONT = "Calibri";
const FOOTER = "Galeri & Studio Karya · Panduan penggunaan";

type Slide = PptxGenJS.Slide;
type TextRun = PptxGenJS.TextProps;
type TextOptions = PptxGenJS.TextPropsOptions;
type Box = { x: number; y: number; w: number; h: number };

function outputPath(): string {
  const i = process.argv.indexOf("--keluar");
  if (i === -1) return DEFAULT_OUT;
  const value = process.argv[i + 1];
  if (!value) throw new Error("--keluar butuh path file .pptx");
  return path.resolve(value);
}

async function main() {
  const out = outputPath();
  const tmp = await mkdtemp(path.join(os.tmpdir(), "galeri-docs-ppt-"));
  const problems: string[] = [];
  try {
    const mdFiles = await Promise.all((await readdir(PANDUAN)).filter((f) => f.endsWith(".md")).map((f) => readFile(path.join(PANDUAN, f), "utf8")));
    const alts = collectAltTexts(mdFiles);
    const deck = new Deck(tmp, alts, problems);
    await buildSlides(deck);
    if (problems.length) {
      throw new Error("Slide perlu diperbaiki:\n- " + problems.join("\n- "));
    }
    await deck.pres.writeFile({ fileName: out });
    await applyTheme(out);
    console.log(`${deck.slideCount} slide → ${path.relative(ROOT, out) || out}`);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

async function applyTheme(file: string) {
  const zip = await JSZip.loadAsync(await readFile(file));
  const part = zip.file("ppt/theme/theme1.xml");
  if (!part) throw new Error("ppt/theme/theme1.xml tidak ada");
  zip.file("ppt/theme/theme1.xml", applyThemeColors(await part.async("string"), THEME_NAME, THEME));
  // Entri folder (tanpa isi) dibuang; PowerPoint tidak membutuhkannya.
  for (const name of Object.keys(zip.files)) if (zip.files[name]?.dir) delete zip.files[name];
  await writeFile(file, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

// ---------- kerangka dek ----------
class Deck {
  readonly pres = new PptxGenJS();
  readonly C = this.pres.SchemeColor;
  readonly S = this.pres.ShapeType;
  slideCount = 0;

  constructor(
    private readonly tmp: string,
    private readonly alts: Map<string, string>,
    private readonly problems: string[],
  ) {
    const { pres, C } = this;
    pres.layout = "LAYOUT_WIDE"; // 13,333 × 7,5 inci
    pres.title = "Panduan Penggunaan Galeri & Studio Karya";
    pres.author = "Galeri & Studio Karya";
    pres.theme = { headFontFace: FONT, bodyFontFace: FONT };
    pres.defineSlideMaster({
      title: "SAMPUL",
      background: { color: C.text1 },
      objects: [
        { placeholder: { options: { name: "title", type: "title", x: 0.7, y: 1.7, w: 5.9, h: 2.4, fontSize: 44, bold: true, color: C.background1, valign: "bottom", align: "left", margin: 0 }, text: "" } },
      ],
    });
    pres.defineSlideMaster({
      title: "BAGIAN",
      background: { color: C.text1 },
      objects: [
        { placeholder: { options: { name: "title", type: "title", x: 0.7, y: 3.0, w: 6.1, h: 1.3, fontSize: 40, bold: true, color: C.background1, valign: "top", align: "left", margin: 0 }, text: "" } },
        { text: { text: FOOTER, options: { x: 0.7, y: 7.02, w: 6, h: 0.3, fontSize: 10, color: C.accent5, margin: 0 } } },
      ],
      slideNumber: { x: 12.23, y: 7.02, w: 0.5, h: 0.3, fontSize: 10, color: C.accent5, align: "right" },
    });
    pres.defineSlideMaster({
      title: "ISI",
      background: { color: C.background2 },
      objects: [
        { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.66, w: 12.1, h: 0.72, fontSize: 32, bold: true, color: C.text1, valign: "top", align: "left", margin: 0 }, text: "" } },
        { text: { text: FOOTER, options: { x: 0.6, y: 7.02, w: 6, h: 0.3, fontSize: 10, color: C.text2, margin: 0 } } },
      ],
      slideNumber: { x: 12.23, y: 7.02, w: 0.5, h: 0.3, fontSize: 10, color: C.text2, align: "right" },
    });
  }

  slide(master: "SAMPUL" | "BAGIAN" | "ISI", section: string): Slide {
    this.slideCount++;
    return this.pres.addSlide({ masterName: master, sectionTitle: section });
  }

  section(title: string) {
    this.pres.addSection({ title });
  }

  rich(text: string, base: TextOptions = {}): TextRun[] {
    return parseBold(text).map((run) => ({ text: run.text, options: run.bold ? { ...base, bold: true } : { ...base } }));
  }

  text(slide: Slide, text: string | TextRun[], options: TextOptions) {
    slide.addText(text, { isTextBox: true, margin: 0, valign: "top", ...options });
  }

  kicker(slide: Slide, text: string) {
    this.text(slide, text.toUpperCase(), { x: 0.6, y: 0.36, w: 10, h: 0.28, fontSize: 11, bold: true, charSpacing: 2, color: this.C.accent1, objectName: "Penanda menu" });
  }

  shadow(): PptxGenJS.ShadowProps {
    return { type: "outer", color: "000000", opacity: 0.12, blur: 10, offset: 2, angle: 90 };
  }

  /** WebP → JPEG di folder sementara. Gambar yang lebih tinggi dari kotak dipotong dari `top` (piksel). */
  private async prepare(name: string, ratio: number | null, contain: boolean, top: number) {
    const src = path.join(GAMBAR, ...name.split("/")) + ".webp";
    if (!existsSync(src)) throw new Error(`Gambar tidak ada: docs/gambar/${name}.webp (jalankan npm run docs:screenshots atau perbaiki nama di scripts/docs-ppt.ts)`);
    const meta = await sharp(src).metadata();
    const w = meta.width ?? 0;
    let h = meta.height ?? 0;
    let pipeline = sharp(src);
    let tag = "full";
    if (!contain && ratio && (top > 0 || h / w > (1 / ratio) * 1.05)) {
      h = Math.min(Math.round(w / ratio), h - top);
      pipeline = pipeline.extract({ left: 0, top, width: w, height: h });
      tag = `${ratio.toFixed(2)}_${top}`;
    }
    const file = path.join(this.tmp, `${name.replace("/", "__")}_${tag}.jpg`);
    if (!existsSync(file)) await pipeline.flatten({ background: "#ffffff" }).jpeg({ quality: 84, mozjpeg: true }).toFile(file);
    return { file, w, h };
  }

  private alt(name: string): string {
    const alt = this.alts.get(name);
    if (!alt) this.problems.push(`docs/gambar/${name}.webp tidak dipakai di docs/panduan/, jadi tidak punya teks alternatif`);
    return alt ?? name;
  }

  /** Screenshot di kartu putih. */
  async shot(slide: Slide, name: string, box: Box, { contain = false, align = "center", top = 0 }: { contain?: boolean; align?: "center" | "left"; top?: number } = {}) {
    const image = await this.prepare(name, box.w / box.h, contain, top);
    const pad = 0.06;
    const scale = Math.min((box.w - 2 * pad) / image.w, (box.h - 2 * pad) / image.h);
    const w = image.w * scale, h = image.h * scale;
    const x = align === "left" ? box.x : box.x + (box.w - w - 2 * pad) / 2;
    slide.addShape(this.S.roundRect, { x, y: box.y, w: w + 2 * pad, h: h + 2 * pad, rectRadius: 0.08, fill: { color: this.C.background1 }, line: { color: this.C.accent4, width: 0.75 }, shadow: this.shadow(), objectName: "Bingkai " + name });
    slide.addImage({ path: image.file, x: x + pad, y: box.y + pad, w, h, altText: this.alt(name), objectName: "Gambar " + name });
  }

  /** Screenshot HP dalam bingkai hitam. Mengembalikan lebar bingkai. */
  async phone(slide: Slide, name: string, x: number, y: number, h: number): Promise<number> {
    const image = await this.prepare(name, null, true, 0);
    const pad = 0.07;
    const ih = h - 2 * pad, iw = (ih * image.w) / image.h;
    slide.addShape(this.S.roundRect, { x, y, w: iw + 2 * pad, h, rectRadius: 0.2, fill: { color: this.C.text1 }, line: { color: this.C.text1, width: 0.75 }, shadow: this.shadow(), objectName: "Bingkai HP " + name });
    slide.addImage({ path: image.file, x: x + pad, y: y + pad, w: iw, h: ih, altText: this.alt(name), objectName: "Gambar " + name });
    return iw + 2 * pad;
  }

  number(slide: Slide, n: number | string, x: number, y: number, { d = 0.34, fill = this.C.accent1 as string, color = this.C.background1 as string, size = 12 } = {}) {
    slide.addText(String(n), { shape: this.S.ellipse, x, y, w: d, h: d, fill: { color: fill }, color, fontSize: size, bold: true, align: "center", valign: "middle", margin: 0, objectName: "Nomor " + n });
  }

  /** Langkah bernomor. Mengembalikan y setelah langkah terakhir. */
  steps(slide: Slide, list: string[], { x = 0.6, y = 1.6, w = 4.85, size = 14, gap = 0.16, maxY = 6.85, start = 1 } = {}): number {
    let yy = y;
    list.forEach((step, i) => {
      const tw = w - 0.48;
      const h = estimateHeight(step, size, tw);
      this.number(slide, start + i, x, yy - 0.02);
      this.text(slide, this.rich(step), { x: x + 0.48, y: yy, w: tw, h, fontSize: size, color: this.C.text1, objectName: "Langkah " + (start + i) });
      yy += Math.max(h, 0.34) + gap;
    });
    if (yy - gap > maxY) this.problems.push(`langkah melewati batas slide: "${stripBold(list[0]).slice(0, 50)}…"`);
    return yy;
  }

  note(slide: Slide, text: string, box: Box, label = "Perlu diketahui: ") {
    const need = estimateHeight(label + text, 13, box.w - 0.3) + 0.2;
    if (need > box.h + 0.01) this.problems.push(`catatan terlalu panjang: "${stripBold(text).slice(0, 50)}…"`);
    const runs: TextRun[] = [{ text: label, options: { bold: true, color: this.C.accent1 } }, ...this.rich(text, { color: this.C.text1 })];
    slide.addText(runs, { shape: this.S.roundRect, rectRadius: 0.08, ...box, fill: { color: this.C.accent3 }, fontSize: 13, valign: "middle", margin: [6, 11, 6, 11], objectName: "Catatan" });
  }

  /** Slide standar: langkah di kiri, screenshot di kanan, catatan di bawah gambar. */
  async stepSlide(o: { section: string; menu: string; title: string; intro?: string; list: string[]; img: string; contain?: boolean; info?: string; notes?: string; size?: number }) {
    const s = this.slide("ISI", o.section);
    this.kicker(s, o.menu);
    s.addText(o.title, { placeholder: "title" });
    let y = 1.62;
    if (o.intro) {
      const h = estimateHeight(o.intro, 15, 4.85);
      this.text(s, this.rich(o.intro), { x: 0.6, y, w: 4.85, h, fontSize: 15, color: this.C.text2, objectName: "Pengantar" });
      y += h + 0.24;
    }
    this.steps(s, o.list, { y, size: o.size ?? 14 });
    await this.shot(s, o.img, { x: 5.85, y: 1.62, w: 6.88, h: 4.3 }, { contain: o.contain });
    if (o.info) this.note(s, o.info, { x: 5.85, y: 6.1, w: 6.88, h: 0.76 });
    if (o.notes) s.addNotes(o.notes);
  }

  async sectionSlide(o: { section: string; n: number; title: string; desc: string; img: string; contain?: boolean }) {
    this.section(o.section);
    const s = this.slide("BAGIAN", o.section);
    this.text(s, String(o.n).padStart(2, "0"), { x: 0.7, y: 1.75, w: 3, h: 1.1, fontSize: 66, bold: true, color: this.C.accent2, objectName: "Nomor bagian" });
    s.addText(o.title, { placeholder: "title" });
    this.text(s, o.desc, { x: 0.7, y: 4.4, w: 5.8, h: estimateHeight(o.desc, 16, 5.8), fontSize: 16, color: this.C.accent5, objectName: "Isi bagian" });
    await this.shot(s, o.img, { x: 7.15, y: 1.75, w: 5.58, h: 3.49 }, { contain: o.contain });
  }
}

// ---------- isi slide (mengikuti docs/panduan/) ----------
async function buildSlides(d: Deck) {
  const { C, S } = d;

  // Pembuka
  d.section("Pembuka");
  {
    const s = d.slide("SAMPUL", "Pembuka");
    d.text(s, "PANDUAN PENGGUNAAN", { x: 0.7, y: 1.25, w: 5.9, h: 0.35, fontSize: 13, bold: true, charSpacing: 3, color: C.accent2, objectName: "Label sampul" });
    s.addText("Galeri & Studio Karya", { placeholder: "title" });
    d.text(s, "Cara memakai Studio untuk merencanakan konten TikTok dan Instagram, menerbitkan karya ke Galeri, dan melayani pembeli.", { x: 0.7, y: 4.35, w: 5.7, h: 1.1, fontSize: 18, color: C.accent5, objectName: "Subjudul" });
    d.text(s, "Semua gambar memakai data contoh", { x: 0.7, y: 6.55, w: 5.9, h: 0.3, fontSize: 11, color: C.accent5, objectName: "Keterangan" });
    await d.shot(s, "mulai/beranda", { x: 6.95, y: 1.0, w: 5.8, h: 3.63 });
    await d.phone(s, "mulai/beranda-hp", 10.85, 3.05, 3.95);
  }
  {
    const s = d.slide("ISI", "Pembuka");
    d.kicker(s, "Gambaran umum");
    s.addText("Satu aplikasi, dua sisi", { placeholder: "title" });
    const cols = [
      { x: 0.6, img: "galeri/beranda", head: "Galeri · publik", path: "alamat /", body: "Etalase karya gambar dan patung clay untuk semua pengunjung, sekaligus toko karya orisinal: keranjang, checkout, dan pembayaran." },
      { x: 6.78, img: "mulai/beranda", head: "Studio · privat", path: "alamat /studio, wajib login", body: "Ruang kerja pemilik: rencana konten 2-3 post per minggu, metrik dan analitik, pengelolaan karya, toko, dan pesanan." },
    ];
    for (const c of cols) {
      await d.shot(s, c.img, { x: c.x, y: 1.62, w: 5.95, h: 3.72 });
      d.text(s, [{ text: c.head, options: { bold: true, color: C.text1 } }, { text: "   " + c.path, options: { color: C.accent1, fontSize: 13 } }], { x: c.x, y: 5.55, w: 5.95, h: 0.4, fontSize: 20, objectName: "Judul kolom" });
      d.text(s, c.body, { x: c.x, y: 6.0, w: 5.95, h: 0.85, fontSize: 14, color: C.text2, objectName: "Isi kolom" });
    }
    s.addNotes("Galeri dibuka siapa saja. Studio hanya untuk pemilik dan selalu meminta password serta kode 2FA. Perubahan di Studio (karya terbit, harga, profil) langsung tampil di Galeri.");
  }
  {
    const s = d.slide("ISI", "Pembuka");
    d.kicker(s, "Daftar isi");
    s.addText("Isi panduan", { placeholder: "title" });
    const items = [
      ["Mulai", "Masuk dengan 2FA, berkeliling, dan alur kerja mingguan"],
      ["Merencanakan konten", "Bank Ide, Pipeline, Kalender, Proyek & Seri"],
      ["Karya & Galeri", "Membuat karya, mengunggah foto, dan menerbitkan"],
      ["Postingan & data", "Metrik H+1/H+7, Analitik, Saran, Eksperimen, Review"],
      ["Asisten AI", "Tombol Bantu AI, Panduan AI, dan batas biaya"],
      ["Toko & Pesanan", "Menyiapkan toko dan memproses pesanan sampai dikirim"],
      ["Tampilan & Pengaturan", "Tema, pilar, jadwal, keamanan akun, dan ekspor data"],
      ["Sisi pembeli", "Katalog, checkout, dan halaman status pesanan"],
    ];
    items.forEach(([h, desc], i) => {
      const x = 0.6 + (i % 4) * 3.1, y = 1.7 + Math.floor(i / 4) * 2.62;
      s.addShape(S.roundRect, { x, y, w: 2.9, h: 2.38, rectRadius: 0.1, fill: { color: C.background1 }, line: { color: C.accent4, width: 0.75 }, objectName: "Kartu " + h });
      d.number(s, String(i + 1).padStart(2, "0"), x + 0.25, y + 0.25, { d: 0.5, fill: C.accent2, color: C.text1, size: 14 });
      d.text(s, h, { x: x + 0.25, y: y + 0.95, w: 2.45, h: 0.4, fontSize: 18, bold: true, color: C.text1, objectName: "Judul " + h });
      d.text(s, desc, { x: x + 0.25, y: y + 1.4, w: 2.45, h: 0.85, fontSize: 13, color: C.text2, objectName: "Isi " + h });
    });
  }

  // 1. Mulai
  const S1 = "1. Mulai";
  await d.sectionSlide({ section: S1, n: 1, title: "Mulai", desc: "Masuk pertama kali dengan verifikasi 2 langkah, mengenal menu di laptop dan HP, lalu ritme kerja satu minggu.", img: "mulai/masuk" });
  {
    const s = d.slide("ISI", S1);
    d.kicker(s, "Halaman /masuk");
    s.addText("Masuk pertama kali", { placeholder: "title" });
    const cols = [
      ["mulai/masuk", "Isi **Email** dan **Password**, lalu tekan **Lanjut**."],
      ["mulai/setup-2fa", "Pindai QR dengan aplikasi authenticator di HP, ketik 6 digit kode, tekan **Aktifkan**."],
      ["mulai/kode-pemulihan", "Simpan 10 kode pemulihan (**Salin** atau **Unduh .txt**), centang, lalu **Lanjut ke Studio**."],
    ];
    for (let i = 0; i < cols.length; i++) {
      const x = 0.6 + i * 4.1;
      await d.shot(s, cols[i][0], { x, y: 1.62, w: 3.9, h: 2.44 });
      d.number(s, i + 1, x, 4.35);
      d.text(s, d.rich(cols[i][1]), { x: x + 0.48, y: 4.37, w: 3.42, h: 1.0, fontSize: 14, color: C.text1, objectName: "Langkah " + (i + 1) });
    }
    d.note(s, "Email + Password, lalu kode 6 digit dari aplikasi di kolom **Kode 2FA**. HP hilang? Pakai salah satu kode pemulihan.", { x: 0.6, y: 5.85, w: 12.1, h: 0.75 }, "Masuk berikutnya: ");
    s.addNotes("Aplikasi authenticator: mis. Google Authenticator atau Microsoft Authenticator. Jika QR tidak bisa dipindai, ketik Kunci manual di bawah QR. Kode pemulihan sekali pakai; simpan di pengelola password atau cetak. Detail: docs/panduan/00-mulai.md");
  }
  {
    const s = d.slide("ISI", S1);
    d.kicker(s, "Studio");
    s.addText("Berkeliling di laptop dan HP", { placeholder: "title" });
    await d.shot(s, "mulai/beranda", { x: 0.6, y: 1.62, w: 7.1, h: 4.44 });
    const w1 = await d.phone(s, "mulai/beranda-hp", 8.2, 1.62, 4.44);
    await d.phone(s, "mulai/menu-hp", 8.2 + w1 + 0.45, 1.62, 4.44);
    d.text(s, d.rich("**Laptop:** menu samping di kiri dan tombol **+ Ide** yang selalu tersedia."), { x: 0.6, y: 6.25, w: 7.1, h: 0.6, fontSize: 14, color: C.text1, objectName: "Keterangan laptop" });
    d.text(s, d.rich("**HP:** menu bawah. **Lainnya** membuka semua menu dan **Mode gelap**."), { x: 8.2, y: 6.25, w: 4.55, h: 0.6, fontSize: 14, color: C.text1, objectName: "Keterangan HP" });
    s.addNotes("Pasang Studio di HP: Android (Chrome) menu titik tiga lalu Tambahkan ke layar utama; iPhone (Safari) tombol bagikan lalu Tambahkan ke Layar Utama. Tekan lama ikon Studio untuk pintasan ke Bank Ide.");
  }
  await d.stepSlide({
    section: S1, menu: "Semua halaman Studio", title: "Catat ide kapan saja",
    intro: "Tombol **+ Ide** ada di setiap halaman, jadi ide tidak perlu ditunda.",
    list: ["Tekan **+ Ide** (di HP: tombol bulat **+** di kanan bawah).", "Ketik **Judul**. Hanya judul yang wajib.", "Jika sempat, pilih **Pilar** dan **Medium**: **Gambar**, **Clay**, atau **Campuran**.", "Tekan **Simpan ide**. Ide masuk **Bank Ide** dengan status **Baru**."],
    img: "mulai/ide-cepat",
    info: "Ide tetap bisa dicatat saat offline di HP. Ide terkirim otomatis begitu sinyal kembali.",
    notes: "Detail: docs/panduan/00-mulai.md bagian Mencatat ide dengan + Ide.",
  });
  {
    const s = d.slide("ISI", S1);
    d.kicker(s, "Alur kerja");
    s.addText("Dari ide sampai metrik", { placeholder: "title" });
    const flow = [
      ["Catat ide", "+ Ide"], ["Nilai ide", "Bank Ide: Potensi, Effort"], ["Jadikan Konten", "Masuk Pipeline"], ["Rencanakan", "Hook, script, shot list"], ["Produksi & edit", "Checklist di Pipeline"],
      ["Siap Posting", "Caption dan hashtag"], ["Jadwalkan", "Kalender, slot 19.00"], ["Posting", "Manual, lalu tandai Posted"], ["Isi metrik", "H+1 dan H+7"], ["Baca hasil", "Analitik dan Review"],
    ];
    flow.forEach(([h, desc], i) => {
      const col = i % 5, row = Math.floor(i / 5);
      const x = 0.6 + col * 2.48, y = 1.75 + row * 2.45;
      s.addShape(S.roundRect, { x, y, w: 2.18, h: 2.0, rectRadius: 0.1, fill: { color: row === 0 ? C.background1 : C.accent3 }, line: { color: C.accent4, width: 0.75 }, objectName: "Tahap " + h });
      d.number(s, i + 1, x + 0.22, y + 0.22, { d: 0.42, size: 14 });
      d.text(s, h, { x: x + 0.22, y: y + 0.82, w: 1.8, h: 0.4, fontSize: 17, bold: true, color: C.text1, objectName: "Judul tahap " + (i + 1) });
      d.text(s, desc, { x: x + 0.22, y: y + 1.24, w: 1.8, h: 0.66, fontSize: 13, color: C.text2, objectName: "Isi tahap " + (i + 1) });
      if (col < 4) d.text(s, "›", { x: x + 2.2, y: y + 0.75, w: 0.26, h: 0.5, fontSize: 26, bold: true, color: C.accent1, align: "center", objectName: "Panah" });
    });
    d.text(s, d.rich("Studio **tidak memposting otomatis**. Kamu memposting di TikTok/Instagram, lalu menempel link post di Studio."), { x: 0.6, y: 6.5, w: 12.1, h: 0.36, fontSize: 14, color: C.text2, objectName: "Catatan alur" });
    s.addNotes("Baris atas: tahap persiapan. Baris bawah: tahap tayang dan evaluasi. Detail: docs/panduan/01-alur-mingguan.md.");
  }
  {
    const s = d.slide("ISI", S1);
    d.kicker(s, "Ritme bawaan, bisa diubah di Pengaturan");
    s.addText("Satu minggu di Studio", { placeholder: "title" });
    const kinds = {
      post: { fill: C.accent1, color: C.background1 },
      edit: { fill: C.accent3, color: C.text1 },
      rekam: { fill: C.accent2, color: C.text1 },
      review: { fill: C.text1, color: C.background1 },
    } as const;
    const days: [string, [keyof typeof kinds, string][]][] = [
      ["Senin", [["edit", "Editing malam"]]],
      ["Selasa", [["post", "Posting 19.00"]]],
      ["Rabu", [["edit", "Editing malam"]]],
      ["Kamis", [["post", "Posting 19.00"]]],
      ["Jumat", []],
      ["Sabtu", [["rekam", "Rekam batch"], ["post", "Posting 19.00"]]],
      ["Minggu", [["rekam", "Rekam batch"], ["review", "Review Mingguan"]]],
    ];
    days.forEach(([day, acts], i) => {
      const x = 0.6 + i * 1.74;
      s.addShape(S.roundRect, { x, y: 1.75, w: 1.6, h: 3.6, rectRadius: 0.1, fill: { color: C.background1 }, line: { color: C.accent4, width: 0.75 }, objectName: "Hari " + day });
      d.text(s, day, { x: x + 0.15, y: 1.92, w: 1.3, h: 0.4, fontSize: 17, bold: true, color: C.text1, objectName: "Nama hari " + day });
      acts.forEach(([kind, label], j) => {
        s.addText(label, { shape: S.roundRect, rectRadius: 0.08, x: x + 0.12, y: 2.5 + j * 0.95, w: 1.36, h: 0.78, fill: { color: kinds[kind].fill }, color: kinds[kind].color, fontSize: 13, bold: true, align: "center", valign: "middle", margin: 4, objectName: "Kegiatan " + label });
      });
    });
    d.note(s, "catat ide dengan **+ Ide**. Isi metrik **H+1** sehari dan **H+7** seminggu setelah posting; Beranda mengingatkan saat waktunya tiba.", { x: 0.6, y: 5.65, w: 12.1, h: 0.75 }, "Setiap hari: ");
    s.addNotes("Slot posting bawaan: Selasa, Kamis, Sabtu pukul 19.00 WIB, target 3 post per minggu. Minggu di Studio selalu Senin sampai Minggu WIB. Ubah di Pengaturan > Jadwal.");
  }

  // 2. Merencanakan konten
  const S2 = "2. Merencanakan konten";
  await d.sectionSlide({ section: S2, n: 2, title: "Merencanakan konten", desc: "Bank Ide menampung semua ide. Ide terbaik menjadi konten di Pipeline, dijadwalkan di Kalender, dan bisa dikelompokkan per proyek.", img: "kalender/bulan" });
  await d.stepSlide({
    section: S2, menu: "Studio › Bank Ide", title: "Bank Ide: pilih ide terbaik",
    list: ["Ketik judul di kolom ide cepat, lalu tekan Enter.", "Untuk menilai ide, tekan **Form lengkap**: isi **Potensi** dan **Effort** (1-5).", "Di tab **Baru**, ganti urutan menjadi **Skor gabungan**. Ide terbaik tampil paling atas.", "Tekan **Jadikan Konten**. Ide masuk Pipeline di kolom **Perencanaan**."],
    img: "ide/bank-ide",
    info: "Ide yang belum dipakai bisa diarsipkan lewat **⋮**. **Hapus** hanya ada untuk ide yang belum dijadikan konten.",
    notes: "Potensi 1 = kecil, 5 = berpotensi besar. Effort 1 = ringan, 5 = berat. Format dan tipe hook boleh dipilih saat Jadikan Konten atau nanti. Detail: docs/panduan/02-bank-ide.md",
  });
  await d.stepSlide({
    section: S2, menu: "Studio › Pipeline", title: "Pipeline: geser konten per tahap",
    intro: "Kolom: **Perencanaan**, **Produksi**, **Editing**, **Siap Posting**, lalu **Posted**.",
    list: ["Tekan **Konten baru**, isi **Judul** dan **Pilar**, lalu **Buat & buka detail**.", "Seret kartu ke kolom berikutnya. Di HP: tekan ikon **⇄** di kartu, pilih **Pindah ke…**.", "Perhatikan penanda **Macet** (lebih dari 7 hari di tahap yang sama) dan **Lewat jadwal**."],
    img: "pipeline/kanban",
    info: "**Format** dan **Tipe hook** wajib terisi sebelum konten bisa pindah ke **Siap Posting**.",
    notes: "Konten macet juga tampil di Beranda. Lanjutkan ke tahap berikutnya atau hapus kontennya jika batal. Detail: docs/panduan/03-pipeline.md",
  });
  await d.stepSlide({
    section: S2, menu: "Pipeline › detail konten", title: "Isi detail dan checklist konten",
    list: ["Tekan kartu untuk membuka detail.", "Isi **Format**, **Tipe hook**, **Teks hook (3 detik pertama)**, **Script / storyboard**, dan **Shot list**.", "**Bantu AI** di samping kolom bisa membuatkan draf.", "Tekan **Simpan perubahan**.", "Centang **Checklist** di kanan saat item beres: hook, subtitle, cover, CTA, caption, hashtag, audio."],
    img: "pipeline/detail-konten",
    info: "Item checklist bawaan diatur di **Pengaturan › Checklist**. Item khusus bisa ditambah per konten.",
    notes: "Jika konten bagian dari proyek, pilih Proyek dan isi Part seri. Detail: docs/panduan/03-pipeline.md",
  });
  await d.stepSlide({
    section: S2, menu: "Pipeline › detail konten › Versi platform", title: "Versi TikTok, Instagram, lalu Posted",
    list: ["Di **Versi platform**, tekan **Versi TikTok** atau **Versi Instagram**.", "Pilih **Tipe post**, isi **Jadwal (WIB)**, **Caption**, dan **Hashtag**, lalu simpan versinya.", "Setelah posting, pindahkan konten ke **Posted**.", "Centang platformnya, tempel **Link post**, isi **Waktu posting (WIB)**, lalu **Simpan & pindah**."],
    img: "pipeline/versi-platform",
    info: "Satu konten punya maksimal satu post per platform. Link dan waktu posting dipakai untuk pengingat metrik.",
    notes: "Tombol Bantu AI di samping Caption membuat draf caption dan hashtag. Detail: docs/panduan/03-pipeline.md bagian Tandai konten sudah diposting.",
  });
  await d.stepSlide({
    section: S2, menu: "Studio › Kalender", title: "Kalender: jadwalkan ke slot kosong",
    list: ["Pilih tampilan **Minggu** atau **Bulan**; pindah dengan **‹ ›** dan **Hari ini**.", "Di panel **Siap Posting**, tekan **Jadwalkan** pada kartu konten.", "Pilih **Slot kosong** terdekat, atau **Tanggal & jam lain**.", "Centang **TikTok** dan/atau **Instagram**, lalu tekan **Jadwalkan**."],
    img: "kalender/minggu",
    info: "Ubah atau batalkan jadwal: tekan kotak post di kalender, lalu ubah **Jadwal (WIB)** di **Versi platform**.",
    notes: "Slot posting diatur di Pengaturan > Jadwal. Detail: docs/panduan/04-kalender.md",
  });
  await d.stepSlide({
    section: S2, menu: "Studio › Proyek & Seri", title: "Proyek dan seri konten",
    list: ["Tekan **Proyek baru**, isi **Judul**, **Medium**, **Tahap**, lalu **Buat proyek**.", "Di **Foto progres**, tekan **Tambah foto** untuk mendokumentasikan proses.", "Tekan **Buat Seri**, isi jumlah part dan judul dasar: Studio membuat konten Part 1, Part 2, dan seterusnya.", "Proyek selesai? Tekan **Jadikan Karya** untuk membuat karya Draft."],
    img: "proyek/detail",
    info: "**Ide dari proyek** meminta Asisten AI mengusulkan ide konten dari catatan dan foto proyek.",
    notes: "Tahap proyek: Rencana, Berjalan, Selesai, Ditunda. Saat Jadikan Karya, centang foto progres yang ikut disalin sebagai foto proses karya. Detail: docs/panduan/05-proyek-seri.md",
  });

  // 3. Karya & Galeri
  const S3 = "3. Karya & Galeri";
  await d.sectionSlide({ section: S3, n: 3, title: "Karya & Galeri", desc: "Setiap karya dibuat sebagai Draft di Studio, dilengkapi foto dan cerita, lalu diterbitkan supaya tampil di Galeri.", img: "karya/pratinjau" });
  await d.stepSlide({
    section: S3, menu: "Studio › Karya", title: "Buat karya dan unggah foto",
    list: ["Tekan **Karya baru**, isi **Judul**, lalu **Buat draft**. Detail karya langsung terbuka.", "Di kartu **Foto**, tekan **Unggah foto karya** (karya jadi) atau **Unggah foto proses**.", "Isi teks alternatif setiap foto, mis. \"Naga biru dari clay, tampak depan\".", "Tekan ikon bintang untuk memilih **Cover**. Seret untuk mengurutkan."],
    img: "karya/daftar",
    info: "Foto JPG, PNG, atau WebP maks. 15 MB. Studio menghapus data lokasi (EXIF) dari setiap foto.",
    notes: "Daftar karya bisa disaring menurut Publikasi, Medium, dan Ketersediaan. Detail: docs/panduan/06-karya-galeri.md",
  });
  await d.stepSlide({
    section: S3, menu: "Karya › detail karya", title: "Lengkapi detail lalu terbitkan",
    list: ["Isi **Ringkasan satu kalimat**, **Cerita / deskripsi**, **Medium**, **Tahun selesai**, ukuran, dan bahan.", "Pilih **Ketersediaan** dan isi **Harga (Rupiah)**. Matikan **Tampilkan harga di Galeri** untuk \"Harga atas permintaan\".", "Tekan **Simpan perubahan**, lalu **Pratinjau** untuk melihat tampilan Galeri.", "Lengkapi syarat di panel **Publikasi**, lalu tekan **Terbitkan**."],
    img: "karya/detail", size: 13.5,
    info: "Nyalakan **Unggulan** supaya karya tampil di Beranda Galeri (maks. 8 karya).",
    notes: "Ketersediaan: Koleksi pribadi (tidak dijual), Tersedia, Dipesan, Terjual. Panel Publikasi hanya membaca data tersimpan, jadi simpan dulu sebelum menerbitkan. Video proses dipilih dari konten yang sudah Posted.",
  });

  // 4. Postingan & data
  const S4 = "4. Postingan & data";
  await d.sectionSlide({ section: S4, n: 4, title: "Postingan & data", desc: "Angka dari TikTok dan Instagram dicatat H+1 dan H+7, lalu Studio menghitung skor, pola yang berhasil, saran, dan ringkasan mingguan.", img: "analitik/ringkasan" });
  await d.stepSlide({
    section: S4, menu: "Studio › Postingan", title: "Isi metrik H+1 dan H+7",
    list: ["Tekan **Isi H+1** atau **Isi H+7** di baris post (juga ada di Beranda). Tombol hitam berarti sudah waktunya.", "Buka analytics post itu di aplikasi TikTok atau Instagram.", "Isi **Views** (TikTok) atau **Reach** (Instagram), **Likes**, **Komentar**, **Shares**, **Saves**, dan **Followers dari post**.", "Periksa **ER**, lalu tekan **Simpan**."],
    img: "postingan/isi-metrik",
    info: "Angka boleh ditulis seperti di aplikasi: **12,3K**, **1,2rb**, atau **1,2jt**. Di HP ada tombol akhiran K dan jt.",
    notes: "Metrik hanya dibandingkan dalam platform yang sama: views TikTok tidak pernah dicampur dengan reach Instagram. Detail: docs/panduan/07-postingan-metrik.md",
  });
  await d.stepSlide({
    section: S4, menu: "Postingan › detail post", title: "Baca hasil satu post",
    list: ["Tekan judul post di daftar Postingan.", "Baca **Angka terhitung**: ER, save rate, share rate, follow rate, skor, dan skor relatif.", "Lihat **Dibanding median post sebelumnya** untuk tahu post ini di atas atau di bawah biasanya.", "Tekan **Kenapa?** untuk penjelasan dari Asisten AI."],
    img: "postingan/detail",
    info: "Catat followers seminggu sekali lewat **Snapshot followers** supaya grafik pertumbuhan terisi.",
    notes: "Skor relatif 2,0x berarti skor post dua kali median post sebelumnya di platform yang sama. Snapshot followers: kolom kosong berarti tidak dicatat, bukan 0.",
  });
  await d.stepSlide({
    section: S4, menu: "Studio › Analitik", title: "Analitik: cari pola yang berhasil",
    list: ["Pilih **TikTok** atau **Instagram**, lalu periode **7**, **30**, atau **90 hari**.", "Baca kartu angka: total post, rata-rata ER, followers bertambah, dan post per minggu.", "Di **Median skor per grup**, batang terpanjang = pilar, format, hook, hari, atau jam terbaik.", "Bandingkan **Top 5** dan **Bottom 5** untuk mencari kesamaan."],
    img: "analitik/median-skor",
    info: "Kelompok dengan kurang dari 3 post tampil pucat dengan label \"data belum cukup\" dan belum bisa disimpulkan.",
    notes: "Tekan Lihat tabel untuk melihat angka di balik grafik. Detail: docs/panduan/08-analitik.md",
  });
  await d.stepSlide({
    section: S4, menu: "Studio › Beranda", title: "Saran dari data",
    intro: "Studio membaca data post dan pipeline, lalu menampilkan maksimal 3 saran di Beranda.",
    list: ["Baca judul dan penjelasannya. Setiap saran menyebut angka dan jumlah post yang jadi dasarnya.", "Tekan tombol aksi di kartu, mis. ke Bank Ide, Pipeline, atau Kalender.", "Saran tidak relevan? Tekan **Sembunyikan 7 hari**."],
    img: "saran/kartu-saran", contain: true,
    info: "Saran hanya muncul jika kelompoknya punya minimal 3 post, jadi angka tidak diambil dari kebetulan.",
    notes: "Tekan Lihat semua (N) untuk melihat semua saran. Detail: docs/panduan/09-saran-eksperimen-review.md",
  });
  await d.stepSlide({
    section: S4, menu: "Studio › Eksperimen", title: "Eksperimen A/B",
    list: ["Tekan **Eksperimen baru**, tulis **Hipotesis**, pilih **Platform** dan **Variabel yang diuji**.", "Isi **Varian A (pembanding)** dan **Varian B (yang diuji)**, pilih **Metrik penentu**.", "Di detail eksperimen, tekan **Tambah post** pada setiap varian.", "Setelah setiap varian punya minimal 2 post dengan H+7, pilih **Hasil** dan **Simpan kesimpulan**."],
    img: "eksperimen/detail",
    info: "Studio memberi **Usulan otomatis**: Terbukti, Tidak terbukti, atau Belum jelas. Keputusan akhir tetap di tanganmu.",
    notes: "Variabel: Hook, Format, Jam posting, Durasi, Cover, Lainnya. Satu eksperimen = satu platform.",
  });
  await d.stepSlide({
    section: S4, menu: "Studio › Review Mingguan", title: "Review Mingguan setiap Minggu malam",
    list: ["Buka dari kartu **Saatnya review mingguan** di Beranda (mulai Minggu 18.00).", "Baca **Ringkasan otomatis**: post vs target, post terbaik, dan metrik per platform.", "Jawab **Refleksi**. **Draf ringkasan** meminta AI membuat draf dari angka minggu itu.", "Tulis **Fokus minggu depan**, pilih 2-3 konten, tekan **Jadwalkan**, lalu **Simpan review**."],
    img: "review/halaman",
    info: "Senin-Selasa, review yang belum diisi muncul sebagai **Review minggu lalu belum diisi**.",
    notes: "Tiga pertanyaan refleksi: Apa yang berhasil? Apa yang diulang? Apa yang dihentikan? Jadwal dari review langsung tersimpan ke Kalender.",
  });

  // 5. Asisten AI
  const S5 = "5. Asisten AI";
  await d.sectionSlide({ section: S5, n: 5, title: "Asisten AI", desc: "Tombol Bantu AI membuat draf hook, script, caption, hashtag, ide, dan teks karya. Hasilnya hanya draf di form; kamu yang memilih dan menyimpan.", img: "ide/form-lengkap", contain: true });
  await d.stepSlide({
    section: S5, menu: "Tombol Bantu AI di form", title: "Pakai Bantu AI",
    list: ["Tekan **Bantu AI** di samping kolom, mis. **Teks hook**.", "Jika perlu, tulis instruksi tambahan (mis. \"lebih santai\"), lalu tekan **Buat**.", "Tekan **Pakai** pada opsi yang cocok. Isinya masuk ke kolom form.", "Belum cocok? Ubah instruksi, tekan **Buat ulang**. Sunting, lalu simpan form seperti biasa."],
    img: "ai/panel",
    info: "AI tidak pernah menyimpan, menerbitkan, atau memposting sendiri. Angka analisis selalu dihitung Studio, bukan AI.",
    notes: "Tombol AI ada di: Bank Ide (Kembangkan ide), Proyek (Ide dari proyek), detail konten (hook, script, shot list, caption + hashtag), detail karya (teks dari foto), detail post (Kenapa?), Review (Draf ringkasan). Detail: docs/panduan/10-asisten-ai.md",
  });
  await d.stepSlide({
    section: S5, menu: "Pengaturan › Panduan AI", title: "Panduan AI dan batas biaya",
    list: ["Isi **Gaya bahasa**: nada, campuran bahasa Inggris, emoji, panjang caption, sapaan, CTA.", "Tambahkan **Contoh terbaik**, **Fakta kreator dan karya**, hashtag per pilar, dan kata yang dihindari.", "Tekan **Simpan panduan**.", "Di **Pengaturan teknis**, atur **Batas biaya per bulan** dan **Batas panggilan per hari**, lalu pantau **Pemakaian bulan ini**."],
    img: "ai/panduan",
    info: "Setiap panggilan AI berbayar dan dicatat. Panggilan ditolak begitu batas tercapai.",
    notes: "AI tidak boleh mengarang fakta di luar Fakta kreator dan karya. Kunci API dipasang pengelola di server, bukan dari Studio.",
  });

  // 6. Toko & Pesanan
  const S6 = "6. Toko & Pesanan";
  await d.sectionSlide({ section: S6, n: 6, title: "Toko & Pesanan", desc: "Pembeli membayar lewat Midtrans tanpa perlu akun. Kamu memproses pesanan di Studio sampai karya diterima pembeli.", img: "pesanan/daftar" });
  {
    const s = d.slide("ISI", S6);
    d.kicker(s, "Studio › Pesanan");
    s.addText("Perjalanan satu pesanan", { placeholder: "title" });
    const flow = [
      ["Menunggu pembayaran", "Karya **Dipesan**. Tunggu, atau **Batalkan** jika diminta."],
      ["Dibayar", "Karya **Terjual**. Kamu menerima email. Tekan **Proses**."],
      ["Diproses", "Karya dikemas. Tekan **Kirim** setelah diserahkan ke kurir."],
      ["Dikirim", "Kurir dan nomor resi terkirim ke pembeli lewat email."],
      ["Selesai", "Tekan **Selesai** setelah paket diterima."],
    ];
    flow.forEach(([h, desc], i) => {
      const x = 0.6 + i * 2.48;
      const last = i === flow.length - 1;
      s.addText(h, { shape: S.roundRect, rectRadius: 0.1, x, y: 1.75, w: 2.18, h: 0.85, fill: { color: last ? C.accent2 : C.accent1 }, color: last ? C.text1 : C.background1, fontSize: 15, bold: true, align: "center", valign: "middle", margin: 4, objectName: "Status " + h });
      if (!last) d.text(s, "›", { x: x + 2.2, y: 1.9, w: 0.26, h: 0.5, fontSize: 26, bold: true, color: C.accent1, align: "center", objectName: "Panah" });
      d.text(s, d.rich(desc), { x, y: 2.8, w: 2.18, h: 1.2, fontSize: 13, color: C.text1, objectName: "Arti " + h });
    });
    d.text(s, "Status akhir lain", { x: 0.6, y: 4.3, w: 6, h: 0.4, fontSize: 18, bold: true, color: C.text1, objectName: "Judul status lain" });
    const ends = [
      ["Kedaluwarsa", "Batas waktu bayar lewat. Karya kembali **Tersedia**."],
      ["Dibatalkan", "Dibatalkan sebelum dibayar. Karya kembali **Tersedia**."],
      ["Dana dikembalikan", "Refund sudah dilakukan. Status final."],
    ];
    ends.forEach(([h, desc], i) => {
      const x = 0.6 + i * 4.1;
      s.addShape(S.roundRect, { x, y: 4.8, w: 3.9, h: 1.15, rectRadius: 0.1, fill: { color: C.background1 }, line: { color: C.accent4, width: 0.75 }, objectName: "Kartu " + h });
      d.text(s, h, { x: x + 0.2, y: 4.93, w: 3.5, h: 0.35, fontSize: 15, bold: true, color: C.text1, objectName: "Status " + h });
      d.text(s, d.rich(desc), { x: x + 0.2, y: 5.3, w: 3.5, h: 0.6, fontSize: 13, color: C.text2, objectName: "Arti " + h });
    });
    d.note(s, "muncul jika pembayaran masuk setelah pesanan Kedaluwarsa atau Dibatalkan dan karyanya sudah tidak tersedia. Kembalikan dananya lewat Midtrans.", { x: 0.6, y: 6.12, w: 12.1, h: 0.72 }, "Perlu refund: ");
    s.addNotes("Dua klik atau notifikasi ganda hanya menghasilkan satu perubahan status dan satu email. Detail: docs/panduan/12-toko-pesanan.md");
  }
  await d.stepSlide({
    section: S6, menu: "Pengaturan › Toko", title: "Siapkan toko sebelum dibuka",
    list: ["Lengkapi **Kota** dan kontak di tab **Profil publik**. Penanda halaman hukum lain diisi pengelola.", "Di **Zona ongkir**, tekan **Zona**: isi nama, tarif per pesanan, dan centang provinsinya.", "Pastikan **Status konfigurasi** (pembayaran, email) tertulis siap.", "Isi **Batas waktu bayar (menit)**, nyalakan **Toko aktif**, lalu **Simpan**."],
    img: "toko/pengaturan",
    info: "Selama halaman hukum masih berisi penanda **[ISI: …]**, toko tidak bisa diaktifkan.",
    notes: "Tarif ongkir 0 berarti gratis ongkir. Status konfigurasi diatur pengelola lewat server, bukan dari Studio.",
  });
  await d.stepSlide({
    section: S6, menu: "Studio › Pesanan", title: "Proses pesanan sampai dikirim",
    list: ["Pesanan dibayar: kamu menerima email dan Beranda menampilkan **Pesanan perlu diproses**.", "Buka **Pesanan**, filter **Perlu diproses**, lalu buka pesanannya.", "Tekan **Proses** saat mulai mengemas. **Salin alamat** untuk aplikasi kurir.", "Tekan **Kirim**, isi **Kurir** dan **Nomor resi**, lalu **Tandai dikirim**.", "Setelah paket diterima, tekan **Selesai**."],
    img: "pesanan/detail", size: 13.5,
    info: "Data pembeli hanya tampil di Studio. Halaman status pembeli hanya memuat nama, kota, dan provinsi.",
    notes: "Linimasa di detail pesanan mencatat setiap perubahan status dan email. Email gagal terkirim bisa dikirim ulang dengan tombol Kirim ulang email.",
  });
  await d.stepSlide({
    section: S6, menu: "Pesanan › detail pesanan", title: "Refund dan pesanan belum dibayar",
    list: ["Lakukan refund di dashboard Midtrans dan kabari pembeli.", "Di detail pesanan, tekan **Tandai dikembalikan dananya** (atau **Tandai dana sudah dikembalikan** jika ada penanda **Perlu refund**).", "Isi catatan, lalu tekan **Tandai dikembalikan**.", "Pembeli bilang sudah bayar tapi status belum berubah? Tekan **Cek status pembayaran**."],
    img: "pesanan/perlu-refund",
    info: "Setelah refund, karya tetap **Terjual**. Ubah **Ketersediaan** di menu Karya jika karya dijual lagi.",
    notes: "Pesanan Menunggu pembayaran bisa dibatalkan dengan Batalkan lalu Batalkan pesanan; karya kembali Tersedia.",
  });
  await d.stepSlide({
    section: S6, menu: "Galeri + Studio, mode uji", title: "Uji toko sendiri sebelum buka",
    list: ["Siapkan karya **Uji toko** berharga kecil, **Tersedia**, lalu **Terbitkan**.", "Di Galeri, tekan **Beli** dan isi checkout dengan data milikmu sendiri.", "Di halaman bayar tiruan, tekan **Bayar (berhasil)**.", "Di Studio, proses pesanan sampai **Tandai dikirim**.", "Tutup dengan **Tandai dikembalikan**, lalu **Arsipkan** karya uji."],
    img: "galeri/bayar-uji", size: 13.5,
    info: "Halaman bayar tiruan hanya ada di mode uji lokal. Di server publik, uji memakai Midtrans Sandbox.",
    notes: "Jangan pernah memakai kunci Midtrans production atau uang sungguhan saat menguji. Karya terjual tidak bisa dihapus, jadi karya uji diarsipkan. Detail: docs/panduan/12-toko-pesanan.md bagian Uji pesanan sendiri.",
  });

  // 7. Tampilan & Pengaturan
  const S7 = "7. Tampilan & Pengaturan";
  await d.sectionSlide({ section: S7, n: 7, title: "Tampilan & Pengaturan", desc: "Atur warna, font, dan animasi Galeri dan Studio, lalu sesuaikan pilar, jadwal, skor, profil publik, keamanan akun, dan cadangan data.", img: "tampilan/warna" });
  await d.stepSlide({
    section: S7, menu: "Studio › Tampilan", title: "Ubah tampilan tanpa kode",
    list: ["Di **Mode & preset**, pilih mode default pengunjung dan preset **Monokrom** atau **Bento**.", "Ubah **Warna**, **Tipografi**, **Bentuk**, atau **Animasi**.", "Cek pratinjau di **Terang**/**Gelap** dan **Desktop**/HP.", "Tekan **Simpan** di bilah atas, atau **Batalkan**."],
    img: "tampilan/menu",
    info: "Penanda kontras **Kurang** berarti teks sulit dibaca. **Reset ke tampilan awal** ada di bawah menu.",
    notes: "Animasi diatur terpisah untuk Galeri dan Studio: Mati, Halus, atau Penuh. Pengunjung yang memilih kurangi gerakan di perangkatnya selalu melihat versi tanpa animasi. Detail: docs/panduan/11-tampilan.md",
  });
  {
    const s = d.slide("ISI", S7);
    d.kicker(s, "Studio › Pengaturan");
    s.addText("Tab-tab Pengaturan", { placeholder: "title" });
    const tabs = [
      ["pengaturan/pilar", "Pilar", "Tema konten, warna, dan porsi target"],
      ["pengaturan/format-hook", "Format & Hook", "Daftar format dan tipe hook"],
      ["pengaturan/checklist", "Checklist", "Item checklist bawaan setiap konten"],
      ["pengaturan/jadwal", "Jadwal", "Target post, slot posting, target 3 bulan"],
      ["pengaturan/skor", "Skor", "Bobot likes, komentar, shares, saves"],
      ["pengaturan/profil", "Profil publik", "Nama situs, bio, kota, kontak"],
    ];
    for (let i = 0; i < tabs.length; i++) {
      const [img, h, desc] = tabs[i];
      const x = 0.6 + (i % 3) * 4.1, y = 1.6 + Math.floor(i / 3) * 2.68;
      await d.shot(s, img, { x, y, w: 3.9, h: 1.85 }, { align: "left", top: 150 });
      d.text(s, [{ text: h + "  ", options: { bold: true, color: C.text1 } }, { text: desc, options: { color: C.text2 } }], { x, y: y + 1.98, w: 3.9, h: 0.5, fontSize: 13, objectName: "Tab " + h });
    }
    s.addNotes("Pilar, format, dan tipe hook yang sudah dipakai tidak dihapus, hanya dinonaktifkan. Bobot skor bawaan: Likes 1, Komentar 2, Shares 3, Saves 3, Follows 5. Detail: docs/panduan/13-pengaturan-ekspor.md");
  }
  {
    const s = d.slide("ISI", S7);
    d.kicker(s, "Pengaturan › Akun & keamanan, Ekspor");
    s.addText("Amankan akun dan cadangkan data", { placeholder: "title" });
    const cols: [string, string[]][] = [
      ["pengaturan/keamanan", ["Ganti password (min. 12 karakter); sesi lain otomatis keluar.", "Sisa kode pemulihan sedikit? Tekan **Buat ulang kode**.", "Di **Sesi aktif**, **Cabut** perangkat yang tidak dikenal."]],
      ["pengaturan/ekspor", ["Pilih file CSV: Bank Ide, Konten, Post + metrik, Snapshot followers, atau Karya.", "Tekan **Unduh**.", "Untuk cadangan lengkap, unduh **Semua data (JSON)**."]],
    ];
    for (let i = 0; i < cols.length; i++) {
      const x = 0.6 + i * 6.18;
      await d.shot(s, cols[i][0], { x, y: 1.6, w: 5.92, h: 3.2 }, { align: "left" });
      d.steps(s, cols[i][1], { x, y: 5.05, w: 5.92, size: 13, gap: 0.12 });
    }
  }

  // 8. Sisi pembeli
  const S8 = "8. Sisi pembeli";
  await d.sectionSlide({ section: S8, n: 8, title: "Sisi pembeli", desc: "Yang dilihat pengunjung di Galeri: mencari karya, membeli tanpa akun, dan memantau pesanan lewat tautan.", img: "galeri/tentang" });
  {
    const s = d.slide("ISI", S8);
    d.kicker(s, "Galeri › Karya");
    s.addText("Cari karya dan lihat detailnya", { placeholder: "title" });
    const cols: [string, string[]][] = [
      ["galeri/katalog", ["Tekan **Karya** di header, ketik di **Cari judul…**.", "Saring medium, status, tahun; pilih **Urutkan**."]],
      ["galeri/detail-karya", ["Geser foto, baca harga, ukuran, dan cerita.", "Tekan **Beli**, **Tambah ke keranjang**, atau **Tanya karya ini**."]],
    ];
    for (let i = 0; i < cols.length; i++) {
      const x = 0.6 + i * 6.18;
      await d.shot(s, cols[i][0], { x, y: 1.6, w: 5.92, h: 3.7 }, { align: "left" });
      d.steps(s, cols[i][1], { x, y: 5.55, w: 5.92, size: 14, gap: 0.14, start: i * 2 + 1 });
    }
    s.addNotes("Tanya karya ini membuka WhatsApp atau email pemilik dengan pesan berisi judul karya. Detail: docs/panduan/14-galeri-dan-pembeli.md");
  }
  {
    const s = d.slide("ISI", S8);
    d.kicker(s, "Galeri › Keranjang › Checkout");
    s.addText("Checkout tanpa akun", { placeholder: "title" });
    d.steps(s, ["Buka keranjang, tekan **Lanjut ke checkout**.", "Isi **Kontak**: nama, email, WhatsApp.", "Isi **Alamat pengiriman**. Ongkir langsung tampil setelah memilih provinsi.", "Centang persetujuan, tekan **Lanjut ke pembayaran**.", "Bayar di Midtrans: virtual account, QRIS, e-wallet, atau kartu."], { y: 1.62, w: 4.55 });
    await d.shot(s, "galeri/checkout", { x: 5.4, y: 1.62, w: 5.0, h: 4.6 }, { align: "left" });
    await d.phone(s, "galeri/checkout-hp", 10.65, 1.62, 4.6);
    s.addNotes("Harga, ongkir, dan total selalu dihitung ulang di server, jadi angka di browser tidak bisa diubah pembeli. Satu email maks. 2 pesanan yang menunggu pembayaran.");
  }
  await d.stepSlide({
    section: S8, menu: "Galeri › halaman status pesanan", title: "Pembeli memantau pesanan",
    list: ["Buka tautan halaman status dari email konfirmasi.", "Lihat **Perjalanan pesanan**: dibuat, dibayar, diproses, dikirim, selesai.", "Masih **Menunggu pembayaran**? Tekan **Bayar sekarang** atau **Cek status**.", "Setelah dikirim, **Kurir** dan **Nomor resi** tampil dengan tombol **Salin resi**."],
    img: "galeri/status-pesanan",
    info: "Tautan status bersifat rahasia. Simpan lewat **Salin tautan halaman**.",
    notes: "Pembeli menerima email saat pesanan dibuat, dibayar, dan dikirim.",
  });

  // Penutup
  d.section("Penutup");
  {
    const s = d.slide("BAGIAN", "Penutup");
    d.text(s, "RINGKASAN", { x: 0.7, y: 0.6, w: 6, h: 0.35, fontSize: 13, bold: true, charSpacing: 3, color: C.accent2, objectName: "Label" });
    d.text(s, "Rutinitas singkat", { x: 0.7, y: 0.98, w: 10, h: 0.8, fontSize: 40, bold: true, color: C.background1, objectName: "Judul penutup" });
    const cards: [string, string[]][] = [
      ["Setiap hari", ["Catat ide dengan + Ide", "Kerjakan Tugas hari ini di Beranda"]],
      ["Setelah posting", ["Tandai Posted dan tempel link", "Isi metrik H+1 dan H+7"]],
      ["Minggu malam", ["Snapshot followers", "Review Mingguan dan jadwal minggu depan"]],
      ["Saat ada pesanan", ["Proses, kirim, isi resi", "Tandai Selesai setelah diterima"]],
    ];
    cards.forEach(([h, items], i) => {
      const x = 0.7 + i * 3.04;
      s.addShape(S.roundRect, { x, y: 2.2, w: 2.84, h: 2.6, rectRadius: 0.1, fill: { color: C.accent6 }, line: { color: C.accent6, width: 0.75 }, objectName: "Kartu " + h });
      d.text(s, h, { x: x + 0.25, y: 2.45, w: 2.4, h: 0.45, fontSize: 19, bold: true, color: C.accent2, objectName: "Judul " + h });
      d.text(s, items.map((t, j) => ({ text: t, options: { bullet: { indent: 14 }, breakLine: j < items.length - 1, paraSpaceAfter: 8 } })), { x: x + 0.25, y: 3.05, w: 2.4, h: 1.6, fontSize: 15, color: C.background1, objectName: "Isi " + h });
    });
    d.text(s, [{ text: "Panduan lengkap bergambar: ", options: { color: C.accent5 } }, { text: "docs/README.md", options: { color: C.background1, bold: true } }, { text: "  ·  Tanya jawab: ", options: { color: C.accent5 } }, { text: "docs/panduan/15-tanya-jawab.md", options: { color: C.background1, bold: true } }], { x: 0.7, y: 5.3, w: 12, h: 0.4, fontSize: 15, objectName: "Rujukan" });
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
