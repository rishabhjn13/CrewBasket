import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clamp,
  cn,
  discountPercent,
  formatDeliveryTime,
  formatPrice,
  getInitials,
  getPasswordStrength,
  isValidEmail,
  isValidPhone,
  maskEmail,
  PASSWORD_STRENGTH_COLOR,
  PASSWORD_STRENGTH_LABEL,
  pluralize,
  sleep,
  truncate,
  parseNumber,
  renderStars,
  getPrice,
  getRating,
  getTopCategory,
  formatCategory,
} from "./helpers";
import type { ProductSchema } from '@/types/product';
const sampleProduct: ProductSchema = {
  id: "id-1",
  product_id: "p-1",
  product_name: "Fresh Tomatoes",
  category: "FreshProduce|Vegetables|CherryTomatoes",
  discounted_price: "₹1,099",
  actual_price: "₹1,499",
  discount_percentage: "27%",
  rating: "4.4",
  rating_count: "850",
  about_product: "Farm fresh tomatoes",
  img_link: "https://example.com/tomatoes.jpg",
  product_link: "https://example.com/p/tomatoes",
  user_id: "u1",
  user_name: "Aarav",
  review_id: "r1",
  review_title: "Good",
  review_content: "Fresh and crisp",
};

describe("cn", () => {
  it("joins truthy class names and filters out falsy values", () => {
    expect(cn("btn", undefined, null, false, "btn-primary")).toBe(
      "btn btn-primary",
    );
    expect(cn()).toBe("");
  });
});

describe("formatPrice", () => {
  it("formats numbers using Indian Rupee formatting", () => {
    expect(formatPrice(499)).toBe("₹499");
    expect(formatPrice(125000)).toBe("₹1,25,000");
  });
});

describe("discountPercent", () => {
  it("calculates rounded percentage discount", () => {
    expect(discountPercent(200, 150)).toBe(25);
    expect(discountPercent(100, 66)).toBe(34);
  });
});
describe("parseNumber", () => {
  it("extracts numbers from formatted strings and numbers, returning NaN when none exist", () => {
    expect(parseNumber("₹1,099")).toBe(1099);
    expect(parseNumber("4.2")).toBe(4.2);
    expect(parseNumber("64%")).toBe(64);
    expect(parseNumber(250)).toBe(250);
    expect(parseNumber(null)).toBeNaN();
    expect(parseNumber(undefined)).toBeNaN();
    expect(parseNumber("")).toBeNaN();
    expect(parseNumber("no digits")).toBeNaN();
  });
});

describe("renderStars", () => {
  it("renders full, half, and empty stars for ratings", () => {
    expect(renderStars(5)).toBe("★★★★★");
    expect(renderStars(0)).toBe("☆☆☆☆☆");
    expect(renderStars(4.5)).toBe("★★★★½");
    expect(renderStars(3.2)).toBe("★★★☆☆");
  });
});
describe("getPrice", () => {
  it("parses discounted_price into a numeric value", () => {
    expect(getPrice(sampleProduct)).toBe(1099);
    expect(getPrice({ ...sampleProduct, discounted_price: "N/A" })).toBeNaN();
  });
});

describe("getRating", () => {
  it("returns parsed rating or 0 when missing or unparsable", () => {
    expect(getRating(sampleProduct)).toBe(4.4);
    expect(getRating({ ...sampleProduct, rating: "Not rated" })).toBe(0);
    expect(getRating({ ...sampleProduct, rating: "" })).toBe(0);
  });
});

describe("getTopCategory", () => {
  it("extracts and trims the first pipe-delimited category segment", () => {
    expect(getTopCategory("Computers&Accessories|Cables|USBCables")).toBe(
      "Computers&Accessories",
    );
    expect(getTopCategory("  Produce | Vegetables ")).toBe("Produce");
    expect(getTopCategory("")).toBe("");
  });
});

describe("formatCategory", () => {
  it("inserts spaces in camelCase and pads ampersands", () => {
    expect(formatCategory("Computers&Accessories")).toBe(
      "Computers & Accessories",
    );
    expect(formatCategory("HomeImprovement")).toBe("Home Improvement");
    expect(formatCategory("USBCables")).toBe("USBCables");
  });
});

