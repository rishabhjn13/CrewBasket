import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BasketItem } from "@/types/basket";

const { docMock, getDocMock, setDocMock } = vi.hoisted(() => ({
  docMock: vi.fn(() => "mock-basket-doc-ref"),
  getDocMock: vi.fn(),
  setDocMock: vi.fn(),
}));

vi.mock("firebase/firestore", () => ({
  doc: docMock,
  getDoc: getDocMock,
  setDoc: setDocMock,
}));

vi.mock("@/services/firebase/firebase", () => ({
  db: {},
}));

import { fetchUserBasket, saveUserBasket } from "./basket";

const sampleItems = [
  { product_id: "p-1", quantity: 2 },
] as unknown as BasketItem[];

describe("basket service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getDocMock.mockReset();
    setDocMock.mockReset();
  });

  it("returns [] immediately when userId is empty", async () => {
    await expect(fetchUserBasket("")).resolves.toEqual([]);
    expect(docMock).not.toHaveBeenCalled();
    expect(getDocMock).not.toHaveBeenCalled();
  });

  it("returns stored items when document exists, or [] when missing or empty", async () => {
    getDocMock.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ items: sampleItems }),
    });
    await expect(fetchUserBasket("user-1")).resolves.toEqual(sampleItems);

    getDocMock.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({}),
    });
    await expect(fetchUserBasket("user-1")).resolves.toEqual([]);

    getDocMock.mockResolvedValueOnce({
      exists: () => false,
      data: () => undefined,
    });
    await expect(fetchUserBasket("user-1")).resolves.toEqual([]);
  });

  it("returns [] without throwing when fetch fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    getDocMock.mockRejectedValueOnce(new Error("read failed"));

    await expect(fetchUserBasket("user-1")).resolves.toEqual([]);
    errSpy.mockRestore();
  });

  it("skips saving when userId is empty and merges items with updatedAt otherwise", async () => {
    await saveUserBasket("", sampleItems);
    expect(setDocMock).not.toHaveBeenCalled();

    setDocMock.mockResolvedValueOnce(undefined);
    await saveUserBasket("user-1", sampleItems);

    expect(docMock).toHaveBeenCalledWith({}, "user_baskets", "user-1");
    expect(setDocMock).toHaveBeenCalledWith(
      "mock-basket-doc-ref",
      expect.objectContaining({
        items: sampleItems,
        updatedAt: expect.any(String),
      }),
      { merge: true },
    );
  });

  it("swallows errors when saving basket fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    setDocMock.mockRejectedValueOnce(new Error("write failed"));

    await expect(
      saveUserBasket("user-1", sampleItems),
    ).resolves.toBeUndefined();
    errSpy.mockRestore();
  });
});
