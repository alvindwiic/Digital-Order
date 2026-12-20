import { useState } from "react";
import type { Order } from "../domain/types";
import { copyText } from "./clipboard";
import { quickReplies } from "./quickReply";
import { field, ghostBtn } from "./styles";

interface Props {
  order: Order;
  copy?: (text: string) => Promise<boolean>; // bisa diganti di tes
}

export function QuickReplyPanel({ order, copy = copyText }: Props) {
  const replies = quickReplies(order);
  const [result, setResult] = useState<{ id: string; ok: boolean } | null>(
    null,
  );

  return (
    <div className="space-y-4">
      {replies.map((r) => (
        <div key={r.id} className="space-y-2">
          <label
            htmlFor={`qr-${order.id}-${r.id}`}
            className="block text-sm font-medium"
          >
            {r.label}
          </label>
          <textarea
            id={`qr-${order.id}-${r.id}`}
            readOnly
            rows={6}
            value={r.text}
            className={`${field} field-sizing-content min-h-32 w-full`}
          />
          <div className="flex items-center gap-3">
            <button
              type="button"
              className={ghostBtn}
              aria-label={`Salin ${r.label}`}
              onClick={() =>
                void copy(r.text).then((ok) => setResult({ id: r.id, ok }))
              }
            >
              Salin
            </button>
            <span role="status" className="text-sm text-on-surface-variant">
              {result?.id === r.id
                ? result.ok
                  ? "Tersalin"
                  : "Gagal menyalin. Pilih teks lalu salin manual."
                : ""}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
