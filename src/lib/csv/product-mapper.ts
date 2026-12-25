import type { ProductSchema } from "@/types/product";

export type ProductDoc = ProductSchema & Record<string, string>;

export const clean = (value: unknown) =>
  value === undefined || value === null ? "" : String(value).trim();

export function toProductDoc(row: Record<string, string>): ProductDoc | null {
  const entries = Object.entries(row)
    .filter(([column]) => column.trim() !== "")
    .map(([column, value]) => [column.trim(), clean(value)] as const);

  const fields = Object.fromEntries(entries);
  const productId = fields.product_id ?? "";
  if (!productId) return null;

  return { ...fields, id: productId, product_id: productId } as ProductDoc;
}
