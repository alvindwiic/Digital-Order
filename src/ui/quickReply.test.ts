import { describe, expect, it } from "vitest";
import { createSeed } from "../data/seed";
import { fillTemplate, quickReplies } from "./quickReply";

const orders = createSeed().orders;
const find = (pred: (o: (typeof orders)[number]) => boolean) =>
  orders.find(pred)!;

describe("fillTemplate", () => {
  it("mengganti variabel dan membiarkan placeholder tak dikenal", () => {
    expect(
      fillTemplate("Halo {nama}, invoice {invoice} {salah}", {
        nama: "Nadia",
        invoice: "INV-1",
      }),
    ).toBe("Halo Nadia, invoice INV-1 {salah}");
  });
});

describe("quickReplies", () => {
  it("pesanan menunggu: konfirmasi diterima dengan invoice, produk, qty, total, dan akun tujuan", () => {
    const o = find((x) => x.invoiceCode === "INV-20261215-0003"); // 86 Diamonds x2, game top-up
    const [r] = quickReplies(o);
    expect(r?.text).toContain("INV-20261215-0003");
    expect(r?.text).toContain("86 Diamonds Mobile Legends x2");
    expect(r?.text).toContain("Rp 44.000");
    expect(r?.text).toContain("Akun tujuan: 1029384 (2211)");
    expect(r?.text).not.toMatch(/\{\w+\}/); // tidak ada placeholder tersisa
  });
  it("selesai dengan refund sebagian: dua balasan, refund memakai total dan alasan terakhir", () => {
    const o = find((x) => x.status === "completed" && x.refunds.length > 0);
    const replies = quickReplies(o);
    expect(replies.map((r) => r.id)).toEqual(["selesai", "refund-sebagian"]);
    expect(replies[1]?.text).toContain("refund sebagian sebesar Rp");
    expect(replies[1]?.text).toContain("gagal masuk ke akun tujuan");
  });
  it("refund penuh dan batal membawa alasan masing-masing", () => {
    expect(quickReplies(find((x) => x.status === "refunded"))[0]?.text).toMatch(
      /refund penuh sebesar Rp .* Alasan: /,
    );
    expect(
      quickReplies(find((x) => x.status === "cancelled"))[0]?.text,
    ).toMatch(/kami batalkan\. Alasan: Pembeli salah input/);
  });
  it("setiap status punya minimal satu balasan tanpa placeholder tersisa", () => {
    for (const o of orders) {
      const replies = quickReplies(o);
      expect(replies.length).toBeGreaterThan(0);
      for (const r of replies) expect(r.text).not.toMatch(/\{\w+\}/);
    }
  });
});
