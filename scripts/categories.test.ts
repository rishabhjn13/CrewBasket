import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  extractCategoriesFromCsv,
  formatCountBadge,
  formatDisplayName,
  runCategoryExtraction,
  toSlug,
} from "./extract-categories";

const csvFromCategories = (...categories: string[]) =>
  ["name,category", ...categories.map((c, i) => `Product ${i},"${c}"`)].join(
    "\n",
  );

afterEach(() => {
  vi.restoreAllMocks();
});

describe("formatting helpers", () => {
  it.each([
    ["Dairy", "dairy", "Dairy"],
    ["Fruits&Vegetables", "fruits-and-vegetables", "Fruits & Vegetables"],
    [
      "Computers&Accessories",
      "computers-and-accessories",
      "Computers & Accessories",
    ],
    ["OfficeProducts", "office-products", "Office Products"],
    ["  --Home   Care--  ", "home-care", "--Home Care--"],
  ])(
    "formats %j into slug %j and display name %j",
    (raw, expectedId, expectedName) => {
      expect(toSlug(raw)).toBe(expectedId);
      expect(formatDisplayName(raw)).toBe(expectedName);
    },
  );

  it.each([
    [1, "1"],
    [99, "99"],
    [100, "100+"],
    [157, "150+"],
    [1234, "1230+"],
  ])("formats count %i as badge %j", (count, badge) => {
    expect(formatCountBadge(count)).toBe(badge);
  });
});

describe("extractCategoriesFromCsv", () => {
  it("extracts top-level categories, trims whitespace, and sorts by count descending", () => {
    const csv = csvFromCategories(
      "Bakery",
      "Dairy|Milk",
      "  Snacks | Chips ",
      "Dairy|Cheese|Cheddar",
      "Snacks",
      "Dairy",
    );

    expect(extractCategoriesFromCsv(csv)).toEqual([
      { id: "dairy", name: "Dairy", count: "3" },
      { id: "snacks", name: "Snacks", count: "2" },
      { id: "bakery", name: "Bakery", count: "1" },
    ]);
  });

  it("skips blank rows, orphan pipes, and CSVs without a category column", () => {
    const messyCsv = "name,category\nA,Dairy\nB,\nC,   \nD,|Orphan\n\n";
    expect(extractCategoriesFromCsv(messyCsv)).toEqual([
      { id: "dairy", name: "Dairy", count: "1" },
    ]);

    expect(extractCategoriesFromCsv("name,price\nApple,10")).toEqual([]);
    expect(extractCategoriesFromCsv("name,category")).toEqual([]);
  });

  it("caps CSV parse warnings at 5 without failing", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const badRows = Array.from({ length: 8 }, (_, i) => `Cat${i},extra`);
    const result = extractCategoriesFromCsv(
      ["category", ...badRows].join("\n"),
    );

    expect(result).toHaveLength(8);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][1]).toHaveLength(5);
  });
});

describe("runCategoryExtraction", () => {
  it("reads input CSV, creates output directory, and writes formatted JSON", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "CrewBasket-cat-"));
    const csvPath = path.join(tmpDir, "products.csv");
    const outPath = path.join(tmpDir, "nested", "categories.json");

    try {
      fs.writeFileSync(
        csvPath,
        csvFromCategories("Dairy", "Dairy", "Snacks"),
        "utf8",
      );

      const result = runCategoryExtraction(csvPath, outPath);
      const written = JSON.parse(fs.readFileSync(outPath, "utf8"));

      expect(result).toEqual([
        { id: "dairy", name: "Dairy", count: "2" },
        { id: "snacks", name: "Snacks", count: "1" },
      ]);
      expect(written).toEqual(result);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
