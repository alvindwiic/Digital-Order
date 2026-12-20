import { DomainError } from "./types";

/** Fee kanal bayar, dibulatkan setengah ke atas ke rupiah terdekat. Murni integer (tanpa float). */
export function feeAmount(gross: number, feeBps: number): number {
  return Math.floor((2 * gross * feeBps + 10000) / 20000);
}

export interface MarginInput {
  unitPrice: number;
  unitCost: number;
  quantity: number;
  fee: number;
  refunded?: number; // total refund
  costRecovered?: boolean; // true bila modal kembali (refund penuh + restock)
}

export interface MarginResult {
  gross: number;
  totalCost: number;
  fee: number;
  netProfit: number;
  marginRatio: number; // netProfit / gross; 0 bila gross = 0
  isLoss: boolean;
}

export function calcMargin(i: MarginInput): MarginResult {
  const gross = i.unitPrice * i.quantity;
  const totalCost = i.unitCost * i.quantity;
  const netProfit =
    gross - (i.refunded ?? 0) - (i.costRecovered ? 0 : totalCost) - i.fee;
  return {
    gross,
    totalCost,
    fee: i.fee,
    netProfit,
    marginRatio: gross === 0 ? 0 : netProfit / gross,
    isLoss: netProfit < 0,
  };
}

/** Harga jual minimum untuk mencapai target margin (bps), sudah diverifikasi terhadap pembulatan fee. */
export function minSellingPrice(
  baseCost: number,
  feeBps: number,
  marginBps: number,
): number {
  if (feeBps < 0 || marginBps < 0 || feeBps + marginBps >= 10000) {
    throw new DomainError(
      "invalid_margin_input",
      "Total fee + target margin harus di bawah 10.000 bps (100%).",
    );
  }
  let price = Math.ceil((baseCost * 10000) / (10000 - feeBps - marginBps));
  for (let i = 0; i < 100; i++) {
    const net = price - baseCost - feeAmount(price, feeBps);
    if (net * 10000 >= marginBps * price) return price;
    price += 1;
  }
  return price;
}
