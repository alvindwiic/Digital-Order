// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { FakeStorage } from "../data/fakeStorage";
import { createLocalRepository } from "../data/repository";
import { HubProvider } from "../state/HubProvider";
import {
  createHubService,
  type Env,
  type HubService,
} from "../state/hubService";
import { CatalogPage } from "./CatalogPage";
import { OrdersPage } from "./OrdersPage";
import { SimulationPage } from "./SimulationPage";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, "matchMedia");
});

const setMobile = (matches: boolean) => {
  window.matchMedia = vi.fn((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
};

const makeService = (): HubService => {
  let n = 0;
  const env: Env = {
    now: () => new Date("2026-12-18T03:00:00.000Z"),
    newId: () => `m-${++n}`,
  };
  return createHubService(createLocalRepository(new FakeStorage()), env);
};
const show = (ui: React.ReactNode, service = makeService()) => {
  render(<HubProvider service={service}>{ui}</HubProvider>);
  return service;
};

describe("tampilan HP: tabel menjadi kartu", () => {
  it("Pesanan: kartu, bukan tabel, dan tombol bekerja", async () => {
    setMobile(true);
    const user = userEvent.setup();
    show(<OrdersPage />);
    const list = await screen.findByRole("list", { name: "Daftar pesanan" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(25);
    expect(screen.queryByRole("table")).toBeNull();
    expect(
      screen.getAllByRole("button", { name: "Proses pesanan" }),
    ).toHaveLength(2); // 2 pesanan menunggu di halaman 1

    await user.click(
      within(list).getAllByRole("button", { name: "Detail" })[0] as HTMLElement,
    );
    expect(
      await screen.findByRole("heading", { name: "INV-20261215-0003" }),
    ).toBeTruthy();
  });

  it("di desktop tetap tabel", async () => {
    setMobile(false);
    show(<OrdersPage />);
    expect(await screen.findByRole("table")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Daftar pesanan" })).toBeNull();
  });

  it("Katalog: kartu produk dengan aksi dan tag rugi", async () => {
    setMobile(true);
    const user = userEvent.setup();
    show(<CatalogPage />);
    const list = await screen.findByRole("list", { name: "Daftar produk" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(8);
    expect(screen.queryByRole("table")).toBeNull();
    expect(within(list).getByText("Rugi")).toBeTruthy(); // Steam
    await user.click(
      screen.getByRole("button", { name: "Arsipkan Canva Pro Template Pack" }),
    );
    expect(
      within(screen.getByRole("list", { name: "Daftar produk" })).getAllByRole(
        "listitem",
      ),
    ).toHaveLength(7);
  });

  it("Simulasi: pratinjau sebagai kartu dengan tag Jadi rugi", async () => {
    setMobile(true);
    const user = userEvent.setup();
    show(<SimulationPage />);
    await user.selectOptions(
      await screen.findByLabelText("Kategori"),
      "game-topup",
    );
    await user.type(screen.getByLabelText("Nilai perubahan"), "18");
    const list = await screen.findByRole("list", { name: "Pratinjau produk" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(within(list).getAllByText("Jadi rugi")).toHaveLength(2);
    expect(screen.queryByRole("table")).toBeNull();
  });
});

describe("empty state dan loading", () => {
  it("Pesanan: tidak ada yang cocok → pesan dan tombol Reset filter", async () => {
    setMobile(false);
    const user = userEvent.setup();
    show(<OrdersPage />);
    await user.type(
      await screen.findByLabelText("Cari invoice atau kontak pembeli"),
      "zzzzzz",
    );
    expect(
      await screen.findByText("Tidak ada pesanan yang cocok"),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Reset filter" }));
    expect(await screen.findByText("Semua (40)")).toBeTruthy();
    expect(screen.queryByText("Tidak ada pesanan yang cocok")).toBeNull();
  });

  it("Katalog: semua produk diarsipkan → empty state dengan aksi menampilkan arsip", async () => {
    setMobile(false);
    const user = userEvent.setup();
    const service = makeService();
    for (const p of (await service.load()).state.products)
      await service.setArchived(p.id, true);
    show(<CatalogPage />, service);
    expect(await screen.findByText("Semua produk diarsipkan")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Tampilkan produk arsip" }),
    );
    expect(await screen.findByRole("table")).toBeTruthy();
  });

  it("saat data belum siap tampil kerangka (skeleton) yang bisa dibaca pembaca layar", () => {
    const slow = {
      ...makeService(),
      load: () => new Promise<never>(() => undefined),
    } as HubService;
    show(<OrdersPage />, slow);
    const status = screen.getByRole("status", { name: "Memuat data" });
    expect(status.getAttribute("aria-busy")).toBe("true");
  });
});
