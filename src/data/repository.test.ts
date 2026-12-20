import { describe, expect, it } from "vitest";
import { applyAction, createOrder } from "../domain/orders";
import { FakeStorage } from "./fakeStorage";
import { createLocalRepository } from "./repository";
import { StorageFullError } from "./storage";

const newOrder = async (repo: ReturnType<typeof createLocalRepository>) => {
  const { state } = await repo.load();
  const p = state.products.find((x) => x.id === "p6")!; // unlimited, non game-topup
  return createOrder(
    p,
    { quantity: 1, buyerContact: "tes@mail.com" },
    {
      id: "baru",
      invoiceCode: "INV-20261216-0001",
      auditId: "a-baru",
      now: "2026-12-16T01:00:00.000Z",
    },
  );
};

describe("local repository", () => {
  it("commit tersimpan dan terbaca oleh repository baru di storage yang sama", async () => {
    const storage = new FakeStorage();
    const repo = createLocalRepository(storage);
    const out = await newOrder(repo);
    const next = await repo.commit(out);
    expect(next.orders.at(-1)?.id).toBe("baru");
    const again = await createLocalRepository(storage).load();
    expect(again.state.orders.some((o) => o.id === "baru")).toBe(true);
    expect(again.state.audit.at(-1)?.id).toBe("a-baru");
  });
  it("commit gagal (storage penuh) → state lama utuh dan error jelas", async () => {
    const storage = new FakeStorage();
    const repo = createLocalRepository(storage);
    const out = await newOrder(repo);
    const before = (await repo.load()).state.orders.length;
    storage.full = true;
    await expect(repo.commit(out)).rejects.toBeInstanceOf(StorageFullError);
    expect((await repo.load()).state.orders.length).toBe(before);
  });
  it("audit append-only: id audit yang sama ditolak", async () => {
    const repo = createLocalRepository(new FakeStorage());
    const out = await newOrder(repo);
    await repo.commit(out);
    const again = applyAction(
      out.order,
      out.product,
      { type: "process" },
      { auditId: "a-baru", now: "2026-12-16T01:02:00.000Z" },
    );
    await expect(repo.commit(again)).rejects.toThrow(/append-only/);
  });
  it("saveProduct dengan penyesuaian stok: produk dan log tersimpan bersama; id log ganda ditolak", async () => {
    const storage = new FakeStorage();
    const repo = createLocalRepository(storage);
    const { state } = await repo.load();
    const p = state.products.find((x) => x.id === "p4")!;
    const adj = {
      id: "adj-1",
      productId: "p4",
      at: "2026-12-17T03:00:00.000Z",
      delta: 10,
      note: "Restock",
      remainingAfter: 13,
    };
    const updated = {
      ...p,
      stock: { kind: "limited" as const, remaining: 13, lowThreshold: 5 },
    };
    const next = await repo.saveProduct(updated, adj);
    expect(next.products.find((x) => x.id === "p4")?.stock).toMatchObject({
      remaining: 13,
    });
    expect(next.stockAdjustments).toEqual([adj]);
    expect(
      (await createLocalRepository(storage).load()).state.stockAdjustments,
    ).toHaveLength(1);
    await expect(repo.saveProduct(updated, adj)).rejects.toThrow(/append-only/);
  });
  it("saveProducts: beberapa produk tersimpan sekaligus; gagal menyimpan = tidak ada yang berubah", async () => {
    const storage = new FakeStorage();
    const repo = createLocalRepository(storage);
    const { state } = await repo.load();
    const [a, b] = state.products as [
      (typeof state.products)[number],
      (typeof state.products)[number],
    ];
    const next = await repo.saveProducts([
      { ...a, baseCost: 1 },
      { ...b, baseCost: 2 },
    ]);
    expect([next.products[0]?.baseCost, next.products[1]?.baseCost]).toEqual([
      1, 2,
    ]);
    storage.full = true;
    await expect(
      repo.saveProducts([
        { ...a, baseCost: 99 },
        { ...b, baseCost: 98 },
      ]),
    ).rejects.toBeInstanceOf(StorageFullError);
    const after = (await repo.load()).state;
    expect([after.products[0]?.baseCost, after.products[1]?.baseCost]).toEqual([
      1, 2,
    ]);
  });
  it("resetToSeed mengembalikan data demo", async () => {
    const repo = createLocalRepository(new FakeStorage());
    await repo.commit(await newOrder(repo));
    expect((await repo.resetToSeed()).orders).toHaveLength(40);
  });
});
