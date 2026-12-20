import type { HubRepository } from "../data/repository";
import type { HubState } from "../data/schema";
import { StorageFullError } from "../data/storage";
import * as bulk from "../domain/bulkPrice";
import * as catalog from "../domain/catalog";
import { nextInvoiceCode } from "../domain/invoice";
import {
  applyAction,
  createOrder,
  type NewOrderInput,
  type OrderAction,
} from "../domain/orders";
import { DomainError } from "../domain/types";

/** Sumber waktu dan id dipisah supaya tes bisa menetapkannya (tidak bergantung jam sungguhan). */
export interface Env {
  now(): Date;
  newId(): string;
}
/** Opsi saat membuat pesanan. `duplicateOfInvoice`: operator sudah diperingatkan dan tetap melanjutkan. */
export interface PlaceOptions {
  duplicateOfInvoice?: string;
}

export const realEnv: Env = {
  now: () => new Date(),
  newId: () => crypto.randomUUID(),
};

/** Pesan yang aman ditampilkan ke operator. Error tak dikenal tidak membocorkan detail teknis. */
export function describeError(e: unknown): string {
  if (e instanceof DomainError || e instanceof StorageFullError)
    return e.message;
  return "Terjadi kesalahan tak terduga. Muat ulang halaman lalu coba lagi.";
}

/**
 * Lapisan "use case": merangkai domain (aturan) dan repository (penyimpanan).
 * Selalu membaca state terbaru dari repository, jadi tidak ada risiko memakai state UI yang basi.
 */
export function createHubService(repo: HubRepository, env: Env = realEnv) {
  let pendingWrite: Promise<unknown> = Promise.resolve();
  // Serialisasi semua mutasi agar klik cepat / backend async tidak mengalami race condition.
  const enqueue = <T>(run: () => Promise<T>): Promise<T> => {
    const next = pendingWrite.then(run, run);
    pendingWrite = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };

  const mustFind = <T extends { id: string }>(
    list: T[],
    id: string,
    what: string,
  ): T => {
    const found = list.find((x) => x.id === id);
    if (!found) throw new Error(`${what} ${id} tidak ditemukan.`);
    return found;
  };

  return {
    load: () => repo.load(),

    placeOrder(
      productId: string,
      input: NewOrderInput,
      options?: PlaceOptions,
    ): Promise<HubState> {
      return enqueue(async () => {
        const { state } = await repo.load();
        const product = mustFind(state.products, productId, "Produk");
        const now = env.now();
        const outcome = createOrder(product, input, {
          id: env.newId(),
          invoiceCode: nextInvoiceCode(state.orders, now),
          auditId: env.newId(),
          now: now.toISOString(),
          ...(options?.duplicateOfInvoice
            ? {
                auditNote: `Pesanan dibuat. Operator melanjutkan meski mirip ${options.duplicateOfInvoice}.`,
              }
            : {}),
        });
        return repo.commit(outcome);
      });
    },

    runAction(orderId: string, action: OrderAction): Promise<HubState> {
      return enqueue(async () => {
        const { state } = await repo.load();
        const order = mustFind(state.orders, orderId, "Pesanan");
        const product = mustFind(state.products, order.productId, "Produk");
        const outcome = applyAction(order, product, action, {
          auditId: env.newId(),
          now: env.now().toISOString(),
        });
        return repo.commit(outcome);
      });
    },

    createProduct(input: catalog.ProductInput): Promise<HubState> {
      return enqueue(async () => {
        const { state } = await repo.load();
        return repo.saveProduct(
          catalog.createProduct(input, state.products, env.newId()),
        );
      });
    },

    updateProduct(
      productId: string,
      edit: catalog.ProductEdit,
    ): Promise<HubState> {
      return enqueue(async () => {
        const { state } = await repo.load();
        const current = mustFind(state.products, productId, "Produk");
        return repo.saveProduct(
          catalog.updateProduct(current, edit, state.products),
        );
      });
    },

    setArchived(productId: string, archived: boolean): Promise<HubState> {
      return enqueue(async () => {
        const { state } = await repo.load();
        const current = mustFind(state.products, productId, "Produk");
        return repo.saveProduct(
          catalog.setArchived(current, archived, env.now().toISOString()),
        );
      });
    },

    addStock(
      productId: string,
      qty: number,
      note: string,
    ): Promise<HubState> {
      return enqueue(async () => {
        const { state } = await repo.load();
        const current = mustFind(state.products, productId, "Produk");
        const { product, adjustment } = catalog.adjustStock(
          current,
          qty,
          note,
          {
            id: env.newId(),
            now: env.now().toISOString(),
          },
        );
        return repo.saveProduct(product, adjustment);
      });
    },

    applyBulkChange(
      change: bulk.BulkChange,
    ): Promise<{ state: HubState; undo: bulk.BulkUndo }> {
      return enqueue(async () => {
        const { state } = await repo.load();
        const { changed, undo } = bulk.applyBulkChange(state.products, change);
        return { state: await repo.saveProducts(changed), undo };
      });
    },

    undoBulkChange(undo: bulk.BulkUndo): Promise<HubState> {
      return enqueue(async () => {
        const { state } = await repo.load();
        return repo.saveProducts(bulk.undoBulkChange(state.products, undo));
      });
    },

    resetToSeed: () => enqueue(() => repo.resetToSeed()),
  };
}
export type HubService = ReturnType<typeof createHubService>;
