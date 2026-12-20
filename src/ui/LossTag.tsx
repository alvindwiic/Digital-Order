export function LossTag({
  className = "",
  label = "Rugi",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-status-refunded-bg px-2 py-0.5 text-xs font-semibold text-status-refunded-fg ${className}`}
    >
      <span
        className="material-symbols-outlined text-[14px]"
        aria-hidden="true"
      >
        trending_down
      </span>
      {label}
    </span>
  );
}
