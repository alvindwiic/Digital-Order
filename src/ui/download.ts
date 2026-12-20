/** Memicu unduhan file teks di browser. Dipisah supaya komponen bisa dites dengan pengunduh palsu. */
export function downloadText(
  filename: string,
  mime: string,
  content: string,
): void {
  const url = URL.createObjectURL(
    new Blob([content], { type: `${mime};charset=utf-8` }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
export type Downloader = typeof downloadText;
