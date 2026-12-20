import { describe, expect, it } from "vitest";
import { FakeStorage } from "../data/fakeStorage";
import { createLocalRepository } from "../data/repository";
import { StorageFullError } from "../data/storage";
import { DomainError } from "../domain/types";
import { createHubService, describeError, type Env } from "./hubService";

const setup = () => {
  let n = 0;
  const env: Env = {
    now: () => new Date("2026-12-16T03:00:00.000Z"),
    newId: () => `id-${++n}`,
  };
  const storage = new FakeStorage();
  return {
    storage,
    service: createHubService(createLocalRepository(storage), env),
  };
};

describe("hubService", () => {
  it("placeOrder: invoice baru berurutan, stok berkurang, audit tercatat", async () => {
    const { service } = setup();
    const s1 = await service.placeOrder("p6", {
      quantity: 1,
      buyerContact: "a@mail.com",
    }); // unlimited
    const s2 = await service.placeOrder("p5", {
      quantity: 2,
      buyerContact: "b@mail.com",
    }); // Google Play, stok 12
    expect(s2.orders.at(-2)?.invoiceCode).toBe("INV-20261216-0001");
    expect(s2.orders.at(-1)?.invoiceCode).toBe("INV-20261216-0002");
    expect(s2.products.find((p) => p.id === "p5")?.stock).toMatchObject({
      remaining: 10,
    });
    expect(s2.audit.length).toBe(s1.audit.length + 1);
  });
  it("placeOrder dengan opsi pesanan ganda mencatatnya di audit", async () => {
    const { service } = setup();
    const s = await service.placeOrder(
      "p6",
      { quantity: 1, buyerContact: "a@mail.com" },
      { duplicateOfInvoice: "INV-20261216-0009" },
    );
    expect(s.audit.at(-1)?.note).toMatch(/meski mirip INV-20261216-0009/);
  });
  it("runAction: process mengubah status dan menambah audit", async () => {
    const { service } = setup();
    const created = await service.placeOrder("p6", {
      quantity: 1,
      buyerContact: "a@mail.com",
    });
    const id = created.orders.at(-1)!.id;
    const next = await service.runAction(id, { type: "process" });
    expect(next.orders.find((o) => o.id === id)?.status).toBe("processing");
    expect(next.audit.at(-1)).toMatchObject({
      orderId: id,
      from: "pending",
      to: "processing",
    });
  });
  it("aksi ilegal ditolak dan state tersimpan tidak berubah", async () => {
    const { service } = setup();
    const created = await service.placeOrder("p6", {
      quantity: 1,
      buyerContact: "a@mail.com",
    });
    const id = created.orders.at(-1)!.id;
    await expect(
      service.runAction(id, { type: "complete", proof: "SUP-123" }),
    ).rejects.toBeInstanceOf(DomainError);
    expect(
      (await service.load()).state.orders.find((o) => o.id === id)?.status,
    ).toBe("pending");
  });
  it("produk atau pesanan yang tidak ada → error jelas", async () => {
    const { service } = setup();
    await expect(
      service.placeOrder("nope", { quantity: 1, buyerContact: "x" }),
    ).rejects.toThrow(/tidak ditemukan/);
    await expect(
      service.runAction("nope", { type: "process" }),
    ).rejects.toThrow(/tidak ditemukan/);
  });
});

