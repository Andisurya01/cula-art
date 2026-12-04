// Kode pesanan yang mudah dibaca dan token halaman status (S7). Tanpa Prisma/React/Next.

import { randomBytes, randomInt } from "node:crypto";
import { formatWib } from "@/lib/date";

export const ORDER_CODE_PREFIX = "GSK";
/** Tanpa huruf/angka yang mudah tertukar (0/O, 1/I/L, U). */
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const CODE_SUFFIX_LENGTH = 4;

/** `GSK-261130-7F3K`: tanggal WIB (yyMMdd) + 4 karakter acak. Bentrok ditangani pemanggil (unik di DB). */
export function generateOrderCode(now: Date, pick: (max: number) => number = randomInt): string {
  let suffix = "";
  for (let i = 0; i < CODE_SUFFIX_LENGTH; i++) suffix += CODE_ALPHABET[pick(CODE_ALPHABET.length)];
  return `${ORDER_CODE_PREFIX}-${formatWib(now, "yyMMdd")}-${suffix}`;
}

export const ORDER_CODE_PATTERN = /^GSK-\d{6}-[2-9A-HJKMNP-TV-Z]{4}$/;

/** Token status pesanan: 128 bit acak, base64url (22 karakter). Tidak bisa ditebak dari kode pesanan. */
export function generateStatusToken(): string {
  return randomBytes(16).toString("base64url");
}

/** Bentuk token yang sah; dipakai sebelum query supaya input aneh tidak sampai ke database. */
export function isStatusTokenShape(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{22}$/.test(value);
}
