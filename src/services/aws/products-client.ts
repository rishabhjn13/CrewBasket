import type { ProductSchema } from '@/types/product';

export async function fetchAllProducts(): Promise<ProductSchema[]> {
  const res = await fetch("/api/products", { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to fetch products: ${res.status}`);
  }
  const data = (await res.json()) as { products?: ProductSchema[] };
  return Array.isArray(data.products) ? data.products : [];
}
