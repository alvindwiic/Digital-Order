import type { AuditEntry } from "../domain/types";
import { formatWib } from "./format";
import { STATUS_META } from "./statusMeta";

/** Riwayat perubahan status, urut lama ke baru (log bersifat append-only). */
export function AuditList({ entries }: { entries: AuditEntry[] }) {
  if (entries.length === 0)
    return (
      <p className="text-sm text-on-surface-variant">Belum ada riwayat.</p>
    );
  return (
    <ol className="space-y-3">
      {entries.map((a) => (
        <li key={a.id} className="border-l-2 border-outline-variant pl-3">
          <p className="text-sm font-medium">
            {a.from ? STATUS_META[a.from].label : "Baru"} →{" "}
            {STATUS_META[a.to].label}
          </p>
          <p className="text-xs text-on-surface-variant">{formatWib(a.at)}</p>
          <p className="text-sm">{a.note}</p>
        </li>
      ))}
    </ol>
  );
}
