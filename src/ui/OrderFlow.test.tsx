// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { FakeStorage } from "../data/fakeStorage";
import { createLocalRepository } from "../data/repository";
import { HubProvider } from "../state/HubProvider";
import { createHubService, type Env } from "../state/hubService";
import { OrderDrawer } from "./OrderDrawer";

// jsdom belum mengimplementasikan showModal/close pada <dialog>.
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
    now: () => new Date("2026-12-16T03:00:00.000Z"),
    newId: () => `t-${++n}`,
  };
  return createHubService(createLocalRepository(new FakeStorage()), env);
};
const open = async (
  service: ReturnType<typeof makeService>,
  pick: (s: Awaited<ReturnType<typeof service.load>>["state"]) => string,
) => {
  const id = pick((await service.load()).state);
  render(
    <HubProvider service={service}>
      <OrderDrawer orderId={id} onClose={() => undefined} />
    </HubProvider>,
  );
};

describe("alur di drawer detail", () => {
  it("pending → diproses → selesai, dengan validasi bukti pemrosesan", async () => {
    const user = userEvent.setup();
    await open(
      makeService(),
      (s) => s.orders.find((o) => o.status === "pending")!.id,
    );

    await user.click(
      await screen.findByRole("button", { name: "Proses pesanan" }),
    );
    expect(await screen.findByText("Diproses")).toBeTruthy();

    await user.click(
      screen.getByRole("button", { name: "Selesaikan pesanan" }),
    );
    await user.type(screen.getByLabelText("Bukti pemrosesan"), "AB");
    await user.click(screen.getByRole("button", { name: "Tandai selesai" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /Bukti pemrosesan wajib/,
    );

    await user.clear(screen.getByLabelText("Bukti pemrosesan"));
    await user.type(screen.getByLabelText("Bukti pemrosesan"), "SUP-777");
    await user.click(screen.getByRole("button", { name: "Tandai selesai" }));
    expect(await screen.findByText("Selesai")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Refund pesanan" })).toBeTruthy();
  });

  it("refund melebihi sisa ditolak; isi sisa penuh berhasil dan menjadi status akhir", async () => {
    const user = userEvent.setup();
    await open(
      makeService(),
      (s) =>
        s.orders.find(
          (o) => o.status === "completed" && o.refunds.length === 0,
        )!.id,
    );

    await user.click(
      await screen.findByRole("button", { name: "Refund pesanan" }),
    );
    await user.type(screen.getByLabelText("Nominal refund"), "99999999");
    await user.type(screen.getByLabelText("Alasan refund"), "Tes refund");
    await user.click(screen.getByRole("button", { name: "Konfirmasi refund" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /melebihi sisa/,
    );

    await user.click(screen.getByRole("button", { name: "Isi sisa penuh" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi refund" }));
    expect(
      await screen.findByText("Status akhir: tidak ada aksi lagi."),
    ).toBeTruthy();
    expect(screen.getByText("Refund")).toBeTruthy(); // badge status
  });
});
