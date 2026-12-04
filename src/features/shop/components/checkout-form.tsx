"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatPriceIdr } from "@/features/gallery/format";
import { callAction } from "@/lib/action-client";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { placeOrder } from "../checkout-actions";
import { shopCopy } from "../copy";
import type { PlaceOrderData, PlaceOrderResult } from "../orders";
import { PROVINCES } from "../provinces";
import type { CheckoutOptions } from "../queries";
import { CHECKOUT_LIMITS, checkoutSchema } from "../schema";
import { CartEmpty } from "./cart-empty";
import { blockerMessage } from "./cart-summary-card";
import {
  checkoutBlocker,
  estimateCheckout,
  findShippingZone,
  formatPaymentWindow,
  formFieldErrors,
  summarizeCart,
} from "./cart-logic";
import { CheckoutField, NativeSelect, fieldControlClass } from "./checkout-field";
import { CheckoutSummary } from "./checkout-summary";
import { OrderPlaced } from "./order-placed";
import { ContactLink, ShopNotice, shopCard } from "./shop-ui";
import { removeOrderedFromCart, useCart, useHydrated } from "./use-cart";

const copy = shopCopy.checkout;
const f = copy.fields;

// Skema checkout yang sama dengan server, tanpa `items` (diambil dari keranjang saat dikirim).
// `raw`: nilai form dikirim apa adanya; server memvalidasi + menormalkan ulang (WhatsApp, catatan).
const checkoutFormSchema = checkoutSchema.omit({ items: true });
type CheckoutFields = z.input<typeof checkoutFormSchema>;

export type CheckoutFormOptions = Pick<CheckoutOptions, "paymentMode" | "paymentWindowMin" | "zones">;

/** Tautan dokumen hukum di persetujuan: tab baru supaya isian form tidak hilang. */
function LegalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="rounded-button font-medium text-foreground underline underline-offset-4 outline-hidden hover:no-underline focus-visible:ring-3 focus-visible:ring-ring"
    >
      {children}
      <span className="sr-only">{` ${copy.newTab}`}</span>
    </a>
  );
}

/**
 * Form checkout tamu (S3): data pengiriman, ringkasan pesanan dengan ongkir per zona yang langsung
 * terlihat, persetujuan Syarat & Ketentuan, lalu `placeOrder` → halaman bayar. Angka di layar hanya
 * perkiraan; server menghitung ulang. Data pembeli tidak pernah ditulis ke console atau storage.
 */
