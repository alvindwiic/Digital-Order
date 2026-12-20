import {
  DomainError,
  type Category,
  type Product,
  type Stock,
  type StockAdjustment,
} from "./types";

export interface ProductInput {
  name: string;
  category: Category;
  baseCost: number;
  sellingPrice: number;
  paymentFeeBps: number;
  stock: Stock;
}
/** Data yang boleh diubah setelah produk dibuat. Jumlah stok hanya berubah lewat adjustStock (tercatat). */
export type ProductEdit = Omit<ProductInput, "stock"> & {
  lowThreshold?: number;
};

const CATEGORIES: readonly Category[] = [
  "game-topup",
  "digital-voucher",
  "design-template",
];
const isMoney = (n: number): boolean => Number.isInteger(n) && n >= 0;

function invalid(message: string): never {
  throw new DomainError("invalid_product", message);
}

/** Memeriksa data umum produk dan mengembalikan nama yang sudah dirapikan. */
function checkCommon(
  i: Omit<ProductInput, "stock">,
  all: readonly Product[],
  selfId?: string,
): string {
  const name = i.name.trim();
  if (!name) invalid("Nama produk wajib diisi.");
  if (name.length > 80) invalid("Nama produk maksimal 80 karakter.");
  if (
    all.some(
      (p) =>
        p.id !== selfId && p.name.trim().toLowerCase() === name.toLowerCase(),
    )
  ) {
    throw new DomainError(
      "duplicate_name",
      `Nama produk "${name}" sudah dipakai.`,
    );
  }
  if (!CATEGORIES.includes(i.category)) invalid("Kategori tidak dikenal.");
  if (!isMoney(i.baseCost))
    invalid("Modal harus bilangan bulat rupiah, 0 atau lebih.");
  if (!isMoney(i.sellingPrice))
    invalid("Harga jual harus bilangan bulat rupiah, 0 atau lebih.");
  if (
    !Number.isInteger(i.paymentFeeBps) ||
    i.paymentFeeBps < 0 ||
    i.paymentFeeBps > 9999
  ) {
    invalid("Fee kanal bayar harus antara 0% dan 99,99%.");
  }
  return name;
}

function checkStock(s: Stock): Stock {
  if (s.kind === "limited") {
    if (!isMoney(s.remaining))
      invalid("Stok awal harus bilangan bulat 0 atau lebih.");
    if (!isMoney(s.lowThreshold))
      invalid("Ambang stok menipis harus bilangan bulat 0 atau lebih.");
  }
  return s;
}

export function createProduct(
  input: ProductInput,
  all: readonly Product[],
  id: string,
): Product {
  const name = checkCommon(input, all);
  return {
    id,
    name,
    category: input.category,
    baseCost: input.baseCost,
    sellingPrice: input.sellingPrice,
    paymentFeeBps: input.paymentFeeBps,
    stock: checkStock(input.stock),
    archivedAt: null,
  };
}

export function updateProduct(
  current: Product,
  edit: ProductEdit,
  all: readonly Product[],
): Product {
  const name = checkCommon(edit, all, current.id);
  const stock =
    current.stock.kind === "limited" && edit.lowThreshold !== undefined
      ? checkStock({ ...current.stock, lowThreshold: edit.lowThreshold })
      : current.stock;
  return {
    ...current,
    name,
    category: edit.category,
    baseCost: edit.baseCost,
    sellingPrice: edit.sellingPrice,
    paymentFeeBps: edit.paymentFeeBps,
    stock,
  };
}

/** Arsip menyembunyikan produk dari form pesanan tanpa menghapus riwayat. Bisa dipulihkan. */
export function setArchived(
  p: Product,
  archived: boolean,
  nowIso: string,
): Product {
  return { ...p, archivedAt: archived ? (p.archivedAt ?? nowIso) : null };
}

export interface AdjustContext {
  id: string;
  now: string;
}

/** Penambahan stok manual (restock). Wajib bercatatan, dan menghasilkan entri log. */
export function adjustStock(
  p: Product,
  qty: number,
  note: string,
  ctx: AdjustContext,
): { product: Product; adjustment: StockAdjustment } {
  if (p.stock.kind !== "limited") {
    throw new DomainError(
      "invalid_stock_adjustment",
      "Produk ini memakai stok tidak terbatas.",
    );
  }
  if (!Number.isInteger(qty) || qty < 1 || qty > 100_000) {
    throw new DomainError(
      "invalid_stock_adjustment",
      "Jumlah tambahan stok harus bilangan bulat 1–100.000.",
    );
  }
  const cleanNote = note.trim();
  if (cleanNote.length < 3) {
    throw new DomainError(
      "invalid_stock_adjustment",
      "Catatan wajib diisi (minimal 3 karakter).",
    );
  }
  const remaining = p.stock.remaining + qty;
  return {
    product: { ...p, stock: { ...p.stock, remaining } },
    adjustment: {
      id: ctx.id,
      productId: p.id,
      at: ctx.now,
      delta: qty,
      note: cleanNote,
      remainingAfter: remaining,
    },
  };
}
