// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BasketItem } from "@/types/basket";

const { fetchUserBasketMock, saveUserBasketMock } = vi.hoisted(() => ({
  fetchUserBasketMock: vi.fn(),
  saveUserBasketMock: vi.fn(),
}));

vi.mock("@/services/basket", () => ({
  fetchUserBasket: fetchUserBasketMock,
  saveUserBasket: saveUserBasketMock,
}));

import { parsePrice, useBasketStore } from "./useBasketStore";

const sampleItem: BasketItem = {
  product_id: "p-1",
  product_name: "Organic Spinach",
  discounted_price: "40",
  actual_price: "50",
  quantity: 2,
  img_link: "/spinach.jpg",
};

describe("parsePrice", () => {
  it("parses numeric strings, currency symbols, and invalid inputs safely", () => {
    expect(parsePrice("₹129.50")).toBe(129.5);
    expect(parsePrice(80)).toBe(80);
    expect(parsePrice("")).toBe(0);
    expect(parsePrice(null)).toBe(0);
    expect(parsePrice("abc")).toBe(0);
  });
});

describe("useBasketStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    saveUserBasketMock.mockResolvedValue(undefined);
    useBasketStore.setState({
      items: [],
      userId: null,
      isInitialized: false,
      isBasketOpen: false,
    });
  });

  it("toggles, opens, and closes the basket drawer", () => {
    const store = useBasketStore.getState();

    store.openBasket();
    expect(useBasketStore.getState().isBasketOpen).toBe(true);

    store.toggleBasket();
    expect(useBasketStore.getState().isBasketOpen).toBe(false);

    store.closeBasket();
    expect(useBasketStore.getState().isBasketOpen).toBe(false);
  });

  it("adds new items, increments existing quantities, and calculates total", () => {
    const store = useBasketStore.getState();

    store.addItem({
      product_id: "veg-1",
      product_name: "Tomatoes",
      discounted_price: "30",
      actual_price: "40",
      img_link: "/tomato.jpg",
    });
    store.addItem({
      product_id: "veg-1",
      product_name: "Tomatoes",
      discounted_price: "30",
      actual_price: "40",
      img_link: "/tomato.jpg",
    });
    store.addItem({
      product_id: "veg-2",
      product_name: "Potatoes",
      discounted_price: "25",
      actual_price: "30",
      img_link: "/potato.jpg",
    });

    expect(useBasketStore.getState().items).toEqual([
      {
        product_id: "veg-1",
        product_name: "Tomatoes",
        discounted_price: "30",
        actual_price: "40",
        quantity: 2,
        img_link: "/tomato.jpg",
      },
      {
        product_id: "veg-2",
        product_name: "Potatoes",
        discounted_price: "25",
        actual_price: "30",
        quantity: 1,
        img_link: "/potato.jpg",
      },
    ]);
    expect(useBasketStore.getState().total()).toBe(85);
    expect(saveUserBasketMock).not.toHaveBeenCalled();
  });

  it("updates quantity, removes items when quantity is zero or less, and clears basket", () => {
    useBasketStore.setState({
      userId: "user-123",
      items: [sampleItem],
    });

    const store = useBasketStore.getState();
    store.updateQuantity("p-1", 4);
    expect(useBasketStore.getState().items[0].quantity).toBe(4);
    expect(saveUserBasketMock).toHaveBeenLastCalledWith("user-123", [
      { ...sampleItem, quantity: 4 },
    ]);

    store.updateQuantity("p-1", 0);
    expect(useBasketStore.getState().items).toEqual([]);

    store.addItem(sampleItem);
    store.openBasket();
    store.clearBasket();
    expect(useBasketStore.getState().items).toEqual([]);
    expect(useBasketStore.getState().isBasketOpen).toBe(false);
    expect(saveUserBasketMock).toHaveBeenLastCalledWith("user-123", []);
  });

  it("initializes signed-out and signed-in baskets and avoids redundant fetches", async () => {
    await useBasketStore.getState().initializeBasket(null);
    expect(useBasketStore.getState().isInitialized).toBe(true);
    expect(fetchUserBasketMock).not.toHaveBeenCalled();

    fetchUserBasketMock.mockResolvedValueOnce([sampleItem]);
    await useBasketStore.getState().initializeBasket("user-1");
    expect(useBasketStore.getState().items).toEqual([sampleItem]);
    expect(useBasketStore.getState().userId).toBe("user-1");

    // Calling again for the same initialized user should skip re-fetching
    await useBasketStore.getState().initializeBasket("user-1");
    expect(fetchUserBasketMock).toHaveBeenCalledTimes(1);
  });

  it("logs and does not throw when background Firestore sync fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    saveUserBasketMock.mockRejectedValueOnce(new Error("permission-denied"));
    useBasketStore.setState({ userId: "user-1", items: [] });

    useBasketStore.getState().removeItem("p-1");
    await Promise.resolve();

    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });
});
