import { orderMargin } from "../domain/orders";
import type { Order } from "../domain/types";
import { formatRupiah, formatWib } from "./format";
import { LossTag } from "./LossTag";
import { ProfitLine } from "./ProfitLine";
import { StatusBadge } from "./StatusBadge";
import { ghostBtn, primaryBtn } from "./styles";

interface Props {
  order: Order;
  onProcess: () => void;
  onDetail: () => void;
}

/** Satu pesanan sebagai kartu (tampilan HP). Isinya sama dengan satu baris tabel. */
export function OrderCard({ order, onProcess, onDetail }: Props) {
  const m = orderMargin(order);
  const cancelled = order.status === "cancelled";
  return (
    <li className="space-y-3 rounded-lg border border-outline-variant bg-surface-lowest p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[13px]">{order.invoiceCode}</p>
          <p className="text-xs text-on-surface-variant">
            {formatWib(order.createdAt)}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>
      <div className="text-sm">
        <p>
          {order.productName} x{order.quantity}
        </p>
        <p className="break-words text-xs text-on-surface-variant">
          {order.buyerContact}
          {order.targetAccount ? `, akun ${order.targetAccount}` : ""}
        </p>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="text-sm">
          {cancelled ? (
            <span className="text-on-surface-variant">Tidak dihitung</span>
          ) : (
            <>
              <p className="font-mono tabular-nums">{formatRupiah(m.gross)}</p>
              <ProfitLine
                net={m.netProfit}
                ratio={m.marginRatio}
                isLoss={m.isLoss}
              />
              {m.isLoss && <LossTag className="ml-2" />}
            </>
          )}
        </div>
        <div className="flex gap-2">
          {order.status === "pending" && (
            <button
              type="button"
              onClick={onProcess}
              className={`${primaryBtn} min-h-10`}
            >
              Proses pesanan
            </button>
          )}
          <button
            type="button"
            onClick={onDetail}
            className={`${ghostBtn} min-h-10`}
          >
            Detail
          </button>
        </div>
      </div>
    </li>
  );
}
