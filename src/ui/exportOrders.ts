import { wibDateKey } from "../domain/invoice";
import { orderMargin, totalRefunded } from "../domain/orders";
import type { Order } from "../domain/types";
import { STATUS_META } from "./statusMeta";

const WIB_OFFSET_MS = 7 * 3600_000;
type Cell = string | number;

/** 2026-12-15T07:32:00Z → 2026-12-15 14:32 (WIB), format yang dibaca Excel sebagai tanggal. */
const wibStamp = (iso: string): string =>
  new Date(Date.parse(iso) + WIB_OFFSET_MS)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");

const refundsOf = (o: Order): number =>
  o.status === "completed" || o.status === "refunded"
    ? totalRefunded(o.refunds)
    : 0;

const COLUMNS: { header: string; value: (o: Order) => Cell }[] = [
  { header: "Invoice", value: (o) => o.invoiceCode },
  { header: "Dibuat (WIB)", value: (o) => wibStamp(o.createdAt) },
  { header: "Produk", value: (o) => o.productName },
  { header: "Kuantitas", value: (o) => o.quantity },
  { header: "Kontak pembeli", value: (o) => o.buyerContact },
  { header: "Akun tujuan", value: (o) => o.targetAccount ?? "" },
  { header: "Status", value: (o) => STATUS_META[o.status].label },
  { header: "Harga satuan", value: (o) => o.unitPriceSnapshot },
  { header: "Modal satuan", value: (o) => o.unitCostSnapshot },
  { header: "Fee kanal bayar", value: (o) => o.paymentFeeAmount },
  { header: "Omzet kotor", value: (o) => orderMargin(o).gross },
  { header: "Total refund", value: refundsOf },
  { header: "Laba bersih", value: (o) => orderMargin(o).netProfit },
  {
    header: "Margin (%)",
    value: (o) => Math.round(orderMargin(o).marginRatio * 10_000) / 100,
  },
];

/**
 * Satu sel CSV. Angka ditulis apa adanya (negatif tetap angka). Teks yang diawali = + - @ (atau tab/CR)
 * diberi apostrof di depan supaya Excel tidak menjalankannya sebagai rumus (CSV injection).
 */
export function csvCell(v: Cell): string {
  if (typeof v === "number") return String(v);
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",;\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** CSV UTF-8 dengan BOM (agar Excel membaca huruf dengan benar), baris dipisah CRLF. */
export function toCsv(orders: readonly Order[]): string {
  const lines = [
    COLUMNS.map((c) => csvCell(c.header)).join(","),
    ...orders.map((o) => COLUMNS.map((c) => csvCell(c.value(o))).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/** JSON memuat data pesanan lengkap (termasuk riwayat refund), bukan versi ringkas CSV. */
export const toJson = (orders: readonly Order[]): string =>
  JSON.stringify(orders, null, 2);

/** pesanan-YYYYMMDD-HHmm.ext, waktu WIB. */
export function exportFileName(ext: "csv" | "json", now: Date): string {
  const hhmm = new Date(now.getTime() + WIB_OFFSET_MS)
    .toISOString()
    .slice(11, 16)
    .replace(":", "");
  return `pesanan-${wibDateKey(now)}-${hhmm}.${ext}`;
}
