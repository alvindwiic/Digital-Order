import { describe, expect, it } from "vitest";
import { FakeStorage } from "./fakeStorage";
import { createSeed } from "./seed";
import {
  migrate,
  loadState,
  saveState,
  StorageFullError,
  BACKUP_KEY,
  STORAGE_KEY,
} from "./storage";

describe("loadState", () => {
  it("data kosong → pakai seed, tersimpan, pemuatan berikutnya ok", () => {
    const s = new FakeStorage();
    expect(loadState(s, createSeed).status).toBe("empty");
    expect(s.getItem(STORAGE_KEY)).not.toBeNull();
    expect(loadState(s, createSeed).status).toBe("ok");
  });
  it("JSON rusak → backup disimpan, kembali ke seed", () => {
    const s = new FakeStorage();
    s.setItem(STORAGE_KEY, "{rusak");
    const r = loadState(s, createSeed);
    expect(r.status).toBe("recovered");
    expect(s.getItem(BACKUP_KEY)).toBe("{rusak");
    expect(loadState(s, createSeed).status).toBe("ok");
  });
  it("bentuk salah (harga negatif) atau versi lebih baru → recovered", () => {
    for (const mutate of [
      (d: any) => {
        d.products[0].sellingPrice = -1;
      },
      (d: any) => {
        d.schemaVersion = 99;
      },
    ]) {
      const s = new FakeStorage();
      const data = JSON.parse(JSON.stringify(createSeed()));
      mutate(data);
      s.setItem(STORAGE_KEY, JSON.stringify(data));
      expect(loadState(s, createSeed).status).toBe("recovered");
    }
  });
  it("invoice ganda ditolak oleh aturan antar-data", () => {
    const s = new FakeStorage();
    const data = createSeed();
    data.orders[1] = {
      ...data.orders[1]!,
      invoiceCode: data.orders[0]!.invoiceCode,
    };
    s.setItem(STORAGE_KEY, JSON.stringify(data));
    expect(loadState(s, createSeed).status).toBe("recovered");
  });
});

describe("migrasi v1 → v2", () => {
  it("data v1 (tanpa log stok) dimuat apa adanya, dinaikkan ke v2, dan disimpan", () => {
    const s = new FakeStorage();
    const { stockAdjustments: _dibuang, ...rest } = createSeed();
    s.setItem(STORAGE_KEY, JSON.stringify({ ...rest, schemaVersion: 1 }));
    const r = loadState(s, createSeed);
    expect(r.status).toBe("ok");
    expect(r.state.stockAdjustments).toEqual([]);
    expect(r.state.orders).toHaveLength(40); // data lama utuh
    expect(JSON.parse(s.getItem(STORAGE_KEY) as string).schemaVersion).toBe(2);
  });
});

describe("saveState", () => {
  it("penyimpanan penuh → StorageFullError", () => {
    const s = new FakeStorage();
    s.full = true;
    expect(() => saveState(s, createSeed())).toThrow(StorageFullError);
  });
});

describe("migrate", () => {
  it("menaikkan versi satu per satu", () => {
    const m = {
      0: (d: Record<string, unknown>) => ({ ...d, extra: 1 }),
      1: (d: Record<string, unknown>) => ({ ...d, extra: Number(d.extra) + 1 }),
    };
    expect(migrate({ schemaVersion: 0 }, m, 2)).toEqual({
      schemaVersion: 2,
      extra: 2,
    });
  });
  it("langkah hilang → data tidak diubah", () => {
    expect(migrate({ schemaVersion: 0 }, {}, 1)).toEqual({ schemaVersion: 0 });
  });
});
