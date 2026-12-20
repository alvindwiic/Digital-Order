import { calcMargin, feeAmount, type MarginResult } from "./margin";
import {
  DomainError,
  type AuditEntry,
  type Order,
  type OrderBase,
  type Product,
  type RefundEntry,
} from "./types";

export interface NewOrderInput {
  quantity: number;
  buyerContact: string;
  targetAccount?: string;
}
export interface CreateContext {
  id: string;
  invoiceCode: string;
  auditId: string;
  now: string;
  auditNote?: string; // catatan audit awal; bawaan 'Pesanan dibuat'
}
export interface ActionContext {
  auditId: string;
  now: string;
}
export interface Outcome {
  order: Order;
  product: Product;
  audit: AuditEntry;
}

export type OrderAction =
  | { type: "process" }
  | { type: "complete"; proof: string }
  | { type: "cancel"; reason: string }
  | { type: "refund"; amount: number; reason: string; restock?: boolean };

export const grossOf = (o: OrderBase): number =>
  o.unitPriceSnapshot * o.quantity;

export const totalRefunded = (refunds: RefundEntry[]): number =>
  refunds.reduce((s, r) => s + r.amount, 0);

export function isLowStock(p: Product): boolean {
  return (
    p.stock.kind === "limited" && p.stock.remaining <= p.stock.lowThreshold
  );
}

function restoreStock(p: Product, qty: number): Product {
  return p.stock.kind === "limited"
    ? { ...p, stock: { ...p.stock, remaining: p.stock.remaining + qty } }
    : p;
}

function pickBase(o: Order): OrderBase {
  return {
    id: o.id,
    invoiceCode: o.invoiceCode,
    productId: o.productId,
    productName: o.productName,
    quantity: o.quantity,
    buyerContact: o.buyerContact,
    ...(o.targetAccount !== undefined
      ? { targetAccount: o.targetAccount }
      : {}),
    unitPriceSnapshot: o.unitPriceSnapshot,
    unitCostSnapshot: o.unitCostSnapshot,
    paymentFeeAmount: o.paymentFeeAmount,
    createdAt: o.createdAt,
  };
}

export function createOrder(
  product: Product,
  input: NewOrderInput,
  ctx: CreateContext,
): Outcome {
  if (product.archivedAt)
    throw new DomainError("product_archived", "Produk sudah diarsipkan.");
  const { quantity } = input;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
    throw new DomainError(
      "invalid_quantity",
      "Kuantitas harus bilangan bulat 1–999.",
    );
  }
  if (!input.buyerContact.trim())
    throw new DomainError("missing_field", "Kontak pembeli wajib diisi.");
  const account = input.targetAccount?.trim();
  if (product.category === "game-topup" && !account) {
    throw new DomainError(
      "missing_field",
      "Akun tujuan wajib untuk game top-up.",
    );
  }
  if (product.stock.kind === "limited" && quantity > product.stock.remaining) {
    throw new DomainError(
      "out_of_stock",
      "Kuantitas melebihi sisa stok produk.",
    );
  }
  const gross = product.sellingPrice * quantity;
  const order: Order = {
    id: ctx.id,
    invoiceCode: ctx.invoiceCode,
    productId: product.id,
    productName: product.name,
    quantity,
    buyerContact: input.buyerContact.trim(),
    ...(account ? { targetAccount: account } : {}),
    unitPriceSnapshot: product.sellingPrice,
    unitCostSnapshot: product.baseCost,
    paymentFeeAmount: feeAmount(gross, product.paymentFeeBps),
    createdAt: ctx.now,
    status: "pending",
  };
  const updated: Product =
    product.stock.kind === "limited"
      ? {
          ...product,
          stock: {
            ...product.stock,
            remaining: product.stock.remaining - quantity,
          },
        }
      : product;
  const audit: AuditEntry = {
    id: ctx.auditId,
    orderId: order.id,
    at: ctx.now,
    from: null,
    to: "pending",
    note: ctx.auditNote ?? "Pesanan dibuat",
  };
  return { order, product: updated, audit };
}

const need = (text: string, label: string, min = 1): string => {
  const v = text.trim();
  if (v.length < min)
    throw new DomainError("missing_field", `${label} wajib diisi.`);
  return v;
};

