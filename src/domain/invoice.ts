const WIB_OFFSET_MS = 7 * 3600_000;

/** Tanggal WIB dalam format YYYYMMDD. */
export function wibDateKey(d: Date): string {
  return new Date(d.getTime() + WIB_OFFSET_MS)
    .toISOString()
    .slice(0, 10)
    .replaceAll("-", "");
}

/** INV-YYYYMMDD-NNNN, urut per hari WIB. Memakai nomor terbesar + 1, bukan jumlah, supaya tidak bentrok. */
export function nextInvoiceCode(
  existing: readonly { invoiceCode: string }[],
  now: Date,
): string {
  const prefix = `INV-${wibDateKey(now)}-`;
  const last = existing
    .filter((o) => o.invoiceCode.startsWith(prefix))
    .reduce(
      (max, o) => Math.max(max, Number(o.invoiceCode.slice(prefix.length))),
      0,
    );
  return prefix + String(last + 1).padStart(4, "0");
}
