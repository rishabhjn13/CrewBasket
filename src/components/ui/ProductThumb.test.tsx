// @vitest-environment jsdom
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ProductThumb } from "./ProductThumb";

describe("ProductThumb", () => {
    afterEach(() => {
        cleanup();
    });

    it("renders default fallback when src is omitted and switches on image error", () => {
        const { container, rerender } = render(<ProductThumb alt="Spinach" />);
        let view = within(container);

        expect(view.queryByRole("img")).toBeNull();
        expect(view.getByText("🛒")).toBeInTheDocument();

        rerender(
            <ProductThumb
                src="https://example.com/spinach.jpg"
                alt="Spinach"
                fallback={<span>No image</span>}
            />,
        );
        view = within(container);

        const img = view.getByRole("img", { name: "Spinach" });
        expect(img).toHaveAttribute("src", "https://example.com/spinach.jpg");

        fireEvent.error(img);
        expect(view.queryByRole("img", { name: "Spinach" })).toBeNull();
        expect(view.getByText("No image")).toBeInTheDocument();
    });
});