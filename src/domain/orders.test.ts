import { describe, expect, it } from "vitest";
import {
  applyAction,
  createOrder,
  isLowStock,
  orderMargin,
  type Outcome,
} from "./orders";
import { DomainError, type Order, type Product } from "./types";

const T = "2026-12-15T07:00:00.000Z";
const product = (over: Partial<Product> = {}): Product => ({
  id: "p1",
  name: "Weekly Diamond Pass MLBB",
  category: "game-topup",
  baseCost: 24500,
  sellingPrice: 29000,
  paymentFeeBps: 250,
  stock: { kind: "limited", remaining: 19, lowThreshold: 5 },
  archivedAt: null,
  ...over,
});
const make = (qty = 3, p = product()): Outcome =>
  createOrder(
    p,
    {
      quantity: qty,
      buyerContact: "08199887766",
      targetAccount: "20948172 (5021)",
    },
    { id: "o1", invoiceCode: "INV-20261215-0001", auditId: "a1", now: T },
  );
const act = (o: Outcome, action: Parameters<typeof applyAction>[2]): Outcome =>
  applyAction(o.order, o.product, action, { auditId: "a2", now: T });
const completed = (): Outcome =>
  act(act(make(), { type: "process" }), {
    type: "complete",
    proof: "SUP-9981204",
  });
const codeOf = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (e) {
    return e instanceof DomainError ? e.code : "bukan-domain-error";
  }
  return undefined;
};

describe("createOrder", () => {
  it("menyimpan snapshot, fee, dan mengurangi stok", () => {
    const { order, product: p, audit } = make(3);
    expect(order).toMatchObject({
      status: "pending",
      unitPriceSnapshot: 29000,
      unitCostSnapshot: 24500,
      paymentFeeAmount: 2175,
    });
    expect(p.stock).toMatchObject({ remaining: 16 });
    expect(audit).toMatchObject({ from: null, to: "pending" });
  });
  it("menolak stok kurang, produk arsip, kuantitas tidak valid, akun tujuan kosong", () => {
    const ctx = { id: "o", invoiceCode: "INV", auditId: "a", now: T };
    expect(
      codeOf(() =>
        createOrder(
          product(),
          { quantity: 20, buyerContact: "x", targetAccount: "a" },
          ctx,
        ),
      ),
    ).toBe("out_of_stock");
    expect(
      codeOf(() =>
        createOrder(
          product({ archivedAt: T }),
          { quantity: 1, buyerContact: "x", targetAccount: "a" },
          ctx,
        ),
      ),
    ).toBe("product_archived");
    expect(
      codeOf(() =>
        createOrder(
          product(),
          { quantity: 1.5, buyerContact: "x", targetAccount: "a" },
          ctx,
        ),
      ),
    ).toBe("invalid_quantity");
    expect(
      codeOf(() =>
        createOrder(product(), { quantity: 1, buyerContact: "x" }, ctx),
      ),
    ).toBe("missing_field");
  });
  it("catatan audit awal bisa diganti lewat konteks", () => {
    const out = createOrder(
      product(),
      { quantity: 1, buyerContact: "x", targetAccount: "a" },
      {
        id: "o",
        invoiceCode: "INV-20261215-0001",
        auditId: "a",
        now: T,
        auditNote: "Dibuat meski mirip INV-1",
      },
    );
    expect(out.audit.note).toBe("Dibuat meski mirip INV-1");
  });
  it("produk unlimited tidak punya batas stok", () => {
    const p = product({
      category: "design-template",
      stock: { kind: "unlimited" },
    });
    expect(make(999, p).product.stock.kind).toBe("unlimited");
  });
  it("laba pesanan lama tidak berubah saat harga katalog diubah", () => {
    const { order } = make(3);
    const before = orderMargin(order).netProfit;
    product({ sellingPrice: 99999, baseCost: 1 }); // katalog berubah, snapshot di pesanan tetap
    expect(orderMargin(order).netProfit).toBe(before);
  });
});