export function CheckoutForm({ options }: { options: CheckoutFormOptions }) {
  const { state: cart, reload } = useCart();
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
  const [placed, setPlaced] = useState<PlaceOrderData | null>(null);
  const [unavailableNotice, setUnavailableNotice] = useState(false);
  // Galat server tanpa field (toko tutup, batas laju, pembayaran gagal dibuat): tetap tampil di dekat tombol
  // dan menerima fokus, bukan hanya toast yang hilang sendiri. Objek baru tiap galat → efek fokus jalan lagi.
  const [serverError, setServerError] = useState<{ message: string } | null>(null);
  const serverErrorRef = useRef<HTMLDivElement>(null);
  const submitting = useRef(false);

  useEffect(() => {
    if (serverError) serverErrorRef.current?.focus();
  }, [serverError]);

  const form = useForm<CheckoutFields, unknown, CheckoutFields>({
    resolver: zodResolver(checkoutFormSchema, undefined, { raw: true }),
    defaultValues: { name: "", email: "", phone: "", address: "", city: "", district: "", postalCode: "", note: "" },
  });
  const { register, control, formState } = form;
  const { errors } = formState;
  const province = useWatch({ control, name: "province" });

  const view = cart.status === "ready" ? cart.view : null;
  const summary = view ? summarizeCart(view) : null;
  const zone = findShippingZone(province, options.zones);
  const provinceChosen = !!province;
  const noZone = provinceChosen && !zone;
  const estimate = summary ? estimateCheckout(summary.subtotalIdr, zone) : null;
  const blocker = view ? checkoutBlocker(view) : null;
  const ready = cart.status === "ready" && !cart.refreshing;
  const canSubmit = hydrated && ready && !pending && blocker === null && !noZone;
  const windowText = formatPaymentWindow(options.paymentWindowMin);

  async function submit(values: CheckoutFields) {
    if (submitting.current || !summary || summary.buyableSlugs.length === 0) return;
    submitting.current = true;
    setPending(true);
    setUnavailableNotice(false);
    setServerError(null);
    const items = summary.buyableSlugs;
    // `callAction` menjaga form saat jaringan putus; hasilnya tetap bentuk PlaceOrderResult.
    const result = (await callAction(() => placeOrder({ ...values, items }))) as PlaceOrderResult;
    if (result.ok) {
      removeOrderedFromCart(items);
      setPlaced(result.data);
      window.location.assign(result.data.paymentUrl);
      return; // tetap "pending": tidak bisa dikirim ulang selama berpindah ke halaman bayar
    }
    submitting.current = false;
    setPending(false);
    toast.error(result.error);
    formFieldErrors(result.fieldErrors).forEach(([name, message], i) => {
      form.setError(name, { type: "server", message }, { shouldFocus: i === 0 });
    });
    if (result.unavailable?.length) {
      setUnavailableNotice(true);
      reload();
    } else if (!result.fieldErrors || Object.keys(result.fieldErrors).length === 0) {
      setServerError({ message: result.error });
    }
  }

  // handleSubmit dipanggil di dalam event (bukan saat render): validasi Zod, fokus ke galat pertama.
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    void form.handleSubmit(submit)(event);
  }

  if (placed) return <OrderPlaced code={placed.code} paymentUrl={placed.paymentUrl} statusUrl={placed.statusUrl} />;

  if (cart.status === "empty") {
    return <CartEmpty id="checkout-kosong" first={copy.emptyTitle} second={copy.emptySecond} description={copy.emptyDescription} />;
  }

  const submitBlockedId = "checkout-alasan";
  const submitBlocked = blocker ?? (noZone ? "no_zone" : null);

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      method="post"
      aria-label={copy.formLabel}
      className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12"
    >
      <div className="grid min-w-0 gap-10 lg:col-span-7">
        <fieldset className="grid gap-5">
          <legend className="mb-5 w-full border-b border-border pb-4 font-heading text-h5">{copy.contactLegend}</legend>
          <CheckoutField id="checkout-nama" label={f.name} error={errors.name?.message}>
            {(a11y) => (
              <Input
                {...a11y}
                autoComplete="name"
                autoCapitalize="words"
                maxLength={CHECKOUT_LIMITS.name}
                className={fieldControlClass}
                {...register("name")}
              />
            )}
          </CheckoutField>
          <div className="grid gap-5 sm:grid-cols-2">
            <CheckoutField id="checkout-email" label={f.email} hint={f.emailHint} error={errors.email?.message}>
              {(a11y) => (
                <Input
                  {...a11y}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={CHECKOUT_LIMITS.email}
                  className={fieldControlClass}
                  {...register("email")}
                />
              )}
            </CheckoutField>
            <CheckoutField id="checkout-whatsapp" label={f.phone} hint={f.phoneHint} error={errors.phone?.message}>
              {(a11y) => (
                <Input
                  {...a11y}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={24}
                  className={fieldControlClass}
                  {...register("phone")}
                />
              )}
            </CheckoutField>
          </div>
        </fieldset>

        <fieldset className="grid gap-5">
          <legend className="mb-5 w-full border-b border-border pb-4 font-heading text-h5">{copy.addressLegend}</legend>
          <CheckoutField id="checkout-alamat" label={f.address} hint={f.addressHint} error={errors.address?.message}>
            {(a11y) => (
              <Textarea
                {...a11y}
                rows={3}
                autoComplete="street-address"
                maxLength={CHECKOUT_LIMITS.address}
                className="min-h-24"
                {...register("address")}
              />
            )}
          </CheckoutField>
          <div className="grid gap-5 sm:grid-cols-2">
            <CheckoutField
              id="checkout-provinsi"
              label={f.province}
              error={errors.province?.message}
              live
              hint={
                zone ? (
                  <>
                    {copy.shippingZone(zone.name)}: <span className="font-medium text-foreground">{formatPriceIdr(zone.feeIdr)}</span>
                  </>
                ) : noZone ? (
                  <span className="text-foreground">
                    {shopCopy.common.noShippingZone}{" "}
                    <Link
                      href={routes.gallery.about}
                      className="rounded-button font-medium underline underline-offset-4 outline-hidden hover:no-underline focus-visible:ring-3 focus-visible:ring-ring"
                    >
                      {shopCopy.common.contactVia}
                    </Link>
                  </span>
                ) : undefined
              }
            >
              {(a11y) => (
                <NativeSelect {...a11y} autoComplete="address-level1" defaultValue="" {...register("province")}>
                  <option value="" disabled>
                    {f.provincePlaceholder}
                  </option>
                  {PROVINCES.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </CheckoutField>
            <CheckoutField id="checkout-kota" label={f.city} error={errors.city?.message}>
              {(a11y) => (
                <Input
                  {...a11y}
                  autoComplete="address-level2"
                  maxLength={CHECKOUT_LIMITS.city}
                  className={fieldControlClass}
                  {...register("city")}
                />
              )}
            </CheckoutField>
            <CheckoutField id="checkout-kecamatan" label={f.district} error={errors.district?.message}>
              {(a11y) => (
                <Input
                  {...a11y}
                  autoComplete="address-level3"
                  maxLength={CHECKOUT_LIMITS.district}
                  className={fieldControlClass}
                  {...register("district")}
                />
              )}
            </CheckoutField>
            <CheckoutField id="checkout-kodepos" label={f.postalCode} error={errors.postalCode?.message}>
              {(a11y) => (
                <Input
                  {...a11y}
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={5}
                  className={fieldControlClass}
                  {...register("postalCode")}
                />
              )}
            </CheckoutField>
          </div>
          <CheckoutField id="checkout-catatan" label={f.note} hint={f.noteHint} error={errors.note?.message}>
            {(a11y) => (
              <Textarea {...a11y} rows={2} autoComplete="off" maxLength={CHECKOUT_LIMITS.note} {...register("note")} />
            )}
          </CheckoutField>
        </fieldset>

        <p className="text-body-sm text-pretty text-muted-foreground">
          {copy.privacyNote}{" "}
          <LegalLink href={routes.gallery.privacy}>{copy.privacyLink}</LegalLink>
        </p>
      </div>

      <aside aria-label={copy.summaryHeading} className="min-w-0 lg:sticky lg:top-28 lg:col-span-5">
        <div className={cn(shopCard, "grid gap-6")}>
          <CheckoutSummary
            cart={cart}
            summary={summary}
            estimate={estimate}
            zone={zone}
            provinceChosen={provinceChosen}
            onRetry={reload}
          />

          {unavailableNotice && (
            <ShopNotice tone="warning" role="alert">
              {copy.unavailableNotice}
            </ShopNotice>
          )}

          <div className="grid gap-4 border-t border-border pt-5">
            <Controller
              control={control}
              name="agreeTerms"
              render={({ field, fieldState }) => (
                <div className="grid gap-2">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      ref={field.ref}
                      id="checkout-setuju"
                      name={field.name}
                      checked={field.value === true}
                      onCheckedChange={(checked) => field.onChange(checked === true)}
                      onBlur={field.onBlur}
                      aria-invalid={!!fieldState.error}
                      aria-describedby={fieldState.error ? "checkout-setuju-galat" : undefined}
                      className="mt-0.5"
                    />
                    <label htmlFor="checkout-setuju" className="text-body-sm text-pretty">
                      {copy.agreePrefix}
                      <LegalLink href={routes.gallery.terms}>{copy.terms}</LegalLink>
                      {copy.agreeMiddle}
                      <LegalLink href={routes.gallery.privacy}>{copy.privacy}</LegalLink>
                      {copy.agreeAnd}
                      <LegalLink href={routes.gallery.returns}>{copy.returns}</LegalLink>
                      {copy.agreeSuffix}
                    </label>
                  </div>
                  {fieldState.error?.message && (
                    <p id="checkout-setuju-galat" className="text-body-sm text-destructive">
                      {fieldState.error.message}
                    </p>
                  )}
                </div>
              )}
            />

            <p className="text-body-sm text-pretty text-muted-foreground">
              {options.paymentMode === "mock" ? copy.paymentNoteMock(windowText) : copy.paymentNote(windowText)}
            </p>

            {submitBlocked && submitBlocked !== "no_zone" && (
              <ShopNotice
                id={submitBlockedId}
                tone="warning"
                actions={submitBlocked === "no_buyable" ? undefined : <ContactLink />}
              >
                {blockerMessage(submitBlocked)}
              </ShopNotice>
            )}

            {serverError && (
              <div ref={serverErrorRef} tabIndex={-1} className="rounded-card-nested outline-none">
                <ShopNotice tone="warning" role="alert" actions={<ContactLink />}>
                  {serverError.message}
                </ShopNotice>
              </div>
            )}

            {/* Saat mengirim: aria-disabled (bukan disabled) supaya fokus keyboard tidak lepas ke <body>;
                kiriman ganda dicegah `submitting`. */}
            <Button
              type="submit"
              size="lg"
              arrow={!pending}
              disabled={!canSubmit && !pending}
              aria-disabled={pending || undefined}
              aria-describedby={
                submitBlocked === "no_zone" ? "checkout-provinsi-petunjuk" : submitBlocked ? submitBlockedId : undefined
              }
              className="w-full"
            >
              {pending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
              {pending ? copy.submitting : copy.submit}
            </Button>
          </div>
        </div>
      </aside>
    </form>
  );
}
