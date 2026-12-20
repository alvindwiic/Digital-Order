import type { Kpi } from "../domain/kpi";
import { formatPercent, formatRupiah } from "./format";

function Stat({
  label,
  value,
  note,
  className = "",
}: {
  label: string;
  value: string;
  note: string;
  className?: string;
}) {
  return (
    <div
      className={`rounded-md border border-outline-variant bg-surface-lowest p-4 ${className}`}
    >
      <p className="text-sm text-on-surface-variant">{label}</p>
      <p className="mt-1 whitespace-nowrap font-display text-xl font-semibold tabular-nums sm:text-2xl">
        {value}
      </p>
      <p className="mt-1 text-xs text-on-surface-variant">{note}</p>
    </div>
  );
}

export function KpiRibbon({
  kpi,
  rangeLabel,
}: {
  kpi: Kpi;
  rangeLabel: string;
}) {
  const loss = kpi.labaBersih < 0;
  return (
    <section
      aria-label="Ringkasan KPI"
      className="grid grid-cols-2 gap-4 lg:grid-cols-5"
    >
      <div className="col-span-2 rounded-lg border border-outline-variant bg-surface-lowest p-6 shadow-[0_8px_24px_-6px_rgba(17,30,25,0.08)]">
        <p className="text-sm text-on-surface-variant">
          Laba bersih, {rangeLabel.toLowerCase()}
        </p>
        <p
          className={`mt-1 font-display text-[32px] leading-[38px] font-bold tabular-nums sm:text-[40px] sm:leading-[46px] ${loss ? "text-error" : "text-primary"}`}
        >
          {formatRupiah(kpi.labaBersih)}
        </p>
        <p className="mt-2 text-sm text-on-surface-variant">
          Margin {formatPercent(kpi.marginRatio)} dari omzet bersih,{" "}
          {kpi.finalCount} pesanan final
        </p>
      </div>
      <Stat
        label="Omzet bersih"
        value={formatRupiah(kpi.omzetBersih)}
        note={`Sudah dikurangi refund ${formatRupiah(kpi.refundTotal)}`}
      />
      <Stat
        label="Rasio refund"
        value={formatPercent(kpi.refundRatio)}
        note={`${kpi.refundCases} pesanan memakai refund`}
      />
      <Stat
        className="col-span-2 lg:col-span-1"
        label="Pesanan berjalan"
        value={String(kpi.pending + kpi.processing)}
        note={`${kpi.pending} menunggu, ${kpi.processing} diproses`}
      />
    </section>
  );
}
