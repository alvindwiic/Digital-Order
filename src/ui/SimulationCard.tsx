import type { BulkRow } from "../domain/bulkPrice";
import { CATEGORY_LABEL } from "./categoryMeta";
import { formatPercent, formatRupiah, formatSigned } from "./format";
import { LossTag } from "./LossTag";

/** Satu baris pratinjau simulasi sebagai kartu (tampilan HP). */
export function SimulationCard({
  row: r,
  fieldLabel,
}: {
  row: BulkRow;
  fieldLabel: string;
}) {
  return (
    <li className="space-y-2 rounded-lg border border-outline-variant bg-surface-lowest p-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium">{r.product.name}</p>
          <p className="text-xs text-on-surface-variant">
            {CATEGORY_LABEL[r.product.category]}
          </p>
        </div>
        <div>
          {!r.valid && (
            <span className="font-semibold text-error">Hasil negatif</span>
          )}
          {r.valid && r.becomesLoss && <LossTag label="Jadi rugi" />}
          {r.valid && !r.becomesLoss && r.wasLoss && r.after.isLoss && (
            <LossTag label="Tetap rugi" />
          )}
          {r.valid && r.wasLoss && !r.after.isLoss && (
            <span className="font-semibold text-primary">Tidak rugi lagi</span>
          )}
          {r.valid && !r.changed && (
            <span className="text-on-surface-variant">Tidak berubah</span>
          )}
        </div>
      </div>
      <dl className="space-y-1">
        <div className="flex justify-between gap-3">
          <dt className="text-on-surface-variant">{fieldLabel}</dt>
          <dd className="font-mono tabular-nums">
            {r.valid
              ? `${formatRupiah(r.oldValue)} → ${formatRupiah(r.newValue)}`
              : formatRupiah(r.oldValue)}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-on-surface-variant">Laba per unit</dt>
          <dd className="font-mono tabular-nums">{`${formatSigned(r.before.netProfit)} → ${formatSigned(r.after.netProfit)}`}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-on-surface-variant">Margin</dt>
          <dd className="font-mono tabular-nums">{`${formatPercent(r.before.marginRatio)} → ${formatPercent(r.after.marginRatio)}`}</dd>
        </div>
      </dl>
    </li>
  );
}
