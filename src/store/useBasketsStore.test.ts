// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BasketItem } from "@/types/basket";
import type { BasketMember } from "@/types/basket";
import { summarizeBasket, useBasketsStore } from "./useBasketsStore";
import { DELIVERY_FEE } from "@/lib/configs/checkout";

const owner: BasketMember = { uid: "u1", displayName: "Rishabh" };
const friend: BasketMember = { uid: "u2", displayName: "Navya" };

const tomatoes: BasketItem = {
  product_id: "veg-1",
  product_name: "Desi Tomatoes",
  discounted_price: "₹60",
  actual_price: "₹80",
  quantity: 1,
  img_link: "https://example.com/tomatoes.jpg",
};

const getState = () => useBasketsStore.getState();

const mockFetchByUrl = (itemsPayload: BasketItem[] = [tomatoes]) =>
  vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith("/api/baskets?")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          baskets: [
            {
              basketId: "bsk_1",
              name: "Kitchen",
              type: "solo",
              ownerUid: "u1",
            },
          ],
        }),
      };
    }
    if (url.includes("/api/baskets/bsk_1/items")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ items: itemsPayload }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    };
  });

describe("useBasketsStore", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal("fetch", mockFetchByUrl([]));
    useBasketsStore.setState({ baskets: [], isLoading: false, error: null });
  });

  it("creates a solo basket with only the owner and no invite code", async () => {
    const basket = await getState().createBasket(
      { name: "Weekly", kind: "solo" },
      owner,
    );

    expect(basket.kind).toBe("solo");
    expect(basket.members).toEqual([owner]);
    expect(basket.inviteCode).toBeUndefined();
    expect(getState().baskets).toHaveLength(1);
    expect(fetch).toHaveBeenCalledWith(
      "/api/baskets",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("creates a shared basket with a 6-character invite code", async () => {
    const basket = await getState().createBasket(
      { name: "Flat 4B", kind: "shared" },
      owner,
    );

    expect(basket.kind).toBe("shared");
    expect(basket.inviteCode).toMatch(/^[A-Z0-9]{6}$/);
  });

  it("falls back to a default name when the name is blank", async () => {
    const basket = await getState().createBasket(
      { name: "   ", kind: "solo" },
      owner,
    );
    expect(basket.name).toBe("Untitled basket");
  });

  it("fetches user baskets and basket items from API", async () => {
    vi.stubGlobal("fetch", mockFetchByUrl([tomatoes]));

    await getState().fetchBaskets("u1");
    expect(getState().baskets).toHaveLength(1);
    expect(getState().baskets[0].id).toBe("bsk_1");

    await getState().fetchBasketItems("bsk_1", "u1");
    expect(getState().getBasket("bsk_1")?.items).toEqual([
      { ...tomatoes, addedByUid: "u1" },
    ]);
  });

  it("adds members only to shared baskets and ignores duplicates", async () => {
    const solo = await getState().createBasket(
      { name: "Solo", kind: "solo" },
      owner,
    );
    const shared = await getState().createBasket(
      { name: "Shared", kind: "shared" },
      owner,
    );

    getState().addMember(solo.id, friend);
    getState().addMember(shared.id, friend);
    getState().addMember(shared.id, friend);

    expect(getState().getBasket(solo.id)?.members).toHaveLength(1);
    expect(getState().getBasket(shared.id)?.members).toHaveLength(2);
  });

  it("never removes the owner from a basket", async () => {
    const shared = await getState().createBasket(
      { name: "Shared", kind: "shared" },
      owner,
    );
    getState().addMember(shared.id, friend);

    getState().removeMember(shared.id, owner.uid);
    getState().removeMember(shared.id, friend.uid);

    expect(getState().getBasket(shared.id)?.members).toEqual([owner]);
  });

  it("adds items with full BasketItem fields and merges duplicates", async () => {
    const basket = await getState().createBasket(
      { name: "Weekly", kind: "solo" },
      owner,
    );

    await getState().addItem(basket.id, tomatoes, owner.uid);
    await getState().addItem(basket.id, tomatoes, owner.uid);

    const items = getState().getBasket(basket.id)!.items;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      product_id: "veg-1",
      product_name: "Desi Tomatoes",
      discounted_price: "₹60",
      actual_price: "₹80",
      quantity: 2,
      img_link: "https://example.com/tomatoes.jpg",
      addedByUid: "u1",
    });
  });

  it("updates and removes items, but ignores quantities below 1", async () => {
    const basket = await getState().createBasket(
      { name: "Weekly", kind: "solo" },
      owner,
    );
    await getState().addItem(basket.id, tomatoes, owner.uid);

    await getState().updateQuantity(basket.id, "veg-1", 5, owner.uid);
    expect(getState().getBasket(basket.id)!.items[0].quantity).toBe(5);

    await getState().updateQuantity(basket.id, "veg-1", 0, owner.uid);
    expect(getState().getBasket(basket.id)!.items[0].quantity).toBe(5);

    await getState().removeItem(basket.id, "veg-1", owner.uid);
    expect(getState().getBasket(basket.id)!.items).toHaveLength(0);
  });

  it("rolls back optimistic item add if API fails", async () => {
    const basket = await getState().createBasket(
      { name: "Weekly", kind: "solo" },
      owner,
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 500 }),
    );

    await getState().addItem(basket.id, tomatoes, owner.uid);

    expect(getState().getBasket(basket.id)!.items).toHaveLength(0);
    expect(getState().error).toBeTruthy();
  });

  it("blocks item edits when the basket is locked", async () => {
    const basket = await getState().createBasket(
      { name: "Shared", kind: "shared" },
      owner,
    );
    await getState().addItem(basket.id, tomatoes, owner.uid);
    useBasketsStore.setState((s) => ({
      baskets: s.baskets.map((b) => ({ ...b, status: "locked" as const })),
    }));

    await getState().addItem(
      basket.id,
      { ...tomatoes, product_id: "veg-2", product_name: "Fresh Coriander" },
      owner.uid,
    );
    await getState().removeItem(basket.id, "veg-1", owner.uid);

    expect(getState().getBasket(basket.id)!.items).toHaveLength(1);
  });

  it("deletes a basket", async () => {
    const basket = await getState().createBasket(
      { name: "Weekly", kind: "solo" },
      owner,
    );
    await getState().deleteBasket(basket.id);
    expect(getState().baskets).toHaveLength(0);
  });
});

