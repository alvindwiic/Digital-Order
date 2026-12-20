import { describe, expect, it } from "vitest";
import { calcMargin, feeAmount, minSellingPrice } from "./margin";

describe("feeAmount", () => {
  it("membulatkan setengah ke atas", () => {
    expect(feeAmount(100000, 250)).toBe(2500);
    expect(feeAmount(103226, 250)).toBe(2581); // 2580,65
    expect(feeAmount(20, 250)).toBe(1); // tepat 0,5
    expect(feeAmount(0, 250)).toBe(0);
  });
});

describe("calcMargin", () => {
  it("contoh PRD: harga 100.000, modal 80.000, fee 250 bps", () => {
    const r = calcMargin({
      unitPrice: 100000,
      unitCost: 80000,
      quantity: 1,
      fee: feeAmount(100000, 250),
    });
    expect(r).toMatchObject({ fee: 2500, netProfit: 17500, isLoss: false });
    expect(r.marginRatio).toBeCloseTo(0.175);
  });
  it("menandai transaksi rugi", () => {
    const r = calcMargin({
      unitPrice: 118000,
      unitCost: 120000,
      quantity: 1,
      fee: feeAmount(118000, 250),
    });
    expect(r.netProfit).toBe(-4950);
    expect(r.isLoss).toBe(true);
  });
  it("laba setelah refund sebagian: -17.675", () => {
    const r = calcMargin({
      unitPrice: 29000,
      unitCost: 24500,
      quantity: 3,
      fee: feeAmount(87000, 250),
      refunded: 29000,
    });
    expect(r.netProfit).toBe(-17675);
  });
  it("gross 0 menghasilkan margin 0", () => {
    expect(
      calcMargin({ unitPrice: 0, unitCost: 0, quantity: 1, fee: 0 })
        .marginRatio,
    ).toBe(0);
  });
});

describe("minSellingPrice", () => {
  it("contoh PRD: 103.227 (rumus murni 103.226 masih kurang)", () => {
    expect(minSellingPrice(80000, 250, 2000)).toBe(103227);
  });
  it("menolak fee + margin >= 100%", () => {
    expect(() => minSellingPrice(1000, 5000, 5000)).toThrowError(/10\.000 bps/);
  });
  it("selalu mencapai target margin dan hanya melebihi rumus murni paling banyak 1 rupiah", () => {
    for (const cost of [1, 999, 18000, 24500, 110000, 141000]) {
      for (const fee of [0, 100, 250, 725]) {
        for (const margin of [0, 500, 1500, 2000, 4000]) {
          const p = minSellingPrice(cost, fee, margin);
          const net = p - cost - feeAmount(p, fee);
          expect(net * 10000).toBeGreaterThanOrEqual(margin * p);
          const exact = Math.ceil((cost * 10000) / (10000 - fee - margin));
          expect(p).toBeGreaterThanOrEqual(exact);
          expect(p).toBeLessThanOrEqual(exact + 1);
        }
      }
    }
  });
});
