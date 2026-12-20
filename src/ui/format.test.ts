import { describe, expect, it } from "vitest";
import {
  bpsToText,
  formatPercent,
  formatRupiah,
  formatSigned,
  formatWib,
  parsePercentBps,
  parseRupiah,
  parseSignedPercentBps,
  parseSignedRupiah,
} from "./format";

describe("format", () => {
  it("rupiah", () => {
    expect(formatRupiah(125000)).toBe("Rp 125.000");
    expect(formatRupiah(-4950)).toBe("-Rp 4.950");
  });
  it("persen", () => {
    expect(formatPercent(0.175)).toBe("17,5%");
    expect(formatPercent(-0.203)).toBe("-20,3%");
  });
  it("waktu WIB", () => {
    expect(formatWib("2026-12-15T07:32:00.000Z")).toBe(
      "15 Des 2026, 14:32 WIB",
    );
    expect(formatWib("2026-12-15T17:05:00.000Z")).toBe(
      "16 Des 2026, 00:05 WIB",
    );
  });
  it("formatSigned memberi tanda +/-", () => {
    expect(formatSigned(3450)).toBe("+Rp 3.450");
    expect(formatSigned(-4950)).toBe("-Rp 4.950");
    expect(formatSigned(0)).toBe("Rp 0");
  });
  it("parsePercentBps dan bpsToText saling berpasangan", () => {
    expect(parsePercentBps("2,5")).toBe(250);
    expect(parsePercentBps("2.5%")).toBe(250);
    expect(parsePercentBps("20")).toBe(2000);
    expect(parsePercentBps("7,25")).toBe(725);
    expect(parsePercentBps("abc")).toBeNaN();
    expect(parsePercentBps("2,555")).toBeNaN();
    expect(bpsToText(250)).toBe("2,5");
    expect(bpsToText(1000)).toBe("10");
    expect(bpsToText(725)).toBe("7,25");
  });
  it("parse bertanda untuk simulasi harga", () => {
    expect(parseSignedPercentBps("18")).toBe(1800);
    expect(parseSignedPercentBps("+2,5")).toBe(250);
    expect(parseSignedPercentBps("-5")).toBe(-500);
    expect(parseSignedPercentBps("-0")).toBe(0);
    expect(parseSignedPercentBps("")).toBeNaN();
    expect(parseSignedRupiah("-1.000")).toBe(-1000);
    expect(parseSignedRupiah("+Rp 2.000")).toBe(2000);
    expect(parseSignedRupiah("abc")).toBeNaN();
  });
  it("parseRupiah mengambil angka bulat positif saja", () => {
    expect(parseRupiah("Rp 1.500.000")).toBe(1500000);
    expect(parseRupiah("29000")).toBe(29000);
    expect(parseRupiah("-5000")).toBeNaN();
    expect(parseRupiah("10.5")).toBeNaN();
    expect(parseRupiah("")).toBeNaN();
  });
});
