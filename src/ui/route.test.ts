import { describe, expect, it } from "vitest";
import { parseRoute } from "./useRoute";

describe("parseRoute", () => {
  it("mengenali katalog; selain itu halaman pesanan", () => {
    expect(parseRoute("#/katalog")).toBe("katalog");
    expect(parseRoute("#katalog")).toBe("katalog");
    expect(parseRoute("#/simulasi")).toBe("simulasi");
    expect(parseRoute("")).toBe("pesanan");
    expect(parseRoute("#/pesanan")).toBe("pesanan");
    expect(parseRoute("#/tidak-ada")).toBe("pesanan");
  });
});
