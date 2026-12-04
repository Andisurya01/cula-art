import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Atribut aksesibilitas untuk kontrol di dalam `CheckoutField`. */
export type FieldA11y = {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

/**
 * Field form checkout: label terhubung (`htmlFor`), petunjuk dan pesan galat terhubung ke kontrol lewat
 * `aria-describedby`, `aria-invalid` saat galat. Galat menggantikan petunjuk (petunjuk ber-`live`
 * tetap diumumkan, mis. ongkir provinsi terpilih).
 */
export function CheckoutField({
  id,
  label,
  hint,
  error,
  live = false,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: React.ReactNode;
  error?: string;
  /** Petunjuk berubah sesuai isian (diumumkan pembaca layar). */
  live?: boolean;
  className?: string;
  children: (a11y: FieldA11y) => React.ReactNode;
}) {
  const hintId = `${id}-petunjuk`;
  const errorId = `${id}-galat`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <label htmlFor={id} className="text-body-sm font-medium">
        {label}
      </label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": describedBy })}
      {error && (
        <p id={errorId} className="text-body-sm text-destructive">
          {error}
        </p>
      )}
      {hint && (
        <div id={hintId} aria-live={live ? "polite" : undefined} className="text-body-sm text-pretty text-muted-foreground">
          {hint}
        </div>
      )}
    </div>
  );
}

/** Kelas kontrol teks Galeri: tinggi 44 px (target sentuh), radius input token. */
export const fieldControlClass = "h-11";

/**
 * `<select>` bawaan browser (isian otomatis alamat dan daftar panjang di HP lebih andal daripada
 * menu kustom), bergaya sama dengan `Input`.
 */
export function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        className={cn(
          "h-11 w-full min-w-0 appearance-none rounded-input border border-input bg-card pr-10 pl-3.5 text-base text-card-foreground transition-colors outline-hidden focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  );
}
