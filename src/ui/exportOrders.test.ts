import { describe, expect, it } from "vitest";
import { createSeed } from "../data/seed";
import { csvCell, exportFileName, toCsv, toJson } from "./exportOrders";

describe("csvCell", () => {
  it("teks biasa apa adanya; koma, kutip, dan baris baru dibungkus dan di-escape", () => {
    expect(csvCell("Weekly Pass")).toBe("Weekly Pass");
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('dia bilang "ok"')).toBe('"dia bilang ""ok"""');
    expect(csvCell("baris1\nbaris2")).toBe('"baris1\nbaris2"');
  });
  it("mencegah CSV injection pada teks, tetapi angka negatif tetap angka", () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("+628123456789")).toBe("'+628123456789");
    expect(csvCell(-4950)).toBe("-4950");
    expect(csvCell(17.5)).toBe("17.5");
  });
});

describe("toCsv / toJson", () => {
  const orders = createSeed().orders;
  it("BOM, satu baris header, dan satu baris per pesanan", () => {
    const csv = toCsv(orders);
    expect(csv.startsWith("\uFEFFInvoice,Dibuat (WIB),Produk")).toBe(true);
    const lines = csv.trimEnd().split("\r\n");
    expect(lines).toHaveLength(orders.length + 1);
  });
  it("baris pesanan rugi memuat laba negatif sebagai angka, pesanan batal bernilai nol", () => {
    const loss = orders.find(
      (o) => o.status === "completed" && o.invoiceCode === "INV-20261214-0001",
    )!;
    const [lossLine] = toCsv([loss]).split("\r\n").slice(1);
    expect(lossLine).toContain(",118000,");
    expect(lossLine).toContain(",-4950,-4.19");
    const cancelled = orders.find((o) => o.status === "cancelled")!;
    expect(toCsv([cancelled]).split("\r\n")[1]).toMatch(/,0,0,0,0$/);
  });
  it("waktu ditulis dalam WIB", () => {
    const o = orders.find((x) => x.invoiceCode === "INV-20261215-0003")!;
    expect(toCsv([o])).toContain("2026-12-15 14:32");
  });
  it("JSON memuat data lengkap dan bisa dibaca kembali", () => {
    expect(JSON.parse(toJson(orders))).toEqual(orders);
  });
});

describe("exportFileName", () => {
  it("memakai tanggal dan jam WIB", () => {
    expect(exportFileName("csv", new Date("2026-12-15T07:32:00Z"))).toBe(
      "pesanan-20261215-1432.csv",
    );
    expect(exportFileName("json", new Date("2026-12-15T23:05:00Z"))).toBe(
      "pesanan-20261216-0605.json",
    );
  });
});
