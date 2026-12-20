// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSeed } from "../data/seed";
import { copyText } from "./clipboard";
import { ExportButtons } from "./ExportButtons";
import { QuickReplyPanel } from "./QuickReplyPanel";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const orders = createSeed().orders;

describe("ExportButtons", () => {
  it("CSV dan JSON memanggil pengunduh dengan nama, tipe, dan isi yang benar", async () => {
    const user = userEvent.setup();
    const download = vi.fn();
    render(<ExportButtons rows={orders.slice(0, 3)} download={download} />);
    expect(screen.getByText("3 pesanan sesuai filter")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Ekspor CSV" }));
    const [csvName, csvMime, csv] = download.mock.calls[0] as [
      string,
      string,
      string,
    ];
    expect(csvName).toMatch(/^pesanan-\d{8}-\d{4}\.csv$/);
    expect(csvMime).toBe("text/csv");
    expect(csv.trimEnd().split("\r\n")).toHaveLength(4);

    await user.click(screen.getByRole("button", { name: "Ekspor JSON" }));
    const [jsonName, jsonMime, json] = download.mock.calls[1] as [
      string,
      string,
      string,
    ];
    expect(jsonName).toMatch(/\.json$/);
    expect(jsonMime).toBe("application/json");
    expect(JSON.parse(json)).toHaveLength(3);
  });
  it("dinonaktifkan bila tidak ada pesanan", () => {
    render(<ExportButtons rows={[]} download={vi.fn()} />);
    expect(
      (screen.getByRole("button", { name: "Ekspor CSV" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});

describe("QuickReplyPanel", () => {
  const order = orders.find(
    (o) => o.status === "completed" && o.refunds.length > 0,
  )!;

  it("menyalin teks yang tampil dan memberi tahu hasilnya", async () => {
    const user = userEvent.setup();
    const copy = vi.fn().mockResolvedValue(true);
    render(<QuickReplyPanel order={order} copy={copy} />);
    await user.click(
      screen.getByRole("button", { name: "Salin Konfirmasi pesanan selesai" }),
    );
    expect(copy).toHaveBeenCalledWith(
      expect.stringContaining(order.invoiceCode),
    );
    expect(await screen.findByText("Tersalin")).toBeTruthy();
  });
  it("gagal menyalin → pesan agar menyalin manual", async () => {
    const user = userEvent.setup();
    render(
      <QuickReplyPanel order={order} copy={() => Promise.resolve(false)} />,
    );
    await user.click(
      screen.getByRole("button", { name: "Salin Refund sebagian" }),
    );
    expect(await screen.findByText(/salin manual/)).toBeTruthy();
  });
});

describe("copyText", () => {
  it("memakai navigator.clipboard bila tersedia", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    expect(await copyText("halo")).toBe(true);
    expect(writeText).toHaveBeenCalledWith("halo");
  });
  it("API clipboard ditolak atau tidak ada → cara cadangan execCommand", async () => {
    const execCommand = vi.fn(() => true);
    Object.assign(document, { execCommand });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("ditolak")) },
      configurable: true,
    });
    expect(await copyText("halo")).toBe(true);
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    expect(await copyText("halo")).toBe(true);
    expect(execCommand).toHaveBeenCalledTimes(2);
    expect(document.querySelector("textarea")).toBeNull(); // textarea sementara dibersihkan
  });
});
