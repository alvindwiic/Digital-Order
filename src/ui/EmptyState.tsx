import type { ReactNode } from "react";

interface Props {
  icon: string; // nama ikon Material Symbols
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: Props) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-outline-variant p-10 text-center">
      <span
        className="material-symbols-outlined text-[32px] text-on-surface-variant"
        aria-hidden="true"
      >
        {icon}
      </span>
      <p className="font-display text-base font-semibold">{title}</p>
      <p className="max-w-sm text-sm text-on-surface-variant">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
