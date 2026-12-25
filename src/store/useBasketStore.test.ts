// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BasketItem } from "@/types/basket";
import { parsePrice, useBasketStore } from "./useBasketStore";

const sampleItem: BasketItem = {
  product_id: "p-1",
  product_name: "Organic Spinach",
  discounted_price: "40",
  actual_price: "50",
  quantity: 2,
  img_link: "/spinach.jpg",
};

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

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
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items: [] }),
    });
    vi.stubGlobal("fetch", fetchMock);
    useBasketStore.setState({
      items: [],
      activeBasketId: null,
      userId: null,
      isInitialized: false,
      isBasketOpen: false,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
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
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("updates quantity, removes items when quantity is zero or less, and clears basket", async () => {
    useBasketStore.setState({
      userId: "user-123",
      activeBasketId: "bsk-1",
      items: [sampleItem],
    });

    const store = useBasketStore.getState();
    store.updateQuantity("p-1", 4);
    expect(useBasketStore.getState().items[0].quantity).toBe(4);
    await flushPromises();
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/baskets/bsk-1/items/p-1",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ uid: "user-123", quantity: 4 }),
      }),
    );

    store.updateQuantity("p-1", 0);
    expect(useBasketStore.getState().items).toEqual([]);
    await flushPromises();
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/baskets/bsk-1/items/p-1?uid=user-123",
      { method: "DELETE" },
    );

    store.addItem(sampleItem);
    store.openBasket();
    store.clearBasket();
    expect(useBasketStore.getState().items).toEqual([]);
    expect(useBasketStore.getState().isBasketOpen).toBe(false);
  });

  it("initializes signed-out and signed-in baskets and avoids redundant fetches", async () => {
    await useBasketStore.getState().initializeBasket(null, null);
    expect(useBasketStore.getState().isInitialized).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ items: [sampleItem] }),
    });
    await useBasketStore.getState().initializeBasket("user-1", "bsk-1");
    expect(useBasketStore.getState().items).toEqual([sampleItem]);
    expect(useBasketStore.getState().userId).toBe("user-1");
    expect(useBasketStore.getState().activeBasketId).toBe("bsk-1");

    // Calling again for the same initialized user + basket should skip re-fetching
    await useBasketStore.getState().initializeBasket("user-1", "bsk-1");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("logs, rolls back, and does not throw when background DynamoDB sync fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({ error: "permission-denied" }),
    });
    useBasketStore.setState({
      userId: "user-1",
      activeBasketId: "bsk-1",
      items: [sampleItem],
    });

    useBasketStore.getState().removeItem("p-1");
    expect(useBasketStore.getState().items).toEqual([]);
    await flushPromises();

    expect(errSpy).toHaveBeenCalled();
    expect(useBasketStore.getState().items).toEqual([sampleItem]);
    errSpy.mockRestore();
  });
});
