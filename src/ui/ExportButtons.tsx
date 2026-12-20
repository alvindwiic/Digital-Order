import type { Order } from "../domain/types";
import { downloadText, type Downloader } from "./download";
import { exportFileName, toCsv, toJson } from "./exportOrders";
import { ghostBtn } from "./styles";

interface Props {
  rows: readonly Order[]; // semua pesanan yang lolos filter, bukan hanya halaman yang tampil
  download?: Downloader;
}

export function ExportButtons({ rows, download = downloadText }: Props) {
  const run = (kind: "csv" | "json") => {
    const now = new Date();
    if (kind === "csv")
      download(exportFileName("csv", now), "text/csv", toCsv(rows));
    else
      download(exportFileName("json", now), "application/json", toJson(rows));
  };
  const empty = rows.length === 0;
  return (
    <div
      className="flex items-center gap-2"
      role="group"
      aria-label="Ekspor data"
    >
      <span className="text-sm text-on-surface-variant">
        {rows.length} pesanan sesuai filter
      </span>
      <button
        type="button"
        disabled={empty}
        onClick={() => run("csv")}
        className={`${ghostBtn} disabled:opacity-40`}
      >
        Ekspor CSV
      </button>
      <button
        type="button"
        disabled={empty}
        onClick={() => run("json")}
        className={`${ghostBtn} disabled:opacity-40`}
      >
        Ekspor JSON
      </button>
    </div>
  );
}
