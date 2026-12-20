import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createSeed } from "../data/seed";
import { computeKpi } from "../domain/kpi";
import { HubContext, type HubContextValue } from "../state/hubContext";
import { formatRupiah } from "./format";
import { OrdersPage } from "./OrdersPage";

const noop = () => Promise.resolve(true);

describe("OrdersPage (render awal)", () => {
  const state = createSeed();
  const value: HubContextValue = {
    state,
    loadStatus: "ok",
    error: null,
    dismissError: () => undefined,
    placeOrder: noop,
    runAction: noop,
    createProduct: noop,
    updateProduct: noop,
    setArchived: noop,
    addStock: noop,
    lastBulkUndo: null,
    applyBulkChange: noop,
    undoBulkChange: noop,
    resetDemo: () => Promise.resolve(),
  };
  const html = renderToStaticMarkup(
    <HubContext.Provider value={value}>
      <OrdersPage />
    </HubContext.Provider>,
  );

  it("menampilkan KPI dari seed, chip status, dan baris pertama (terbaru)", () => {
    const k = computeKpi(state.orders);
    expect(html).toContain(formatRupiah(k.labaBersih));
    expect(html).toContain("Semua (40)");
    expect(html).toContain("Menunggu (2)");
    expect(html).toContain("Diproses (4)");
    expect(html).toContain(state.orders.at(-1)!.invoiceCode);
  });
  it("hanya 25 baris per halaman dan tombol Proses hanya untuk pesanan menunggu", () => {
    expect(html.match(/<tr /g)?.length).toBe(25);
    expect(html).toContain("halaman 1 dari 2");
    expect(html).toContain("Proses pesanan");
  });
  it("pesanan rugi diberi tag Rugi, tanpa kata Rugi di depan angka; ekspor tampil", () => {
    expect(html).toContain("trending_down");
    expect(html).not.toContain("Rugi -Rp");
    expect(html).toContain("-Rp 4.950");
    expect(html).toContain("40 pesanan sesuai filter");
    expect(html).toContain("Ekspor CSV");
  });
});
