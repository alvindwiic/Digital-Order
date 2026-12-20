import type { OrderStatus } from "../domain/types";
import { STATUS_META } from "./statusMeta";

export function StatusBadge({ status }: { status: OrderStatus }) {
  const m = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${m.cls}`}
    >
      <span
        className="material-symbols-outlined text-[16px]"
        aria-hidden="true"
      >
        {m.icon}
      </span>
      {m.label}
    </span>
  );
}
