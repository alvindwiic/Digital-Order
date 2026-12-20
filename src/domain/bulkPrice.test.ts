import { describe, expect, it } from "vitest";
import { createSeed } from "../data/seed";
import {
  applyBulkChange,
  computeNewValue,
  previewBulkChange,
  undoBulkChange,
  type BulkChange,
} from "./bulkPrice";
import { DomainError, type Product } from "./types";

const products = createSeed().products;
const gameCostUp18: BulkChange = {
  category: "game-topup",
  field: "baseCost",
  mode: { kind: "percent", bps: 1800 },
};
const codeOf = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (e) {
    return e instanceof DomainError ? e.code : "bukan-domain-error";
  }
  return undefined;
};

describe("computeNewValue", () => {
  it("persen memakai integer dan dibulatkan ke rupiah terdekat (.5 ke atas)", () => {
    expect(computeNewValue(18000, { kind: "percent", bps: 1800 })).toBe(21240);
    expect(computeNewValue(18000, { kind: "percent", bps: 1 })).toBe(18002); // 18001,8
    expect(computeNewValue(10, { kind: "percent", bps: 500 })).toBe(11); // 10,5 dibulatkan ke atas
    expect(computeNewValue(18000, { kind: "percent", bps: -1000 })).toBe(16200);
  });
  it("nominal menambah atau mengurangi, dan tidak menghasilkan -0", () => {
    expect(computeNewValue(18000, { kind: "nominal", amount: -2000 })).toBe(
      16000,
    );
    expect(
      Object.is(computeNewValue(1000, { kind: "nominal", amount: -1000 }), 0),
    ).toBe(true);
  });
});

describe("previewBulkChange", () => {
  it("contoh desain: modal game top-up naik 18% → 2 dari 3 produk menjadi rugi", () => {
    const rows = previewBulkChange(products, gameCostUp18);
    expect(rows.map((r) => r.product.id)).toEqual(["p1", "p2", "p3"]);
    const byId = Object.fromEntries(rows.map((r) => [r.product.id, r]));
    expect(byId.p1).toMatchObject({
      oldValue: 18000,
      newValue: 21240,
      becomesLoss: false,
    });
    expect(byId.p1?.before.netProfit).toBe(3450);
    expect(byId.p1?.after.netProfit).toBe(210); // sehat tapi tipis
    expect(byId.p2?.after.netProfit).toBe(-635);
    expect(byId.p3?.after.netProfit).toBe(-1100);
    expect(rows.filter((r) => r.becomesLoss).map((r) => r.product.id)).toEqual([
      "p2",
      "p3",
    ]);
  });
  it("mengubah harga jual menghitung ulang fee dari harga baru", () => {
    const [row] = previewBulkChange(products, {
      category: "game-topup",
      field: "sellingPrice",
      mode: { kind: "nominal", amount: 3000 },
    });
    expect(row?.newValue).toBe(25000); // 86 Diamonds 22.000 + 3.000
    expect(row?.after.fee).toBe(625); // 2,5% dari 25.000
    expect(row?.after.netProfit).toBe(25000 - 18000 - 625);
  });
  it("kategori semua mencakup semua produk aktif; produk arsip dilewati", () => {
    expect(
      previewBulkChange(products, { ...gameCostUp18, category: "all" }),
    ).toHaveLength(8);
    const archived: Product[] = products.map((p) =>
      p.id === "p1" ? { ...p, archivedAt: "2026-12-01T00:00:00.000Z" } : p,
    );
    expect(
      previewBulkChange(archived, gameCostUp18).map((r) => r.product.id),
    ).toEqual(["p2", "p3"]);
  });
  it("hasil negatif ditandai tidak valid dan margin tidak dihitung dari nilai itu", () => {
    const rows = previewBulkChange(products, {
      category: "game-topup",
      field: "baseCost",
      mode: { kind: "nominal", amount: -20000 },
    });
    expect(rows.find((r) => r.product.id === "p1")).toMatchObject({
      valid: false,
      changed: false,
    });
    expect(rows.find((r) => r.product.id === "p3")).toMatchObject({
      valid: true,
      newValue: 90000,
    });
  });
  it('produk yang sudah rugi dan tetap rugi bukan "menjadi rugi"', () => {
    const rows = previewBulkChange(products, {
      category: "digital-voucher",
      field: "baseCost",
      mode: { kind: "percent", bps: 500 },
    });
    const steam = rows.find((r) => r.product.id === "p4");
    expect(steam).toMatchObject({ wasLoss: true, becomesLoss: false });
  });
});

describe("applyBulkChange", () => {
  it("hanya produk yang nilainya berubah, dengan data undo", () => {
    const { changed, undo } = applyBulkChange(products, gameCostUp18);
    expect(changed.map((p) => [p.id, p.baseCost])).toEqual([
      ["p1", 21240],
      ["p2", 28910],
      ["p3", 129800],
    ]);
    expect(undo.entries[1]).toEqual({
      productId: "p2",
      field: "baseCost",
      before: 24500,
      applied: 28910,
    });
  });
  it("menolak hasil negatif, kategori kosong, dan perubahan yang tidak mengubah apa pun", () => {
    expect(
      codeOf(() =>
        applyBulkChange(products, {
          category: "game-topup",
          field: "baseCost",
          mode: { kind: "nominal", amount: -20000 },
        }),
      ),
    ).toBe("invalid_bulk_change");
    expect(
      codeOf(() =>
        applyBulkChange(
          products.filter((p) => p.category !== "design-template"),
          { ...gameCostUp18, category: "design-template" },
        ),
      ),
    ).toBe("invalid_bulk_change");
    expect(
      codeOf(() =>
        applyBulkChange(products, {
          ...gameCostUp18,
          mode: { kind: "percent", bps: 0 },
        }),
      ),
    ).toBe("invalid_bulk_change");
  });
});

describe("undoBulkChange", () => {
  it("mengembalikan nilai awal persis", () => {
    const { changed, undo } = applyBulkChange(products, gameCostUp18);
    const after = products.map((p) => changed.find((c) => c.id === p.id) ?? p);
    const restored = undoBulkChange(after, undo);
    expect(restored.map((p) => [p.id, p.baseCost])).toEqual([
      ["p1", 18000],
      ["p2", 24500],
      ["p3", 110000],
    ]);
  });
  it("dibatalkan seluruhnya bila ada produk yang sudah diubah setelah simulasi", () => {
    const { changed, undo } = applyBulkChange(products, gameCostUp18);
    const after = products
      .map((p) => changed.find((c) => c.id === p.id) ?? p)
      .map((p) => (p.id === "p2" ? { ...p, baseCost: 30000 } : p));
    expect(codeOf(() => undoBulkChange(after, undo))).toBe(
      "invalid_bulk_change",
    );
  });
});
