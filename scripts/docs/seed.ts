// Data contoh untuk screenshot dokumentasi, ditulis ke database sementara `galeri_docs` (bukan galeri_dev).
// Dasar: seed (pilar, format, hook, checklist), scripts/demo-gallery.ts (karya + profil), dan
// scripts/demo-metrics.ts (post, metrik, followers, kasus saran). Lalu judul contoh dirapikan supaya
// terbaca wajar di gambar, dan ditambah data yang belum ada: ide, konten di semua tahap, proyek berfoto,
// eksperimen, Panduan AI, toko, dan pesanan di semua status. Semua nama, email, dan nomor fiktif.

import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient, type OrderStatus, type Prisma } from "@prisma/client";
import sharp from "sharp";
import { addWibDays, startOfWibDay, toWibDateString, wibToUtc } from "../../src/lib/date";
import { generateOrderCode, generateStatusToken } from "../../src/features/shop/codes";
import { emailEventMessage, type OrderEmailKind } from "../../src/features/shop/events";
import { midtransStatusLabel } from "../../src/features/shop/midtrans-status";
import { ORDER_STATUS_LABELS } from "../../src/features/shop/status";
import { hashPassword } from "../../src/features/auth/password";
import { base32Decode, totp, totpStep } from "../../src/features/auth/totp";
import { run, type DocsEnvironment } from "./environment";

export const DOCS_ADMIN_EMAIL = "admin@galeri.test";

/** Akun uji sementara di galeri_docs (dibuat dan dibuang setiap run, tidak pernah dicetak). */
export type DocsAdmin = { email: string; password: string };

export async function prepareDatabase(environment: DocsEnvironment) {
  await run("npx", ["prisma", "migrate", "deploy"], environment.env, "prisma migrate deploy");
  await run("npx", ["tsx", "prisma/seed.ts"], environment.env, "seed");
  await run("npx", ["tsx", "scripts/demo-gallery.ts"], environment.env, "demo-gallery");
  await run("npx", ["tsx", "scripts/demo-metrics.ts"], environment.env, "demo-metrics");
}

// ---- Judul contoh yang wajar ----

const TITLES_BY_PILLAR: Record<string, string[]> = {
  "Progres Gambar": [
    "Hari ke-12 belajar gambar tangan",
    "Sketsa wajah 10 menit vs 1 jam",
    "Latihan shading bola dan kubus",
    "Gambar mata: dulu vs sekarang",
    "30 hari gambar tangan: minggu ketiga",
    "Belajar proporsi wajah dari nol",
    "Sketsa kucing tidur pakai pensil 4B",
    "Hari ke-20: akhirnya jari tidak kaku",
    "Studi lipatan kain",
    "Gambar ulang karya setahun lalu",
    "Hari ke-27 gambar tangan",
    "Shading rambut pertama kali",
  ],
  "Proses Clay": [
    "Armature kepala naga dari kawat",
    "Membentuk sisik naga satu per satu",
    "Pertama kali bakar clay polimer",
    "Memberi warna dasar patung burung hantu",
    "Tekstur bulu pakai sikat gigi bekas",
    "Clay retak setelah dibakar: kenapa?",
    "Membuat mata dari manik kaca",
    "Finishing pernis doff vs glossy",
    "Patung mini dalam 60 detik",
    "Menyambung bagian patung tanpa retak",
    "Sculpting tangan mini",
    "Proses lengkap kura-kura lumut",
  ],
  Showcase: [
    "Reveal kepala naga merah",
    "Koleksi burung hantu mini",
    "Semua karya bulan ini",
    "Ikan koi relief di kanvas",
    "Reveal potret cat air kucing",
    "Before/after meja kerja jadi galeri",
  ],
  "Tips dan Tutorial": [
    "3 kesalahan pemula clay polimer",
    "Pensil 2B sampai 8B untuk apa saja?",
    "Cara simpan clay supaya tidak kering",
    "Alat sculpting murah dari dapur",
    "Cara foto karya pakai HP",
    "Suhu oven untuk clay polimer",
  ],
  "Behind the Scenes": [
    "Meja kerja sebelum dan sesudah dirapikan",
    "Sehari di meja kerja",
    "Karya gagal minggu ini",
    "Membuka paket alat baru",
  ],
};

/**
 * demo-metrics membagi konten ke proyek "Patung kepala naga" dan "30 hari gambar tangan" bergantian, tanpa
 * melihat pilar. Untuk screenshot: konten gambar ke proyek gambar, proses clay/reveal naga ke proyek naga,
 * sisanya tanpa proyek. Proyek seri burung hantu tidak diubah.
 */
