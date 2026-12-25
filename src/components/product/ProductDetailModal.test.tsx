// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductSchema } from '@/types/product';
import ProductDetailModal from "./ProductDetailModal";

const { mockAddItem, mockToastSuccess, mockToastError } = vi.hoisted(() => ({
    mockAddItem: vi.fn(),
    mockToastSuccess: vi.fn(),
    mockToastError: vi.fn(),
}));

vi.mock("@/store/useBasketStore", () => ({
    useBasketStore: () => ({
        addItem: mockAddItem,
    }),
}));

vi.mock("react-hot-toast", () => ({
    default: {
        success: mockToastSuccess,
        error: mockToastError,
    },
}));

const sampleProduct: ProductSchema = {
    id: "prod-101",
    product_id: "B009TOM",
    product_name: "Heirloom Cherry Tomatoes",
    category: "FreshProduce|Vegetables|CherryTomatoes",
    discounted_price: "₹80",
    actual_price: "₹100",
    discount_percentage: "20%",
    rating: "4.5",
    rating_count: "1,250",
    about_product:
        "Farm Fresh : Harvested every morning|Sweet Flavor : Ideal for salads and roasting",
    img_link: "https://example.com/tomatoes.png",
    product_link: "https://example.com/p/tomatoes",
    user_id: "u1,u2",
    user_name: "Rohan Sharma, Priya Nair",
    review_id: "rev1,rev2",
    review_title: "Juicy and sweet,Great packaging",
    review_content: "Arrived in 9 minutes.,Zero bruised tomatoes.",
};

const relatedItem: ProductSchema = {
    ...sampleProduct,
    id: "prod-102",
    product_id: "B010BAS",
    product_name: "Sweet Italian Basil",
    discounted_price: "₹35",
    actual_price: "₹50",
    img_link: "https://example.com/basil.png",
};

describe("ProductDetailModal", () => {
    beforeEach(() => {
        mockAddItem.mockClear();
        mockToastSuccess.mockClear();
        mockToastError.mockClear();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.unstubAllGlobals();
        document.body.style.overflow = "";
    });

    it("renders nothing when product is null", () => {
        const { container } = render(
            <ProductDetailModal product={null} onClose={vi.fn()} />,
        );
        expect(container).toBeEmptyDOMElement();
    });

    it("renders product details, highlights, specs, reviews, and locks body scroll", () => {
        const { container } = render(
            <ProductDetailModal product={sampleProduct} onClose={vi.fn()} />,
        );
        const view = within(container);

        expect(
            view.getByRole("dialog", { name: "Heirloom Cherry Tomatoes" }),
        ).toBeInTheDocument();
        expect(document.body.style.overflow).toBe("hidden");

        expect(
            view.getByText("Fresh Produce › Vegetables › Cherry Tomatoes"),
        ).toBeInTheDocument();
        expect(view.getByText("₹80")).toBeInTheDocument();
        expect(view.getAllByText("₹100").length).toBeGreaterThan(0);
        expect(view.getByText("Save ₹20 (20% OFF)")).toBeInTheDocument();

        // Highlights split into bold label + text
        expect(view.getByText(/Farm Fresh:/)).toBeInTheDocument();
        expect(view.getByText(/Harvested every morning/)).toBeInTheDocument();

        // Specs
        expect(view.getByText("B009TOM")).toBeInTheDocument();
        expect(view.getByText("Fresh Produce")).toBeInTheDocument();
        expect(view.getByText("Cherry Tomatoes")).toBeInTheDocument();

        // Aligned reviews
        expect(view.getByText("Rohan Sharma")).toBeInTheDocument();
        expect(view.getByText("Juicy and sweet")).toBeInTheDocument();
        expect(view.getByText("Priya Nair")).toBeInTheDocument();
        expect(view.getByText("Great packaging")).toBeInTheDocument();
    });

    it("updates quantity with stepper bounds and adds selected quantity to basket", () => {
        vi.useFakeTimers();
        const { container } = render(
            <ProductDetailModal product={sampleProduct} onClose={vi.fn()} />,
        );
        const view = within(container);

        const decBtn = view.getByRole("button", { name: "Decrease quantity" });
        const incBtn = view.getByRole("button", { name: "Increase quantity" });

        expect(decBtn).toBeDisabled();
        expect(view.getByText("Total ₹80")).toBeInTheDocument();

        fireEvent.click(incBtn);
        fireEvent.click(incBtn);

        expect(decBtn).not.toBeDisabled();
        expect(view.getByText("Total ₹240")).toBeInTheDocument();

        const addBtn = view.getByRole("button", {
            name: /add to basket • ₹240/i,
        });
        fireEvent.click(addBtn);

        expect(mockAddItem).toHaveBeenCalledTimes(3);
        expect(mockToastSuccess).toHaveBeenCalledWith("3 × added to basket");
        expect(addBtn).toHaveTextContent("✓ Added to basket");

        act(() => {
            vi.advanceTimersByTime(1800);
        });
        expect(addBtn).toHaveTextContent("Add to Basket • ₹240");
    });

    it("closes on close button, Escape key, and backdrop click, and restores body overflow", () => {
        const onClose = vi.fn();
        const { container, unmount } = render(
            <ProductDetailModal product={sampleProduct} onClose={onClose} />,
        );
        const view = within(container);

        fireEvent.click(view.getByRole("button", { name: "Close" }));
        expect(onClose).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(document, { key: "Escape" });
        expect(onClose).toHaveBeenCalledTimes(2);

        // Clicking inside modal content should not close; clicking overlay backdrop should
        fireEvent.click(
            view.getByRole("dialog", { name: "Heirloom Cherry Tomatoes" }),
        );
        expect(onClose).toHaveBeenCalledTimes(2);

        fireEvent.click(container.firstElementChild as HTMLElement);
        expect(onClose).toHaveBeenCalledTimes(3);

        unmount();
        expect(document.body.style.overflow).toBe("");
    });

    it("copies link when Web Share API is unavailable and handles related products", async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, "share", {
            configurable: true,
            value: undefined,
        });
        Object.defineProperty(navigator, "clipboard", {
            configurable: true,
            value: { writeText },
        });

        const onSelectProduct = vi.fn();
        const { container } = render(
            <ProductDetailModal
                product={sampleProduct}
                onClose={vi.fn()}
                relatedProducts={[relatedItem]}
                onSelectProduct={onSelectProduct}
            />,
        );
        const view = within(container);

        await act(async () => {
            fireEvent.click(view.getByRole("button", { name: "Share product" }));
        });
        expect(writeText).toHaveBeenCalledWith(window.location.href);
        expect(mockToastSuccess).toHaveBeenCalledWith("Link copied");

        // Related product quick-add & select
        fireEvent.click(
            view.getByRole("button", { name: /add sweet italian basil to basket/i }),
        );
        expect(mockAddItem).toHaveBeenCalledWith(relatedItem);
        expect(mockToastSuccess).toHaveBeenCalledWith("Added to basket");

        fireEvent.click(
            view.getByRole("button", { name: /^sweet italian basil/i }),
        );
        expect(onSelectProduct).toHaveBeenCalledWith(relatedItem);
    });
});