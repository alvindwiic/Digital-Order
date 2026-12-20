import { useSyncExternalStore } from "react";

// Sama dengan breakpoint `sm` Tailwind (640 px): di bawah itu tabel diganti kartu.
const QUERY = "(max-width: 639px)";

const media = (): MediaQueryList | null =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(QUERY)
    : null;

const subscribe = (onChange: () => void): (() => void) => {
  const m = media();
  if (!m) return () => undefined;
  m.addEventListener("change", onChange);
  return () => m.removeEventListener("change", onChange);
};

/**
 * true bila layar selebar HP. Dipakai untuk memilih SATU tampilan (tabel atau kartu), bukan menyembunyikan
 * salah satunya dengan CSS, jadi pembaca layar dan tes hanya melihat satu versi. Tanpa matchMedia dianggap desktop.
 */
export function useIsMobile(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => media()?.matches ?? false,
    () => false,
  );
}
