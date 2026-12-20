import { calcMargin, feeAmount } from "../domain/margin";
import { isLowStock } from "../domain/orders";
import type { Product } from "../domain/types";
import { CATEGORY_LABEL } from "./categoryMeta";
import { formatPercent, formatRupiah } from "./format";
import { LossTag } from "./LossTag";
import { ProfitLine } from "./ProfitLine";
import { ghostBtn } from "./styles";

interface Props {
  product: Product;
  onEdit: () => void;
  onStock: () => void;
  onToggleArchive: () => void;
}

/** Satu produk sebagai kartu (tampilan HP). Isinya sama dengan satu baris tabel Katalog. */
export function ProductCard({
  product: p,
  onEdit,
  onStock,
  onToggleArchive,
}: Props) {
  const m = calcMargin({
    unitPrice: p.sellingPrice,
    unitCost: p.baseCost,
    quantity: 1,
    fee: feeAmount(p.sellingPrice, p.paymentFeeBps),
  });
  const archived = p.archivedAt !== null;
  return (
    <li
      className={`space-y-3 rounded-lg border border-outline-variant p-4 ${archived ? "bg-surface-low" : "bg-surface-lowest"}`}
    >
      <div>
        <p className="font-medium">{p.name}</p>
        <p className="text-xs text-on-surface-variant">
          {CATEGORY_LABEL[p.category]}, fee{" "}
          {formatPercent(p.paymentFeeBps / 10000)}
          {archived && (
            <span className="ml-2 rounded-full bg-status-cancelled-bg px-2 py-0.5 font-semibold text-status-cancelled-fg">
              Diarsipkan
            </span>
          )}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div>
          <dt className="text-xs text-on-surface-variant">Harga jual</dt>
          <dd className="font-mono tabular-nums">
            {formatRupiah(p.sellingPrice)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-on-surface-variant">Modal</dt>
          <dd className="font-mono tabular-nums">{formatRupiah(p.baseCost)}</dd>
        </div>
        <div>
          <dt className="text-xs text-on-surface-variant">Laba per unit</dt>
          <dd>
            <ProfitLine
              net={m.netProfit}
              ratio={m.marginRatio}
              isLoss={m.isLoss}
            />
            {m.isLoss && <LossTag className="ml-2" />}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-on-surface-variant">Stok</dt>
          <dd>
            {p.stock.kind === "unlimited" ? (
              <span className="text-on-surface-variant">Tidak terbatas</span>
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
          </dd>
        </div>
      </dl>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`${ghostBtn} min-h-10`}
          aria-label={`Edit ${p.name}`}
          onClick={onEdit}
        >
          Edit
        </button>
        {p.stock.kind === "limited" && (
          <button
            type="button"
            className={`${ghostBtn} min-h-10`}
            aria-label={`Tambah stok ${p.name}`}
            onClick={onStock}
          >
            + Stok
          </button>
        )}
        <button
          type="button"
          className={`${ghostBtn} min-h-10`}
          aria-label={`${archived ? "Pulihkan" : "Arsipkan"} ${p.name}`}
          onClick={onToggleArchive}
        >
          {archived ? "Pulihkan" : "Arsipkan"}
        </button>
      </div>
    </li>
  );
}
