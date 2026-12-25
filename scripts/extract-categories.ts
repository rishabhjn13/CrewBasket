import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import Papa from "papaparse";

export interface ProductRow {
  category?: string;
}

export interface GeneratedCategory {
  id: string;
  name: string;
  count: string;
}

const DEFAULT_CSV_PATH = path.resolve(process.cwd(), "data/products.csv");
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "data/categories.json");

export function toSlug(raw: string): string {
  return raw
    .replace(/&/g, " and ")
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatDisplayName(raw: string): string {
  return raw
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/&/g, " & ")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatCountBadge(count: number): string {
  if (count >= 100) {
    const rounded = Math.floor(count / 10) * 10;
    return `${rounded}+`;
  }
  return `${count}`;
}

export function extractCategoriesFromCsv(
  csvContent: string,
): GeneratedCategory[] {
  const parsed = Papa.parse<ProductRow>(csvContent, {
    header: true,
    skipEmptyLines: true,
  });

  if (parsed.errors.length > 0) {
    console.warn("CSV parse warnings:", parsed.errors.slice(0, 5));
  }

  const counts = new Map<string, number>();

  for (const row of parsed.data) {
    const rawCategory = row.category?.trim();
    if (!rawCategory) continue;

    const topLevel = rawCategory.split("|")[0]?.trim();
    if (!topLevel) continue;

    counts.set(topLevel, (counts.get(topLevel) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([rawKey, total]) => ({
      id: toSlug(rawKey),
      name: formatDisplayName(rawKey),
      count: formatCountBadge(total),
    }));
}

export function runCategoryExtraction(
  csvPath = DEFAULT_CSV_PATH,
  outputPath = DEFAULT_OUTPUT_PATH,
): GeneratedCategory[] {
  const csvContent = fs.readFileSync(csvPath, "utf8");
  const categories = extractCategoriesFromCsv(csvContent);

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(
    outputPath,
    `${JSON.stringify(categories, null, 2)}\n`,
    "utf8",
  );
  console.log(`Wrote ${categories.length} categories to ${outputPath}`);

  return categories;
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  runCategoryExtraction();
}
