import { createContext, useContext } from "react";
import type { HubState } from "../data/schema";
import type { LoadStatus } from "../data/storage";
import type { BulkChange, BulkUndo } from "../domain/bulkPrice";
import type { ProductEdit, ProductInput } from "../domain/catalog";
import type { NewOrderInput, OrderAction } from "../domain/orders";
import type { PlaceOptions } from "./hubService";

export interface HubContextValue {
  state: HubState; // selalu terisi: Provider menahan tampilan sampai data siap
  loadStatus: LoadStatus;
  error: string | null;
  dismissError(): void;
  /** true bila berhasil, false bila ditolak (alasannya muncul di `error`). */
  placeOrder(
    productId: string,
    input: NewOrderInput,
    options?: PlaceOptions,
  ): Promise<boolean>;
  runAction(orderId: string, action: OrderAction): Promise<boolean>;
  createProduct(input: ProductInput): Promise<boolean>;
  updateProduct(productId: string, edit: ProductEdit): Promise<boolean>;
  setArchived(productId: string, archived: boolean): Promise<boolean>;
  addStock(productId: string, qty: number, note: string): Promise<boolean>;
  /** Perubahan harga massal terakhir yang masih bisa diurungkan (hanya selama sesi ini). */
  lastBulkUndo: BulkUndo | null;
  applyBulkChange(change: BulkChange): Promise<boolean>;
  undoBulkChange(): Promise<boolean>;
  resetDemo(): Promise<void>;
}

export const HubContext = createContext<HubContextValue | null>(null);

export function useHub(): HubContextValue {
  const value = useContext(HubContext);
  if (!value) throw new Error("useHub harus dipakai di dalam <HubProvider>.");
  return value;
}
