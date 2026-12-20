import type { Outcome } from "../domain/orders";
import type { Product, StockAdjustment } from "../domain/types";
import { createSeed } from "./seed";
import type { HubState } from "./schema";
import {
  loadState,
  saveState,
  type KeyValueStorage,
  type LoadResult,
} from "./storage";

/**
 * Pintu tunggal ke data. UI tidak tahu data disimpan di mana: v1 localStorage, v2 bisa Supabase
 * dengan interface yang sama. Semua method async supaya penggantinya (jaringan) tidak mengubah pemanggil.
 */
export interface HubRepository {
  load(): Promise<LoadResult>;
  /** Simpan produk (baru atau ubah). Bila ada penyesuaian stok, dicatat bersamaan dalam satu penulisan. */
  saveProduct(
    product: Product,
    adjustment?: StockAdjustment,
  ): Promise<HubState>;
  /** Simpan beberapa produk sekaligus dalam SATU penulisan (semua berhasil atau tidak sama sekali). */
  saveProducts(products: readonly Product[]): Promise<HubState>;
  /** Simpan hasil createOrder/applyAction (pesanan + produk + audit) dalam SATU penulisan. */
  commit(outcome: Outcome): Promise<HubState>;
  resetToSeed(): Promise<HubState>;
}

export function createLocalRepository(
  storage: KeyValueStorage,
  seed: () => HubState = createSeed,
): HubRepository {
  let cache: LoadResult | null = null;

  const current = (): LoadResult => (cache ??= loadState(storage, seed));
  // Tulis ke storage dulu; cache baru diganti bila berhasil. Kalau gagal, state lama tetap utuh.
  const persist = (next: HubState): HubState => {
    saveState(storage, next);
    cache = { state: next, status: "ok" };
    return next;
  };
  const upsert = <T extends { id: string }>(list: T[], item: T): T[] =>
    list.some((x) => x.id === item.id)
      ? list.map((x) => (x.id === item.id ? item : x))
      : [...list, item];

  return {
    load: () => Promise.resolve().then(current),
    saveProduct: (product, adjustment) =>
      Promise.resolve().then(() => {
        const s = current().state;
        if (
          adjustment &&
          s.stockAdjustments.some((a) => a.id === adjustment.id)
        ) {
          throw new Error(
            `Penyesuaian stok ${adjustment.id} sudah ada (log append-only).`,
          );
        }
        return persist({
          ...s,
          products: upsert(s.products, product),
          stockAdjustments: adjustment
            ? [...s.stockAdjustments, adjustment]
            : s.stockAdjustments,
        });
      }),
    saveProducts: (products) =>
      Promise.resolve().then(() => {
        const s = current().state;
        return persist({
          ...s,
          products: products.reduce((list, p) => upsert(list, p), s.products),
        });
      }),
    commit: (o) =>
      Promise.resolve().then(() => {
        const s = current().state;
        if (s.audit.some((a) => a.id === o.audit.id))
          throw new Error(
            `Audit ${o.audit.id} sudah ada (audit log append-only).`,
          );
        return persist({
          ...s,
          orders: upsert(s.orders, o.order),
          products: upsert(s.products, o.product),
          audit: [...s.audit, o.audit],
        });
      }),
    resetToSeed: () => Promise.resolve().then(() => persist(seed())),
  };
}
