// @vitest-environment jsdom
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FormField } from "./FormField";

const classNames = {
    fieldGroup: "field-group",
    label: "field-label",
    errorMsg: "field-error",
};

describe("FormField", () => {
    afterEach(() => {
        cleanup();
    });

    it("renders label and child input linked by htmlFor without an error by default", () => {
        const { container } = render(
            <FormField id="email" label="Email address" classNames={classNames}>
                <input id="email" type="email" />
            </FormField>,
        );
        const view = within(container);

        const input = view.getByLabelText("Email address");
        expect(input).toHaveAttribute("id", "email");
        expect(container.querySelector(".field-error")).toBeNull();
    });

    it("renders error message when error prop is provided", () => {
        const { container } = render(
            <FormField
                id="email"
                label="Email address"
                error="Enter a valid email"
                classNames={classNames}
            >
                <input id="email" type="email" />
            </FormField>,
        );
        const view = within(container);

        expect(view.getByText("Enter a valid email")).toBeInTheDocument();
    });
});