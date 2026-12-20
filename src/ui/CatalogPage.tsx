import { useMemo, useState } from "react";
import { calcMargin, feeAmount } from "../domain/margin";
import { isLowStock } from "../domain/orders";
import type { Product } from "../domain/types";
import { useHub } from "../state/hubContext";
import { CATEGORY_LABEL } from "./categoryMeta";
import { EmptyState } from "./EmptyState";
import { formatPercent, formatRupiah } from "./format";
import { LossTag } from "./LossTag";
import { ProductCard } from "./ProductCard";
import { ProductDialog } from "./ProductDialog";
import { ProfitLine } from "./ProfitLine";
import { StockDialog } from "./StockDialog";
import { ghostBtn, primaryBtn } from "./styles";
import { useIsMobile } from "./useIsMobile";

type DialogState =
  | { kind: "product"; product: Product | null }
  | { kind: "stock"; product: Product }
  | null;

export function CatalogPage() {
  const { state, setArchived, dismissError } = useHub();
  const isMobile = useIsMobile();
  const [showArchived, setShowArchived] = useState(false);
  const [dialog, setDialog] = useState<DialogState>(null);

  const products = useMemo(
    () => state.products.filter((p) => showArchived || !p.archivedAt),
    [state.products, showArchived],
  );
  const lowStock = useMemo(
    () => state.products.filter((p) => !p.archivedAt && isLowStock(p)),
    [state.products],
  );
  const closeDialog = () => {
    dismissError();
    setDialog(null);
  };
  const openDialog = (next: DialogState) => {
    dismissError();
    setDialog(next);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold">Katalog produk</h2>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
            />
            Tampilkan produk arsip
          </label>
          <button
            type="button"
            className={primaryBtn}
            onClick={() => openDialog({ kind: "product", product: null })}
          >
            Tambah produk
          </button>
        </div>
      </div>

      {lowStock.length > 0 && (
        <p
          role="status"
          className="rounded-md bg-status-pending-bg p-3 text-sm text-status-pending-fg"
        >
          {lowStock.length} produk stok menipis:{" "}
          {lowStock.map((p) => p.name).join(", ")}
        </p>
      )}

      {products.length === 0 ? (
        <EmptyState
          icon="inventory_2"
          title={
            state.products.length === 0
              ? "Belum ada produk"
              : "Semua produk diarsipkan"
          }
          description={
            state.products.length === 0
              ? "Tambahkan produk pertama supaya bisa dipakai di pesanan."
              : "Produk arsip tidak muncul di form pesanan. Tampilkan atau pulihkan untuk memakainya lagi."
          }
          action={
            state.products.length === 0 ? (
              <button
                type="button"
                className={primaryBtn}
                onClick={() => openDialog({ kind: "product", product: null })}
              >
                Tambah produk
              </button>
            ) : (
              <button
                type="button"
                className={ghostBtn}
                onClick={() => setShowArchived(true)}
              >
                Tampilkan produk arsip
              </button>
            )
          }
        />
      ) : isMobile ? (
        <ul aria-label="Daftar produk" className="space-y-3">
          {products.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              onEdit={() => openDialog({ kind: "product", product: p })}
              onStock={() => openDialog({ kind: "stock", product: p })}
              onToggleArchive={() =>
                void setArchived(p.id, p.archivedAt === null)
              }
            />
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-lowest">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-surface-low text-on-surface-variant">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Produk
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Harga jual
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Modal
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Laba per unit
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Stok
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const m = calcMargin({
                  unitPrice: p.sellingPrice,
                  unitCost: p.baseCost,
                  quantity: 1,
                  fee: feeAmount(p.sellingPrice, p.paymentFeeBps),
                });
                const archived = p.archivedAt !== null;
                return (
                  <tr
                    key={p.id}
                    className={`border-t border-outline-variant align-top ${archived ? "bg-surface-low" : ""}`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-on-surface-variant">
                        {CATEGORY_LABEL[p.category]}, fee{" "}
                        {formatPercent(p.paymentFeeBps / 10000)}
                        {archived && (
                          <span className="ml-2 rounded-full bg-status-cancelled-bg px-2 py-0.5 font-semibold text-status-cancelled-fg">
                            Diarsipkan
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatRupiah(p.sellingPrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatRupiah(p.baseCost)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      <div>
                        <ProfitLine
                          net={m.netProfit}
                          ratio={m.marginRatio}
                          isLoss={m.isLoss}
                        />
                      </div>
                      {m.isLoss && <LossTag className="mt-1" />}
                    </td>
                    <td className="px-4 py-3">
                      {p.stock.kind === "unlimited" ? (
                        <span className="text-on-surface-variant">
                          Tidak terbatas
                        </span>
                      ) : (
                        <span className="flex items-center gap-2">
                          <span className="font-mono tabular-nums">
                            {p.stock.remaining}
                          </span>
                          {isLowStock(p) && (
                            <span className="rounded-full bg-status-pending-bg px-2 py-0.5 text-xs font-semibold text-status-pending-fg">
                              Menipis
                            </span>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={ghostBtn}
                          aria-label={`Edit ${p.name}`}
                          onClick={() =>
                            openDialog({ kind: "product", product: p })
                          }
                        >
                          Edit
                        </button>
                        {p.stock.kind === "limited" && (
                          <button
                            type="button"
                            className={ghostBtn}
                            aria-label={`Tambah stok ${p.name}`}
                            onClick={() =>
                              openDialog({ kind: "stock", product: p })
                            }
                          >
                            + Stok
                          </button>
                        )}
                        <button
                          type="button"
                          className={ghostBtn}
                          aria-label={`${archived ? "Pulihkan" : "Arsipkan"} ${p.name}`}
                          onClick={() => void setArchived(p.id, !archived)}
                        >
                          {archived ? "Pulihkan" : "Arsipkan"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm text-on-surface-variant">
        {products.length} produk ditampilkan
      </p>

      {dialog?.kind === "product" && (
        <ProductDialog product={dialog.product} onClose={closeDialog} />
      )}
      {dialog?.kind === "stock" && (
        <StockDialog product={dialog.product} onClose={closeDialog} />
      )}
    </div>
  );
}