describe("summarizeBasket", () => {
  const build = async (price: string, quantity: number) => {
    useBasketsStore.setState({ baskets: [] });
    const basket = await getState().createBasket(
      { name: "Test", kind: "solo" },
      owner,
    );
    await getState().addItem(
      basket.id,
      { ...tomatoes, discounted_price: price },
      owner.uid,
    );
    await getState().updateQuantity(basket.id, "veg-1", quantity, owner.uid);
    return getState().getBasket(basket.id)!;
  };

  it("charges delivery below the free-delivery threshold", async () => {
    const summary = summarizeBasket(await build("₹60", 2));

    expect(summary.subtotal).toBe(120);
    expect(summary.deliveryFee).toBe(DELIVERY_FEE);
    expect(summary.total).toBe(120 + DELIVERY_FEE);
    expect(summary.amountToFreeDelivery).toBe(379);
  });

  it("makes delivery free at ₹499 or more", async () => {
    const summary = summarizeBasket(await build("₹499", 1));

    expect(summary.deliveryFee).toBe(0);
    expect(summary.total).toBe(499);
    expect(summary.amountToFreeDelivery).toBe(0);
  });

  it("charges nothing for an empty basket", async () => {
    const basket = await getState().createBasket(
      { name: "Empty", kind: "solo" },
      owner,
    );
    expect(summarizeBasket(basket)).toMatchObject({
      itemCount: 0,
      deliveryFee: 0,
      total: 0,
    });
  });
});
