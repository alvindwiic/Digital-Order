// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { FakeStorage } from "../data/fakeStorage";
import { createLocalRepository } from "../data/repository";
import { HubProvider } from "../state/HubProvider";
import { createHubService, type Env } from "../state/hubService";
import { SimulationPage } from "./SimulationPage";

afterEach(cleanup);

const show = () => {
  let n = 0;
  const env: Env = {
    now: () => new Date("2026-12-17T03:00:00.000Z"),
    newId: () => `s-${++n}`,
  };
  const service = createHubService(
    createLocalRepository(new FakeStorage()),
    env,
  );
  render(
    <HubProvider service={service}>
      <SimulationPage />
    </HubProvider>,
  );
  return service;
};
const rowOf = (name: string) =>
  screen.getByText(name).closest("tr") as HTMLElement;
const fill = async (
  user: ReturnType<typeof userEvent.setup>,
  category: string,
  value: string,
) => {
  await user.selectOptions(await screen.findByLabelText("Kategori"), category);
  await user.type(screen.getByLabelText("Nilai perubahan"), value);
};
const productCost = async (service: ReturnType<typeof show>, id: string) =>
  (await service.load()).state.products.find((p) => p.id === id)?.baseCost;

describe("halaman Simulasi harga massal", () => {
  it("pratinjau: modal game top-up naik 18% menandai produk yang menjadi rugi", async () => {
    const user = userEvent.setup();
    show();
    expect(await screen.findByText(/Isi nilai perubahan/)).toBeTruthy();
    await fill(user, "game-topup", "18");

    expect(
      await screen.findByText("3 produk berubah, 2 menjadi rugi"),
    ).toBeTruthy();
    expect(
      within(rowOf("86 Diamonds Mobile Legends")).getByText(
        "Rp 18.000 → Rp 21.240",
      ),
    ).toBeTruthy();
    expect(
      within(rowOf("86 Diamonds Mobile Legends")).getByText(
        "+Rp 3.450 → +Rp 210",
      ),
    ).toBeTruthy();
    expect(
      within(rowOf("Weekly Diamond Pass MLBB")).getByText("Jadi rugi"),
    ).toBeTruthy();
    expect(
      within(rowOf("Valorant 1125 Points")).getByText("Jadi rugi"),
    ).toBeTruthy();
    expect(
      within(rowOf("86 Diamonds Mobile Legends")).queryByText("Jadi rugi"),
    ).toBeNull();
  });

  it("terapkan mengubah katalog, lalu urungkan mengembalikannya", async () => {
    const user = userEvent.setup();
    const service = show();
    await fill(user, "game-topup", "18");
    await user.click(
      await screen.findByRole("button", { name: "Terapkan perubahan" }),
    );

    expect(
      (await screen.findByRole("status", { name: "" })).textContent,
    ).toMatch(/diterapkan ke 3 produk. Pesanan lama tidak berubah/);
    expect(await productCost(service, "p2")).toBe(28910);
    expect(
      screen.getByText(
        /Perubahan terakhir: Modal \+18% pada Game top-up, 3 produk/,
      ),
    ).toBeTruthy();

    await user.click(
      screen.getByRole("button", { name: "Urungkan perubahan terakhir" }),
    );
    expect(await productCost(service, "p2")).toBe(24500);
    expect(
      await screen.findByText("Perubahan terakhir diurungkan."),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Urungkan perubahan terakhir" }),
    ).toBeNull();
  });

  it("hasil negatif tidak bisa diterapkan; nilai 0 juga tidak", async () => {
    const user = userEvent.setup();
    const service = show();
    await user.selectOptions(await screen.findByLabelText("Cara"), "nominal");
    await fill(user, "game-topup", "-20000");

    expect(
      await screen.findByText(
        /hasilnya negatif sehingga tidak bisa diterapkan/,
      ),
    ).toBeTruthy();
    expect(
      within(rowOf("86 Diamonds Mobile Legends")).getByText("Hasil negatif"),
    ).toBeTruthy();
    expect(
      (
        screen.getByRole("button", {
          name: "Terapkan perubahan",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    await user.clear(screen.getByLabelText("Nilai perubahan"));
    await user.type(screen.getByLabelText("Nilai perubahan"), "0");
    expect(
      (
        screen.getByRole("button", {
          name: "Terapkan perubahan",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(await productCost(service, "p1")).toBe(18000);
  });
});
