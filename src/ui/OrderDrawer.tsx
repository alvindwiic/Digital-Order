import type { ReactNode } from "react";
import { orderMargin, totalRefunded } from "../domain/orders";
import { useHub } from "../state/hubContext";
import { AuditList } from "./AuditList";
import { formatRupiah, formatWib } from "./format";
import { LossTag } from "./LossTag";
import { ModalDialog } from "./ModalDialog";
import { OrderActions } from "./OrderActions";
import { ProfitLine } from "./ProfitLine";
import { QuickReplyPanel } from "./QuickReplyPanel";
import { StatusBadge } from "./StatusBadge";
import { ghostBtn } from "./styles";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5 text-sm">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className="text-right tabular-nums">{children}</dd>
    </div>
  );
}

export function OrderDrawer({
  orderId,
  onClose,
}: {
  orderId: string;
  onClose: () => void;
}) {
  const { state, error, runAction } = useHub();

  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return null;

  const m = orderMargin(order);
  const cancelled = order.status === "cancelled";
  const refunded =
    order.status === "completed" || order.status === "refunded"
      ? totalRefunded(order.refunds)
      : 0;
  const entries = state.audit.filter((a) => a.orderId === order.id);
  const titleId = `drawer-${order.id}`;

  return (
    <ModalDialog
      labelledBy={titleId}
      onClose={onClose}
      className="fixed inset-y-0 left-auto right-0 m-0 h-full max-h-none w-full max-w-md overflow-y-auto bg-surface p-0 text-on-surface shadow-xl backdrop:bg-black/30"
    >
      <div className="space-y-6 p-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="font-mono text-base font-semibold">
              {order.invoiceCode}
            </h2>
            <div className="mt-2">
              <StatusBadge status={order.status} />
            </div>
          </div>
          <button type="button" className={ghostBtn} onClick={onClose}>
            Tutup
          </button>
        </header>

        {error && (
          <p
            role="alert"
            className="rounded-md bg-status-refunded-bg p-3 text-sm text-status-refunded-fg"
          >
            {error}
          </p>
        )}

        <section aria-label="Ringkasan pesanan">
          <dl className="divide-y divide-outline-variant">
            <Row label="Produk">
              {order.productName} x{order.quantity}
            </Row>
            <Row label="Kontak pembeli">{order.buyerContact}</Row>
            {order.targetAccount && (
              <Row label="Akun tujuan">{order.targetAccount}</Row>
            )}
            <Row label="Dibuat">{formatWib(order.createdAt)}</Row>
            <Row label="Harga satuan (saat transaksi)">
              {formatRupiah(order.unitPriceSnapshot)}
            </Row>
            <Row label="Modal satuan (saat transaksi)">
              {formatRupiah(order.unitCostSnapshot)}
            </Row>
            <Row label="Fee kanal bayar">
              {formatRupiah(order.paymentFeeAmount)}
            </Row>
            <Row label="Omzet kotor">
              {cancelled ? "Tidak dihitung" : formatRupiah(m.gross)}
            </Row>
            {refunded > 0 && (
              <Row label="Total refund">{formatRupiah(refunded)}</Row>
            )}
            <Row label="Laba bersih">
              {cancelled ? (
                "Tidak dihitung"
              ) : (
                <ProfitLine
                  net={m.netProfit}
                  ratio={m.marginRatio}
                  isLoss={m.isLoss}
                />
              )}
              {!cancelled && m.isLoss && <LossTag className="ml-2" />}
            </Row>
            {(order.status === "completed" || order.status === "refunded") && (
              <Row label="Bukti pemrosesan">{order.processingProof}</Row>
            )}
            {order.status === "cancelled" && (
              <Row label="Alasan pembatalan">{order.reason}</Row>
            )}
          </dl>
        </section>

        <section aria-label="Aksi pesanan">
          <h3 className="mb-3 font-display text-base font-semibold">Aksi</h3>
          <OrderActions
            order={order}
            onRun={(action) => runAction(order.id, action)}
          />
        </section>

        <section aria-label="Balasan cepat">
          <h3 className="mb-3 font-display text-base font-semibold">
            Balasan cepat
          </h3>
          <QuickReplyPanel order={order} />
        </section>

        <section aria-label="Audit log">
          <h3 className="mb-3 font-display text-base font-semibold">
            Audit log
          </h3>
          <AuditList entries={entries} />
        </section>
      </div>
    </ModalDialog>
  );
}
