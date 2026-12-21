// @vitest-environment jsdom
import React from "react";
import {
    act,
    cleanup,
    fireEvent,
    render,
    within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Address } from "@/types/address";
import type { BasketItem } from "@/types/basket";
import CheckoutClient from "./CheckoutClient";

type BasketStoreItem = BasketItem & { quantity: number };

let mockBasketItems: BasketStoreItem[] = [];
const mockRemoveItem = vi.fn();
const mockTotal = vi.fn(() => 0);

let mockAddresses: Address[] = [];
let mockAddressesLoading = false;
let mockAddressesError: string | null = null;
const mockAddAddress = vi.fn((input: Omit<Address, "id">) => {
    const created: Address = { ...input, id: "addr-new" };
    mockAddresses = [...mockAddresses, created];
    return created.id;
});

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

vi.mock("@/components/layout/Navbar", () => ({
    default: () => <div data-testid="navbar" />,
}));

vi.mock("@/store/useBasketStore", () => ({
    parsePrice: (value: string | number) => {
        const cleaned = String(value).replace(/[^0-9.]/g, "");
        return cleaned ? Number(cleaned) : 0;
    },
    useBasketStore: (
        selector: (state: {
            items: BasketStoreItem[];
            removeItem: typeof mockRemoveItem;
            total: typeof mockTotal;
        }) => unknown,
    ) =>
        selector({
            items: mockBasketItems,
            removeItem: mockRemoveItem,
            total: mockTotal,
        }),
}));

vi.mock("@/store/useAddressStore", () => ({
    selectDefaultAddress: (state: { addresses: Address[] }) =>
        state.addresses.find((a) => a.isDefault),
    useAddressStore: (
        selector: (state: {
            addresses: Address[];
            loading: boolean;
            error: string | null;
            addAddress: typeof mockAddAddress;
        }) => unknown,
    ) =>
        selector({
            addresses: mockAddresses,
            loading: mockAddressesLoading,
            error: mockAddressesError,
            addAddress: mockAddAddress,
        }),
}));

const savedAddress: Address = {
    id: "addr-1",
    type: "Home",
    name: "Rishabh Jain",
    phone: "9876543210",
    addressLine1: "402 Green Park Main",
    addressLine2: "Block B",
    landmark: "Near Metro",
    city: "New Delhi",
    state: "Delhi",
    pincode: "110016",
    isDefault: true,
};

const basketItem: BasketStoreItem = {
    product_id: "veg-1",
    product_name: "Organic Carrots",
    discounted_price: "₹120",
    actual_price: "₹150",
    quantity: 2,
    img_link: "https://example.com/carrots.jpg",
};

describe("CheckoutClient", () => {
    beforeEach(() => {
        mockBasketItems = [];
        mockRemoveItem.mockClear();
        mockTotal.mockReset().mockReturnValue(0);
        mockAddresses = [savedAddress];
        mockAddressesLoading = false;
        mockAddressesError = null;
        mockAddAddress.mockClear();
        vi.spyOn(window, "scrollTo").mockImplementation(() => { });
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it("renders empty basket state when basket has no items", () => {
        const { container } = render(<CheckoutClient />);
        const view = within(container);

        expect(view.getByText("Your basket is empty")).toBeInTheDocument();
        expect(view.getByRole("link", { name: "Browse Products" })).toHaveAttribute(
            "href",
            "/search",
        );
    });

    it("validates and saves a new address when no saved addresses exist", () => {
        mockBasketItems = [basketItem];
        mockTotal.mockReturnValue(240);
        mockAddresses = [];

        const { container } = render(<CheckoutClient />);
        const view = within(container);

        expect(
            view.getByText("You have no saved addresses yet. Add one to continue."),
        ).toBeInTheDocument();

        fireEvent.click(view.getByRole("button", { name: "Save address" }));
        expect(view.getByText("Enter the recipient name")).toBeInTheDocument();
        expect(view.getByText("Enter a 10-digit mobile number")).toBeInTheDocument();
        expect(view.getByText("Enter the address")).toBeInTheDocument();
        expect(view.getByText("Enter the city")).toBeInTheDocument();
        expect(view.getByText("Enter the state")).toBeInTheDocument();
        expect(view.getByText("Enter a 6-digit pincode")).toBeInTheDocument();
        expect(mockAddAddress).not.toHaveBeenCalled();

        fireEvent.change(view.getByLabelText("Full name"), {
            target: { value: "Aarav Sharma" },
        });
        fireEvent.change(view.getByLabelText("Mobile number"), {
            target: { value: "9811122333" },
        });
        fireEvent.change(view.getByLabelText("Address line 1"), {
            target: { value: "12 Sector 7" },
        });
        fireEvent.change(view.getByLabelText("City"), {
            target: { value: "Gurugram" },
        });
        fireEvent.change(view.getByLabelText("State"), {
            target: { value: "Haryana" },
        });
        fireEvent.change(view.getByLabelText("Pincode"), {
            target: { value: "122001" },
        });

        fireEvent.click(view.getByRole("button", { name: "Save address" }));

        expect(mockAddAddress).toHaveBeenCalledTimes(1);
        expect(view.getByText("Aarav Sharma")).toBeInTheDocument();
        expect(
            view.getByRole("button", { name: "Continue to review" }),
        ).not.toBeDisabled();
    });

    it("applies coupon in review step and completes payment to confirmation step", async () => {
        vi.useFakeTimers();
        mockBasketItems = [basketItem];
        mockTotal.mockReturnValue(240);

        const { container } = render(<CheckoutClient />);
        const view = within(container);

        // Step 1 -> Step 2
        fireEvent.click(view.getByRole("button", { name: "Continue to review" }));
        expect(
            view.getByRole("heading", { name: "Offers and order summary" }),
        ).toBeInTheDocument();

        // Invalid coupon first
        const couponInput = view.getByLabelText("Have a code?");
        const applyBtn = view.getAllByRole("button", { name: "Apply" })[0];

        fireEvent.change(couponInput, { target: { value: "BADCODE" } });
        fireEvent.click(applyBtn);
        expect(view.getByText("This code is not valid")).toBeInTheDocument();

        fireEvent.change(couponInput, { target: { value: "save10" } });
        fireEvent.click(applyBtn);
        expect(view.getByText(/SAVE10 applied \(10% off\)/i)).toBeInTheDocument();

        // Step 2 -> Step 3
        fireEvent.click(view.getByRole("button", { name: "Continue to payment" }));
        expect(view.getByRole("heading", { name: "Payment" })).toBeInTheDocument();

        // Validation error on empty UPI ID
        fireEvent.click(view.getByRole("button", { name: "Pay ₹245" }));
        expect(
            view.getByText(/enter a valid upi id, for example name@bank/i),
        ).toBeInTheDocument();

        // Valid UPI ID -> place order
        fireEvent.change(view.getByLabelText("UPI ID"), {
            target: { value: "rishabh@okicici" },
        });
        fireEvent.click(view.getByRole("button", { name: "Pay ₹245" }));

        await act(async () => {
            await vi.advanceTimersByTimeAsync(1200);
        });

        expect(
            view.getByRole("heading", { name: "Order confirmed" }),
        ).toBeInTheDocument();
        expect(view.getByText(/ORD-\d{8}/)).toBeInTheDocument();
        expect(view.getByText("UPI (rishabh@okicici)")).toBeInTheDocument();
        expect(mockRemoveItem).toHaveBeenCalledWith("veg-1");
    });
});