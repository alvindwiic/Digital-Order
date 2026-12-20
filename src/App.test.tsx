// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "./App";

beforeEach(() => {
  window.localStorage.clear();
  window.location.hash = "";
});
afterEach(cleanup);

describe("App", () => {
  it("tautan lompat memindahkan fokus ke konten tanpa mengubah rute", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Semua (40)");
    await user.click(
      screen.getByRole("link", { name: "Lewati ke konten utama" }),
    );
    expect(document.activeElement).toBe(screen.getByRole("main"));
    expect(window.location.hash).toBe("");
    expect(screen.getByRole("heading", { name: "Pesanan" })).toBeTruthy();
  });

  it("membuka halaman Pesanan, berpindah ke Katalog lewat navigasi, dan kembali", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByText("Semua (40)")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Pesanan" })
        .getAttribute("aria-current"),
    ).toBe("page");

    await user.click(screen.getByRole("link", { name: "Katalog" }));
    expect(await screen.findByText("Katalog produk")).toBeTruthy();
    expect(document.title).toBe("Katalog | Digital Order & Inventory Hub");
    expect(document.activeElement).toBe(screen.getByRole("main")); // fokus pindah ke konten saat ganti halaman
    expect(
      screen
        .getByRole("link", { name: "Katalog" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(screen.queryByText("Semua (40)")).toBeNull();

    await user.click(screen.getByRole("link", { name: "Simulasi harga" }));
    expect(await screen.findByText("Simulasi harga massal")).toBeTruthy();

    await user.click(screen.getByRole("link", { name: "Pesanan" }));
    expect(await screen.findByText("Semua (40)")).toBeTruthy();
  });
});
