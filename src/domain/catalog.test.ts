import { describe, expect, it } from "vitest";
import {
  adjustStock,
  createProduct,
  setArchived,
  updateProduct,
  type ProductInput,
} from "./catalog";
import { DomainError, type Product } from "./types";

const NOW = "2026-12-17T03:00:00.000Z";
const input = (over: Partial<ProductInput> = {}): ProductInput => ({
  name: "Netflix Gift Card 100K",
  category: "digital-voucher",
  baseCost: 90000,
  sellingPrice: 100000,
  paymentFeeBps: 250,
  stock: { kind: "limited", remaining: 10, lowThreshold: 5 },
  ...over,
});
const existing = (): Product =>
  createProduct(
    input({ name: "Canva Pro", stock: { kind: "unlimited" } }),
    [],
    "p-canva",
  );
const codeOf = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (e) {
    return e instanceof DomainError ? e.code : "bukan-domain-error";
  }
  return undefined;
};

describe("createProduct", () => {
  it("membuat produk aktif dengan nama dirapikan", () => {
    const p = createProduct(
      input({ name: "  Netflix Gift Card 100K  " }),
      [],
      "p1",
    );
    expect(p).toMatchObject({
      id: "p1",
      name: "Netflix Gift Card 100K",
      archivedAt: null,
      stock: { kind: "limited", remaining: 10 },
    });
  });
  it("menolak data tidak valid dengan kode yang tepat", () => {
    const all = [existing()];
    expect(codeOf(() => createProduct(input({ name: "   " }), all, "x"))).toBe(
      "invalid_product",
    );
    expect(
      codeOf(() => createProduct(input({ name: "canva PRO" }), all, "x")),
    ).toBe("duplicate_name"); // beda huruf besar-kecil
    expect(codeOf(() => createProduct(input({ baseCost: -1 }), all, "x"))).toBe(
      "invalid_product",
    );
    expect(
      codeOf(() => createProduct(input({ sellingPrice: 1.5 }), all, "x")),
    ).toBe("invalid_product");
    expect(
      codeOf(() => createProduct(input({ baseCost: Number.NaN }), all, "x")),
    ).toBe("invalid_product");
    expect(
      codeOf(() => createProduct(input({ paymentFeeBps: 10000 }), all, "x")),
    ).toBe("invalid_product");
    expect(
      codeOf(() =>
        createProduct(
          input({ stock: { kind: "limited", remaining: -1, lowThreshold: 5 } }),
          all,
          "x",
        ),
      ),
    ).toBe("invalid_product");
  });
});

describe("updateProduct", () => {
  it("mengubah data umum dan ambang stok, tetapi tidak jumlah stok", () => {
    const p = createProduct(input(), [], "p1");
    const u = updateProduct(
      p,
      {
        name: "Netflix 100K",
        category: "digital-voucher",
        baseCost: 91000,
        sellingPrice: 105000,
        paymentFeeBps: 300,
        lowThreshold: 8,
      },
      [p],
    );
    expect(u).toMatchObject({
      name: "Netflix 100K",
      baseCost: 91000,
      sellingPrice: 105000,
      paymentFeeBps: 300,
      stock: { kind: "limited", remaining: 10, lowThreshold: 8 },
    });
  });
  it("boleh memakai nama sendiri, tidak boleh nama produk lain", () => {
    const a = createProduct(input({ name: "A" }), [], "a");
    const b = createProduct(input({ name: "B" }), [a], "b");
    const edit = {
      name: "A",
      category: a.category,
      baseCost: a.baseCost,
      sellingPrice: a.sellingPrice,
      paymentFeeBps: a.paymentFeeBps,
    };
    expect(updateProduct(a, edit, [a, b]).name).toBe("A");
    expect(codeOf(() => updateProduct(b, edit, [a, b]))).toBe("duplicate_name");
  });
});

describe("setArchived", () => {
  it("mengarsipkan dan memulihkan", () => {
    const p = existing();
    const archived = setArchived(p, true, NOW);
    expect(archived.archivedAt).toBe(NOW);
    expect(
      setArchived(archived, true, "2027-01-01T00:00:00.000Z").archivedAt,
    ).toBe(NOW); // tidak menimpa waktu arsip
    expect(setArchived(archived, false, NOW).archivedAt).toBeNull();
  });
});

describe("adjustStock", () => {
  it("menambah stok dan menghasilkan entri log", () => {
    const p = createProduct(input(), [], "p1");
    const { product, adjustment } = adjustStock(p, 15, "  Restock supplier ", {
      id: "adj1",
      now: NOW,
    });
    expect(product.stock).toMatchObject({ remaining: 25 });
    expect(adjustment).toEqual({
      id: "adj1",
      productId: "p1",
      at: NOW,
      delta: 15,
      note: "Restock supplier",
      remainingAfter: 25,
    });
  });
  it("menolak jumlah tidak valid, catatan kosong, dan produk stok tak terbatas", () => {
    const p = createProduct(input(), [], "p1");
    const ctx = { id: "a", now: NOW };
    expect(codeOf(() => adjustStock(p, 0, "catatan", ctx))).toBe(
      "invalid_stock_adjustment",
    );
    expect(codeOf(() => adjustStock(p, 2.5, "catatan", ctx))).toBe(
      "invalid_stock_adjustment",
    );
    expect(codeOf(() => adjustStock(p, 100_001, "catatan", ctx))).toBe(
      "invalid_stock_adjustment",
    );
    expect(codeOf(() => adjustStock(p, 5, "ab", ctx))).toBe(
      "invalid_stock_adjustment",
    );
    expect(codeOf(() => adjustStock(existing(), 5, "catatan", ctx))).toBe(
      "invalid_stock_adjustment",
    );
  });
});