describe("clamp", () => {
  it("clamps values within [min, max]", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(20, 0, 10)).toBe(10);
  });
});

describe("pluralize", () => {
  it("uses singular for count 1 and default or custom plural otherwise", () => {
    expect(pluralize(1, "item")).toBe("1 item");
    expect(pluralize(0, "item")).toBe("0 items");
    expect(pluralize(3, "item")).toBe("3 items");
    expect(pluralize(2, "box", "boxes")).toBe("2 boxes");
  });
});

describe("truncate", () => {
  it("returns original string when within maxLength and truncates with ellipsis otherwise", () => {
    expect(truncate("Fresh veggies", 20)).toBe("Fresh veggies");
    expect(truncate("Fresh organic veggies", 12)).toBe("Fresh organi…");
    expect(truncate("Hello world", 6)).toBe("Hello…");
  });
});

describe("formatDeliveryTime", () => {
  it("formats minutes under an hour and hours/minutes above", () => {
    expect(formatDeliveryTime(25)).toBe("25 min");
    expect(formatDeliveryTime(60)).toBe("1h");
    expect(formatDeliveryTime(95)).toBe("1h 35m");
  });
});

describe("getInitials", () => {
  it("extracts up to two uppercase initials from a name", () => {
    expect(getInitials("Rahul Sharma")).toBe("RS");
    expect(getInitials("Rishabh Kumar Jain")).toBe("RK");
    expect(getInitials("Aarav")).toBe("A");
  });
});

describe("isValidEmail", () => {
  it("validates email syntax after trimming whitespace", () => {
    expect(isValidEmail("  user@example.com  ")).toBe(true);
    expect(isValidEmail("invalid-email")).toBe(false);
    expect(isValidEmail("user@domain")).toBe(false);
  });
});

describe("isValidPhone", () => {
  it("validates 10-digit Indian mobile numbers starting with 6-9", () => {
    expect(isValidPhone("9876543210")).toBe(true);
    expect(isValidPhone("98765 43210")).toBe(true);
    expect(isValidPhone("5876543210")).toBe(false);
    expect(isValidPhone("98765")).toBe(false);
  });
});

describe("getPasswordStrength & strength maps", () => {
  it("scores password strength from 0 to 3 and matches labels/colors", () => {
    expect(getPasswordStrength("")).toBe(0);
    expect(PASSWORD_STRENGTH_LABEL[0]).toBe("");
    expect(PASSWORD_STRENGTH_COLOR[0]).toBe("transparent");

    expect(getPasswordStrength("abc")).toBe(0);
    expect(getPasswordStrength("abcdefgh")).toBe(1);
    expect(PASSWORD_STRENGTH_LABEL[1]).toBe("Weak");
    expect(PASSWORD_STRENGTH_COLOR[1]).toBe("#E8820C");

    expect(getPasswordStrength("Password1")).toBe(2);
    expect(PASSWORD_STRENGTH_LABEL[2]).toBe("Fair");
    expect(PASSWORD_STRENGTH_COLOR[2]).toBe("#F5C842");

    expect(getPasswordStrength("Password1!")).toBe(3);
    expect(PASSWORD_STRENGTH_LABEL[3]).toBe("Strong");
    expect(PASSWORD_STRENGTH_COLOR[3]).toBe("#00A877");
  });
});

describe("maskEmail", () => {
  it("masks local part while preserving first char and domain", () => {
    expect(maskEmail("rishabh@gmail.com")).toBe("r******@gmail.com");
    expect(maskEmail("a@gmail.com")).toBe("a**@gmail.com");
    expect(maskEmail("not-an-email")).toBe("not-an-email");
  });
});

describe("sleep", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("resolves after the specified delay", async () => {
    let resolved = false;
    const promise = sleep(500).then(() => {
      resolved = true;
    });

    await vi.advanceTimersByTimeAsync(499);
    expect(resolved).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await promise;
    expect(resolved).toBe(true);
  });
});
