import type { KeyValueStorage } from "./storage";

/** Storage palsu untuk tes: bisa dipaksa penuh (QuotaExceededError) lewat `full = true`. */
export class FakeStorage implements KeyValueStorage {
  readonly data = new Map<string, string>();
  full = false;
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.full) throw new DOMException("penuh", "QuotaExceededError");
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}
