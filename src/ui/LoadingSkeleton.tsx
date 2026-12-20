/** Kerangka halaman saat data dimuat. Animasi berdenyut dimatikan bagi pengguna yang meminta gerak dikurangi. */
export function LoadingSkeleton() {
  const bar = "rounded-md bg-outline-variant/40 motion-safe:animate-pulse";
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat data"
      className="mx-auto max-w-[1360px] space-y-6 p-6"
    >
      <div className={`${bar} h-8 w-72`} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className={`${bar} col-span-2 h-32`} />
        <div className={`${bar} h-32`} />
        <div className={`${bar} h-32`} />
        <div className={`${bar} h-32`} />
      </div>
      <div className="space-y-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className={`${bar} h-12`} />
        ))}
      </div>
      <span className="sr-only">Memuat data…</span>
    </div>
  );
}
