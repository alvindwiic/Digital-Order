import { useId, useState, type FormEvent } from "react";
import { calcMargin, feeAmount, minSellingPrice } from "../domain/margin";
import { DomainError, type Category, type Product } from "../domain/types";
import { useHub } from "../state/hubContext";
import { CATEGORY_OPTIONS } from "./categoryMeta";
import {
  bpsToText,
  formatRupiah,
  parsePercentBps,
  parseRupiah,
} from "./format";
import { LossTag } from "./LossTag";
import { ModalDialog } from "./ModalDialog";
import { ProfitLine } from "./ProfitLine";
import { field, ghostBtn, primaryBtn } from "./styles";

interface Props {
  product: Product | null; // null = produk baru
  onClose: () => void;
}

type Recommendation = { price: number } | { error: string } | null;

/** Harga jual minimum untuk target margin. Input yang belum lengkap menghasilkan null. */
function recommend(
  baseCost: number,
  feeBps: number,
  targetBps: number,
): Recommendation {
  if (![baseCost, feeBps, targetBps].every(Number.isFinite)) return null;
  try {
    return { price: minSellingPrice(baseCost, feeBps, targetBps) };
  } catch (e) {
    return {
      error: e instanceof DomainError ? e.message : "Input tidak valid.",
    };
  }
}

