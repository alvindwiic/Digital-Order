import { useId, useState, type FormEvent, type ReactNode } from "react";
import { findDuplicate } from "../domain/duplicate";
import { calcMargin, feeAmount } from "../domain/margin";
import { isLowStock, type NewOrderInput } from "../domain/orders";
import { useHub } from "../state/hubContext";
import { formatPercent, formatRupiah } from "./format";
import { ModalDialog } from "./ModalDialog";
import { ProfitLine } from "./ProfitLine";
import { field, ghostBtn, primaryBtn } from "./styles";

interface Props {
  onClose: () => void;
  onCreated: () => void;
}
interface DuplicateInfo {
  invoice: string;
  minutesAgo: number;
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className="font-mono tabular-nums">{children}</dd>
    </div>
  );
}

export function NewOrderDialog({ onClose, onCreated }: Props) {
  const { state, error, placeOrder } = useHub();
  const uid = useId();
  const products = state.products.filter((p) => !p.archivedAt);

  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [qtyText, setQtyText] = useState("1");
  const [contact, setContact] = useState("");
  const [account, setAccount] = useState("");
  const [duplicate, setDuplicate] = useState<DuplicateInfo | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const product = products.find((p) => p.id === productId);
  const needsAccount = product?.category === "game-topup";
  const qtyNum = Number(qtyText);
  const qty =
    Number.isInteger(qtyNum) && qtyNum >= 1 && qtyNum <= 999 ? qtyNum : null;

  // Pratinjau memakai fungsi domain yang sama dengan saat pesanan benar-benar dibuat.
  const preview =
    product && qty !== null
      ? calcMargin({
          unitPrice: product.sellingPrice,
          unitCost: product.baseCost,
          quantity: qty,
          fee: feeAmount(product.sellingPrice * qty, product.paymentFeeBps),
        })
      : null;

  // Mengubah isian apa pun membatalkan peringatan ganda, supaya dicek ulang saat dikirim.
  const edit =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setDuplicate(null);
    };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!product || submitting) return;
    const who = {
      buyerContact: contact,
      ...(needsAccount ? { targetAccount: account } : {}),
    };
    const input: NewOrderInput = { quantity: qtyNum, ...who };

    if (!duplicate && contact.trim()) {
      const dup = findDuplicate(
        state.orders,
        { productId: product.id, ...who },
        new Date(),
      );
      if (dup) {
        const minutesAgo = Math.floor(
          (Date.now() - Date.parse(dup.createdAt)) / 60_000,
        );
        setDuplicate({ invoice: dup.invoiceCode, minutesAgo });
        return; // tunggu konfirmasi operator
      }
    }
    setSubmitting(true);
    try {
      const ok = await placeOrder(
        product.id,
        input,
        duplicate ? { duplicateOfInvoice: duplicate.invoice } : undefined,
      );
      if (ok) {
        onCreated();
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      labelledBy={`${uid}-title`}
      onClose={onClose}
      className="m-auto w-full max-w-lg rounded-lg bg-surface p-0 text-on-surface shadow-xl backdrop:bg-black/30"
    >
      <form onSubmit={(e) => void submit(e)} className="space-y-4 p-6">
        <h2 id={`${uid}-title`} className="font-display text-xl font-semibold">
          Buat pesanan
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
          <label
            htmlFor={`${uid}-product`}
            className="block text-sm font-medium"
          >
            Produk
          </label>
          <select
            id={`${uid}-product`}
            value={productId}
            onChange={(e) => edit(setProductId)(e.target.value)}
            className={`${field} w-full`}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} - {formatRupiah(p.sellingPrice)}
              </option>
            ))}
          </select>
          {product && (
            <p className="text-xs text-on-surface-variant">
              {product.stock.kind === "unlimited"
                ? "Stok tidak terbatas"
                : `Stok tersisa ${product.stock.remaining}${isLowStock(product) ? " (menipis)" : ""}`}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor={`${uid}-qty`} className="block text-sm font-medium">
            Kuantitas
          </label>
          <input
            id={`${uid}-qty`}
            inputMode="numeric"
            value={qtyText}
            onChange={(e) => edit(setQtyText)(e.target.value)}
            className={`${field} w-28 font-mono tabular-nums`}
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor={`${uid}-contact`}
            className="block text-sm font-medium"
          >
            Kontak pembeli
          </label>
          <input
            id={`${uid}-contact`}
            value={contact}
            onChange={(e) => edit(setContact)(e.target.value)}
            placeholder="Nomor WhatsApp atau email"
            className={`${field} w-full`}
          />
        </div>

        {needsAccount && (
          <div className="space-y-1">
            <label
              htmlFor={`${uid}-account`}
              className="block text-sm font-medium"
            >
              Akun tujuan
            </label>
            <input
              id={`${uid}-account`}
              value={account}
              onChange={(e) => edit(setAccount)(e.target.value)}
              placeholder="ID game dan server, mis. 1029384 (2211)"
              className={`${field} w-full`}
            />
          </div>
        )}

        <section aria-label="Pratinjau margin" aria-live="polite">
          {preview && product ? (
            <>
              <dl className="divide-y divide-outline-variant rounded-md border border-outline-variant bg-surface-lowest px-4 py-1">
                <Line label="Omzet kotor">{formatRupiah(preview.gross)}</Line>
                <Line label="Total modal">
                  {formatRupiah(preview.totalCost)}
                </Line>
                <Line
                  label={`Fee kanal bayar (${formatPercent(product.paymentFeeBps / 10000)})`}
                >
                  {formatRupiah(preview.fee)}
                </Line>
                <Line label="Laba bersih">
                  <ProfitLine
                    net={preview.netProfit}
                    ratio={preview.marginRatio}
                    isLoss={preview.isLoss}
                  />
                </Line>
              </dl>
              {preview.isLoss && (
                <p className="mt-2 text-sm text-error">
                  Transaksi ini rugi. Periksa harga atau modal produk.
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-on-surface-variant">
              Isi kuantitas 1 sampai 999 untuk melihat pratinjau margin.
            </p>
          )}
        </section>

        {duplicate && (
          <p
            role="alert"
            className="rounded-md bg-status-pending-bg p-3 text-sm text-status-pending-fg"
          >
            Pesanan serupa ({duplicate.invoice}) sudah dibuat{" "}
            {duplicate.minutesAgo < 1 ? "kurang dari 1" : duplicate.minutesAgo}{" "}
            menit lalu untuk produk dan kontak atau akun yang sama. Lanjutkan
            hanya bila ini memang pesanan baru.
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" className={ghostBtn} onClick={onClose}>
            Batal
          </button>
          <button
            type="submit"
            className={`${primaryBtn} disabled:opacity-40`}
            disabled={!product || submitting}
          >
            {duplicate ? "Tetap buat pesanan" : "Buat pesanan"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
