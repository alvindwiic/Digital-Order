import { useId, useState, type FormEvent } from "react";
import type { Product } from "../domain/types";
import { useHub } from "../state/hubContext";
import { formatWib } from "./format";
import { ModalDialog } from "./ModalDialog";
import { field, ghostBtn, primaryBtn } from "./styles";

interface Props {
  product: Product;
  onClose: () => void;
}

export function StockDialog({ product, onClose }: Props) {
  const { state, error, addStock } = useHub();
  const uid = useId();
  const [qtyText, setQtyText] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fresh = state.products.find((p) => p.id === product.id) ?? product;
  const remaining = fresh.stock.kind === "limited" ? fresh.stock.remaining : 0;
  const history = state.stockAdjustments
    .filter((a) => a.productId === product.id)
    .slice(-5)
    .reverse();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      if (await addStock(product.id, Number(qtyText), note)) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      labelledBy={`${uid}-title`}
      onClose={onClose}
      className="m-auto w-full max-w-md rounded-lg bg-surface p-0 text-on-surface shadow-xl backdrop:bg-black/30"
    >
      <form onSubmit={(e) => void submit(e)} className="space-y-4 p-6">
        <div>
          <h2
            id={`${uid}-title`}
            className="font-display text-xl font-semibold"
          >
            Tambah stok
          </h2>
          <p className="text-sm text-on-surface-variant">
            {product.name}, stok saat ini {remaining}
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-md bg-status-refunded-bg p-3 text-sm text-status-refunded-fg"
          >
            {error}
          </p>
        )}

        <div className="space-y-1">
          <label htmlFor={`${uid}-qty`} className="block text-sm font-medium">
            Jumlah tambahan
          </label>
          <input
            id={`${uid}-qty`}
            inputMode="numeric"
            value={qtyText}
            onChange={(e) => setQtyText(e.target.value)}
            className={`${field} w-32 font-mono tabular-nums`}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={`${uid}-note`} className="block text-sm font-medium">
            Catatan
          </label>
          <input
            id={`${uid}-note`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Mis. restock dari supplier"
            className={`${field} w-full`}
          />
        </div>

        {history.length > 0 && (
          <section aria-label="Riwayat penambahan stok">
            <h3 className="mb-2 text-sm font-medium">Riwayat terakhir</h3>
            <ul className="space-y-1 text-sm text-on-surface-variant">
              {history.map((a) => (
                <li key={a.id}>
                  {formatWib(a.at)}: +{a.delta} ({a.note}), jadi{" "}
                  {a.remainingAfter}
                </li>
              ))}
            </ul>
          </section>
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
            Tambah stok
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
