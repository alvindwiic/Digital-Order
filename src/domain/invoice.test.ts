import { describe, expect, it } from "vitest";
import { nextInvoiceCode, wibDateKey } from "./invoice";

describe("invoice", () => {
  it("memakai tanggal WIB (23:30 UTC sudah hari berikutnya di WIB)", () => {
    expect(wibDateKey(new Date("2026-12-15T23:30:00Z"))).toBe("20261216");
  });
  it("urut per hari dan tidak bentrok setelah ada nomor yang hilang", () => {
    const now = new Date("2026-12-15T07:00:00Z");
    expect(nextInvoiceCode([], now)).toBe("INV-20261215-0001");
    expect(
      nextInvoiceCode(
        [
          { invoiceCode: "INV-20261215-0001" },
          { invoiceCode: "INV-20261215-0003" },
          { invoiceCode: "INV-20261214-0009" },
        ],
        now,
      ),
    ).toBe("INV-20261215-0004");
  });
});
