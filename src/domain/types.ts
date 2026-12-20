export type Category = "game-topup" | "digital-voucher" | "design-template";

export type Stock =
  | { kind: "unlimited" }
  | { kind: "limited"; remaining: number; lowThreshold: number };

export interface Product {
  id: string;
  name: string;
  category: Category;
  baseCost: number; // rupiah, integer
  sellingPrice: number; // rupiah, integer
  paymentFeeBps: number; // 250 = 2,5%
  stock: Stock;
  archivedAt: string | null; // ISO UTC
}

export interface RefundEntry {
  amount: number;
  reason: string;
  at: string;
  restock: boolean;
}

export interface OrderBase {
  id: string;
  invoiceCode: string;
  productId: string;
  productName: string;
  quantity: number;
  buyerContact: string;
  targetAccount?: string;
  unitPriceSnapshot: number;
  unitCostSnapshot: number;
  paymentFeeAmount: number;
  createdAt: string;
}

export type Order = OrderBase &
  (
    | { status: "pending" }
    | { status: "processing"; startedAt: string }
    | {
        status: "completed";
        completedAt: string;
        processingProof: string;
        refunds: RefundEntry[];
      }
    | { status: "cancelled"; cancelledAt: string; reason: string }
    | {
        status: "refunded";
        completedAt: string;
        processingProof: string;
        refunds: RefundEntry[];
      }
  );

export type OrderStatus = Order["status"];

export interface AuditEntry {
  id: string;
  orderId: string;
  at: string;
  from: OrderStatus | null;
  to: OrderStatus;
  note: string;
}

/** Catatan penambahan stok manual. Append-only, seperti audit log pesanan. */
export interface StockAdjustment {
  id: string;
  productId: string;
  at: string;
  delta: number; // selalu positif (penambahan)
  note: string;
  remainingAfter: number;
}

export type DomainErrorCode =
  | "invalid_margin_input"
  | "invalid_quantity"
  | "out_of_stock"
  | "product_archived"
  | "missing_field"
  | "invalid_transition"
  | "invalid_amount"
  | "refund_exceeds_remaining"
  | "restock_not_allowed"
  | "invalid_product"
  | "duplicate_name"
  | "invalid_stock_adjustment"
  | "invalid_bulk_change";

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  constructor(code: DomainErrorCode, message: string) {
    super(message);
    this.name = "DomainError";
    this.code = code;
  }
}
