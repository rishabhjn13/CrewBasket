// @vitest-environment jsdom
import React from "react";
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Footer from "./Footer";

vi.mock("next/link", () => ({
    default: ({
        children,
        href,
        ...rest
    }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

describe("Footer", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-12-04T12:00:00Z"));
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it("renders brand info, tagline, app badges, and social links", () => {
        const { container } = render(<Footer />);
        const view = within(container);

        expect(
            view.getByRole("link", { name: /CrewBasket home/i }),
        ).toHaveAttribute("href", "/");
        expect(
            view.getByText(
                "Fresh vegetables & groceries delivered to your door in minutes.",
            ),
        ).toBeInTheDocument();

        expect(view.getByRole("link", { name: /app store/i })).toHaveAttribute(
            "href",
            "#",
        );
        expect(view.getByRole("link", { name: /google play/i })).toHaveAttribute(
            "href",
            "#",
        );

        for (const label of ["Instagram", "Twitter / X", "LinkedIn", "YouTube"]) {
            expect(view.getByRole("link", { name: label })).toHaveAttribute(
                "href",
                "#",
            );
        }
    });

    it("renders all footer column headings and navigation links", () => {
        const { container } = render(<Footer />);
        const view = within(container);

        expect(view.getByText("Company")).toBeInTheDocument();
        expect(view.getByText("Support")).toBeInTheDocument();
        expect(view.getByText("Legal")).toBeInTheDocument();

        expect(view.getByRole("link", { name: "About Us" })).toHaveAttribute(
            "href",
            "#",
        );
        expect(view.getByRole("link", { name: "Careers" })).toHaveAttribute(
            "href",
            "#",
        );
        expect(view.getByRole("link", { name: "Blog" })).toHaveAttribute(
            "href",
            "#",
        );
        expect(view.getByRole("link", { name: "Press" })).toHaveAttribute(
            "href",
            "#",
        );

        expect(view.getByRole("link", { name: "Help Centre" })).toHaveAttribute(
            "href",
            "#",
        );
        expect(view.getByRole("link", { name: "Track Orders" })).toHaveAttribute(
            "href",
            "/track-orders",
        );
        expect(view.getByRole("link", { name: "Write to Us" })).toHaveAttribute(
            "href",
            "/write-to-us",
        );
        expect(view.getByRole("link", { name: "Returns" })).toHaveAttribute(
            "href",
            "#",
        );

        expect(view.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
            "href",
            "#",
        );
        expect(
            view.getByRole("link", { name: "Terms of Service" }),
        ).toHaveAttribute("href", "#");
        expect(view.getByRole("link", { name: "Cookie Policy" })).toHaveAttribute(
            "href",
            "#",
        );
        expect(view.getByRole("link", { name: "Refund Policy" })).toHaveAttribute(
            "href",
            "#",
        );
    });

    it("renders the current copyright year, origin note, and FSSAI license", () => {
        const { container } = render(<Footer />);
        const view = within(container);

        expect(
            view.getByText(
                "© 2026 CrewBasket Technologies Pvt. Ltd. All rights reserved.",
            ),
        ).toBeInTheDocument();
        expect(view.getByText(/in india/i)).toBeInTheDocument();
        expect(
            view.getByText(/FSSAI Licensed · Reg\. No\. 10020042009941/i),
        ).toBeInTheDocument();
    });
});