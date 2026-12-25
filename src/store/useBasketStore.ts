import { create } from "zustand";
import type { BasketItem, BasketStore } from "@/types/basket";

export const parsePrice = (
  value: string | number | null | undefined,
): number => {
  const cleaned = String(value ?? "").replace(/[^0-9.]/g, "");
  const parsed = cleaned ? Number(cleaned) : 0;
  return Number.isNaN(parsed) ? 0 : parsed;
};

async function syncAddItem(basketId: string, userId: string, item: BasketItem) {
  const res = await fetch(
    `/api/baskets/${encodeURIComponent(basketId)}/items`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid: userId, ...item }),
    },
  );
  if (!res.ok) throw new Error(`Failed to add item (${res.status})`);
}

async function syncUpdateQuantity(
  basketId: string,
  userId: string,
  productId: string,
  quantity: number,
) {
  const res = await fetch(
    `/api/baskets/${encodeURIComponent(basketId)}/items/${encodeURIComponent(productId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid: userId, quantity }),
    },
  );
  if (!res.ok) throw new Error(`Failed to update quantity (${res.status})`);
}

async function syncRemoveItem(
  basketId: string,
  userId: string,
  productId: string,
) {
  const res = await fetch(
    `/api/baskets/${encodeURIComponent(basketId)}/items/${encodeURIComponent(productId)}?uid=${encodeURIComponent(userId)}`,
    { method: "DELETE" },
  );
  if (!res.ok) throw new Error(`Failed to remove item (${res.status})`);
}

export const useBasketStore = create<BasketStore>()((set, get) => ({
  items: [],
  activeBasketId: null,
  userId: null,
  isInitialized: false,
  isBasketOpen: false,

  openBasket: () => set({ isBasketOpen: true }),
  closeBasket: () => set({ isBasketOpen: false }),
  toggleBasket: () => set((state) => ({ isBasketOpen: !state.isBasketOpen })),

  setActiveBasket: (basketId, userId) =>
    set((state) => ({
      activeBasketId: basketId,
      userId: userId !== undefined ? userId : state.userId,
    })),

  initializeBasket: async (userId, basketId) => {
    const targetBasketId = basketId ?? get().activeBasketId;

    if (!userId || !targetBasketId) {
      set({
        items: [],
        activeBasketId: targetBasketId ?? null,
        userId: userId ?? null,
        isInitialized: true,
      });
      return;
    }

    if (
      get().userId === userId &&
      get().activeBasketId === targetBasketId &&
      get().isInitialized
    ) {
      return;
    }

    try {
      const res = await fetch(
        `/api/baskets/${encodeURIComponent(targetBasketId)}/items?uid=${encodeURIComponent(userId)}`,
        { cache: "no-store" },
      );
      if (!res.ok)
        throw new Error(`Failed to load basket items (${res.status})`);
      const data = (await res.json()) as { items?: BasketItem[] };
      set({
        items: Array.isArray(data.items) ? data.items : [],
        activeBasketId: targetBasketId,
        userId,
        isInitialized: true,
      });
    } catch (err) {
      console.error("[Basket] Failed to initialize basket:", err);
      set({
        items: [],
        activeBasketId: targetBasketId,
        userId,
        isInitialized: true,
      });
    }
  },

  addItem: (product) => {
    const { items, activeBasketId, userId } = get();
    const prevItems = items;
    const productId =
      product.product_id || ("id" in product && product.id) || "";
    const existingItem = items.find((item) => item.product_id === productId);
    const addQty =
      "quantity" in product &&
      typeof product.quantity === "number" &&
      product.quantity > 0
        ? product.quantity
        : 1;

    const nextItem: BasketItem = existingItem
      ? { ...existingItem, quantity: existingItem.quantity + addQty }
      : {
          product_id: productId,
          product_name: product.product_name,
          discounted_price: String(product.discounted_price),
          actual_price: String(product.actual_price),
          quantity: addQty,
          img_link: product.img_link ?? "",
        };

    const updatedItems: BasketItem[] = existingItem
      ? items.map((item) => (item.product_id === productId ? nextItem : item))
      : [...items, nextItem];

    set({ items: updatedItems });
    if (!activeBasketId || !userId) return;

    void syncAddItem(activeBasketId, userId, nextItem).catch((err) => {
      console.error("[Basket] Failed to add item to DynamoDB:", err);
      set({ items: prevItems });
    });
  },

  removeItem: (productId) => {
    const { items, activeBasketId, userId } = get();
    const prevItems = items;
    const updatedItems = items.filter((item) => item.product_id !== productId);

    set({ items: updatedItems });
    if (!activeBasketId || !userId) return;

    void syncRemoveItem(activeBasketId, userId, productId).catch((err) => {
      console.error("[Basket] Failed to remove item from DynamoDB:", err);
      set({ items: prevItems });
    });
  },

  updateQuantity: (productId, quantity) => {
    if (quantity <= 0) {
      get().removeItem(productId);
      return;
    }

    const { items, activeBasketId, userId } = get();
    const prevItems = items;
    const updatedItems = items.map((item) =>
      item.product_id === productId ? { ...item, quantity } : item,
    );

    set({ items: updatedItems });
    if (!activeBasketId || !userId) return;

    void syncUpdateQuantity(activeBasketId, userId, productId, quantity).catch(
      (err) => {
        console.error("[Basket] Failed to update quantity in DynamoDB:", err);
        set({ items: prevItems });
      },
    );
  },

  clearBasket: () => {
    set({ items: [], isBasketOpen: false });
  },

  total: () =>
    get().items.reduce(
      (sum, item) => sum + parsePrice(item.discounted_price) * item.quantity,
      0,
    ),
}));
