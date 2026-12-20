import { useSyncExternalStore } from "react";

export type Route = "pesanan" | "katalog" | "simulasi";

/** '#/katalog' → 'katalog', '#/simulasi' → 'simulasi'; selain itu 'pesanan' (halaman awal). */
export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#\/?/, "");
  return name === "katalog" || name === "simulasi" ? name : "pesanan";
}

const subscribe = (onChange: () => void): (() => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

/** Routing sederhana berbasis hash: tanpa pustaka tambahan, dan jalan di hosting statis tanpa pengaturan. */
export function useRoute(): Route {
  return useSyncExternalStore(
    subscribe,
    () => parseRoute(window.location.hash),
    () => "pesanan",
  );
}
