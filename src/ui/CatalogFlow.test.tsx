// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { FakeStorage } from "../data/fakeStorage";
import { createLocalRepository } from "../data/repository";
import { HubProvider } from "../state/HubProvider";
import { createHubService, type Env } from "../state/hubService";
import { CatalogPage } from "./CatalogPage";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(cleanup);

const makeService = () => {
  let n = 0;
  const env: Env = {
    now: () => new Date("2026-12-17T03:00:00.000Z"),
    newId: () => `k-${++n}`,
  };
  return createHubService(createLocalRepository(new FakeStorage()), env);
};
const show = (service = makeService()) => {
  render(
    <HubProvider service={service}>
      <CatalogPage />
    </HubProvider>,
  );
  return service;
};
const rowOf = (name: string) =>
  screen.getByText(name).closest("tr") as HTMLElement;

describe("halaman Katalog", () => {
  it("menampilkan produk, peringatan stok menipis, dan laba per unit", async () => {
    show();
    expect(await screen.findByText("Katalog produk")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toMatch(
      /2 produk stok menipis: .*Valorant.*Steam/,
    );
    expect(
      within(rowOf("Steam Wallet Code IDR 120K")).getByText("Rugi"),
    ).toBeTruthy();
    expect(
      within(rowOf("86 Diamonds Mobile Legends")).getByText(
        "+Rp 3.450 (15,7%)",
      ),
    ).toBeTruthy();
  });

  it("tambah produk: margin langsung terlihat, lalu produk muncul di daftar", async () => {
    const user = userEvent.setup();
    const service = show();
    await user.click(
      await screen.findByRole("button", { name: "Tambah produk" }),
    );
    await user.type(
      screen.getByLabelText("Nama produk"),
      "Netflix Gift Card 100K",
    );
    await user.selectOptions(
      screen.getByLabelText("Kategori"),
      "digital-voucher",
    );
    await user.type(screen.getByLabelText("Modal per unit (Rp)"), "90000");
    await user.type(screen.getByLabelText("Harga jual (Rp)"), "100000");
    expect(screen.getByText("+Rp 7.500 (7,5%)")).toBeTruthy(); // 100.000 - 90.000 - fee 2.500
    await user.selectOptions(screen.getByLabelText("Tipe stok"), "limited");
    await user.clear(screen.getByLabelText("Stok awal"));
    await user.type(screen.getByLabelText("Stok awal"), "10");
    await user.click(screen.getByRole("button", { name: "Simpan produk" }));

    expect(await screen.findByText("Netflix Gift Card 100K")).toBeTruthy();
    expect((await service.load()).state.products).toHaveLength(9);
  });

  it("rekomendasi harga dari target margin, lalu dipakai ke kolom harga", async () => {
    const user = userEvent.setup();
    show();
    await user.click(
      await screen.findByRole("button", { name: "Tambah produk" }),
    );
    await user.type(screen.getByLabelText("Modal per unit (Rp)"), "80000"); // fee bawaan 2,5%, target bawaan 20%
    expect(screen.getByText("Rp 103.227")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Pakai harga ini" }));
    expect(
      (screen.getByLabelText("Harga jual (Rp)") as HTMLInputElement).value,
    ).toBe("103227");
    await user.clear(screen.getByLabelText("Target margin (%)"));
    await user.type(screen.getByLabelText("Target margin (%)"), "98"); // fee 2,5% + margin 98% >= 100%
    expect(
      (await screen.findByText(/di bawah 10\.000 bps/)).textContent,
    ).toMatch(/100%/);
  });

  it("nama produk yang sudah dipakai ditolak dengan pesan jelas", async () => {
    const user = userEvent.setup();
    show();
    await user.click(
      await screen.findByRole("button", { name: "Tambah produk" }),
    );
    await user.type(
      screen.getByLabelText("Nama produk"),
      "canva pro template pack",
    );
    await user.type(screen.getByLabelText("Modal per unit (Rp)"), "1000");
    await user.type(screen.getByLabelText("Harga jual (Rp)"), "2000");
    await user.click(screen.getByRole("button", { name: "Simpan produk" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /sudah dipakai/,
    );
  });

  it("tambah stok: wajib catatan, lalu jumlah di daftar bertambah dan riwayat tercatat", async () => {
    const user = userEvent.setup();
    const service = show();
    await user.click(
      await screen.findByRole("button", {
        name: "Tambah stok Steam Wallet Code IDR 120K",
      }),
    );
    await user.type(screen.getByLabelText("Jumlah tambahan"), "10");
    await user.click(screen.getByRole("button", { name: "Tambah stok" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /Catatan wajib/,
    );

    await user.type(screen.getByLabelText("Catatan"), "Restock supplier");
    await user.click(screen.getByRole("button", { name: "Tambah stok" }));
    expect(
      await within(rowOf("Steam Wallet Code IDR 120K")).findByText("13"),
    ).toBeTruthy();
    expect((await service.load()).state.stockAdjustments).toHaveLength(1);
  });

  it("arsipkan menyembunyikan produk; tampilkan arsip dan pulihkan mengembalikannya", async () => {
    const user = userEvent.setup();
    show();
    await user.click(
      await screen.findByRole("button", {
        name: "Arsipkan Canva Pro Template Pack",
      }),
    );
    expect(screen.queryByText("Canva Pro Template Pack")).toBeNull();

    await user.click(screen.getByLabelText("Tampilkan produk arsip"));
    expect(
      within(rowOf("Canva Pro Template Pack")).getByText("Diarsipkan"),
    ).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "Pulihkan Canva Pro Template Pack" }),
    );
    await user.click(screen.getByLabelText("Tampilkan produk arsip"));
    expect(screen.getByText("Canva Pro Template Pack")).toBeTruthy();
  });
});