function demoProjectFor(projectId: string | null, pillar: string, title: string): string | null {
  if (projectId !== "demo_project_clay" && projectId !== "demo_project_gambar") return projectId;
  if (pillar === "Progres Gambar") return "demo_project_gambar";
  if (pillar === "Proses Clay" && !/burung hantu|kura-kura|tangan mini|patung mini/i.test(title)) return "demo_project_clay";
  if (/kepala naga/i.test(title)) return "demo_project_clay";
  return null;
}

async function tidyDemoTitles(db: PrismaClient) {
  const contents = await db.content.findMany({
    where: { title: { startsWith: "[Demo]" } },
    select: { id: true, title: true, ideaId: true, projectId: true, pillar: { select: { name: true } } },
    orderBy: { id: "asc" },
  });
  const used = new Map<string, number>();
  for (const content of contents) {
    // Judul kasus khusus demo-metrics ("Burung hantu Part 2: …", "Reveal macet di Editing") cukup dibuang labelnya.
    let title = content.title.replace(/^\[Demo\]\s*/, "");
    if (/^Konten \d+$/.test(title)) {
      const list = TITLES_BY_PILLAR[content.pillar.name] ?? TITLES_BY_PILLAR.Showcase;
      const index = used.get(content.pillar.name) ?? 0;
      used.set(content.pillar.name, index + 1);
      const round = Math.floor(index / list.length);
      title = `${list[index % list.length]}${round > 0 ? ` (${round + 1})` : ""}`;
    }
    title = title
      .replace("Lewat jadwal", "Tips pensil untuk pemula")
      .replace("Tayang nanti hari ini", "Reveal burung hantu kecil")
      .replace("Dua hari lagi, belum siap", "Sehari bikin patung mini")
      .replace("Reveal macet di Editing", "Reveal ikan koi (belum selesai diedit)");
    await db.content.update({ where: { id: content.id }, data: { title, projectId: demoProjectFor(content.projectId, content.pillar.name, title) } });
    if (content.ideaId) await db.idea.update({ where: { id: content.ideaId }, data: { title } });
  }
  // Konten yang ditautkan ke proyek contoh diberi nomor part berurutan (tanggal tahap), supaya penomoran seri tampak.
  for (const projectId of ["demo_project_clay", "demo_project_gambar"]) {
    const parts = await db.content.findMany({ where: { projectId, seriesPart: null }, select: { id: true }, orderBy: { stageChangedAt: "asc" } });
    const taken = await db.content.aggregate({ where: { projectId }, _max: { seriesPart: true } });
    let next = (taken._max.seriesPart ?? 0) + 1;
    for (const part of parts) await db.content.update({ where: { id: part.id }, data: { seriesPart: next++ } });
  }
  for (const project of await db.project.findMany({ where: { title: { startsWith: "[Demo]" } }, select: { id: true, title: true } })) {
    await db.project.update({ where: { id: project.id }, data: { title: project.title.replace(/^\[Demo\]\s*/, "") } });
  }
}

async function tidyDemoArtworks(db: PrismaClient) {
  for (const artwork of await db.artwork.findMany({ where: { slug: { startsWith: "contoh-" } }, select: { id: true, slug: true } })) {
    await db.artwork.update({ where: { id: artwork.id }, data: { slug: artwork.slug.replace(/^contoh-/, "") } });
  }
  await db.artwork.updateMany({
    where: { slug: "naga-biru-draft" },
    data: {
      slug: "naga-biru",
      title: "Naga Biru",
      summary: "Naga biru melingkar, masih menunggu foto akhir.",
      description: "Sisik dibentuk sama seperti Kepala Naga Merah, dengan gradasi biru tua ke biru muda.",
    },
  });
}

// ---- Gambar contoh (gradasi + bentuk sederhana) ----

