import type { Order } from "./types";

export const DUPLICATE_WINDOW_MS = 5 * 60_000;

/** Samakan format kontak: huruf kecil, tanpa spasi/tanda hubung/kurung, nomor 08… dan 62… jadi +62…. */
export function normalizeContact(raw: string): string {
  const t = raw.trim().toLowerCase();
  if (t.includes("@")) return t.replace(/\s+/g, "");
  const s = t.replace(/[\s\-().]/g, "");
  if (/^\+?\d+$/.test(s)) {
    if (s.startsWith("+")) return s;
    if (s.startsWith("0")) return `+62${s.slice(1)}`;
    if (s.startsWith("62")) return `+${s}`;
  }
  return s;
}

const normalizeAccount = (a: string): string =>
  a.trim().toLowerCase().replace(/\s+/g, "");

export interface Candidate {
  productId: string;
  buyerContact: string;
  targetAccount?: string;
}

/** Pesanan terbaru yang mirip (produk sama, dan kontak ATAU akun sama, kurang dari jendela waktu), jika ada. Pesanan dibatalkan diabaikan. */
export function findDuplicate(
  existing: readonly Order[],
  c: Candidate,
  now: Date,
  windowMs: number = DUPLICATE_WINDOW_MS,
): Order | undefined {
  const contact = normalizeContact(c.buyerContact);
  const account = c.targetAccount ? normalizeAccount(c.targetAccount) : "";
  return existing
    .filter(
      (o) =>
        o.status !== "cancelled" &&
        o.productId === c.productId &&
        now.getTime() - Date.parse(o.createdAt) < windowMs,
    )
    .filter(
      (o) =>
        normalizeContact(o.buyerContact) === contact ||
        (account !== "" &&
          o.targetAccount !== undefined &&
          normalizeAccount(o.targetAccount) === account),
    )
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
}