describe("siklus status", () => {
  it("pending → processing → completed lengkap dengan audit", () => {
    const c = completed();
    expect(c.order.status).toBe("completed");
    expect(c.audit).toMatchObject({ from: "processing", to: "completed" });
  });
  it("menolak transisi ilegal dan input wajib kosong", () => {
    const m = make();
    expect(codeOf(() => act(m, { type: "complete", proof: "SUP-1" }))).toBe(
      "invalid_transition",
    );
    expect(
      codeOf(() => act(m, { type: "refund", amount: 1, reason: "x" })),
    ).toBe("invalid_transition");
    const pr = act(m, { type: "process" });
    expect(codeOf(() => act(pr, { type: "complete", proof: "ab" }))).toBe(
      "missing_field",
    );
    expect(codeOf(() => act(pr, { type: "process" }))).toBe(
      "invalid_transition",
    );
  });
  it("cancel butuh alasan dan mengembalikan stok", () => {
    const m = make(3);
    expect(codeOf(() => act(m, { type: "cancel", reason: " " }))).toBe(
      "missing_field",
    );
    const c = act(m, { type: "cancel", reason: "Salah input ID" });
    expect(c.order.status).toBe("cancelled");
    expect(c.product.stock).toMatchObject({ remaining: 19 });
    expect(orderMargin(c.order).netProfit).toBe(0);
    expect(codeOf(() => act(c, { type: "process" }))).toBe(
      "invalid_transition",
    );
  });
});

describe("refund", () => {
  it("sebagian berulang, lalu otomatis refunded saat total = gross", () => {
    const r1 = act(completed(), {
      type: "refund",
      amount: 29000,
      reason: "Gagal masuk",
    });
    expect(r1.order.status).toBe("completed");
    expect(orderMargin(r1.order).netProfit).toBe(-17675);
    const r2 = act(r1, { type: "refund", amount: 58000, reason: "Sisanya" });
    expect(r2.order.status).toBe("refunded");
  });
  it("melebihi sisa ditolak dan state asli tidak berubah", () => {
    const r1 = act(completed(), { type: "refund", amount: 29000, reason: "x" });
    const snapshot = JSON.stringify(r1.order);
    expect(
      codeOf(() => act(r1, { type: "refund", amount: 58001, reason: "x" })),
    ).toBe("refund_exceeds_remaining");
    expect(
      codeOf(() => act(r1, { type: "refund", amount: 0, reason: "x" })),
    ).toBe("invalid_amount");
    expect(JSON.stringify(r1.order)).toBe(snapshot);
  });
  it("restock hanya untuk refund penuh sekaligus", () => {
    const r1 = act(completed(), { type: "refund", amount: 29000, reason: "x" });
    expect(
      codeOf(() =>
        act(r1, { type: "refund", amount: 58000, reason: "x", restock: true }),
      ),
    ).toBe("restock_not_allowed");
    const full = act(completed(), {
      type: "refund",
      amount: 87000,
      reason: "Voucher belum terpakai",
      restock: true,
    });
    expect(full.order.status).toBe("refunded");
    expect(full.product.stock).toMatchObject({ remaining: 19 });
    expect(orderMargin(full.order).netProfit).toBe(-2175); // hanya fee yang hangus
  });
});

describe("isLowStock", () => {
  it("menyala saat sisa <= ambang", () => {
    expect(
      isLowStock(
        product({ stock: { kind: "limited", remaining: 5, lowThreshold: 5 } }),
      ),
    ).toBe(true);
    expect(
      isLowStock(
        product({ stock: { kind: "limited", remaining: 6, lowThreshold: 5 } }),
      ),
    ).toBe(false);
    expect(isLowStock(product({ stock: { kind: "unlimited" } }))).toBe(false);
  });
});

export type { Order };
