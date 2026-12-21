import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductSchema } from "@/types/basket";

const {
  collectionMock,
  docMock,
  setDocMock,
  getDocMock,
  getDocsMock,
  updateDocMock,
  deleteDocMock,
  queryMock,
  limitMock,
  whereMock,
  withConverterMock,
  productsRefMock,
} = vi.hoisted(() => {
  const docRef = { id: "doc-ref" };
  const ref = {
    withConverter: vi.fn(),
  };
  ref.withConverter.mockReturnValue(ref);

  return {
    collectionMock: vi.fn(() => ref),
    docMock: vi.fn(() => docRef),
    setDocMock: vi.fn(),
    getDocMock: vi.fn(),
    getDocsMock: vi.fn(),
    updateDocMock: vi.fn(),
    deleteDocMock: vi.fn(),
    queryMock: vi.fn((_ref, ...clauses) => ({ _clauses: clauses })),
    limitMock: vi.fn((n: number) => ({ type: "limit", n })),
    whereMock: vi.fn((field: string, op: string, value: unknown) => ({
      type: "where",
      field,
      op,
      value,
    })),
    withConverterMock: ref.withConverter,
    productsRefMock: ref,
  };
});

vi.mock("firebase/firestore", () => ({
  collection: collectionMock,
  doc: docMock,
  setDoc: setDocMock,
  getDoc: getDocMock,
  getDocs: getDocsMock,
  updateDoc: updateDocMock,
  deleteDoc: deleteDocMock,
  query: queryMock,
  limit: limitMock,
  where: whereMock,
}));

vi.mock("./firebase", () => ({
  db: { name: "mock-db" },
}));

import {
  createProduct,
  deleteProduct,
  fetchAllProducts,
  getProduct,
  getProductsLimit,
  searchProductsByName,
  updateProduct,
} from "./firestore";

const sampleProduct = {
  product_id: "prod-101",
  product_name: "Fresh Spinach",
  discounted_price: "35",
  actual_price: "45",
} as unknown as ProductSchema;

describe("firestore product service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    withConverterMock.mockReturnValue(productsRefMock);
    collectionMock.mockReturnValue(productsRefMock);
  });

  it("creates a product document by product_id", async () => {
    setDocMock.mockResolvedValueOnce(undefined);

    await createProduct(sampleProduct);

    expect(docMock).toHaveBeenCalledWith(productsRefMock, "prod-101");
    expect(setDocMock).toHaveBeenCalledWith(expect.anything(), sampleProduct);
  });

  it("returns product data when document exists and null when missing", async () => {
    getDocMock.mockResolvedValueOnce({
      exists: () => true,
      data: () => sampleProduct,
    });
    await expect(getProduct("prod-101")).resolves.toEqual(sampleProduct);

    getDocMock.mockResolvedValueOnce({
      exists: () => false,
      data: () => undefined,
    });
    await expect(getProduct("missing-id")).resolves.toBeNull();
  });

  it("updates and deletes a product by id", async () => {
    updateDocMock.mockResolvedValueOnce(undefined);
    deleteDocMock.mockResolvedValueOnce(undefined);

    await updateProduct("prod-101", {
      discounted_price: "30",
    } as Partial<ProductSchema>);
    expect(updateDocMock).toHaveBeenCalledWith(expect.anything(), {
      discounted_price: "30",
    });

    await deleteProduct("prod-101");
    expect(deleteDocMock).toHaveBeenCalledWith(expect.anything());
  });

  it("fetches limited, prefix-matched, and all products", async () => {
    getDocsMock.mockResolvedValue({
      docs: [{ data: () => sampleProduct }],
    });

    const limited = await getProductsLimit(5);
    expect(limitMock).toHaveBeenCalledWith(5);
    expect(limited).toEqual([sampleProduct]);

    const searched = await searchProductsByName("Fresh");
    expect(whereMock).toHaveBeenCalledWith("product_name", ">=", "Fresh");
    expect(whereMock).toHaveBeenCalledWith("product_name", "<=", "Fresh\uf8ff");
    expect(searched).toEqual([sampleProduct]);

    const all = await fetchAllProducts();
    expect(getDocsMock).toHaveBeenCalledWith(productsRefMock);
    expect(all).toEqual([sampleProduct]);
  });
});
