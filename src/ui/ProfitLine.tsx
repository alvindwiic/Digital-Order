import { formatPercent, formatSigned } from "./format";

/** "+Rp 3.450 (15,7%)" berwarna sesuai untung atau rugi. Tanda +/- ikut angka, jadi tidak bergantung pada warna. */
export function ProfitLine({
  net,
  ratio,
  isLoss,
}: {
  net: number;
  ratio: number;
  isLoss: boolean;
}) {
  return (
    <span
      className={`font-mono tabular-nums ${isLoss ? "text-error" : "text-primary"}`}
    >
      {formatSigned(net)} ({formatPercent(ratio)})
    </span>
  );
}
