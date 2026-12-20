import { describe, expect, it } from "vitest";
import { findDuplicate } from "../domain/duplicate";
import { isLowStock, orderMargin } from "../domain/orders";
import { z } from "zod";
import { HubStateSchema } from "./schema";
import { createSeed } from "./seed";

describe("createSeed", () => {
  const seed = createSeed();
  const count = (s: string) => seed.orders.filter((o) => o.status === s).length;

  it("lolos validasi schema dan deterministik", () => {
    expect(HubStateSchema.safeParse(seed).success).toBe(true);
    expect(JSON.stringify(createSeed())).toBe(JSON.stringify(seed));
  });
  it("Zod berjalan tanpa eval, jadi aman dengan CSP produksi", () => {
    expect(z.config().jitless).toBe(true);
  });
  it("memakai skema v2 dengan log stok kosong", () => {
    expect(seed.schemaVersion).toBe(2);
    expect(seed.stockAdjustments).toEqual([]);
  });
  it("40 pesanan dengan sebaran status seperti desain", () => {
    expect(seed.products).toHaveLength(8);
    expect(seed.orders).toHaveLength(40);
    expect([
      count("pending"),
      count("processing"),
      count("completed"),
      count("cancelled"),
      count("refunded"),
    ]).toEqual([2, 4, 30, 2, 2]);
  });
  it("memuat kasus demo: rugi, refund sebagian, stok menipis, pesanan ganda", () => {
    expect(
      seed.orders.some(
        (o) => o.status === "completed" && orderMargin(o).isLoss,
      ),
    ).toBe(true);
    expect(
      seed.orders.some((o) => o.status === "completed" && o.refunds.length > 0),
    ).toBe(true);
    expect(seed.products.filter(isLowStock).map((p) => p.id)).toEqual([
      "p3",
      "p4",
    ]);
    const last = seed.orders.at(-1)!;
    const dup = findDuplicate(
      seed.orders.slice(0, -1),
      { productId: last.productId, buyerContact: "0812-3456-789" },
      new Date(last.createdAt),
    );
    expect(dup?.id).toBe("o39");
  });
});
