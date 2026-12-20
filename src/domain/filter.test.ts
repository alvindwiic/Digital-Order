import { describe, expect, it } from "vitest";
import { filterOrders, newestFirst, paginate } from "./filter";
import type { Category, Order } from "./types";

const o = (
  id: string,
  productId: string,
  createdAt: string,
  status: Order["status"],
  buyerContact = "08123456789",
): Order =>
  ({
    id,
    invoiceCode: `INV-${id}`,
    productId,
    productName: id,
    quantity: 1,
    buyerContact,
    unitPriceSnapshot: 1,
    unitCostSnapshot: 1,
    paymentFeeAmount: 0,
    createdAt,
    status,
  }) as Order;
const orders = [
  o("1", "p1", "2026-12-01T00:00:00.000Z", "pending"),
  o("2", "p2", "2026-12-10T00:00:00.000Z", "processing", "nadia@studio.id"),
  o("3", "p1", "2026-12-14T00:00:00.000Z", "cancelled", "+62 812 3456 789"),
];
const cat = (id: string): Category | undefined =>
  id === "p1" ? "game-topup" : "design-template";
const ids = (xs: Order[]) => xs.map((x) => x.id);

describe("filterOrders", () => {
  it("status, kategori, dan rentang tanggal", () => {
    expect(
      ids(filterOrders(orders, { statuses: ["pending", "cancelled"] }, cat)),
    ).toEqual(["1", "3"]);
    expect(
      ids(filterOrders(orders, { category: "design-template" }, cat)),
    ).toEqual(["2"]);
    expect(
      ids(
        filterOrders(
          orders,
          { from: "2026-12-05T00:00:00.000Z", to: "2026-12-12T00:00:00.000Z" },
          cat,
        ),
      ),
    ).toEqual(["2"]);
  });
  it("pencarian invoice, email, dan nomor telepon beda format", () => {
    expect(ids(filterOrders(orders, { query: "inv-2" }, cat))).toEqual(["2"]);
    expect(ids(filterOrders(orders, { query: "NADIA" }, cat))).toEqual(["2"]);
    expect(ids(filterOrders(orders, { query: "0812-3456-789" }, cat))).toEqual([
      "1",
      "3",
    ]);
  });
});

describe("newestFirst dan paginate", () => {
  it("urut terbaru dulu", () =>
    expect(ids(newestFirst(orders))).toEqual(["3", "2", "1"]));
  it("memotong halaman dan menjepit nomor halaman", () => {
    const items = Array.from({ length: 52 }, (_, i) => i);
    expect(paginate(items, 3, 25)).toMatchObject({
      page: 3,
      pageCount: 3,
      total: 52,
      items: [50, 51],
    });
    expect(paginate(items, 99, 25).page).toBe(3);
    expect(paginate([], 1).pageCount).toBe(1);
  });
});
