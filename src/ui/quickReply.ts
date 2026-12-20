import { grossOf, totalRefunded } from "../domain/orders";
import type { Order } from "../domain/types";
import { formatRupiah } from "./format";

export interface QuickReply {
  id: string;
  label: string;
  text: string;
}

/** Ganti {nama} dengan nilainya. Placeholder yang tidak dikenal dibiarkan, supaya salah ketik terlihat. */
export function fillTemplate(
  template: string,
  vars: Record<string, string>,
): string {
  return template.replace(
    /\{(\w+)\}/g,
    (match, key: string) => vars[key] ?? match,
  );
}

const T = {
  pending:
    "Halo, terima kasih sudah memesan. Pesanan {produk} x{qty} dengan invoice {invoice} sudah kami terima. Total pembayaran {total}. Mohon ditunggu, pesanan akan segera kami proses.",
  processing:
    "Halo, pesanan {produk} x{qty} (invoice {invoice}) sedang kami proses. Total {total}. Kami kabari lagi setelah selesai.",
  completed:
    "Halo, pesanan {produk} x{qty} (invoice {invoice}) sudah selesai diproses. Total {total}. Terima kasih sudah berbelanja.",
  refundPartial:
    "Halo, refund sebagian sebesar {refund} untuk invoice {invoice} ({produk} x{qty}) sudah kami proses. Alasan: {alasan}. Mohon maaf atas ketidaknyamanannya.",
  refundFull:
    "Halo, refund penuh sebesar {refund} untuk invoice {invoice} ({produk} x{qty}) sudah kami proses. Alasan: {alasan}. Mohon maaf atas ketidaknyamanannya.",
  cancelled:
    "Halo, pesanan {produk} x{qty} (invoice {invoice}) kami batalkan. Alasan: {alasan}. Mohon maaf atas ketidaknyamanannya.",
} as const;

/** Balasan siap salin yang relevan untuk status pesanan saat ini. */
export function quickReplies(order: Order): QuickReply[] {
  const refunds =
    order.status === "completed" || order.status === "refunded"
      ? order.refunds
      : [];
  const vars: Record<string, string> = {
    invoice: order.invoiceCode,
    produk: order.productName,
    qty: String(order.quantity),
    total: formatRupiah(grossOf(order)),
    refund: formatRupiah(totalRefunded(refunds)),
    alasan:
      order.status === "cancelled"
        ? order.reason
        : (refunds.at(-1)?.reason ?? ""),
  };
  const build = (id: string, label: string, template: string): QuickReply => {
    const base = fillTemplate(template, vars);
    const text = order.targetAccount
      ? `${base}\nAkun tujuan: ${order.targetAccount}`
      : base;
    return { id, label, text };
  };

  switch (order.status) {
    case "pending":
      return [build("diterima", "Konfirmasi pesanan diterima", T.pending)];
    case "processing":
      return [build("diproses", "Pesanan sedang diproses", T.processing)];
    case "completed":
      return [
        build("selesai", "Konfirmasi pesanan selesai", T.completed),
        ...(refunds.length > 0
          ? [build("refund-sebagian", "Refund sebagian", T.refundPartial)]
          : []),
      ];
    case "refunded":
      return [build("refund-penuh", "Refund penuh", T.refundFull)];
    case "cancelled":
      return [build("batal", "Pembatalan pesanan", T.cancelled)];
  }
}
