import { useMemo, useState } from "react";
import { filterOrders, newestFirst, paginate } from "../domain/filter";
import { computeKpi } from "../domain/kpi";
import { orderMargin } from "../domain/orders";
import type { Category, OrderStatus } from "../domain/types";
import { useHub } from "../state/hubContext";
import { CATEGORY_OPTIONS } from "./categoryMeta";
import { EmptyState } from "./EmptyState";
import { ExportButtons } from "./ExportButtons";
import { formatRupiah, formatWib } from "./format";
import { KpiRibbon } from "./KpiRibbon";
import { LossTag } from "./LossTag";
import { NewOrderDialog } from "./NewOrderDialog";
import { OrderCard } from "./OrderCard";
import { OrderDrawer } from "./OrderDrawer";
import { ProfitLine } from "./ProfitLine";
import { StatusBadge } from "./StatusBadge";
import { STATUS_META, STATUS_ORDER } from "./statusMeta";
import { field, ghostBtn, primaryBtn } from "./styles";
import { useIsMobile } from "./useIsMobile";

const RANGES = {
  all: { label: "Semua waktu", days: null },
  "30d": { label: "30 hari terakhir", days: 30 },
  "7d": { label: "7 hari terakhir", days: 7 },
} as const;
type RangeKey = keyof typeof RANGES;

const CATEGORIES: { value: Category | "all"; label: string }[] = [
  { value: "all", label: "Semua kategori" },
  ...CATEGORY_OPTIONS,
];

