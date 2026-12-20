import { calcMargin, feeAmount, type MarginResult } from "./margin";
import { DomainError, type Category, type Product } from "./types";

export type PriceField = "baseCost" | "sellingPrice";
export type ChangeMode =
  | { kind: "percent"; bps: number }
  | { kind: "nominal"; amount: number };

/** Satu simulasi: produk aktif di kategori ini, ubah modal atau harga jual dengan persen (bps, boleh negatif) atau nominal rupiah. */
export interface BulkChange {
  category: Category | "all";
  field: PriceField;
  mode: ChangeMode;
}

export interface BulkRow {
  product: Product;
  oldValue: number;
  newValue: number;
  valid: boolean; // hasil harus bilangan bulat rupiah 0 atau lebih
  changed: boolean;
  before: MarginResult;
  after: MarginResult; // sama dengan before bila hasil tidak valid
  wasLoss: boolean;
  becomesLoss: boolean;
}

/** Dasar untuk undo: nilai sebelum dan nilai yang diterapkan, per produk. */
export interface BulkUndo {
  change: BulkChange;
  entries: {
    productId: string;
    field: PriceField;
    before: number;
    applied: number;
  }[];
}

const marginOf = (p: Product, baseCost: number, price: number): MarginResult =>
  calcMargin({
    unitPrice: price,
    unitCost: baseCost,
    quantity: 1,
    fee: feeAmount(price, p.paymentFeeBps),
  });

/** Persen dihitung dengan integer (bps) lalu dibulatkan ke rupiah terdekat, .5 ke atas. */
export function computeNewValue(old: number, mode: ChangeMode): number {
  const v =
    mode.kind === "percent"
      ? Math.round((old * (10_000 + mode.bps)) / 10_000)
      : old + mode.amount;
  return v === 0 ? 0 : v; // buang -0
}

/**
 * Pratinjau dampak ke margin. Dipakai persis sama oleh tombol Terapkan, jadi
 * yang dilihat operator sebelum menerapkan = yang benar-benar tersimpan.
 */
export function previewBulkChange(
  products: readonly Product[],
  change: BulkChange,
): BulkRow[] {
  return products
    .filter(
      (p) =>
        !p.archivedAt &&
        (change.category === "all" || p.category === change.category),
    )
    .map((p) => {
      const oldValue = p[change.field];
      const newValue = computeNewValue(oldValue, change.mode);
      const valid = Number.isInteger(newValue) && newValue >= 0;
      const baseCost =
        change.field === "baseCost" && valid ? newValue : p.baseCost;
      const price =
        change.field === "sellingPrice" && valid ? newValue : p.sellingPrice;
      const before = marginOf(p, p.baseCost, p.sellingPrice);
      const after = marginOf(p, baseCost, price);
      return {
        product: p,
        oldValue,
        newValue,
        valid,
        changed: valid && newValue !== oldValue,
        before,
        after,
        wasLoss: before.isLoss,
        becomesLoss: !before.isLoss && after.isLoss,
      };
    });
}

/** Produk yang berubah + data undo. Menolak bila ada hasil negatif atau tidak ada yang berubah. */
export function applyBulkChange(
  products: readonly Product[],
  change: BulkChange,
): { changed: Product[]; undo: BulkUndo } {
  const rows = previewBulkChange(products, change);
  if (rows.length === 0)
    throw new DomainError(
      "invalid_bulk_change",
      "Tidak ada produk aktif di kategori ini.",
    );
  const bad = rows.find((r) => !r.valid);
  if (bad)
    throw new DomainError(
      "invalid_bulk_change",
      `Hasil untuk "${bad.product.name}" menjadi negatif atau tidak valid.`,
    );
  const changedRows = rows.filter((r) => r.changed);
  if (changedRows.length === 0)
    throw new DomainError(
      "invalid_bulk_change",
      "Perubahan ini tidak mengubah harga apa pun.",
    );
  return {
    changed: changedRows.map((r) => ({
      ...r.product,
      [change.field]: r.newValue,
    })),
    undo: {
      change,
      entries: changedRows.map((r) => ({
        productId: r.product.id,
        field: change.field,
        before: r.oldValue,
        applied: r.newValue,
      })),
    },
  };
}

/**
 * Mengembalikan nilai sebelum simulasi. Bila ada produk yang sudah diubah lagi setelahnya,
 * seluruh undo dibatalkan supaya tidak menimpa perubahan itu.
 */
export function undoBulkChange(
  products: readonly Product[],
  undo: BulkUndo,
): Product[] {
  return undo.entries.map((e) => {
    const p = products.find((x) => x.id === e.productId);
    if (!p || p[e.field] !== e.applied) {
      throw new DomainError(
        "invalid_bulk_change",
        `Produk "${p?.name ?? e.productId}" sudah diubah setelah simulasi. Urungkan dibatalkan agar perubahan itu tidak tertimpa.`,
      );
    }
    return { ...p, [e.field]: e.before };
  });
}
