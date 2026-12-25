import { create } from "zustand";
import { parsePrice, useBasketStore } from "@/store/useBasketStore";
import type {
  Basket,
  BasketItem,
  BasketKind,
  BasketLineItem,
  BasketMember,
  BasketsState,
  BasketStatus,
  BasketSummary,
} from "@/types/basket";
import { DELIVERY_FEE, FREE_DELIVERY_THRESHOLD } from "@/lib/configs/checkout";

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const makeId = () =>
  `bsk_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const makeInviteCode = () =>
  Array.from(
    { length: 6 },
    () => INVITE_ALPHABET[Math.floor(Math.random() * INVITE_ALPHABET.length)],
  ).join("");

function toBasketLineItem(
  item: Partial<BasketLineItem> &
    Pick<
      BasketItem,
      | "product_id"
      | "product_name"
      | "discounted_price"
      | "actual_price"
      | "quantity"
    >,
  fallbackUid = "",
): BasketLineItem {
  return {
    product_id: item.product_id,
    product_name: item.product_name,
    discounted_price: item.discounted_price,
    actual_price: item.actual_price,
    quantity: item.quantity,
    ...(item.img_link ? { img_link: item.img_link } : {}),
    addedByUid: item.addedByUid ?? fallbackUid,
  };
}

function mapBasketFromApi(
  raw: Record<string, unknown>,
  owner?: BasketMember,
): Basket {
  const id = String(raw.basketId ?? raw.id ?? makeId());
  const kind: BasketKind =
    raw.type === "shared" || raw.kind === "shared" ? "shared" : "solo";
  const ownerUid = String(raw.ownerUid ?? owner?.uid ?? "");
  const members: BasketMember[] = Array.isArray(raw.members)
    ? (raw.members as BasketMember[])
    : owner
      ? [owner]
      : ownerUid
        ? [{ uid: ownerUid, displayName: "You" }]
        : [];

  const rawItems = Array.isArray(raw.items)
    ? (raw.items as Array<Partial<BasketLineItem> & BasketItem>)
    : [];

  return {
    id,
    name: String(raw.name ?? "Untitled basket"),
    kind,
    status:
      raw.status === "locked" || raw.status === "ordered" ? raw.status : "open",
    ownerUid,
    members,
    items: rawItems.map((i) => toBasketLineItem(i, ownerUid)),
    inviteCode:
      typeof raw.inviteCode === "string"
        ? raw.inviteCode
        : kind === "shared"
          ? makeInviteCode()
          : undefined,
    createdAt:
      typeof raw.createdAt === "number"
        ? raw.createdAt
        : Date.parse(String(raw.createdAt ?? "")) || Date.now(),
    updatedAt:
      typeof raw.updatedAt === "number"
        ? raw.updatedAt
        : Date.parse(String(raw.updatedAt ?? "")) || Date.now(),
  };
}

export const summarizeBasket = (basket: Basket): BasketSummary => {
  const safeItems = Array.isArray(basket.items) ? basket.items : [];
  const itemCount = safeItems.reduce((sum, item) => {
    const qty = Number(item.quantity);
    return sum + (Number.isFinite(qty) && qty > 0 ? qty : 0);
  }, 0);

  const subtotal = safeItems.reduce((sum, item) => {
    const qty = Number(item.quantity);
    const unitPrice = parsePrice(item.discounted_price);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(unitPrice)) {
      return sum;
    }
    return sum + unitPrice * qty;
  }, 0);

  const safeSubtotal = Number.isFinite(subtotal) ? subtotal : 0;
  const deliveryFee =
    itemCount === 0 || safeSubtotal >= FREE_DELIVERY_THRESHOLD
      ? 0
      : DELIVERY_FEE;

  return {
    itemCount,
    subtotal: safeSubtotal,
    deliveryFee,
    total: safeSubtotal + deliveryFee,
    amountToFreeDelivery: Math.max(0, FREE_DELIVERY_THRESHOLD - safeSubtotal),
  };
};

const patchBasket = (
  baskets: Basket[],
  id: string,
  change: (basket: Basket) => Basket,
  requireOpen = false,
): Basket[] =>
  baskets.map((basket) => {
    if (basket.id !== id) return basket;
    if (requireOpen && basket.status !== "open") return basket;
    return { ...change(basket), updatedAt: Date.now() };
  });

const syncActiveBasketItems = (basketId: string, items: BasketLineItem[]) => {
  if (useBasketStore.getState().activeBasketId === basketId) {
    useBasketStore.setState({ items });
  }
};

export const useBasketsStore = create<BasketsState>((set, get) => ({
  baskets: [],
  isLoading: false,
  error: null,

  setBaskets: (baskets) => set({ baskets }),

  getBasket: (id) => get().baskets.find((basket) => basket.id === id),

  fetchBaskets: async (uid) => {
    const cleanUid = uid.trim();
    if (!cleanUid) return;
    set({ isLoading: true, error: null });

    try {
      const res = await fetch(
        `/api/baskets?uid=${encodeURIComponent(cleanUid)}`,
        { cache: "no-store" },
      );
      if (!res.ok) throw new Error(`Failed to fetch baskets (${res.status})`);
      const data = (await res.json()) as {
        baskets?: Record<string, unknown>[];
      };
      const mapped = (data.baskets ?? []).map((b) => mapBasketFromApi(b));
      set({ baskets: mapped, isLoading: false });

      const currentActive = useBasketStore.getState().activeBasketId;
      const targetBasketId =
        currentActive && mapped.some((b) => b.id === currentActive)
          ? currentActive
          : (mapped[0]?.id ?? null);

      useBasketStore.getState().setActiveBasket(targetBasketId, cleanUid);
      if (targetBasketId) {
        await get().fetchBasketItems(targetBasketId, cleanUid);
      } else {
        useBasketStore.setState({ items: [], isInitialized: true });
      }
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : "Failed to fetch baskets",
      });
    }
  },

  fetchBasketItems: async (basketId, uid) => {
    if (!basketId || !uid) return;
    try {
      const res = await fetch(
        `/api/baskets/${encodeURIComponent(basketId)}/items?uid=${encodeURIComponent(uid)}`,
        { cache: "no-store" },
      );
      if (!res.ok) throw new Error(`Failed to fetch items (${res.status})`);
      const data = (await res.json()) as {
        items?: Array<Partial<BasketLineItem> & BasketItem>;
      };
      const mappedItems = (data.items ?? []).map((i) =>
        toBasketLineItem(i, uid),
      );

      set((state) => ({
        baskets: state.baskets.map((b) =>
          b.id === basketId ? { ...b, items: mappedItems } : b,
        ),
      }));

      if (useBasketStore.getState().activeBasketId === basketId) {
        useBasketStore.setState({
          items: mappedItems,
          userId: uid,
          isInitialized: true,
        });
      }
    } catch (err) {
      set({
        error:
          err instanceof Error ? err.message : "Failed to fetch basket items",
      });
    }
  },

  createBasket: async ({ name, kind }, owner) => {
    const now = Date.now();
    const tempId = makeId();
    const basket: Basket = {
      id: tempId,
      name: name.trim() || "Untitled basket",
      kind,
      status: "open",
      ownerUid: owner.uid,
      members: [owner],
      items: [],
      inviteCode: kind === "shared" ? makeInviteCode() : undefined,
      createdAt: now,
      updatedAt: now,
    };

    set((state) => ({ baskets: [basket, ...state.baskets], error: null }));

    try {
      const res = await fetch("/api/baskets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: owner.uid,
          name: basket.name,
          type: kind,
          inviteCode: basket.inviteCode,
        }),
      });
      if (!res.ok) throw new Error(`Failed to create basket (${res.status})`);
      const data = (await res.json()) as { basket?: Record<string, unknown> };
      const saved = data.basket
        ? {
            ...mapBasketFromApi(data.basket, owner),
            inviteCode:
              typeof data.basket.inviteCode === "string"
                ? data.basket.inviteCode
                : basket.inviteCode,
          }
        : basket;

      set((state) => ({
        baskets: state.baskets.map((b) => (b.id === tempId ? saved : b)),
      }));
      useBasketStore.getState().setActiveBasket(saved.id, owner.uid);
      return saved;
    } catch (err) {
      set((state) => ({
        baskets: state.baskets.filter((b) => b.id !== tempId),
        error: err instanceof Error ? err.message : "Failed to create basket",
      }));
      return basket;
    }
  },

  joinBasketByCode: async (inviteCode, member) => {
    const normalized = inviteCode.trim().toUpperCase();
    if (!normalized) {
      throw new Error("Enter an invite code.");
    }

    set({ error: null });

    const res = await fetch("/api/baskets/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uid: member.uid,
        displayName: member.displayName,
        inviteCode: normalized,
      }),
    });

    if (!res.ok) {
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      const message =
        payload?.error ||
        (res.status === 404
          ? "Invalid or expired invite code"
          : `Failed to join basket (${res.status})`);
      set({ error: message });
      throw new Error(message);
    }

    const data = (await res.json()) as { basket?: Record<string, unknown> };
    if (!data.basket) {
      throw new Error("Basket data missing in response");
    }

    const joined = mapBasketFromApi(data.basket, member);
    const exists = get().baskets.some((b) => b.id === joined.id);

    set((state) => ({
      baskets: exists
        ? state.baskets.map((b) =>
            b.id === joined.id ? { ...b, ...joined } : b,
          )
        : [joined, ...state.baskets],
      error: null,
    }));

    useBasketStore.getState().setActiveBasket(joined.id, member.uid);
    await get().fetchBasketItems(joined.id, member.uid);
    return joined;
  },

  deleteBasket: async (id, actorUid) => {
    const prevBaskets = get().baskets;
    const target = prevBaskets.find((b) => b.id === id);
    const uid = actorUid ?? target?.ownerUid;

    const basketStore = useBasketStore.getState();
    const wasActive = basketStore.activeBasketId === id;
    const prevActiveBasketId = basketStore.activeBasketId;
    const prevItems = basketStore.items;

    const nextBaskets = prevBaskets.filter((basket) => basket.id !== id);
    set({ baskets: nextBaskets, error: null });

    if (wasActive) {
      const nextActive = nextBaskets[0] ?? null;
      basketStore.setActiveBasket(nextActive?.id ?? null);
      useBasketStore.setState({ items: nextActive?.items ?? [] });
    }

    if (!uid) {
      set({
        baskets: prevBaskets,
        error: "Missing user ID to delete basket",
      });
      if (wasActive) {
        basketStore.setActiveBasket(prevActiveBasketId);
        useBasketStore.setState({ items: prevItems });
      }
      return;
    }

    try {
      const res = await fetch(
        `/api/baskets/${encodeURIComponent(id)}?uid=${encodeURIComponent(uid)}`,
        { method: "DELETE" },
      );

      if (!res.ok && res.status !== 404) {
        const payload = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        const fallback =
          res.status === 403
            ? "Only the basket owner can delete this basket"
            : `Failed to delete basket (${res.status})`;
        throw new Error(payload?.error || fallback);
      }
    } catch (err) {
      set({
        baskets: prevBaskets,
        error: err instanceof Error ? err.message : "Failed to delete basket",
      });
      if (wasActive) {
        basketStore.setActiveBasket(prevActiveBasketId);
        useBasketStore.setState({ items: prevItems });
      }
    }
  },

  setBasketStatus: (basketId, status: BasketStatus) =>
    set((state) => ({
      baskets: patchBasket(state.baskets, basketId, (basket) => ({
        ...basket,
        status,
      })),
    })),

  addMember: (basketId, member) =>
    set((state) => ({
      baskets: patchBasket(state.baskets, basketId, (basket) => {
        if (basket.kind !== "shared") return basket;
        if (basket.members.some((m) => m.uid === member.uid)) return basket;
        return { ...basket, members: [...basket.members, member] };
      }),
    })),

  removeMember: (basketId, uid) =>
    set((state) => ({
      baskets: patchBasket(state.baskets, basketId, (basket) => {
        if (uid === basket.ownerUid) return basket;
        return {
          ...basket,
          members: basket.members.filter((m) => m.uid !== uid),
        };
      }),
    })),

  addItem: async (basketId, item, addedByUid) => {
    const target = get().getBasket(basketId);
    if (!target || target.status !== "open") return;

    const prevBaskets = get().baskets;
    const existing = target.items.find((i) => i.product_id === item.product_id);
    const nextLineItem: BasketLineItem = existing
      ? toBasketLineItem(
          { ...existing, quantity: existing.quantity + item.quantity },
          existing.addedByUid || addedByUid,
        )
      : toBasketLineItem({ ...item, quantity: item.quantity || 1 }, addedByUid);

    const updatedBaskets = patchBasket(
      prevBaskets,
      basketId,
      (basket) => ({
        ...basket,
        items: existing
          ? basket.items.map((i) =>
              i.product_id === item.product_id ? nextLineItem : i,
            )
          : [...basket.items, nextLineItem],
      }),
      true,
    );

    set({ baskets: updatedBaskets, error: null });
    const updatedBasket = updatedBaskets.find((b) => b.id === basketId);
    if (updatedBasket) syncActiveBasketItems(basketId, updatedBasket.items);

    try {
      const res = await fetch(
        `/api/baskets/${encodeURIComponent(basketId)}/items`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uid: addedByUid, ...nextLineItem }),
        },
      );
      if (!res.ok) throw new Error(`Failed to add item (${res.status})`);
    } catch (err) {
      set({
        baskets: prevBaskets,
        error: err instanceof Error ? err.message : "Failed to add item",
      });
      const restored = prevBaskets.find((b) => b.id === basketId);
      if (restored) syncActiveBasketItems(basketId, restored.items);
    }
  },

  updateQuantity: async (basketId, productId, quantity, uid) => {
    if (quantity < 1) return;
    const target = get().getBasket(basketId);
    const actorUid = uid ?? target?.ownerUid;
    if (!target || target.status !== "open") return;

    const prevBaskets = get().baskets;
    const updatedBaskets = patchBasket(
      prevBaskets,
      basketId,
      (basket) => ({
        ...basket,
        items: basket.items.map((i) =>
          i.product_id === productId ? { ...i, quantity } : i,
        ),
      }),
      true,
    );

    set({ baskets: updatedBaskets, error: null });
    const updatedBasket = updatedBaskets.find((b) => b.id === basketId);
    if (updatedBasket) syncActiveBasketItems(basketId, updatedBasket.items);

    if (!actorUid) return;

    try {
      const res = await fetch(
        `/api/baskets/${encodeURIComponent(basketId)}/items/${encodeURIComponent(productId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uid: actorUid, quantity }),
        },
      );
      if (!res.ok) throw new Error(`Failed to update quantity (${res.status})`);
    } catch (err) {
      set({
        baskets: prevBaskets,
        error: err instanceof Error ? err.message : "Failed to update quantity",
      });
      const restored = prevBaskets.find((b) => b.id === basketId);
      if (restored) syncActiveBasketItems(basketId, restored.items);
    }
  },

  removeItem: async (basketId, productId, uid) => {
    const target = get().getBasket(basketId);
    const actorUid = uid ?? target?.ownerUid;
    if (!target || target.status !== "open") return;

    const prevBaskets = get().baskets;
    const updatedBaskets = patchBasket(
      prevBaskets,
      basketId,
      (basket) => ({
        ...basket,
        items: basket.items.filter((i) => i.product_id !== productId),
      }),
      true,
    );

    set({ baskets: updatedBaskets, error: null });
    const updatedBasket = updatedBaskets.find((b) => b.id === basketId);
    if (updatedBasket) syncActiveBasketItems(basketId, updatedBasket.items);

    if (!actorUid) return;

    try {
      const res = await fetch(
        `/api/baskets/${encodeURIComponent(basketId)}/items/${encodeURIComponent(productId)}?uid=${encodeURIComponent(actorUid)}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error(`Failed to remove item (${res.status})`);
    } catch (err) {
      set({
        baskets: prevBaskets,
        error: err instanceof Error ? err.message : "Failed to remove item",
      });
      const restored = prevBaskets.find((b) => b.id === basketId);
      if (restored) syncActiveBasketItems(basketId, restored.items);
    }
  },
}));
