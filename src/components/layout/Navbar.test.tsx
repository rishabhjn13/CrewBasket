// @vitest-environment jsdom
import React from "react";
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Navbar from "./Navbar";

type MockUser = {
    uid: string;
    displayName?: string | null;
    photoURL?: string | null;
} | null;

type MockBasketItem = {
    product_id: string;
    product_name: string;
    discounted_price: string;
    actual_price: string;
    quantity: number;
};

type MockBasket = {
    id: string;
    name?: string;
    items: MockBasketItem[];
};

let mockUser: MockUser = null;
let mockBaskets: MockBasket[] = [];
let mockIsBasketOpen = false;
const mockOpenBasket = vi.fn();
const mockCloseBasket = vi.fn();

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

vi.mock("next/image", () => ({
    default: ({
        src,
        alt,
        width,
        height,
        className,
    }: {
        src: string;
        alt: string;
        width?: number;
        height?: number;
        className?: string;
    }) => (
        <span
            data-testid="next-image"
            data-src={src}
            data-alt={alt}
            data-width={width}
            data-height={height}
            className={className}
        />
    ),
}));

vi.mock("../basket/BasketsModal", () => ({
    default: ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) =>
        isOpen ? (
            <div data-testid="baskets-modal">
                <button type="button" onClick={onClose}>
                    Close basket
                </button>
            </div>
        ) : null,
}));

vi.mock("@/store/useAuthStore", () => ({
    useAuthStore: (selector: (state: { user: MockUser }) => unknown) =>
        selector({ user: mockUser }),
}));

vi.mock("@/store/useBasketStore", () => ({
    useBasketStore: () => ({
        isBasketOpen: mockIsBasketOpen,
        openBasket: mockOpenBasket,
        closeBasket: mockCloseBasket,
    }),
}));

vi.mock("@/store/useBasketsStore", () => ({
    useBasketsStore: (selector: (state: { baskets: MockBasket[] }) => unknown) =>
        selector({ baskets: mockBaskets }),
}));

const makeItem = (overrides: Partial<MockBasketItem> = {}): MockBasketItem => ({
    product_id: "tomato-1",
    product_name: "Fresh Tomato",
    discounted_price: "₹40",
    actual_price: "₹50",
    quantity: 1,
    ...overrides,
});

