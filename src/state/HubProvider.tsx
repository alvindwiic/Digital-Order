import { useEffect, useState, type ReactNode } from "react";
import { createLocalRepository } from "../data/repository";
import type { BulkChange, BulkUndo } from "../domain/bulkPrice";
import type { HubState } from "../data/schema";
import type { LoadStatus } from "../data/storage";
import { HubContext, type HubContextValue } from "./hubContext";
import { LoadingSkeleton } from "../ui/LoadingSkeleton";
import { createHubService, describeError, type HubService } from "./hubService";

interface Props {
  children: ReactNode;
  service?: HubService; // bisa diganti di tes
}

export function HubProvider({ children, service: given }: Props) {
  const [service] = useState<HubService>(
    () => given ?? createHubService(createLocalRepository(window.localStorage)),
  );
  const [state, setState] = useState<HubState | null>(null);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>("ok");
  const [error, setError] = useState<string | null>(null);
  const [lastUndo, setLastUndo] = useState<BulkUndo | null>(null);

  useEffect(() => {
    let cancelled = false;
    service
      .load()
      .then((r) => {
        if (cancelled) return;
        setState(r.state);
        setLoadStatus(r.status);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(describeError(e));
      });
    return () => {
      cancelled = true;
    };
  }, [service]);

  if (!state) {
    return error ? (
      <div role="alert" className="space-y-3 p-6">
        <p className="text-error">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-md border border-outline-variant px-3 py-1.5 text-sm font-semibold"
        >
          Muat ulang halaman
        </button>
      </div>
    ) : (
      <LoadingSkeleton />
    );
  }

  // Semua perubahan lewat sini: sukses → state baru, gagal → pesan error (state lama tetap).
  const attempt = async (run: () => Promise<HubState>): Promise<boolean> => {
    try {
      setState(await run());
      setError(null);
      return true;
    } catch (e) {
      setError(describeError(e));
      return false;
    }
  };

  const value: HubContextValue = {
    state,
    loadStatus,
    error,
    dismissError: () => setError(null),
    placeOrder: (productId, input, options) =>
      attempt(() => service.placeOrder(productId, input, options)),
    runAction: (orderId, action) =>
      attempt(() => service.runAction(orderId, action)),
    createProduct: (input) => attempt(() => service.createProduct(input)),
    updateProduct: (productId, edit) =>
      attempt(() => service.updateProduct(productId, edit)),
    setArchived: (productId, archived) =>
      attempt(() => service.setArchived(productId, archived)),
    addStock: (productId, qty, note) =>
      attempt(() => service.addStock(productId, qty, note)),
    lastBulkUndo: lastUndo,
    applyBulkChange: async (change: BulkChange) => {
      try {
        const r = await service.applyBulkChange(change);
        setState(r.state);
        setLastUndo(r.undo);
        setError(null);
        return true;
      } catch (e) {
        setError(describeError(e));
        return false;
      }
    },
    undoBulkChange: async () => {
      if (!lastUndo) return false;
      const ok = await attempt(() => service.undoBulkChange(lastUndo));
      if (ok) setLastUndo(null);
      return ok;
    },
    resetDemo: async () => {
      if (await attempt(() => service.resetToSeed())) {
        setLastUndo(null);
        setLoadStatus("ok");
      }
    },
  };
  return <HubContext.Provider value={value}>{children}</HubContext.Provider>;
}