function illegal(order: Order, action: OrderAction): never {
  throw new DomainError(
    "invalid_transition",
    `Aksi ${action.type} tidak diizinkan dari status ${order.status}.`,
  );
}

/** Satu pintu untuk semua perubahan status. Mengembalikan state baru; input tidak dimutasi. */
export function applyAction(
  order: Order,
  product: Product,
  action: OrderAction,
  ctx: ActionContext,
): Outcome {
  const audit = (to: Order["status"], note: string): AuditEntry => ({
    id: ctx.auditId,
    orderId: order.id,
    at: ctx.now,
    from: order.status,
    to,
    note,
  });

  switch (action.type) {
    case "process": {
      if (order.status !== "pending") return illegal(order, action);
      return {
        order: { ...pickBase(order), status: "processing", startedAt: ctx.now },
        product,
        audit: audit("processing", "Pesanan mulai diproses"),
      };
    }
    case "complete": {
      if (order.status !== "processing") return illegal(order, action);
      const proof = need(action.proof, "Bukti pemrosesan", 3);
      return {
        order: {
          ...pickBase(order),
          status: "completed",
          completedAt: ctx.now,
          processingProof: proof,
          refunds: [],
        },
        product,
        audit: audit("completed", `Bukti pemrosesan: ${proof}`),
      };
    }
    case "cancel": {
      if (order.status !== "pending" && order.status !== "processing")
        return illegal(order, action);
      const reason = need(action.reason, "Alasan");
      return {
        order: {
          ...pickBase(order),
          status: "cancelled",
          cancelledAt: ctx.now,
          reason,
        },
        product: restoreStock(product, order.quantity),
        audit: audit("cancelled", reason),
      };
    }
    case "refund": {
      if (order.status !== "completed") return illegal(order, action);
      const reason = need(action.reason, "Alasan");
      const remaining = grossOf(order) - totalRefunded(order.refunds);
      if (!Number.isInteger(action.amount) || action.amount <= 0) {
        throw new DomainError(
          "invalid_amount",
          "Nominal refund harus bilangan bulat positif.",
        );
      }
      if (action.amount > remaining) {
        throw new DomainError(
          "refund_exceeds_remaining",
          `Refund melebihi sisa yang dapat direfund (${remaining}).`,
        );
      }
      const isFull = action.amount === remaining;
      const fullAtOnce = isFull && order.refunds.length === 0;
      if (action.restock && !fullAtOnce) {
        throw new DomainError(
          "restock_not_allowed",
          "Restock hanya untuk refund penuh sekaligus.",
        );
      }
      const entry: RefundEntry = {
        amount: action.amount,
        reason,
        at: ctx.now,
        restock: Boolean(action.restock),
      };
      const refunds = [...order.refunds, entry];
      const base = {
        ...pickBase(order),
        completedAt: order.completedAt,
        processingProof: order.processingProof,
        refunds,
      };
      const note = `${isFull ? "Refund penuh" : "Refund sebagian"} Rp ${action.amount.toLocaleString("id-ID")}: ${reason}`;
      return {
        order: isFull
          ? { ...base, status: "refunded" }
          : { ...base, status: "completed" },
        product: entry.restock
          ? restoreStock(product, order.quantity)
          : product,
        audit: audit(isFull ? "refunded" : "completed", note),
      };
    }
  }
}

/** Margin pesanan berdasarkan snapshot dan status (cancelled = nol). */
export function orderMargin(o: Order): MarginResult {
  if (o.status === "cancelled")
    return {
      gross: 0,
      totalCost: 0,
      fee: 0,
      netProfit: 0,
      marginRatio: 0,
      isLoss: false,
    };
  const base = {
    unitPrice: o.unitPriceSnapshot,
    unitCost: o.unitCostSnapshot,
    quantity: o.quantity,
    fee: o.paymentFeeAmount,
  };
  if (o.status === "completed" || o.status === "refunded") {
    return calcMargin({
      ...base,
      refunded: totalRefunded(o.refunds),
      costRecovered: o.refunds.some((r) => r.restock),
    });
  }
  return calcMargin(base);
}
