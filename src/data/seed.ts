import { nextInvoiceCode } from "../domain/invoice";
import {
  applyAction,
  createOrder,
  type OrderAction,
  type Outcome,
} from "../domain/orders";
import type {
  AuditEntry,
  Category,
  Order,
  Product,
  Stock,
} from "../domain/types";
import { SCHEMA_VERSION, type HubState } from "./schema";

const NOW = Date.parse("2026-12-15T07:32:00.000Z"); // 14:32 WIB, tetap supaya seed deterministik
const DAY = 24 * 3600_000;

/** Pengacak deterministik (mulberry32): seed sama, hasil sama, jadi tes dan demo stabil. */
function prng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const limited = (remaining: number): Stock => ({
  kind: "limited",
  remaining,
  lowThreshold: 5,
});
const product = (
  id: string,
  name: string,
  category: Category,
  baseCost: number,
  sellingPrice: number,
  stock: Stock,
): Product => ({
  id,
  name,
  category,
  baseCost,
  sellingPrice,
  paymentFeeBps: 250,
  stock,
  archivedAt: null,
});

const PRODUCTS: Product[] = [
  product(
    "p1",
    "86 Diamonds Mobile Legends",
    "game-topup",
    18000,
    22000,
    limited(1000),
  ),
  product(
    "p2",
    "Weekly Diamond Pass MLBB",
    "game-topup",
    24500,
    29000,
    limited(1000),
  ),
  product(
    "p3",
    "Valorant 1125 Points",
    "game-topup",
    110000,
    132000,
    limited(1000),
  ),
  product(
    "p4",
    "Steam Wallet Code IDR 120K",
    "digital-voucher",
    120000,
    118000,
    limited(1000),
  ), // sengaja rugi
  product(
    "p5",
    "Google Play Gift Card 150K",
    "digital-voucher",
    141000,
    155000,
    limited(1000),
  ),
  product("p6", "SaaS UI Kit Figma Pro", "design-template", 25000, 249000, {
    kind: "unlimited",
  }),
  product("p7", "Canva Pro Template Pack", "design-template", 15000, 59000, {
    kind: "unlimited",
  }),
  product(
    "p8",
    "Spotify Premium Voucher 1 Bulan",
    "digital-voucher",
    45000,
    52000,
    limited(1000),
  ),
];
// Stok sekarang yang diinginkan di demo (p3 dan p4 sengaja menipis).
const STOCK_NOW: Record<string, number> = {
  p1: 42,
  p2: 19,
  p3: 4,
  p4: 3,
  p5: 12,
  p8: 25,
};
const CONTACTS = [
  "+628123456789",
  "081344556677",
  "nadia@studio.id",
  "+6285711223344",
  "087700112233",
  "rafi.k@mail.com",
  "+628199887766",
  "0821-5566-7788",
];

export function createSeed(): HubState {
  const rand = prng(20261215);
  const pick = <T>(xs: readonly T[]): T =>
    xs[Math.floor(rand() * xs.length)] as T;
  const products = new Map(PRODUCTS.map((p) => [p.id, p]));
  const orders: Order[] = [];
  const audit: AuditEntry[] = [];
  let seq = 0;

  // 38 pesanan tersebar 30 hari, lalu dua pesanan kembar (3 menit) untuk demo detektor ganda.
  const start = NOW - 30 * DAY;
  const spacing = (NOW - 6 * 3600_000 - start) / 37;

  for (let i = 0; i < 40; i++) {
    const isTwin = i >= 38;
    const t = isTwin
      ? NOW - (39 - i) * 3 * 60_000
      : Math.round(start + i * spacing + rand() * 20 * 60_000);

    // Skenario khusus per indeks; sisanya acak.
    let productId = i % 7 === 3 ? "p4" : pick(PRODUCTS).id;
    let qty = 1 + Math.floor(rand() * 2);
    let contact = pick(CONTACTS);
    if (i === 12) {
      productId = "p5";
      qty = 1;
    }
    if (i === 27) {
      productId = "p2";
      qty = 2;
    }
    if (i === 30) {
      productId = "p2";
      qty = 3;
    }
    if (isTwin) {
      productId = "p1";
      qty = 2;
      contact = "+628123456789";
    }

    const base = products.get(productId) as Product;
    const account =
      base.category === "game-topup"
        ? isTwin
          ? "1029384 (2211)"
          : `${1_000_000 + Math.floor(rand() * 9_000_000)} (${1000 + Math.floor(rand() * 9000)})`
        : undefined;
    const proof = `SUP-${10_000_000 + Math.floor(rand() * 89_999_999)}`;

    let out: Outcome = createOrder(
      base,
      {
        quantity: qty,
        buyerContact: contact,
        ...(account ? { targetAccount: account } : {}),
      },
      {
        id: `o${i + 1}`,
        invoiceCode: nextInvoiceCode(orders, new Date(t)),
        auditId: `a${++seq}`,
        now: new Date(t).toISOString(),
      },
    );
    audit.push(out.audit);
    const gross = out.order.unitPriceSnapshot * qty;

    const process: OrderAction = { type: "process" };
    const complete: OrderAction = { type: "complete", proof };
    let actions: OrderAction[] = [process, complete]; // default: selesai
    if (i === 37 || i === 39)
      actions = []; // menunggu
    else if ([33, 34, 35, 38].includes(i))
      actions = [process]; // diproses
    else if (i === 5)
      actions = [{ type: "cancel", reason: "Pembeli salah input ID" }];
    else if (i === 20)
      actions = [
        process,
        { type: "cancel", reason: "Pembeli salah input Riot ID" },
      ];
    else if (i === 12)
      actions = [
        process,
        complete,
        {
          type: "refund",
          amount: gross,
          reason: "Kode voucher belum terpakai",
          restock: true,
        },
      ];
    else if (i === 27)
      actions = [
        process,
        complete,
        { type: "refund", amount: gross, reason: "Pesanan dobel dari pembeli" },
      ];
    else if (i === 30)
      actions = [
        process,
        complete,
        {
          type: "refund",
          amount: Math.floor(gross / 3),
          reason: "1x pass gagal masuk ke akun tujuan",
        },
      ];

    actions.forEach((action, k) => {
      out = applyAction(out.order, out.product, action, {
        auditId: `a${++seq}`,
        now: new Date(t + (k + 1) * 120_000).toISOString(),
      });
      audit.push(out.audit);
    });
    orders.push(out.order);
    products.set(productId, out.product);
  }

  // Timpa stok akhir dengan angka demo (riwayat stok awal memang tidak disimpan).
  const finalProducts = [...products.values()].map((p): Product => {
    const now = STOCK_NOW[p.id];
    return p.stock.kind === "limited" && now !== undefined
      ? { ...p, stock: { ...p.stock, remaining: now } }
      : p;
  });
  return {
    schemaVersion: SCHEMA_VERSION,
    products: finalProducts,
    orders,
    audit,
    stockAdjustments: [],
  };
}
