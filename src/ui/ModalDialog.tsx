import { useEffect, useRef, type ReactNode } from "react";

interface Props {
  labelledBy: string;
  onClose: () => void;
  className: string;
  children: ReactNode;
}

/** Wrapper <dialog> dengan showModal(), tombol Esc, dan klik backdrop untuk menutup. */
export function ModalDialog({
  labelledBy,
  onClose,
  className,
  children,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      aria-labelledby={labelledBy}
      className={className}
    >
      {children}
    </dialog>
  );
}
