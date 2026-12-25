import { describe, expect, it } from "vitest";
import {
  DEFAULT_COUNTRY,
  OTHER_DIAL,
  PHONE_COUNTRIES,
  formatPhone,
  joinPhone,
  normalizeNational,
  splitPhone,
  validatePhone,
} from "./profile";

describe("PHONE_COUNTRIES", () => {
  it("defaults to India", () => {
    expect(DEFAULT_COUNTRY.iso).toBe("IN");
    expect(DEFAULT_COUNTRY.dial).toBe("+91");
  });

  it("has unique dial codes and none that starts another one", () => {
    const dials = PHONE_COUNTRIES.map((c) => c.dial);
    expect(new Set(dials).size).toBe(dials.length);

    for (const a of dials) {
      for (const b of dials) {
        if (a !== b) expect(b.startsWith(a)).toBe(false);
      }
    }
  });
});

describe("normalizeNational", () => {
  it("removes a repeated India country code", () => {
    expect(normalizeNational("+91", "919876543210")).toBe("9876543210");
  });

  it("keeps a 10 digit India number that happens to start with 91", () => {
    expect(normalizeNational("+91", "9123456789")).toBe("9123456789");
  });

  it("removes trunk zeros", () => {
    expect(normalizeNational("+91", "09876543210")).toBe("9876543210");
    expect(normalizeNational("+44", "07400123456")).toBe("7400123456");
  });

  it("keeps zeros for +1", () => {
    expect(normalizeNational("+1", "0123")).toBe("0123");
  });

  it("cuts the number to the longest length the country allows", () => {
    expect(normalizeNational("+91", "987654321099")).toBe("9876543210");
    expect(normalizeNational("+65", "123456789")).toBe("12345678");
  });

  it("allows up to 15 digits for unknown countries", () => {
    expect(normalizeNational(OTHER_DIAL, "1".repeat(20))).toHaveLength(15);
  });
});

describe("splitPhone", () => {
  it("returns India and an empty number for an empty value", () => {
    expect(splitPhone("")).toEqual({ dial: "+91", national: "" });
    expect(splitPhone("   ")).toEqual({ dial: "+91", national: "" });
  });

  it.each([
    ["+919876543210", "+91", "9876543210"],
    ["+91 98765 43210", "+91", "9876543210"],
    ["+91-98765-43210", "+91", "9876543210"],
    ["+14155552671", "+1", "4155552671"],
    ["+447400123456", "+44", "7400123456"],
    ["+971501234567", "+971", "501234567"],
    ["00919876543210", "+91", "9876543210"],
  ])("splits %s", (value, dial, national) => {
    expect(splitPhone(value)).toEqual({ dial, national });
  });

  it("treats a number without a country code as Indian (older records)", () => {
    expect(splitPhone("9876543210")).toEqual({
      dial: "+91",
      national: "9876543210",
    });
    expect(splitPhone("98765 43210")).toEqual({
      dial: "+91",
      national: "9876543210",
    });
    expect(splitPhone("919876543210")).toEqual({
      dial: "+91",
      national: "9876543210",
    });
    expect(splitPhone("09876543210")).toEqual({
      dial: "+91",
      national: "9876543210",
    });
  });

  it("falls back to 'other' for a country that is not in the list", () => {
    expect(splitPhone("+5511912345678")).toEqual({
      dial: OTHER_DIAL,
      national: "5511912345678",
    });
  });
});

describe("joinPhone", () => {
  it("joins dial code and digits without spaces", () => {
    expect(joinPhone("+91", "9876543210")).toBe("+919876543210");
    expect(joinPhone("+1", "415 555 2671")).toBe("+14155552671");
  });

  it("returns an empty string when there are no digits", () => {
    expect(joinPhone("+91", "")).toBe("");
    expect(joinPhone("+91", "abc")).toBe("");
    expect(joinPhone(OTHER_DIAL, "")).toBe("");
  });

  it("adds the plus sign for 'other' numbers", () => {
    expect(joinPhone(OTHER_DIAL, "5511912345678")).toBe("+5511912345678");
  });

  it("round-trips with splitPhone", () => {
    for (const country of PHONE_COUNTRIES) {
      const national = "6".repeat(country.max);
      const joined = joinPhone(country.dial, national);
      expect(splitPhone(joined)).toEqual({ dial: country.dial, national });
    }
  });
});

describe("formatPhone", () => {
  it("shows dial code and number separated by a space", () => {
    expect(formatPhone("+919876543210")).toBe("+91 9876543210");
    expect(formatPhone("+5511912345678")).toBe("+5511912345678");
  });

  it("returns an empty string for an empty value", () => {
    expect(formatPhone("")).toBe("");
  });
});

describe("validatePhone", () => {
  it("accepts an empty phone number (it is optional)", () => {
    expect(validatePhone("")).toBe("");
    expect(validatePhone("  ")).toBe("");
  });

  it("accepts valid Indian mobile numbers", () => {
    expect(validatePhone("+919876543210")).toBe("");
    expect(validatePhone("+916000000000")).toBe("");
    expect(validatePhone("9876543210")).toBe("");
  });

  it.each(["+915876543210", "+91987654321", "+9198765432"])(
    "rejects the Indian number %s",
    (value) => {
      expect(validatePhone(value)).toMatch(/10-digit Indian mobile number/);
    },
  );

  it("checks the length for other countries", () => {
    expect(validatePhone("+14155552671")).toBe("");
    expect(validatePhone("+1415555267")).toMatch(
      /USA \/ Canada number \(10 digits after \+1\)/,
    );
    expect(validatePhone("+447400123456")).toBe("");
    expect(validatePhone("+4474001")).toMatch(
      /UK number \(9-10 digits after \+44\)/,
    );
  });

  it("rejects a US number whose area code starts with 0 or 1", () => {
    expect(validatePhone("+10155552671")).not.toBe("");
  });

  it("accepts an unlisted country when the length is plausible", () => {
    expect(validatePhone("+5511912345678")).toBe("");
  });

  it("rejects an unlisted country when the length is not plausible", () => {
    expect(validatePhone("+5511")).toMatch(/full number with country code/);
  });
});
