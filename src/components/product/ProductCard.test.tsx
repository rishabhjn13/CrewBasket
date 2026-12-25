// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Basket } from "@/types/basket";
import { toBasketItem } from "@/types/basket";
import type { ProductSchema } from "@/types/product";
import ProductCard from "./ProductCard";

const mockAddItem = vi.fn();
const mockAddItemToBasket = vi.fn();
let mockBaskets: Basket[] = [];

vi.mock("@/store/useBasketStore", () => ({
    useBasketStore: (selector: (s: { addItem: typeof mockAddItem }) => unknown) =>
        selector({ addItem: mockAddItem }),
}));

vi.mock("@/store/useBasketsStore", () => ({
    useBasketsStore: (
        selector: (s: {
            baskets: Basket[];
            addItem: typeof mockAddItemToBasket;
            isLoading: boolean;
        }) => unknown,
    ) =>
        selector({
            baskets: mockBaskets,
            addItem: mockAddItemToBasket,
            isLoading: false,
        }),
}));

vi.mock("@/store/useAuthStore", () => ({
    useAuthStore: (selector: (s: { user: { uid: string } | null }) => unknown) =>
        selector({ user: { uid: "u-current" } }),
}));

const baseProduct: ProductSchema = {
    id: "prod-1",
    product_id: "B001VEG",
    product_name: "Organic Baby Spinach",
    category: "FreshProduce|LeafyGreens|BabySpinach",
    discounted_price: "₹45",
    actual_price: "₹60",
    discount_percentage: "25%",
    rating: "4.6",
    rating_count: "2,450",
    about_product: "Triple washed tender baby spinach leaves",
    img_link: "https://example.com/spinach.png",
    product_link: "https://example.com/p/spinach",
    user_id: "u1",
    user_name: "Ananya",
    review_id: "r1",
    review_title: "Super fresh",
    review_content: "Crisp leaves with zero grit.",
};

const sampleBaskets: Basket[] = [
    {
        id: "b-open",
        name: "Weekly Groceries",
        kind: "solo",
        status: "open",
        ownerUid: "u1",
        members: [{ uid: "u1", displayName: "Ananya" }],
        items: [],
        createdAt: 1,
        updatedAt: 1,
    },
    {
        id: "b-locked",
        name: "Flat 4B",
        kind: "shared",
        status: "locked",
        ownerUid: "u1",
        members: [{ uid: "u1", displayName: "Ananya" }],
        items: [],
        createdAt: 2,
        updatedAt: 2,
    },
];

