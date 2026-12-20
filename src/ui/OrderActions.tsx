import { useId, useState, type FormEvent } from "react";
import { grossOf, totalRefunded, type OrderAction } from "../domain/orders";
import type { Order } from "../domain/types";
import { formatRupiah, parseRupiah } from "./format";
import { dangerBtn, field, ghostBtn, primaryBtn } from "./styles";

type Mode = "complete" | "cancel" | "refund" | null;

interface Props {
  order: Order;
  /** true bila aksi berhasil; false bila ditolak (alasan tampil di banner error). */
  onRun: (action: OrderAction) => Promise<boolean>;
}

const box =
  "mt-4 space-y-3 rounded-md border border-outline-variant bg-surface-lowest p-4";

export function OrderActions({ order, onRun }: Props) {
  const uid = useId();
  const [mode, setMode] = useState<Mode>(null);
  const [text, setText] = useState("");
  const [amount, setAmount] = useState("");
  const [restock, setRestock] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const open = (m: Mode) => {
    setMode(m);
    setText("");
    setAmount("");
    setRestock(false);
  };
  const run = async (action: OrderAction): Promise<boolean> => {
    if (submitting) return false;
    setSubmitting(true);
    try {
      return await onRun(action);
    } finally {
      setSubmitting(false);
    }
  };
  // Form tetap terbuka kalau aksi ditolak, supaya operator bisa memperbaiki isiannya.
  const submit = (action: OrderAction) => async (e: FormEvent) => {
    e.preventDefault();
    if (await run(action)) open(null);
  };

  if (order.status === "cancelled" || order.status === "refunded") {
    return (
      <p className="text-sm text-on-surface-variant">
        Status akhir: tidak ada aksi lagi.
      </p>
    );
  }

  const remaining =
    order.status === "completed"
      ? grossOf(order) - totalRefunded(order.refunds)
      : 0;
  const fullAtOnce =
    order.status === "completed" &&
    order.refunds.length === 0 &&
    parseRupiah(amount) === remaining;
  const reasonInput = (
    <input
      id={`${uid}-text`}
      value={text}
      onChange={(e) => setText(e.target.value)}
      className={`${field} w-full`}
    />
  );
  const cancelLink = (
    <button type="button" className={ghostBtn} onClick={() => open(null)}>
      Batal
    </button>
  );

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {order.status === "pending" && (
          <button
            type="button"
            disabled={submitting}
            className={`${primaryBtn} disabled:opacity-40`}
            onClick={() => void run({ type: "process" })}
          >
            Proses pesanan
          </button>
        )}
        {order.status === "processing" && (
          <button
            type="button"
            className={primaryBtn}
            onClick={() => open("complete")}
          >
            Selesaikan pesanan
          </button>
        )}
        {(order.status === "pending" || order.status === "processing") && (
          <button
            type="button"
            className={ghostBtn}
            onClick={() => open("cancel")}
          >
            Batalkan pesanan
          </button>
        )}
        {order.status === "completed" && (
          <button
            type="button"
            className={ghostBtn}
            onClick={() => open("refund")}
          >
            Refund pesanan
          </button>
        )}
      </div>

      {mode === "complete" && (
        <form
          onSubmit={submit({ type: "complete", proof: text })}
          className={box}
        >
          <label htmlFor={`${uid}-text`} className="block text-sm font-medium">
            Bukti pemrosesan
          </label>
          {reasonInput}
          <p className="text-xs text-on-surface-variant">
            Mis. ID transaksi supplier. Minimal 3 karakter.
          </p>
          <div className="flex gap-2">
            <button type="submit" className={primaryBtn}>
              Tandai selesai
            </button>
            {cancelLink}
          </div>
        </form>
      )}

      {mode === "cancel" && (
        <form
          onSubmit={submit({ type: "cancel", reason: text })}
          className={box}
        >
          <label htmlFor={`${uid}-text`} className="block text-sm font-medium">
            Alasan pembatalan
          </label>
          {reasonInput}
          <p className="text-xs text-on-surface-variant">
            Pembatalan tidak bisa diurungkan. Stok produk dikembalikan.
          </p>
          <div className="flex gap-2">
            <button type="submit" className={dangerBtn}>
              Konfirmasi pembatalan
            </button>
            {cancelLink}
          </div>
        </form>
      )}

      {mode === "refund" && order.status === "completed" && (
        <form
          onSubmit={submit({
            type: "refund",
            amount: parseRupiah(amount),
            reason: text,
            restock: restock && fullAtOnce,
          })}
          className={box}
        >
          <label
            htmlFor={`${uid}-amount`}
            className="block text-sm font-medium"
          >
            Nominal refund
          </label>
          <div className="flex gap-2">
            <input
              id={`${uid}-amount`}
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${field} w-full font-mono tabular-nums`}
            />
            <button
              type="button"
              className={ghostBtn}
              onClick={() => setAmount(String(remaining))}
            >
              Isi sisa penuh
            </button>
          </div>
          <p className="text-xs text-on-surface-variant">
            Sisa yang bisa direfund: {formatRupiah(remaining)}
          </p>
          <label htmlFor={`${uid}-text`} className="block text-sm font-medium">
            Alasan refund
          </label>
          {reasonInput}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={restock && fullAtOnce}
              disabled={!fullAtOnce}
              onChange={(e) => setRestock(e.target.checked)}
            />
            Kembalikan stok dan modal (hanya refund penuh sekaligus)
          </label>
          <p className="text-xs text-on-surface-variant">
            Refund tidak bisa diurungkan. Fee kanal bayar tidak dikembalikan.
          </p>
          <div className="flex gap-2">
            <button type="submit" className={dangerBtn}>
              Konfirmasi refund
            </button>
            {cancelLink}
          </div>
        </form>
      )}
    </div>
  );
}
