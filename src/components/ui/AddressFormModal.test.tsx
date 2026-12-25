// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Address, AddressInput } from "@/types/address";
import AddressFormModal from "./AddressFormModal";

const existingAddress: Address = {
    id: "addr-1",
    type: "Work",
    name: "Rishabh Jain",
    phone: "+91 98765 43210",
    addressLine1: "402 Green Park Main",
    addressLine2: "Near Metro Gate 2",
    landmark: "Opposite Park",
    city: "New Delhi",
    state: "Delhi",
    pincode: "110016",
    isDefault: true,
};

describe("AddressFormModal", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        document.body.style.overflow = "";
    });

    it("renders nothing when isOpen is false and locks scroll when open", () => {
        const { container, rerender, unmount } = render(
            <AddressFormModal
                isOpen={false}
                onClose={vi.fn()}
                onSave={vi.fn()}
            />,
        );
        expect(container).toBeEmptyDOMElement();
        expect(document.body.style.overflow).toBe("");

        rerender(
            <AddressFormModal
                isOpen={true}
                onClose={vi.fn()}
                onSave={vi.fn()}
            />,
        );
        expect(document.body.style.overflow).toBe("hidden");

        unmount();
        expect(document.body.style.overflow).toBe("");
    });

    it("shows validation errors for empty and invalid fields and clears on input", () => {
        const onSave = vi.fn();
        const { container } = render(
            <AddressFormModal isOpen={true} onClose={vi.fn()} onSave={onSave} />,
        );
        const view = within(container);

        fireEvent.click(view.getByRole("button", { name: /save address/i }));
        expect(onSave).not.toHaveBeenCalled();
        expect(view.getByText("Full name is required")).toBeInTheDocument();
        expect(view.getByText("Phone number is required")).toBeInTheDocument();
        expect(view.getByText("Address is required")).toBeInTheDocument();
        expect(view.getByText("City is required")).toBeInTheDocument();
        expect(view.getByText("Pincode is required")).toBeInTheDocument();
        expect(view.getByText("State is required")).toBeInTheDocument();

        const phoneInput = view.getByLabelText(/phone number/i);
        const pincodeInput = view.getByLabelText(/pincode/i);

        fireEvent.change(phoneInput, { target: { value: "123" } });
        fireEvent.change(pincodeInput, { target: { value: "12ab34" } });
        // Pincode strips non-digits on change ("1234"), which fails 6-digit validation
        expect(pincodeInput).toHaveValue("1234");

        fireEvent.click(view.getByRole("button", { name: /save address/i }));
        expect(
            view.getByText("Enter a valid phone number"),
        ).toBeInTheDocument();
        expect(
            view.getByText("Enter a valid 6-digit pincode"),
        ).toBeInTheDocument();

        // Typing clears the field error
        fireEvent.change(phoneInput, { target: { value: "9876543210" } });
        expect(
            view.queryByText("Enter a valid phone number"),
        ).not.toBeInTheDocument();
    });

    it("submits trimmed new address payload, shows saving state, and closes", async () => {
        const onSave = vi.fn<(data: AddressInput) => void>();
        const onClose = vi.fn();
        const { container } = render(
            <AddressFormModal isOpen={true} onClose={onClose} onSave={onSave} />,
        );
        const view = within(container);

        fireEvent.click(view.getByRole("radio", { name: "Work" }));
        fireEvent.change(view.getByLabelText(/full name/i), {
            target: { value: "  Aarav Sharma  " },
        });
        fireEvent.change(view.getByLabelText(/phone number/i), {
            target: { value: " +91 98111 22333 " },
        });
        fireEvent.change(view.getByLabelText(/address line 1/i), {
            target: { value: "  12B Sector 7  " },
        });
        fireEvent.change(view.getByLabelText(/address line 2/i), {
            target: { value: "   " },
        });
        fireEvent.change(view.getByLabelText(/landmark/i), {
            target: { value: "  Near Main Gate  " },
        });
        fireEvent.change(view.getByLabelText(/city/i), {
            target: { value: "  Gurugram  " },
        });
        fireEvent.change(view.getByLabelText(/pincode/i), {
            target: { value: "122001" },
        });
        fireEvent.change(view.getByLabelText(/state/i), {
            target: { value: "Haryana" },
        });
        fireEvent.click(
            view.getByRole("checkbox", { name: /set as default address/i }),
        );

        const saveBtn = view.getByRole("button", { name: /save address/i });
        fireEvent.click(saveBtn);

        expect(saveBtn).toBeDisabled();
        expect(view.getByLabelText("Saving")).toBeInTheDocument();

        await act(async () => {
            await vi.advanceTimersByTimeAsync(600);
        });

        expect(onSave).toHaveBeenCalledTimes(1);
        expect(onSave).toHaveBeenCalledWith({
            type: "Work",
            name: "Aarav Sharma",
            phone: "+91 98111 22333",
            addressLine1: "12B Sector 7",
            addressLine2: undefined,
            landmark: "Near Main Gate",
            city: "Gurugram",
            state: "Haryana",
            pincode: "122001",
            isDefault: true,
        });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("prefills initialValues in edit mode and closes on Cancel, Close, or Escape", async () => {
        const onSave = vi.fn();
        const onClose = vi.fn();
        const { container } = render(
            <AddressFormModal
                isOpen={true}
                onClose={onClose}
                onSave={onSave}
                initialValues={existingAddress}
            />,
        );
        const view = within(container);

        expect(
            view.getByRole("dialog", { name: "Edit address" }),
        ).toBeInTheDocument();
        expect(view.getByRole("radio", { name: "Work" })).toHaveAttribute(
            "aria-checked",
            "true",
        );
        expect(view.getByLabelText(/full name/i)).toHaveValue("Rishabh Jain");
        expect(view.getByLabelText(/city/i)).toHaveValue("New Delhi");
        expect(view.getByLabelText(/state/i)).toHaveValue("Delhi");
        expect(view.getByLabelText(/pincode/i)).toHaveValue("110016");
        expect(
            view.getByRole("checkbox", { name: /set as default address/i }),
        ).toBeChecked();

        fireEvent.click(view.getByRole("button", { name: /save changes/i }));
        await act(async () => {
            await vi.advanceTimersByTimeAsync(600);
        });
        expect(onSave).toHaveBeenCalledTimes(1);

        fireEvent.click(view.getByRole("button", { name: "Cancel" }));
        fireEvent.click(view.getByRole("button", { name: "Close" }));
        fireEvent.keyDown(document, { key: "Escape" });
        expect(onClose).toHaveBeenCalledTimes(4);
    });
});