describe("ProductCard", () => {
    beforeEach(() => {
        mockAddItem.mockClear();
        mockAddItemToBasket.mockClear();
        mockBaskets = sampleBaskets;
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it("renders formatted product details, discount, rating, and image", () => {
        const { container } = render(<ProductCard product={baseProduct} />);
        const view = within(container);

        expect(
            view.getByText("Fresh Produce|Leafy Greens|Baby Spinach"),
        ).toBeInTheDocument();

        expect(view.getByText("Organic Baby Spinach")).toBeInTheDocument();
        expect(
            view.getByText("Triple washed tender baby spinach leaves"),
        ).toBeInTheDocument();
        expect(view.getByText("8 mins")).toBeInTheDocument();
        expect(view.getByText("25% OFF")).toBeInTheDocument();
        expect(view.getByText("₹45")).toBeInTheDocument();
        expect(view.getByText("₹60")).toBeInTheDocument();
        expect(view.getByText("Save ₹15")).toBeInTheDocument();
        expect(view.getByText("4.6")).toBeInTheDocument();
        expect(view.getByText("(2.5k)")).toBeInTheDocument();

        const img = view.getByRole("img", { name: "Organic Baby Spinach" });
        expect(img).toHaveAttribute("src", "https://example.com/spinach.png");
    });

    it("falls back to placeholder on missing or broken image and hides discount when MRP is not higher", () => {
        const { container } = render(
            <ProductCard
                product={{
                    ...baseProduct,
                    discounted_price: "₹60",
                    actual_price: "₹60",
                    discount_percentage: "",
                }}
            />,
        );
        const view = within(container);

        expect(view.queryByText(/% OFF/)).not.toBeInTheDocument();
        expect(view.queryByText(/Save ₹/)).not.toBeInTheDocument();

        const img = view.getByRole("img", { name: "Organic Baby Spinach" });
        fireEvent.error(img);

        expect(
            view.queryByRole("img", { name: "Organic Baby Spinach" }),
        ).not.toBeInTheDocument();
        const placeholder = container.querySelector('[aria-hidden="true"]');
        expect(placeholder).toBeInTheDocument();
        expect(placeholder?.querySelector("svg")).toBeInTheDocument();

    });

    it("adds product to basket without triggering onOpen and resets ADDED state after timeout", () => {
        vi.useFakeTimers();
        const onOpen = vi.fn();
        const { container } = render(
            <ProductCard product={baseProduct} onOpen={onOpen} />,
        );
        const view = within(container);

        const addBtn = view.getByRole("button", {
            name: /add organic baby spinach to basket/i,
        });
        expect(addBtn).toHaveTextContent("ADD");

        fireEvent.click(addBtn);

        expect(mockAddItem).toHaveBeenCalledTimes(1);
        expect(mockAddItem).toHaveBeenCalledWith(toBasketItem(baseProduct));
        expect(onOpen).not.toHaveBeenCalled();
        expect(addBtn).toHaveTextContent("ADDED");

        act(() => {
            vi.advanceTimersByTime(1800);
        });

        expect(addBtn).toHaveTextContent("ADD");
    });

    it("toggles wishlist state without opening product details", () => {
        const onOpen = vi.fn();
        const { container } = render(
            <ProductCard product={baseProduct} onOpen={onOpen} />,
        );
        const view = within(container);

        const wishBtn = view.getByRole("button", { name: /save to wishlist/i });
        expect(wishBtn).toHaveAttribute("aria-pressed", "false");

        fireEvent.click(wishBtn);

        expect(
            view.getByRole("button", { name: /remove from wishlist/i }),
        ).toHaveAttribute("aria-pressed", "true");
        expect(onOpen).not.toHaveBeenCalled();
    });

    it("opens product details on card click and Enter/Space key press on title", () => {
        const onOpen = vi.fn();
        const { container } = render(
            <ProductCard product={baseProduct} onOpen={onOpen} />,
        );
        const view = within(container);

        const titleBtn = view.getByRole("button", { name: "Organic Baby Spinach" });
        fireEvent.keyDown(titleBtn, { key: "Enter" });
        fireEvent.keyDown(titleBtn, { key: " " });
        expect(onOpen).toHaveBeenCalledTimes(2);

        fireEvent.click(view.getByRole("article"));
        expect(onOpen).toHaveBeenCalledTimes(3);
        expect(onOpen).toHaveBeenLastCalledWith(baseProduct);
    });

    it("opens hamburger dropdown and Add to adjacent basket selector, adding to open baskets and disabling locked ones", () => {
        const onOpen = vi.fn();
        const { container } = render(
            <ProductCard product={baseProduct} onOpen={onOpen} />,
        );
        const view = within(container);

        const hamburgerBtn = view.getByRole("button", {
            name: /more options for organic baby spinach/i,
        });
        fireEvent.click(hamburgerBtn);

        const addToItem = view.getByRole("menuitem", { name: /add to/i });
        fireEvent.click(addToItem);

        const openBasketBtn = view.getByRole("menuitem", {
            name: /weekly groceries/i,
        });
        const lockedBasketBtn = view.getByRole("menuitem", {
            name: /flat 4b/i,
        });

        expect(openBasketBtn).toBeEnabled();
        expect(lockedBasketBtn).toBeDisabled();

        fireEvent.click(openBasketBtn);

        expect(mockAddItemToBasket).toHaveBeenCalledTimes(1);
        expect(mockAddItemToBasket).toHaveBeenCalledWith(
            "b-open",
            {
                product_id: "B001VEG",
                product_name: "Organic Baby Spinach",
                discounted_price: "₹45",
                actual_price: "₹60",
                quantity: 1,
                img_link: "https://example.com/spinach.png",
            },
            "u-current",
        );
        expect(view.getByText("Added to Weekly Groceries")).toBeInTheDocument();
        expect(onOpen).not.toHaveBeenCalled();
    });

    it("shows empty baskets state inside Add to menu when no baskets exist", () => {
        mockBaskets = [];
        const { container } = render(<ProductCard product={baseProduct} />);
        const view = within(container);

        fireEvent.click(
            view.getByRole("button", {
                name: /more options for organic baby spinach/i,
            }),
        );
        fireEvent.click(view.getByRole("menuitem", { name: /add to/i }));

        expect(view.getByText("No baskets available")).toBeInTheDocument();
    });
});
