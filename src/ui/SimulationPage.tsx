import { useMemo, useState } from "react";
import {
  previewBulkChange,
  type BulkChange,
  type ChangeMode,
  type PriceField,
} from "../domain/bulkPrice";
import type { Category } from "../domain/types";
import { useHub } from "../state/hubContext";
import { CATEGORY_LABEL, CATEGORY_OPTIONS } from "./categoryMeta";
import {
  bpsToText,
  formatPercent,
  formatRupiah,
  formatSigned,
  parseSignedPercentBps,
  parseSignedRupiah,
} from "./format";
import { LossTag } from "./LossTag";
import { SimulationCard } from "./SimulationCard";
import { field, ghostBtn, primaryBtn } from "./styles";
import { useIsMobile } from "./useIsMobile";

const FIELD_LABEL: Record<PriceField, string> = {
  baseCost: "Modal",
  sellingPrice: "Harga jual",
};

function describeMode(mode: ChangeMode): string {
  return mode.kind === "percent"
    ? `${mode.bps > 0 ? "+" : ""}${bpsToText(mode.bps)}%`
    : formatSigned(mode.amount);
}

export function SimulationPage() {
  const { state, lastBulkUndo, applyBulkChange, undoBulkChange } = useHub();
  const isMobile = useIsMobile();
  const [category, setCategory] = useState<Category | "all">("all");
  const [priceField, setPriceField] = useState<PriceField>("baseCost");
  const [kind, setKind] = useState<"percent" | "nominal">("percent");
  const [valueText, setValueText] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const mode = useMemo<ChangeMode | null>(() => {
    const n =
      kind === "percent"
        ? parseSignedPercentBps(valueText)
        : parseSignedRupiah(valueText);
    if (!Number.isFinite(n)) return null;
    return kind === "percent"
      ? { kind: "percent", bps: n }
      : { kind: "nominal", amount: n };
  }, [kind, valueText]);

  const change: BulkChange | null = mode
    ? { category, field: priceField, mode }
    : null;
  const rows = useMemo(
    () =>
      mode
        ? previewBulkChange(state.products, {
            category,
            field: priceField,
            mode,
          })
        : [],
    [state.products, category, priceField, mode],
  );
  const changedCount = rows.filter((r) => r.changed).length;
  const newLoss = rows.filter((r) => r.becomesLoss).length;
  const invalid = rows.filter((r) => !r.valid).length;
  const canApply =
    change !== null && rows.length > 0 && invalid === 0 && changedCount > 0;

  const apply = async () => {
    if (!change || submitting) return;
    setSubmitting(true);
    try {
      if (await applyBulkChange(change))
        setNotice(
          `Perubahan diterapkan ke ${changedCount} produk. Pesanan lama tidak berubah.`,
        );
    } finally {
      setSubmitting(false);
    }
  };
  const undo = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      if (await undoBulkChange()) setNotice("Perubahan terakhir diurungkan.");
    } finally {
      setSubmitting(false);
    }
  };

  const last = lastBulkUndo?.change;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold">
          Simulasi harga massal
        </h2>
        <p className="text-sm text-on-surface-variant">
          Lihat dampak ke margin sebelum menerapkan. Perubahan hanya memengaruhi
          katalog, bukan pesanan yang sudah dibuat.
        </p>
      </div>

      <section
        aria-label="Pengaturan simulasi"
        className="grid grid-cols-1 gap-4 rounded-lg border border-outline-variant bg-surface-lowest p-4 sm:grid-cols-4"
      >
        <div className="space-y-1">
          <label htmlFor="sim-category" className="block text-sm font-medium">
            Kategori
          </label>
          <select
            id="sim-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category | "all")}
            className={`${field} w-full`}
          >
            <option value="all">Semua kategori</option>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="sim-field" className="block text-sm font-medium">
            Yang diubah
          </label>
          <select
            id="sim-field"
            value={priceField}
            onChange={(e) => setPriceField(e.target.value as PriceField)}
            className={`${field} w-full`}
          >
            <option value="baseCost">Modal</option>
            <option value="sellingPrice">Harga jual</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="sim-kind" className="block text-sm font-medium">
            Cara
          </label>
          <select
            id="sim-kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as "percent" | "nominal")}
            className={`${field} w-full`}
          >
            <option value="percent">Persen (%)</option>
            <option value="nominal">Nominal (Rp)</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="sim-value" className="block text-sm font-medium">
            Nilai perubahan
          </label>
          <input
            id="sim-value"
            inputMode="decimal"
            value={valueText}
            onChange={(e) => setValueText(e.target.value)}
            placeholder={
              kind === "percent" ? "mis. 18 atau -5" : "mis. 2000 atau -1000"
            }
            className={`${field} w-full font-mono tabular-nums`}
          />
        </div>
      </section>

      <p aria-live="polite" className="text-sm text-on-surface-variant">
        {mode === null &&
          "Isi nilai perubahan (angka negatif untuk menurunkan) untuk melihat pratinjau."}
        {mode !== null &&
          rows.length === 0 &&
          "Tidak ada produk aktif di kategori ini."}
        {mode !== null &&
          rows.length > 0 &&
          `${changedCount} produk berubah, ${newLoss} menjadi rugi`}
        {mode !== null &&
          invalid > 0 &&
          `, ${invalid} hasilnya negatif sehingga tidak bisa diterapkan`}
      </p>

      {rows.length > 0 && isMobile && (
        <ul aria-label="Pratinjau produk" className="space-y-3">
          {rows.map((r) => (
            <SimulationCard
              key={r.product.id}
              row={r}
              fieldLabel={FIELD_LABEL[priceField]}
            />
          ))}
        </ul>
      )}

      {rows.length > 0 && !isMobile && (
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-lowest">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-surface-low text-on-surface-variant">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Produk
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  {FIELD_LABEL[priceField]}, lama ke baru
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Laba per unit, sebelum ke sesudah
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Margin
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.product.id}
                  className="border-t border-outline-variant align-top"
                >
                  <td className="px-4 py-3">
                    <div className="font-medium">{r.product.name}</div>
                    <div className="text-xs text-on-surface-variant">
                      {CATEGORY_LABEL[r.product.category]}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {r.valid
                      ? `${formatRupiah(r.oldValue)} → ${formatRupiah(r.newValue)}`
                      : formatRupiah(r.oldValue)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {`${formatSigned(r.before.netProfit)} → ${formatSigned(r.after.netProfit)}`}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {`${formatPercent(r.before.marginRatio)} → ${formatPercent(r.after.marginRatio)}`}
                  </td>
                  <td className="px-4 py-3">
                    {!r.valid && (
                      <span className="font-semibold text-error">
                        Hasil negatif
                      </span>
                    )}
                    {r.valid && r.becomesLoss && <LossTag label="Jadi rugi" />}
                    {r.valid &&
                      !r.becomesLoss &&
                      r.wasLoss &&
                      r.after.isLoss && <LossTag label="Tetap rugi" />}
                    {r.valid && r.wasLoss && !r.after.isLoss && (
                      <span className="font-semibold text-primary">
                        Tidak rugi lagi
                      </span>
                    )}
                    {r.valid && !r.changed && (
                      <span className="text-on-surface-variant">
                        Tidak berubah
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={`${primaryBtn} disabled:opacity-40`}
          disabled={!canApply || submitting}
          onClick={() => void apply()}
        >
          Terapkan perubahan
        </button>
      </div>

      {notice && (
        <p
          role="status"
          className="rounded-md bg-status-completed-bg p-3 text-sm text-status-completed-fg"
        >
          {notice}
        </p>
      )}

      {lastBulkUndo && last && (
        <section
          aria-label="Perubahan terakhir"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-outline-variant bg-surface-lowest p-4 text-sm"
        >
          <p>
            Perubahan terakhir: {FIELD_LABEL[last.field]}{" "}
            {describeMode(last.mode)} pada{" "}
            {last.category === "all"
              ? "semua kategori"
              : CATEGORY_LABEL[last.category]}
            , {lastBulkUndo.entries.length} produk.
          </p>
          <button
            type="button"
            disabled={submitting}
            className={`${ghostBtn} disabled:opacity-40`}
            onClick={() => void undo()}
          >
            Urungkan perubahan terakhir
          </button>
        </section>
      )}
    </div>
  );
}
