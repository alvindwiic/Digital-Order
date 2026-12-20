import type { Route } from "./useRoute";

const LINKS: { route: Route; label: string }[] = [
  { route: "pesanan", label: "Pesanan" },
  { route: "katalog", label: "Katalog" },
  { route: "simulasi", label: "Simulasi harga" },
];

export function AppNav({ current }: { current: Route }) {
  return (
    <nav aria-label="Navigasi utama" className="flex gap-1">
      {LINKS.map((l) => (
        <a
          key={l.route}
          href={`#/${l.route}`}
          aria-current={current === l.route ? "page" : undefined}
          className={`rounded-md px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary ${
            current === l.route
              ? "bg-primary text-on-primary"
              : "text-on-surface-variant hover:bg-surface-low"
          }`}
        >
          {l.label}
        </a>
      ))}
    </nav>
  );
}
