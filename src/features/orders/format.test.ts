import { describe, expect, it } from "vitest";
import {
  buyerMailtoHref,
  buyerWhatsappHref,
  formatPhoneLocal,
  paymentProviderLabel,
  paymentTypeLabel,
  shippingAddressText,
} from "./format";

const order = {
  buyerName: "Budi Santoso",
  buyerPhone: "6281234567890",
  address: "Jl. Melati No. 5, RT 01/RW 02",
  district: "Coblong",
  city: "Bandung",
  province: "JB",
  postalCode: "40132",
};

describe("formatPhoneLocal", () => {
  it("62… → 08… dikelompokkan", () => {
    expect(formatPhoneLocal("6281234567890")).toBe("0812-3456-7890");
    expect(formatPhoneLocal("628123456789")).toBe("0812-3456-789");
    expect(formatPhoneLocal("6281234567")).toBe("0812-3456-7");
  });

  it("selain 62… apa adanya", () => {
    expect(formatPhoneLocal("12345")).toBe("12345");
  });
});

describe("shippingAddressText", () => {
  it("blok siap tempel: nama, WA, alamat, kecamatan + kota, provinsi + kode pos", () => {
    expect(shippingAddressText(order)).toBe(
      ["Budi Santoso", "WA 0812-3456-7890", "Jl. Melati No. 5, RT 01/RW 02", "Kec. Coblong, Bandung", "Jawa Barat 40132"].join("\n"),
    );
  });

  it("alamat beberapa baris dipertahankan (baris kosong dibuang), awalan Kec. tidak dobel", () => {
    const text = shippingAddressText({
      ...order,
      address: "Jl. Melati No. 5\r\n\r\n  Blok C  ",
      district: "Kecamatan Coblong",
      province: "XX",
    });
    expect(text.split("\n")).toEqual([
      "Budi Santoso",
      "WA 0812-3456-7890",
      "Jl. Melati No. 5",
      "Blok C",
      "Kecamatan Coblong, Bandung",
      "XX 40132",
    ]);
    expect(shippingAddressText({ ...order, district: "kec. coblong" })).toContain("kec. coblong, Bandung");
  });
});

describe("tautan kontak", () => {
  it("wa.me dengan sapaan + kode pesanan", () => {
    const href = buyerWhatsappHref("6281234567890", "Budi", "GSK-261202-7F3K");
    expect(href).toBe(`https://wa.me/6281234567890?text=${encodeURIComponent("Halo Budi, ini tentang pesanan GSK-261202-7F3K.")}`);
    expect(buyerWhatsappHref("123", "Budi", "GSK")).toBeNull();
  });

  it("mailto dengan subjek kode pesanan", () => {
    expect(buyerMailtoHref("budi@contoh.id", "GSK-261202-7F3K")).toBe(
      "mailto:budi@contoh.id?subject=Pesanan%20GSK-261202-7F3K&body=",
    );
  });
});

describe("label pembayaran", () => {
  it("penyedia + mode server", () => {
    expect(paymentProviderLabel("MOCK", "mock")).toBe("Mode uji (tanpa uang sungguhan)");
    expect(paymentProviderLabel("MIDTRANS", "sandbox")).toBe("Midtrans (sandbox)");
    expect(paymentProviderLabel("MIDTRANS", "production")).toBe("Midtrans (production)");
    expect(paymentProviderLabel("MIDTRANS", null)).toBe("Midtrans");
  });

  it("metode: garis bawah jadi spasi", () => {
    expect(paymentTypeLabel("bank_transfer")).toBe("bank transfer");
    expect(paymentTypeLabel(null)).toBeNull();
  });
});
