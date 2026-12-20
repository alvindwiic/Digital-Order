// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { FakeStorage } from "../data/fakeStorage";
import { createLocalRepository } from "../data/repository";
import { HubProvider } from "../state/HubProvider";
import { createHubService, type Env } from "../state/hubService";
import { NewOrderDialog } from "./NewOrderDialog";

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

// Jam sungguhan (dialog memakai new Date() untuk detektor ganda), id berurutan.
const makeService = () => {
  let n = 0;
  const env: Env = { now: () => new Date(), newId: () => `n-${++n}` };
  return createHubService(createLocalRepository(new FakeStorage()), env);
};
const show = (service: ReturnType<typeof makeService>, onCreated = vi.fn()) => {
  render(
    <HubProvider service={service}>
      <NewOrderDialog onClose={() => undefined} onCreated={onCreated} />
    </HubProvider>,
  );
  return onCreated;
};

describe("form Buat pesanan", () => {
  it("pratinjau margin langsung, lalu pesanan tersimpan", async () => {
    const user = userEvent.setup();
    const service = makeService();
    const onCreated = show(service);
    const before = (await service.load()).state.orders.length;

    await user.selectOptions(await screen.findByLabelText("Produk"), "p6"); // SaaS UI Kit: 249.000, modal 25.000
    await user.clear(screen.getByLabelText("Kuantitas"));
    await user.type(screen.getByLabelText("Kuantitas"), "2");
    expect(screen.getByText("Rp 498.000")).toBeTruthy(); // omzet kotor 2 x 249.000
    expect(screen.getByText(/^\+Rp 4\d\d\.\d{3} \(/)).toBeTruthy(); // laba positif

    await user.type(screen.getByLabelText("Kontak pembeli"), "baru@mail.com");
    await user.click(screen.getByRole("button", { name: "Buat pesanan" }));

    expect(onCreated).toHaveBeenCalledOnce();
    expect((await service.load()).state.orders).toHaveLength(before + 1);
  });

  it("produk rugi diberi peringatan; game top-up wajib akun tujuan", async () => {
    const user = userEvent.setup();
    show(makeService());
    await user.selectOptions(await screen.findByLabelText("Produk"), "p4"); // Steam: dijual di bawah modal
    expect(screen.getByText(/Transaksi ini rugi/)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText("Produk"), "p1"); // game top-up
    await user.type(screen.getByLabelText("Kontak pembeli"), "x@mail.com");
    await user.click(screen.getByRole("button", { name: "Buat pesanan" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /Akun tujuan wajib/,
    );
  });

  it("pesanan ganda: diperingatkan dulu, tercatat di audit bila operator tetap membuat", async () => {
    const user = userEvent.setup();
    const service = makeService();
    const fill = async () => {
      await user.selectOptions(await screen.findByLabelText("Produk"), "p6");
      await user.type(screen.getByLabelText("Kontak pembeli"), "sama@mail.com");
    };
    show(service);
    await fill();
    await user.click(screen.getByRole("button", { name: "Buat pesanan" }));
    cleanup();

    show(service);
    await fill();
    await user.click(screen.getByRole("button", { name: "Buat pesanan" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /Pesanan serupa \(INV-\d{8}-0001\)/,
    );
    expect(
      (await service.load()).state.orders.filter(
        (o) => o.buyerContact === "sama@mail.com",
      ),
    ).toHaveLength(1); // belum dibuat

    await user.click(
      screen.getByRole("button", { name: "Tetap buat pesanan" }),
    );
    const { state } = await service.load();
    expect(
      state.orders.filter((o) => o.buyerContact === "sama@mail.com"),
    ).toHaveLength(2);
    expect(state.audit.at(-1)?.note).toMatch(/meski mirip INV-\d{8}-0001/);
  });
});
