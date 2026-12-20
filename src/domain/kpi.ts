import { orderMargin, totalRefunded } from "./orders";
import type { Order } from "./types";

export interface Kpi {
  omzetBersih: number; // Σ gross (selesai + refund) − Σ refund
  labaBersih: number; // Σ laba bersih pesanan yang sama
  marginRatio: number; // labaBersih / omzetBersih, 0 bila omzet 0
  refundTotal: number;
  refundRatio: number; // refundTotal / Σ gross, 0 bila gross 0
  refundCases: number; // jumlah pesanan yang punya refund
  finalCount: number; // pesanan selesai + refund
  pending: number;
  processing: number;
}

/** Ringkasan KPI. Pesanan menunggu, diproses, dan dibatalkan tidak ikut omzet atau laba. */
export function computeKpi(orders: readonly Order[]): Kpi {
  let gross = 0;
  let refundTotal = 0;
  let labaBersih = 0;
  let refundCases = 0;
  let finalCount = 0;
  let pending = 0;
  let processing = 0;

  for (const o of orders) {
    if (o.status === "pending") pending += 1;
    else if (o.status === "processing") processing += 1;
    else if (o.status === "completed" || o.status === "refunded") {
      const m = orderMargin(o);
      const refunded = totalRefunded(o.refunds);
      gross += m.gross;
      refundTotal += refunded;
      labaBersih += m.netProfit;
      finalCount += 1;
      if (refunded > 0) refundCases += 1;
    }
  }
  const omzetBersih = gross - refundTotal;
  return {
    omzetBersih,
    labaBersih,
    marginRatio: omzetBersih === 0 ? 0 : labaBersih / omzetBersih,
    refundTotal,
    refundRatio: gross === 0 ? 0 : refundTotal / gross,
    refundCases,
    finalCount,
    pending,
    processing,
  };
}
