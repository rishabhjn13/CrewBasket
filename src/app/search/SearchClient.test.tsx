// @vitest-environment jsdom
import React from "react";
import {
    cleanup,
    fireEvent,
    render,
    waitFor,
    within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductSchema } from "@/types/basket";
import SearchClient from "./SearchClient";

const { mockFetchAllProducts, mockReplace } = vi.hoisted(() => ({
    mockFetchAllProducts: vi.fn(),
    mockReplace: vi.fn(),
}));

let mockQueryParam = "";

vi.mock("next/navigation", () => ({
    useRouter: () => ({
        replace: mockReplace,
    }),
    useSearchParams: () =>
        new URLSearchParams(mockQueryParam ? `q=${mockQueryParam}` : ""),
}));

vi.mock("@/services/aws/products-client", () => ({
    fetchAllProducts: mockFetchAllProducts,
}));

vi.mock("@/utils/helpers", async () => {
    const actual = await vi.importActual<typeof import("@/utils/helpers")>(
        "@/utils/helpers",
    );
    return {
        ...actual,
        getPrice: (p: ProductSchema) => actual.parseNumber(p.discounted_price),
        getRating: (p: ProductSchema) => {
            const rating = actual.parseNumber(p.rating);
            return Number.isNaN(rating) ? 0 : rating;
        },
        getTopCategory: (category: string) => category?.split("|")[0]?.trim() ?? "",
        formatCategory: (category: string) =>
            category
                .replace(/([a-z])([A-Z])/g, "$1 $2")
                .replace(/\s*&\s*/g, " & "),
    };
});

vi.mock("@/components/layout/Navbar", () => ({
    default: () => <div data-testid="navbar" />,
}));

vi.mock("../../components/ui/LoadingSpinner", () => ({
    default: () => <div data-testid="loading-spinner" />,
}));

vi.mock("react-hot-toast", () => ({
    Toaster: () => null,
}));

vi.mock("../../components/product/ProductCard", () => ({
    default: ({
        product,
        onOpen,
    }: {
        product: ProductSchema;
        onOpen: (product: ProductSchema) => void;
    }) => (
        <div data-testid="product-card">
            <span>{product.product_name}</span>
            <button type="button" onClick={() => onOpen(product)}>
                Inspect {product.product_name}
            </button>
        </div>
    ),
}));

vi.mock("../../components/product/ProductDetailModal", () => ({
    default: ({
        product,
        onClose,
    }: {
        product: ProductSchema | null;
        onClose: () => void;
    }) =>
        product ? (
            <div role="dialog" aria-label={product.product_name}>
                <button type="button" onClick={onClose}>
                    Close modal
                </button>
            </div>
        ) : null,
}));

const makeProduct = (overrides: Partial<ProductSchema>): ProductSchema => ({
    id: overrides.id ?? "id-1",
    product_id: overrides.product_id ?? "p-1",
    product_name: overrides.product_name ?? "Fresh Tomato",
    category: overrides.category ?? "Produce|Vegetables",
    discounted_price: overrides.discounted_price ?? "₹50",
    actual_price: overrides.actual_price ?? "₹70",
    discount_percentage: overrides.discount_percentage ?? "29%",
    rating: overrides.rating ?? "4.5",
    rating_count: overrides.rating_count ?? "120",
    about_product: overrides.about_product ?? "Farm fresh",
    img_link: overrides.img_link ?? "https://example.com/1.jpg",
    product_link: overrides.product_link ?? "https://example.com/p/1",
    user_id: overrides.user_id ?? "u1",
    user_name: overrides.user_name ?? "User One",
    review_id: overrides.review_id ?? "r1",
    review_title: overrides.review_title ?? "Good",
    review_content: overrides.review_content ?? "Nice quality",
    ...overrides,
});

const sampleProducts: ProductSchema[] = [
    makeProduct({
        id: "1",
        product_id: "p-tomato",
        product_name: "Organic Tomatoes",
        category: "Produce|Vegetables",
        discounted_price: "₹40",
        rating: "4.8",
    }),
    makeProduct({
        id: "2",
        product_id: "p-banana",
        product_name: "Robusta Bananas",
        category: "Produce|Fruits",
        discounted_price: "₹60",
        rating: "4.1",
    }),
    makeProduct({
        id: "3",
        product_id: "p-milk",
        product_name: "Toned Milk",
        category: "Dairy|Milk",
        discounted_price: "₹55",
        rating: "3.4",
    }),
];