async function writeImage(uploadDir: string, colors: [string, string, string], width: number, height: number, seed: number) {
  const [from, to, accent] = colors;
  const shapes = Array.from({ length: 5 }, (_, i) => {
    const r = ((seed * 37 + i * 53) % 100) / 100;
    const cx = Math.round(width * (0.2 + 0.6 * r));
    const cy = Math.round(height * (0.25 + 0.5 * (((seed + i * 17) % 10) / 10)));
    return `<circle cx="${cx}" cy="${cy}" r="${Math.round(Math.min(width, height) * (0.08 + 0.12 * r))}" fill="${accent}" fill-opacity="${0.25 + 0.1 * i}" />`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
    <rect width="${width}" height="${height}" fill="url(#g)"/>${shapes}
    <rect x="0" y="${Math.round(height * 0.72)}" width="${width}" height="${Math.round(height * 0.28)}" fill="${accent}" fill-opacity="0.18"/>
  </svg>`;
  const { data, info } = await sharp(Buffer.from(svg)).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  const storageKey = `${randomBytes(16).toString("hex")}.webp`;
  await writeFile(path.join(uploadDir, storageKey), data, { flag: "wx" });
  return { storageKey, width: info.width, height: info.height };
}

// ---- Data tambahan ----

type Ids = { pillars: Record<string, string>; formats: string[]; hooks: string[] };

async function loadIds(db: PrismaClient): Promise<Ids> {
  const [pillars, formats, hooks] = await Promise.all([
    db.pillar.findMany({ select: { id: true, name: true } }),
    db.format.findMany({ orderBy: { order: "asc" }, select: { id: true } }),
    db.hookType.findMany({ orderBy: { order: "asc" }, select: { id: true } }),
  ]);
  return { pillars: Object.fromEntries(pillars.map((p) => [p.name, p.id])), formats: formats.map((f) => f.id), hooks: hooks.map((h) => h.id) };
}

async function addIdeas(db: PrismaClient, ids: Ids, now: Date) {
  const day = 86_400_000;
  const ideas: Prisma.IdeaCreateManyInput[] = [
    { title: "Time-lapse patung kucing dari armature sampai cat", pillarId: ids.pillars["Proses Clay"], medium: "CLAY", potential: 5, effort: 3, notes: "Rekam dari atas, 1 foto per 30 detik." },
    { title: "Tantangan 7 hari gambar tangan dengan pensil saja", pillarId: ids.pillars["Progres Gambar"], medium: "DRAWING", potential: 4, effort: 2 },
    { title: "Kesalahan saat membakar clay pertama kali", pillarId: ids.pillars["Tips dan Tutorial"], medium: "CLAY", potential: 4, effort: 1, notes: "Tunjukkan clay yang gosong dan retak." },
    { title: "Meja kerja: alat yang paling sering dipakai", pillarId: ids.pillars["Behind the Scenes"], medium: null, potential: 3, effort: 1 },
    { title: "Reveal koleksi burung hantu mini", pillarId: ids.pillars.Showcase, medium: "CLAY", potential: 5, effort: 2 },
    { title: "Gambar ulang karya pertama setelah setahun", pillarId: ids.pillars["Progres Gambar"], medium: "DRAWING", potential: 5, effort: 3 },
    { title: "Cara membuat tekstur sisik tanpa alat khusus", pillarId: ids.pillars["Tips dan Tutorial"], medium: "CLAY", potential: 3, effort: 2 },
    { title: "Patung mini dari sisa clay", pillarId: ids.pillars["Proses Clay"], medium: "CLAY", potential: 3, effort: 2 },
    { title: "Sketsa orang di kafe dalam 5 menit", pillarId: ids.pillars["Progres Gambar"], medium: "DRAWING", potential: 2, effort: 1 },
    { title: "Membungkus karya untuk dikirim ke pembeli", pillarId: ids.pillars["Behind the Scenes"], medium: "MIXED", potential: 4, effort: 2, refUrl: "https://example.com/referensi/kemasan" },
    { title: "Pilih warna untuk naga berikutnya (polling)", pillarId: ids.pillars.Showcase, medium: "CLAY", potential: null, effort: null },
    { title: "Unboxing set pastel minyak", pillarId: ids.pillars["Behind the Scenes"], medium: "DRAWING", potential: 2, effort: 1, status: "ARCHIVED" },
    { title: "Lukisan cat air pemandangan sawah", pillarId: ids.pillars["Progres Gambar"], medium: "DRAWING", potential: 2, effort: 4, status: "ARCHIVED" },
  ];
  await db.idea.createMany({
    data: ideas.map((idea, i) => ({ ...idea, createdAt: new Date(now.getTime() - (i + 1) * 0.7 * day) })),
  });
}

async function addChecklist(db: PrismaClient, contentId: string, doneCount: number) {
  const template = await db.checklistTemplateItem.findMany({ where: { isActive: true }, orderBy: { order: "asc" } });
  await db.checklistItem.createMany({
    data: template.map((item, i) => ({ contentId, label: item.label, order: i, done: i < doneCount })),
  });
}

async function addPipeline(db: PrismaClient, ids: Ids, now: Date) {
  const day = 86_400_000;
  const clayProject = await db.project.findFirst({ where: { title: "Patung kepala naga" }, select: { id: true } });
  const items = [
    { title: "Time-lapse kepala naga: dari kawat sampai cat", pillar: "Proses Clay", stage: "PRODUCTION" as const, days: 2, done: 3, detail: true },
    { title: "Sketsa tangan 5 pose dalam 10 menit", pillar: "Progres Gambar", stage: "PLANNING" as const, days: 1, done: 0 },
    { title: "Kenapa clay polimer bisa retak?", pillar: "Tips dan Tutorial", stage: "PLANNING" as const, days: 3, done: 1 },
    { title: "Burung hantu kecil: tekstur bulu", pillar: "Proses Clay", stage: "PRODUCTION" as const, days: 4, done: 2 },
    { title: "Before/after potret nenek", pillar: "Showcase", stage: "EDITING" as const, days: 1, done: 4 },
  ];
  for (const [i, item] of items.entries()) {
    const content = await db.content.create({
      data: {
        title: item.title,
        pillarId: ids.pillars[item.pillar],
        formatId: item.stage === "PLANNING" ? null : ids.formats[i % ids.formats.length],
        hookTypeId: item.stage === "PLANNING" ? null : ids.hooks[i % ids.hooks.length],
        projectId: item.detail ? (clayProject?.id ?? null) : null,
        stage: item.stage,
        stageChangedAt: new Date(now.getTime() - item.days * day),
        ...(item.detail
          ? {
              hookText: "Dari segulung kawat jadi kepala naga dalam 45 detik.",
              script:
                "Buka dengan hasil akhir 2 detik.\nPotong ke kawat dan foil (hari 1).\nSisik satu per satu, dipercepat 8x.\nBakar, cat merah, sapuan emas.\nTutup: tanya penonton warna naga berikutnya.",
              shotList: "1. Close-up hasil akhir\n2. Kawat + foil dari atas\n3. Sisik (time-lapse)\n4. Keluar oven\n5. Cat dan pernis",
              targetDurationSec: 45,
            }
          : {}),
      },
    });
    await addChecklist(db, content.id, item.done);
    if (item.detail) {
      const at = wibToUtc(toWibDateString(addWibDays(now, 3)), "19:00");
      await db.post.createMany({
        data: [
          {
            contentId: content.id,
            platform: "TIKTOK",
            postType: "VIDEO",
            scheduledAt: at,
            caption: "Dari kawat jadi naga 🐉 Bagian mana yang paling bikin penasaran?",
            hashtags: "#clay #polymerclay #naga #prosesberkarya",
          },
          {
            contentId: content.id,
            platform: "INSTAGRAM",
            postType: "REEL",
            scheduledAt: new Date(at.getTime() + 20 * 60_000),
            caption: "Kepala naga merah: 3 minggu dalam 45 detik. Simpan dulu kalau mau coba bikin sendiri.",
            hashtags: "#polymerclay #sculpture #clayart #naga",
          },
        ],
      });
    }
  }
  // Konten contoh demo-metrics yang Siap Posting/Editing ikut punya checklist supaya kartu kanban lengkap.
  for (const content of await db.content.findMany({ where: { stage: { in: ["READY", "EDITING"] }, checklist: { none: {} } }, select: { id: true, stage: true } })) {
    await addChecklist(db, content.id, content.stage === "READY" ? 99 : 4);
  }
}

async function addProjects(db: PrismaClient, uploadDir: string, now: Date) {
  const project = await db.project.findFirst({ where: { title: "Patung kepala naga" }, select: { id: true } });
  if (!project) return;
  await db.project.update({
    where: { id: project.id },
    data: {
      startDate: startOfWibDay(addWibDays(now, -24)),
      endDate: startOfWibDay(addWibDays(now, 10)),
      notes: "Target: kepala naga 18 cm untuk dijual di Galeri. Rekam setiap tahap untuk seri konten.",
    },
  });
  const captions = ["Kerangka kawat dan foil", "Lapisan clay pertama", "Sisik bagian kepala", "Setelah dibakar, sebelum dicat"];
  for (const [i, caption] of captions.entries()) {
    const image = await writeImage(uploadDir, ["#f6e7dc", "#e9c7b0", "#c2412d"], 1600, 1200, i + 7);
    await db.projectPhoto.create({
      data: { projectId: project.id, ...image, caption, takenAt: startOfWibDay(addWibDays(now, -22 + i * 5)) },
    });
  }
  // Karya dari proyek ini + satu video proses (konten tayang) yang tampil di detail karya Galeri.
  const artwork = await db.artwork.findUnique({ where: { slug: "kepala-naga-merah" }, select: { id: true } });
  const posted = await db.content.findFirst({ where: { projectId: project.id, stage: "POSTED" }, orderBy: { stageChangedAt: "desc" }, select: { id: true } });
  if (artwork) {
    await db.artwork.update({ where: { id: artwork.id }, data: { projectId: project.id } });
    if (posted) await db.artworkContent.create({ data: { artworkId: artwork.id, contentId: posted.id } });
  }
  await db.project.create({
    data: { title: "Ilustrasi kucing tetangga", medium: "DRAWING", stage: "DONE", startDate: startOfWibDay(addWibDays(now, -60)), endDate: startOfWibDay(addWibDays(now, -40)) },
  });
  await db.project.create({
    data: { title: "Relief ikan koi seri 2", medium: "MIXED", stage: "PLANNING", notes: "Coba kanvas lebih besar (40 × 40 cm)." },
  });
}

async function addExperiments(db: PrismaClient, now: Date) {
  const tiktok = await db.post.findMany({
    where: { platform: "TIKTOK", postedAt: { not: null }, snapshots: { some: { kind: "H7" } } },
    orderBy: { postedAt: "desc" },
    take: 4,
    select: { id: true },
  });
  const pendingH7 = await db.post.findFirst({
    where: { platform: "TIKTOK", postedAt: { not: null }, snapshots: { some: { kind: "H1" }, none: { kind: "H7" } } },
    select: { id: true },
  });
  const running = await db.experiment.create({
    data: {
      hypothesis: "Hook \"Hari ke-N\" membuat video proses ditonton lebih lama daripada hook hasil di depan.",
      platform: "TIKTOK",
      variable: "HOOK",
      variantA: "Hook hasil di depan (tunjukkan karya jadi dulu)",
      variantB: "Hook \"Hari ke-N\" (mulai dari proses)",
      decidingMetric: "SCORE",
      createdAt: addWibDays(now, -12),
    },
  });
  const runningPosts = [
    ...tiktok.slice(0, 2).map((p) => ({ postId: p.id, variant: "A" as const })),
    ...tiktok.slice(2, 4).map((p) => ({ postId: p.id, variant: "B" as const })),
    ...(pendingH7 ? [{ postId: pendingH7.id, variant: "B" as const }] : []),
  ];
  await db.experimentPost.createMany({ data: runningPosts.map((p) => ({ ...p, experimentId: running.id })) });

  const instagram = await db.post.findMany({
    where: { platform: "INSTAGRAM", postedAt: { not: null }, snapshots: { some: { kind: "H7" } } },
    orderBy: { postedAt: "desc" },
    skip: 2,
    take: 6,
    select: { id: true },
  });
  const done = await db.experiment.create({
    data: {
      hypothesis: "Reel yang tayang jam 21.00 mendapat skor lebih tinggi daripada jam 19.00.",
      platform: "INSTAGRAM",
      variable: "TIME",
      variantA: "Tayang 19.00 WIB",
      variantB: "Tayang 21.00 WIB",
      decidingMetric: "SCORE",
      result: "SUPPORTED",
      notes: "Jam 21.00 unggul di 3 post. Jadwal Instagram dipindah ke 21.00 mulai bulan depan.",
      concludedAt: addWibDays(now, -3),
      createdAt: addWibDays(now, -30),
    },
  });
  await db.experimentPost.createMany({
    data: instagram.map((p, i) => ({ experimentId: done.id, postId: p.id, variant: i % 2 === 0 ? ("A" as const) : ("B" as const) })),
  });
}

async function addSettings(db: PrismaClient) {
  await db.setting.update({
    where: { id: "default" },
    data: {
      tiktokHandle: "galeri.contoh",
      igHandle: "galeri.contoh",
      whatsapp: "6280000000000",
      contactEmail: "halo@galeri.test",
      followerTargetJson: JSON.stringify({ tiktokFollowers: 15000, igFollowers: 5000, tiktokEr: 8, igEr: 6 }),
      shopEnabled: true,
      paymentWindowMin: 120,
    },
  });
  const pillars = await db.pillar.findMany({ select: { id: true, name: true } });
  const clay = pillars.find((p) => p.name === "Proses Clay")?.id;
  await db.aiGuide.upsert({
    where: { id: "default" },
    create: { id: "default" },
    update: {},
  });
  await db.aiGuide.update({
    where: { id: "default" },
    data: {
      isEnabled: true,
      voiceJson: JSON.stringify({
        formality: "CASUAL",
        englishMix: "SOME",
        greeting: "Halo teman-teman",
        emoji: "FEW",
        captionLength: "MEDIUM",
        ctas: "Simpan dulu biar nggak lupa\nTulis di komentar warna naga berikutnya",
      }),
      voiceNotes: "Cerita jujur soal proses, termasuk yang gagal. Hindari kata \"viral\".",
      examplesJson: JSON.stringify([
        { kind: "HOOK", platform: "TIKTOK", text: "Hari ke-12 belajar gambar tangan, dan akhirnya jarinya tidak kaku lagi." },
        { kind: "HOOK", platform: null, text: "Clay ini retak setelah dibakar. Ini penyebabnya." },
        { kind: "CAPTION", platform: "INSTAGRAM", text: "Tiga minggu, satu kepala naga. Bagian tersulit: sisik di sekitar mata. Simpan dulu kalau mau coba." },
      ]),
      creatorFacts: "Belajar menggambar sejak kecil, mulai clay polimer tiga tahun lalu. Bekerja di meja kecil di rumah, di Bandung.",
      hashtagSetsJson: JSON.stringify({
        general: { TIKTOK: ["#prosesberkarya", "#seniman"], INSTAGRAM: ["#prosesberkarya", "#karyaseni"] },
        pillars: clay ? { [clay]: { TIKTOK: ["#clay", "#polymerclay"], INSTAGRAM: ["#polymerclay", "#clayart", "#sculpture"] } } : {},
      }),
      avoidNotes: "Jangan menjanjikan tutorial lengkap di caption.",
      monthlyBudgetUsd: 10,
      dailyCallLimit: 50,
    },
  });
}

// ---- Toko ----

const ZONES = [
  { name: "Pulau Jawa", provinces: ["JK", "JB", "BT", "JT", "YO", "JI"], feeIdr: 25_000 },
  { name: "Bali dan Nusa Tenggara", provinces: ["BA", "NB", "NT"], feeIdr: 45_000 },
  { name: "Sumatra", provinces: ["AC", "SU", "SB", "RI", "KR", "JA", "SS", "BB", "BE", "LA"], feeIdr: 45_000 },
];

const EXTRA_ARTWORKS = [
  { slug: "vas-bunga-tanah-liat", title: "Vas Bunga Mini", medium: "CLAY" as const, priceIdr: 750_000, colors: ["#efe3d3", "#d8bf9f", "#92400e"] as [string, string, string] },
  { slug: "sketsa-pasar-pagi", title: "Sketsa Pasar Pagi", medium: "DRAWING" as const, priceIdr: 550_000, colors: ["#faf3e3", "#eadcbc", "#0f766e"] as [string, string, string] },
  { slug: "kucing-oranye-mini", title: "Kucing Oranye Mini", medium: "CLAY" as const, priceIdr: 400_000, colors: ["#fcd9b8", "#fbbf77", "#ea580c"] as [string, string, string] },
];

type Buyer = { name: string; email: string; phone: string; address: string; province: string; city: string; district: string; postalCode: string };

const BUYERS: Buyer[] = [
  { name: "Rina Contoh", email: "rina@contoh.test", phone: "6280000000001", address: "Jl. Contoh Raya No. 1", province: "JB", city: "Bandung", district: "Coblong", postalCode: "40132" },
  { name: "Budi Contoh", email: "budi@contoh.test", phone: "6280000000002", address: "Jl. Contoh No. 22", province: "JT", city: "Semarang", district: "Tembalang", postalCode: "50275" },
  { name: "Sari Contoh", email: "sari@contoh.test", phone: "6280000000003", address: "Perumahan Contoh Blok B/7", province: "JI", city: "Malang", district: "Lowokwaru", postalCode: "65141" },
  { name: "Dewi Contoh", email: "dewi@contoh.test", phone: "6280000000004", address: "Jl. Contoh Indah No. 9", province: "BA", city: "Denpasar", district: "Denpasar Barat", postalCode: "80119" },
  { name: "Agus Contoh", email: "agus@contoh.test", phone: "6280000000005", address: "Jl. Contoh Lama No. 4", province: "YO", city: "Sleman", district: "Depok", postalCode: "55281" },
];

type OrderSpec = {
  status: OrderStatus;
  slug: string;
  buyer: number;
  hoursAgo: number;
  path: OrderStatus[];
  emails: OrderEmailKind[];
  providerStatus: string;
  shipping?: { courier: string; tracking: string };
  note?: string;
};

async function addShop(db: PrismaClient, uploadDir: string, now: Date) {
  await db.shippingZone.createMany({ data: ZONES.map((zone, order) => ({ ...zone, order })) });
  await db.shippingZone.create({ data: { name: "Kalimantan, Sulawesi, Maluku, Papua", provinces: [], feeIdr: 75_000, isActive: false, order: ZONES.length } });

  for (const [i, art] of EXTRA_ARTWORKS.entries()) {
    const image = await writeImage(uploadDir, art.colors, 1600, 1600, 30 + i);
    await db.artwork.create({
      data: {
        slug: art.slug,
        title: art.title,
        summary: "Karya kecil yang sudah menemukan rumah baru.",
        medium: art.medium,
        year: 2026,
        availability: "SOLD",
        priceIdr: art.priceIdr,
        showPrice: true,
        visibility: "PUBLISHED",
        publishedAt: addWibDays(now, -40 - i * 3),
        images: { create: [{ ...image, alt: art.title, order: 0, isCover: true }] },
      },
    });
  }

  const specs: OrderSpec[] = [
    { status: "PAID", slug: "vas-bunga-tanah-liat", buyer: 0, hoursAgo: 3, path: ["PAID"], emails: ["created", "paid", "owner_paid"], providerStatus: "settlement" },
    { status: "PROCESSING", slug: "sketsa-pasar-pagi", buyer: 1, hoursAgo: 28, path: ["PAID", "PROCESSING"], emails: ["created", "paid", "owner_paid"], providerStatus: "settlement" },
    { status: "SHIPPED", slug: "kura-kura-lumut", buyer: 2, hoursAgo: 80, path: ["PAID", "PROCESSING", "SHIPPED"], emails: ["created", "paid", "owner_paid", "shipped"], providerStatus: "settlement", shipping: { courier: "JNE REG", tracking: "CONTOH0012345678" } },
    { status: "COMPLETED", slug: "studi-tangan-no-3", buyer: 3, hoursAgo: 240, path: ["PAID", "PROCESSING", "SHIPPED", "COMPLETED"], emails: ["created", "paid", "owner_paid", "shipped"], providerStatus: "settlement", shipping: { courier: "J&T EZ", tracking: "CONTOH0098765432" } },
    { status: "PENDING_PAYMENT", slug: "senja-di-pelabuhan", buyer: 4, hoursAgo: 0.2, path: [], emails: ["created"], providerStatus: "pending" },
    { status: "EXPIRED", slug: "kepala-naga-merah", buyer: 1, hoursAgo: 72, path: ["EXPIRED"], emails: ["created", "expired"], providerStatus: "expire" },
    { status: "CANCELLED", slug: "rumah-panggung", buyer: 2, hoursAgo: 120, path: ["CANCELLED"], emails: ["created", "cancelled"], providerStatus: "cancel", note: "Pembeli minta dibatalkan lewat WhatsApp." },
    { status: "EXPIRED", slug: "kucing-oranye-mini", buyer: 0, hoursAgo: 50, path: ["EXPIRED"], emails: ["created", "expired"], providerStatus: "settlement", note: "Pembayaran masuk setelah batas waktu." },
    { status: "REFUNDED", slug: "burung-hantu-kecil", buyer: 3, hoursAgo: 300, path: ["PAID", "REFUNDED"], emails: ["created", "paid", "owner_paid"], providerStatus: "refund", note: "Karya rusak saat dikemas; dana dikembalikan penuh lewat dashboard Midtrans." },
  ];

  const zoneOf = (province: string) => ZONES.find((zone) => zone.provinces.includes(province)) ?? ZONES[0];
  for (const spec of specs) {
    const artwork = await db.artwork.findUnique({
      where: { slug: spec.slug },
      select: { id: true, title: true, slug: true, priceIdr: true, images: { where: { isCover: true }, select: { storageKey: true }, take: 1 } },
    });
    if (!artwork) throw new Error(`Karya contoh tidak ada: ${spec.slug}`);
    const buyer = BUYERS[spec.buyer];
    const zone = zoneOf(buyer.province);
    const price = artwork.priceIdr ?? 500_000;
    const createdAt = new Date(now.getTime() - spec.hoursAgo * 3_600_000);
    const step = (n: number) => new Date(createdAt.getTime() + n * 40 * 60_000);
    const at: Partial<Record<OrderStatus, Date>> = {};
    spec.path.forEach((status, i) => (at[status] = step(i + 1)));

    const events: Prisma.OrderEventCreateWithoutOrderInput[] = [
      { type: "CREATED", toStatus: "PENDING_PAYMENT", actor: "buyer", message: "Pesanan dibuat dari checkout", createdAt },
    ];
    let from: OrderStatus = "PENDING_PAYMENT";
    for (const [i, to] of spec.path.entries()) {
      if (to === "PAID" || (to === "EXPIRED" && spec.providerStatus === "settlement")) {
        events.push({ type: "PAYMENT", actor: "midtrans", message: `Midtrans: ${midtransStatusLabel("settlement")} (bank transfer)`, createdAt: step(i + 1) });
      }
      const actor = to === "PAID" ? "midtrans" : to === "EXPIRED" ? "system" : "admin";
      events.push({ type: "STATUS", fromStatus: from, toStatus: to, actor, message: `${ORDER_STATUS_LABELS[from]} → ${ORDER_STATUS_LABELS[to]}`, createdAt: step(i + 1) });
      from = to;
    }
    spec.emails.forEach((kind, i) => events.push({ type: "EMAIL_SENT", actor: "system", message: emailEventMessage(kind, true), createdAt: new Date(step(i + 1).getTime() + 60_000) }));
    if (spec.note) events.push({ type: "NOTE", actor: "admin", message: spec.note, createdAt: step(spec.path.length + 1) });

    await db.order.create({
      data: {
        code: generateOrderCode(createdAt),
        statusToken: generateStatusToken(),
        status: spec.status,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        buyerPhone: buyer.phone,
        address: buyer.address,
        province: buyer.province,
        city: buyer.city,
        district: buyer.district,
        postalCode: buyer.postalCode,
        subtotalIdr: price,
        shippingIdr: zone.feeIdr,
        totalIdr: price + zone.feeIdr,
        shippingZone: zone.name,
        expiresAt: new Date(createdAt.getTime() + (spec.status === "PENDING_PAYMENT" ? 115 : 60) * 60_000),
        paidAt: at.PAID ?? null,
        shippedAt: at.SHIPPED ?? null,
        completedAt: at.COMPLETED ?? null,
        cancelledAt: at.CANCELLED ?? null,
        refundedAt: at.REFUNDED ?? null,
        courier: spec.shipping?.courier ?? null,
        trackingNumber: spec.shipping?.tracking ?? null,
        createdAt,
        items: { create: [{ artworkId: artwork.id, title: artwork.title, slug: artwork.slug, priceIdr: price, imageKey: artwork.images[0]?.storageKey ?? null }] },
        events: { create: events },
        payments: {
          create: [
            {
              provider: spec.status === "PENDING_PAYMENT" ? "MOCK" : "MIDTRANS",
              providerOrderId: `${artwork.slug}-${spec.hoursAgo}`,
              grossAmountIdr: price + zone.feeIdr,
              providerStatus: spec.providerStatus,
              paymentType: spec.providerStatus === "pending" ? null : "bank_transfer",
              createdAt,
            },
          ],
        },
      },
    });
  }
  // Pesanan menunggu bayar memegang karyanya (Dipesan).
  await db.artwork.update({ where: { slug: "senja-di-pelabuhan" }, data: { availability: "RESERVED" } });
}

/**
 * Akun pemilik uji tanpa 2FA: login pertama di skrip melewati setup 2FA (QR + kode pemulihan) seperti
 * pemilik sungguhan. Password acak per run dan hanya hidup di galeri_docs.
 */
export async function createDocsAdmin(db: PrismaClient): Promise<DocsAdmin> {
  const password = `uji-${randomBytes(12).toString("base64url")}`;
  await db.adminUser.create({ data: { email: DOCS_ADMIN_EMAIL, passwordHash: await hashPassword(password) } });
  return { email: DOCS_ADMIN_EMAIL, password };
}

let lastUsedStep = -1;

/**
 * Kode 2FA saat ini untuk akun uji: dari secret yang sudah aktif, atau secret yang sedang di-setup.
 * Kode yang sudah dipakai ditolak server (anti-replay), jadi tunggu langkah 30 detik berikutnya bila perlu.
 */
export async function docsTotpCode(db: PrismaClient): Promise<string> {
  const admin = await db.adminUser.findUniqueOrThrow({ where: { email: DOCS_ADMIN_EMAIL }, select: { id: true, totpSecret: true } });
  let secret = admin.totpSecret;
  if (!secret) {
    const challenge = await db.loginChallenge.findFirst({
      where: { adminUserId: admin.id, kind: "SETUP", pendingTotpSecret: { not: null } },
      orderBy: { createdAt: "desc" },
      select: { pendingTotpSecret: true },
    });
    secret = challenge?.pendingTotpSecret ?? null;
  }
  if (!secret) throw new Error("Secret 2FA akun uji belum ada.");
  while (totpStep(new Date()) <= lastUsedStep) await new Promise((resolve) => setTimeout(resolve, 1_000));
  const now = new Date();
  lastUsedStep = totpStep(now);
  return totp(base32Decode(secret), now);
}

export async function seedDocsData(db: PrismaClient, uploadDir: string) {
  await mkdir(uploadDir, { recursive: true });
  const now = new Date();
  const ids = await loadIds(db);
  await tidyDemoTitles(db);
  await tidyDemoArtworks(db);
  await addIdeas(db, ids, now);
  await addPipeline(db, ids, now);
  await addProjects(db, uploadDir, now);
  await addExperiments(db, now);
  await addSettings(db);
  await addShop(db, uploadDir, now);
}