describe("hubService: katalog", () => {
  const base = {
    name: "Netflix Gift Card 100K",
    category: "digital-voucher" as const,
    baseCost: 90000,
    sellingPrice: 100000,
    paymentFeeBps: 250,
    stock: { kind: "limited" as const, remaining: 10, lowThreshold: 5 },
  };

  it("createProduct menambah produk; nama ganda ditolak", async () => {
    const { service } = setup();
    const s = await service.createProduct(base);
    expect(s.products.some((p) => p.name === "Netflix Gift Card 100K")).toBe(
      true,
    );
    await expect(
      service.createProduct({ ...base, name: "netflix gift card 100k" }),
    ).rejects.toMatchObject({ code: "duplicate_name" });
  });
  it("updateProduct tidak mengubah snapshot pesanan lama", async () => {
    const { service } = setup();
    const before = (await service.load()).state.orders.find(
      (o) => o.productId === "p1",
    )!;
    const s = await service.updateProduct("p1", {
      name: "86 Diamonds Mobile Legends",
      category: "game-topup",
      baseCost: 19000,
      sellingPrice: 30000,
      paymentFeeBps: 250,
    });
    expect(s.products.find((p) => p.id === "p1")?.sellingPrice).toBe(30000);
    expect(s.orders.find((o) => o.id === before.id)?.unitPriceSnapshot).toBe(
      before.unitPriceSnapshot,
    );
  });
  it("addStock menambah stok dan mencatat log; salah input tidak mengubah apa pun", async () => {
    const { service } = setup();
    const s = await service.addStock("p4", 10, "Restock supplier");
    expect(s.products.find((p) => p.id === "p4")?.stock).toMatchObject({
      remaining: 13,
    });
    expect(s.stockAdjustments.at(-1)).toMatchObject({
      productId: "p4",
      delta: 10,
      remainingAfter: 13,
      note: "Restock supplier",
    });
    await expect(service.addStock("p4", 5, "")).rejects.toBeInstanceOf(
      DomainError,
    );
    expect((await service.load()).state.stockAdjustments).toHaveLength(1);
  });
  it("setArchived mengarsipkan dan memulihkan", async () => {
    const { service } = setup();
    expect(
      (await service.setArchived("p7", true)).products.find(
        (p) => p.id === "p7",
      )?.archivedAt,
    ).not.toBeNull();
    expect(
      (await service.setArchived("p7", false)).products.find(
        (p) => p.id === "p7",
      )?.archivedAt,
    ).toBeNull();
  });
});

describe("hubService: simulasi harga massal", () => {
  const change = {
    category: "game-topup" as const,
    field: "baseCost" as const,
    mode: { kind: "percent" as const, bps: 1800 },
  };

  it("apply mengubah katalog tanpa menyentuh snapshot pesanan lama; undo mengembalikannya", async () => {
    const { service } = setup();
    const orderBefore = (await service.load()).state.orders.find(
      (o) => o.productId === "p2",
    )!;
    const { state, undo } = await service.applyBulkChange(change);
    expect(state.products.find((p) => p.id === "p2")?.baseCost).toBe(28910);
    expect(
      state.orders.find((o) => o.id === orderBefore.id)?.unitCostSnapshot,
    ).toBe(orderBefore.unitCostSnapshot);
    const restored = await service.undoBulkChange(undo);
    expect(restored.products.find((p) => p.id === "p2")?.baseCost).toBe(24500);
  });
  it("undo ditolak bila produk sudah diubah lagi, dan tidak ada yang tertimpa", async () => {
    const { service } = setup();
    const { undo } = await service.applyBulkChange(change);
    await service.updateProduct("p2", {
      name: "Weekly Diamond Pass MLBB",
      category: "game-topup",
      baseCost: 30000,
      sellingPrice: 29000,
      paymentFeeBps: 250,
    });
    await expect(service.undoBulkChange(undo)).rejects.toMatchObject({
      code: "invalid_bulk_change",
    });
    expect(
      (await service.load()).state.products.find((p) => p.id === "p2")
        ?.baseCost,
    ).toBe(30000);
    expect(
      (await service.load()).state.products.find((p) => p.id === "p1")
        ?.baseCost,
    ).toBe(21240); // tidak ikut dikembalikan
  });
});

describe("describeError", () => {
  it("pesan domain ditampilkan apa adanya, error lain disamarkan", () => {
    expect(describeError(new DomainError("out_of_stock", "Stok kurang."))).toBe(
      "Stok kurang.",
    );
    expect(describeError(new StorageFullError())).toMatch(/penuh/);
    expect(describeError(new TypeError("x is undefined"))).toMatch(
      /tak terduga/,
    );
  });
});
