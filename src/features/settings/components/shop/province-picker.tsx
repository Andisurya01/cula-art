"use client";

import { useId, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { PROVINCES } from "@/features/shop/provinces";
import { sortProvinceCodes } from "../../schema";

/**
 * Pilih provinsi zona: kotak centang 38 provinsi dengan pencarian (1 kolom di HP, 2 kolom mulai `sm`),
 * di dalam area gulir supaya tombol Simpan tetap dekat. Provinsi yang sudah ada di zona aktif lain diberi
 * keterangan nama zonanya (tetap bisa dicentang; server menolak bentrok jika zona ini aktif).
 */
export function ProvincePicker({
  value,
  onChange,
  owners,
  error,
}: {
  value: readonly string[];
  onChange: (codes: string[]) => void;
  /** Kode provinsi → nama zona aktif lain yang memuatnya. */
  owners: ReadonlyMap<string, string>;
  error?: string;
}) {
  const baseId = useId();
  const [query, setQuery] = useState("");
  const selected = new Set(value);
  const needle = query.trim().toLocaleLowerCase("id-ID");
  const visible = needle
    ? PROVINCES.filter((province) => province.name.toLocaleLowerCase("id-ID").includes(needle))
    : PROVINCES;
  const unowned = PROVINCES.filter((province) => !owners.has(province.code)).map((p) => p.code);
  const labelId = `${baseId}-label`;
  const errorId = `${baseId}-error`;

  function toggle(code: string, checked: boolean) {
    onChange(sortProvinceCodes(checked ? [...value, code] : value.filter((c) => c !== code)));
  }

  return (
    <div role="group" aria-labelledby={labelId} aria-describedby={error ? errorId : undefined} className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p id={labelId} className="text-sm font-medium">
          Provinsi
        </p>
        <p className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
          {value.length} dari {PROVINCES.length} dipilih
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari provinsi"
          aria-label="Cari provinsi"
          autoComplete="off"
          className="pl-9"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="xs"
          disabled={unowned.every((code) => selected.has(code))}
          onClick={() => onChange(sortProvinceCodes([...value, ...unowned]))}
        >
          Pilih yang belum punya zona
        </Button>
        <Button type="button" variant="ghost" size="xs" disabled={value.length === 0} onClick={() => onChange([])}>
          Kosongkan
        </Button>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-card-nested border px-4 py-3 text-sm text-muted-foreground">
          Tidak ada provinsi bernama &quot;{query.trim()}&quot;.
        </p>
      ) : (
        <ul className="grid max-h-72 grid-cols-1 gap-0.5 overflow-y-auto overscroll-contain rounded-card-nested border p-1.5 sm:grid-cols-2">
          {visible.map((province) => {
            const id = `${baseId}-${province.code}`;
            const owner = owners.get(province.code);
            return (
              <li key={province.code}>
                <label
                  htmlFor={id}
                  className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-input px-2.5 py-1.5 text-sm hover:bg-muted"
                >
                  <Checkbox
                    id={id}
                    checked={selected.has(province.code)}
                    onCheckedChange={(checked) => toggle(province.code, checked === true)}
                    aria-invalid={!!error}
                  />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block">{province.name}</span>
                    {owner && <span className="block text-caption text-muted-foreground">Zona {owner}</span>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      {error && (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
