import { normalizeContact } from "./duplicate";
import type { Category, Order, OrderStatus } from "./types";

export interface OrderFilter {
  query?: string; // invoice atau kontak pembeli
  statuses?: readonly OrderStatus[]; // kosong = semua
  category?: Category | "all";
  from?: string; // ISO UTC, inklusif
  to?: string; // ISO UTC, inklusif
}

export function filterOrders(
  orders: readonly Order[],
  f: OrderFilter,
  categoryOf: (productId: string) => Category | undefined,
): Order[] {
  const q = f.query?.trim().toLowerCase() ?? "";
  const qContact = q ? normalizeContact(q) : "";
  const from = f.from ? Date.parse(f.from) : -Infinity;
  const to = f.to ? Date.parse(f.to) : Infinity;
  return orders.filter((o) => {
    if (f.statuses && f.statuses.length > 0 && !f.statuses.includes(o.status))
      return false;
    if (
      f.category &&
      f.category !== "all" &&
      categoryOf(o.productId) !== f.category
    )
      return false;
    const t = Date.parse(o.createdAt);
    if (t < from || t > to) return false;
    if (q) {
      const hit =
        o.invoiceCode.toLowerCase().includes(q) ||
        o.buyerContact.toLowerCase().includes(q) ||
        normalizeContact(o.buyerContact).includes(qContact);
      if (!hit) return false;
    }
    return true;
  });
}

export const newestFirst = (orders: readonly Order[]): Order[] =>
  [...orders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

export interface Page<T> {
  items: T[];
  page: number; // 1-based, sudah dijepit ke rentang valid
  pageCount: number;
  total: number;
}

export function paginate<T>(
  items: readonly T[],
  page: number,
  size = 25,
): Page<T> {
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const p = Math.min(Math.max(1, page), pageCount);
  return {
    items: items.slice((p - 1) * size, p * size),
    page: p,
    pageCount,
    total: items.length,
  };
}
