# Asisten AI

Cara tombol Bantu AI bekerja di server: alur panggilan, prompt berversi, data yang dikirim, batas biaya, mode uji, set uji, dan cara menambah fitur AI. Cara memakainya ada di [Asisten AI (panduan)](../panduan/10-asisten-ai.md); spesifikasinya di [PRD: Asisten AI](../PRD.md#asisten-ai-studio) dan [Fase 3](../FASE-3.md#keputusan).

## Prinsip

- **Hanya dari server**, setelah `requireAdmin()`. `ANTHROPIC_API_KEY` hanya dibaca `src/features/ai/client.ts` dan tidak pernah sampai ke browser.
- **AI hanya mengisi draf** di form. Tidak ada yang disimpan, diterbitkan, atau diposting tanpa aksi pemilik.
- **Angka dihitung `src/lib/analytics`**, lalu dikirim ke AI sebagai data jadi. AI tidak diminta menghitung.
- **Setiap panggilan dicek batasnya dan dicatat** di `AiRun`. Panggilan berbiaya (termasuk set uji) hanya dengan persetujuan pemilik.
- SDK resmi `@anthropic-ai/sdk` 1.x, model default `claude-opus-5-5`.

## Fitur

`AI_FEATURES` di `src/features/ai/features.ts`. Satu fitur = satu tombol + satu prompt di `src/features/ai/prompts/`.

| Id | Label | Target | `max_tokens` |
| --- | --- | --- | --- |
| `idea-expand` | Kembangkan ide | `IDEA` | 8.000 |
| `project-ideas` | Ide dari proyek | `PROJECT` | 10.000 |
| `hook` | Hook | `CONTENT` | 6.000 |
| `script` | Script & shot list | `CONTENT` | 16.000 |
| `caption` | Caption & hashtag | `POST` | 8.000 |
| `artwork-photos` | Karya dari foto | `ARTWORK` | 12.000 |
| `review-draft` | Draf ringkasan | `REVIEW` | 8.000 |
| `post-why` | Kenapa? | `POST` | 6.000 |

Semua memakai effort `medium`. `review-draft` dan `post-why` adalah fitur analisis (Fase 5); datanya dari `src/features/ai/analysis-context.ts`.

## Alur panggilan

```mermaid
sequenceDiagram
  participant P as Panel Bantu AI
  participant R as POST /studio/ai
  participant S as run.ts
  participant D as PostgreSQL
  participant C as Claude API
  P->>R: JSON fitur, input, instruksi
  R->>R: requireAdmin, tolak lintas situs, maks 64 KB
  R->>S: runAiRequest
  S->>S: validasi input Zod, cek kunci API
  S->>D: Panduan AI, taksonomi, data per fitur
  S->>D: reserveAiRun - cek batas, baris RUNNING
  S->>C: stream dengan prompt sistem ter-cache
  C-->>S: potongan JSON
  S-->>P: event partial tiap 150 ms
  S->>S: cek stop_reason, JSON.parse, Zod, normalize
  S->>D: AiRun OK + token + biaya
  S-->>P: event done
```

1. **Panel** (`src/features/ai/components/`, hook `useAiAssist`) mengirim `POST /studio/ai` berisi fitur, input form (termasuk field yang belum disimpan), instruksi tambahan, dan hasil sebelumnya untuk Buat ulang.
2. **Route** `src/app/studio/ai/route.ts`: `requireAdmin()`, tolak lintas situs (403), body maks. 64 KB (413). Respons NDJSON dengan `Cache-Control: no-store, no-transform` dan `X-Accel-Buffering: no`, supaya potongan tidak ditahan kompresi atau proxy.
3. **`runAiFeature`** (`src/features/ai/run.ts`): validasi input dengan Zod per fitur; tanpa kunci API (dan bukan mode uji) → error; baca Panduan AI dan taksonomi; AI nonaktif → error (kecuali set uji); muat data lewat `CONTEXT_LOADERS`.
4. **`executeAiCall`**:
   - foto (jika fitur memakai foto) dibaca dari `UPLOAD_DIR` dan diperkecil ke sisi 1024 px WebP (`src/features/ai/photos.ts`);
   - teks pesan user disusun `composeUserText`;
   - `reserveAiRun` mencadangkan slot dengan biaya terburuk;
   - stream ke Claude (atau jawaban contoh di mode uji);
   - hasil sementara dikirim sebagai event `partial` paling cepat tiap 150 ms (pengurai JSON parsial sendiri di `partial-json.ts`);
   - setelah selesai: cek `stop_reason` (`refusal` → status REFUSED, `max_tokens` → error terpotong), `JSON.parse`, validasi Zod, `normalize` per fitur;
   - `AiRun` diperbarui (status, token, biaya, durasi, hasil), lalu event `done` berisi hasil, id run, dan biaya.
5. **Pakai:** pemilik menekan Pakai → form terisi (belum tersimpan), `markAiRunAccepted` menandai `AiRun.accepted = true`.

Menutup panel di tengah streaming membatalkan panggilan (`request.signal`); run tercatat `ERROR` dengan pesan "Dibatalkan." dan biaya token yang sudah terpakai. Pesan error bahasa Indonesia per jenis ada di `src/features/ai/errors.ts`.

## Panggilan ke Claude

`streamClaude` di `src/features/ai/client.ts` memakai `client.beta.messages.stream`:

- Klien: `maxRetries: 2`, `timeout` 5 menit.
- **Prompt sistem** = instruksi dasar (`base@1`, `src/features/ai/prompts/base.ts`) + Panduan AI yang dirender deterministik (`renderGuide` di `src/features/ai/guide.ts`), satu blok dengan `cache_control` ephemeral. Tanpa tanggal atau urutan acak, supaya cache kena.
- **Pesan user** berisi tugas dan data per permintaan, dibungkus tag `<tugas>`, `<data>`, `<hasil_sebelumnya>`, `<instruksi_tambahan>`. Teks dari pengguna di-escape (`escapeTags`: `<` di depan nama tag prompt diganti `‹`) supaya isi form tidak bisa membuka atau menutup tag.
- **Structured output:** `output_config.format` dari skema Zod per fitur, dikonversi sendiri oleh `src/features/ai/output-schema.ts` (helper SDK membuang `enum`). Pilihan pilar, format, dan tipe hook memakai enum nama yang aktif di database. Skema ikut menentukan cache, jadi buat skema yang stabil (mis. nomor foto, bukan id).
- **Thinking** adaptif bawaan Opus 5.5; jangan kirim `thinking: disabled` atau `budget_tokens` (ditolak). Isi thinking tidak dikirim ke UI.
- **Fallback:** Opus dan Sonnet memakai `fallbacks: "default"` + beta `server-side-fallback-2026-07-01`, sehingga permintaan yang ditolak pengaman otomatis diulang di model cadangan. Haiku tidak.
- Setiap skema output punya field `notes`: AI menulis data yang kurang di situ, bukan mengarang.

## Data yang dikirim

`CONTEXT_LOADERS` di `src/features/ai/context.ts` menyusun data per fitur dari **daftar field yang diizinkan**:

- Id dari browser diterjemahkan ke nama di server; foto karya hanya milik karya itu.
- Field form yang belum disimpan ikut dikirim (mis. pilih tipe hook lalu Bantu AI).
- **Tidak pernah dikirim:** password, sesi, token, kode 2FA, harga, kontak, data pembeli.
- Fitur analisis menerima angka dari `getScoredPosts`, `groupScores`, `weeklySummary`, dan mesin aturan. Grup < 3 post dikirim tanpa median dengan label "data belum cukup" (`NOT_ENOUGH_DATA`). Aturan angka bersama ada di `src/features/ai/prompts/analysis-common.ts`.

## Batas biaya dan log

`reserveAiRun` di `src/features/ai/limits.ts`, dalam satu transaksi dengan `pg_advisory_xact_lock`:

1. Run `RUNNING` yang lebih tua dari 15 menit (server mati di tengah panggilan) diubah ke `ERROR`, biayanya tetap dihitung.
2. AI nonaktif → ditolak.
3. Panggilan hari ini (hari WIB) ≥ `AiGuide.dailyCallLimit` (default 100) → ditolak.
4. Biaya bulan ini (bulan WIB) ≥ `AiGuide.monthlyBudgetUsd` (default US$10) → ditolak.
5. Baris `AiRun` berstatus `RUNNING` dibuat dengan biaya terburuk (input perkiraan + `max_tokens`).

Karena kunci advisory, dua klik bersamaan tidak bisa sama-sama lolos sisa slot terakhir. Penolakan batas tidak membuat baris `AiRun`.

**Biaya** dihitung dari `usage.iterations` (per percobaan, dengan harga model yang menjalankannya), atau usage tingkat atas jika tidak ada iterasi. Harga per 1 juta token ada di `src/features/ai/models.ts` (input, output, tulis cache, baca cache); model tak dikenal memakai harga cadangan yang lebih mahal. Pengaturan → Panduan AI menampilkan ringkasan pemakaian (`summarizeAiUsage`, lihat [Analitik dan rumus](analitik.md#pemakaian-ai)).

`AiRun` tidak menyimpan isi prompt lengkap atau gambar; hanya metadata, token, biaya, status, pesan error, dan hasil.

## Mode uji

`AI_MOCK=1` (lihat [Variabel lingkungan](variabel-lingkungan.md#asisten-ai)):

- Semua fitur memakai jawaban contoh dari `src/features/ai/mock.ts` yang lolos skema, dialirkan bertahap, model `mock`, biaya 0.
- Tetap lewat cek batas dan tercatat di `AiRun`. Kunci API tidak dibutuhkan, tetapi AI tetap harus dinyalakan di Pengaturan.
- Instruksi tambahan khusus untuk menguji kegagalan: `uji:error`, `uji:tolak`, `uji:terpotong`, `uji:lambat`.
- Panel menampilkan badge "Mode uji".
- **Hanya situs lokal.** Mode uji aktif hanya jika `SITE_URL` kosong, localhost, atau `*.test`/`*.localhost` (`isLocalSiteUrl` di `src/lib/site.ts`, sama seperti `PAYMENT_MOCK`). Di situs publik, `AI_MOCK=1` membuat semua permintaan AI (dan `ai:eval`) ditolak dengan `AI_MESSAGES.mockBlocked`. Tidak ada jawaban contoh dan tidak ada panggilan API berbayar, dan Pengaturan → Panduan AI menampilkan peringatan.

## Prompt berversi

Setiap fitur punya file `src/features/ai/prompts/<fitur>.ts` (tipe `FeaturePrompt` di `prompts/types.ts`) berisi:

- `version` (mis. `hook@1`), `targetType`, `effort`, `maxTokens`, `initialEstimateUsd` (perkiraan biaya sebelum ada riwayat);
- skema `input` (Zod), teks `task`, skema `output`, `render` (data → teks), opsional `photos` dan `normalize`.

Versi prompt yang dicatat di `AiRun.promptVersion` adalah `<versi fitur>+base@1` (`promptVersionOf`).

`src/features/ai/prompts/prompts.test.ts` menyimpan hash teks setiap prompt per versi. **Mengubah teks tugas atau skema tanpa menaikkan versi membuat test gagal.** Naikkan versi (mis. `hook@2`) dan perbarui hash di test.

File prompt murni (tanpa database) dan tidak boleh diimpor komponen client, supaya teks prompt tidak masuk bundle browser.

## Set uji

`src/features/ai/evals/`: 10 kasus per fitur teks (`cases.ts`, `analysis-cases.ts`) dengan Panduan AI contoh (`fixtures.ts`). Kasus "Karya dari foto" memakai 10 karya berfoto terbaru di database. Pemeriksaan otomatis (`checks.ts`) menandai hasil yang jelas salah (`error`) atau perlu dibaca manual (`warn`), mis. kata yang dihindari dan set hashtag; kualitas gaya bahasa tetap dinilai manual dari laporan. Laporan markdown (`report.ts`) ditulis ke `.ai-evals/`.

```powershell
npm run ai:eval -- hook --batas 2                # rencana + perkiraan biaya, tanpa panggilan
npm run ai:eval -- hook --batas 2 --konfirmasi   # BERBIAYA: memanggil API
$env:AI_MOCK="1"; npm run ai:eval -- semua --konfirmasi   # mode uji, biaya 0
```

- Tanpa `--konfirmasi`: hanya rencana. Dengan `--konfirmasi`: **berbiaya** (kecuali `AI_MOCK=1`), ikut batas, tercatat `targetType = EVAL`.
- Minta persetujuan pemilik sebelum menjalankan dengan `--konfirmasi` tanpa mode uji.
- Skrip hanya membaca `.env`, bukan `.env.local`. Opsi lengkap di [Skrip](skrip.md#asisten-ai).

## Test

- Test tidak pernah memanggil API asli. Test integrasi me-mock `./client` (`streamClaude`, `hasAnthropicKey`, `isAiMockMode`).
- `src/features/ai/run.int.test.ts`: alur penuh, termasuk penolakan, terpotong, dan batal.
- `src/features/ai/evals/runner.int.test.ts`: runner set uji dalam mode uji.
- Test batas: 5 permintaan paralel dengan sisa 1 slot → hanya 1 dikirim.

## Menambah fitur AI

1. Tambahkan id dan label di `AI_FEATURES` dan `AI_FEATURE_LABELS` (`src/features/ai/features.ts`).
2. Buat `src/features/ai/prompts/<fitur>.ts` (`version` `<fitur>@1`) dan daftarkan di `FEATURE_PROMPTS` (`prompts/index.ts`). Tambah hash di `prompts.test.ts`.
3. Tambahkan pengambil data di `CONTEXT_LOADERS` (`src/features/ai/context.ts`), hanya field yang diizinkan.
4. Tambahkan jawaban contoh di `src/features/ai/mock.ts` dan kasus di `src/features/ai/evals/`.
5. Di komponen, pakai `useAiAssist(fitur)` + `AiAssistPanel`. Tombol hanya tampil jika AI aktif (`AiStatusProvider`).
6. Test: input tidak valid, data yang tidak boleh dikirim, dan hasil yang dinormalisasi.
7. Perbarui halaman ini dan [Asisten AI (panduan)](../panduan/10-asisten-ai.md).

## Terkait

- [Asisten AI (panduan)](../panduan/10-asisten-ai.md)
- [Keamanan](keamanan.md#asisten-ai)
- [Variabel lingkungan](variabel-lingkungan.md)
- [Skrip](skrip.md#asisten-ai)
- [Analitik dan rumus](analitik.md)
