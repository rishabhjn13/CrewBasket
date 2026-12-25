// @vitest-environment jsdom
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import LoadingSpinner from "./LoadingSpinner";

describe("LoadingSpinner", () => {
    afterEach(() => {
        cleanup();
    });

    it("renders status live region, heading, subtext, and decorative visuals", () => {
        const { container } = render(<LoadingSpinner />);
        const view = within(container);

        const status = view.getByRole("status");
        expect(status).toHaveAttribute("aria-live", "polite");

        expect(
            view.getByRole("heading", { name: /fresh groceries on the way/i }),
        ).toBeInTheDocument();
        expect(
            view.getByText("Usually takes 10 seconds or less"),
        ).toBeInTheDocument();

        // Decorative animations and icons are hidden from assistive tech
        expect(status.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(0);
        expect(status.querySelectorAll("svg").length).toBe(6);
    });
});