// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CheckoutStepper } from "./CheckoutStepper";

describe("CheckoutStepper", () => {
    afterEach(() => {
        cleanup();
    });

    it("marks current step with aria-current and allows navigating to earlier steps before confirmation", () => {
        const onGo = vi.fn();
        const { container } = render(<CheckoutStepper current={3} onGo={onGo} />);
        const view = within(container);

        const paymentItem = view.getByText("Payment").closest("li");
        expect(paymentItem).toHaveAttribute("aria-current", "step");
        expect(
            view.queryByRole("button", { name: /payment/i }),
        ).not.toBeInTheDocument();

        fireEvent.click(view.getByRole("button", { name: /delivery/i }));
        fireEvent.click(view.getByRole("button", { name: /review/i }));

        expect(onGo).toHaveBeenCalledTimes(2);
        expect(onGo).toHaveBeenNthCalledWith(1, 1);
        expect(onGo).toHaveBeenNthCalledWith(2, 2);
    });

    it("disables clicking earlier steps once on confirmation step 4", () => {
        const onGo = vi.fn();
        const { container } = render(<CheckoutStepper current={4} onGo={onGo} />);
        const view = within(container);

        const confirmItem = view.getByText("Confirmation").closest("li");
        expect(confirmItem).toHaveAttribute("aria-current", "step");
        expect(view.queryByRole("button")).not.toBeInTheDocument();
        expect(onGo).not.toHaveBeenCalled();
    });
});