import { describe, expect, it } from "vitest";
import { computeKpi } from "./kpi";
import {
  applyAction,
  createOrder,
  type OrderAction,
  type Outcome,
} from "./orders";
import type { Order, Product } from "./types";

const T = "2026-12-15T07:00:00.000Z";
const prod = (id: string, price: number, cost: number): Product => ({
  id,
  name: id,
  category: "digital-voucher",
  baseCost: cost,
  sellingPrice: price,
  paymentFeeBps: 250,
  stock: { kind: "unlimited" },
  archivedAt: null,
});
let n = 0;
const flow = (p: Product, qty: number, actions: OrderAction[]): Order => {
  n += 1;
  let o: Outcome = createOrder(
    p,
    { quantity: qty, buyerContact: "x" },
    {
      id: `o${n}`,
      invoiceCode: `INV-20261215-${String(n).padStart(4, "0")}`,
      auditId: `c${n}`,
      now: T,
    },
  );
  actions.forEach((a, i) => {
    o = applyAction(o.order, o.product, a, { auditId: `a${n}-${i}`, now: T });
  });
  return o.order;
};
const done: OrderAction[] = [
  { type: "process" },
  { type: "complete", proof: "SUP-123" },
];

describe("computeKpi", () => {
  it("menghitung omzet bersih, laba, dan rasio refund dari pesanan final saja", () => {
    const orders = [
      flow(prod("a", 29000, 24500), 3, [
        ...done,
        { type: "refund", amount: 29000, reason: "gagal" },
      ]), // gross 87.000, laba -17.675
      flow(prod("b", 155000, 141000), 1, [
        ...done,
        {
          type: "refund",
          amount: 155000,
          reason: "belum terpakai",
          restock: true,
        },
      ]), // laba -3.875
      flow(prod("c", 100000, 80000), 1, done), // laba 17.500
      flow(prod("d", 50000, 1), 1, []), // menunggu
      flow(prod("e", 50000, 1), 1, [{ type: "process" }]), // diproses
      flow(prod("f", 50000, 1), 1, [{ type: "cancel", reason: "batal" }]), // dibatalkan
    ];
    const k = computeKpi(orders);
    expect(k.finalCount).toBe(3);
    expect(k.omzetBersih).toBe(87000 + 155000 + 100000 - 29000 - 155000); // 158.000
    expect(k.labaBersih).toBe(-17675 - 3875 + 17500);
    expect(k.refundTotal).toBe(184000);
    expect(k.refundRatio).toBeCloseTo(184000 / 342000);
    expect(k.refundCases).toBe(2);
    expect([k.pending, k.processing]).toEqual([1, 1]);
  });
  it("daftar kosong menghasilkan nol, tanpa NaN", () => {
    expect(computeKpi([])).toMatchObject({
      omzetBersih: 0,
      labaBersih: 0,
      marginRatio: 0,
      refundRatio: 0,
    });
  });
});