describe("SearchClient", () => {
    beforeEach(() => {
        mockQueryParam = "";
        mockFetchAllProducts.mockReset();
        mockReplace.mockClear();
    });

    afterEach(() => {
        cleanup();
    });

    it("shows loading spinner initially and renders fetched products with category filters", async () => {
        let resolveProducts!: (value: ProductSchema[]) => void;
        mockFetchAllProducts.mockReturnValueOnce(
            new Promise<ProductSchema[]>((resolve) => {
                resolveProducts = resolve;
            }),
        );

        const { container } = render(<SearchClient />);
        const view = within(container);

        expect(view.getByTestId("loading-spinner")).toBeInTheDocument();

        resolveProducts(sampleProducts);

        await waitFor(() => {
            expect(view.queryByTestId("loading-spinner")).not.toBeInTheDocument();
        });

        expect(view.getByText("Organic Tomatoes")).toBeInTheDocument();
        expect(view.getByText("Robusta Bananas")).toBeInTheDocument();
        expect(view.getByText("Toned Milk")).toBeInTheDocument();

        const sidebar = view.getByLabelText("Filters");
        fireEvent.click(within(sidebar).getByRole("button", { name: /dairy/i }));

        expect(view.getByText("Toned Milk")).toBeInTheDocument();
        expect(view.queryByText("Organic Tomatoes")).not.toBeInTheDocument();
        expect(view.queryByText("Robusta Bananas")).not.toBeInTheDocument();
    });

    it("searches, sorts, and resets filters with Clear all", async () => {
        mockFetchAllProducts.mockResolvedValueOnce(sampleProducts);

        const { container } = render(<SearchClient />);
        const view = within(container);

        await waitFor(() => {
            expect(view.getByText("Organic Tomatoes")).toBeInTheDocument();
        });

        const searchInput = view.getByRole("searchbox", {
            name: /search products/i,
        });
        fireEvent.change(searchInput, { target: { value: "Tomatoes" } });
        fireEvent.click(view.getByRole("button", { name: "Search" }));

        expect(view.getByText("Organic Tomatoes")).toBeInTheDocument();
        expect(view.queryByText("Robusta Bananas")).not.toBeInTheDocument();
        expect(mockReplace).toHaveBeenCalledWith("?q=Tomatoes", { scroll: false });

        // Clearing search input restores full pool
        fireEvent.change(searchInput, { target: { value: "" } });
        expect(view.getByText("Robusta Bananas")).toBeInTheDocument();

        // Apply min price filter and Clear all
        fireEvent.change(view.getByLabelText("Minimum price"), {
            target: { value: "58" },
        });
        expect(view.getByText("Robusta Bananas")).toBeInTheDocument();
        expect(view.queryByText("Organic Tomatoes")).not.toBeInTheDocument();

        fireEvent.click(view.getByRole("button", { name: "Clear all" }));
        expect(view.getByText("Organic Tomatoes")).toBeInTheDocument();
        expect(view.getByText("Toned Milk")).toBeInTheDocument();
    });

    it("handles no matching results and opens/closes product detail modal", async () => {
        mockFetchAllProducts.mockResolvedValueOnce(sampleProducts);

        const { container } = render(<SearchClient />);
        const view = within(container);

        await waitFor(() => {
            expect(view.getByText("Organic Tomatoes")).toBeInTheDocument();
        });

        fireEvent.change(view.getByLabelText("Minimum price"), {
            target: { value: "999" },
        });
        expect(view.getByText("No products found")).toBeInTheDocument();

        fireEvent.click(view.getByRole("button", { name: "Clear all filters" }));
        expect(view.getByText("Organic Tomatoes")).toBeInTheDocument();

        fireEvent.click(
            view.getByRole("button", { name: "Inspect Organic Tomatoes" }),
        );
        expect(
            view.getByRole("dialog", { name: "Organic Tomatoes" }),
        ).toBeInTheDocument();

        fireEvent.click(view.getByRole("button", { name: "Close modal" }));
        expect(
            view.queryByRole("dialog", { name: "Organic Tomatoes" }),
        ).not.toBeInTheDocument();
    });

    it("handles fetchAllProducts rejection without crashing", async () => {
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => { });
        mockFetchAllProducts.mockRejectedValueOnce(new Error("Network error"));

        const { container } = render(<SearchClient />);
        const view = within(container);

        await waitFor(() => {
            expect(view.queryByTestId("loading-spinner")).not.toBeInTheDocument();
        });

        expect(view.getByText("No products found")).toBeInTheDocument();
        errorSpy.mockRestore();
    });

    describe("page header and search box", () => {
        const renderLoaded = async () => {
            mockFetchAllProducts.mockResolvedValueOnce(sampleProducts);
            const { container } = render(<SearchClient />);
            const view = within(container);
            await waitFor(() => {
                expect(view.getByText("Organic Tomatoes")).toBeInTheDocument();
            });
            return { container, view };
        };

        it("shows a title and how many products can be searched", async () => {
            const { view } = await renderLoaded();

            expect(
                view.getByRole("heading", { level: 1, name: "Find your groceries" }),
            ).toBeInTheDocument();
            expect(view.getByText(/search 3 products/i)).toBeInTheDocument();
        });

        it("draws icons instead of emoji", async () => {
            const { container } = await renderLoaded();

            expect(container.querySelectorAll("svg").length).toBeGreaterThan(5);
            expect(container.textContent).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
        });

        it("starts with the query from the URL", async () => {
            mockQueryParam = "Tomatoes";
            const { view } = await renderLoaded();

            expect(view.getByRole("searchbox", { name: /search products/i })).toHaveValue("Tomatoes");
            expect(view.queryByText("Robusta Bananas")).not.toBeInTheDocument();
            expect(view.getByText(/result.* for/i)).toHaveTextContent("1 result for “Tomatoes”");
        });

        it("counts products without a query", async () => {
            const { view } = await renderLoaded();

            expect(view.getByText(/products?$/)).toHaveTextContent("3 products");
        });

        it("searches when Enter is pressed", async () => {
            const { view } = await renderLoaded();
            const input = view.getByRole("searchbox", { name: /search products/i });

            fireEvent.change(input, { target: { value: "Tomatoes" } });
            fireEvent.keyDown(input, { key: "Enter" });

            expect(view.queryByText("Robusta Bananas")).not.toBeInTheDocument();
            expect(mockReplace).toHaveBeenCalledWith("?q=Tomatoes", { scroll: false });
        });

        it("shows the clear button only when there is text", async () => {
            const { view } = await renderLoaded();
            expect(view.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();

            fireEvent.change(view.getByRole("searchbox", { name: /search products/i }), {
                target: { value: "milk" },
            });

            expect(view.getByRole("button", { name: "Clear search" })).toBeInTheDocument();
        });

        it("clears the search, shows every product and refocuses the box", async () => {
            const { view } = await renderLoaded();
            const input = view.getByRole("searchbox", { name: /search products/i });
            fireEvent.change(input, { target: { value: "Tomatoes" } });
            fireEvent.click(view.getByRole("button", { name: "Search" }));
            expect(view.queryByText("Robusta Bananas")).not.toBeInTheDocument();

            fireEvent.click(view.getByRole("button", { name: "Clear search" }));

            expect(input).toHaveValue("");
            expect(input).toHaveFocus();
            expect(view.getByText("Robusta Bananas")).toBeInTheDocument();
            expect(mockReplace).toHaveBeenLastCalledWith("?", { scroll: false });
        });
    });

    describe("filters and sorting", () => {
        const renderLoaded = async () => {
            mockFetchAllProducts.mockResolvedValueOnce(sampleProducts);
            const { container } = render(<SearchClient />);
            const view = within(container);
            await waitFor(() => {
                expect(view.getByText("Organic Tomatoes")).toBeInTheDocument();
            });
            return view;
        };

        const cardNames = (view: ReturnType<typeof within>) =>
            view.getAllByTestId("product-card").map((card: HTMLElement) => card.textContent?.split("Inspect")[0]);

        it("lists categories with their counts and marks the chosen one", async () => {
            const view = await renderLoaded();
            const sidebar = within(view.getByLabelText("Filters"));

            expect(sidebar.getByRole("button", { name: /^All\s*3$/ })).toHaveAttribute("aria-pressed", "true");
            expect(sidebar.getByRole("button", { name: /^Produce\s*2$/ })).toHaveAttribute("aria-pressed", "false");

            fireEvent.click(sidebar.getByRole("button", { name: /^Produce/ }));

            expect(sidebar.getByRole("button", { name: /^Produce/ })).toHaveAttribute("aria-pressed", "true");
            expect(cardNames(view)).toEqual(["Organic Tomatoes", "Robusta Bananas"]);
        });

        it("hides Clear all until a filter is active", async () => {
            const view = await renderLoaded();
            expect(view.queryByRole("button", { name: "Clear all" })).not.toBeInTheDocument();

            fireEvent.change(view.getByLabelText("Maximum price"), { target: { value: "100" } });

            expect(view.getByRole("button", { name: "Clear all" })).toBeInTheDocument();
        });

        it("shows removable tags for the active filters", async () => {
            const view = await renderLoaded();

            fireEvent.change(view.getByLabelText("Minimum price"), { target: { value: "58" } });
            fireEvent.change(view.getByLabelText("Maximum price"), { target: { value: "100" } });

            const tags = within(view.getByLabelText("Active filters"));
            expect(tags.getByText("Min ₹58")).toBeInTheDocument();
            expect(tags.getByText("Max ₹100")).toBeInTheDocument();
            expect(cardNames(view)).toEqual(["Robusta Bananas"]);

            fireEvent.click(view.getByRole("button", { name: "Remove filter: Min ₹58" }));

            expect(view.queryByText("Min ₹58")).not.toBeInTheDocument();
            expect(cardNames(view)).toEqual(["Organic Tomatoes", "Robusta Bananas", "Toned Milk"]);
        });

        it("filters by minimum rating", async () => {
            const view = await renderLoaded();

            fireEvent.click(view.getByRole("radio", { name: "4 & up" }));

            expect(cardNames(view)).toEqual(["Organic Tomatoes", "Robusta Bananas"]);
            expect(view.getByText("4+ stars")).toBeInTheDocument();

            fireEvent.click(view.getByRole("radio", { name: "4.5 & up" }));
            expect(cardNames(view)).toEqual(["Organic Tomatoes"]);

            fireEvent.click(view.getByRole("radio", { name: "Any rating" }));
            expect(cardNames(view)).toHaveLength(3);
        });

        it("offers every sort order", async () => {
            const view = await renderLoaded();
            const sort = view.getByRole("combobox", { name: "Sort products" });

            expect(within(sort).getAllByRole("option").map((o) => o.textContent)).toEqual([
                "Relevance",
                "Price: Low → High",
                "Price: High → Low",
                "Top Rated",
                "Name A–Z",
            ]);
        });

        it.each([
            ["price-asc", ["Organic Tomatoes", "Toned Milk", "Robusta Bananas"]],
            ["price-desc", ["Robusta Bananas", "Toned Milk", "Organic Tomatoes"]],
            ["rating", ["Organic Tomatoes", "Robusta Bananas", "Toned Milk"]],
            ["name", ["Organic Tomatoes", "Robusta Bananas", "Toned Milk"]],
        ])("sorts by %s", async (value, expected) => {
            const view = await renderLoaded();

            fireEvent.change(view.getByRole("combobox", { name: "Sort products" }), {
                target: { value },
            });

            expect(cardNames(view)).toEqual(expected);
        });

        it("Clear all also resets the sort and the search box", async () => {
            const view = await renderLoaded();
            fireEvent.change(view.getByRole("combobox", { name: "Sort products" }), {
                target: { value: "price-desc" },
            });
            fireEvent.change(view.getByLabelText("Minimum price"), { target: { value: "58" } });

            fireEvent.click(view.getByRole("button", { name: "Clear all" }));

            expect(view.getByRole("combobox", { name: "Sort products" })).toHaveValue("relevance");
            expect(view.getByLabelText("Minimum price")).toHaveValue(null);
            expect(mockReplace).toHaveBeenLastCalledWith("?", { scroll: false });
        });
    });

    describe("filters on small screens", () => {
        it("toggles the filter panel and shows how many filters are on", async () => {
            mockFetchAllProducts.mockResolvedValueOnce(sampleProducts);
            const { container } = render(<SearchClient />);
            const view = within(container);
            await waitFor(() => {
                expect(view.getByText("Organic Tomatoes")).toBeInTheDocument();
            });

            const toggle = view.getByRole("button", { name: "Show filters" });
            expect(toggle).toHaveAttribute("aria-expanded", "false");
            expect(toggle).toHaveAttribute("aria-controls", "search-filters");
            expect(view.getByLabelText("Filters")).toHaveAttribute("id", "search-filters");

            fireEvent.click(toggle);
            expect(view.getByRole("button", { name: "Hide filters" })).toHaveAttribute("aria-expanded", "true");

            fireEvent.change(view.getByLabelText("Minimum price"), { target: { value: "58" } });
            fireEvent.click(view.getByRole("radio", { name: "3 & up" }));

            expect(view.getByRole("button", { name: /^Hide filters\s*2$/ })).toBeInTheDocument();
        });
    });
});