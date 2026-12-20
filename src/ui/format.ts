/** Rp 125.000 (tanpa desimal). Negatif: -Rp 4.950. */
export function formatRupiah(n: number): string {
  return `${n < 0 ? "-" : ""}Rp ${Math.abs(n).toLocaleString("id-ID")}`;
}

/** +Rp 3.450 / -Rp 4.950 / Rp 0. Tanda selalu ikut angka, jadi tidak perlu kata 'Rugi' di depannya. */
export function formatSigned(n: number): string {
  return `${n > 0 ? "+" : ""}${formatRupiah(n)}`;
}

/** 0.175 → 17,5% */
export function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1).replace(".", ",")}%`;
}

const wib = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** 2026-12-15T07:32:00Z → 15 Des 2026, 14:32 WIB */
export function formatWib(iso: string): string {
  const p = Object.fromEntries(
    wib.formatToParts(new Date(iso)).map((x) => [x.type, x.value]),
  );
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} WIB`;
}

/** "Rp 1.500.000" → 1500000. Negatif, desimal, atau tanpa angka → NaN (domain akan menolaknya). */
export function parseRupiah(input: string): number {
  const t = input.trim().replace(/^rp\s*/i, "");
  if (!t || /^-/.test(t)) return Number.NaN;
  if (!/^\d+$/.test(t) && !/^\d{1,3}(\.\d{3})+$/.test(t)) return Number.NaN;
  return Number(t.replace(/\./g, ""));
}

/** "2,5" atau "2.5%" → 250 (basis points). Format tidak valid → NaN. */
export function parsePercentBps(input: string): number {
  const t = input.trim().replace("%", "").replace(",", ".");
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : Number.NaN;
}

/** 250 → "2,5" (untuk mengisi kolom input persen). */
export const bpsToText = (bps: number): string =>
  String(bps / 100).replace(".", ",");

/** "-5", "+18", "2,5" → bps bertanda (-500, 1800, 250). Tidak valid → NaN. */
export function parseSignedPercentBps(input: string): number {
  const t = input.trim();
  const v = parsePercentBps(t.replace(/^[+-]/, ""));
  return t.startsWith("-") && v !== 0 ? -v : v;
}

/** "-5.000", "+Rp 2.000" → -5000, 2000. Tidak ada angka → NaN. */
export function parseSignedRupiah(input: string): number {
  const t = input.trim();
  const v = parseRupiah(t.replace(/^[+-]/, ""));
  return t.startsWith("-") && v !== 0 ? -v : v;
}
