// @vitest-environment jsdom
import React from "react";
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthHeader from "./AuthHeader";

let mockPathname: string | null = "/auth/login";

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

vi.mock("next/navigation", () => ({
    usePathname: () => mockPathname,
}));

describe("AuthHeader", () => {
    beforeEach(() => {
        mockPathname = "/auth/login";
    });

    afterEach(() => {
        cleanup();
    });

    it("renders a banner with a labelled navigation landmark", () => {
        const { container } = render(<AuthHeader />);
        const view = within(container);

        expect(view.getByRole("banner")).toBeInTheDocument();
        expect(
            view.getByRole("navigation", { name: /authentication/i }),
        ).toBeInTheDocument();
    });

    it("renders the brand link to the home page", () => {
        const { container } = render(<AuthHeader />);
        const view = within(container);

        const brand = view.getByRole("link", { name: /CrewBasket home/i });
        expect(brand).toHaveAttribute("href", "/");
        expect(within(brand).getByText(/CrewBasket/i)).toBeInTheDocument();
    });

    it("renders login mode by default and links to signup", () => {
        const { container } = render(<AuthHeader />);
        const view = within(container);

        expect(view.getByText(/don't have an account\?/i)).toBeInTheDocument();
        expect(view.getByRole("link", { name: /sign up/i })).toHaveAttribute(
            "href",
            "/auth/signup",
        );
        expect(view.getByText("Secure sign in")).toBeInTheDocument();
    });

    it("infers register mode when pathname starts with /auth/signup", () => {
        mockPathname = "/auth/signup";
        const { container } = render(<AuthHeader />);
        const view = within(container);

        expect(view.getByText(/already have an account\?/i)).toBeInTheDocument();
        expect(view.getByRole("link", { name: /log in/i })).toHaveAttribute(
            "href",
            "/auth/login",
        );
        expect(view.getByText("Secure sign up")).toBeInTheDocument();
    });

    it("treats nested signup routes as register mode", () => {
        mockPathname = "/auth/signup/verify-email";
        const { container } = render(<AuthHeader />);
        const view = within(container);

        expect(view.getByText(/already have an account\?/i)).toBeInTheDocument();
        expect(view.getByRole("link", { name: /log in/i })).toBeInTheDocument();
    });

    it.each([
        ["a null pathname", null],
        ["an unrelated pathname", "/"],
    ])("falls back to login mode for %s", (_label, pathname) => {
        mockPathname = pathname;
        const { container } = render(<AuthHeader />);
        const view = within(container);

        expect(view.getByText(/don't have an account\?/i)).toBeInTheDocument();
        expect(view.getByRole("link", { name: /sign up/i })).toHaveAttribute(
            "href",
            "/auth/signup",
        );
    });

    it("only shows the link for the opposite mode", () => {
        const { container } = render(<AuthHeader />);
        const view = within(container);

        expect(view.queryByRole("link", { name: /log in/i })).not.toBeInTheDocument();
    });

    it("lets explicit variant prop override the current pathname", () => {
        mockPathname = "/auth/signup";
        const { container, rerender } = render(<AuthHeader variant="login" />);
        let view = within(container);

        expect(view.getByText(/don't have an account\?/i)).toBeInTheDocument();
        expect(view.getByRole("link", { name: /sign up/i })).toHaveAttribute(
            "href",
            "/auth/signup",
        );

        mockPathname = "/auth/login";
        rerender(<AuthHeader variant="register" />);
        view = within(container);

        expect(view.getByText(/already have an account\?/i)).toBeInTheDocument();
        expect(view.getByRole("link", { name: /log in/i })).toHaveAttribute(
            "href",
            "/auth/login",
        );
    });
});