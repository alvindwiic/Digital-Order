import { useEffect, useRef, useState } from "react";
import { HubProvider } from "./state/HubProvider";
import { useHub } from "./state/hubContext";
import { AppNav } from "./ui/AppNav";
import { CatalogPage } from "./ui/CatalogPage";
import { OrdersPage } from "./ui/OrdersPage";
import { SimulationPage } from "./ui/SimulationPage";
import { useRoute, type Route } from "./ui/useRoute";

const TITLE: Record<Route, string> = {
  pesanan: "Pesanan",
  katalog: "Katalog",
  simulasi: "Simulasi harga",
};

function Shell() {
  const { loadStatus, error, dismissError, resetDemo } = useHub();
  const route = useRoute();
  const mainRef = useRef<HTMLElement>(null);
  const prevRoute = useRef(route);
  const [confirmReset, setConfirmReset] = useState(false);

  // Pindah halaman lewat hash tidak diumumkan pembaca layar, jadi judul tab diperbarui dan fokus dipindah ke konten.
  useEffect(() => {
    document.title = `${TITLE[route]} | Digital Order & Inventory Hub`;
    if (prevRoute.current !== route) {
      prevRoute.current = route;
      mainRef.current?.focus();
    }
  }, [route]);

  return (
    <>
      <a
        href="#konten"
        onClick={(e) => {
          e.preventDefault(); // jangan ubah hash: hash dipakai untuk rute halaman
          mainRef.current?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary"
      >
        Lewati ke konten utama
      </a>
      <header className="border-b border-outline-variant bg-surface-lowest">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex flex-wrap items-center gap-6">
            <h1 className="font-display text-xl font-bold text-primary">
              Digital Order &amp; Inventory Hub
            </h1>
            <AppNav current={route} />
          </div>
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-on-surface-variant">
                Hapus semua perubahan dan muat data demo?
              </span>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  void resetDemo();
                }}
                className="rounded-md bg-error px-3 py-1.5 text-sm font-semibold text-on-error focus-visible:outline-2 focus-visible:outline-error"
              >
                Ya, reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-md border border-outline-variant px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="rounded-md border border-outline-variant px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary"
            >
              Reset data demo
            </button>
          )}
        </div>
      </header>
      <main
        ref={mainRef}
        id="konten"
        tabIndex={-1}
        className="mx-auto max-w-[1360px] space-y-4 px-6 py-6 focus:outline-none"
      >
        {loadStatus === "recovered" && (
          <p
            role="status"
            className="rounded-md bg-status-pending-bg p-3 text-sm text-status-pending-fg"
          >
            Data lama tidak bisa dibaca, jadi data demo dimuat ulang. Salinan
            data lama tersimpan di cadangan browser.
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="flex items-center justify-between rounded-md bg-status-refunded-bg p-3 text-sm text-status-refunded-fg"
          >
            {error}
            <button
              type="button"
              onClick={dismissError}
              className="font-semibold underline"
            >
              Tutup
            </button>
          </p>
        )}
        {route === "katalog" && <CatalogPage />}
        {route === "simulasi" && <SimulationPage />}
        {route === "pesanan" && <OrdersPage />}
      </main>
    </>
  );
}

export default function App() {
  return (
    <HubProvider>
      <Shell />
    </HubProvider>
  );
}
