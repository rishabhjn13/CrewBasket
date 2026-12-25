import { afterEach, describe, expect, it, vi } from "vitest";
import type { Address } from "@/types/address";
import { fmtCard, fmtExpiry, inr, makeOrderId, streetLine } from "./checkout";

const baseAddress: Address = {
  id: "addr-1",
  type: "Home",
  name: "Aarav Sharma",
  phone: "9876543210",
  addressLine1: "Flat 4, Lake View",
  addressLine2: "Sector 12",
  landmark: "Near Park",
  city: "New Delhi",
  state: "Delhi",
  pincode: "110001",
  isDefault: true,
};

describe("inr", () => {
  it("formats numbers using Indian Rupee formatting with up to 2 decimals", () => {
    expect(inr(499)).toBe("₹499");
    expect(inr(125000)).toBe("₹1,25,000");
    expect(inr(199.5)).toBe("₹199.5");
    expect(inr(99.999)).toBe("₹100");
  });
});

describe("fmtCard", () => {
  it("strips non-digits, caps at 16 digits, and groups into blocks of 4", () => {
    expect(fmtCard("4111222233334444")).toBe("4111 2222 3333 4444");
    expect(fmtCard("4111-2222-3333-4444-9999")).toBe("4111 2222 3333 4444");
    expect(fmtCard("12345")).toBe("1234 5");
    expect(fmtCard("abc")).toBe("");
  });
});

describe("fmtExpiry", () => {
  it("formats MM/YY and caps input at 4 digits", () => {
    expect(fmtExpiry("08")).toBe("08");
    expect(fmtExpiry("0829")).toBe("08/29");
    expect(fmtExpiry("08/2999")).toBe("08/29");
    expect(fmtExpiry("12a34")).toBe("12/34");
  });
});

describe("makeOrderId", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("generates an ORD- prefixed 8-digit order id", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    expect(makeOrderId()).toBe("ORD-55000000");
  });
});

describe("streetLine", () => {
  it("joins addressLine1 and optional addressLine2 with a comma", () => {
    expect(streetLine(baseAddress)).toBe("Flat 4, Lake View, Sector 12");
    expect(streetLine({ ...baseAddress, addressLine2: undefined })).toBe(
      "Flat 4, Lake View",
    );
    expect(streetLine({ ...baseAddress, addressLine2: "" })).toBe(
      "Flat 4, Lake View",
    );
  });
});
