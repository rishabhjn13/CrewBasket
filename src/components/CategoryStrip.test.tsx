// @vitest-environment jsdom
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CategoryStrip, { CATEGORIES, type Category } from "./Category";

describe("CategoryStrip", () => {
    afterEach(() => {
        cleanup();
    });

    it("renders section heading, subtext, and all category items", () => {
        const { container } = render(<CategoryStrip />);
        const view = within(container);

        expect(view.getByText("Browse by category")).toBeInTheDocument();
        expect(
            view.getByRole("heading", { name: "What do you need today?" }),
        ).toBeInTheDocument();
        expect(
            view.getByText("From snacks to staples, everything in one place."),
        ).toBeInTheDocument();

        const buttons = view.getAllByRole("button");
        expect(buttons).toHaveLength(CATEGORIES.length);

        for (const cat of CATEGORIES) {
            expect(
                view.getByRole("button", {
                    name: `Browse ${cat.name}, ${cat.count} items`,
                }),
            ).toBeInTheDocument();
        }
    });

    it("calls onSelect with the clicked category and works without onSelect", () => {
        const firstCategory: Category = CATEGORIES[0];
        const onSelect = vi.fn();

        const { container, rerender } = render(
            <CategoryStrip onSelect={onSelect} />,
        );
        let view = within(container);

        const firstBtn = view.getByRole("button", {
            name: `Browse ${firstCategory.name}, ${firstCategory.count} items`,
        });
        fireEvent.click(firstBtn);

        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(onSelect).toHaveBeenCalledWith(firstCategory);

        // Clicking without onSelect should not throw
        rerender(<CategoryStrip />);
        view = within(container);
        expect(() =>
            fireEvent.click(
                view.getByRole("button", {
                    name: `Browse ${firstCategory.name}, ${firstCategory.count} items`,
                }),
            ),
        ).not.toThrow();
    });
});