export function OrdersPage() {
  const { state, runAction, dismissError } = useHub();
  const isMobile = useIsMobile();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [category, setCategory] = useState<Category | "all">("all");
  const [range, setRange] = useState<RangeKey>("all");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const categoryOf = useMemo(() => {
    const byId = new Map(state.products.map((p) => [p.id, p.category]));
    return (productId: string) => byId.get(productId);
  }, [state.products]);

  const days = RANGES[range].days;
  const from =
    days === null ? undefined : new Date(now - days * 86_400_000).toISOString();

  // "scoped" = pencarian + kategori + rentang waktu. KPI dan hitungan chip memakai ini; tabel menambah filter status.
  const scoped = useMemo(
    () =>
      filterOrders(
        state.orders,
        { query, category, ...(from ? { from } : {}) },
        categoryOf,
      ),
    [state.orders, query, category, from, categoryOf],
  );
  const kpi = useMemo(() => computeKpi(scoped), [scoped]);
  const rows = useMemo(
    () =>
      newestFirst(
        status === "all" ? scoped : scoped.filter((o) => o.status === status),
      ),
    [scoped, status],
  );
  const pg = paginate(rows, page);
  const resetFilters = () => {
    setQuery("");
    setStatus("all");
    setCategory("all");
    setRange("all");
    setPage(1);
  };
  const statusCounts = useMemo(() => {
    const counts: Record<OrderStatus, number> = {
      pending: 0,
      processing: 0,
      completed: 0,
      cancelled: 0,
      refunded: 0,
    };
    for (const o of scoped) counts[o.status] += 1;
    return counts;
  }, [scoped]);

  const handleProcess = async (orderId: string) => {
    if (processingId) return;
    setProcessingId(orderId);
    try {
      await runAction(orderId, { type: "process" });
    } finally {
      setProcessingId(null);
    }
  };

  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1.5 text-sm font-medium ${active ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface-lowest text-on-surface-variant"}`;

  return (
    <div className="space-y-6">
      <h2 className="sr-only">Pesanan</h2>
      <KpiRibbon kpi={kpi} rangeLabel={RANGES[range].label} />

      <section
        aria-label="Filter pesanan"
        className="flex flex-wrap items-center gap-3"
      >
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Cari invoice atau kontak pembeli"
          aria-label="Cari invoice atau kontak pembeli"
          className={`${field} w-full sm:w-72`}
        />
        <select
          aria-label="Kategori"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value as Category | "all");
            setPage(1);
          }}
          className={field}
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Rentang waktu"
          value={range}
          onChange={(e) => {
            setRange(e.target.value as RangeKey);
            setNow(Date.now());
            setPage(1);
          }}
          className={field}
        >
          {Object.entries(RANGES).map(([k, r]) => (
            <option key={k} value={k}>
              {r.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            dismissError();
            setCreating(true);
          }}
          className={`${primaryBtn} sm:ml-auto`}
        >
          Buat pesanan
        </button>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Filter status"
        >
          <button
            type="button"
            aria-pressed={status === "all"}
            onClick={() => {
              setStatus("all");
              setPage(1);
            }}
            className={chip(status === "all")}
          >
            Semua ({scoped.length})
          </button>
          {STATUS_ORDER.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={status === s}
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
              className={chip(status === s)}
            >
              {STATUS_META[s].label} ({statusCounts[s]})
            </button>
          ))}
        </div>
        <ExportButtons rows={rows} />
      </div>

      {pg.total === 0 ? (
        <EmptyState
          icon="inbox"
          title={
            state.orders.length === 0
              ? "Belum ada pesanan"
              : "Tidak ada pesanan yang cocok"
          }
          description={
            state.orders.length === 0
              ? "Buat pesanan pertama dengan tombol Buat pesanan di atas."
              : "Ubah kata kunci atau filter, atau kembali ke tampilan semua pesanan."
          }
          action={
            state.orders.length > 0 ? (
              <button type="button" className={ghostBtn} onClick={resetFilters}>
                Reset filter
              </button>
            ) : undefined
          }
        />
      ) : isMobile ? (
        <ul aria-label="Daftar pesanan" className="space-y-3">
          {pg.items.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              onProcess={() => void handleProcess(o.id)}
              onDetail={() => {
                dismissError();
                setSelectedId(o.id);
              }}
            />
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-lowest">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-surface-low text-on-surface-variant">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Invoice dan waktu
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Produk dan kontak pembeli
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Omzet dan laba bersih
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {pg.items.map((o) => {
                const m = orderMargin(o);
                const cancelled = o.status === "cancelled";
                return (
                  <tr
                    key={o.id}
                    className="border-t border-outline-variant align-top"
                  >
                    <td className="px-4 py-3">
                      <div className="font-mono text-[13px]">
                        {o.invoiceCode}
                      </div>
                      <div className="text-xs text-on-surface-variant">
                        {formatWib(o.createdAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        {o.productName} x{o.quantity}
                      </div>
                      <div className="text-xs text-on-surface-variant">
                        {o.buyerContact}
                        {o.targetAccount ? `, akun ${o.targetAccount}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {cancelled ? (
                        <span className="text-on-surface-variant">
                          Tidak dihitung
                        </span>
                      ) : (
                        <>
                          <div>{formatRupiah(m.gross)}</div>
                          <ProfitLine
                            net={m.netProfit}
                            ratio={m.marginRatio}
                            isLoss={m.isLoss}
                          />
                          {m.isLoss && <LossTag className="mt-1" />}
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        {o.status === "pending" && (
                          <button
                            type="button"
                            disabled={processingId === o.id}
                            onClick={() => void handleProcess(o.id)}
                            className={`${primaryBtn} disabled:opacity-40`}
                          >
                            Proses pesanan
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            dismissError();
                            setSelectedId(o.id);
                          }}
                          className={ghostBtn}
                        >
                          Detail
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <nav
        aria-label="Halaman"
        className="flex items-center justify-between text-sm text-on-surface-variant"
      >
        <span>
          {pg.total} pesanan, halaman {pg.page} dari {pg.pageCount}
        </span>
        <span className="flex gap-2">
          <button
            type="button"
            disabled={pg.page <= 1}
            onClick={() => setPage(pg.page - 1)}
            className={`${field} disabled:opacity-40`}
          >
            Sebelumnya
          </button>
          <button
            type="button"
            disabled={pg.page >= pg.pageCount}
            onClick={() => setPage(pg.page + 1)}
            className={`${field} disabled:opacity-40`}
          >
            Berikutnya
          </button>
        </span>
      </nav>
      {creating && (
        <NewOrderDialog
          onClose={() => {
            dismissError();
            setCreating(false);
          }}
          onCreated={() => {
            setStatus("all");
            setCategory("all");
            setQuery("");
            setPage(1);
          }}
        />
      )}
      {selectedId && (
        <OrderDrawer
          orderId={selectedId}
          onClose={() => {
            dismissError();
            setSelectedId(null);
          }}
        />
      )}
    </div>
  );
}
