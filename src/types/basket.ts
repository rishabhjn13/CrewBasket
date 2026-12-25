import { ProductSchema } from "./product";

export type BasketKind = "solo" | "shared";
export type BasketStatus = "open" | "locked" | "ordered";
export type BasketRole = "owner" | "member" | "viewer";

export interface BasketMember {
  uid: string;
  displayName: string;
  photoURL?: string | null;
  role?: BasketRole;
  joinedAt?: string;
}
export interface BasketItem {
  product_id: string;
  product_name: string;
  discounted_price: string;
  actual_price: string;
  quantity: number;
  img_link?: string;
}
export const toBasketItem = (product: ProductSchema): BasketItem => ({
  product_id: product.product_id || product.id,
  product_name: product.product_name,
  discounted_price: String(product.discounted_price),
  actual_price: String(product.actual_price),
  quantity: 1,
  img_link: product.img_link,
});

export interface BasketLineItem extends BasketItem {
  addedByUid: string;
}

export interface BasketMember {
  uid: string;
  displayName: string;
  photoURL?: string | null;
}

export interface Basket {
  id: string;
  name: string;
  kind: BasketKind;
  status: BasketStatus;
  ownerUid: string;
  members: BasketMember[];
  items: BasketLineItem[];
  inviteCode?: string;
  createdAt: number;
  updatedAt: number;
}

export interface BasketSummary {
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  amountToFreeDelivery: number;
}

export interface NewBasketInput {
  name: string;
  kind: BasketKind;
}

export type BasketAddInput =
  | BasketItem
  | (Omit<BasketItem, "quantity" | "discounted_price" | "actual_price"> & {
      id?: string;
      quantity?: number;
      discounted_price: string | number;
      actual_price: string | number;
    });

export interface BasketStore {
  items: BasketItem[];
  activeBasketId: string | null;
  userId: string | null;
  isInitialized: boolean;
  isBasketOpen: boolean;
  openBasket: () => void;
  closeBasket: () => void;
  toggleBasket: () => void;
  setActiveBasket: (basketId: string | null, userId?: string | null) => void;
  initializeBasket: (
    userId: string | null,
    basketId?: string | null,
  ) => Promise<void>;
  addItem: (product: BasketAddInput) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearBasket: () => void;
  total: () => number;
}

export interface BasketsState {
  baskets: Basket[];
  isLoading: boolean;
  error: string | null;
  setBaskets: (baskets: Basket[]) => void;
  getBasket: (id: string) => Basket | undefined;
  fetchBaskets: (uid: string) => Promise<void>;
  fetchBasketItems: (basketId: string, uid: string) => Promise<void>;
  createBasket: (
    input: NewBasketInput,
    owner: BasketMember,
  ) => Promise<Basket> | Basket;
  deleteBasket: (id: string, actorUid?: string) => Promise<void> | void;
  setBasketStatus: (basketId: string, status: BasketStatus) => void;
  addMember: (basketId: string, member: BasketMember) => void;
  removeMember: (basketId: string, uid: string) => void;
  joinBasketByCode: (
  inviteCode: string,
  member: BasketMember,
) => Promise<Basket | undefined>;
  addItem: (
    basketId: string,
    item: BasketItem,
    addedByUid: string,
  ) => Promise<void> | void;
  updateQuantity: (
    basketId: string,
    productId: string,
    quantity: number,
    uid?: string,
  ) => Promise<void> | void;
  removeItem: (
    basketId: string,
    productId: string,
    uid?: string,
  ) => Promise<void> | void;
}

export interface BasketsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: BasketMember | null;
}

export interface BasketDetailPageProps {
  params: Promise<{ basketId: string }>;
}

export interface BasketDetailClientProps {
  basketId: string;
}