describe("Navbar", () => {
    const getCurrentPositionMock = vi.fn();
    const fetchMock = vi.fn();

    const setGeolocation = (value: unknown) =>
        Object.defineProperty(navigator, "geolocation", {
            configurable: true,
            value,
        });

    const setScrollY = (value: number) =>
        Object.defineProperty(window, "scrollY", {
            configurable: true,
            value,
        });

    /** Geolocation succeeds immediately with fixed coordinates. */
    const mockLocationFound = () =>
        getCurrentPositionMock.mockImplementation((success) => {
            success({ coords: { latitude: 28.688, longitude: 77.14 } });
        });

    const mockAddressResponse = (address?: Record<string, string>) =>
        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => (address ? { address } : {}),
        });

    const getToggle = () =>
        screen.getByRole("button", { name: /(open|close) menu/i });

    const getDrawer = () =>
        document.getElementById(getToggle().getAttribute("aria-controls") ?? "")!;

    beforeEach(() => {
        mockUser = null;
        mockBaskets = [];
        mockIsBasketOpen = false;
        mockOpenBasket.mockClear();
        mockCloseBasket.mockClear();
        getCurrentPositionMock.mockReset();
        // Default: location request never resolves
        getCurrentPositionMock.mockImplementation(() => { });
        fetchMock.mockReset();

        setGeolocation({ getCurrentPosition: getCurrentPositionMock });
        setScrollY(0);
        vi.stubGlobal("fetch", fetchMock);
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
        document.body.style.overflow = "";
    });

    describe("guest", () => {
        it("renders logo, nav links, search link and guest actions", () => {
            render(<Navbar />);

            expect(
                screen.getByRole("link", { name: /CrewBasket home/i }),
            ).toHaveAttribute("href", "/");
            expect(screen.getByRole("link", { name: "Explore" })).toHaveAttribute(
                "href",
                "/#categories",
            );
            expect(screen.getByRole("link", { name: "Offers" })).toHaveAttribute(
                "href",
                "/#deals",
            );
            expect(
                screen.getByRole("link", { name: "How it works" }),
            ).toHaveAttribute("href", "/#how-it-works");
            expect(
                screen.getByRole("link", { name: /search products/i }),
            ).toHaveAttribute("href", "/search");
            expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute(
                "href",
                "/auth/login",
            );
            expect(screen.getByRole("link", { name: /order now/i })).toHaveAttribute(
                "href",
                "/search",
            );
        });

        it("does not render basket or profile controls", () => {
            render(<Navbar />);

            expect(
                screen.queryByRole("button", { name: /^basket/i }),
            ).not.toBeInTheDocument();
            expect(
                screen.queryByRole("link", { name: /^account/i }),
            ).not.toBeInTheDocument();
        });
    });

    describe("location", () => {
        it("shows a detecting state while the location request is pending", () => {
            render(<Navbar />);

            expect(screen.getAllByText("Detecting location...").length).toBeGreaterThan(0);
            expect(
                screen.getByRole("button", { name: /update location/i }),
            ).toBeDisabled();
        });

        it("reverse-geocodes the position into an address", async () => {
            mockLocationFound();
            mockAddressResponse({
                suburb: "Pitampura",
                city: "Delhi",
                state: "Delhi",
                postcode: "110034",
            });

            render(<Navbar />);

            await waitFor(() => {
                expect(
                    screen.getAllByText("Pitampura, Delhi, Delhi, 110034").length,
                ).toBeGreaterThan(0);
            });

            const requestedUrl = String(fetchMock.mock.calls[0][0]);
            expect(requestedUrl).toContain("nominatim.openstreetmap.org/reverse");
            expect(requestedUrl).toContain("lat=28.688");
            expect(requestedUrl).toContain("lon=77.14");
            expect(
                screen.getByRole("button", { name: /update location/i }),
            ).toBeEnabled();
        });

        it("falls back through road, town and county fields", async () => {
            mockLocationFound();
            mockAddressResponse({
                road: "MG Road",
                town: "Gurugram",
                state: "Haryana",
            });

            render(<Navbar />);

            await waitFor(() => {
                expect(
                    screen.getAllByText("MG Road, Gurugram, Haryana").length,
                ).toBeGreaterThan(0);
            });
        });

        it.each([
            [1, "Location access denied"],
            [2, "Location unavailable"],
            [3, "Location timed out"],
            [99, "Unable to retrieve location"],
        ])("shows a message for geolocation error code %i", async (code, message) => {
            getCurrentPositionMock.mockImplementation((_success, error) => {
                error?.({ code });
            });

            render(<Navbar />);

            await waitFor(() => {
                expect(screen.getAllByText(message).length).toBeGreaterThan(0);
            });
            expect(
                screen.getByRole("button", { name: /update location/i }),
            ).toBeEnabled();
        });

        it("handles browsers without geolocation support", async () => {
            setGeolocation(undefined);

            render(<Navbar />);

            await waitFor(() => {
                expect(screen.getAllByText("Location unavailable").length).toBeGreaterThan(0);
            });
        });

        it("shows an error when the geocoding request is not ok", async () => {
            mockLocationFound();
            fetchMock.mockResolvedValue({ ok: false, json: async () => ({}) });

            render(<Navbar />);

            await waitFor(() => {
                expect(screen.getAllByText("Failed to fetch address").length).toBeGreaterThan(0);
            });
        });

        it("shows an error when the geocoding request rejects", async () => {
            mockLocationFound();
            fetchMock.mockRejectedValue(new Error("Network error"));

            render(<Navbar />);

            await waitFor(() => {
                expect(screen.getAllByText("Failed to fetch address").length).toBeGreaterThan(0);
            });
        });

        it("handles responses with no address or an empty address", async () => {
            mockLocationFound();
            mockAddressResponse(undefined);

            const { unmount } = render(<Navbar />);

            await waitFor(() => {
                expect(
                    screen.getAllByText("Could not determine address").length,
                ).toBeGreaterThan(0);
            });
            unmount();

            fetchMock.mockReset();
            mockAddressResponse({});
            render(<Navbar />);

            await waitFor(() => {
                expect(screen.getAllByText("Address not found").length).toBeGreaterThan(0);
            });
        });

        it("requests the location again when the update button is clicked", async () => {
            mockLocationFound();
            mockAddressResponse({ city: "Delhi", state: "Delhi" });

            render(<Navbar />);

            const updateBtn = screen.getByRole("button", { name: /update location/i });
            await waitFor(() => expect(updateBtn).toBeEnabled());
            expect(getCurrentPositionMock).toHaveBeenCalledTimes(1);

            fireEvent.click(updateBtn);

            expect(getCurrentPositionMock).toHaveBeenCalledTimes(2);
            expect(updateBtn).toBeDisabled();
            await waitFor(() => expect(updateBtn).toBeEnabled());
        });
    });

    describe("scroll state", () => {
        it("starts unscrolled and reacts to scrolling", () => {
            render(<Navbar />);
            const nav = screen.getByRole("navigation", { name: /main/i });

            expect(nav).toHaveAttribute("data-scrolled", "false");

            setScrollY(120);
            act(() => {
                fireEvent.scroll(window);
            });
            expect(nav).toHaveAttribute("data-scrolled", "true");

            setScrollY(0);
            act(() => {
                fireEvent.scroll(window);
            });
            expect(nav).toHaveAttribute("data-scrolled", "false");
        });

        it("is already scrolled on first render when the page loads mid-scroll", () => {
            setScrollY(300);

            render(<Navbar />);

            expect(screen.getByRole("navigation", { name: /main/i })).toHaveAttribute(
                "data-scrolled",
                "true",
            );
        });
    });

    describe("signed-in user", () => {
        beforeEach(() => {
            mockUser = {
                uid: "u-1",
                displayName: "Rishabh Jain",
                photoURL: "https://example.com/avatar.png",
            };
        });

        it("shows the profile link with first name and avatar, and hides guest actions", () => {
            render(<Navbar />);

            const profile = screen.getByRole("link", { name: /account, rishabh jain/i });
            expect(profile).toHaveAttribute("href", "/dashboard");
            expect(within(profile).getByText("Rishabh")).toBeInTheDocument();

            const avatar = within(profile).getByTestId("next-image");
            expect(avatar).toHaveAttribute("data-src", "https://example.com/avatar.png");
            expect(avatar).toHaveAttribute("data-alt", "Profile");

            expect(screen.queryByRole("link", { name: /sign in/i })).not.toBeInTheDocument();
            expect(screen.queryByRole("link", { name: /order now/i })).not.toBeInTheDocument();
        });

        it("shows initials instead of an image when there is no photo", () => {
            mockUser = { uid: "u-1", displayName: "Rishabh Jain", photoURL: null };

            render(<Navbar />);

            expect(screen.queryAllByTestId("next-image")).toHaveLength(0);
            expect(screen.getAllByText("RJ").length).toBeGreaterThan(0);
        });

        it("falls back to a generic profile label without a display name", () => {
            mockUser = { uid: "u-1", displayName: null, photoURL: null };

            render(<Navbar />);

            const profile = screen.getByRole("link", { name: /account, profile/i });
            expect(within(profile).getByText("Profile")).toBeInTheDocument();
            expect(screen.getAllByText("U").length).toBeGreaterThan(0);
        });

        it("shows the total basket quantity across baskets and opens the basket modal", () => {
            mockBaskets = [
                {
                    id: "b-1",
                    items: [makeItem({ product_id: "tomato-1", quantity: 2 })],
                },
                {
                    id: "b-2",
                    items: [makeItem({ product_id: "spinach-1", product_name: "Palak", quantity: 3 })],
                },
            ];

            render(<Navbar />);

            const basketBtn = screen.getByRole("button", { name: "Basket, 5 items" });
            expect(within(basketBtn).getByText("5")).toBeInTheDocument();

            fireEvent.click(basketBtn);
            expect(mockOpenBasket).toHaveBeenCalledTimes(1);
        });

        it("uses singular wording for a single item", () => {
            mockBaskets = [{ id: "b-1", items: [makeItem({ quantity: 1 })] }];

            render(<Navbar />);

            expect(
                screen.getByRole("button", { name: "Basket, 1 item" }),
            ).toBeInTheDocument();
        });

        it("hides the basket badge when the basket is empty", () => {
            render(<Navbar />);

            const basketBtn = screen.getByRole("button", { name: "Basket, 0 items" });
            expect(within(basketBtn).queryByText("0")).not.toBeInTheDocument();
        });

        it("renders the basket modal when open and closes it through the store", () => {
            mockIsBasketOpen = true;

            render(<Navbar />);

            expect(screen.getByTestId("baskets-modal")).toBeInTheDocument();

            fireEvent.click(screen.getByRole("button", { name: /close basket/i }));
            expect(mockCloseBasket).toHaveBeenCalledTimes(1);
        });
    });

    describe("mobile drawer", () => {
        it("is closed and hidden from assistive tech by default", () => {
            render(<Navbar />);

            const toggle = getToggle();
            expect(toggle).toHaveAttribute("aria-label", "Open menu");
            expect(toggle).toHaveAttribute("aria-expanded", "false");
            expect(getDrawer()).toHaveAttribute("aria-hidden", "true");
            expect(document.body.style.overflow).toBe("");
        });

        it("opens and closes with the toggle and locks body scroll while open", () => {
            render(<Navbar />);

            const toggle = getToggle();

            fireEvent.click(toggle);
            expect(toggle).toHaveAttribute("aria-label", "Close menu");
            expect(toggle).toHaveAttribute("aria-expanded", "true");
            expect(getDrawer()).toHaveAttribute("aria-hidden", "false");
            expect(document.body.style.overflow).toBe("hidden");

            fireEvent.click(toggle);
            expect(toggle).toHaveAttribute("aria-expanded", "false");
            expect(getDrawer()).toHaveAttribute("aria-hidden", "true");
            expect(document.body.style.overflow).toBe("");
        });

        it("closes on an outside click but not on a click inside the navbar", () => {
            render(<Navbar />);

            const toggle = getToggle();
            fireEvent.click(toggle);

            fireEvent.mouseDown(getDrawer());
            expect(toggle).toHaveAttribute("aria-expanded", "true");

            act(() => {
                fireEvent.mouseDown(document.body);
            });
            expect(toggle).toHaveAttribute("aria-expanded", "false");
            expect(document.body.style.overflow).toBe("");
        });

        it("closes on Escape and returns focus to the toggle", () => {
            render(<Navbar />);

            const toggle = getToggle();
            fireEvent.click(toggle);
            expect(toggle).toHaveAttribute("aria-expanded", "true");

            fireEvent.keyDown(document, { key: "Escape" });

            expect(toggle).toHaveAttribute("aria-expanded", "false");
            expect(toggle).toHaveFocus();
        });

        it("ignores Escape while closed", () => {
            render(<Navbar />);

            const toggle = getToggle();
            fireEvent.keyDown(document, { key: "Escape" });

            expect(toggle).toHaveAttribute("aria-expanded", "false");
            expect(toggle).not.toHaveFocus();
        });

        it("closes after choosing a drawer link", () => {
            render(<Navbar />);

            const toggle = getToggle();
            fireEvent.click(toggle);

            const drawer = within(getDrawer());
            expect(drawer.getByRole("link", { name: /explore/i })).toHaveAttribute(
                "href",
                "/#categories",
            );
            expect(drawer.getByRole("link", { name: /offers/i })).toBeInTheDocument();
            expect(drawer.getByRole("link", { name: /how it works/i })).toBeInTheDocument();

            fireEvent.click(drawer.getByRole("link", { name: /explore/i }));
            expect(toggle).toHaveAttribute("aria-expanded", "false");
        });

        it("shows search, sign in and order now for guests", () => {
            render(<Navbar />);

            fireEvent.click(getToggle());
            const drawer = within(getDrawer());

            expect(
                drawer.getByRole("link", { name: /search for groceries/i }),
            ).toHaveAttribute("href", "/search");
            expect(drawer.getByRole("link", { name: /sign in/i })).toHaveAttribute(
                "href",
                "/auth/login",
            );
            expect(drawer.getByRole("link", { name: /order now/i })).toHaveAttribute(
                "href",
                "/search",
            );
        });

        it("shows basket and profile for signed-in users, and opening the basket closes the drawer", () => {
            mockUser = { uid: "u-1", displayName: "Rishabh Jain", photoURL: null };
            mockBaskets = [{ id: "b-1", items: [makeItem({ quantity: 4 })] }];

            render(<Navbar />);

            const toggle = getToggle();
            fireEvent.click(toggle);
            const drawer = within(getDrawer());

            expect(drawer.getByText("4")).toBeInTheDocument();
            expect(drawer.getByRole("link", { name: /rishabh jain/i })).toHaveAttribute(
                "href",
                "/dashboard",
            );

            fireEvent.click(drawer.getByRole("button", { name: /view basket/i }));

            expect(mockOpenBasket).toHaveBeenCalledTimes(1);
            expect(toggle).toHaveAttribute("aria-expanded", "false");
        });

        it("restores body scroll if unmounted while open", () => {
            const { unmount } = render(<Navbar />);

            fireEvent.click(getToggle());
            expect(document.body.style.overflow).toBe("hidden");

            unmount();
            expect(document.body.style.overflow).toBe("");
        });
    });
});