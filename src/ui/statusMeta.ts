import type { OrderStatus } from "../domain/types";

/** Warna + ikon + label selalu dipakai bersamaan, jadi status tidak bergantung pada warna saja. */
export const STATUS_META: Record<
  OrderStatus,
  { label: string; icon: string; cls: string }
> = {
  pending: {
    label: "Menunggu",
    icon: "schedule",
    cls: "bg-status-pending-bg text-status-pending-fg",
  },
  processing: {
    label: "Diproses",
    icon: "sync",
    cls: "bg-status-processing-bg text-status-processing-fg",
  },
  completed: {
    label: "Selesai",
    icon: "check_circle",
    cls: "bg-status-completed-bg text-status-completed-fg",
  },
  cancelled: {
    label: "Dibatalkan",
    icon: "cancel",
    cls: "bg-status-cancelled-bg text-status-cancelled-fg",
  },
  refunded: {
    label: "Refund",
    icon: "undo",
    cls: "bg-status-refunded-bg text-status-refunded-fg",
  },
};

export const STATUS_ORDER: readonly OrderStatus[] = [
  "pending",
  "processing",
  "completed",
  "cancelled",
  "refunded",
];
