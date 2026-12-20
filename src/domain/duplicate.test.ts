import { describe, expect, it } from "vitest";
import { findDuplicate, normalizeContact } from "./duplicate";
import type { Order } from "./types";

const order = (over: Partial<Order> & { createdAt: string }): Order =>
  ({
    id: "o",
    invoiceCode: "INV",
    productId: "p1",
    productName: "X",
    quantity: 1,
    buyerContact: "08123456789",
    unitPriceSnapshot: 1,
    unitCostSnapshot: 1,
    paymentFeeAmount: 0,
    status: "pending",
    ...over,
  }) as Order;

const now = new Date("2026-12-15T07:32:00.000Z");
const ago = (min: number): string =>
  new Date(now.getTime() - min * 60_000).toISOString();

describe("normalizeContact", () => {
  it("menyamakan format nomor telepon dan email", () => {
    for (const v of [
      "0812-3456-789",
      "+62 812 3456 789",
      "628123456789",
      " (0812) 3456789 ",
    ]) {
      expect(normalizeContact(v)).toBe("+628123456789");
    }
    expect(normalizeContact(" Nadia@Studio.id ")).toBe("nadia@studio.id");
  });
});

describe("findDuplicate", () => {
  const cand = { productId: "p1", buyerContact: "+62 812 3456 789" };
  it("mendeteksi produk + kontak sama dalam 5 menit, memilih yang terbaru", () => {
    const list = [
      order({ id: "lama", createdAt: ago(4) }),
      order({ id: "baru", createdAt: ago(1) }),
    ];
    expect(findDuplicate(list, cand, now)?.id).toBe("baru");
  });
  it("tidak menandai bila lewat jendela atau produk beda", () => {
    expect(
      findDuplicate([order({ createdAt: ago(6) })], cand, now),
    ).toBeUndefined();
    expect(
      findDuplicate([order({ productId: "p2", createdAt: ago(1) })], cand, now),
    ).toBeUndefined();
  });
  it("pesanan yang sudah dibatalkan tidak dianggap ganda", () => {
    expect(
      findDuplicate(
        [
          order({ status: "cancelled", createdAt: ago(1) } as Partial<Order> & {
            createdAt: string;
          }),
        ],
        cand,
        now,
      ),
    ).toBeUndefined();
  });
  it("akun tujuan yang sama juga dihitung (kontak berbeda)", () => {
    const list = [
      order({
        buyerContact: "0899",
        targetAccount: "1029384 (2211)",
        createdAt: ago(2),
      }),
    ];
    expect(
      findDuplicate(
        list,
        {
          productId: "p1",
          buyerContact: "0877",
          targetAccount: "1029384(2211)",
        },
        now,
      ),
    ).toBeDefined();
  });
});
