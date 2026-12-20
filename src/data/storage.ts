import { HubStateSchema, SCHEMA_VERSION, type HubState } from "./schema";

/** Antarmuka minimal yang dipenuhi window.localStorage, supaya mudah dites dengan storage palsu. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

// Nama kunci tetap 'dohub:v1' walau skema sudah v2: mengganti nama kunci akan membuat data pengguna lama tidak terbaca.
export const STORAGE_KEY = "dohub:v1";
export const BACKUP_KEY = "dohub:v1:backup";

export class StorageFullError extends Error {
  constructor() {
    super(
      "Penyimpanan browser penuh. Hapus data lama atau ekspor lalu reset demo data.",
    );
    this.name = "StorageFullError";
  }
}

export type LoadStatus = "ok" | "empty" | "recovered";
export interface LoadResult {
  state: HubState;
  status: LoadStatus;
}

type Json = Record<string, unknown>;
/** migrations[n] mengubah data versi n menjadi bentuk versi n+1. */
export type Migrations = Record<number, (data: Json) => Json>;
export const MIGRATIONS: Migrations = {
  // v1 → v2: log penambahan stok manual (data lama belum punya, jadi dimulai kosong).
  1: (d) => ({ ...d, stockAdjustments: [] }),
};

const isRecord = (x: unknown): x is Json =>
  typeof x === "object" && x !== null && !Array.isArray(x);

export function readVersion(data: unknown): number | null {
  return isRecord(data) && typeof data.schemaVersion === "number"
    ? data.schemaVersion
    : null;
}

/** Naikkan versi satu per satu sampai `target`. Bila ada langkah yang hilang, data dikembalikan apa adanya (Zod yang menolak). */
export function migrate(
  data: unknown,
  migrations: Migrations,
  target: number,
): unknown {
  let version = readVersion(data);
  if (!isRecord(data) || version === null) return data;
  let current: Json = data;
  while (version < target) {
    const step = migrations[version];
    if (!step) return current;
    version += 1;
    current = { ...step(current), schemaVersion: version };
  }
  return current;
}

const isQuotaError = (e: unknown): boolean =>
  e instanceof DOMException &&
  (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED");

export function saveState(storage: KeyValueStorage, state: HubState): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    throw isQuotaError(e) ? new StorageFullError() : e;
  }
}

export function loadState(
  storage: KeyValueStorage,
  seed: () => HubState,
): LoadResult {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) {
    const state = seed();
    saveState(storage, state);
    return { state, status: "empty" };
  }
  try {
    const json: unknown = JSON.parse(raw);
    const parsed = HubStateSchema.safeParse(
      migrate(json, MIGRATIONS, SCHEMA_VERSION),
    );
    if (parsed.success) {
      if (readVersion(json) !== SCHEMA_VERSION) saveState(storage, parsed.data); // simpan hasil migrasi
      return { state: parsed.data, status: "ok" };
    }
  } catch (e) {
    if (e instanceof StorageFullError) throw e;
    // JSON rusak: lanjut ke pemulihan
  }
  try {
    storage.setItem(BACKUP_KEY, raw); // simpan salinan data rusak supaya tidak hilang diam-diam
  } catch {
    // backup gagal (penyimpanan penuh) bukan alasan untuk berhenti
  }
  const state = seed();
  saveState(storage, state);
  return { state, status: "recovered" };
}
