import { z } from "zod";
import type {
  AuditEntry,
  Order,
  Product,
  StockAdjustment,
} from "../domain/types";

// Zod bisa mengompilasi pemeriksa dengan `new Function`, tetapi CSP produksi melarang eval (tanpa 'unsafe-eval').
// Dimatikan sejak awal supaya tidak ada pelanggaran CSP di konsol; datanya kecil, selisih kecepatannya tidak terasa.
z.config({ jitless: true });

export const SCHEMA_VERSION = 2 as const;

const money = z.number().int().nonnegative();
const iso = z.iso.datetime(); // ISO 8601 UTC, mis. 2026-12-15T07:32:00.000Z
const text = z.string().min(1);

const StockSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("unlimited") }),
  z.object({
    kind: z.literal("limited"),
    remaining: z.number().int().nonnegative(),
    lowThreshold: z.number().int().nonnegative(),
  }),
]);

export const ProductSchema = z.object({
  id: text,
  name: text,
  category: z.enum(["game-topup", "digital-voucher", "design-template"]),
  baseCost: money,
  sellingPrice: money,
  paymentFeeBps: z.number().int().min(0).max(9999),
  stock: StockSchema,
  archivedAt: iso.nullable(),
});

const RefundSchema = z.object({
  amount: z.number().int().positive(),
  reason: text,
  at: iso,
  restock: z.boolean(),
});

const OrderBase = z.object({
  id: text,
  invoiceCode: z.string().regex(/^INV-\d{8}-\d{4}$/),
  productId: text,
  productName: text,
  quantity: z.number().int().min(1).max(999),
  buyerContact: text,
  targetAccount: z.string().optional(),
  unitPriceSnapshot: money,
  unitCostSnapshot: money,
  paymentFeeAmount: money,
  createdAt: iso,
});

export const OrderSchema = z.discriminatedUnion("status", [
  OrderBase.extend({ status: z.literal("pending") }),
  OrderBase.extend({ status: z.literal("processing"), startedAt: iso }),
  OrderBase.extend({
    status: z.literal("completed"),
    completedAt: iso,
    processingProof: text,
    refunds: z.array(RefundSchema),
  }),
  OrderBase.extend({
    status: z.literal("cancelled"),
    cancelledAt: iso,
    reason: text,
  }),
  OrderBase.extend({
    status: z.literal("refunded"),
    completedAt: iso,
    processingProof: text,
    refunds: z.array(RefundSchema),
  }),
]);

const status = z.enum([
  "pending",
  "processing",
  "completed",
  "cancelled",
  "refunded",
]);
export const AuditSchema = z.object({
  id: text,
  orderId: text,
  at: iso,
  from: status.nullable(),
  to: status,
  note: z.string(),
});

export const AdjustmentSchema = z.object({
  id: text,
  productId: text,
  at: iso,
  delta: z.number().int().positive(),
  note: text,
  remainingAfter: z.number().int().nonnegative(),
});

export interface HubState {
  schemaVersion: typeof SCHEMA_VERSION;
  products: Product[];
  orders: Order[];
  audit: AuditEntry[];
  stockAdjustments: StockAdjustment[];
}

/** Bentuk data + aturan antar-data (id unik, invoice unik, audit menunjuk pesanan yang ada). */
export const HubStateSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    products: z.array(ProductSchema),
    orders: z.array(OrderSchema),
    audit: z.array(AuditSchema),
    stockAdjustments: z.array(AdjustmentSchema),
  })
  .superRefine((s, ctx) => {
    const orderIds = new Set<string>();
    const invoices = new Set<string>();
    for (const o of s.orders) {
      if (orderIds.has(o.id))
        ctx.addIssue({ code: "custom", message: `id pesanan ganda: ${o.id}` });
      if (invoices.has(o.invoiceCode))
        ctx.addIssue({
          code: "custom",
          message: `invoice ganda: ${o.invoiceCode}`,
        });
      orderIds.add(o.id);
      invoices.add(o.invoiceCode);
    }
    const productIds = new Set(s.products.map((p) => p.id));
    const adjustmentIds = new Set<string>();
    for (const a of s.stockAdjustments) {
      if (adjustmentIds.has(a.id))
        ctx.addIssue({
          code: "custom",
          message: `id penyesuaian stok ganda: ${a.id}`,
        });
      if (!productIds.has(a.productId))
        ctx.addIssue({
          code: "custom",
          message: `penyesuaian stok menunjuk produk tak dikenal: ${a.productId}`,
        });
      adjustmentIds.add(a.id);
    }
    for (const a of s.audit) {
      if (!orderIds.has(a.orderId))
        ctx.addIssue({
          code: "custom",
          message: `audit menunjuk pesanan tak dikenal: ${a.orderId}`,
        });
    }
  });