export function ProductDialog({ product, onClose }: Props) {
  const { error, createProduct, updateProduct } = useHub();
  const uid = useId();
  const stock0 = product?.stock;
  const limited0 = stock0 && stock0.kind === "limited" ? stock0 : null;

  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState<Category>(
    product?.category ?? "game-topup",
  );
  const [baseText, setBaseText] = useState(
    product ? String(product.baseCost) : "",
  );
  const [priceText, setPriceText] = useState(
    product ? String(product.sellingPrice) : "",
  );
  const [feeText, setFeeText] = useState(
    bpsToText(product?.paymentFeeBps ?? 250),
  );
  const [limited, setLimited] = useState(product ? limited0 !== null : false);
  const [stockText, setStockText] = useState(
    limited0 ? String(limited0.remaining) : "0",
  );
  const [thresholdText, setThresholdText] = useState(
    limited0 ? String(limited0.lowThreshold) : "5",
  );
  const [targetText, setTargetText] = useState("20");
  const [submitting, setSubmitting] = useState(false);

  const baseCost = parseRupiah(baseText);
  const price = parseRupiah(priceText);
  const feeBps = parsePercentBps(feeText);
  const unit = [baseCost, price, feeBps].every(Number.isFinite)
    ? calcMargin({
        unitPrice: price,
        unitCost: baseCost,
        quantity: 1,
        fee: feeAmount(price, feeBps),
      })
    : null;
  const rec = recommend(baseCost, feeBps, parsePercentBps(targetText));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const common = {
        name,
        category,
        baseCost,
        sellingPrice: price,
        paymentFeeBps: feeBps,
      };
      const ok = product
        ? await updateProduct(product.id, {
            ...common,
            ...(limited0 ? { lowThreshold: parseRupiah(thresholdText) } : {}),
          })
        : await createProduct({
            ...common,
            stock: limited
              ? {
                  kind: "limited",
                  remaining: parseRupiah(stockText),
                  lowThreshold: parseRupiah(thresholdText),
                }
              : { kind: "unlimited" },
          });
      if (ok) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const id = (k: string) => `${uid}-${k}`;
  const label = "block text-sm font-medium";

  return (
    <ModalDialog
      labelledBy={id("title")}
      onClose={onClose}
      className="m-auto max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg bg-surface p-0 text-on-surface shadow-xl backdrop:bg-black/30"
    >
      <form onSubmit={(e) => void submit(e)} className="space-y-4 p-6">
        <h2 id={id("title")} className="font-display text-xl font-semibold">
          {product ? "Edit produk" : "Tambah produk"}
        </h2>

        {error && (
          <p
            role="alert"
            className="rounded-md bg-status-refunded-bg p-3 text-sm text-status-refunded-fg"
          >
            {error}
          </p>
        )}

        <div className="space-y-1">
          <label htmlFor={id("name")} className={label}>
            Nama produk
          </label>
          <input
            id={id("name")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${field} w-full`}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor={id("category")} className={label}>
            Kategori
          </label>
          <select
            id={id("category")}
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
            className={`${field} w-full`}
          >
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor={id("base")} className={label}>
              Modal per unit (Rp)
            </label>
            <input
              id={id("base")}
              inputMode="numeric"
              value={baseText}
              onChange={(e) => setBaseText(e.target.value)}
              className={`${field} w-full font-mono tabular-nums`}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={id("price")} className={label}>
              Harga jual (Rp)
            </label>
            <input
              id={id("price")}
              inputMode="numeric"
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
              className={`${field} w-full font-mono tabular-nums`}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={id("fee")} className={label}>
              Fee kanal bayar (%)
            </label>
            <input
              id={id("fee")}
              inputMode="decimal"
              value={feeText}
              onChange={(e) => setFeeText(e.target.value)}
              className={`${field} w-full font-mono tabular-nums`}
            />
          </div>
        </div>

        <section
          aria-label="Margin per unit"
          aria-live="polite"
          className="rounded-md border border-outline-variant bg-surface-lowest p-4 text-sm"
        >
          {unit ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-on-surface-variant">
                Fee per unit {formatRupiah(unit.fee)}
              </span>
              <span className="font-mono tabular-nums">
                Laba per unit{" "}
                <ProfitLine
                  net={unit.netProfit}
                  ratio={unit.marginRatio}
                  isLoss={unit.isLoss}
                />
                {unit.isLoss && <LossTag className="ml-2" />}
              </span>
            </div>
          ) : (
            <p className="text-on-surface-variant">
              Isi modal, harga jual, dan fee untuk melihat margin per unit.
            </p>
          )}
        </section>

        <section
          aria-label="Rekomendasi harga"
          className="space-y-2 rounded-md border border-outline-variant bg-surface-lowest p-4"
        >
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label htmlFor={id("target")} className={label}>
                Target margin (%)
              </label>
              <input
                id={id("target")}
                inputMode="decimal"
                value={targetText}
                onChange={(e) => setTargetText(e.target.value)}
                className={`${field} w-28 font-mono tabular-nums`}
              />
            </div>
            {rec && "price" in rec && (
              <button
                type="button"
                className={ghostBtn}
                onClick={() => setPriceText(String(rec.price))}
              >
                Pakai harga ini
              </button>
            )}
          </div>
          <p
            aria-live="polite"
            className={`text-sm ${rec && "error" in rec ? "text-error" : "text-on-surface-variant"}`}
          >
            {rec === null &&
              "Isi modal, fee, dan target margin untuk melihat harga minimum."}
            {rec && "price" in rec && (
              <>
                Harga jual minimum:{" "}
                <strong className="font-mono">{formatRupiah(rec.price)}</strong>
              </>
            )}
            {rec && "error" in rec && rec.error}
          </p>
        </section>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor={id("stock-kind")} className={label}>
              Tipe stok
            </label>
            <select
              id={id("stock-kind")}
              value={limited ? "limited" : "unlimited"}
              disabled={product !== null}
              onChange={(e) => setLimited(e.target.value === "limited")}
              className={`${field} w-full disabled:opacity-60`}
            >
              <option value="unlimited">Tidak terbatas</option>
              <option value="limited">Terbatas</option>
            </select>
          </div>
          {limited && (
            <>
              <div className="space-y-1">
                <label htmlFor={id("stock")} className={label}>
                  {product ? "Stok saat ini" : "Stok awal"}
                </label>
                <input
                  id={id("stock")}
                  inputMode="numeric"
                  value={stockText}
                  disabled={product !== null}
                  onChange={(e) => setStockText(e.target.value)}
                  className={`${field} w-full font-mono tabular-nums disabled:opacity-60`}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor={id("threshold")} className={label}>
                  Ambang stok menipis
                </label>
                <input
                  id={id("threshold")}
                  inputMode="numeric"
                  value={thresholdText}
                  onChange={(e) => setThresholdText(e.target.value)}
                  className={`${field} w-full font-mono tabular-nums`}
                />
              </div>
            </>
          )}
        </div>
        {product && limited && (
          <p className="text-xs text-on-surface-variant">
            Jumlah stok diubah lewat tombol Tambah stok di daftar produk, supaya
            tercatat.
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" className={ghostBtn} onClick={onClose}>
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`${primaryBtn} disabled:opacity-40`}
          >
            {product ? "Simpan perubahan" : "Simpan produk"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
