// Tautan dan gambar dokumentasi (Fase 9, G9): tautan relatif dan gambar tidak boleh rusak, setiap gambar
// punya teks alternatif, setiap gambar di docs/gambar/ dipakai dokumen dan ada di daftar screenshot.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SHOTS } from "./shots";

const ROOT = path.resolve(__dirname, "..", "..");
const DOCS = path.join(ROOT, "docs");
const IMAGES = path.join(DOCS, "gambar");

function walk(dir: string, ext: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full, ext) : name.endsWith(ext) ? [full] : [];
  });
}

const MARKDOWN = [path.join(ROOT, "README.md"), ...walk(DOCS, ".md")];

/** Isi Markdown tanpa blok kode dan kode inline (contoh tautan di templat tidak ikut dicek). */
export function stripCode(markdown: string): string {
  return markdown.replace(/^(```|~~~)[\s\S]*?^\1/gm, "").replace(/`[^`\n]*`/g, "");
}

export type MarkdownLink = { image: boolean; text: string; href: string; line: number };

export function extractLinks(markdown: string): MarkdownLink[] {
  const links: MarkdownLink[] = [];
  const lines = stripCode(markdown).split("\n");
  const pattern = /(!?)\[((?:[^\]\\]|\\.)*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
  lines.forEach((line, index) => {
    for (const match of line.matchAll(pattern)) {
      links.push({ image: match[1] === "!", text: match[2], href: match[3], line: index + 1 });
    }
  });
  return links;
}

/** Slug judul seperti GitHub: huruf kecil, tanda baca dibuang, spasi jadi "-", judul kembar diberi -1, -2. */
export function headingSlugs(markdown: string): Set<string> {
  const slugs = new Set<string>();
  const counts = new Map<string, number>();
  for (const line of markdown.replace(/^(```|~~~)[\s\S]*?^\1/gm, "").split("\n")) {
    const match = line.match(/^#{1,6}\s+(.*?)\s*#*\s*$/);
    if (!match) continue;
    // Isi kode inline dipakai apa adanya (GitHub mempertahankan "_" di `AI_MOCK`); di luar kode, penanda
    // tebal/miring dibuang, tetapi "_" di tengah kata tetap.
    const text = match[1]
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/<[^>]+>/g, "")
      .split(/(`[^`]*`)/)
      .map((part) =>
        part.startsWith("`")
          ? part.slice(1, -1)
          : part.replace(/[*~]/g, "").replace(/(^|[^\p{L}\p{N}])_+|_+(?=[^\p{L}\p{N}]|$)/gu, "$1"),
      )
      .join("");
    const base = text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "").replace(/ /g, "-");
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    slugs.add(seen === 0 ? base : `${base}-${seen}`);
  }
  return slugs;
}

const isExternal = (href: string) => /^[a-z][a-z0-9+.-]*:/i.test(href);

describe("pembantu test tautan", () => {
  it("mengabaikan tautan di blok kode dan kode inline", () => {
    const md = "[a](a.md)\n```\n[b](b.md)\n```\n`[c](c.md)` ![d](d.webp)";
    expect(extractLinks(md).map((l) => l.href)).toEqual(["a.md", "d.webp"]);
  });

  it("membuat slug judul seperti GitHub", () => {
    const slugs = headingSlugs("# Panduan pengguna\n## Langkah: isi metrik H+1\n## Tips\n## Tips\n## `kode` dan [tautan](x.md)");
    expect([...slugs]).toEqual(["panduan-pengguna", "langkah-isi-metrik-h1", "tips", "tips-1", "kode-dan-tautan"]);
    expect([...headingSlugs("## `AI_MOCK` dan _miring_ snake_case")]).toEqual(["ai_mock-dan-miring-snake_case"]);
  });
});

describe("dokumentasi", () => {
  const usedImages = new Set<string>();
  const problems: string[] = [];

  for (const file of MARKDOWN) {
    const markdown = readFileSync(file, "utf8");
    const rel = path.relative(ROOT, file).replace(/\\/g, "/");
    for (const link of extractLinks(markdown)) {
      if (isExternal(link.href)) continue;
      const [rawPath, anchor] = link.href.split("#");
      const target = rawPath ? path.resolve(path.dirname(file), decodeURIComponent(rawPath)) : file;
      const where = `${rel}:${link.line}`;
      if (!existsSync(target)) {
        problems.push(`${where} tautan rusak: ${link.href}`);
        continue;
      }
      if (link.image) {
        if (!link.text.trim()) problems.push(`${where} gambar tanpa teks alternatif: ${link.href}`);
        usedImages.add(path.normalize(target));
      }
      if (anchor && target.endsWith(".md") && !headingSlugs(readFileSync(target, "utf8")).has(anchor)) {
        problems.push(`${where} judul tidak ditemukan: ${link.href}`);
      }
    }
  }

  it("tautan relatif, judul tujuan, dan gambar tidak rusak; gambar punya teks alternatif", () => {
    expect(problems).toEqual([]);
  });

  it("setiap gambar di docs/gambar dipakai dokumen", () => {
    const unused = walk(IMAGES, ".webp")
      .filter((file) => !usedImages.has(path.normalize(file)))
      .map((file) => path.relative(ROOT, file).replace(/\\/g, "/"));
    expect(unused).toEqual([]);
  });

  it("gambar di docs/gambar sama dengan daftar screenshot (scripts/docs/shots.ts)", () => {
    const listed = SHOTS.map((shot) => `${shot.file}.webp`).sort();
    const onDisk = walk(IMAGES, ".webp")
      .map((file) => path.relative(IMAGES, file).replace(/\\/g, "/"))
      .sort();
    expect(onDisk).toEqual(listed);
  });

  it("nama file screenshot mengikuti aturan dan tidak kembar", () => {
    const files = SHOTS.map((shot) => shot.file);
    expect(new Set(files).size).toBe(files.length);
    for (const shot of SHOTS) {
      expect(shot.file).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*\/[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(shot.alt.trim().length).toBeGreaterThan(10);
      if (shot.viewport === "mobile") expect(shot.file).toMatch(/-hp(-gelap)?$/);
      else expect(shot.file).not.toMatch(/-hp(-gelap)?$/);
      if (shot.mode === "dark") expect(shot.file).toMatch(/-gelap$/);
      else expect(shot.file).not.toMatch(/-gelap$/);
    }
  });
});
