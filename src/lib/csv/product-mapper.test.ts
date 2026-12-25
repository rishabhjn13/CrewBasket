import { describe, expect, it } from "vitest";
import { clean, toProductDoc } from "./product-mapper";

describe("clean", () => {
  it("trims whitespace and converts null/undefined to empty string", () => {
    expect(clean("  Fresh Spinach  ")).toBe("Fresh Spinach");
    expect(clean(null)).toBe("");
    expect(clean(undefined)).toBe("");
    expect(clean(120)).toBe("120");
  });
});

describe("toProductDoc", () => {
  it("returns null when product_id is missing or blank", () => {
    expect(toProductDoc({ name: "Tomato" })).toBeNull();
    expect(toProductDoc({ product_id: "   ", name: "Tomato" })).toBeNull();
  });

  it("normalizes product_id, sets id, and trims extra columns", () => {
    const doc = toProductDoc({
      " product_id ": " veg-101 ",
      " name ": " Organic Potato ",
      " ": "ignored-empty-header",
    });

    expect(doc).toEqual({
      product_id: "veg-101",
      id: "veg-101",
      name: "Organic Potato",
    });
  });
});
