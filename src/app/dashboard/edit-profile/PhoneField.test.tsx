// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PhoneField from "./PhoneField";

const onChange = vi.fn();
const onBlur = vi.fn();

const getCountry = () => screen.getByLabelText("Country code") as HTMLSelectElement;
const getNumber = () => screen.getByLabelText("Phone Number") as HTMLInputElement;

const renderField = (props: Partial<React.ComponentProps<typeof PhoneField>> = {}) =>
    render(
        <PhoneField
            label="Phone Number"
            value=""
            onChange={onChange}
            onBlur={onBlur}
            {...props}
        />,
    );

const typeNumber = (value: string) =>
    fireEvent.change(getNumber(), { target: { value } });
const pickCountry = (dial: string) =>
    fireEvent.change(getCountry(), { target: { value: dial } });

describe("PhoneField", () => {
    beforeEach(() => {
        onChange.mockReset();
        onBlur.mockReset();
    });

    afterEach(() => cleanup());

    describe("rendering", () => {
        it("shows a country code dropdown next to a number input", () => {
            renderField();

            expect(getCountry()).toBeInTheDocument();
            expect(getNumber()).toHaveAttribute("type", "tel");
            expect(getNumber()).toHaveAttribute("inputmode", "numeric");
            expect(getNumber()).toHaveAttribute("autocomplete", "tel-national");
        });

        it("defaults to India with an Indian placeholder", () => {
            renderField();

            expect(getCountry()).toHaveValue("+91");
            expect(getNumber()).toHaveValue("");
            expect(getNumber()).toHaveAttribute("placeholder", "98765 43210");
        });

        it("lists the countries with their dial codes plus an Other option", () => {
            renderField();

            expect(screen.getByRole("option", { name: "+91 India" })).toBeInTheDocument();
            expect(screen.getByRole("option", { name: "+1 USA / Canada" })).toBeInTheDocument();
            expect(screen.getByRole("option", { name: "Other country" })).toBeInTheDocument();
        });

        it("explains what to do while empty", () => {
            renderField();

            expect(
                screen.getByText(/choose your country code, then type the number without it/i),
            ).toBeInTheDocument();
        });

        it("does not call onChange on mount", () => {
            renderField({ value: "+919876543210" });

            expect(onChange).not.toHaveBeenCalled();
        });
    });

    describe("existing values", () => {
        it("splits a saved international number into code and number", () => {
            renderField({ value: "+14155552671" });

            expect(getCountry()).toHaveValue("+1");
            expect(getNumber()).toHaveValue("4155552671");
        });

        it("treats an older number without a code as Indian", () => {
            renderField({ value: "9876543210" });

            expect(getCountry()).toHaveValue("+91");
            expect(getNumber()).toHaveValue("9876543210");
        });

        it("handles spaces in an older saved number", () => {
            renderField({ value: "+91 98765 43210" });

            expect(getCountry()).toHaveValue("+91");
            expect(getNumber()).toHaveValue("9876543210");
        });

        it("opens an unlisted country as Other with the full number", () => {
            renderField({ value: "+5511912345678" });

            expect(getCountry()).toHaveValue("");
            expect(getNumber()).toHaveValue("+5511912345678");
        });
    });

    describe("typing", () => {
        it("emits the full number with the country code", () => {
            renderField();

            typeNumber("9876543210");

            expect(onChange).toHaveBeenLastCalledWith("+919876543210");
            expect(getNumber()).toHaveValue("9876543210");
        });

        it("previews what will be saved", () => {
            renderField();

            typeNumber("9876543210");

            expect(screen.getByText("+91 9876543210")).toBeInTheDocument();
        });

        it("ignores letters and symbols", () => {
            renderField();

            typeNumber("98a76-5");

            expect(getNumber()).toHaveValue("98765");
            expect(onChange).toHaveBeenLastCalledWith("+9198765");
        });

        it("stops at the longest length for the country", () => {
            renderField();

            typeNumber("98765432109999");

            expect(getNumber()).toHaveValue("9876543210");
        });

        it("drops a leading zero", () => {
            renderField();

            typeNumber("09876543210");

            expect(getNumber()).toHaveValue("9876543210");
            expect(onChange).toHaveBeenLastCalledWith("+919876543210");
        });

        it("drops a country code typed by mistake", () => {
            renderField();

            typeNumber("919876543210");

            expect(getNumber()).toHaveValue("9876543210");
            expect(onChange).toHaveBeenLastCalledWith("+919876543210");
        });

        it("emits an empty string when the number is cleared", () => {
            renderField({ value: "+919876543210" });

            typeNumber("");

            expect(onChange).toHaveBeenLastCalledWith("");
        });
    });

    describe("pasting a full international number", () => {
        it("switches the country from the pasted number", () => {
            renderField();

            typeNumber("+1 415 555 2671");

            expect(getCountry()).toHaveValue("+1");
            expect(getNumber()).toHaveValue("4155552671");
            expect(onChange).toHaveBeenLastCalledWith("+14155552671");
        });

        it("replaces the selected country when it differs", () => {
            renderField({ value: "+14155552671" });

            typeNumber("+91 98765 43210");

            expect(getCountry()).toHaveValue("+91");
            expect(onChange).toHaveBeenLastCalledWith("+919876543210");
        });

        it("moves to Other for a country that is not listed", () => {
            renderField();

            typeNumber("+55 11 91234 5678");

            expect(getCountry()).toHaveValue("");
            expect(onChange).toHaveBeenLastCalledWith("+5511912345678");
        });
    });

    describe("changing the country", () => {
        it("keeps the typed digits and updates the saved number", () => {
            renderField();
            typeNumber("4155552671");

            pickCountry("+1");

            expect(getNumber()).toHaveValue("4155552671");
            expect(onChange).toHaveBeenLastCalledWith("+14155552671");
        });

        it("keeps the chosen country while the number is still empty", () => {
            renderField();

            pickCountry("+44");

            expect(getCountry()).toHaveValue("+44");
            expect(onChange).toHaveBeenLastCalledWith("");
            expect(getNumber()).toHaveAttribute("placeholder", "7400 123456");
        });

        it("trims the number to the new country's length", () => {
            renderField();
            typeNumber("9876543210");

            pickCountry("+65");

            expect(getNumber()).toHaveValue("98765432");
            expect(onChange).toHaveBeenLastCalledWith("+6598765432");
        });

        it("does nothing when the same country is picked again", () => {
            renderField();

            pickCountry("+91");

            expect(onChange).not.toHaveBeenCalled();
        });
    });

    describe("other country", () => {
        it("turns the input into a full international number", () => {
            renderField();

            pickCountry("");
            typeNumber("4915123456789");

            expect(getNumber()).toHaveValue("+4915123456789");
            expect(getNumber()).toHaveAttribute("autocomplete", "tel");
            expect(onChange).toHaveBeenLastCalledWith("+4915123456789");
        });

        it("keeps the digits that were already typed", () => {
            renderField();
            typeNumber("9876543210");

            pickCountry("");

            expect(getNumber()).toHaveValue("+919876543210");
        });

        it("starts empty when going back to a listed country", () => {
            renderField({ value: "+5511912345678" });

            pickCountry("+91");

            expect(getNumber()).toHaveValue("");
            expect(onChange).toHaveBeenLastCalledWith("");
        });

        it("limits the number to 15 digits", () => {
            renderField();
            pickCountry("");

            typeNumber("1".repeat(20));

            expect(getNumber()).toHaveValue(`+${"1".repeat(15)}`);
        });
    });

    describe("errors and accessibility", () => {
        it("shows an error instead of the hint and marks both controls invalid", () => {
            renderField({ error: "Enter a 10-digit Indian mobile number." });

            expect(screen.getByRole("alert")).toHaveTextContent("Enter a 10-digit Indian mobile number.");
            expect(getNumber()).toHaveAttribute("aria-invalid", "true");
            expect(getCountry()).toHaveAttribute("aria-invalid", "true");
            expect(getNumber()).toHaveAttribute("aria-describedby", "phoneNumber-error");
            expect(screen.queryByText(/choose your country code/i)).not.toBeInTheDocument();
        });

        it("points aria-describedby at the hint when there is no error", () => {
            renderField();

            expect(getNumber()).toHaveAttribute("aria-invalid", "false");
            expect(getNumber()).toHaveAttribute("aria-describedby", "phoneNumber-hint");
        });

        it("accepts a custom id", () => {
            renderField({ id: "mobile" });

            expect(getNumber()).toHaveAttribute("id", "mobile");
            expect(getNumber()).toHaveAttribute("name", "mobile");
        });
    });

    describe("blur", () => {
        it("calls onBlur when focus leaves the field", () => {
            renderField();

            fireEvent.blur(getNumber(), { relatedTarget: document.body });

            expect(onBlur).toHaveBeenCalledTimes(1);
        });

        it("does not call onBlur when focus moves between the dropdown and the number", () => {
            renderField();

            fireEvent.blur(getCountry(), { relatedTarget: getNumber() });
            fireEvent.blur(getNumber(), { relatedTarget: getCountry() });

            expect(onBlur).not.toHaveBeenCalled();
        });
    });
});